import 'dart:convert';

import 'package:hive_ce/hive.dart';

import '../../models/asignacion.dart';

/// Cuánto antes de la entrega se avisa.
const antelacionRecordatorio = Duration(hours: 24);

/// Un recordatorio que debería existir. Código puro, sin plugin.
class RecordatorioPlan {
  const RecordatorioPlan({
    required this.id,
    required this.cuando,
    required this.titulo,
    required this.cuerpo,
    required this.firma,
    required this.payload,
  });

  /// Id estable de la notificación (hash del id de la asignación).
  final int id;
  final DateTime cuando;
  final String titulo;
  final String cuerpo;

  /// Cambia si cambia algo que obliga a reprogramar (fecha, título, salón).
  final String firma;

  /// Lo que recibe la app al tocar la notificación.
  final String payload;
}

/// Hash estable de 31 bits (FNV-1a) para usarlo como id de notificación.
int idRecordatorio(String asignacionId) {
  var h = 0x811c9dc5;
  for (final c in asignacionId.codeUnits) {
    h ^= c;
    h = (h * 0x01000193) & 0xFFFFFFFF;
  }
  return h & 0x7FFFFFFF;
}

/// Qué recordatorios corresponden ahora. Solo actividades pendientes con fecha
/// futura; si faltan menos de 24 h ya se ven en la app y no se avisa.
List<RecordatorioPlan> planearRecordatorios({
  required String usuarioId,
  required List<AsignacionResumen> asignaciones,
  required DateTime ahora,
  Set<String> hechasLocal = const {},
  bool activo = true,
}) {
  if (!activo) return const [];
  final vistos = <String>{};
  final planes = <RecordatorioPlan>[];
  for (final a in asignaciones) {
    if (a.estado != EstadoAsignacion.pendiente) continue; // entregada o atrasada
    if (hechasLocal.contains(a.id)) continue; // respuesta ya en cola
    final due = a.dueDate;
    if (due == null) continue;
    final cuando = due.subtract(antelacionRecordatorio);
    if (!cuando.isAfter(ahora)) continue; // faltan menos de 24 h (o ya pasó)
    if (!vistos.add(a.id)) continue;
    final salon = a.classroomName.trim();
    planes.add(
      RecordatorioPlan(
        id: idRecordatorio(a.id),
        cuando: cuando,
        titulo: 'Una actividad te espera',
        cuerpo: salon.isEmpty
            ? 'Mañana vence «${a.title}». ¡Todavía hay tiempo!'
            : 'Mañana vence «${a.title}» en $salon. ¡Todavía hay tiempo!',
        firma:
            '${due.toUtc().toIso8601String()}|${a.title}|$salon|${a.classroomId}',
        payload: jsonEncode({
          'u': usuarioId,
          'a': {
            'id': a.id,
            'title': a.title,
            'classroomId': a.classroomId,
            'classroomName': a.classroomName,
            'dueDate': due.toUtc().toIso8601String(),
            'estado': 'pendiente',
            'templateType': a.templateType,
            'templateSkin': a.templateSkin,
            'hasMaterial': a.hasMaterial,
          },
        }),
      ),
    );
  }
  return planes;
}

/// Lee el payload de una notificación tocada. Devuelve la actividad solo si hay sesión
/// y es del MISMO usuario que la programó (tableta compartida: nunca abrir la de otro).
AsignacionResumen? resolverToque(String payload, String? usuarioActualId) {
  if (usuarioActualId == null) return null;
  try {
    final j = Map<String, dynamic>.from(jsonDecode(payload) as Map);
    if (j['u'] != usuarioActualId) return null;
    return AsignacionResumen.fromJson(Map<String, dynamic>.from(j['a'] as Map));
  } catch (_) {
    return null;
  }
}

/// Estado del permiso de notificaciones del sistema.
enum PermisoNotificaciones { concedido, denegado, noPedido }

/// Lo que necesitamos del plugin de notificaciones (se falsea en pruebas).
abstract class NotificadorLocal {
  Future<void> programar(RecordatorioPlan plan);
  Future<void> cancelar(int id);
  Future<void> cancelarTodo();
  Future<PermisoNotificaciones> permiso();

  /// Muestra el diálogo del sistema. Devuelve true si quedó concedido.
  Future<bool> pedirPermiso();
  Future<void> abrirAjustesDelSistema();
}

/// Notificador que no hace nada (pruebas de widgets y plataformas sin plugin).
class NotificadorNulo implements NotificadorLocal {
  @override
  Future<void> abrirAjustesDelSistema() async {}
  @override
  Future<void> cancelar(int id) async {}
  @override
  Future<void> cancelarTodo() async {}
  @override
  Future<bool> pedirPermiso() async => false;
  @override
  Future<PermisoNotificaciones> permiso() async =>
      PermisoNotificaciones.noPedido;
  @override
  Future<void> programar(RecordatorioPlan plan) async {}
}

