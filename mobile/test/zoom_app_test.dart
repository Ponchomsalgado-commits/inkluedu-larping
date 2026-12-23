import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/screens/register_screen.dart';
import 'package:inkluedu_mobile/screens/yo/accesibilidad_screen.dart';
import 'package:inkluedu_mobile/services/ajustes_controller.dart';
import 'package:inkluedu_mobile/services/servicios.dart';
import 'package:inkluedu_mobile/theme/app_theme.dart';
import 'package:inkluedu_mobile/widgets/zoom_app.dart';

import 'helpers.dart';

/// Igual que `main.dart`: el zoom envuelve a toda la app.
Widget _app(AjustesController a, Widget home) => ListenableBuilder(
      listenable: a,
      builder: (context, _) => MaterialApp(
        theme: AppTheme.claro(),
        builder: (context, child) => ZoomApp(zoom: a.zoomApp, child: child!),
        home: home,
      ),
    );

/// Tamaño con el que se VE la caja (ya con el zoom aplicado).
Size _pintado(WidgetTester t) {
  final c = find.byKey(const Key('caja'));
  final d = t.getBottomRight(c) - t.getTopLeft(c);
  return Size(d.dx, d.dy);
}

void _telefono(WidgetTester t) {
  t.view.physicalSize = const Size(360, 780);
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
}

void main() {
  group('Ajuste «Tamaño de la app»', () {
    test('por defecto 100 %, se guarda y se recupera', () async {
      final caja = CajaMemoria();
      expect(AjustesController(caja).zoomApp, 1.0);
      await AjustesController(caja).ponerZoomApp(1.5);
      expect(AjustesController(caja).zoomApp, 1.5);
    });

    test('solo acepta 50, 67, 100, 150 y 200 %', () async {
      expect(AjustesController.zoomesApp, [0.5, 0.67, 1.0, 1.5, 2.0]);
      final a = AjustesController(CajaMemoria());
      await a.ponerZoomApp(3.0);
      expect(a.zoomApp, 1.0);
    });

    test('un valor guardado raro vuelve a 100 %', () {
      final caja = CajaMemoria();
      caja.put('zoomApp', 0.1);
      expect(AjustesController(caja).zoomApp, 1.0);
    });
  });

  group('ZoomApp', () {
    testWidgets('al 200 % todo mide el doble y el toque cae donde se ve', (t) async {
      _telefono(t);
      var toques = 0;
      await t.pumpWidget(MaterialApp(
        home: ZoomApp(
          zoom: 2.0,
          child: Align(
            alignment: Alignment.topLeft,
            child: GestureDetector(
              onTap: () => toques++,
              child: Container(key: const Key('caja'), width: 50, height: 40, color: Colors.red),
            ),
          ),
        ),
      ));
      expect(_pintado(t), const Size(100, 80));
      // La pantalla «lógica» es la mitad: 180 x 390.
      final mq = MediaQuery.of(t.element(find.byKey(const Key('caja'))));
      expect(mq.size, const Size(180, 390));

      await t.tapAt(const Offset(90, 70)); // dentro de la caja ya agrandada
      expect(toques, 1);
      await t.tapAt(const Offset(150, 70)); // fuera de la caja
      expect(toques, 1);
    });

    testWidgets('al 50 % todo mide la mitad', (t) async {
      _telefono(t);
      await t.pumpWidget(MaterialApp(
        home: ZoomApp(
          zoom: 0.5,
          child: Align(
            alignment: Alignment.topLeft,
            child: Container(key: const Key('caja'), width: 100, height: 80, color: Colors.red),
          ),
        ),
      ));
      expect(_pintado(t), const Size(50, 40));
    });

    testWidgets('al 100 % no cambia nada', (t) async {
      _telefono(t);
      await t.pumpWidget(MaterialApp(
        home: ZoomApp(
          zoom: 1.0,
          child: Align(
            alignment: Alignment.topLeft,
            child: Container(key: const Key('caja'), width: 100, height: 80, color: Colors.red),
          ),
        ),
      ));
      expect(t.getSize(find.byKey(const Key('caja'))), const Size(100, 80));
    });
  });

  group('Menú de Accesibilidad', () {
    testWidgets('«Tamaño de la app» abre el menú, elegir 150 % lo guarda y se ve en la fila',
        (t) async {
      t.view.physicalSize = const Size(360, 1700);
      t.view.devicePixelRatio = 1;
      addTearDown(t.view.reset);
      montarServicios(AdaptadorFalso((o) async => json(200, '{}')));
      final a = Servicios.I.ajustes;
      await t.pumpWidget(_app(a, const AccesibilidadScreen()));
      await t.pumpAndSettle();

      expect(find.text('Tamaño de la app'), findsOneWidget);
      expect(find.text('100 %'), findsNWidgets(2)); // letra y app

      await t.tap(find.byKey(const ValueKey('menu_zoom')));
      await t.pumpAndSettle();
      for (final p in ['50 %', '67 %', '100 %', '150 %', '200 %']) {
        expect(find.text(p), findsOneWidget, reason: p);
      }

      await t.tap(find.byKey(const ValueKey('zoom_150')));
      await t.pumpAndSettle();
      expect(a.zoomApp, 1.5);

      await t.tap(find.byType(BackButton));
      await t.pumpAndSettle();
      expect(find.text('150 %'), findsOneWidget);
    });

    for (final z in AjustesController.zoomesApp) {
      testWidgets('con la app al ${(z * 100).round()} % no hay desbordes en Accesibilidad, '
          'el menú de tamaño y Crear cuenta', (t) async {
        _telefono(t);
        montarServicios(AdaptadorFalso((o) async => json(200, '{}')));
        final a = Servicios.I.ajustes;
        await a.ponerZoomApp(z);

        for (final pantalla in <Widget>[
          const AccesibilidadScreen(),
          const TamanoAppScreen(),
          const RegisterScreen(),
        ]) {
          await t.pumpWidget(_app(a, pantalla));
          await t.pumpAndSettle();
          expect(t.takeException(), isNull, reason: '${pantalla.runtimeType} al ${(z * 100).round()} %');
        }
      });
    }
  });
}
