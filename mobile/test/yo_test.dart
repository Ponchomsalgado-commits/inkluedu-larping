import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/models/usuario.dart';
import 'package:inkluedu_mobile/screens/mis_badges_screen.dart';
import 'package:inkluedu_mobile/screens/perfil_screen.dart';
import 'package:inkluedu_mobile/screens/yo/cuenta_screen.dart';
import 'package:inkluedu_mobile/screens/yo/personalizacion_screen.dart';
import 'package:inkluedu_mobile/services/ajustes_controller.dart';
import 'package:inkluedu_mobile/theme/app_theme.dart';

import 'helpers.dart';

const _ana = Usuario(
    id: 'u1',
    email: 'ana@a.mx',
    name: 'Ana',
    lastName: 'Pérez García',
    role: 'ESTUDIANTE');

/// Misma construcción de tema que `main.dart`, atada a los ajustes de `Servicios.I`.
Widget _app(AjustesController a, Widget home) => ListenableBuilder(
      listenable: a,
      builder: (context, _) => MaterialApp(
        theme: AppTheme.claro(acento: Acento.porId(a.acentoId), fuente: a.fuenteId),
        darkTheme: AppTheme.oscuro(acento: Acento.porId(a.acentoId), fuente: a.fuenteId),
        themeMode: switch (a.modoTema) {
          ModoTema.automatico => ThemeMode.system,
          ModoTema.claro => ThemeMode.light,
          ModoTema.oscuro => ThemeMode.dark,
        },
        home: home,
      ),
    );

void _pantallaGrande(WidgetTester tester) {
  tester.view.physicalSize = const Size(800, 1800);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
}

String _logrosJson() => '''[
  {"code":"PRIMER_PASO","name":"Primer paso","description":"Completaste tu primera actividad","howTo":"Completa tu primera actividad","earned":true,"awardedAt":"2026-12-01T10:00:00.000Z","streakCount":1},
  {"code":"CONSTANCIA","name":"Constancia","description":"Tres días seguidos","howTo":"Practica tres días seguidos","earned":true,"awardedAt":"2026-12-02T10:00:00.000Z","streakCount":3},
  {"code":"RACHA_SEMANAL","name":"Racha semanal","description":"Una semana completa","howTo":"Entra cada día de la semana","earned":true,"awardedAt":"2026-12-03T10:00:00.000Z","streakCount":1},
  {"code":"EXPLORADOR","name":"Explorador","description":"Abriste material","howTo":"Mira un material de estudio","earned":true,"awardedAt":"2026-12-04T10:00:00.000Z","streakCount":1},
  {"code":"MAESTRO","name":"Maestro","description":"Todo","howTo":"Completa diez actividades","earned":false,"awardedAt":null,"streakCount":1}
]''';

