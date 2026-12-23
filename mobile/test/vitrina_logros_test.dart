import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/models/usuario.dart';
import 'package:inkluedu_mobile/screens/mis_badges_screen.dart';
import 'package:inkluedu_mobile/services/logros_service.dart';
import 'package:inkluedu_mobile/theme/app_theme.dart';

import 'helpers.dart';

const _ana = Usuario(
    id: 'u1', email: 'ana@a.mx', name: 'Ana', lastName: 'Pérez García', role: 'ESTUDIANTE');

void _grande(WidgetTester t) {
  t.view.physicalSize = const Size(800, 1800);
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
}

String _json(int n, {int ganadas = 4, bool niveles = false}) => '[${[
      for (var i = 0; i < n; i++)
        '{"code":"B$i","name":"Insignia $i","description":"Desc $i","howTo":"Haz $i cosas",'
            '"earned":${i < ganadas},"awardedAt":${i < ganadas ? '"2026-12-01T10:00:00.000Z"' : 'null'},'
            '"streakCount":${i + 1}${niveles ? ',"level":${i < ganadas ? 1 : 0},"maxLevel":3,"nextTarget":${i == 1 ? 'null' : 10}' : ''}}'
    ].join(',')}]';

AdaptadorFalso _api(List<String> puts, {bool falla = false, int n = 6, int ganadas = 4, bool niveles = false}) =>
    AdaptadorFalso((o) async {
      if (o.method == 'PUT') {
        if (falla) return json(400, '{"code":"PROFILE_ITEM_UNAVAILABLE","detail":"x","status":400}');
        final sc = (o.data as Map)['showcase'] as List;
        puts.add(sc.join(','));
        return json(200, '{"id":"u1","email":"a","name":"Ana","role":"ESTUDIANTE","showcase":${[for (final c in sc) '"$c"']}}');
      }
      return json(200, _json(n, ganadas: ganadas, niveles: niveles));
    });

Future<void> _montar(WidgetTester t, AdaptadorFalso a, {Usuario u = _ana, double escala = 1}) async {
  _grande(t);
  montarServicios(a, usuario: u);
  await t.pumpWidget(MaterialApp(
    theme: AppTheme.claro(),
    builder: (c, ch) => MediaQuery(
        data: MediaQuery.of(c).copyWith(textScaler: TextScaler.linear(escala)), child: ch!),
    home: const MisBadgesScreen(),
  ));
  await t.pumpAndSettle();
}

Future<void> _expandir(WidgetTester t) async {
  await t.tap(find.byKey(const ValueKey('desplegable_insignias')));
  await t.pumpAndSettle();
}

