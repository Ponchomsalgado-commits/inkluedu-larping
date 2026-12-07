import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { forbidden, unauthorized } from '../app-exception';
import { IS_PUBLIC, ROLES_KEY, Role } from '../decorators';

/** Guard global: toda ruta exige JWT salvo @Public(). */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers?.authorization;
    const [scheme, token] = (header ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw unauthorized('Falta el token de acceso');
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; role: Role }>(token);
      if (!payload.sub || !payload.role) throw new Error('payload');
      req.user = { id: payload.sub, role: payload.role };
      return true;
    } catch {
      throw unauthorized('Token inválido o expirado', 'TOKEN_INVALID');
    }
  }
}

/** Guard global de roles: el backend valida el rol en cada endpoint. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (!roles || roles.length === 0) return true;
    const user = ctx.switchToHttp().getRequest().user;
    if (!user || !roles.includes(user.role)) throw forbidden('Tu rol no permite esta acción');
    return true;
  }
}
