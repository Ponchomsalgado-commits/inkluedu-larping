import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/models/asignacion.dart';
import 'package:inkluedu_mobile/models/usuario.dart';
import 'package:inkluedu_mobile/screens/asignacion_screen.dart';
import 'package:inkluedu_mobile/services/ajustes_controller.dart';
import 'package:inkluedu_mobile/services/avisos/aviso_tarea_cercana.dart';
import 'package:inkluedu_mobile/services/avisos/avisos_insignias.dart';
import 'package:inkluedu_mobile/services/avisos/controlador_avisos.dart';
import 'package:inkluedu_mobile/services/avisos/recordatorios.dart';
import 'package:inkluedu_mobile/services/servicios.dart';
import 'package:inkluedu_mobile/theme/app_theme.dart';
import 'package:inkluedu_mobile/widgets/capa_avisos.dart';

import 'helpers.dart';

final _ahora = DateTime.utc(2030, 5, 1, 12);

AsignacionResumen _a(
  String id, {
  DateTime? due,
  EstadoAsignacion estado = EstadoAsignacion.pendiente,
  String titulo = 'Cuento',
  String salon = 'Lectura 3A',
}) => AsignacionResumen(
  id: id,
  title: titulo,
  classroomId: 'c1',
  classroomName: salon,
  dueDate: due,
  estado: estado,
);

class NotificadorFalso implements NotificadorLocal {
  final Map<int, RecordatorioPlan> programadas = {};
  int cancelarTodoLlamadas = 0;
  int pedidos = 0;
  bool falla = false;
  PermisoNotificaciones estado = PermisoNotificaciones.noPedido;

  @override
  Future<void> programar(RecordatorioPlan plan) async {
    if (falla) throw StateError('plugin roto');
    programadas[plan.id] = plan;
  }

  @override
  Future<void> cancelar(int id) async => programadas.remove(id);
  @override
  Future<void> cancelarTodo() async {
    cancelarTodoLlamadas++;
    programadas.clear();
  }

  @override
  Future<PermisoNotificaciones> permiso() async => estado;
  @override
  Future<bool> pedirPermiso() async {
    pedidos++;
    return false;
  }

  @override
  Future<void> abrirAjustesDelSistema() async {}
}

class AvisoPrueba extends AvisoApp {
  AvisoPrueba(this.clave, {this.mostrados});
  @override
  final String clave;
  final List<String>? mostrados;
  @override
  String get titulo => 't$clave';
  @override
  String get mensaje => 'm';
  @override
  void alMostrar() => mostrados?.add(clave);
}

