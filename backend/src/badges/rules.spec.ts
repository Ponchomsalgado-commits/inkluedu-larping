import { POSITIVE_BADGE_CODES, SEED_BADGES, renderBadgeText, TOTAL_MINIJUEGOS } from '../catalog/badge-catalog';
import { SEED_TEMPLATES } from '../templates/seed-schemas';
import { AttemptFact, BADGE_RULES, mejorRachaDeAciertos, nivelPara, RuleContext } from './rules';
import { diaMexico, diaSemanaMexico, fechaMexico, horaMexico, mesDiaMexico, semanaMexico } from './time';

let seq = 0;
/** Entrega de prueba: por defecto a las 12:00 locales del 2-dic-2026, publicada el 1-dic, sin fecha límite. */
const fact = (o: Partial<AttemptFact> & { at?: string } = {}): AttemptFact => ({
  assignmentId: `a${++seq}`,
  classroomId: 'c1',
  submittedAt: new Date(o.at ?? '2026-12-02T18:00:00Z'),
  assignmentCreatedAt: new Date('2026-12-01T16:00:00Z'),
  dueDate: null,
  editedAt: null,
  late: false,
  score: 2,
  total: 3,
  templateType: 'opcion_multiple',
  templateSkin: 'rana_nenufar',
  mediaKeys: [],
  ...o,
});
const dia = (n: number, hora = '18:00:00Z') => `2026-11-${String(n).padStart(2, '0')}T${hora}`;
const ctx = (all: AttemptFact[] = [], extra: Partial<RuleContext> = {}): RuleContext => ({
  all,
  views: [],
  correctTotal: 0,
  mejorRachaAciertos: 0,
  practice: [],
  classroomsJoined: 0,
  salones: [],
  user: { avatarId: null, bannerId: null, showcase: [], passwordChangedAt: null, recoveryEmailVerifiedAt: null },
  earnedOthers: 0,
  ...extra,
});
const rule = (code: string) => BADGE_RULES.find((r) => r.code === code)!;
const valor = (code: string, c: RuleContext) => rule(code).value(c);
const nivel = (code: string, c: RuleContext) => nivelPara(rule(code).thresholds, valor(code, c));

describe('zona horaria America/Mexico_City', () => {
  it('19:00 en México (01:00Z del día siguiente) sigue siendo el mismo día local', () => {
    expect(fechaMexico(new Date('2026-12-06T01:00:00Z'))).toBe('2026-12-05');
    expect(fechaMexico(new Date('2026-12-06T05:59:00Z'))).toBe('2026-12-05');
    expect(fechaMexico(new Date('2026-12-06T06:00:00Z'))).toBe('2026-12-06');
  });
  it('las semanas van de lunes a domingo en hora local', () => {
    expect(semanaMexico(new Date('2026-12-07T05:00:00Z'))).toBe(semanaMexico(new Date('2026-11-30T18:00:00Z')));
    expect(semanaMexico(new Date('2026-12-07T06:00:00Z'))).toBe(semanaMexico(new Date('2026-11-30T18:00:00Z')) + 1);
    expect(diaMexico(new Date('2026-12-06T01:00:00Z')) + 1).toBe(diaMexico(new Date('2026-12-06T06:00:00Z')));
  });
  it('hora, día de la semana y mes/día locales', () => {
    expect(horaMexico(new Date('2026-12-02T13:59:00Z'))).toBe(7);
    expect(horaMexico(new Date('2026-12-02T14:00:00Z'))).toBe(8);
    expect(horaMexico(new Date('2026-12-02T06:00:00Z'))).toBe(0); // medianoche local, no "24"
    expect(diaSemanaMexico(new Date('2026-12-19T18:00:00Z'))).toBe(6); // sábado
    expect(diaSemanaMexico(new Date('2026-12-20T18:00:00Z'))).toBe(0); // domingo
    expect(diaSemanaMexico(new Date('2026-12-21T18:00:00Z'))).toBe(1); // lunes
    // domingo 23:00 local = lunes 05:00Z: sigue siendo domingo
    expect(diaSemanaMexico(new Date('2026-12-21T05:00:00Z'))).toBe(0);
    expect(mesDiaMexico(new Date('2027-01-01T03:00:00Z'))).toEqual({ mes: 12, dia: 31 });
  });
});

