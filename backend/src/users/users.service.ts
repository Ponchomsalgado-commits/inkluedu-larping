import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  lastName: string | null;
  role: string;
  avatarId: string | null;
  bannerId: string | null;
  showcase: string[];
  /** Enmascarado y solo del propio usuario: toPublic nunca se usa para mostrar a otras personas. */
  recoveryEmail: string | null;
  recoveryEmailVerified: boolean;
}

/** `maria.lopez@gmail.com` -> `ma***@gmail.com`. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1) return '***';
  return `${email.slice(0, Math.min(2, at))}***${email.slice(at)}`;
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  }

  findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  create(data: { email: string; passwordHash: string; name: string; lastName?: string | null; role: string }) {
    return this.prisma.user.create({ data: { ...data, email: data.email.trim().toLowerCase() } });
  }

  updateProfile(id: string, data: { avatarId?: string | null; bannerId?: string | null; showcase?: string[] }) {
    return this.prisma.user.update({ where: { id }, data });
  }

  toPublic(u: {
    id: string;
    email: string;
    name: string;
    lastName?: string | null;
    role: string;
    avatarId?: string | null;
    bannerId?: string | null;
    showcase?: string[];
    recoveryEmail?: string | null;
    recoveryEmailVerifiedAt?: Date | null;
  }): PublicUser {
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      lastName: u.lastName ?? null,
      role: u.role,
      avatarId: u.avatarId ?? null,
      bannerId: u.bannerId ?? null,
      showcase: u.showcase ?? [],
      recoveryEmail: u.recoveryEmail ? maskEmail(u.recoveryEmail) : null,
      recoveryEmailVerified: !!u.recoveryEmail && !!u.recoveryEmailVerifiedAt,
    };
  }
}
