import { AppException } from '../common/app-exception';
import { CODE_MAX_ATTEMPTS, CODE_MAX_PER_HOUR, CODE_TTL_MINUTES, CodePurpose, CodeRow, EmailCodesService, EmailCodesStore } from './email-codes.service';

/** Repositorio en memoria con la misma semántica atómica que el de Prisma. */
class FakeStore implements EmailCodesStore {
  rows: CodeRow[] = [];
  private seq = 0;
  async create(d: Omit<CodeRow, 'id' | 'usedAt' | 'attempts'>) {
    const row: CodeRow = { ...d, id: `c${++this.seq}`, usedAt: null, attempts: 0 };
    this.rows.push(row);
    return row;
  }
  async invalidateActive(userId: string, purpose: CodePurpose, now: Date) {
    this.rows.filter((r) => r.userId === userId && r.purpose === purpose && !r.usedAt).forEach((r) => (r.usedAt = now));
  }
  async latestUnused(userId: string, purpose: CodePurpose) {
    const l = this.rows.filter((r) => r.userId === userId && r.purpose === purpose && !r.usedAt);
    return l.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0] ?? null;
  }
  async claimAttempt(id: string, max: number) {
    const r = this.rows.find((x) => x.id === id);
    if (!r || r.usedAt || r.attempts >= max) return false;
    r.attempts++;
    return true;
  }
  async markUsed(id: string, now: Date) {
    const r = this.rows.find((x) => x.id === id);
    if (!r || r.usedAt) return false;
    r.usedAt = now;
    return true;
  }
  async countSince(userId: string, purpose: CodePurpose, since: Date) {
    return this.rows.filter((r) => r.userId === userId && r.purpose === purpose && r.createdAt >= since).length;
  }
  async remove(id: string) {
    this.rows = this.rows.filter((r) => r.id !== id);
  }
}

