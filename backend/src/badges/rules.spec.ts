import { POSITIVE_BADGE_CODES } from '../templates/seed-schemas';
import { AttemptFact, BADGE_RULES, RuleContext } from './rules';
import { diaMexico, fechaMexico, semanaMexico } from './time';

const fact = (submitted: string, created: string, id = 'a'): AttemptFact => ({
  assignmentId: id,
  submittedAt: new Date(submitted),
  assignmentCreatedAt: new Date(created),
});
const ctx = (all: AttemptFact[], extra: Partial<RuleContext> = {}): RuleContext => ({
  current: all[all.length - 1],
  all,
  mediaKeys: [],
  viewedKeys: [],
  ...extra,
});
const rule = (code: string) => BADGE_RULES.find((r) => r.code === code)!;

describe('zona horaria America/Mexico_City', () => {
  it('19:00 en México (01:00Z del día siguiente) sigue siendo el mismo día local', () => {
    expect(fechaMexico(new Date('2026-12-06T01:00:00Z'))).toBe('2026-12-05');
    expect(fechaMexico(new Date('2026-12-06T05:59:00Z'))).toBe('2026-12-05');
    expect(fechaMexico(new Date('2026-12-06T06:00:00Z'))).toBe('2026-12-06');
  });
  it('las semanas van de lunes a domingo en hora local', () => {
    // domingo 6-dic 23:00 México = lunes 7-dic 05:00Z -> sigue en la semana del lunes 30-nov
    expect(semanaMexico(new Date('2026-12-07T05:00:00Z'))).toBe(semanaMexico(new Date('2026-11-30T18:00:00Z')));
    // lunes 7-dic 00:00 México = 06:00Z -> semana siguiente
    expect(semanaMexico(new Date('2026-12-07T06:00:00Z'))).toBe(semanaMexico(new Date('2026-11-30T18:00:00Z')) + 1);
    expect(diaMexico(new Date('2026-12-06T01:00:00Z')) + 1).toBe(diaMexico(new Date('2026-12-06T06:00:00Z')));
  });
});

describe('reglas de badges', () => {
  it('solo existen reglas positivas del catálogo', () => {
    expect(BADGE_RULES.map((r) => r.code).sort()).toEqual([...POSITIVE_BADGE_CODES].sort());
  });

  it('PRIMER_PASO: se otorga con cualquier primer intento', () => {
    expect(rule('PRIMER_PASO').evaluate(ctx([fact('2026-12-05T20:00:00Z', '2026-12-01T00:00:00Z')])).earned).toBe(true);
  });

  it('CONSTANCIA [M-25]: entrega a las 19:00 locales el mismo día de la publicación', () => {
    const r = rule('CONSTANCIA').evaluate(ctx([fact('2026-12-06T01:00:00Z', '2026-12-05T16:00:00Z')]));
    expect(r.earned).toBe(true);
    expect(r.streakCount).toBe(1);
  });

  it('CONSTANCIA: al día siguiente (hora local) no se otorga', () => {
    expect(rule('CONSTANCIA').evaluate(ctx([fact('2026-12-06T07:00:00Z', '2026-12-05T16:00:00Z')])).earned).toBe(false);
  });

  it('CONSTANCIA: cuenta cuántas entregas fueron el mismo día', () => {
    const all = [
      fact('2026-12-01T18:00:00Z', '2026-12-01T15:00:00Z', 'a'),
      fact('2026-12-02T18:00:00Z', '2026-11-30T15:00:00Z', 'b'),
      fact('2026-12-05T18:00:00Z', '2026-12-05T15:00:00Z', 'c'),
    ];
    expect(rule('CONSTANCIA').evaluate(ctx(all)).streakCount).toBe(2);
  });

  it('RACHA_SEMANAL: necesita 2+ semanas consecutivas y cuenta la racha hacia atrás', () => {
    const w = (d: string) => fact(d, '2026-11-01T00:00:00Z');
    expect(rule('RACHA_SEMANAL').evaluate(ctx([w('2026-12-02T18:00:00Z')])).earned).toBe(false);
    expect(rule('RACHA_SEMANAL').evaluate(ctx([w('2026-11-25T18:00:00Z'), w('2026-12-02T18:00:00Z')]))).toEqual({ earned: true, streakCount: 2 });
    // hueco de una semana: la racha vuelve a empezar
    expect(rule('RACHA_SEMANAL').evaluate(ctx([w('2026-11-11T18:00:00Z'), w('2026-11-25T18:00:00Z'), w('2026-12-02T18:00:00Z')])).streakCount).toBe(2);
    // varias entregas en la misma semana no suman semanas
    expect(rule('RACHA_SEMANAL').evaluate(ctx([w('2026-12-01T18:00:00Z'), w('2026-12-02T18:00:00Z')])).earned).toBe(false);
  });

  it('RACHA_SEMANAL: usa semanas locales (domingo 23:00 México pertenece a su semana)', () => {
    const w = (d: string) => fact(d, '2026-11-01T00:00:00Z');
    // miércoles 2-dic y domingo 6-dic 23:00 México (7-dic 05:00Z = lunes en UTC): MISMA semana local -> sin racha
    expect(rule('RACHA_SEMANAL').evaluate(ctx([w('2026-12-02T18:00:00Z'), w('2026-12-07T05:00:00Z')])).earned).toBe(false);
  });

  it('EXPLORADOR: requiere material y haberlo abierto todo', () => {
    const base = [fact('2026-12-05T20:00:00Z', '2026-12-05T10:00:00Z')];
    expect(rule('EXPLORADOR').evaluate(ctx(base)).earned).toBe(false); // sin material
    expect(rule('EXPLORADOR').evaluate(ctx(base, { mediaKeys: ['a', 'b'], viewedKeys: ['a'] })).earned).toBe(false);
    expect(rule('EXPLORADOR').evaluate(ctx(base, { mediaKeys: ['a', 'b'], viewedKeys: ['b', 'a'] })).earned).toBe(true);
  });

  it('ninguna regla depende de comparar alumnos ni del puntaje (el contexto no los contiene)', () => {
    const keys = Object.keys(ctx([fact('2026-12-05T20:00:00Z', '2026-12-05T10:00:00Z')]));
    expect(keys.sort()).toEqual(['all', 'current', 'mediaKeys', 'viewedKeys']);
    expect(JSON.stringify(ctx([fact('2026-12-05T20:00:00Z', '2026-12-05T10:00:00Z')]))).not.toMatch(/score|total|responseMs/);
  });
});
