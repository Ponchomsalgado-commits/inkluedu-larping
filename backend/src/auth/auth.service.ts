import { Inject, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHmac, randomBytes } from 'node:crypto';
import { BADGES_EVALUATE } from '../badges/events';
import { AppException, badRequest, conflict, notFound, unauthorized } from '../common/app-exception';
import { AppConfig, APP_CONFIG } from '../config';
import { PrismaService } from '../prisma/prisma.service';
import { MAIL_SERVICE, MailService, MailUnavailableError } from '../mail/mail.service';
import { plantillaRestablecer, plantillaVerificacion } from '../mail/mail.templates';
import { maskEmail, UsersService } from '../users/users.service';
import { ChangePasswordDto, ForgotPasswordDto, LoginDto, RegistroDto, ResetPasswordDto } from './dto/auth.dto';
import { CODE_TTL_MINUTES, EmailCodesService } from './email-codes.service';

@Injectable()
export class AuthService {
  private dummyHash?: Promise<string>;
  private readonly log = new Logger('Auth');
  /** Envíos de "olvidé mi contraseña" en curso (las pruebas esperan con whenIdle). */
  private readonly pending = new Set<Promise<void>>();

  constructor(
    private readonly users: UsersService,
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    @Inject(APP_CONFIG) private readonly cfg: AppConfig,
    private readonly events: EventEmitter2,
    private readonly codes: EmailCodesService,
    @Inject(MAIL_SERVICE) private readonly mail: MailService,
  ) {}

  async registro(dto: RegistroDto) {
    const email = dto.email.trim().toLowerCase();
    if (await this.users.findByEmail(email)) throw conflict('El correo ya está registrado', 'EMAIL_TAKEN');
    const passwordHash = await bcrypt.hash(dto.password, this.cfg.bcryptRounds);
    let user;
    try {
      user = await this.users.create({ email, passwordHash, name: dto.name.trim(), lastName: dto.lastName?.trim() || null, role: dto.role });
    } catch (e: any) {
      if (e?.code === 'P2002') throw conflict('El correo ya está registrado', 'EMAIL_TAKEN');
      throw e;
    }
    return { ...(await this.issueTokens(user.id, user.role)), user: this.users.toPublic(user) };
  }

  async login(dto: LoginDto) {
    const user = await this.users.findByEmail(dto.email);
    // Se compara siempre contra un hash para no revelar si el correo existe (timing).
    const hash = user?.passwordHash ?? (await this.getDummyHash());
    const ok = await bcrypt.compare(dto.password, hash);
    if (!user || !ok) throw unauthorized('Correo o contraseña incorrectos', 'INVALID_CREDENTIALS');
    return { ...(await this.issueTokens(user.id, user.role)), user: this.users.toPublic(user) };
  }

