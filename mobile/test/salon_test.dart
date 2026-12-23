import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/models/asignacion.dart';
import 'package:inkluedu_mobile/models/usuario.dart';
import 'package:inkluedu_mobile/screens/asignacion_screen.dart';
import 'package:inkluedu_mobile/screens/mis_salones_screen.dart';
import 'package:inkluedu_mobile/screens/salon_screen.dart';
import 'package:inkluedu_mobile/theme/app_theme.dart';

import 'helpers.dart';

const _ana = Usuario(id: 'u1', email: 'a@a.mx', name: 'Ana', role: 'ESTUDIANTE');
const _salon = Salon(id: 'c1', name: 'Lectura 3A', type: 'GRUPO');

/// Abre el salón desde un botón para poder leer el valor con que se cierra.
Widget _app({required ValueSetter<bool?> alCerrar}) => MaterialApp(
      theme: AppTheme.claro(),
      home: Builder(
        builder: (context) => Scaffold(
          body: Center(
            child: FilledButton(
              onPressed: () async => alCerrar(await Navigator.push<bool>(
                  context,
                  MaterialPageRoute(
                      builder: (_) => const SalonScreen(salon: _salon, usuario: _ana)))),
              child: const Text('abrir'),
            ),
          ),
        ),
      ),
    );

Future<void> _abrir(WidgetTester t) async {
  await t.tap(find.text('abrir'));
  await t.pumpAndSettle();
}