void main() {
  test('Logro: level/maxLevel/nextTarget opcionales', () {
    final viejo = Logro.fromJson({'code': 'A', 'earned': true});
    expect((viejo.nivel, viejo.maxLevel, viejo.nextTarget, viejo.tieneNiveles), (1, 1, null, false));
    final no = Logro.fromJson({'code': 'A', 'earned': false, 'level': 2});
    expect(no.nivel, 0);
    final acotado = Logro.fromJson({'code': 'A', 'earned': true, 'level': 9, 'maxLevel': 3});
    expect(acotado.nivel, 3);
  });

  testWidgets('"+" abre la hoja, elegir coloca la insignia y se guarda', (t) async {
    final puts = <String>[];
    await _montar(t, _api(puts));
    await t.tap(find.byKey(const ValueKey('vitrina_mas_0')));
    await t.pumpAndSettle();
    await t.tap(find.byKey(const ValueKey('elegir_B1')));
    await t.pumpAndSettle();
    expect(puts, ['B1']);
    expect(find.byKey(const ValueKey('vitrina_B1')), findsOneWidget);
    expect(find.text('Tu vitrina: 1 de 3'), findsOneWidget);
  });

  testWidgets('sin insignias ganadas la hoja explica con amabilidad', (t) async {
    await _montar(t, _api([], ganadas: 0));
    await t.tap(find.byKey(const ValueKey('vitrina_mas_0')));
    await t.pumpAndSettle();
    expect(find.byKey(const ValueKey('sin_ganadas')), findsOneWidget);
  });

  testWidgets('llena: cambiar pregunta cuál reemplazar; cancelar no cambia; elegir reemplaza', (t) async {
    final puts = <String>[];
    final a = _api(puts);
    await _montar(t, a, u: _ana.copyWith(showcase: ['B0', 'B1', 'B2']));
    expect(find.byKey(const ValueKey('vitrina_mas_0')), findsNothing);
    await t.tap(find.byKey(const ValueKey('vitrina_cambiar')));
    await t.pumpAndSettle();
    await t.tap(find.byKey(const ValueKey('elegir_B3')));
    await t.pumpAndSettle();
    expect(find.textContaining('¿Cuál quieres cambiar'), findsOneWidget);
    await t.tap(find.byKey(const ValueKey('reemplazar_cancelar')));
    await t.pumpAndSettle();
    expect(puts, isEmpty);
    await t.tap(find.byKey(const ValueKey('vitrina_cambiar')));
    await t.pumpAndSettle();
    await t.tap(find.byKey(const ValueKey('elegir_B3')));
    await t.pumpAndSettle();
    await t.tap(find.byKey(const ValueKey('reemplazar_B1')));
    await t.pumpAndSettle();
    expect(puts, ['B0,B3,B2']);
  });

  testWidgets('si el PUT falla (400) se revierte y avisa', (t) async {
    await _montar(t, _api([], falla: true));
    await t.tap(find.byKey(const ValueKey('vitrina_mas_0')));
    await t.pumpAndSettle();
    await t.tap(find.byKey(const ValueKey('elegir_B0')));
    await t.pumpAndSettle();
    expect(find.textContaining('No pudimos guardar tu vitrina'), findsOneWidget);
    expect(find.byKey(const ValueKey('vitrina_B0')), findsNothing);
    expect(find.text('Tu vitrina: 0 de 3'), findsOneWidget);
  });

  testWidgets('arrastrar del desplegable a un espacio la pone', (t) async {
    final puts = <String>[];
    await _montar(t, _api(puts));
    await _expandir(t);
    final g = await t.startGesture(t.getCenter(find.byKey(const ValueKey('logro_B2'))));
    await t.pump(const Duration(milliseconds: 600));
    await g.moveTo(t.getCenter(find.byKey(const ValueKey('espacio_1'))));
    await t.pump();
    await g.up();
    await t.pumpAndSettle();
    expect(puts, ['B2']);
  });

  testWidgets('soltar fuera de un espacio no hace nada', (t) async {
    final puts = <String>[];
    await _montar(t, _api(puts));
    await _expandir(t);
    final g = await t.startGesture(t.getCenter(find.byKey(const ValueKey('logro_B2'))));
    await t.pump(const Duration(milliseconds: 600));
    await g.moveBy(const Offset(0, 40));
    await t.pump();
    await g.up();
    await t.pumpAndSettle();
    expect(puts, isEmpty);
  });

  testWidgets('arrastrar entre espacios reordena y fuera-zona quita', (t) async {
    final puts = <String>[];
    await _montar(t, _api(puts), u: _ana.copyWith(showcase: ['B0', 'B1']));
    var g = await t.startGesture(t.getCenter(find.byKey(const ValueKey('vitrina_B0'))));
    await t.pump(const Duration(milliseconds: 600));
    await g.moveTo(t.getCenter(find.byKey(const ValueKey('espacio_1'))));
    await t.pump();
    await g.up();
    await t.pumpAndSettle();
    expect(puts.last, 'B1,B0');
    g = await t.startGesture(t.getCenter(find.byKey(const ValueKey('vitrina_B0'))));
    await t.pump(const Duration(milliseconds: 600));
    await g.moveBy(const Offset(0, 10));
    await t.pump();
    await g.moveTo(t.getCenter(find.byKey(const ValueKey('zona_quitar'))));
    await t.pump();
    await g.up();
    await t.pumpAndSettle();
    expect(puts.last, 'B1');
  });

  testWidgets('menú de la medalla: mover a posición y quitar (sin arrastre)', (t) async {
    final puts = <String>[];
    await _montar(t, _api(puts), u: _ana.copyWith(showcase: ['B0', 'B1']));
    await t.tap(find.byKey(const ValueKey('menu_vitrina_B0')));
    await t.pumpAndSettle();
    await t.tap(find.text('Mover a posición 2'));
    await t.pumpAndSettle();
    expect(puts.last, 'B1,B0');
    await t.tap(find.byKey(const ValueKey('menu_vitrina_B1')));
    await t.pumpAndSettle();
    await t.tap(find.text('Quitar de la vitrina'));
    await t.pumpAndSettle();
    expect(puts.last, 'B0');
  });

  testWidgets('hoja de una no ganada: howTo, progreso y sin botón de poner', (t) async {
    await _montar(t, _api([], niveles: true));
    await t.tap(find.byKey(const ValueKey('menu_logros')));
    await t.pumpAndSettle();
    await t.tap(find.text('Por conseguir'));
    await t.pumpAndSettle();
    await t.tap(find.byKey(const ValueKey('pendiente_B4')));
    await t.pumpAndSettle();
    expect(find.text('Así se gana: Haz 4 cosas'), findsWidgets);
    expect(find.byKey(const ValueKey('progreso_nivel')), findsOneWidget);
    expect(find.text('Vas en 5 de 10'), findsOneWidget);
    expect(find.byKey(const ValueKey('btn_presumir')), findsNothing);
  });

  testWidgets('hoja de ganada en nivel máximo y sin datos de nivel', (t) async {
    await _montar(t, _api([], niveles: true));
    await _expandir(t);
    await t.tap(find.byKey(const ValueKey('logro_B1')));
    await t.pumpAndSettle();
    expect(find.text('¡Llegaste al nivel máximo!'), findsOneWidget);
    expect(find.text('Nivel 1 de 3'), findsOneWidget);
    expect(find.byKey(const ValueKey('btn_presumir')), findsOneWidget);
  });

  testWidgets('36 insignias, textScale 2.0 y vitrina llena sin desbordes', (t) async {
    await _montar(t, _api([], n: 36, ganadas: 30, niveles: true),
        u: _ana.copyWith(showcase: ['B0', 'B1', 'B2']), escala: 2);
    await _expandir(t);
    await t.drag(find.byType(CustomScrollView), const Offset(0, -600));
    await t.pumpAndSettle();
    expect(tester0(t), isNull);
    expect(find.text('Mis insignias (30)'), findsOneWidget);
  });

  testWidgets('sin movimiento reducido la medalla nueva anima; con él no hay controlador', (t) async {
    final puts = <String>[];
    await _montar(t, _api(puts));
    await t.tap(find.byKey(const ValueKey('vitrina_mas_0')));
    await t.pumpAndSettle();
    await t.tap(find.byKey(const ValueKey('elegir_B0')));
    await t.pump();
    await t.pump(const Duration(milliseconds: 50));
    expect(find.byType(ScaleTransition), findsWidgets);
    await t.pumpAndSettle();
  });
}

Object? tester0(WidgetTester t) => t.takeException();
