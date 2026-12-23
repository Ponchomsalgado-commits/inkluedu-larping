import { Inject, Injectable } from '@nestjs/common';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { AppException } from '../common/app-exception';
import { AppConfig, APP_CONFIG } from '../config';
import { PrismaService } from '../prisma/prisma.service';

export type CodePurpose = 'VERIFY_RECOVERY' | 'RESET_PASSWORD';

/** Minutos de vida de un código. */
export const CODE_TTL_MINUTES = 15;
/** Intentos de escritura permitidos por código; al llegar al máximo el código queda invalidado. */
export const CODE_MAX_ATTEMPTS = 5;
/** Códigos que se pueden pedir por usuario y propósito en una hora (freno contra el spam de correos). */
export const CODE_MAX_PER_HOUR = 5;

export interface CodeRow {
  id: string;
  userId: string;
  purpose: CodePurpose;
  email: string;
  codeHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  attempts: number;
  createdAt: Date;
}

/** Acceso a datos de los códigos (separado para poder probar la lógica con un repositorio simulado). */
export interface EmailCodesStore {
  create(data: { userId: string; purpose: CodePurpose; email: string; codeHash: string; expiresAt: Date; createdAt: Date }): Promise<CodeRow>;
  /** Marca como usados los códigos vigentes del usuario y propósito (pedir uno nuevo invalida el anterior). */
  invalidateActive(userId: string, purpose: CodePurpose, now: Date): Promise<void>;
  /** El código más reciente que aún no se usó. */
  latestUnused(userId: string, purpose: CodePurpose): Promise<CodeRow | null>;
  /** Suma un intento de forma atómica; false si ya estaba usado o agotado. */
  claimAttempt(id: string, maxAttempts: number): Promise<boolean>;
  /** Marca como usado de forma atómica; false si otro ya lo usó. */
  markUsed(id: string, now: Date): Promise<boolean>;
  countSince(userId: string, purpose: CodePurpose, since: Date): Promise<number>;
  remove(id: string): Promise<void>;
}

export const EMAIL_CODES_STORE = 'EMAIL_CODES_STORE';

@Injectable()
export class PrismaEmailCodesStore implements EmailCodesStore {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: { userId: string; purpose: CodePurpose; email: string; codeHash: string; expiresAt: Date; createdAt: Date }) {
    return (await this.prisma.emailCode.create({ data })) as CodeRow;
  }
  async invalidateActive(userId: string, purpose: CodePurpose, now: Date) {
    await this.prisma.emailCode.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: now } });
  }
  async latestUnused(userId: string, purpose: CodePurpose) {
    return (await this.prisma.emailCode.findFirst({ where: { userId, purpose, usedAt: null }, orderBy: { createdAt: 'desc' } })) as CodeRow | null;
  }
  async claimAttempt(id: string, maxAttempts: number) {
    const r = await this.prisma.emailCode.updateMany({
      where: { id, usedAt: null, attempts: { lt: maxAttempts } },
      data: { attempts: { increment: 1 } },
    });
    return r.count === 1;
  }
  async markUsed(id: string, now: Date) {
    const r = await this.prisma.emailCode.updateMany({ where: { id, usedAt: null }, data: { usedAt: now } });
    return r.count === 1;
  }
  countSince(userId: string, purpose: CodePurpose, since: Date) {
    return this.prisma.emailCode.count({ where: { userId, purpose, createdAt: { gte: since } } });
  }
  async remove(id: string) {
    await this.prisma.emailCode.deleteMany({ where: { id } });
  }
}

/** Lógica de los códigos de 6 dígitos: generación, hash HMAC, expiración, intentos y límites. */
@Injectable()
export class EmailCodesService {
  /** Reloj inyectable (las pruebas lo adelantan). */
  now: () => Date = () => new Date();

  constructor(
    @Inject(EMAIL_CODES_STORE) private readonly store: EmailCodesStore,
    @Inject(APP_CONFIG) private readonly cfg: Pick<AppConfig, 'jwtRefreshSecret'>,
  ) {}

  /** HMAC-SHA256 ligado a usuario y propósito: un código de VERIFY no sirve para RESET ni en otra cuenta. */
  hashCode(userId: string, purpose: CodePurpose, code: string) {
    return createHmac('sha256', this.cfg.jwtRefreshSecret).update(`email-code:${userId}:${purpose}:${code}`).digest('hex');
  }

  /**
   * Crea un código nuevo (invalida los anteriores) y lo devuelve en claro SOLO para enviarlo por correo.
   * Lanza 429 si ya se pidieron demasiados en la última hora.
   */
  async issue(userId: string, purpose: CodePurpose, email: string): Promise<{ id: string; code: string }> {
    const now = this.now();
    const since = new Date(now.getTime() - 3_600_000);
    if ((await this.store.countSince(userId, purpose, since)) >= CODE_MAX_PER_HOUR) {
      throw new AppException(429, 'TOO_MANY_REQUESTS', 'Demasiadas peticiones', 'Pediste muchos códigos. Espera un rato e inténtalo de nuevo.');
    }
    await this.store.invalidateActive(userId, purpose, now);
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const row = await this.store.create({
      userId,
      purpose,
      email,
      codeHash: this.hashCode(userId, purpose, code),
      expiresAt: new Date(now.getTime() + CODE_TTL_MINUTES * 60_000),
      createdAt: now,
    });
    return { id: row.id, code };
  }

  /** Descarta un código huérfano (p. ej. si el correo no pudo enviarse). */
  discard(id: string) {
    return this.store.remove(id);
  }

  /**
   * Comprueba un código y, si es correcto, lo consume. Devuelve false en cualquier fallo
   * (no existe, expirado, agotado, otro correo, incorrecto) sin distinguir la causa.
   * `expectedEmail`: si se da, el código debe haberse enviado a ese correo.
   */
  async verify(userId: string, purpose: CodePurpose, code: string, expectedEmail?: string): Promise<boolean> {
    const row = await this.store.latestUnused(userId, purpose);
    // Se calcula siempre el hash para que el tiempo no delate si había un código vigente.
    const candidate = Buffer.from(this.hashCode(userId, purpose, code), 'hex');
    if (!row) return false;
    if (row.expiresAt.getTime() <= this.now().getTime()) return false;
    if (row.attempts >= CODE_MAX_ATTEMPTS) return false;
    if (expectedEmail !== undefined && row.email !== expectedEmail) return false;
    // El intento se cuenta ANTES de comparar (atómico): ni en paralelo se pueden probar más de 5 códigos.
    if (!(await this.store.claimAttempt(row.id, CODE_MAX_ATTEMPTS))) return false;
    const stored = Buffer.from(row.codeHash, 'hex');
    const ok = stored.length === candidate.length && timingSafeEqual(stored, candidate);
    if (!ok) return false;
    return this.store.markUsed(row.id, this.now());
  }
}
