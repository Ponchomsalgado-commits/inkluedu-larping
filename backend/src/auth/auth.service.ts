import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHmac, randomBytes } from 'node:crypto';
import { badRequest, conflict, notFound, unauthorized } from '../common/app-exception';
import { AppConfig, APP_CONFIG } from '../config';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { ChangePasswordDto, LoginDto, RegistroDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  private dummyHash?: Promise<string>;

  constructor(
    private readonly users: UsersService,
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    @Inject(APP_CONFIG) private readonly cfg: AppConfig,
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
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    return this.issueTokens(user.id, user.role);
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