describe('niveles y textos', () => {
  it('nivelPara cuenta los umbrales alcanzados', () => {
    expect(nivelPara([3, 10, 25], 0)).toBe(0);
    expect(nivelPara([3, 10, 25], 2)).toBe(0);
    expect(nivelPara([3, 10, 25], 3)).toBe(1);
    expect(nivelPara([3, 10, 25], 24)).toBe(2);
    expect(nivelPara([3, 10, 25], 25)).toBe(3);
    expect(nivelPara([3, 10, 25], 9999)).toBe(3);
  });
  it('renderBadgeText: {n} y singular/plural', () => {
    expect(renderBadgeText('Completa {n} {actividad|actividades}.', 1)).toBe('Completa 1 actividad.');
    expect(renderBadgeText('Completa {n} {actividad|actividades}.', 5)).toBe('Completa 5 actividades.');
    expect(renderBadgeText('Sin plantilla.', 5)).toBe('Sin plantilla.');
  });
});

describe('integridad del catálogo', () => {
  it('cada regla tiene su insignia y viceversa, sin códigos repetidos', () => {
    const reglas = BADGE_RULES.map((r) => r.code);
    expect(new Set(reglas).size).toBe(reglas.length);
    expect(new Set(POSITIVE_BADGE_CODES).size).toBe(POSITIVE_BADGE_CODES.length);
    expect([...reglas].sort()).toEqual([...POSITIVE_BADGE_CODES].sort());
  });
  it('los umbrales de la regla coinciden con los del catálogo y son ascendentes y positivos', () => {
    for (const b of SEED_BADGES) {
      const r = rule(b.code);
      expect(r.thresholds).toEqual(b.thresholds);
      expect(b.thresholds.length).toBeGreaterThanOrEqual(1);
      expect(b.thresholds.length).toBeLessThanOrEqual(5);
      expect(b.thresholds.every((t, i) => t >= 1 && (i === 0 || t > b.thresholds[i - 1]))).toBe(true);
    }
  });
  it('todas tienen nombre, descripción y cómo se gana; las de un nivel no llevan plantilla', () => {
    for (const b of SEED_BADGES) {
      expect(b.name.length).toBeGreaterThan(0);
      expect(b.description.length).toBeGreaterThan(0);
      expect(b.criteria.length).toBeGreaterThan(0);
      expect(b.name.length).toBeLessThanOrEqual(80);
      for (const t of [b.description, b.criteria]) {
        expect(renderBadgeText(t, b.thresholds[0])).not.toMatch(/[{}]/);
      }
      if (b.thresholds.length === 1 && b.thresholds[0] === 1) expect(b.description + b.criteria).not.toMatch(/\{n\}/);
    }
  });
  it('TOTAL_MINIJUEGOS coincide con las plantillas del catálogo', () => {
    expect(TOTAL_MINIJUEGOS).toBe(new Set(SEED_TEMPLATES.map((t) => `${t.type}|${t.skin}`)).size);
  });
  it('COLECCIONISTA es la única meta-insignia', () => {
    expect(BADGE_RULES.filter((r) => r.meta).map((r) => r.code)).toEqual(['COLECCIONISTA']);
  });
  it('ninguna regla lanza con un historial vacío', () => {
    for (const r of BADGE_RULES) {
      const v = r.value(ctx());
      expect(Number.isFinite(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(nivelPara(r.thresholds, v)).toBe(0);
    }
  });
  it('el contexto no contiene nada de otros alumnos ni de velocidad de respuesta', () => {
    const txt = JSON.stringify(ctx([fact()]));
    expect(txt).not.toMatch(/responseMs|ranking|otros/i);
  });
});

describe('insignias de un solo nivel', () => {
  it('PRIMER_PASO: con cualquier primera entrega, aunque sea de 0 aciertos', () => {
    expect(valor('PRIMER_PASO', ctx())).toBe(0);
    expect(valor('PRIMER_PASO', ctx([fact({ score: 0 })]))).toBe(1);
  });
  it('BIENVENIDO y ESTRENO_MATERIAL', () => {
    expect(valor('BIENVENIDO', ctx([], { classroomsJoined: 0 }))).toBe(0);
    expect(valor('BIENVENIDO', ctx([], { classroomsJoined: 1 }))).toBe(1);
    expect(valor('ESTRENO_MATERIAL', ctx())).toBe(0);
    expect(valor('ESTRENO_MATERIAL', ctx([], { views: [{ assignmentId: 'a', mediaKey: 'k', viewedAt: new Date() }] }))).toBe(1);
  });
  it('perfil: foto, banner, vitrina llena y perfil completo', () => {
    const user = (u: Partial<RuleContext['user']>) => ctx([], { user: { avatarId: null, bannerId: null, showcase: [], passwordChangedAt: null, recoveryEmailVerifiedAt: null, ...u } });
    expect(valor('CARA_NUEVA', user({ avatarId: 'avatar-01' }))).toBe(1);
    expect(valor('CARA_NUEVA', user({}))).toBe(0);
    expect(valor('CON_ESTILO', user({ bannerId: 'banner-01' }))).toBe(1);
    expect(valor('VITRINA_LLENA', user({ showcase: ['A', 'B'] }))).toBe(0);
    expect(valor('VITRINA_LLENA', user({ showcase: ['A', 'B', 'C'] }))).toBe(1);
    expect(valor('TODO_UN_PERSONAJE', user({ avatarId: 'a', bannerId: 'b' }))).toBe(0);
    expect(valor('TODO_UN_PERSONAJE', user({ avatarId: 'a', showcase: ['A'] }))).toBe(0);
    expect(valor('TODO_UN_PERSONAJE', user({ avatarId: 'a', bannerId: 'b', showcase: ['A'] }))).toBe(1);
  });
  it('CONTRASENA_RENOVADA', () => {
    expect(valor('CONTRASENA_RENOVADA', ctx())).toBe(0);
    expect(valor('CONTRASENA_RENOVADA', ctx([], { user: { avatarId: null, bannerId: null, showcase: [], passwordChangedAt: new Date(), recoveryEmailVerifiedAt: null } }))).toBe(1);
    expect(valor('CUENTA_SEGURA', ctx([], { user: { avatarId: null, bannerId: null, showcase: [], passwordChangedAt: null, recoveryEmailVerifiedAt: null } }))).toBe(0);
    expect(valor('CUENTA_SEGURA', ctx([], { user: { avatarId: null, bannerId: null, showcase: [], passwordChangedAt: null, recoveryEmailVerifiedAt: new Date() } }))).toBe(1);
  });
  it('PROBANDO_PERFECCION: solo el 100 %, no el 99 %; y total 0 no cuenta', () => {
    expect(valor('PROBANDO_PERFECCION', ctx([fact({ score: 9, total: 10 })]))).toBe(0);
    expect(valor('PROBANDO_PERFECCION', ctx([fact({ score: 10, total: 10 })]))).toBe(1);
    expect(valor('PROBANDO_PERFECCION', ctx([fact({ score: 0, total: 0 })]))).toBe(0);
  });
  it('TODOS_LOS_JUEGOS: combinaciones distintas de tipo y piel', () => {
    const j = (templateType: string, templateSkin: string) => fact({ templateType, templateSkin });
    expect(valor('TODOS_LOS_JUEGOS', ctx([j('opcion_multiple', 'rana_nenufar'), j('opcion_multiple', 'rana_nenufar')]))).toBe(1);
    expect(nivel('TODOS_LOS_JUEGOS', ctx([j('opcion_multiple', 'rana_nenufar'), j('seleccionar_objetivo', 'rana_nenufar')]))).toBe(0);
    expect(
      nivel('TODOS_LOS_JUEGOS', ctx([j('opcion_multiple', 'rana_nenufar'), j('seleccionar_objetivo', 'rana_nenufar'), j('seleccionar_objetivo', 'mariposa_flor')])),
    ).toBe(1);
    expect(valor('TODOS_LOS_JUEGOS', ctx([fact({ templateType: null, templateSkin: null })]))).toBe(0);
  });
  it('MANANERO: 7:59 sí, 8:00 no (hora local)', () => {
    expect(valor('MANANERO', ctx([fact({ at: '2026-12-02T13:59:00Z' })]))).toBe(1);
    expect(valor('MANANERO', ctx([fact({ at: '2026-12-02T14:00:00Z' })]))).toBe(0);
  });
  it('FIN_DE_SEMANA: sábado y domingo locales; el domingo 23:00 local sigue siéndolo', () => {
    expect(valor('FIN_DE_SEMANA', ctx([fact({ at: '2026-12-18T18:00:00Z' })]))).toBe(0); // viernes
    expect(valor('FIN_DE_SEMANA', ctx([fact({ at: '2026-12-19T18:00:00Z' })]))).toBe(1); // sábado
    expect(valor('FIN_DE_SEMANA', ctx([fact({ at: '2026-12-21T05:00:00Z' })]))).toBe(1); // domingo 23:00 local
    expect(valor('FIN_DE_SEMANA', ctx([fact({ at: '2026-12-21T18:00:00Z' })]))).toBe(0); // lunes
  });
  it('REGRESO: 13 días sin actividad no, 14 sí; la primera entrega nunca cuenta', () => {
    expect(valor('REGRESO', ctx([fact({ at: dia(1) })]))).toBe(0);
    expect(valor('REGRESO', ctx([fact({ at: dia(1) }), fact({ at: dia(14) })]))).toBe(0);
    expect(valor('REGRESO', ctx([fact({ at: dia(1) }), fact({ at: dia(15) })]))).toBe(1);
  });
  it('MAS_VALE_TARDE: entregar ya atrasada', () => {
    expect(valor('MAS_VALE_TARDE', ctx([fact({ late: false })]))).toBe(0);
    expect(valor('MAS_VALE_TARDE', ctx([fact({ late: true })]))).toBe(1);
  });
  it('EN_ASCENSO: tres mejoras seguidas (4 entregas); un empate o una baja rompe la racha', () => {
    const p = (...scores: number[]) => ctx(scores.map((s, i) => fact({ at: dia(i + 1), score: s, total: 10 })));
    expect(valor('EN_ASCENSO', p(1, 2, 3))).toBe(0);
    expect(valor('EN_ASCENSO', p(1, 2, 3, 4))).toBe(1);
    expect(valor('EN_ASCENSO', p(1, 2, 2, 4))).toBe(0);
    expect(valor('EN_ASCENSO', p(5, 1, 2, 3, 4))).toBe(1); // la ventana puede empezar en cualquier parte
    expect(valor('EN_ASCENSO', p(4, 3, 2, 1))).toBe(0);
  });
  it('EN_ASCENSO compara porcentajes, no puntos (actividades de distinto tamaño)', () => {
    const c = ctx([
      fact({ at: dia(1), score: 1, total: 2 }), // 50 %
      fact({ at: dia(2), score: 6, total: 10 }), // 60 %
      fact({ at: dia(3), score: 7, total: 10 }), // 70 %
      fact({ at: dia(4), score: 4, total: 5 }), // 80 %
    ]);
    expect(valor('EN_ASCENSO', c)).toBe(1);
  });
  it('RACHA_PERFECTA: tres 100 % seguidos', () => {
    const t = (n: number) => fact({ at: dia(n), score: 3, total: 3 });
    const mal = (n: number) => fact({ at: dia(n), score: 2, total: 3 });
    expect(valor('RACHA_PERFECTA', ctx([t(1), t(2)]))).toBe(0);
    expect(valor('RACHA_PERFECTA', ctx([t(1), t(2), t(3)]))).toBe(1);
    expect(valor('RACHA_PERFECTA', ctx([t(1), t(2), mal(3), t(4)]))).toBe(0);
  });
  it('AL_DIA_CAMBIOS: entregar después de la edición del profe', () => {
    const edit = new Date('2026-12-02T10:00:00Z');
    expect(valor('AL_DIA_CAMBIOS', ctx([fact({ editedAt: edit, at: '2026-12-02T09:00:00Z' })]))).toBe(0);
    expect(valor('AL_DIA_CAMBIOS', ctx([fact({ editedAt: edit, at: '2026-12-02T11:00:00Z' })]))).toBe(1);
    expect(valor('AL_DIA_CAMBIOS', ctx([fact({ editedAt: null })]))).toBe(0);
  });
  it('SALON_AL_CORRIENTE: todas las actividades con minijuego de un salón (mínimo 3)', () => {
    const e = (classroomId: string) => fact({ classroomId });
    expect(valor('SALON_AL_CORRIENTE', ctx([e('c1'), e('c1')], { salones: [{ classroomId: 'c1', actividades: 2 }] }))).toBe(0); // menos de 3
    expect(valor('SALON_AL_CORRIENTE', ctx([e('c1'), e('c1')], { salones: [{ classroomId: 'c1', actividades: 3 }] }))).toBe(0);
    expect(valor('SALON_AL_CORRIENTE', ctx([e('c1'), e('c1'), e('c1')], { salones: [{ classroomId: 'c1', actividades: 3 }] }))).toBe(1);
    expect(valor('SALON_AL_CORRIENTE', ctx([e('c2'), e('c2'), e('c2')], { salones: [{ classroomId: 'c1', actividades: 3 }] }))).toBe(0);
  });
  it('FIESTAS: 19-dic no, 20-dic sí, 6-ene sí, 7-ene no (hora local)', () => {
    const f = (at: string) => valor('FIESTAS', ctx([fact({ at })]));
    expect(f('2026-12-19T18:00:00Z')).toBe(0);
    expect(f('2026-12-20T18:00:00Z')).toBe(1);
    expect(f('2026-12-20T05:59:00Z')).toBe(0); // todavía 19-dic 23:59 local
    expect(f('2027-01-06T18:00:00Z')).toBe(1);
    expect(f('2027-01-07T05:59:00Z')).toBe(1); // 6-ene 23:59 local
    expect(f('2027-01-07T06:00:00Z')).toBe(0);
    expect(f('2026-06-15T18:00:00Z')).toBe(0);
  });
});

describe('insignias con niveles (umbral exacto: n-1 no sube, n sí)', () => {
  /** Verifica cada umbral de [code] fabricando un contexto que produce exactamente ese valor. */
  const sube = (code: string, armar: (n: number) => RuleContext) => {
    const r = rule(code);
    r.thresholds.forEach((t, i) => {
      expect(nivelPara(r.thresholds, r.value(armar(t - 1)))).toBe(i);
      expect(nivelPara(r.thresholds, r.value(armar(t)))).toBe(i + 1);
    });
  };
  const n = <T>(k: number, f: (i: number) => T) => Array.from({ length: Math.max(0, k) }, (_, i) => f(i));

  it('APRENDIZ: total de actividades', () => sube('APRENDIZ', (k) => ctx(n(k, () => fact()))));

  it('CONSTANCIA: entregas el mismo día de la publicación', () =>
    sube('CONSTANCIA', (k) => ctx(n(k, () => fact({ at: '2026-12-01T20:00:00Z' })))));
  it('CONSTANCIA: al día siguiente (hora local) no cuenta; 19:00 local sí', () => {
    expect(valor('CONSTANCIA', ctx([fact({ at: '2026-12-06T07:00:00Z', assignmentCreatedAt: new Date('2026-12-05T16:00:00Z') })]))).toBe(0);
    expect(valor('CONSTANCIA', ctx([fact({ at: '2026-12-06T01:00:00Z', assignmentCreatedAt: new Date('2026-12-05T16:00:00Z') })]))).toBe(1);
  });

  it('RACHA_SEMANAL: semanas seguidas hasta la última entrega', () => {
    expect(valor('RACHA_SEMANAL', ctx())).toBe(0);
    // k semanas consecutivas, una entrega por semana (lunes), de la más antigua a la más reciente
    sube('RACHA_SEMANAL', (k) =>
      ctx(n(k, (i) => fact({ at: new Date(Date.UTC(2026, 11, 7) - (k - 1 - i) * 7 * 86_400_000 + 18 * 3_600_000).toISOString() }))),
    );
  });
  it('RACHA_SEMANAL: un hueco reinicia; varias entregas en una semana no suman; domingo 23:00 local es de su semana', () => {
    const w = (d: string) => fact({ at: d });
    expect(valor('RACHA_SEMANAL', ctx([w('2026-11-11T18:00:00Z'), w('2026-11-25T18:00:00Z'), w('2026-12-02T18:00:00Z')]))).toBe(2);
    expect(valor('RACHA_SEMANAL', ctx([w('2026-12-01T18:00:00Z'), w('2026-12-02T18:00:00Z')]))).toBe(1);
    expect(valor('RACHA_SEMANAL', ctx([w('2026-12-02T18:00:00Z'), w('2026-12-07T05:00:00Z')]))).toBe(1);
  });

  it('EXPLORADOR: cuenta actividades con todo el material abierto antes de entregar', () => {
    const conMaterial = (k: number, vistoAntes = true) => {
      const all = n(k, (i) => fact({ assignmentId: `m${i}`, mediaKeys: ['x', 'y'], at: '2026-12-02T18:00:00Z' }));
      const views = all.flatMap((a) =>
        ['x', 'y'].map((mediaKey) => ({ assignmentId: a.assignmentId, mediaKey, viewedAt: new Date(vistoAntes ? '2026-12-02T17:00:00Z' : '2026-12-02T19:00:00Z') })),
      );
      return ctx(all, { views });
    };
    sube('EXPLORADOR', (k) => conMaterial(k));
    expect(valor('EXPLORADOR', conMaterial(3, false))).toBe(0); // lo abrió después de entregar
    expect(valor('EXPLORADOR', ctx([fact()]))).toBe(0); // sin material
  });
  it('EXPLORADOR: falta una pieza de material -> no cuenta', () => {
    const a = fact({ assignmentId: 'q', mediaKeys: ['x', 'y'] });
    const v = [{ assignmentId: 'q', mediaKey: 'x', viewedAt: new Date('2026-12-02T10:00:00Z') }];
    expect(valor('EXPLORADOR', ctx([a], { views: v }))).toBe(0);
  });

  it('A_TIEMPO: solo actividades con fecha y sin atraso', () => {
    sube('A_TIEMPO', (k) => ctx(n(k, () => fact({ dueDate: new Date('2026-12-10T00:00:00Z') }))));
    expect(valor('A_TIEMPO', ctx([fact({ dueDate: null }), fact({ dueDate: new Date('2026-12-10T00:00:00Z'), late: true })]))).toBe(0);
  });

  it('MADRUGADOR: 24 h o más antes de la fecha límite (23:59 de anticipación no cuenta)', () => {
    const due = new Date('2026-12-10T18:00:00Z');
    sube('MADRUGADOR', (k) => ctx(n(k, () => fact({ dueDate: due, at: '2026-12-09T17:00:00Z' }))));
    expect(valor('MADRUGADOR', ctx([fact({ dueDate: due, at: '2026-12-09T18:01:00Z' })]))).toBe(0);
    expect(valor('MADRUGADOR', ctx([fact({ dueDate: due, at: '2026-12-09T18:00:00Z' })]))).toBe(1);
    expect(valor('MADRUGADOR', ctx([fact({ dueDate: null })]))).toBe(0);
  });

  describe('SUPERACION: tu práctica contra tu propia entrega', () => {
    const real = (id: string, score: number, total: number) => fact({ assignmentId: id, score, total });
    it('cuenta una vez por actividad y solo si la práctica supera la entrega real', () => {
      sube('SUPERACION', (k) =>
        ctx(n(k, (i) => real(`s${i}`, 1, 4)), { practice: n(k, (i) => ({ assignmentId: `s${i}`, score: 3, total: 4 })) }),
      );
    });
    it('igual o peor no cuenta; sin entrega real no cuenta; compara porcentajes', () => {
      expect(valor('SUPERACION', ctx([real('a', 3, 4)], { practice: [{ assignmentId: 'a', score: 3, total: 4 }] }))).toBe(0);
      expect(valor('SUPERACION', ctx([real('a', 3, 4)], { practice: [{ assignmentId: 'a', score: 2, total: 4 }] }))).toBe(0);
      expect(valor('SUPERACION', ctx([], { practice: [{ assignmentId: 'a', score: 4, total: 4 }] }))).toBe(0);
      expect(valor('SUPERACION', ctx([real('a', 1, 2)], { practice: [{ assignmentId: 'a', score: 7, total: 10 }] }))).toBe(1); // 50 % -> 70 %
    });
  });

  it('LECTOR: materiales distintos (abrir dos veces el mismo no suma)', () => {
    const vistas = (k: number) => n(k, (i) => ({ assignmentId: 'a', mediaKey: `k${i}`, viewedAt: new Date() }));
    sube('LECTOR', (k) => ctx([], { views: vistas(k) }));
    expect(valor('LECTOR', ctx([], { views: [...vistas(3), ...vistas(3)] }))).toBe(3);
    // misma clave en otra actividad = otro material
    expect(valor('LECTOR', ctx([], { views: [{ assignmentId: 'a', mediaKey: 'k', viewedAt: new Date() }, { assignmentId: 'b', mediaKey: 'k', viewedAt: new Date() }] }))).toBe(2);
  });

  it('MARATON: mayor cantidad de entregas en una misma semana local', () => {
    sube('MARATON', (k) => ctx(n(k, () => fact({ at: '2026-12-02T18:00:00Z' }))));
    // entregas repartidas en semanas distintas no se suman
    expect(valor('MARATON', ctx([fact({ at: '2026-11-25T18:00:00Z' }), fact({ at: '2026-12-02T18:00:00Z' })]))).toBe(1);
  });

  it('DIA_PRODUCTIVO: mayor cantidad de entregas en un mismo día local', () => {
    sube('DIA_PRODUCTIVO', (k) => ctx(n(k, () => fact({ at: '2026-12-02T18:00:00Z' }))));
    // 23:00 y 01:00 locales (a ambos lados de la medianoche) son días distintos
    expect(valor('DIA_PRODUCTIVO', ctx([fact({ at: '2026-12-03T05:00:00Z' }), fact({ at: '2026-12-03T07:00:00Z' })]))).toBe(1);
  });

  it('VETERANO: días entre la primera y la última entrega', () => {
    sube('VETERANO', (k) => ctx([fact({ at: '2026-01-01T18:00:00Z' }), fact({ at: new Date(Date.UTC(2026, 0, 1, 18) + k * 86_400_000).toISOString() })]));
    expect(valor('VETERANO', ctx([fact()]))).toBe(0);
  });

  it('DIAS_ACTIVOS: días locales distintos', () => {
    sube('DIAS_ACTIVOS', (k) => ctx(n(k, (i) => fact({ at: new Date(Date.UTC(2026, 0, 1, 18) + i * 86_400_000).toISOString() }))));
    expect(valor('DIAS_ACTIVOS', ctx([fact({ at: '2026-12-02T18:00:00Z' }), fact({ at: '2026-12-02T19:00:00Z' })]))).toBe(1);
  });

  it('IMPECABLE: entregas seguidas sin atraso, contadas hacia atrás; un atraso la reinicia', () => {
    sube('IMPECABLE', (k) => ctx(n(k, (i) => fact({ at: dia(1 + (i % 28)) }))));
    const c = ctx([fact({ at: dia(1) }), fact({ at: dia(2), late: true }), fact({ at: dia(3) }), fact({ at: dia(4) })]);
    expect(valor('IMPECABLE', c)).toBe(2);
    expect(valor('IMPECABLE', ctx([fact({ at: dia(1) }), fact({ at: dia(2), late: true })]))).toBe(0);
  });

  it('ACIERTOS y RACHA_ACIERTOS toman el valor del contexto', () => {
    sube('ACIERTOS', (k) => ctx([], { correctTotal: k }));
    sube('RACHA_ACIERTOS', (k) => ctx([], { mejorRachaAciertos: k }));
  });

  it('COLECCIONISTA: cuenta las demás insignias ganadas', () => {
    sube('COLECCIONISTA', (k) => ctx([], { earnedOthers: k }));
  });

  it('una entrega con 0 aciertos suma igual a las insignias de constancia (nada depende de la nota)', () => {
    const c = ctx([fact({ score: 0, total: 5, at: '2026-12-01T20:00:00Z' })]);
    expect(valor('APRENDIZ', c)).toBe(1);
    expect(valor('CONSTANCIA', c)).toBe(1);
    expect(valor('PRIMER_PASO', c)).toBe(1);
  });
});

describe('mejorRachaDeAciertos', () => {
  const r = (attemptId: string, q: number, isCorrect: boolean) => ({ attemptId, questionId: `q${q}`, isCorrect });
  it('ordena por número de pregunta (q10 va después de q2) y no cruza actividades', () => {
    expect(mejorRachaDeAciertos([])).toBe(0);
    expect(mejorRachaDeAciertos([r('a', 1, true), r('a', 2, true), r('a', 3, false), r('a', 4, true)])).toBe(2);
    expect(mejorRachaDeAciertos([r('a', 10, true), r('a', 2, true), r('a', 3, true)])).toBe(3);
    expect(mejorRachaDeAciertos([r('a', 1, true), r('a', 2, true), r('b', 1, true), r('b', 2, true)])).toBe(2);
    expect(mejorRachaDeAciertos([r('a', 1, false), r('a', 2, false)])).toBe(0);
  });
});
