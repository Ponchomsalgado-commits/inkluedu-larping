import { Controller, Get, Inject, Res } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';
import type { Response } from 'express';
import { Public } from '../common/decorators';
import { STORAGE, StorageService } from '../media/storage/storage.service';
import { PrismaService } from '../prisma/prisma.service';

export class HealthDto {
  /** ok | error */
  status: string;
  /** up | down */
  db: string;
  /** up | down */
  storage: string;
}

@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly prisma: PrismaService,
    @Inject(STORAGE) private readonly storage: StorageService,
  ) {}

  /** Terminus ejecuta los chequeos; la respuesta se adapta al contrato { status, db, storage }. */
  @Get()
  @HealthCheck()
  @ApiOkResponse({ type: HealthDto })
  async check(@Res({ passthrough: true }) res: Response): Promise<HealthDto> {
    const probe = (name: string, fn: () => Promise<boolean>) => async () => {
      let ok = false;
      try {
        ok = await fn();
      } catch {
        ok = false;
      }
      return { [name]: { status: ok ? 'up' : 'down' } } as any;
    };
    let result: any;
    try {
      result = await this.health.check([
        probe('db', async () => (await this.prisma.$queryRaw`SELECT 1`, true)),
        probe('storage', () => this.storage.ping()),
      ]);
    } catch (e: any) {
      result = e?.getResponse?.() ?? {};
    }
    const details = { ...(result.info ?? {}), ...(result.error ?? {}), ...(result.details ?? {}) };
    const db = details.db?.status === 'up' ? 'up' : 'down';
    const storage = details.storage?.status === 'up' ? 'up' : 'down';
    const ok = db === 'up' && storage === 'up';
    res.status(ok ? 200 : 503);
    return { status: ok ? 'ok' : 'error', db, storage };
  }
}
