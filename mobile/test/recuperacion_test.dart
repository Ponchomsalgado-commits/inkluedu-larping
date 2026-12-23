import 'dart:convert';

import 'package:dio/dio.dart' show RequestOptions;
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/models/usuario.dart';
import 'package:inkluedu_mobile/screens/login_screen.dart';
import 'package:inkluedu_mobile/screens/olvido_password_screen.dart';
import 'package:inkluedu_mobile/screens/yo/correo_recuperacion_screen.dart';
import 'package:inkluedu_mobile/screens/yo/cuenta_screen.dart';
import 'package:inkluedu_mobile/services/servicios.dart';
import 'package:inkluedu_mobile/theme/app_theme.dart';

import 'helpers.dart';

const _ana = Usuario(id: 'u1', email: 'ana@a.mx', name: 'Ana', lastName: 'Pérez', role: 'ESTUDIANTE');
const _anaVerificada = Usuario(
  id: 'u1', email: 'ana@a.mx', name: 'Ana', role: 'ESTUDIANTE',
  recoveryEmail: 'ma***@correo.mx', recoveryEmailVerified: true,
);
const _anaPendiente = Usuario(
  id: 'u1', email: 'ana@a.mx', name: 'Ana', role: 'ESTUDIANTE',
  recoveryEmail: 'ma***@correo.mx', recoveryEmailVerified: false,
);

void _grande(WidgetTester t) {
  t.view.physicalSize = const Size(800, 1800);
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
}

Widget _app(Widget home) => MaterialApp(theme: AppTheme.claro(), home: home);

/// Adaptador que registra las peticiones y responde según ruta.
AdaptadorFalso _api({
  int putStatus = 200,
  String putBody = '{"recoveryEmail":"ma***@correo.mx","recoveryEmailVerified":false}',
  int verifyStatus = 200,
  String verifyBody = '{"recoveryEmail":"ma***@correo.mx","recoveryEmailVerified":true}',
  int forgotStatus = 204,
  int resetStatus = 204,
  String resetBody = '',
  bool sinRed = false,
}) =>
    AdaptadorFalso((o) async {
      if (sinRed) return errorRed();
      if (o.path.endsWith('/auth/recovery-email')) return json(putStatus, putBody);
      if (o.path.endsWith('/auth/recovery-email/verify')) return json(verifyStatus, verifyBody);
      if (o.path.endsWith('/auth/forgot')) return json(forgotStatus, '');
      if (o.path.endsWith('/auth/reset')) return json(resetStatus, resetBody);
      return json(404, '{}');
    });

Map<String, dynamic> _cuerpo(RequestOptions o) => o.data is Map ? Map<String, dynamic>.from(o.data as Map) : jsonDecode(o.data as String);

