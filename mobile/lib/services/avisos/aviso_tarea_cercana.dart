import '../../models/asignacion.dart';
import 'controlador_avisos.dart';

/// Hasta cuántas horas faltan para considerar una actividad «cercana».
const umbralTareaCercana = Duration(hours: 48);

/// La actividad pendiente que vence antes, si vence en las próximas [umbral].
/// Código puro. Ignora entregadas, atrasadas, sin fecha y las ya respondidas en el teléfono.
AsignacionResumen? elegirTareaCercana(
  List<AsignacionResumen> asignaciones, {
  required DateTime ahora,
  Set<String> hechasLocal = const {},
  Duration umbral = umbralTareaCercana,
}) {
  AsignacionResumen? mejor;
  for (final a in asignaciones) {
    if (a.estado != EstadoAsignacion.pendiente) continue;
    if (hechasLocal.contains(a.id)) continue;
    final due = a.dueDate;
    if (due == null || !due.isAfter(ahora)) continue;
    if (due.difference(ahora) > umbral) continue;
    if (mejor == null || due.isBefore(mejor.dueDate!)) mejor = a;
  }
  return mejor;
}

/// Aviso suave: «tu actividad vence pronto». Con acción para ir a ella.
class AvisoTareaCercana extends AvisoApp {
  AvisoTareaCercana(this.asignacion, {this.abrir});
  final AsignacionResumen asignacion;
  final void Function(AsignacionResumen)? abrir;

  @override
  String get clave => 'tarea_cercana';

  @override
  String get titulo => 'Tu actividad te espera';

  @override
  String get mensaje => '«${asignacion.title}» vence pronto. ¡Tú puedes!';

  @override
  AvisoApp? combinar(AvisoApp nuevo) => nuevo is AvisoTareaCercana ? nuevo : null;
}

/// Decide si, al salir de Ajustes/Personalización/Vitrina, toca recordar la tarea cercana.
/// Una vez por sesión y no se repite mientras las actividades cercanas no cambien.
class SeguimientoTareaCercana {
  SeguimientoTareaCercana({
    required this.controlador,
    required this.activo,
    required this.huella,
    required this.cargar,
    required this.hechasLocal,
    DateTime Function()? ahora,
    this.abrir,
  }) : _ahora = ahora ?? DateTime.now;

  final ControladorAvisos controlador;

  /// Interruptor `avisoTareaCercana`.
  final bool Function() activo;

  /// Resumen de lo personalizable (ajustes + perfil): si cambia, hubo cambios.
  final String Function() huella;

  /// Asignaciones del alumno (de red o del último guardado). Puede lanzar.
  final Future<List<AsignacionResumen>> Function() cargar;
  final Set<String> Function() hechasLocal;
  final DateTime Function() _ahora;
  final void Function(AsignacionResumen)? abrir;

  String? _ultimaFirma;

  /// Nueva sesión (otro usuario o cierre de sesión): se vuelve a poder avisar.
  void reiniciar() => _ultimaFirma = null;

  /// Ejecuta [ir] (abrir la pantalla) y, al volver, avisa si hubo cambios.
  Future<T> alrededor<T>(Future<T> Function() ir) async {
    final antes = huella();
    final r = await ir();
    if (huella() != antes) await evaluar();
    return r;
  }

  /// Revisa y, si procede, encola el aviso. No lanza.
  Future<bool> evaluar() async {
    if (!activo()) return false;
    try {
      final lista = await cargar();
      final a = elegirTareaCercana(
        lista,
        ahora: _ahora(),
        hechasLocal: hechasLocal(),
      );
      if (a == null) return false;
      final firma = '${a.id}|${a.dueDate!.toUtc().toIso8601String()}';
      if (firma == _ultimaFirma) return false;
      _ultimaFirma = firma;
      controlador.encolar(AvisoTareaCercana(a, abrir: abrir));
      return true;
    } catch (_) {
      return false;
    }
  }
}
