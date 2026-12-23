import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/screens/yo/accesibilidad_screen.dart';
import 'package:inkluedu_mobile/services/ajustes_controller.dart';
import 'package:inkluedu_mobile/services/efectos.dart';
import 'package:inkluedu_mobile/services/servicios.dart';
import 'package:inkluedu_mobile/theme/app_theme.dart';

import 'helpers.dart';

void main() {
  testWidgets('Accesibilidad > Timbre: se ve «Activado», se apaga, se vuelve a encender y se guarda',
      (t) async {
    t.view.physicalSize = const Size(360, 1700);
    t.view.devicePixelRatio = 1;
    addTearDown(t.view.reset);
    addTearDown(() => Efectos.activos = true);

    montarServicios(AdaptadorFalso((o) async => json(200, '{}')));
    final caja = CajaMemoria();
    final a = Servicios.I.ajustes;
    expect(a.sonidos, isTrue); // por defecto, activado

    await t.pumpWidget(MaterialApp(theme: AppTheme.claro(), home: const AccesibilidadScreen()));
    await t.pumpAndSettle();

    final fila = find.byKey(const ValueKey('menu_sonidos'));
    expect(find.descendant(of: fila, matching: find.text('Timbre')), findsOneWidget);
    expect(find.descendant(of: fila, matching: find.text('Activado')), findsOneWidget);

    await t.tap(fila);
    await t.pumpAndSettle();
    expect(find.text('Timbre'), findsWidgets);
    expect(find.byType(SwitchListTile), findsOneWidget);

    // Apagar: el ajuste y el sonido real quedan desactivados.
    await t.tap(find.byType(SwitchListTile));
    await t.pumpAndSettle();
    expect(a.sonidos, isFalse);
    expect(Efectos.activos, isFalse);

    // Volver al menú: la fila muestra «Desactivado».
    await t.tap(find.byType(BackButton));
    await t.pumpAndSettle();
    expect(find.descendant(of: fila, matching: find.text('Desactivado')), findsOneWidget);

    // Encender otra vez.
    await t.tap(fila);
    await t.pumpAndSettle();
    await t.tap(find.byType(SwitchListTile));
    await t.pumpAndSettle();
    expect(a.sonidos, isTrue);
    expect(Efectos.activos, isTrue);

    // Se guarda y se recupera al abrir la app de nuevo.
    await AjustesController(caja).ponerSonidos(false);
    expect(AjustesController(caja).sonidos, isFalse);
    expect(Efectos.activos, isFalse);
  });
}