void main() {
  group('planearRecordatorios', () {
    List<RecordatorioPlan> plan(
      List<AsignacionResumen> l, {
      bool activo = true,
      Set<String> hechas = const {},
    }) => planearRecordatorios(
      usuarioId: 'u1',
      asignaciones: l,
      ahora: _ahora,
      activo: activo,
      hechasLocal: hechas,
    );

    test('programa 24 h antes si la fecha está a más de 24 h', () {
      final due = _ahora.add(const Duration(hours: 30));
      final p = plan([_a('a1', due: due)]);
      expect(p, hasLength(1));
      expect(p.first.cuando, due.subtract(const Duration(hours: 24)));
      expect(p.first.cuerpo, contains('Mañana vence «Cuento» en Lectura 3A'));
    });

    test('no programa: menos de 24 h, exactamente 24 h, sin fecha, atrasada, entregada', () {
      expect(plan([_a('a', due: _ahora.add(const Duration(hours: 23)))]), isEmpty);
      expect(plan([_a('a', due: _ahora.add(const Duration(hours: 24)))]), isEmpty);
      expect(plan([_a('a')]), isEmpty);
      expect(
        plan([_a('a', due: _ahora.add(const Duration(days: 3)), estado: EstadoAsignacion.atrasada)]),
        isEmpty,
      );
      expect(
        plan([_a('a', due: _ahora.add(const Duration(days: 3)), estado: EstadoAsignacion.completada)]),
        isEmpty,
      );
      expect(plan([_a('a', due: _ahora.add(const Duration(days: 3)))], hechas: {'a'}), isEmpty);
      expect(plan([_a('a', due: _ahora.subtract(const Duration(days: 1)))]), isEmpty);
    });

    test('con el interruptor apagado no programa nada', () {
      expect(plan([_a('a', due: _ahora.add(const Duration(days: 3)))], activo: false), isEmpty);
    });

    test('id estable y sin duplicados', () {
      expect(idRecordatorio('abc'), idRecordatorio('abc'));
      expect(idRecordatorio('abc'), isNot(idRecordatorio('abd')));
      expect(idRecordatorio('abc'), greaterThanOrEqualTo(0));
      final d = _ahora.add(const Duration(days: 3));
      expect(plan([_a('x', due: d), _a('x', due: d)]), hasLength(1));
    });
  });

  group('RecordatoriosService.reconciliar', () {
    late NotificadorFalso n;
    late CajaMemoria caja;
    late DateTime ahora;
    late RecordatoriosService s;

    setUp(() {
      n = NotificadorFalso();
      caja = CajaMemoria();
      ahora = _ahora;
      s = RecordatoriosService(notificador: n, caja: caja, ahora: () => ahora);
    });

    final lejos = _ahora.add(const Duration(days: 3));

    test('reconciliar dos veces no duplica ni reprograma', () async {
      var llamadas = 0;
      final n2 = _Contador(n, () => llamadas++);
      s = RecordatoriosService(notificador: n2, caja: caja, ahora: () => ahora);
      await s.reconciliar(usuarioId: 'u1', asignaciones: [_a('a1', due: lejos)]);
      await s.reconciliar(usuarioId: 'u1', asignaciones: [_a('a1', due: lejos)]);
      expect(n.programadas, hasLength(1));
      expect(llamadas, 1);
    });

    test('cambiar la fecha reprograma a la nueva hora', () async {
      await s.reconciliar(usuarioId: 'u1', asignaciones: [_a('a1', due: lejos)]);
      final nueva = lejos.add(const Duration(days: 2));
      await s.reconciliar(usuarioId: 'u1', asignaciones: [_a('a1', due: nueva)]);
      expect(n.programadas.values.single.cuando, nueva.subtract(const Duration(hours: 24)));
    });

    test('entregar, quitar la fecha o salir del salón cancelan', () async {
      await s.reconciliar(usuarioId: 'u1', asignaciones: [_a('a1', due: lejos), _a('a2', due: lejos)]);
      expect(n.programadas, hasLength(2));
      await s.reconciliar(
        usuarioId: 'u1',
        asignaciones: [_a('a1', due: lejos, estado: EstadoAsignacion.completada)],
      );
      expect(n.programadas, isEmpty);
      await s.reconciliar(usuarioId: 'u1', asignaciones: [_a('a1', due: lejos)]);
      await s.reconciliar(usuarioId: 'u1', asignaciones: [_a('a1')]); // fecha quitada
      expect(n.programadas, isEmpty);
    });

    test('apagar el interruptor cancela y encenderlo reprograma', () async {
      final l = [_a('a1', due: lejos)];
      await s.reconciliar(usuarioId: 'u1', asignaciones: l);
      await s.reconciliar(usuarioId: 'u1', asignaciones: l, activo: false);
      expect(n.programadas, isEmpty);
      await s.reconciliar(usuarioId: 'u1', asignaciones: l);
      expect(n.programadas, hasLength(1));
    });

    test('cerrar sesión cancela todo y el otro usuario no hereda nada', () async {
      await s.reconciliar(usuarioId: 'u1', asignaciones: [_a('a1', due: lejos)]);
      await s.cancelarTodoDe('u1');
      expect(n.programadas, isEmpty);
      expect(n.cancelarTodoLlamadas, 1);
      expect(s.programadosDe('u1'), isEmpty);
      await s.reconciliar(usuarioId: 'u2', asignaciones: [_a('b1', due: lejos)]);
      expect(s.programadosDe('u2'), hasLength(1));
      expect(s.programadosDe('u1'), isEmpty);
    });

    test('un fallo del plugin (permiso revocado) no lanza y se reintenta después', () async {
      n.falla = true;
      await s.reconciliar(usuarioId: 'u1', asignaciones: [_a('a1', due: lejos)]);
      expect(n.programadas, isEmpty);
      expect(s.programadosDe('u1'), isEmpty); // no se anotó como programada
      n.falla = false;
      await s.reconciliar(usuarioId: 'u1', asignaciones: [_a('a1', due: lejos)]);
      expect(n.programadas, hasLength(1));
    });

    test('pide el permiso una sola vez y solo si hay algo que recordar', () async {
      await s.alCargarAsignaciones(usuarioId: 'u1', asignaciones: [], activo: true);
      expect(n.pedidos, 0);
      final l = [_a('a1', due: lejos)];
      await s.alCargarAsignaciones(usuarioId: 'u1', asignaciones: l, activo: true);
      await s.alCargarAsignaciones(usuarioId: 'u1', asignaciones: l, activo: true);
      expect(n.pedidos, 1);
    });

    test('con el interruptor apagado no pide permiso', () async {
      await s.alCargarAsignaciones(
        usuarioId: 'u1',
        asignaciones: [_a('a1', due: lejos)],
        activo: false,
      );
      expect(n.pedidos, 0);
    });
  });

  group('resolverToque', () {
    final plan = planearRecordatorios(
      usuarioId: 'u1',
      asignaciones: [_a('a1', due: _ahora.add(const Duration(days: 3)))],
      ahora: _ahora,
    ).single;

    test('con sesión del mismo usuario abre la actividad', () {
      expect(resolverToque(plan.payload, 'u1')?.id, 'a1');
    });
    test('sin sesión o con otro usuario no abre nada', () {
      expect(resolverToque(plan.payload, null), isNull);
      expect(resolverToque(plan.payload, 'u2'), isNull);
    });
    test('payload dañado no lanza', () {
      expect(resolverToque('no es json', 'u1'), isNull);
      expect(resolverToque(jsonEncode({'u': 'u1'}), 'u1'), isNull);
    });
  });

  group('ControladorAvisos', () {
    test('sin zonas el aviso sale de inmediato', () {
      final c = ControladorAvisos();
      final a = AvisoPrueba('1');
      c.encolar(a);
      expect(c.actual, same(a));
    });

    test('en zona silenciosa se encola y sale al abandonar la última', () {
      final c = ControladorAvisos();
      final z1 = c.entrarZona();
      final z2 = c.entrarZona();
      c.encolar(AvisoPrueba('1'));
      expect(c.actual, isNull);
      expect(c.enEspera, 1);
      c.salirZona(z2);
      expect(c.actual, isNull); // sigue una zona
      c.salirZona(z1);
      expect(c.actual?.clave, '1');
    });

    test('liberar dos veces la misma zona no desbalancea la pila', () {
      final c = ControladorAvisos();
      final z1 = c.entrarZona();
      final z2 = c.entrarZona();
      c.salirZona(z1);
      c.salirZona(z1);
      expect(c.zonasActivas, 1);
      c.salirZona(z2);
      expect(c.zonasActivas, 0);
    });

    test('salen uno a uno, en orden, sin perderse ni repetirse', () {
      final c = ControladorAvisos();
      final mostrados = <String>[];
      final z = c.entrarZona();
      c.encolar(AvisoPrueba('1', mostrados: mostrados));
      c.encolar(AvisoPrueba('2', mostrados: mostrados));
      c.salirZona(z);
      expect(mostrados, ['1']);
      c.descartar(c.actual!);
      expect(mostrados, ['1', '2']);
      c.descartar(c.actual!);
      expect(c.actual, isNull);
      // entrar y salir de otra zona no repite lo ya mostrado
      c.salirZona(c.entrarZona());
      expect(mostrados, ['1', '2']);
    });

    test('entrar a una zona retira el aviso a la vista y no vuelve a salir', () {
      final c = ControladorAvisos();
      final mostrados = <String>[];
      c.encolar(AvisoPrueba('1', mostrados: mostrados));
      final z = c.entrarZona();
      expect(c.actual, isNull);
      c.salirZona(z);
      expect(c.actual, isNull);
      expect(mostrados, ['1']);
    });

    test('descartar un aviso que ya no está a la vista no hace nada', () {
      final c = ControladorAvisos();
      final a = AvisoPrueba('1');
      c.encolar(a);
      c.descartar(AvisoPrueba('otro'));
      expect(c.actual, same(a));
    });

    test('limpiar vacía cola y aviso visible', () {
      final c = ControladorAvisos();
      final z = c.entrarZona();
      c.encolar(AvisoPrueba('1'));
      c.limpiar();
      c.salirZona(z);
      expect(c.actual, isNull);
    });
  });

  group('compararInsignias', () {
    const ganadas = [
      InsigniaGanada(code: 'A', name: 'Alfa'),
      InsigniaGanada(code: 'B', name: 'Beta', level: 2),
    ];

    test('la primera comparación solo fija la base', () {
      final r = compararInsignias(ganadas, null);
      expect(r.primeraVez, isTrue);
      expect(r.cambios, isEmpty);
      expect(r.base, {'A': 1, 'B': 2});
    });

    test('una insignia nueva se detecta; lo ya ganado no', () {
      final r = compararInsignias(ganadas, {'A': 1});
      expect(r.cambios.map((c) => c.insignia.code), ['B']);
      expect(r.cambios.single.subioNivel, isFalse);
    });

    test('una subida de nivel se detecta; igual o menor no', () {
      expect(compararInsignias(ganadas, {'A': 1, 'B': 1}).cambios.single.subioNivel, isTrue);
      expect(compararInsignias(ganadas, {'A': 1, 'B': 2}).cambios, isEmpty);
      expect(compararInsignias(ganadas, {'A': 1, 'B': 5}).cambios, isEmpty);
    });

    test('sin `level` en el JSON (backend viejo) no hay subidas', () {
      expect(compararInsignias([const InsigniaGanada(code: 'A', name: 'x')], {'A': 1}).cambios, isEmpty);
    });
  });

  group('AvisoInsignias', () {
    CambioInsignia c(String code, {bool sube = false, int? nivel}) =>
        CambioInsignia(InsigniaGanada(code: code, name: 'N$code', level: nivel), subioNivel: sube);

    test('una sola: «Insignia ganada»; varias: «Ganaste 3 insignias»', () {
      expect(AvisoInsignias([c('A')]).titulo, '¡Insignia ganada!');
      expect(AvisoInsignias([c('A', sube: true, nivel: 2)]).titulo, '¡Subiste de nivel!');
      expect(AvisoInsignias([c('A'), c('B'), c('C')]).titulo, '¡Ganaste 3 insignias!');
    });

    test('dos avisos encolados en zona se agrupan en uno solo', () {
      final k = ControladorAvisos();
      final z = k.entrarZona();
      k.encolar(AvisoInsignias([c('A')]));
      k.encolar(AvisoInsignias([c('B'), c('A')]));
      expect(k.enEspera, 1);
      k.salirZona(z);
      expect((k.actual as AvisoInsignias).cambios.map((x) => x.insignia.code).toSet(), {'A', 'B'});
    });
  });

  group('AvisosInsignias (con servidor falso)', () {
    String cuerpo(List<Map<String, Object?>> l) => jsonEncode(l);
    Map<String, Object?> ins(String code, bool earned, {int? level}) => {
      'code': code,
      'name': 'Insignia $code',
      'earned': earned,
      'level': ?level,
    };

    late List<String> respuestas;
    late AdaptadorFalso api;
    late ControladorAvisos k;
    late CajaMemoria caja;
    late bool activo;
    late AvisosInsignias av;

    setUp(() {
      respuestas = [];
      api = AdaptadorFalso((o) async {
        if (respuestas.isEmpty) return errorRed();
        final r = respuestas.length > 1 ? respuestas.removeAt(0) : respuestas.first;
        if (r == '500') return json(500, '{}');
        return json(200, r);
      });
      final s = montarServicios(api);
      k = ControladorAvisos();
      caja = CajaMemoria();
      activo = true;
      av = AvisosInsignias(
        api: s.api,
        caja: caja,
        controlador: k,
        activo: () => activo,
        esperar: (_) async {},
      );
    });

    test('primera vez fija base sin avisar; luego una nueva avisa una vez', () async {
      respuestas = [cuerpo([ins('A', true), ins('B', false)])];
      await av.revisar('u1');
      expect(k.actual, isNull);
      expect(av.baseDe('u1'), {'A': 1});

      respuestas = [cuerpo([ins('A', true), ins('B', true)])];
      await av.revisar('u1');
      expect((k.actual as AvisoInsignias).cambios.single.insignia.code, 'B');
      // revisar otra vez mientras se ve / tras verse no repite
      await av.revisar('u1');
      expect(k.enEspera, 0);
      k.descartar(k.actual!);
      await av.revisar('u1');
      expect(k.actual, isNull);
    });

    test('mismo aviso no se repite tras reiniciar la app (la base quedó guardada)', () async {
      respuestas = [cuerpo([ins('A', true)])];
      await av.revisar('u1');
      respuestas = [cuerpo([ins('A', true), ins('B', true)])];
      await av.revisar('u1');
      await Future<void>.delayed(Duration.zero);
      expect(av.baseDe('u1'), {'A': 1, 'B': 1}); // se marcó al mostrarse
      final k2 = ControladorAvisos();
      final av2 = AvisosInsignias(
        api: av.api, caja: caja, controlador: k2, activo: () => true, esperar: (_) async {},
      );
      await av2.revisar('u1');
      expect(k2.actual, isNull);
    });

    test('mientras hay una zona silenciosa se encola y la base no avanza hasta mostrarse', () async {
      respuestas = [cuerpo([ins('A', true)])];
      await av.revisar('u1');
      final z = k.entrarZona();
      respuestas = [cuerpo([ins('A', true), ins('B', true)])];
      await av.revisar('u1');
      expect(k.actual, isNull);
      expect(av.baseDe('u1'), {'A': 1});
      k.salirZona(z);
      expect(k.actual, isNotNull);
      expect(av.baseDe('u1'), {'A': 1, 'B': 1});
    });

    test('varias a la vez: una sola tarjeta agrupada', () async {
      respuestas = [cuerpo([ins('A', true)])];
      await av.revisar('u1');
      respuestas = [cuerpo([ins('A', true), ins('B', true), ins('C', true)])];
      await av.revisar('u1');
      expect(k.actual!.titulo, '¡Ganaste 2 insignias!');
      expect(k.enEspera, 0);
    });

    test('subida de nivel avisa cuando `level` viene en el JSON', () async {
      respuestas = [cuerpo([ins('A', true, level: 1)])];
      await av.revisar('u1');
      respuestas = [cuerpo([ins('A', true, level: 2)])];
      await av.revisar('u1');
      expect(k.actual!.titulo, '¡Subiste de nivel!');
    });

    test('error de red o 500: no avisa, no lanza y no toca la base', () async {
      respuestas = [cuerpo([ins('A', true)])];
      await av.revisar('u1');
      respuestas = ['500'];
      await av.revisar('u1');
      respuestas = [];
      await av.revisar('u1');
      expect(k.actual, isNull);
      expect(av.baseDe('u1'), {'A': 1});
    });

    test('con el reintento, una insignia que llega tarde se detecta', () async {
      respuestas = [cuerpo([ins('A', true)])];
      await av.revisar('u1');
      respuestas = [cuerpo([ins('A', true)]), cuerpo([ins('A', true), ins('B', true)])];
      await av.revisar('u1', reintentar: true);
      expect(k.actual, isNotNull);
    });

    test('con avisoInsignia apagado no avisa, pero la base avanza', () async {
      respuestas = [cuerpo([ins('A', true)])];
      await av.revisar('u1');
      activo = false;
      respuestas = [cuerpo([ins('A', true), ins('B', true)])];
      await av.revisar('u1');
      expect(k.actual, isNull);
      expect(av.baseDe('u1'), {'A': 1, 'B': 1});
      activo = true;
      await av.revisar('u1');
      expect(k.actual, isNull);
    });

    test('usuarios distintos tienen bases separadas', () async {
      respuestas = [cuerpo([ins('A', true)])];
      await av.revisar('u1');
      expect(av.baseDe('u2'), isNull);
      await av.revisar('u2'); // para u2 es su primera comparación
      expect(k.actual, isNull);
    });
  });

  group('SeguimientoTareaCercana', () {
    test('elegirTareaCercana: solo pendientes con fecha en ≤ 48 h, la más próxima', () {
      final l = [
        _a('lejos', due: _ahora.add(const Duration(hours: 60))),
        _a('b', due: _ahora.add(const Duration(hours: 40))),
        _a('a', due: _ahora.add(const Duration(hours: 10))),
        _a('hecha', due: _ahora.add(const Duration(hours: 5)), estado: EstadoAsignacion.completada),
        _a('pasada', due: _ahora.subtract(const Duration(hours: 1))),
        _a('sinfecha'),
      ];
      expect(elegirTareaCercana(l, ahora: _ahora)?.id, 'a');
      expect(elegirTareaCercana(l, ahora: _ahora, hechasLocal: {'a'})?.id, 'b');
      expect(elegirTareaCercana([l[0]], ahora: _ahora), isNull);
      expect(
        elegirTareaCercana([_a('x', due: _ahora.add(const Duration(hours: 48)))], ahora: _ahora)?.id,
        'x',
      );
    });

    late ControladorAvisos k;
    late String huella;
    late bool activo;
    late List<AsignacionResumen> lista;
    late SeguimientoTareaCercana seg;

    setUp(() {
      k = ControladorAvisos();
      huella = 'a';
      activo = true;
      lista = [_a('a1', due: _ahora.add(const Duration(hours: 20)))];
      seg = SeguimientoTareaCercana(
        controlador: k,
        activo: () => activo,
        huella: () => huella,
        cargar: () async => lista,
        hechasLocal: () => {},
        ahora: () => _ahora,
      );
    });

    test('sin cambios no avisa', () async {
      await seg.alrededor(() async {});
      expect(k.actual, isNull);
    });

    test('con cambios y tarea cercana avisa una vez; no se repite si nada cambia', () async {
      await seg.alrededor(() async => huella = 'b');
      expect(k.actual, isA<AvisoTareaCercana>());
      k.descartar(k.actual!);
      await seg.alrededor(() async => huella = 'c');
      expect(k.actual, isNull);
      // Si cambian las actividades cercanas, vuelve a poder avisar.
      lista = [_a('a2', due: _ahora.add(const Duration(hours: 30)))];
      await seg.alrededor(() async => huella = 'd');
      expect(k.actual, isNotNull);
    });

    test('sin tareas cercanas o con el interruptor apagado no avisa', () async {
      lista = [_a('a1', due: _ahora.add(const Duration(days: 5)))];
      await seg.alrededor(() async => huella = 'b');
      expect(k.actual, isNull);
      lista = [_a('a1', due: _ahora.add(const Duration(hours: 5)))];
      activo = false;
      await seg.alrededor(() async => huella = 'c');
      expect(k.actual, isNull);
    });

    test('si no se puede cargar la lista no lanza ni avisa', () async {
      final s2 = SeguimientoTareaCercana(
        controlador: k,
        activo: () => true,
        huella: () => huella,
        cargar: () async => throw StateError('sin red'),
        hechasLocal: () => {},
        ahora: () => _ahora,
      );
      await s2.alrededor(() async => huella = 'z');
      expect(k.actual, isNull);
    });

    test('aviso de tarea durante una actividad se encola y sale al salir', () async {
      final z = k.entrarZona();
      await seg.alrededor(() async => huella = 'b');
      expect(k.actual, isNull);
      k.salirZona(z);
      expect(k.actual, isNotNull);
    });
  });

  group('AjustesController (avisos)', () {
    test('los tres interruptores nuevos están activos por defecto y se guardan', () async {
      final caja = CajaMemoria();
      var a = AjustesController(caja);
      expect([a.avisoTareaCercana, a.recordatorio24h, a.avisoInsignia], [true, true, true]);
      await a.ponerAvisoTareaCercana(false);
      await a.ponerRecordatorio24h(false);
      await a.ponerAvisoInsignia(false);
      a = AjustesController(caja);
      expect([a.avisoTareaCercana, a.recordatorio24h, a.avisoInsignia], [false, false, false]);
    });
  });

  group('Zonas silenciosas en pantallas reales', () {
    const ana = Usuario(id: 'u1', email: 'a@a.mx', name: 'Ana', role: 'ESTUDIANTE');
    final resumen = _a('a1');

    AdaptadorFalso servidor() => AdaptadorFalso((o) async {
      if (o.path.endsWith('/play')) return json(200, playJson());
      return json(200, '[]');
    });

    Widget app(Servicios s) => MaterialApp(
      theme: AppTheme.claro(),
      navigatorKey: navegadorKey,
      builder: (context, child) => CapaAvisos(controlador: s.avisos, child: child!),
      home: Builder(
        builder: (context) => Scaffold(
          body: Center(
            child: TextButton(
              onPressed: () => Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => AsignacionScreen(resumen: resumen, usuario: ana),
                ),
              ),
              child: const Text('Abrir actividad'),
            ),
          ),
        ),
      ),
    );

    testWidgets('no aparece en la vista previa ni en el minijuego; sale al volver', (t) async {
      final s = montarServicios(servidor(), usuario: ana);
      await t.pumpWidget(app(s));
      await t.tap(find.text('Abrir actividad'));
      await t.pumpAndSettle();
      expect(s.avisos.zonasActivas, 1);

      s.avisos.encolar(AvisoInsignias([
        const CambioInsignia(InsigniaGanada(code: 'A', name: 'Alfa'), subioNivel: false),
      ]));
      await t.pump();
      expect(find.byKey(const ValueKey('tarjeta_aviso')), findsNothing);

      // Dentro del minijuego (zona anidada).
      await t.tap(find.byKey(const ValueKey('empezar_minijuego')));
      await t.pumpAndSettle();
      expect(s.avisos.zonasActivas, 2);
      expect(find.byKey(const ValueKey('tarjeta_aviso')), findsNothing);

      // Atrás del minijuego: sigue la vista previa, sigue silencio.
      navegadorKey.currentState!.pop();
      await t.pumpAndSettle();
      expect(s.avisos.zonasActivas, 1);
      expect(find.byKey(const ValueKey('tarjeta_aviso')), findsNothing);

      // Atrás de la actividad: ahora sí.
      navegadorKey.currentState!.pop();
      await t.pumpAndSettle();
      expect(s.avisos.zonasActivas, 0);
      expect(find.byKey(const ValueKey('tarjeta_aviso')), findsOneWidget);
      expect(find.text('¡Insignia ganada!'), findsOneWidget);

      // Se va solo a los 4 s y no vuelve.
      await t.pump(const Duration(seconds: 5));
      expect(find.byKey(const ValueKey('tarjeta_aviso')), findsNothing);
      expect(s.avisos.enEspera, 0);
    });

    testWidgets('la zona se libera aunque la pantalla se cierre por el sistema', (t) async {
      final s = montarServicios(servidor(), usuario: ana);
      await t.pumpWidget(app(s));
      await t.tap(find.text('Abrir actividad'));
      await t.pumpAndSettle();
      expect(s.avisos.zonasActivas, 1);
      // Se reemplaza todo el árbol (equivale a cerrar sesión): dispose libera.
      await t.pumpWidget(const SizedBox());
      expect(s.avisos.zonasActivas, 0);
    });

    testWidgets('con movimiento reducido la tarjeta aparece sin animar', (t) async {
      final s = montarServicios(servidor(), usuario: ana);
      await t.pumpWidget(
        MaterialApp(
          theme: AppTheme.claro(),
          builder: (context, child) => MediaQuery(
            data: MediaQuery.of(context).copyWith(disableAnimations: true),
            child: CapaAvisos(controlador: s.avisos, child: child!),
          ),
          home: const Scaffold(body: Text('inicio')),
        ),
      );
      s.avisos.encolar(AvisoPrueba('x'));
      await t.pump();
      await t.pump();
      expect(find.byKey(const ValueKey('tarjeta_aviso')), findsOneWidget);
      await t.pump(const Duration(seconds: 5));
    });
  });
}

/// Cuenta cuántas veces se programa (envuelve al falso).
class _Contador implements NotificadorLocal {
  _Contador(this.i, this.alProgramar);
  final NotificadorFalso i;
  final void Function() alProgramar;
  @override
  Future<void> programar(RecordatorioPlan p) {
    alProgramar();
    return i.programar(p);
  }

  @override
  Future<void> cancelar(int id) => i.cancelar(id);
  @override
  Future<void> cancelarTodo() => i.cancelarTodo();
  @override
  Future<PermisoNotificaciones> permiso() => i.permiso();
  @override
  Future<bool> pedirPermiso() => i.pedirPermiso();
  @override
  Future<void> abrirAjustesDelSistema() => i.abrirAjustesDelSistema();
}
