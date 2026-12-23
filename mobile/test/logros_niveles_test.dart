import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/services/logros_service.dart';
import 'package:inkluedu_mobile/theme/app_theme.dart';
import 'package:inkluedu_mobile/widgets/logros/compartir_logro.dart';
import 'package:inkluedu_mobile/widgets/logros/hoja_logro.dart';
import 'package:inkluedu_mobile/widgets/logros/medalla_logro.dart';

Map<String, dynamic> _json({
  String code = 'CONSTANCIA',
  bool earned = true,
  Object? level = 'omitir',
  Object? maxLevel = 'omitir',
  Object? nextTarget = 'omitir',
  int streakCount = 3,
}) => {
  'code': code,
  'name': 'Constancia',
  'description': 'Entregaste 5 actividades el mismo día.',
  'howTo': 'Entrega 10 actividades el mismo día.',
  'earned': earned,
  'awardedAt': earned ? '2026-12-02T10:00:00.000Z' : null,
  'streakCount': streakCount,
  if (level != 'omitir') 'level': level,
  if (maxLevel != 'omitir') 'maxLevel': maxLevel,
  if (nextTarget != 'omitir') 'nextTarget': nextTarget,
};

Widget _app(Widget hijo, {ThemeData? tema, double escala = 1}) => MaterialApp(
  theme: tema ?? AppTheme.claro(),
  home: MediaQuery(
    data: MediaQueryData(textScaler: TextScaler.linear(escala)),
    child: Scaffold(body: Center(child: hijo)),
  ),
);

Widget _hoja(Logro l) => _app(
  SingleChildScrollView(
    child: HojaLogro(
      logro: l,
      alumno: 'Ana',
      paletaTarjeta: Paleta.claro,
      vitrina: ValueNotifier<List<String>>([]),
      alternarVitrina: (_) async => '',
      compartir: (_, _) async {},
    ),
  ),
);

