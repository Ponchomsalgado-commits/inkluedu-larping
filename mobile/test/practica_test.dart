import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/models/asignacion.dart';
import 'package:inkluedu_mobile/models/usuario.dart';
import 'package:inkluedu_mobile/screens/asignacion_screen.dart';
import 'package:inkluedu_mobile/screens/minijuego_screen.dart';
import 'package:inkluedu_mobile/services/cola_envios.dart';
import 'package:inkluedu_mobile/services/servicios.dart';
import 'package:inkluedu_mobile/theme/app_theme.dart';

import 'helpers.dart';
import 'minijuego_test.dart' show VozFalsa;

const _ana = Usuario(id: 'u1', email: 'a@a.mx', name: 'Ana', role: 'ESTUDIANTE');
const _resumen = AsignacionResumen(
    id: 'a1',
    title: 'Cuento del bosque',
    classroomId: 'c1',
    classroomName: 'Lectura 3A',
    dueDate: null,
    estado: EstadoAsignacion.pendiente);

Widget _pantalla() =>
    MaterialApp(theme: AppTheme.claro(), home: const AsignacionScreen(resumen: _resumen, usuario: _ana));

/// Servidor falso: el play nunca trae el intento (como la caché vieja) y el POST
/// responde según [hayRed].
AdaptadorFalso _servidor({required bool Function() hayRed, bool intentoEnPlay = false}) =>
    AdaptadorFalso((o) async {
      if (o.method == 'POST' && o.path.endsWith('/attempts')) {
        if (!hayRed()) return errorRed();
        return json(201, '{"score":1,"total":1,"late":false,"detalle":[]}');
      }
      if (o.path.endsWith('/play')) {
        if (!hayRed()) return errorRed();
        return json(200, playJson(conIntento: intentoEnPlay));
      }
      return json(200, '[]');
    });

Future<void> _jugarYFinalizar(WidgetTester t) async {
  await t.tap(find.byKey(const ValueKey('empezar_minijuego')));
  await t.pumpAndSettle();
  await t.tap(find.byKey(const ValueKey('opcion_1')));
  await t.pump();
  await t.tap(find.byKey(const ValueKey('siguiente')));
  await t.pumpAndSettle();
}