  /** Rota el refresh: el anterior queda revocado. La reutilización de uno revocado revoca toda la sesión. */
  async refrescar(refreshToken: string) {
    const hash = this.hashToken(refreshToken);
    const row = await this.prisma.refreshToken.findUnique({ where: { tokenHash: hash }, include: { user: true } });
    if (!row) throw unauthorized('Sesión inválida', 'REFRESH_INVALID');
    if (row.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: row.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw unauthorized('Sesión inválida', 'REFRESH_INVALID');
    }
    if (row.expiresAt < new Date()) throw unauthorized('Sesión expirada', 'REFRESH_EXPIRED');
    const claimed = await this.prisma.refreshToken.updateMany({
      where: { id: row.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (claimed.count === 0) throw unauthorized('Sesión inválida', 'REFRESH_INVALID');
    return this.issueTokens(row.userId, row.user.role);
  }

  /**
   * Cambio de contraseña: exige la actual (400 WRONG_PASSWORD, nunca 401 para no disparar el refresh
   * de los clientes), revoca TODAS las sesiones y emite un par nuevo, en una sola transacción.
   */
  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.users.findById(userId);
    if (!user) throw notFound('El usuario no existe');
    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      throw badRequest('La contraseña actual no es correcta', [{ field: '/currentPassword', message: 'Incorrecta' }], 'WRONG_PASSWORD');
    }
    const passwordHash = await bcrypt.hash(dto.newPassword, this.cfg.bcryptRounds);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash, passwordChangedAt: user.passwordChangedAt ?? new Date() } }),
      this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    this.events.emit(BADGES_EVALUATE, { studentId: userId });
    return this.issueTokens(user.id, user.role);
  }

  /**
   * Guarda (o cambia) el correo de recuperación y envía el código de verificación. Queda "sin verificar"
   * hasta confirmar el código. Repetir la llamada con el mismo correo pendiente reenvía el código.
   */
  async setRecoveryEmail(userId: string, rawEmail: string, currentPassword: string) {
    const user = await this.users.findById(userId);
    if (!user) throw notFound('El usuario no existe');
    // Pedimos la contraseña antes que nada: un token robado no basta para enlazar un correo ajeno.
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw badRequest('La contraseña actual no es correcta', [{ field: '/currentPassword', message: 'Incorrecta' }], 'WRONG_PASSWORD');
    }
    const email = rawEmail.trim().toLowerCase();
    if (email === user.email) {
      throw badRequest('El correo de recuperación debe ser distinto del correo con el que entras', [{ field: '/email', message: 'Debe ser distinto del correo de acceso' }], 'RECOVERY_SAME_AS_LOGIN');
    }
    if (user.recoveryEmail === email && user.recoveryEmailVerifiedAt) return this.recoveryStatus(user);
    const updated = await this.prisma.user.update({ where: { id: userId }, data: { recoveryEmail: email, recoveryEmailVerifiedAt: null } });
    const { id, code } = await this.codes.issue(userId, 'VERIFY_RECOVERY', email);
    try {
      await this.mail.send(plantillaVerificacion(email, code, CODE_TTL_MINUTES));
    } catch (e) {
      await this.codes.discard(id); // sin códigos huérfanos: se puede reintentar enseguida
      if (e instanceof MailUnavailableError) {
        throw new AppException(503, 'MAIL_UNAVAILABLE', 'Servicio no disponible', 'No pudimos enviar el correo ahora. Inténtalo de nuevo en unos minutos.');
      }
      throw e;
    }
    return this.recoveryStatus(updated);
  }

  /** Confirma el correo de recuperación con el código de 6 dígitos. */
  async verifyRecoveryEmail(userId: string, code: string) {
    const user = await this.users.findById(userId);
    if (!user) throw notFound('El usuario no existe');
    if (!user.recoveryEmail) throw this.invalidCode();
    if (user.recoveryEmailVerifiedAt) return this.recoveryStatus(user);
    if (!(await this.codes.verify(userId, 'VERIFY_RECOVERY', code, user.recoveryEmail))) throw this.invalidCode();
    // Solo si el correo sigue siendo el mismo (por si lo cambió mientras tanto).
    await this.prisma.user.updateMany({
      where: { id: userId, recoveryEmail: user.recoveryEmail },
      data: { recoveryEmailVerifiedAt: new Date() },
    });
    this.events.emit(BADGES_EVALUATE, { studentId: userId }); // «Cuenta segura»
    const fresh = await this.users.findById(userId);
    return this.recoveryStatus(fresh ?? user);
  }

  /**
   * "Olvidé mi contraseña". Responde siempre igual y al instante (el trabajo se hace después), exista o no
   * la cuenta, tenga o no correo de recuperación verificado: así no se puede averiguar qué correos existen.
   */
  forgot(dto: ForgotPasswordDto): void {
    const job: Promise<void> = this.processForgot(dto.email.trim().toLowerCase())
      .catch((e) => this.log.error(`Fallo en forgot: ${e?.message ?? e}`))
      .finally(() => this.pending.delete(job));
    this.pending.add(job);
  }

  /** Espera a que terminen los envíos pendientes (para pruebas y apagado limpio). */
  async whenIdle() {
    while (this.pending.size) await Promise.allSettled([...this.pending]);
  }

  private async processForgot(email: string) {
    const user = await this.users.findByEmail(email);
    if (!user?.recoveryEmail || !user.recoveryEmailVerifiedAt) return;
    let issued: { id: string; code: string };
    try {
      issued = await this.codes.issue(user.id, 'RESET_PASSWORD', user.recoveryEmail);
    } catch (e) {
      if (e instanceof AppException && e.getStatus() === 429) return; // demasiados códigos: en silencio
      throw e;
    }
    try {
      await this.mail.send(plantillaRestablecer(user.recoveryEmail, issued.code, CODE_TTL_MINUTES));
    } catch (e) {
      await this.codes.discard(issued.id);
      this.log.warn(`No se pudo enviar el código de restablecimiento (${e instanceof MailUnavailableError ? 'proveedor' : 'error'})`);
    }
  }

  /** Cambia la contraseña con el código recibido y revoca TODAS las sesiones. No inicia sesión. */
  async reset(dto: ResetPasswordDto) {
    const user = await this.users.findByEmail(dto.email);
    const usable = user?.recoveryEmail && user.recoveryEmailVerifiedAt ? user : null;
    // Con cuenta inexistente se hace el mismo hash para que el tiempo no delate nada.
    if (!usable) {
      await this.codes.verify('00000000-0000-0000-0000-000000000000', 'RESET_PASSWORD', dto.code);
      throw this.invalidCode();
    }
    if (!(await this.codes.verify(usable.id, 'RESET_PASSWORD', dto.code, usable.recoveryEmail!))) throw this.invalidCode();
    const passwordHash = await bcrypt.hash(dto.newPassword, this.cfg.bcryptRounds);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: usable.id }, data: { passwordHash } }),
      this.prisma.refreshToken.updateMany({ where: { userId: usable.id, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
  }

  private invalidCode() {
    return badRequest('El código no es correcto o ya venció. Pide uno nuevo.', [{ field: '/code', message: 'Código no válido' }], 'INVALID_CODE');
  }

  private recoveryStatus(u: { recoveryEmail: string | null; recoveryEmailVerifiedAt: Date | null }) {
    return { recoveryEmail: u.recoveryEmail ? maskEmail(u.recoveryEmail) : null, recoveryEmailVerified: !!u.recoveryEmail && !!u.recoveryEmailVerifiedAt };
  }

  /** Idempotente: siempre 204, aunque el token no exista. */
  async logout(refreshToken: string) {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: this.hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async issueTokens(userId: string, role: string) {
    const accessToken = await this.jwt.signAsync({ sub: userId, role });
    const refreshToken = randomBytes(48).toString('base64url');
    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: this.hashToken(refreshToken),
        expiresAt: new Date(Date.now() + this.cfg.refreshTtlDays * 86_400_000),
      },
    });
    return { accessToken, refreshToken };
  }

  /** HMAC-SHA256 con JWT_REFRESH_SECRET: la base nunca guarda el token en claro. */
  hashToken(token: string) {
    return createHmac('sha256', this.cfg.jwtRefreshSecret).update(token).digest('hex');
  }

  private getDummyHash() {
    return (this.dummyHash ??= bcrypt.hash('dummy-password', this.cfg.bcryptRounds));
  }
}
