import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/models/asignacion.dart';
import 'package:inkluedu_mobile/models/usuario.dart';
import 'package:inkluedu_mobile/screens/asignacion_screen.dart';
import 'package:inkluedu_mobile/theme/app_theme.dart';

import 'helpers.dart';

const _ana = Usuario(id: 'u1', email: 'a@a.mx', name: 'Ana', role: 'ESTUDIANTE');
const _resumen = AsignacionResumen(
    id: 'a1',
    title: 'Cuento del bosque',
    classroomId: 'c1',
    classroomName: 'Lectura 3A',
    dueDate: null,
    estado: EstadoAsignacion.pendiente);

/// El play trae la fecha límite como la manda el backend (ISO en UTC con «Z»).
String _playCon(DateTime utc) => playJson().replaceFirst(
    '"dueDate":null', '"dueDate":"${utc.toUtc().toIso8601String()}"');

void main() {
  testWidgets('la actividad muestra fecha y hora de entrega y se actualiza si el profe la cambia',
      (t) async {
    var fecha = DateTime(2026, 12, 20, 15, 30);
    montarServicios(AdaptadorFalso((o) async {
      if (o.path.endsWith('/play')) return json(200, _playCon(fecha));
      return json(200, '[]');
    }), usuario: _ana);
    await t.pumpWidget(MaterialApp(
        theme: AppTheme.claro(),
        home: const AsignacionScreen(resumen: _resumen, usuario: _ana)));
    await t.pumpAndSettle();
    expect(find.text('Entrega: 20 de diciembre, 3:30 p. m.'), findsOneWidget);

    // El profe cambia la hora: al volver a abrir la actividad se pide de nuevo.
    fecha = DateTime(2026, 12, 22, 9, 15);
    await t.pumpWidget(const SizedBox());
    await t.pumpWidget(MaterialApp(
        theme: AppTheme.claro(),
        home: const AsignacionScreen(resumen: _resumen, usuario: _ana)));
    await t.pumpAndSettle();
    expect(find.text('Entrega: 22 de diciembre, 9:15 a. m.'), findsOneWidget);
  });
}