void main() {
  testWidgets('correo del profe: aparece solo si llega y se copia con confirmación', (t) async {
    String? copiado;
    t.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
      if (call.method == 'Clipboard.setData') copiado = (call.arguments as Map)['text'] as String?;
      return null;
    });
    addTearDown(() => t.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, null));
    montarServicios(AdaptadorFalso((o) async => json(200, overviewSalonJson(correoProfe: 'marta@escuela.mx'))), usuario: _ana);
    await t.pumpWidget(_app(alCerrar: (_) {}));
    await _abrir(t);

    expect(find.byKey(const ValueKey('correo_profe')), findsOneWidget);
    expect(find.text('marta@escuela.mx'), findsOneWidget);
    await t.tap(find.byKey(const ValueKey('copiar_correo_profe')));
    await t.pump();
    expect(copiado, 'marta@escuela.mx');
    expect(find.text('Correo copiado'), findsOneWidget);
  });

  testWidgets('muestra profe (nombre completo, sin correo), actividades y compañeros', (t) async {
    montarServicios(AdaptadorFalso((o) async => json(200, overviewSalonJson())), usuario: _ana);
    await t.pumpWidget(_app(alCerrar: (_) {}));
    await _abrir(t);

    expect(find.text('Lectura 3A'), findsWidgets);
    expect(find.text('Grupo'), findsOneWidget);
    expect(find.byKey(const ValueKey('nombre_profe')), findsOneWidget);
    expect(find.text('Marta Rivas Soto'), findsOneWidget);
    expect(find.textContaining('@'), findsNothing);
    expect(find.text('Actividades de este salón'), findsOneWidget);
    expect(find.byKey(const ValueKey('asignacion_a1')), findsOneWidget);
    expect(find.text('Pendiente'), findsOneWidget);
    expect(find.text('Completada'), findsOneWidget);

    await t.scrollUntilVisible(find.text('Compañeros'), 300);
    expect(find.text('Ana P. (tú)'), findsOneWidget);
    expect(find.text('Beto G.'), findsOneWidget);
    expect(find.byKey(const ValueKey('medalla_u2_EXPLORADOR')), findsOneWidget);
    expect(find.byTooltip('Explorador'), findsOneWidget);
  });

  testWidgets('tutoría individual: no aparece la sección de compañeros', (t) async {
    montarServicios(
        AdaptadorFalso((o) async => json(200, overviewSalonJson(type: 'INDIVIDUAL'))),
        usuario: _ana);
    await t.pumpWidget(_app(alCerrar: (_) {}));
    await _abrir(t);
    expect(find.text('Tutoría individual'), findsOneWidget);
    expect(find.text('Compañeros'), findsNothing);
    await t.scrollUntilVisible(find.byKey(const ValueKey('salir_salon')), 300);
    expect(find.byKey(const ValueKey('salir_salon')), findsOneWidget);
  });

  testWidgets('tocar una actividad abre AsignacionScreen', (t) async {
    montarServicios(AdaptadorFalso((o) async {
      if (o.path.endsWith('/play')) return json(200, playJson());
      return json(200, overviewSalonJson());
    }), usuario: _ana);
    await t.pumpWidget(_app(alCerrar: (_) {}));
    await _abrir(t);
    await t.tap(find.byKey(const ValueKey('asignacion_a1')));
    await t.pumpAndSettle();
    expect(find.byType(AsignacionScreen), findsOneWidget);
  });

  testWidgets('salir pide confirmación, hace DELETE y regresa con true', (t) async {
    final api = AdaptadorFalso((o) async {
      if (o.method == 'DELETE') return json(204, '');
      return json(200, overviewSalonJson());
    });
    montarServicios(api, usuario: _ana);
    bool? cerro;
    await t.pumpWidget(_app(alCerrar: (v) => cerro = v));
    await _abrir(t);

    final boton = find.byKey(const ValueKey('salir_salon'));
    await t.scrollUntilVisible(boton, 300);
    await t.tap(boton);
    await t.pumpAndSettle();
    expect(find.text('¿Salir de este salón?'), findsOneWidget);
    expect(find.textContaining('Tus entregas se conservan para tu profe'), findsOneWidget);
    expect(find.textContaining('Podrás volver a unirte con el código'), findsOneWidget);
    expect(api.peticiones.where((r) => r.method == 'DELETE'), isEmpty);

    await t.tap(find.byKey(const ValueKey('confirmar_salir')));
    await t.pumpAndSettle();
    final del = api.peticiones.singleWhere((r) => r.method == 'DELETE');
    expect(del.path, endsWith('/classrooms/c1/membership'));
    expect(cerro, isTrue);
    expect(find.byType(SalonScreen), findsNothing);
  });

  testWidgets('cancelar el diálogo no sale del salón', (t) async {
    final api = AdaptadorFalso((o) async => json(200, overviewSalonJson()));
    montarServicios(api, usuario: _ana);
    await t.pumpWidget(_app(alCerrar: (_) {}));
    await _abrir(t);
    final boton = find.byKey(const ValueKey('salir_salon'));
    await t.scrollUntilVisible(boton, 300);
    await t.tap(boton);
    await t.pumpAndSettle();
    await t.tap(find.byKey(const ValueKey('cancelar_salir')));
    await t.pumpAndSettle();
    expect(api.peticiones.where((r) => r.method == 'DELETE'), isEmpty);
    expect(find.byType(SalonScreen), findsOneWidget);
  });

  testWidgets('salir sin conexión avisa con amabilidad y se queda', (t) async {
    montarServicios(AdaptadorFalso((o) async {
      if (o.method == 'DELETE') return errorRed();
      return json(200, overviewSalonJson());
    }), usuario: _ana);
    await t.pumpWidget(_app(alCerrar: (_) {}));
    await _abrir(t);
    final boton = find.byKey(const ValueKey('salir_salon'));
    await t.scrollUntilVisible(boton, 300);
    await t.tap(boton);
    await t.pumpAndSettle();
    await t.tap(find.byKey(const ValueKey('confirmar_salir')));
    await t.pumpAndSettle();
    expect(find.textContaining('Necesitas conexión para salir'), findsOneWidget);
    expect(find.byType(SalonScreen), findsOneWidget);
  });

  testWidgets('error de red sin caché: mensaje y Reintentar', (t) async {
    var falla = true;
    montarServicios(AdaptadorFalso((o) async {
      if (falla) return errorRed();
      return json(200, overviewSalonJson());
    }), usuario: _ana);
    await t.pumpWidget(_app(alCerrar: (_) {}));
    await _abrir(t);
    expect(find.text('No pudimos cargar esto'), findsOneWidget);
    falla = false;
    await t.tap(find.text('Reintentar'));
    await t.pumpAndSettle();
    expect(find.text('Marta Rivas Soto'), findsOneWidget);
  });

  testWidgets('sin red usa el último detalle guardado', (t) async {
    var hayRed = true;
    montarServicios(AdaptadorFalso((o) async {
      if (!hayRed) return errorRed();
      return json(200, overviewSalonJson());
    }), usuario: _ana);
    await t.pumpWidget(_app(alCerrar: (_) {}));
    await _abrir(t);
    await t.pageBack();
    await t.pumpAndSettle();
    hayRed = false;
    await _abrir(t);
    expect(find.text('Sin conexión: mostrando lo último guardado'), findsOneWidget);
    expect(find.text('Marta Rivas Soto'), findsOneWidget);
  });

  testWidgets('la lista de salones abre el detalle al tocar una tarjeta', (t) async {
    montarServicios(AdaptadorFalso((o) async {
      if (o.path.endsWith('/classrooms/mine')) {
        return json(200, '[{"id":"c1","name":"Lectura 3A","type":"GRUPO"}]');
      }
      return json(200, overviewSalonJson());
    }), usuario: _ana);
    await t.pumpWidget(MaterialApp(
        theme: AppTheme.claro(), home: const MisSalonesScreen(usuario: _ana)));
    await t.pumpAndSettle();
    await t.tap(find.byKey(const ValueKey('salon_c1')));
    await t.pumpAndSettle();
    expect(find.byType(SalonScreen), findsOneWidget);
    expect(find.text('Marta Rivas Soto'), findsOneWidget);
  });

  test('SalonOverview: nombre del profe sin apellido y compañero sin inicial', () {
    final o = SalonOverview.fromJson({
      'id': 'c1', 'name': 'X', 'type': 'GRUPO',
      'teacher': {'name': 'Marta', 'lastName': null},
      'assignments': [], 'classmates': [
        {'studentId': 'u9', 'name': 'Lu', 'lastInitial': null, 'isMe': false, 'showcase': []}],
    });
    expect(o.profeNombreCompleto, 'Marta');
    expect(o.classmates.single.nombreCorto, 'Lu');
  });
}
