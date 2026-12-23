import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/models/asignacion.dart';
import 'package:inkluedu_mobile/models/usuario.dart';
import 'package:inkluedu_mobile/screens/salon_screen.dart';
import 'package:inkluedu_mobile/theme/app_theme.dart';
import 'package:inkluedu_mobile/widgets/avatar_perfil.dart';
import 'package:inkluedu_mobile/widgets/banner_perfil.dart';
import 'package:inkluedu_mobile/widgets/hoja_companero.dart';

import 'helpers.dart';

const _ana = Usuario(
  id: 'u1',
  email: 'a@a.mx',
  name: 'Ana',
  role: 'ESTUDIANTE',
);
const _salon = Salon(id: 'c1', name: 'Lectura 3A', type: 'GRUPO');

String _perfil({
  int comunes = 2,
  String insignias = '[{"code":"EXPLORADOR","name":"Explorador"}]',
  String nombre = 'Beto',
}) =>
    '{"studentId":"u2","name":"$nombre","lastInitial":"G.","avatarId":null,"bannerId":null,'
    '"showcase":$insignias,"sharedClassrooms":$comunes}';

Widget _app() => MaterialApp(
  theme: AppTheme.claro(),
  home: const SalonScreen(salon: _salon, usuario: _ana),
);

/// Servidor falso: el overview siempre responde; el perfil lo decide [perfil].
AdaptadorFalso _servidor(Future<ResponseBody> Function() perfil) =>
    AdaptadorFalso((o) async {
      if (o.path.contains('/classmates/')) return perfil();
      return json(200, overviewSalonJson());
    });

Future<void> _tocarBeto(WidgetTester t) async {
  final fila = find.byKey(const ValueKey('companero_u2'));
  await t.scrollUntilVisible(fila, 300);
  await t.tap(fila);
  await t.pumpAndSettle();
}

