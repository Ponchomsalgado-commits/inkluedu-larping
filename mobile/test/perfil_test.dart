import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/models/usuario.dart';
import 'package:inkluedu_mobile/screens/home_screen.dart';
import 'package:inkluedu_mobile/screens/yo/personalizacion_screen.dart';
import 'package:inkluedu_mobile/theme/app_theme.dart';
import 'package:inkluedu_mobile/widgets/avatar_perfil.dart';

import 'helpers.dart';

const _ana = Usuario(id: 'u1', email: 'a@a.mx', name: 'Ana Pérez', role: 'ESTUDIANTE');

Widget _app(Widget child) => MaterialApp(theme: AppTheme.claro(), home: Scaffold(body: child));

void main() {
  testWidgets('espacios vacíos no se pueden elegir y se anuncian como vacíos', (tester) async {
    final api = AdaptadorFalso((o) async => json(200, catalogoJson()));
    montarServicios(api, usuario: _ana);
    await tester.pumpWidget(_app(const FotoScreen()));
    await tester.pumpAndSettle();

    expect(find.text('Pronto habrá más imágenes para elegir'), findsOneWidget);
    expect(find.text('Elige entre las imágenes de InkluEdu.'), findsOneWidget);
    expect(find.bySemanticsLabel('Foto 5, espacio vacío'), findsOneWidget);

    await tester.ensureVisible(find.byKey(const ValueKey('perfil_avatar-05')));
    await tester.tap(find.byKey(const ValueKey('perfil_avatar-05')), warnIfMissed: false);
    await tester.pumpAndSettle();
    expect(api.peticiones.where((r) => r.method == 'PUT'), isEmpty);
  });

  testWidgets('elegir una foto disponible hace PUT y la marca como elegida', (tester) async {
    final api = AdaptadorFalso((o) async {
      if (o.method == 'PUT') {
        return json(200,
            '{"id":"u1","email":"a@a.mx","name":"Ana Pérez","role":"ESTUDIANTE","avatarId":"avatar-03","bannerId":null}');
      }
      return json(200, catalogoJson(disponibles: {'avatar-03'}));
    });
    final s = montarServicios(api, usuario: _ana);
    await tester.pumpWidget(_app(const FotoScreen()));
    await tester.pumpAndSettle();

    expect(find.text('Pronto habrá más imágenes para elegir'), findsNothing);
    final celda = find.byKey(const ValueKey('perfil_avatar-03'));
    await tester.ensureVisible(celda);
    await tester.tap(celda);
    await tester.pumpAndSettle();

    final put = api.peticiones.singleWhere((r) => r.method == 'PUT');
    expect(put.path, endsWith('/profile/me'));
    expect(put.data, {'avatarId': 'avatar-03'});
    expect(s.auth.usuario.value?.avatarId, 'avatar-03');
    expect(find.descendant(of: celda, matching: find.byIcon(Icons.check_circle)), findsOneWidget);
  });

  testWidgets('si falla guardar, se revierte y se avisa con amabilidad', (tester) async {
    final api = AdaptadorFalso((o) async {
      if (o.method == 'PUT') return json(500, '{"detail":"x"}');
      return json(200, catalogoJson(disponibles: {'avatar-03'}));
    });
    final s = montarServicios(api, usuario: _ana);
    await tester.pumpWidget(_app(const FotoScreen()));
    await tester.pumpAndSettle();

    final celda = find.byKey(const ValueKey('perfil_avatar-03'));
    await tester.ensureVisible(celda);
    await tester.tap(celda);
    await tester.pumpAndSettle();

    expect(find.text('No pudimos guardar tu elección. Inténtalo de nuevo.'), findsOneWidget);
    expect(find.descendant(of: celda, matching: find.byIcon(Icons.check_circle)), findsNothing);
    expect(s.auth.usuario.value?.avatarId, isNull);
  });

  testWidgets('avatar con imagen fallida o sin foto muestra la inicial', (tester) async {
    await tester.pumpWidget(_app(const Column(children: [
      AvatarPerfil(avatarId: 'avatar-01', nombre: 'ana', tamano: 64),
      AvatarPerfil(avatarId: null, nombre: 'Luis', tamano: 64),
    ])));
    await tester.pumpAndSettle();
    expect(find.text('A'), findsOneWidget);
    expect(find.text('L'), findsOneWidget);
    expect(find.bySemanticsLabel('Foto de ana'), findsOneWidget);
  });

  testWidgets('shell: 4 destinos con etiqueta y «Tu siguiente actividad» destacada', (tester) async {
    final api = AdaptadorFalso((o) async => o.path.contains('/profile/') ? json(200, catalogoJson()) : json(200, '''[
      {"id":"a2","title":"Sumas","classroomId":"c","classroomName":"Salón 1","dueDate":"2026-12-20T10:00:00.000Z","estado":"pendiente","hasMaterial":false},
      {"id":"a1","title":"Restas","classroomId":"c","classroomName":"Salón 1","dueDate":"2026-12-10T10:00:00.000Z","estado":"atrasada","hasMaterial":true},
      {"id":"a3","title":"Listo","classroomId":"c","classroomName":"Salón 1","dueDate":"2026-12-01T10:00:00.000Z","estado":"completada","hasMaterial":false}
    ]'''));
    montarServicios(api, usuario: _ana);
    await tester.pumpWidget(MaterialApp(theme: AppTheme.claro(), home: const HomeScreen(usuario: _ana)));
    await tester.pumpAndSettle();
    for (final e in ['Actividades', 'Salones', 'Logros', 'Yo']) {
      expect(find.text(e), findsOneWidget);
    }
    expect(find.text('Hola, Ana'), findsOneWidget);
    expect(find.text('Tu siguiente actividad'), findsOneWidget);
    expect(find.text('Empezar'), findsOneWidget);
    expect(find.byKey(const ValueKey('asignacion_a1')), findsOneWidget);
    await tester.scrollUntilVisible(find.byKey(const ValueKey('asignacion_a2')), 200);
    expect(find.byKey(const ValueKey('asignacion_a2')), findsOneWidget);
    expect(find.byKey(const ValueKey('asignacion_a3')), findsNothing); // completadas, colapsadas
    await tester.tap(find.text('Yo'));
    await tester.pumpAndSettle();
    expect(find.text('Personalización', skipOffstage: false), findsOneWidget);
    expect(find.text('Accesibilidad', skipOffstage: false), findsWidgets);
    expect(find.text('Cuenta', skipOffstage: false), findsOneWidget);
  });

  test('Usuario: avatarId y bannerId en JSON y copyWith', () {
    final u = Usuario.fromJson({
      'id': '1', 'email': 'e', 'name': 'n', 'role': 'ESTUDIANTE',
      'avatarId': 'avatar-02', 'bannerId': null
    });
    expect(u.avatarId, 'avatar-02');
    expect(u.toJson()['bannerId'], isNull);
    expect(u.copyWith(bannerId: 'banner-01').bannerId, 'banner-01');
    expect(u.copyWith(bannerId: 'banner-01').avatarId, 'avatar-02');
    expect(u.copyWith(avatarId: null).avatarId, isNull);
  });
}