describe('EmailCodesService', () => {
  let store: FakeStore;
  let svc: EmailCodesService;
  let t: number;
  const U = 'user-1';
  const MAIL = 'tutor@correo.mx';
  beforeEach(() => {
    store = new FakeStore();
    svc = new EmailCodesService(store, { jwtRefreshSecret: 'secreto-de-prueba-0123456789' });
    t = Date.UTC(2026, 11, 22, 12, 0, 0);
    svc.now = () => new Date(t);
  });
  const minutos = (m: number) => (t += m * 60_000);

  it('genera 6 dígitos y guarda solo el HMAC, nunca el código', async () => {
    const { code } = await svc.issue(U, 'VERIFY_RECOVERY', MAIL);
    expect(code).toMatch(/^\d{6}$/);
    expect(store.rows[0].codeHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(store.rows)).not.toContain(code);
  });

  it('acepta el código correcto una sola vez', async () => {
    const { code } = await svc.issue(U, 'VERIFY_RECOVERY', MAIL);
    expect(await svc.verify(U, 'VERIFY_RECOVERY', code, MAIL)).toBe(true);
    expect(await svc.verify(U, 'VERIFY_RECOVERY', code, MAIL)).toBe(false);
  });

  it('código incorrecto: falla y suma intento', async () => {
    const { code } = await svc.issue(U, 'VERIFY_RECOVERY', MAIL);
    const mal = code === '000000' ? '000001' : '000000';
    expect(await svc.verify(U, 'VERIFY_RECOVERY', mal, MAIL)).toBe(false);
    expect(store.rows[0].attempts).toBe(1);
    expect(await svc.verify(U, 'VERIFY_RECOVERY', code, MAIL)).toBe(true);
  });

  it('tras 5 intentos fallidos el código queda invalidado, incluso el correcto', async () => {
    const { code } = await svc.issue(U, 'VERIFY_RECOVERY', MAIL);
    const mal = code === '000000' ? '000001' : '000000';
    for (let i = 0; i < CODE_MAX_ATTEMPTS; i++) expect(await svc.verify(U, 'VERIFY_RECOVERY', mal, MAIL)).toBe(false);
    expect(await svc.verify(U, 'VERIFY_RECOVERY', code, MAIL)).toBe(false);
    expect(store.rows[0].attempts).toBe(CODE_MAX_ATTEMPTS);
  });

  it('el 5.º intento correcto todavía vale; el 6.º ya no', async () => {
    const { code } = await svc.issue(U, 'VERIFY_RECOVERY', MAIL);
    const mal = code === '000000' ? '000001' : '000000';
    for (let i = 0; i < CODE_MAX_ATTEMPTS - 1; i++) await svc.verify(U, 'VERIFY_RECOVERY', mal, MAIL);
    expect(await svc.verify(U, 'VERIFY_RECOVERY', code, MAIL)).toBe(true);
  });

  it('expira a los 15 minutos exactos (14:59 sirve, 15:00 no)', async () => {
    const a = await svc.issue(U, 'VERIFY_RECOVERY', MAIL);
    minutos(CODE_TTL_MINUTES - 1);
    t += 59_000;
    expect(await svc.verify(U, 'VERIFY_RECOVERY', a.code, MAIL)).toBe(true);
    const b = await svc.issue(U, 'RESET_PASSWORD', MAIL);
    minutos(CODE_TTL_MINUTES);
    expect(await svc.verify(U, 'RESET_PASSWORD', b.code, MAIL)).toBe(false);
  });

  it('pedir un código nuevo invalida el anterior', async () => {
    const a = await svc.issue(U, 'RESET_PASSWORD', MAIL);
    minutos(1);
    const b = await svc.issue(U, 'RESET_PASSWORD', MAIL);
    if (a.code !== b.code) expect(await svc.verify(U, 'RESET_PASSWORD', a.code, MAIL)).toBe(false);
    expect(await svc.verify(U, 'RESET_PASSWORD', b.code, MAIL)).toBe(true);
  });

  it('un código de VERIFY no sirve para RESET ni en otra cuenta', async () => {
    const { code } = await svc.issue(U, 'VERIFY_RECOVERY', MAIL);
    expect(await svc.verify(U, 'RESET_PASSWORD', code, MAIL)).toBe(false);
    expect(await svc.verify('otro-usuario', 'VERIFY_RECOVERY', code, MAIL)).toBe(false);
    // el hash va ligado a usuario y propósito
    expect(svc.hashCode(U, 'VERIFY_RECOVERY', code)).not.toBe(svc.hashCode(U, 'RESET_PASSWORD', code));
    expect(svc.hashCode(U, 'VERIFY_RECOVERY', code)).not.toBe(svc.hashCode('otro-usuario', 'VERIFY_RECOVERY', code));
  });

  it('si el correo cambió desde que se envió el código, ya no sirve', async () => {
    const { code } = await svc.issue(U, 'VERIFY_RECOVERY', MAIL);
    expect(await svc.verify(U, 'VERIFY_RECOVERY', code, 'otro@correo.mx')).toBe(false);
  });

  it('sin ningún código emitido devuelve false (sin lanzar)', async () => {
    expect(await svc.verify(U, 'RESET_PASSWORD', '123456', MAIL)).toBe(false);
  });

  it('límite de códigos por hora: el 6.º lanza 429 y pasada la hora se puede otra vez', async () => {
    for (let i = 0; i < CODE_MAX_PER_HOUR; i++) await svc.issue(U, 'RESET_PASSWORD', MAIL);
    await expect(svc.issue(U, 'RESET_PASSWORD', MAIL)).rejects.toMatchObject({ status: 429 });
    await expect(svc.issue(U, 'RESET_PASSWORD', MAIL)).rejects.toBeInstanceOf(AppException);
    // otro propósito y otro usuario tienen su propio cupo
    await expect(svc.issue(U, 'VERIFY_RECOVERY', MAIL)).resolves.toBeDefined();
    await expect(svc.issue('otro', 'RESET_PASSWORD', MAIL)).resolves.toBeDefined();
    minutos(61);
    await expect(svc.issue(U, 'RESET_PASSWORD', MAIL)).resolves.toBeDefined();
  });

  it('discard elimina el código huérfano', async () => {
    const { id } = await svc.issue(U, 'RESET_PASSWORD', MAIL);
    await svc.discard(id);
    expect(store.rows).toHaveLength(0);
  });

  it('intentos en paralelo: nunca se aceptan más de 5 comprobaciones', async () => {
    const { code } = await svc.issue(U, 'VERIFY_RECOVERY', MAIL);
    const mal = code === '000000' ? '000001' : '000000';
    await Promise.all(Array.from({ length: 12 }, () => svc.verify(U, 'VERIFY_RECOVERY', mal, MAIL)));
    expect(store.rows[0].attempts).toBeLessThanOrEqual(CODE_MAX_ATTEMPTS);
    expect(await svc.verify(U, 'VERIFY_RECOVERY', code, MAIL)).toBe(false);
  });
});