void main() {
  testWidgets(
    'tocar un compañero abre su perfil con nombre, insignias y salones en común',
    (t) async {
      final api = _servidor(() async => json(200, _perfil()));
      montarServicios(api, usuario: _ana);
      await t.pumpWidget(_app());
      await t.pumpAndSettle();
      await _tocarBeto(t);

      expect(find.byType(HojaCompanero), findsOneWidget);
      expect(find.byKey(const ValueKey('perfil_nombre')), findsOneWidget);
      expect(find.text('Beto G.'), findsWidgets);
      expect(find.text('Coinciden en 2 salones'), findsOneWidget);
      expect(
        find.byKey(const ValueKey('perfil_insignia_EXPLORADOR')),
        findsOneWidget,
      );
      expect(find.textContaining('@'), findsNothing);
      expect(
        api.peticiones.any(
          (o) => o.path.endsWith('/classrooms/c1/classmates/u2'),
        ),
        isTrue,
      );
    },
  );

  testWidgets('un solo salón en común usa el singular', (t) async {
    montarServicios(
      _servidor(() async => json(200, _perfil(comunes: 1))),
      usuario: _ana,
    );
    await t.pumpWidget(_app());
    await t.pumpAndSettle();
    await _tocarBeto(t);
    expect(find.text('Coinciden en 1 salón'), findsOneWidget);
  });

  test('textoSalonesEnComun: singular y plural', () {
    expect(textoSalonesEnComun(1), 'Coinciden en 1 salón');
    expect(textoSalonesEnComun(3), 'Coinciden en 3 salones');
  });

  testWidgets('la medalla del compañero muestra su nivel y lo lee el lector de pantalla', (t) async {
    final api = _servidor(
      () async => json(
        200,
        _perfil(
          insignias:
              '[{"code":"CONSTANCIA","name":"Constancia","level":3,"maxLevel":5},'
              '{"code":"PRIMER_PASO","name":"Primer paso"}]',
        ),
      ),
    );
    montarServicios(api, usuario: _ana);
    await t.pumpWidget(_app());
    await t.pumpAndSettle();
    await _tocarBeto(t);

    expect(find.byKey(const ValueKey('perfil_insignia_CONSTANCIA')), findsOneWidget);
    expect(find.bySemanticsLabel('Insignia Constancia, nivel 3 de 5'), findsOneWidget);
    // Sin datos de nivel (backend viejo) o no mejorable: se lee solo el nombre.
    expect(find.bySemanticsLabel('Insignia Primer paso'), findsOneWidget);
  });

  testWidgets('sin insignias elegidas muestra un texto amable', (t) async {
    montarServicios(
      _servidor(() async => json(200, _perfil(insignias: '[]'))),
      usuario: _ana,
    );
    await t.pumpWidget(_app());
    await t.pumpAndSettle();
    await _tocarBeto(t);
    expect(find.byKey(const ValueKey('perfil_sin_insignias')), findsOneWidget);
  });

  testWidgets(
    'con la red caída muestra el error y Reintentar vuelve a pedirlo',
    (t) async {
      var fallar = true;
      final api = _servidor(
        () async => fallar ? errorRed() : json(200, _perfil()),
      );
      montarServicios(api, usuario: _ana);
      await t.pumpWidget(_app());
      await t.pumpAndSettle();
      await _tocarBeto(t);

      expect(find.text('No pudimos cargar el perfil'), findsOneWidget);
      fallar = false;
      await t.tap(find.byKey(const ValueKey('reintentar_perfil')));
      await t.pumpAndSettle();
      expect(find.byKey(const ValueKey('perfil_nombre')), findsOneWidget);
    },
  );

  testWidgets('404: "Ya no está en este salón" y solo se puede cerrar', (
    t,
  ) async {
    montarServicios(
      _servidor(() async => json(404, '{"code":"NOT_FOUND","message":"x"}')),
      usuario: _ana,
    );
    await t.pumpWidget(_app());
    await t.pumpAndSettle();
    await _tocarBeto(t);

    expect(find.text('Ya no está en este salón'), findsOneWidget);
    expect(find.byKey(const ValueKey('reintentar_perfil')), findsNothing);
    await t.tap(find.byKey(const ValueKey('cerrar_perfil')));
    await t.pumpAndSettle();
    expect(find.byType(HojaCompanero), findsNothing);
  });

  testWidgets('doble toque rápido no abre dos hojas', (t) async {
    montarServicios(_servidor(() async => json(200, _perfil())), usuario: _ana);
    await t.pumpWidget(_app());
    await t.pumpAndSettle();
    final fila = find.byKey(const ValueKey('companero_u2'));
    await t.scrollUntilVisible(fila, 300);
    await t.tap(fila);
    await t.tap(fila, warnIfMissed: false);
    await t.pumpAndSettle();
    expect(find.byType(HojaCompanero), findsOneWidget);
  });

  testWidgets('mi propio perfil lleva "(tú)"', (t) async {
    montarServicios(
      _servidor(() async => json(200, _perfil(nombre: 'Ana'))),
      usuario: _ana,
    );
    await t.pumpWidget(_app());
    await t.pumpAndSettle();
    final fila = find.byKey(const ValueKey('companero_u1'));
    await t.scrollUntilVisible(fila, 300);
    await t.tap(fila);
    await t.pumpAndSettle();
    expect(find.textContaining('(tú)'), findsWidgets);
  });

  testWidgets('nombre muy largo y letra al doble no desbordan', (t) async {
    montarServicios(
      _servidor(
        () async => json(
          200,
          _perfil(nombre: 'Maximiliano Alessandro de la Concepción'),
        ),
      ),
      usuario: _ana,
    );
    await t.pumpWidget(
      MaterialApp(
        theme: AppTheme.claro(),
        builder: (c, child) => MediaQuery(
          data: MediaQuery.of(c)
              .copyWith(textScaler: const TextScaler.linear(2.0)),
          child: child!,
        ),
        home: const SalonScreen(salon: _salon, usuario: _ana),
      ),
    );
    await t.pumpAndSettle();
    await _tocarBeto(t);
    expect(find.byType(HojaCompanero), findsOneWidget);
    expect(t.takeException(), isNull);
  });

  testWidgets('la fila es un boton accesible con accion de toque y objetivo >= 48 dp',
      (t) async {
    final h = t.ensureSemantics();
    montarServicios(_servidor(() async => json(200, _perfil())), usuario: _ana);
    await t.pumpWidget(_app());
    await t.pumpAndSettle();
    final fila = find.byKey(const ValueKey('companero_u2'));
    await t.scrollUntilVisible(fila, 300);
    expect(t.getSize(fila).height, greaterThanOrEqualTo(48));
    final nodo = t.getSemantics(find.bySemanticsLabel(RegExp('Beto')).first);
    expect(nodo, isSemantics(isButton: true, hasTapAction: true));
    h.dispose();
  });

  testWidgets('la hoja muestra banner y avatar, y se puede reabrir tras cerrar', (t) async {
    montarServicios(_servidor(() async => json(200, _perfil())), usuario: _ana);
    await t.pumpWidget(_app());
    await t.pumpAndSettle();
    await _tocarBeto(t);
    expect(find.byType(BannerPerfil), findsOneWidget);
    expect(
      find.descendant(of: find.byType(HojaCompanero), matching: find.byType(AvatarPerfil)),
      findsOneWidget,
    );
    await t.tapAt(const Offset(10, 10)); // cierra tocando la cortina
    await t.pumpAndSettle();
    expect(find.byType(HojaCompanero), findsNothing);
    await _tocarBeto(t);
    expect(find.byType(HojaCompanero), findsOneWidget);
  });
}
