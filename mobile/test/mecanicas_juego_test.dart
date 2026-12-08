import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/screens/minijuego/mecanicas.dart';
import 'package:inkluedu_mobile/theme/app_theme.dart';
import 'package:inkluedu_mobile/widgets/juego/camino_aventura.dart';
import 'package:inkluedu_mobile/widgets/juego/celebracion_final.dart';
import 'package:inkluedu_mobile/widgets/juego/mascota.dart';
import 'package:inkluedu_mobile/widgets/juego/tema_juego.dart';

import 'helpers.dart';

Widget _app(Widget w, {bool reducido = false}) => MaterialApp(
  theme: AppTheme.claro(),
  home: MediaQuery(
    data: MediaQueryData(
      disableAnimations: reducido,
      size: const Size(400, 800),
    ),
    child: Scaffold(body: SingleChildScrollView(child: w)),
  ),
);

Widget _mec(MecanicaJuego m, ValueNotifier<int?> sel) =>
    ValueListenableBuilder<int?>(
      valueListenable: sel,
      builder: (_, s, _) => MecanicaPregunta(
        mecanica: m,
        tema: TemaJuego.bosque,
        pregunta: pregunta('q1'),
        seleccion: s,
        onElegir: (id) => sel.value = id,
      ),
    );

void main() {
  test('tema y mecánica son deterministas y rotan por pregunta', () {
    expect(temaPara('abc'), same(temaPara('abc')));
    expect(mecanicaPara('abc', 0), mecanicaPara('abc', 0));
    final seis = {for (var i = 0; i < 6; i++) mecanicaPara('abc', i)};
    expect(seis.length, MecanicaJuego.values.length);
    expect(mecanicaPara('abc', 1), isNot(mecanicaPara('abc', 0)));
  });

  for (final m in MecanicaJuego.values) {
    group('mecánica ${m.name}', () {
      testWidgets(
        'toca una opción: notifica el id entero y queda seleccionada',
        (t) async {
          final sel = ValueNotifier<int?>(null);
          await t.pumpWidget(_app(_mec(m, sel)));
          for (var i = 0; i < 3; i++) {
            expect(find.byKey(ValueKey('opcion_$i')), findsOneWidget);
            expect(
              t.getSize(find.byKey(ValueKey('opcion_$i'))).height,
              greaterThanOrEqualTo(52),
            );
          }
          await t.tap(find.byKey(const ValueKey('opcion_2')));
          await t.pumpAndSettle();
          expect(sel.value, 2);
          await t.tap(
            find.byKey(const ValueKey('opcion_0')),
          ); // se puede cambiar
          await t.pumpAndSettle();
          expect(sel.value, 0);
          expect(t.takeException(), isNull);
        },
      );

      testWidgets('semántica de botón con etiqueta y estado seleccionado', (
        t,
      ) async {
        final h = t.ensureSemantics();
        await t.pumpWidget(_app(_mec(m, ValueNotifier<int?>(1))));
        await t.pumpAndSettle();
        final n = t.getSemantics(find.byKey(const ValueKey('opcion_1')));
        expect(n.label, 'Opción: Opción 1 de q1');
        h.dispose();
      });

      testWidgets('movimiento reducido: responde en un solo frame', (t) async {
        final sel = ValueNotifier<int?>(null);
        await t.pumpWidget(_app(_mec(m, sel), reducido: true));
        await t.tap(find.byKey(const ValueKey('opcion_1')));
        await t.pump(); // un solo frame basta: sin transiciones
        expect(sel.value, 1);
        expect(t.takeException(), isNull);
      });
    });
  }

  testWidgets('tarjetas: la elegida se voltea mostrando el premio del tema', (
    t,
  ) async {
    final sel = ValueNotifier<int?>(null);
    await t.pumpWidget(_app(_mec(MecanicaJuego.tarjetas, sel)));
    expect(find.text(TemaJuego.bosque.premio), findsNothing);
    await t.tap(find.byKey(const ValueKey('opcion_1')));
    await t.pumpAndSettle();
    expect(find.text(TemaJuego.bosque.premio), findsOneWidget);
  });

  testWidgets('puente: el personaje aparece en la piedra elegida', (t) async {
    final sel = ValueNotifier<int?>(null);
    await t.pumpWidget(_app(_mec(MecanicaJuego.puente, sel)));
    expect(find.text(TemaJuego.bosque.heroe), findsNothing);
    await t.tap(find.byKey(const ValueKey('opcion_2')));
    await t.pumpAndSettle();
    expect(find.text(TemaJuego.bosque.heroe), findsOneWidget);
  });

  testWidgets('camino de aventura: semántica de progreso y estrellas', (
    t,
  ) async {
    final h = t.ensureSemantics();
    await t.pumpWidget(
      _app(const CaminoAventura(tema: TemaJuego.mar, hechas: 2, total: 4)),
    );
    await t.pumpAndSettle();
    expect(find.bySemanticsLabel(RegExp('2 de 4 respondidas')), findsOneWidget);
    expect(find.byIcon(Icons.star_rounded), findsNWidgets(2));
    h.dispose();
  });

  testWidgets('mascota rebota una vez y libera el controlador (asienta)', (
    t,
  ) async {
    Widget m(int pulso) => _app(Mascota(color: Colors.teal, pulso: pulso));
    await t.pumpWidget(m(0));
    await t.pumpWidget(m(1));
    expect(t.hasRunningAnimations, isTrue);
    await t.pumpAndSettle();
    await t.pumpWidget(const SizedBox()); // dispose sin errores
  });

  testWidgets(
    'celebración: confeti animado y versión estática con movimiento reducido',
    (t) async {
      Widget c(bool r) => _app(
        SizedBox(
          height: 300,
          child: Stack(
            children: [
              const CelebracionFinal(tema: TemaJuego.espacio, estrellas: 2),
              Positioned.fill(child: ConfetiTema(tema: TemaJuego.espacio)),
            ],
          ),
        ),
        reducido: r,
      );
      await t.pumpWidget(c(false));
      expect(find.byKey(const ValueKey('confeti')), findsOneWidget);
      expect(find.byIcon(Icons.star_rounded), findsNWidgets(2));
      expect(find.byIcon(Icons.star_outline_rounded), findsOneWidget);
      await t.pumpAndSettle(); // el confeti termina solo
      await t.pumpWidget(c(true));
      await t.pump();
      expect(find.byKey(const ValueKey('confeti')), findsOneWidget);
      expect(t.hasRunningAnimations, isFalse);
    },
  );
}