void main() {
  testWidgets('con conexión: al terminar queda Completada y no se puede repetir para nota',
      (t) async {
    final api = _servidor(hayRed: () => true);
    montarServicios(api, usuario: _ana);
    await t.pumpWidget(_pantalla());
    await t.pumpAndSettle();
    await _jugarYFinalizar(t);
    expect(find.text('¡Terminaste la actividad!'), findsOneWidget);

    await t.tap(find.byKey(const ValueKey('volver_bandeja')));
    await t.pumpAndSettle();
    // La respuesta del play aún NO trae el intento (caché vieja): igual no se puede repetir.
    expect(find.byKey(const ValueKey('empezar_minijuego')), findsNothing);
    expect(find.text('Completada'), findsOneWidget);
    expect(find.text('¡Ya completaste esta actividad!'), findsOneWidget);
    expect(find.textContaining('Acertaste 1 de 1'), findsOneWidget);
    expect(find.byKey(const ValueKey('practicar_minijuego')), findsOneWidget);
    expect(api.peticiones.where((r) => r.method == 'POST'), hasLength(1));
  });

  testWidgets('sin conexión: Completada de inmediato con la respuesta en cola, sin repetir',
      (t) async {
    // Con red al abrir (para tener el play); luego se cae.
    var red = true;
    final s2 = montarServicios(_servidor(hayRed: () => red), usuario: _ana);
    await t.pumpWidget(_pantalla());
    await t.pumpAndSettle();
    red = false;
    await _jugarYFinalizar(t);
    expect(find.text('¡Respuestas guardadas!'), findsOneWidget);
    await t.tap(find.byKey(const ValueKey('volver_bandeja')));
    await t.pumpAndSettle();

    expect(find.byKey(const ValueKey('empezar_minijuego')), findsNothing);
    expect(find.text('Completada'), findsOneWidget);
    expect(find.text('¡Respuestas guardadas!'), findsOneWidget);
    expect(s2.cola.pendientesDe('u1'), hasLength(1));
    expect(find.byKey(const ValueKey('practicar_minijuego')), findsOneWidget);
  });

  testWidgets('MinijuegoScreen para nota se bloquea si ya hay entrega en cola', (t) async {
    final api = _servidor(hayRed: () => false);
    final s = montarServicios(api, usuario: _ana);
    final e = s.cola.iniciarOReanudar('u1', 'a1');
    await s.cola.registrarRespuesta(e, 'q1', 1, 100);
    await t.runAsync(() => s.cola.finalizarYEnviar(e)); // offline: queda en cola
    final play = AsignacionPlay.fromJson({
      'id': 'a1', 'title': 'X', 'templateType': 'opcion_multiple',
      'contentSnapshot': {'preguntas': [
        {'id': 'q1', 'pregunta': 'P', 'opciones': [{'id': 0, 'texto': 'a'}]}]},
    });
    await t.pumpWidget(MaterialApp(
        theme: AppTheme.claro(),
        home: MinijuegoScreen(play: play, studentId: 'u1', cola: s.cola, voz: VozFalsa())));
    await t.pumpAndSettle();
    expect(find.text('Esta actividad ya está completa'), findsOneWidget);
    expect(find.byKey(const ValueKey('opcion_0')), findsNothing);
  });

  testWidgets('Practicar: aviso fijo, no llama a la API ni a la cola, y se puede repetir',
      (t) async {
    final api = _servidor(hayRed: () => true, intentoEnPlay: true);
    final s = montarServicios(api, usuario: _ana);
    await t.pumpWidget(_pantalla());
    await t.pumpAndSettle();
    expect(find.byKey(const ValueKey('empezar_minijuego')), findsNothing);
    final antes = api.peticiones.length;

    await t.ensureVisible(find.byKey(const ValueKey('practicar_minijuego')));
    await t.tap(find.byKey(const ValueKey('practicar_minijuego')));
    await t.pumpAndSettle();
    expect(find.text('Modo práctica · no cambia tu calificación'), findsOneWidget);
    await t.tap(find.byKey(const ValueKey('opcion_1')));
    await t.pump();
    // Nada se guarda en la cola mientras practica.
    expect(s.cola.iniciarOReanudar('u1', 'a1').respuestas, isEmpty);
    await t.tap(find.byKey(const ValueKey('siguiente'))); // Finalizar
    await t.pumpAndSettle();

    expect(find.text('¡Buen trabajo practicando!'), findsOneWidget);
    expect(find.text('Practicar otra vez'), findsOneWidget);
    expect(find.byKey(const ValueKey('volver_practica')), findsOneWidget);
    expect(find.byKey(const ValueKey('volver_bandeja')), findsNothing);
    expect(find.text('Modo práctica · no cambia tu calificación'), findsOneWidget);
    // Solo sale la práctica (mejor esfuerzo): un POST /practice con las respuestas, y nada más.
    final nuevas = api.peticiones.skip(antes).toList();
    expect(nuevas, hasLength(1));
    expect(nuevas.single.method, 'POST');
    expect(nuevas.single.path, endsWith('/assignments/a1/practice'));
    expect((nuevas.single.data as Map)['respuestas'], [
      {'preguntaId': 'q1', 'opcionId': 1},
    ]);
    expect(find.textContaining('Solo se guarda tu mejor resultado'), findsOneWidget);
    expect(s.cola.envioTerminado('u1', 'a1'), isNull);
    expect(s.cola.pendientesDe('u1'), isEmpty);

    await t.ensureVisible(find.text('Practicar otra vez')); // el aviso más largo empuja el botón
    await t.tap(find.text('Practicar otra vez'));
    await t.pumpAndSettle();
    expect(find.text('Pregunta 1 de 1'), findsOneWidget);
    expect(find.text('Modo práctica · no cambia tu calificación'), findsOneWidget);

    await t.pageBack();
    await t.pumpAndSettle();
    expect(find.byKey(const ValueKey('practicar_minijuego')), findsOneWidget);
    // Ningún intento calificado: solo POST /practice, nunca /attempts.
    expect(api.peticiones.where((r) => r.method == 'POST' && r.path.endsWith('/attempts')), isEmpty);
  });

  testWidgets('Practicar sin red: la práctica no rompe nada ni muestra error al alumno', (t) async {
    var red = true;
    final api = AdaptadorFalso((o) async {
      if (o.path.endsWith('/practice')) return red ? json(204, '') : errorRed();
      if (o.path.endsWith('/play')) return json(200, playJson(conIntento: true));
      return json(200, '[]');
    });
    final s = montarServicios(api, usuario: _ana);
    await t.pumpWidget(_pantalla());
    await t.pumpAndSettle();
    red = false;
    await t.ensureVisible(find.byKey(const ValueKey('practicar_minijuego')));
    await t.tap(find.byKey(const ValueKey('practicar_minijuego')));
    await t.pumpAndSettle();
    await t.tap(find.byKey(const ValueKey('opcion_1')));
    await t.pump();
    await t.tap(find.byKey(const ValueKey('siguiente')));
    await t.pumpAndSettle();
    expect(find.text('¡Buen trabajo practicando!'), findsOneWidget);
    expect(find.byKey(const ValueKey('volver_practica')), findsOneWidget);
    expect(t.takeException(), isNull);
    expect(s.cola.pendientesDe('u1'), isEmpty); // sin cola offline
    expect(api.peticiones.where((r) => r.path.endsWith('/practice')), hasLength(1));
  });

  test('ColaEnvios.enviarPractica no lanza aunque el servidor responda 409 o 500', () async {
    for (final codigo in [409, 500, 400]) {
      final api = AdaptadorFalso((o) async => json(codigo, '{"code":"X"}'));
      final s = montarServicios(api, usuario: _ana);
      await s.cola.enviarPractica('a1', {'q1': 1});
      await s.cola.enviarPractica('a1', {}); // vacía: ni siquiera sale
      expect(api.peticiones.where((r) => r.path.endsWith('/practice')), hasLength(1));
    }
  });

  test('ColaEnvios: tras enviar queda marca «enviado» (no pendiente) y no se duplica', () async {
    final api = _servidor(hayRed: () => true);
    final s = montarServicios(api, usuario: _ana);
    final e = s.cola.iniciarOReanudar('u1', 'a1');
    await s.cola.registrarRespuesta(e, 'q1', 1, 50);
    final r = await s.cola.finalizarYEnviar(e);
    expect(r.estado, EstadoEnvio.exito);
    expect(s.cola.pendientesDe('u1'), isEmpty);
    final marca = s.cola.envioTerminado('u1', 'a1')!;
    expect(marca.enviado, isTrue);
    expect(marca.score, 1);
    // Un segundo intento (otro attemptId) no manda nada nuevo.
    final otro = EnvioPendiente(attemptId: 'otro', assignmentId: 'a1', studentId: 'u1');
    final r2 = await s.cola.finalizarYEnviar(otro);
    expect(r2.estado, EstadoEnvio.exito);
    expect(api.peticiones.where((q) => q.method == 'POST'), hasLength(1));
    expect(Servicios.I.cola, same(s.cola));
  });
}