void main() {
  testWidgets('Yo: nombre completo, 3 apartados y un menú de cada uno', (tester) async {
    _pantallaGrande(tester);
    final api = AdaptadorFalso((o) async => json(200, catalogoJson()));
    montarServicios(api, usuario: _ana);
    await tester.pumpWidget(MaterialApp(
        theme: AppTheme.claro(), home: const Scaffold(body: PerfilScreen(usuario: _ana))));
    await tester.pumpAndSettle();

    expect(find.text('Ana Pérez García'), findsOneWidget);
    for (final t in ['Personalización', 'Accesibilidad', 'Cuenta']) {
      expect(find.text(t), findsOneWidget);
    }

    await tester.tap(find.text('Personalización'));
    await tester.pumpAndSettle();
    for (final t in ['Foto de perfil', 'Banner', 'Color', 'Presumir logros']) {
      expect(find.text(t), findsOneWidget);
    }
    expect(find.byType(BackButton), findsOneWidget);
    await tester.tap(find.byType(BackButton));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Accesibilidad'));
    await tester.pumpAndSettle();
    for (final t in ['Tamaño de letra', 'Fuente', 'Modo oscuro', 'Alto contraste', 'Voz']) {
      expect(find.text(t), findsOneWidget);
    }
    await tester.tap(find.text('Fuente'));
    await tester.pumpAndSettle();
    expect(find.text('Lexend'), findsOneWidget);
    expect(find.text('OpenDyslexic'), findsOneWidget);
    await tester.tap(find.byType(BackButton));
    await tester.pumpAndSettle();
    await tester.tap(find.byType(BackButton));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Cuenta'));
    await tester.pumpAndSettle();
    for (final t in ['Mis datos', 'Cambiar contraseña', 'Envíos pendientes', 'Cerrar sesión']) {
      expect(find.text(t), findsOneWidget);
    }
    await tester.tap(find.text('Mis datos'));
    await tester.pumpAndSettle();
    expect(find.text('ana@a.mx'), findsOneWidget);
  });

  testWidgets('cambiar acento y modo oscuro recompone el tema y se persiste', (tester) async {
    _pantallaGrande(tester);
    final api = AdaptadorFalso((o) async => json(200, '{}'));
    final s = montarServicios(api, usuario: _ana);
    final a = s.ajustes;
    await tester.pumpWidget(_app(a, const ColorScreen()));
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const ValueKey('acento_verde')));
    await tester.pumpAndSettle();
    expect(a.acentoId, 'verde');
    final ctx = tester.element(find.byType(Scaffold).first);
    expect(AppTheme.paleta(ctx).primario, Acento.verde.claro.primario);

    await a.ponerModoTema(ModoTema.oscuro);
    await tester.pumpAndSettle();
    final ctx2 = tester.element(find.byType(Scaffold).first);
    expect(Theme.of(ctx2).brightness, Brightness.dark);
    expect(AppTheme.paleta(ctx2).primario, Acento.verde.oscuro.primario);
    expect(AppTheme.paleta(ctx2).fondo, Paleta.oscuro.fondo);

    // Persistencia: un controlador sobre una caja guarda y otro nuevo la lee.
    final caja = CajaMemoria();
    await AjustesController(caja).ponerAcento('verde');
    await AjustesController(caja).ponerModoTema(ModoTema.oscuro);
    final b = AjustesController(caja);
    expect(b.acentoId, 'verde');
    expect(b.modoTema, ModoTema.oscuro);
    await b.ponerFuente('lexend');
    await b.ponerEspaciadoAmplio(true);
    final c = AjustesController(caja);
    expect(c.fuenteId, 'lexend');
    expect(c.espaciadoAmplio, isTrue);
  });

  test('tema: alto contraste ignora el acento y la fuente se aplica', () {
    final alto = AppTheme.altoContraste(fuente: 'opendyslexic');
    expect(alto.extension<PaletaTema>()!.paleta.primario, Paleta.alto.primario);
    expect(alto.textTheme.bodyMedium!.fontFamily, 'OpenDyslexic');
    final lex = AppTheme.claro(acento: Acento.morado, fuente: 'lexend', amplio: true);
    expect(lex.textTheme.bodyMedium!.fontFamily, 'Lexend');
    expect(lex.textTheme.bodyMedium!.letterSpacing, greaterThan(0));
    expect(AppTheme.claro().extension<PaletaTema>()!.paleta.primario, Paleta.claro.primario);
  });

  testWidgets('cambiar contraseña: valida, guarda tokens nuevos y avisa', (tester) async {
    _pantallaGrande(tester);
    final api = AdaptadorFalso((o) async =>
        json(200, '{"accessToken":"acceso-nuevo","refreshToken":"refresco-nuevo"}'));
    final s = montarServicios(api, usuario: _ana);
    await tester.pumpWidget(MaterialApp(theme: AppTheme.claro(), home: const PasswordScreen()));

    await tester.enterText(find.byKey(const ValueKey('pw_actual')), 'vieja1234');
    await tester.enterText(find.byKey(const ValueKey('pw_nueva')), 'corta');
    await tester.enterText(find.byKey(const ValueKey('pw_confirmar')), 'otra');
    await tester.tap(find.byKey(const ValueKey('pw_guardar')));
    await tester.pumpAndSettle();
    expect(find.text('Usa al menos 8 caracteres.'), findsOneWidget);
    expect(find.text('Las dos contraseñas deben ser iguales.'), findsOneWidget);
    expect(api.peticiones, isEmpty);

    await tester.enterText(find.byKey(const ValueKey('pw_nueva')), 'nueva12345');
    await tester.enterText(find.byKey(const ValueKey('pw_confirmar')), 'nueva12345');
    await tester.tap(find.byKey(const ValueKey('pw_guardar')));
    await tester.pumpAndSettle();

    final r = api.peticiones.single;
    expect(r.method, 'POST');
    expect(r.path, endsWith('/auth/password'));
    expect(r.data, {'currentPassword': 'vieja1234', 'newPassword': 'nueva12345'});
    expect(await s.api.tokens.accessToken, 'acceso-nuevo');
    expect(await s.api.tokens.refreshToken, 'refresco-nuevo');
  });

  testWidgets('cambiar contraseña: WRONG_PASSWORD se explica en el campo actual', (tester) async {
    _pantallaGrande(tester);
    final api = AdaptadorFalso(
        (o) async => json(400, '{"code":"WRONG_PASSWORD","detail":"x","status":400}'));
    final s = montarServicios(api, usuario: _ana);
    await tester.pumpWidget(MaterialApp(theme: AppTheme.claro(), home: const PasswordScreen()));
    await tester.enterText(find.byKey(const ValueKey('pw_actual')), 'mala');
    await tester.enterText(find.byKey(const ValueKey('pw_nueva')), 'nueva12345');
    await tester.enterText(find.byKey(const ValueKey('pw_confirmar')), 'nueva12345');
    await tester.tap(find.byKey(const ValueKey('pw_guardar')));
    await tester.pumpAndSettle();
    expect(find.textContaining('La contraseña actual no es correcta'), findsOneWidget);
    expect(await s.api.tokens.accessToken, isNull);
  });

  group('logros', () {
    Future<void> expandir(WidgetTester tester) async {
      await tester.tap(find.byKey(const ValueKey('desplegable_insignias')));
      await tester.pumpAndSettle();
    }

    AdaptadorFalso apiLogros(List<String> puts, {bool falla = false}) => AdaptadorFalso((o) async {
          if (o.method == 'PUT') {
            if (falla) return json(500, '{"detail":"x"}');
            final sc = (o.data as Map)['showcase'] as List;
            puts.add(sc.join(','));
            return json(200, '{"id":"u1","email":"a","name":"Ana","role":"ESTUDIANTE","showcase":${[
              for (final c in sc) '"$c"'
            ]}}');
          }
          return json(200, _logrosJson());
        });

    testWidgets('muestra progreso, bloqueadas con howTo y vitrina vacía amable', (tester) async {
      _pantallaGrande(tester);
      montarServicios(apiLogros([]), usuario: _ana);
      await tester.pumpWidget(MaterialApp(theme: AppTheme.claro(), home: const MisBadgesScreen()));
      await tester.pumpAndSettle();
      expect(find.text('Llevas 4 de 5 insignias'), findsOneWidget);
      // El desplegable nace colapsado y solo trae las ganadas.
      expect(find.text('Mis insignias (4)'), findsOneWidget);
      expect(find.byKey(const ValueKey('logro_PRIMER_PASO')), findsNothing);
      // Las que faltan están en el menú ⋮ → «Por conseguir».
      await tester.tap(find.byKey(const ValueKey('menu_logros')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Por conseguir'));
      await tester.pumpAndSettle();
      expect(find.text('Así se gana: Completa diez actividades'), findsOneWidget);
      expect(find.byIcon(Icons.lock_outline), findsWidgets);
      await tester.pageBack();
      await tester.pumpAndSettle();
      expect(find.textContaining('Toca «+» para elegir hasta 3 insignias'), findsOneWidget);
      expect(find.text('Tu vitrina: 0 de 3'), findsOneWidget);
    });

    testWidgets('vitrina: máximo 3 y se guarda con PUT showcase', (tester) async {
      _pantallaGrande(tester);
      final puts = <String>[];
      final s = montarServicios(apiLogros(puts), usuario: _ana);
      await tester.pumpWidget(MaterialApp(theme: AppTheme.claro(), home: const MisBadgesScreen()));
      await tester.pumpAndSettle();

      await expandir(tester);
      Future<void> presumir(String code) async {
        await tester.ensureVisible(find.byKey(ValueKey('logro_$code')));
        await tester.tap(find.byKey(ValueKey('logro_$code')));
        await tester.pumpAndSettle();
        await tester.tap(find.byKey(const ValueKey('btn_presumir')));
        await tester.pumpAndSettle();
      }

      Future<void> cerrarHoja() async {
        await tester.tapAt(const Offset(10, 10));
        await tester.pumpAndSettle();
      }

      await presumir('PRIMER_PASO');
      expect(find.text('Tu vitrina: 1 de 3'), findsWidgets);
      await cerrarHoja();
      await presumir('CONSTANCIA');
      await cerrarHoja();
      await presumir('RACHA_SEMANAL');
      expect(puts, ['PRIMER_PASO', 'PRIMER_PASO,CONSTANCIA', 'PRIMER_PASO,CONSTANCIA,RACHA_SEMANAL']);
      await cerrarHoja();
      expect(s.auth.usuario.value!.showcase.length, 3);

      // Con 3 llenas pregunta cuál reemplazar; cancelar no cambia nada.
      await presumir('EXPLORADOR');
      expect(find.textContaining('Tu vitrina está llena'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('reemplazar_cancelar')));
      await tester.pumpAndSettle();
      expect(puts.length, 3); // no hubo un cuarto PUT
      await cerrarHoja();

      // Quitar una libera espacio.
      await presumir('CONSTANCIA');
      expect(puts.last, 'PRIMER_PASO,RACHA_SEMANAL');
    });

    testWidgets('si falla guardar la vitrina se revierte', (tester) async {
      _pantallaGrande(tester);
      final s = montarServicios(apiLogros([], falla: true), usuario: _ana);
      await tester.pumpWidget(MaterialApp(theme: AppTheme.claro(), home: const MisBadgesScreen()));
      await tester.pumpAndSettle();
      await expandir(tester);
      await tester.tap(find.byKey(const ValueKey('logro_PRIMER_PASO')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('btn_presumir')));
      await tester.pumpAndSettle();
      expect(find.textContaining('No pudimos guardar tu vitrina'), findsOneWidget);
      expect(find.text('Tu vitrina: 0 de 3'), findsWidgets);
      expect(s.auth.usuario.value!.showcase, isEmpty);
    });

    testWidgets('compartir genera la imagen y llama al compartidor inyectado', (tester) async {
      _pantallaGrande(tester);
      montarServicios(apiLogros([]), usuario: _ana);
      Uint8List? png;
      String? texto;
      await tester.pumpWidget(MaterialApp(
          theme: AppTheme.claro(),
          home: MisBadgesScreen(compartir: (b, t) async {
            png = b;
            texto = t;
          })));
      await tester.pumpAndSettle();
      await expandir(tester);
      await tester.tap(find.byKey(const ValueKey('logro_PRIMER_PASO')));
      await tester.pumpAndSettle();
      await tester.runAsync(() async {
        await tester.tap(find.byKey(const ValueKey('btn_compartir')));
        await Future<void>.delayed(const Duration(milliseconds: 500));
      });
      await tester.pumpAndSettle();
      expect(png, isNotNull);
      expect(png!.length, greaterThan(100));
      expect(texto, contains('Primer paso'));
      expect(find.textContaining('No pudimos preparar la tarjeta'), findsNothing);
    });
  });
}