/// Reconcilia lo programado con lo que corresponde, tras cada carga de asignaciones.
/// Lo programado se recuerda en Hive (id -> firma) por usuario.
class RecordatoriosService {
  RecordatoriosService({
    required this.notificador,
    required Box caja,
    DateTime Function()? ahora,
  }) : _caja = caja, // ignore: prefer_initializing_formals
       _ahora = ahora ?? DateTime.now;

  final NotificadorLocal notificador;
  final Box _caja;
  final DateTime Function() _ahora;

  /// Para abrir la actividad al tocar (la pone `main`). Recibe el payload.
  void Function(String payload)? alTocar;

  String _clave(String usuarioId) => 'recordatorios_$usuarioId';

  Map<String, String> _guardados(String usuarioId) {
    final raw = _caja.get(_clave(usuarioId));
    if (raw is String) {
      try {
        return Map<String, String>.from(jsonDecode(raw) as Map);
      } catch (_) {}
    }
    return {};
  }

  Future<void> _guardar(String usuarioId, Map<String, String> m) =>
      _caja.put(_clave(usuarioId), jsonEncode(m));

  /// Ids (de notificación) que se recuerdan como programados para el usuario.
  Set<int> programadosDe(String usuarioId) =>
      _guardados(usuarioId).keys.map(int.parse).toSet();

  /// Programa, reprograma y cancela hasta que lo programado coincide con lo debido.
  /// Nunca lanza: un permiso revocado o un fallo del plugin no deben romper la app.
  Future<void> reconciliar({
    required String usuarioId,
    required List<AsignacionResumen> asignaciones,
    bool activo = true,
    Set<String> hechasLocal = const {},
  }) async {
    final debidos = {
      for (final p in planearRecordatorios(
        usuarioId: usuarioId,
        asignaciones: asignaciones,
        ahora: _ahora(),
        hechasLocal: hechasLocal,
        activo: activo,
      ))
        p.id: p,
    };
    final antes = _guardados(usuarioId);
    final despues = Map<String, String>.of(antes);
    try {
      for (final e in antes.entries) {
        final id = int.parse(e.key);
        if (!debidos.containsKey(id)) {
          await notificador.cancelar(id);
          despues.remove(e.key);
        }
      }
      for (final p in debidos.values) {
        if (antes['${p.id}'] == p.firma) continue; // ya está bien programado
        await notificador.programar(p);
        despues['${p.id}'] = p.firma;
      }
    } catch (_) {
      // Mejor esfuerzo; se reintenta en la siguiente carga.
    } finally {
      await _guardar(usuarioId, despues);
    }
  }

  static const _clavePermisoPedido = 'recordatorios_permiso_pedido';

  /// Pide el permiso del sistema UNA vez, en contexto (cuando ya hay una actividad
  /// por recordar), nunca al abrir la app. Devuelve true si se mostró la petición.
  Future<bool> pedirPermisoUnaVez() async {
    if (_caja.get(_clavePermisoPedido) == true) return false;
    try {
      if (await notificador.permiso() == PermisoNotificaciones.concedido) {
        await _caja.put(_clavePermisoPedido, true);
        return false;
      }
      await _caja.put(_clavePermisoPedido, true);
      await notificador.pedirPermiso();
      return true;
    } catch (_) {
      return false;
    }
  }

  /// Punto de entrada tras cada carga de asignaciones.
  Future<void> alCargarAsignaciones({
    required String usuarioId,
    required List<AsignacionResumen> asignaciones,
    required bool activo,
    Set<String> hechasLocal = const {},
  }) async {
    if (activo &&
        planearRecordatorios(
          usuarioId: usuarioId,
          asignaciones: asignaciones,
          ahora: _ahora(),
          hechasLocal: hechasLocal,
        ).isNotEmpty) {
      await pedirPermisoUnaVez();
    }
    await reconciliar(
      usuarioId: usuarioId,
      asignaciones: asignaciones,
      activo: activo,
      hechasLocal: hechasLocal,
    );
  }

  /// Cierra sesión / cambia el interruptor: cancela todo lo del usuario.
  Future<void> cancelarTodoDe(String usuarioId) async {
    try {
      for (final k in _guardados(usuarioId).keys) {
        await notificador.cancelar(int.parse(k));
      }
      // Además del registro propio, se limpia lo que haya en el sistema.
      await notificador.cancelarTodo();
    } catch (_) {}
    await _caja.delete(_clave(usuarioId));
  }
}
