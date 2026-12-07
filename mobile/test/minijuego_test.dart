import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/minijuego/minijuego_factory.dart';
import 'package:inkluedu_mobile/minijuego/opcion_multiple_widget.dart';
import 'package:inkluedu_mobile/minijuego/resultado_envio_view.dart';
import 'package:inkluedu_mobile/minijuego/seleccionar_objetivo_widget.dart';
import 'package:inkluedu_mobile/models/asignacion.dart';
import 'package:inkluedu_mobile/screens/minijuego_screen.dart';
import 'package:inkluedu_mobile/services/cola_envios.dart';
import 'package:inkluedu_mobile/services/voz.dart';
import 'package:dio/dio.dart';

import 'helpers.dart';

Widget _app(Widget w, {bool disableAnimations = false}) => MaterialApp(
      home: MediaQuery(
        data: MediaQueryData(disableAnimations: disableAnimations, size: const Size(400, 800)),
        child: Scaffold(body: SingleChildScrollView(child: w)),
      ),
    );

class VozFalsa implements Voz {
  final dichos = <String>[];
  @override
  Future<void> detener() async {}
  @override
  Future<void> hablar(String texto) async => dichos.add(texto);
  @override
  Future<void> ponerVelocidad(double v) async {}
}

void main() {
  group('fábrica de minijuegos', () {
    Widget crear(String? type, {String? skin = 'rana_nenufar'}) => construirMinijuego(
        type: type, skin: skin, pregunta: pregunta('q1'), seleccion: null, onElegir: (_) {});

    test('elige el widget por type, nunca por skin', () {
      expect(crear('seleccionar_objetivo'), isA<SeleccionarObjetivoWidget>());
      expect(crear('seleccionar_objetivo', skin: 'mariposa_flor'), isA<SeleccionarObjetivoWidget>());
      expect(crear('opcion_multiple'), isA<OpcionMultipleWidget>());
      expect(crear('opcion_multiple', skin: 'cualquiera'), isA<OpcionMultipleWidget>());
    });

    testWidgets('type desconocido muestra el aviso de versión', (t) async {
      await t.pumpWidget(_app(crear('relacion_columnas')));
      expect(find.text('Este minijuego necesita una versión más nueva de la app'), findsOneWidget);
      expect(tipoSoportado('relacion_columnas'), isFalse);
      expect(tipoSoportado(null), isFalse);
    });

    testWidgets('skin desconocido dibuja figuras genéricas (no se rompe)', (t) async {
      await t.pumpWidget(_app(crear('seleccionar_objetivo', skin: 'skin_inexistente')));
      await t.pumpAndSettle();
      expect(excepcionPendiente(t), isNull);
      expect(find.byKey(const ValueKey('skin_generica_personaje')), findsOneWidget);
      expect(find.byKey(const ValueKey('skin_generica_objetivo')), findsWidgets);
    });

    testWidgets('skin conocido usa sus imágenes (sin figuras de reserva)', (t) async {
      await t.pumpWidget(_app(crear('seleccionar_objetivo', skin: 'rana_nenufar')));
      await t.runAsync(() => Future.delayed(const Duration(milliseconds: 300)));
      await t.pumpAndSettle();
      expect(find.byType(Image), findsWidgets);
      expect(find.byKey(const ValueKey('skin_generica_personaje')), findsNothing);
    });
  });

  group('SeleccionarObjetivoWidget', () {
    testWidgets('al tocar un objetivo notifica el id ENTERO de la opción', (t) async {
      int? elegido;
      await t.pumpWidget(_app(SeleccionarObjetivoWidget(
        pregunta: pregunta('q1'),
        skin: null,
        seleccion: null,
        onElegir: (id) => elegido = id,
      )));
      await t.tap(find.byKey(const ValueKey('objetivo_2')));
      expect(elegido, 2);
      expect(elegido, isA<int>());
    });

    testWidgets('el personaje salta al objetivo con animación', (t) async {
      final sel = ValueNotifier<int?>(null);
      await t.pumpWidget(_app(ValueListenableBuilder<int?>(
        valueListenable: sel,
        builder: (_, s, _) => SeleccionarObjetivoWidget(
            pregunta: pregunta('q1'), skin: null, seleccion: s, onElegir: (id) => sel.value = id),
      )));
      final antes = t.getTopLeft(find.byKey(const ValueKey('personaje')));
      await t.tap(find.byKey(const ValueKey('objetivo_1')));
      await t.pump(); // empieza la animación
      await t.pump(const Duration(milliseconds: 100));
      expect(t.getTopLeft(find.byKey(const ValueKey('personaje'))), isNot(antes));
      await t.pumpAndSettle();
      expect(find.text('¡Muy bien! Respuesta guardada.'), findsOneWidget);
    });

    testWidgets('con movimiento reducido el salto es inmediato (Duration.zero)', (t) async {
      final sel = ValueNotifier<int?>(null);
      await t.pumpWidget(_app(
        ValueListenableBuilder<int?>(
          valueListenable: sel,
          builder: (_, s, _) => SeleccionarObjetivoWidget(
              pregunta: pregunta('q1'), skin: null, seleccion: s, onElegir: (id) => sel.value = id),
        ),
        disableAnimations: true,
      ));
      await t.tap(find.byKey(const ValueKey('objetivo_1')));
      await t.pump();
      final ap = t.widget<AnimatedPositioned>(find.byKey(const ValueKey('personaje')));
      expect(ap.duration, Duration.zero);
      final sc = t.widget<AnimatedScale>(find.descendant(
          of: find.byKey(const ValueKey('personaje')), matching: find.byType(AnimatedScale)));
      expect(sc.duration, Duration.zero);
    });

    testWidgets('expone Semantics de botón con etiqueta', (t) async {
      final h = t.ensureSemantics();
      await t.pumpWidget(_app(SeleccionarObjetivoWidget(
          pregunta: pregunta('q1'), skin: null, seleccion: 1, onElegir: (_) {})));
      final n = t.getSemantics(find.byKey(const ValueKey('objetivo_1')));
      expect(n.label, 'Opción: Opción 1 de q1');
      // ignore: deprecated_member_use
      expect(n.getSemanticsData().hasAction(SemanticsAction.tap), isTrue);
      // ignore: deprecated_member_use
      expect(n.getSemanticsData().flagsCollection.isButton, isTrue);
      h.dispose();
    });
  });

  group('pantalla de resultado', () {
    Future<void> montar(WidgetTester t, EstadoEnvio e, [ResultadoIntento? r]) =>
        t.pumpWidget(_app(SizedBox(
            height: 600, child: ResultadoEnvioView(estado: e, resultado: r, onVolver: () {}))));

    testWidgets('éxito muestra puntaje en tono positivo y NO ofrece reintentar', (t) async {
      await montar(t, EstadoEnvio.exito, const ResultadoIntento(score: 3, total: 5, late: false));
      expect(find.text('¡Terminaste la actividad!'), findsOneWidget);
      expect(find.textContaining('Acertaste 3 de 5'), findsOneWidget);
      expect(find.textContaining('Intentar de nuevo'), findsNothing);
      expect(find.byKey(const ValueKey('volver_bandeja')), findsOneWidget);
    });

    testWidgets('pendiente, rechazado y enviando', (t) async {
      await montar(t, EstadoEnvio.pendiente);
      expect(find.text('¡Respuestas guardadas!'), findsOneWidget);
      await montar(t, EstadoEnvio.rechazado);
      expect(find.text('No pudimos enviar tus respuestas'), findsOneWidget);
      expect(find.textContaining('Intentar de nuevo'), findsNothing);
      await montar(t, EstadoEnvio.enviando);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      expect(find.byKey(const ValueKey('volver_bandeja')), findsNothing);
    });
  });

  group('MinijuegoScreen', () {
    AsignacionPlay play({String type = 'opcion_multiple'}) => AsignacionPlay(
          id: 'a1',
          title: 'Mi actividad',
          dueDate: null,
          templateType: type,
          templateSkin: 'rana_nenufar',
          preguntas: [pregunta('q1'), pregunta('q2')],
          media: const [],
          instructions: null,
          settings: const AjustesLectura(),
          attempt: null,
        );

    testWidgets('Siguiente deshabilitado hasta responder; guarda response_ms; 🔊 lee la pregunta',
        (t) async {
      final cola = ColaEnvios(
          progreso: CajaMemoria(),
          pendientes: CajaMemoria(),
          dio: Dio()..httpClientAdapter = AdaptadorFalso((o) async => errorRed()),
          generarId: () => 'id1');
      final voz = VozFalsa();
      await t.pumpWidget(MaterialApp(
          home: MinijuegoScreen(play: play(), studentId: 's1', cola: cola, voz: voz)));
      expect(find.text('Pregunta 1 de 2'), findsOneWidget);
      expect(t.widget<FilledButton>(find.byKey(const ValueKey('siguiente'))).onPressed, isNull);

      await t.tap(find.byKey(const ValueKey('leer_pregunta')));
      await t.pump();
      expect(voz.dichos.single, startsWith('Pregunta q1. Opciones:'));

      await t.tap(find.byKey(const ValueKey('opcion_1')));
      await t.pump();
      expect(t.widget<FilledButton>(find.byKey(const ValueKey('siguiente'))).onPressed, isNotNull);
      final guardado = cola.iniciarOReanudar('s1', 'a1');
      expect(guardado.respuestas, {'q1': 1});
      expect(guardado.tiempos.containsKey('q1'), isTrue);
    });

    testWidgets('retoma tras una interrupción en la primera pregunta sin responder', (t) async {
      final progreso = CajaMemoria();
      final cola = ColaEnvios(
          progreso: progreso,
          pendientes: CajaMemoria(),
          dio: Dio()..httpClientAdapter = AdaptadorFalso((o) async => errorRed()),
          generarId: () => 'id1');
      final e = cola.iniciarOReanudar('s1', 'a1');
      await cola.registrarRespuesta(e, 'q1', 0, 400);

      await t.pumpWidget(MaterialApp(
          home: MinijuegoScreen(play: play(), studentId: 's1', cola: cola, voz: VozFalsa())));
      expect(find.text('Pregunta 2 de 2'), findsOneWidget);
      expect(find.text('Retomamos donde te quedaste.'), findsOneWidget);
    });

    testWidgets('type desconocido en la pantalla muestra el aviso', (t) async {
      final cola = ColaEnvios(
          progreso: CajaMemoria(),
          pendientes: CajaMemoria(),
          dio: Dio()..httpClientAdapter = AdaptadorFalso((o) async => errorRed()));
      await t.pumpWidget(MaterialApp(
          home: MinijuegoScreen(
              play: play(type: 'relacion_columnas'), studentId: 's1', cola: cola, voz: VozFalsa())));
      expect(find.text(mensajeTipoDesconocido), findsOneWidget);
    });
  });
}

Object? excepcionPendiente(WidgetTester t) => t.takeException();