void main() {
  group('Logro.fromJson', () {
    test('backend viejo (sin level/maxLevel/nextTarget): ganada = nivel 1 de 1, sin progreso', () {
      final l = Logro.fromJson(_json());
      expect(l.level, 1);
      expect(l.maxLevel, 1);
      expect(l.nextTarget, isNull);
      expect(l.tieneNiveles, isFalse);
      expect(l.nivelMostrado, 1);
      expect(l.progresoSiguiente, isNull);
      expect(l.textoProgreso, isNull);
    });

    test('backend viejo, sin ganar: nivel 0', () {
      final l = Logro.fromJson(_json(earned: false));
      expect(l.level, 0);
      expect(l.nivelMostrado, 0);
    });

    test('con los campos nuevos', () {
      final l = Logro.fromJson(_json(level: 2, maxLevel: 5, nextTarget: 10, streakCount: 7));
      expect([l.level, l.maxLevel, l.nextTarget], [2, 5, 10]);
      expect(l.tieneNiveles, isTrue);
      expect(l.progresoSiguiente, closeTo(0.7, 1e-9));
      expect(l.textoProgreso, '7 de 10');
    });

    test('nivel mayor que maxLevel se acota; negativo y cero ganada suben a lo válido', () {
      expect(Logro.fromJson(_json(level: 9, maxLevel: 5, nextTarget: 3)).level, 5);
      expect(Logro.fromJson(_json(level: 9, maxLevel: 5, nextTarget: 3)).nextTarget, isNull,
          reason: 'en el nivel máximo no hay siguiente');
      expect(Logro.fromJson(_json(level: -4, maxLevel: 5)).nivelMostrado, 1);
      expect(Logro.fromJson(_json(level: 0, maxLevel: 3)).nivelMostrado, 1);
      expect(Logro.fromJson(_json(maxLevel: 0)).maxLevel, 1);
      expect(Logro.fromJson(_json(earned: false, level: 3, maxLevel: 5)).nivelMostrado, 0);
    });

    test('nextTarget nulo o cero no divide entre cero', () {
      final max = Logro.fromJson(_json(level: 5, maxLevel: 5, nextTarget: null));
      expect(max.progresoSiguiente, isNull);
      expect(max.textoProgreso, isNull);
      final cero = Logro.fromJson(_json(level: 1, maxLevel: 5, nextTarget: 0));
      expect(cero.progresoSiguiente, isNull);
    });

    test('la racha rota o excedida se acota entre 0 y 1', () {
      expect(Logro.fromJson(_json(level: 1, maxLevel: 3, nextTarget: 4, streakCount: 0)).progresoSiguiente, 0);
      expect(Logro.fromJson(_json(level: 1, maxLevel: 3, nextTarget: 4, streakCount: 40)).progresoSiguiente, 1);
      expect(Logro.fromJson(_json(level: 1, maxLevel: 3, nextTarget: 4, streakCount: 40)).textoProgreso, '4 de 4');
    });

    test('tipos raros no rompen (números como double, textos)', () {
      final l = Logro.fromJson(_json(level: 2.0, maxLevel: 4.0, nextTarget: 8.0));
      expect([l.level, l.maxLevel, l.nextTarget], [2, 4, 8]);
    });
  });

  group('iconos y familias', () {
    test('código desconocido: icono y color de respaldo, sin lanzar', () {
      expect(iconoLogro('NUEVA_DEL_FUTURO'), Icons.emoji_events);
      expect(familiaLogro('NUEVA_DEL_FUTURO'), FamiliaLogro.estudio);
      expect(colorLogro('NUEVA_DEL_FUTURO', Paleta.claro), isA<Color>());
      expect(iconoLogro(''), Icons.emoji_events);
    });

    test('los códigos del catálogo del backend tienen icono propio y distinto', () {
      final f = File('../backend/src/catalog/badge-catalog.ts');
      if (!f.existsSync()) return;
      final fuente = f.readAsStringSync();
      final codigos = {
        for (final m in RegExp(r"(?:code: |unica\()'([A-Z_]+)'").allMatches(fuente)) m.group(1)!,
      }..remove('code');
      expect(codigos.length, greaterThanOrEqualTo(35));
      final iconos = <IconData>{};
      for (final c in codigos) {
        final icono = iconoLogro(c);
        expect(icono, isNot(Icons.emoji_events), reason: '$c no tiene icono propio');
        iconos.add(icono);
      }
      expect(iconos.length, codigos.length, reason: 'hay iconos repetidos');
    });

    test('nombres de nivel', () {
      expect([for (var i = 1; i <= 6; i++) nombreNivel(i)], ['Bronce', 'Plata', 'Oro', 'Platino', 'Diamante', 'Diamante']);
    });
  });

  group('MedallaLogro', () {
    testWidgets('código desconocido no rompe y pinta el icono de respaldo', (t) async {
      await t.pumpWidget(_app(const MedallaLogro(code: 'NUEVA_DEL_FUTURO', ganada: true)));
      expect(t.takeException(), isNull);
      expect(find.byIcon(Icons.emoji_events), findsOneWidget);
    });

    testWidgets('uso antiguo (sin nivel): sin numeral', (t) async {
      await t.pumpWidget(_app(const MedallaLogro(code: 'PRIMER_PASO', ganada: true)));
      expect(find.byKey(const ValueKey('nivel_1')), findsNothing);
      expect(find.byIcon(Icons.flag), findsOneWidget);
      expect(find.byIcon(Icons.check), findsOneWidget);
    });

    testWidgets('ganada con niveles: muestra el numeral del nivel', (t) async {
      await t.pumpWidget(_app(const MedallaLogro(code: 'CONSTANCIA', ganada: true, nivel: 3, maxNivel: 5)));
      expect(find.byKey(const ValueKey('nivel_3')), findsOneWidget);
      expect(find.text('3'), findsOneWidget);
    });

    testWidgets('cada nivel se distingue por su numeral, no solo por el color', (t) async {
      for (var n = 1; n <= 5; n++) {
        await t.pumpWidget(_app(MedallaLogro(code: 'ACIERTOS', ganada: true, nivel: n, maxNivel: 5)));
        expect(find.text('$n'), findsOneWidget);
      }
    });

    testWidgets('nivel mayor que maxNivel se acota', (t) async {
      await t.pumpWidget(_app(const MedallaLogro(code: 'CONSTANCIA', ganada: true, nivel: 9, maxNivel: 5)));
      expect(find.byKey(const ValueKey('nivel_5')), findsOneWidget);
      await t.pumpWidget(_app(const MedallaLogro(code: 'CONSTANCIA', ganada: true, nivel: 0, maxNivel: 5)));
      expect(find.byKey(const ValueKey('nivel_1')), findsOneWidget);
    });

    testWidgets('bloqueada: candado y sin numeral aunque se pase un nivel', (t) async {
      await t.pumpWidget(_app(const MedallaLogro(code: 'CONSTANCIA', ganada: false, nivel: 3, maxNivel: 5)));
      expect(find.byIcon(Icons.lock_outline), findsOneWidget);
      expect(find.byIcon(Icons.check), findsNothing);
      expect(find.byKey(const ValueKey('nivel_3')), findsNothing);
    });

    testWidgets('tema oscuro, alto contraste y letra grande: sin errores y con numeral', (t) async {
      for (final tema in [AppTheme.oscuro(), AppTheme.altoContraste()]) {
        await t.pumpWidget(
          _app(const MedallaLogro(code: 'RACHA_SEMANAL', ganada: true, nivel: 4, maxNivel: 5, tamano: 64), tema: tema, escala: 2),
        );
        expect(t.takeException(), isNull);
        expect(find.byKey(const ValueKey('nivel_4')), findsOneWidget);
      }
    });
  });

  group('HojaLogro y tarjeta', () {
    testWidgets('con niveles: «Nivel 2 de 5 · Plata» y progreso al siguiente', (t) async {
      t.view.physicalSize = const Size(900, 2400);
      t.view.devicePixelRatio = 1;
      addTearDown(t.view.reset);
      final l = Logro.fromJson(_json(level: 2, maxLevel: 5, nextTarget: 10, streakCount: 7));
      await t.pumpWidget(_hoja(l));
      expect(find.text('Nivel 2 de 5 · Plata'), findsOneWidget);
      expect(find.text('7 de 10 para el nivel 3'), findsOneWidget);
      expect(find.byType(LinearProgressIndicator), findsOneWidget);
    });

    testWidgets('nivel máximo: sin barra y con mensaje de logro completo', (t) async {
      t.view.physicalSize = const Size(900, 2400);
      t.view.devicePixelRatio = 1;
      addTearDown(t.view.reset);
      final l = Logro.fromJson(_json(level: 5, maxLevel: 5, nextTarget: null, streakCount: 60));
      await t.pumpWidget(_hoja(l));
      expect(t.takeException(), isNull);
      expect(find.byKey(const ValueKey('nivel_maximo')), findsOneWidget);
      expect(find.byType(LinearProgressIndicator), findsNothing);
    });

    testWidgets('backend viejo: la hoja sigue igual (sin nivel ni barra)', (t) async {
      t.view.physicalSize = const Size(900, 2400);
      t.view.devicePixelRatio = 1;
      addTearDown(t.view.reset);
      await t.pumpWidget(_hoja(Logro.fromJson(_json())));
      expect(find.byKey(const ValueKey('nivel_logro')), findsNothing);
      expect(find.byType(LinearProgressIndicator), findsNothing);
      expect(find.text('Racha: 3'), findsOneWidget);
    });

    testWidgets('sin ganar: «Así se gana» y sin nivel', (t) async {
      t.view.physicalSize = const Size(900, 2400);
      t.view.devicePixelRatio = 1;
      addTearDown(t.view.reset);
      await t.pumpWidget(_hoja(Logro.fromJson(_json(earned: false, level: 0, maxLevel: 5, nextTarget: 1, streakCount: 0))));
      expect(find.textContaining('Así se gana'), findsOneWidget);
      expect(find.byKey(const ValueKey('nivel_logro')), findsNothing);
    });

    testWidgets('la tarjeta para compartir lleva el nivel', (t) async {
      final l = Logro.fromJson(_json(level: 3, maxLevel: 5, nextTarget: 20));
      await t.pumpWidget(
        _app(FittedBox(child: TarjetaLogro(logro: l, alumno: 'Ana', paleta: Paleta.claro))),
      );
      expect(t.takeException(), isNull);
      expect(find.text('Nivel 3 · Oro'), findsOneWidget);
      expect(textoCompartir(l), contains('nivel 3'));
      expect(textoCompartir(Logro.fromJson(_json())), isNot(contains('nivel')));
    });
  });
}