void main() {
  group('Usuario', () {
    test('lee el correo de recuperación enmascarado y lo conserva al copiar/serializar', () {
      final u = Usuario.fromJson({
        'id': 'u1', 'email': 'a@a.mx', 'name': 'Ana', 'role': 'ESTUDIANTE', 'showcase': [],
        'recoveryEmail': 'ma***@correo.mx', 'recoveryEmailVerified': true,
      });
      expect(u.recoveryEmail, 'ma***@correo.mx');
      expect(u.recoveryEmailVerified, isTrue);
      expect(u.copyWith(showcase: ['X']).recoveryEmail, 'ma***@correo.mx');
      expect(u.copyWith(recoveryEmail: null).recoveryEmail, isNull);
      expect(Usuario.fromJson(u.toJson()).recoveryEmailVerified, isTrue);
    });
    test('un backend viejo sin los campos no rompe (sin enlazar)', () {
      final u = Usuario.fromJson({'id': 'u1', 'email': 'a@a.mx', 'name': 'Ana', 'role': 'ESTUDIANTE'});
      expect(u.recoveryEmail, isNull);
      expect(u.recoveryEmailVerified, isFalse);
    });
  });

  testWidgets('Cuenta: fila «Correo de recuperación» con Sin enlazar / correo / falta confirmar', (tester) async {
    _grande(tester);
    for (final (u, texto) in [
      (_ana, 'Sin enlazar'),
      (_anaVerificada, 'ma***@correo.mx'),
      (_anaPendiente, 'ma***@correo.mx · falta confirmar'),
    ]) {
      montarServicios(_api(), usuario: u);
      await tester.pumpWidget(_app(CuentaScreen(usuario: u)));
      await tester.pumpAndSettle();
      expect(find.text('Correo de recuperación'), findsOneWidget);
      expect(find.text(texto), findsOneWidget);
    }
  });

  testWidgets('añadir correo: valida local, envía, pide el código (pegado con espacios) y confirma', (tester) async {
    _grande(tester);
    final api = _api();
    montarServicios(api, usuario: _ana);
    await tester.pumpWidget(_app(CuentaScreen(usuario: _ana)));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('menu_recuperacion')));
    await tester.pumpAndSettle();

    // Validaciones locales: vacío, formato, igual al de acceso. No se manda nada.
    await tester.tap(find.byKey(const ValueKey('rec_enviar')));
    await tester.pump();
    expect(find.text('Escribe un correo.'), findsOneWidget);
    await tester.enterText(find.byKey(const ValueKey('rec_correo')), 'no-es-correo');
    await tester.tap(find.byKey(const ValueKey('rec_enviar')));
    await tester.pump();
    expect(find.text('Ese correo no parece correcto.'), findsOneWidget);
    await tester.enterText(find.byKey(const ValueKey('rec_correo')), 'ANA@a.mx');
    await tester.tap(find.byKey(const ValueKey('rec_enviar')));
    await tester.pump();
    expect(find.text('Usa uno distinto al que usas para entrar.'), findsOneWidget);
    expect(api.peticiones, isEmpty);

    await tester.enterText(find.byKey(const ValueKey('rec_correo')), 'maria@correo.mx');

    await tester.enterText(find.byKey(const ValueKey('rec_clave')), 'Password123');
    await tester.tap(find.byKey(const ValueKey('rec_enviar')));
    await tester.pumpAndSettle();
    expect(api.peticiones.single.method, 'PUT');
    expect(_cuerpo(api.peticiones.single), {'email': 'maria@correo.mx', 'currentPassword': 'Password123'});
    expect(find.text('Confirma tu correo'), findsOneWidget);
    expect(Servicios.I.auth.usuario.value!.recoveryEmail, 'ma***@correo.mx');
    expect(Servicios.I.auth.usuario.value!.recoveryEmailVerified, isFalse);

    // Pegado con espacios y letras: solo quedan los dígitos, máximo 6.
    await tester.enterText(find.byKey(const ValueKey('rec_codigo')), '12 3a456 789');
    await tester.pump();
    expect(tester.widget<TextFormField>(find.descendant(of: find.byKey(const ValueKey('rec_codigo')), matching: find.byType(TextFormField))).controller!.text, '123456');
    await tester.tap(find.byKey(const ValueKey('rec_confirmar')));
    await tester.pumpAndSettle();
    expect(api.peticiones.last.path, endsWith('/auth/recovery-email/verify'));
    expect(_cuerpo(api.peticiones.last), {'code': '123456'});
    expect(Servicios.I.auth.usuario.value!.recoveryEmailVerified, isTrue);
    expect(find.text('Confirma tu correo'), findsNothing); // volvió a Cuenta
    expect(find.text('Correo de recuperación'), findsOneWidget);
  });

  testWidgets('código incorrecto: mensaje amable, no confirma y se puede reintentar', (tester) async {
    _grande(tester);
    montarServicios(_api(verifyStatus: 400, verifyBody: '{"code":"INVALID_CODE","detail":"x"}'), usuario: _anaPendiente);
    await tester.pumpWidget(_app(CorreoRecuperacionScreen(usuario: _anaPendiente)));
    await tester.pumpAndSettle();
    expect(find.text('Confirma tu correo'), findsOneWidget); // correo pendiente: arranca en el código
    await tester.enterText(find.byKey(const ValueKey('rec_codigo')), '000000');
    await tester.tap(find.byKey(const ValueKey('rec_confirmar')));
    await tester.pumpAndSettle();
    expect(find.textContaining('no es correcto o ya venció'), findsWidgets);
    expect(Servicios.I.auth.usuario.value!.recoveryEmailVerified, isFalse);
    // Código incompleto: no se manda nada.
    await tester.enterText(find.byKey(const ValueKey('rec_codigo')), '12');
    await tester.tap(find.byKey(const ValueKey('rec_confirmar')));
    await tester.pump();
    expect(find.text('Escribe los 6 dígitos del código.'), findsOneWidget);
  });

  testWidgets('tras un código incorrecto, el código bueno SÍ se envía (el error viejo no bloquea el reintento)', (tester) async {
    _grande(tester);
    var intentos = 0;
    final api = AdaptadorFalso((o) async {
      if (o.path.endsWith('/auth/recovery-email/verify')) {
        intentos++;
        return intentos == 1
            ? json(400, '{"code":"INVALID_CODE"}')
            : json(200, '{"recoveryEmail":"ma***@correo.mx","recoveryEmailVerified":true}');
      }
      return json(404, '{}');
    });
    montarServicios(api, usuario: _anaPendiente);
    await tester.pumpWidget(_app(CorreoRecuperacionScreen(usuario: _anaPendiente)));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const ValueKey('rec_codigo')), '111111');
    await tester.tap(find.byKey(const ValueKey('rec_confirmar')));
    await tester.pumpAndSettle();
    expect(find.textContaining('no es correcto o ya venció'), findsWidgets);

    await tester.enterText(find.byKey(const ValueKey('rec_codigo')), '222222');
    await tester.tap(find.byKey(const ValueKey('rec_confirmar')));
    await tester.pumpAndSettle();
    expect(intentos, 2, reason: 'el segundo código no llegó al servidor');
    expect(Servicios.I.auth.usuario.value!.recoveryEmailVerified, isTrue);
  });

  testWidgets('sin conexión al pedir el código: mensaje amable y se queda en el paso del correo', (tester) async {
    _grande(tester);
    montarServicios(_api(sinRed: true), usuario: _ana);
    await tester.pumpWidget(_app(CorreoRecuperacionScreen(usuario: _ana)));
    await tester.enterText(find.byKey(const ValueKey('rec_correo')), 'maria@correo.mx');
    await tester.enterText(find.byKey(const ValueKey('rec_clave')), 'Password123');
    await tester.tap(find.byKey(const ValueKey('rec_enviar')));
    await tester.pumpAndSettle();
    expect(find.textContaining('No hay conexión'), findsOneWidget);
    expect(find.text('Confirma tu correo'), findsNothing);
  });

  testWidgets('contraseña actual: es obligatoria y, si el servidor la rechaza, se explica sin cambiar de paso', (tester) async {
    _grande(tester);
    final api = _api(putStatus: 400, putBody: '{"code":"WRONG_PASSWORD"}');
    montarServicios(api, usuario: _ana);
    await tester.pumpWidget(_app(CorreoRecuperacionScreen(usuario: _ana)));
    await tester.enterText(find.byKey(const ValueKey('rec_correo')), 'maria@correo.mx');
    await tester.tap(find.byKey(const ValueKey('rec_enviar')));
    await tester.pump();
    expect(find.text('Escribe tu contraseña actual.'), findsOneWidget);
    expect(api.peticiones, isEmpty);
    await tester.enterText(find.byKey(const ValueKey('rec_clave')), 'mala');
    await tester.tap(find.byKey(const ValueKey('rec_enviar')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Esa no es tu contraseña actual'), findsOneWidget);
    expect(find.text('Confirma tu correo'), findsNothing);
  });

  testWidgets('errores del servidor: 503 amable, 429 amable', (tester) async {
    _grande(tester);
    for (final (status, body, texto) in [
      (503, '{"code":"MAIL_UNAVAILABLE"}', 'No pudimos enviar el correo ahora'),
      (429, '{"code":"TOO_MANY_REQUESTS"}', 'Hiciste muchos intentos'),
    ]) {
      montarServicios(_api(putStatus: status, putBody: body), usuario: _ana);
      await tester.pumpWidget(_app(CorreoRecuperacionScreen(usuario: _ana)));
      await tester.enterText(find.byKey(const ValueKey('rec_correo')), 'maria@correo.mx');
      await tester.enterText(find.byKey(const ValueKey('rec_clave')), 'Password123');
      await tester.tap(find.byKey(const ValueKey('rec_enviar')));
      await tester.pumpAndSettle();
      expect(find.textContaining(texto), findsOneWidget);
    }
  });

  testWidgets('reenviar: cuenta regresiva, no se puede tocar antes y el doble toque no manda dos', (tester) async {
    _grande(tester);
    final api = _api();
    montarServicios(api, usuario: _ana);
    await tester.pumpWidget(_app(CorreoRecuperacionScreen(usuario: _ana)));
    await tester.enterText(find.byKey(const ValueKey('rec_correo')), 'maria@correo.mx');
    await tester.enterText(find.byKey(const ValueKey('rec_clave')), 'Password123');
    await tester.tap(find.byKey(const ValueKey('rec_enviar')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Reenviar código en'), findsOneWidget);
    final antes = api.peticiones.length;
    await tester.tap(find.byKey(const ValueKey('reenviar_codigo')), warnIfMissed: false);
    await tester.pump();
    expect(api.peticiones.length, antes); // aún en cuenta regresiva
    await tester.pump(const Duration(seconds: 31));
    expect(find.text('Reenviar código'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('reenviar_codigo')));
    await tester.tap(find.byKey(const ValueKey('reenviar_codigo')), warnIfMissed: false);
    await tester.pumpAndSettle();
    expect(api.peticiones.length, antes + 1);
    expect(find.textContaining('Reenviar código en'), findsOneWidget); // reinició la cuenta
  });

  testWidgets('rotar la pantalla conserva lo escrito', (tester) async {
    tester.view.physicalSize = const Size(800, 1800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    montarServicios(_api(), usuario: _ana);
    await tester.pumpWidget(_app(CorreoRecuperacionScreen(usuario: _ana)));
    await tester.enterText(find.byKey(const ValueKey('rec_correo')), 'maria@correo.mx');
    await tester.enterText(find.byKey(const ValueKey('rec_clave')), 'Password123');
    tester.view.physicalSize = const Size(1800, 800);
    await tester.pumpAndSettle();
    expect(find.text('maria@correo.mx'), findsOneWidget);
  });

  testWidgets('textScale 2.0 sin desbordes en el paso del código', (tester) async {
    _grande(tester);
    montarServicios(_api(), usuario: _anaPendiente);
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.claro(),
      builder: (c, child) => MediaQuery(
        data: MediaQuery.of(c).copyWith(textScaler: const TextScaler.linear(2.0)),
        child: child!,
      ),
      home: CorreoRecuperacionScreen(usuario: _anaPendiente),
    ));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });

  group('Olvidé mi contraseña (desde el login)', () {
    testWidgets('flujo completo: correo -> código + contraseña nueva -> vuelve al login', (tester) async {
      _grande(tester);
      final api = _api();
      montarServicios(api);
      await tester.pumpWidget(_app(const LoginScreen()));
      await tester.enterText(find.byType(TextFormField).first, 'ana@a.mx');
      await tester.tap(find.text('¿Olvidaste tu contraseña?'));
      await tester.pumpAndSettle();
      // el correo escrito en el login ya viene puesto
      expect(find.text('ana@a.mx'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('olvido_enviar')));
      await tester.pumpAndSettle();
      expect(api.peticiones.single.path, endsWith('/auth/forgot'));
      expect(_cuerpo(api.peticiones.single), {'email': 'ana@a.mx'});
      expect(find.text('Contraseña nueva'), findsWidgets);

      // validaciones: contraseña corta y confirmación distinta, sin mandar nada
      await tester.enterText(find.byKey(const ValueKey('olvido_codigo')), '654 321');
      await tester.enterText(find.byKey(const ValueKey('olvido_nueva')), 'corta');
      await tester.enterText(find.byKey(const ValueKey('olvido_confirmar')), 'otra');
      await tester.tap(find.byKey(const ValueKey('olvido_cambiar')));
      await tester.pump();
      expect(find.text('Usa al menos 8 caracteres.'), findsOneWidget);
      expect(find.text('Las dos contraseñas deben ser iguales.'), findsOneWidget);
      expect(api.peticiones.length, 1);

      await tester.enterText(find.byKey(const ValueKey('olvido_nueva')), 'NuevaClave456');
      await tester.enterText(find.byKey(const ValueKey('olvido_confirmar')), 'NuevaClave456');
      await tester.tap(find.byKey(const ValueKey('olvido_cambiar')));
      await tester.pumpAndSettle();
      expect(api.peticiones.last.path, endsWith('/auth/reset'));
      expect(_cuerpo(api.peticiones.last), {'email': 'ana@a.mx', 'code': '654321', 'newPassword': 'NuevaClave456'});
      expect(find.text('Inicia sesión para ver tus actividades'), findsOneWidget); // de vuelta en el login
      expect(find.textContaining('cambiaste tu contraseña'), findsOneWidget);
    });

    testWidgets('código inválido en el reset: mensaje amable y sigue en la pantalla', (tester) async {
      _grande(tester);
      montarServicios(_api(resetStatus: 400, resetBody: '{"code":"INVALID_CODE"}'));
      await tester.pumpWidget(_app(const OlvidoPasswordScreen()));
      await tester.enterText(find.byKey(const ValueKey('olvido_correo')), 'ana@a.mx');
      await tester.tap(find.byKey(const ValueKey('olvido_enviar')));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const ValueKey('olvido_codigo')), '111111');
      await tester.enterText(find.byKey(const ValueKey('olvido_nueva')), 'NuevaClave456');
      await tester.enterText(find.byKey(const ValueKey('olvido_confirmar')), 'NuevaClave456');
      await tester.tap(find.byKey(const ValueKey('olvido_cambiar')));
      await tester.pumpAndSettle();
      expect(find.textContaining('no es correcto o ya venció'), findsWidgets);
      expect(find.byKey(const ValueKey('olvido_cambiar')), findsOneWidget);
    });

    testWidgets('sin conexión al pedir el código: mensaje y no avanza', (tester) async {
      _grande(tester);
      montarServicios(_api(sinRed: true));
      await tester.pumpWidget(_app(const OlvidoPasswordScreen()));
      await tester.enterText(find.byKey(const ValueKey('olvido_correo')), 'ana@a.mx');
      await tester.tap(find.byKey(const ValueKey('olvido_enviar')));
      await tester.pumpAndSettle();
      expect(find.textContaining('No hay conexión'), findsOneWidget);
      expect(find.byKey(const ValueKey('olvido_codigo')), findsNothing);
    });
  });
}
