// ignore_for_file: prefer_initializing_formals
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:hive_ce/hive.dart';
import 'package:uuid/uuid.dart';

import '../core/env.dart';
import '../models/asignacion.dart';

/// Envío de un intento: progreso local y, al terminar, elemento de la cola.
/// Cola offline CORREGIDA según documentacion.md 5.6.
class EnvioPendiente {
  EnvioPendiente({
    required this.attemptId,
    required this.assignmentId,
    required this.studentId,
    Map<String, int>? respuestas,
    Map<String, int>? tiempos,
    this.rechazado = false,
    this.motivo,
    this.enviado = false,
    this.score,
    this.total,
    this.late = false,
  }) : respuestas = respuestas ?? {},
       tiempos = tiempos ?? {};

  final String attemptId; // UUID v4 creado al iniciar
  final String assignmentId;
  final String studentId; // dueño del envío
  final Map<String, int>
  respuestas; // preguntaId -> opcionId (Map: sin duplicados)
  final Map<String, int> tiempos; // preguntaId -> response_ms
  bool rechazado;
  String? motivo; // por qué se rechazó (texto amable en español)

  /// Ya llegó al servidor. Se conserva como marca local para que la actividad
  /// siga «Completada» aunque la caché de la asignación esté desactualizada
  /// (sin red) y NO se pueda volver a jugar para nota.
  bool enviado;
  int? score;
  int? total;
  bool late;

  String get clave => '${studentId}_$assignmentId';

  Map<String, dynamic> toJson() => {
    'attemptId': attemptId,
    'assignmentId': assignmentId,
    'studentId': studentId,
    'respuestas': respuestas,
    'tiempos': tiempos,
    'rechazado': rechazado,
    'motivo': motivo,
    'enviado': enviado,
    'score': score,
    'total': total,
    'late': late,
  };

  factory EnvioPendiente.fromJson(Map<String, dynamic> j) => EnvioPendiente(
    attemptId: j['attemptId'] as String,
    assignmentId: j['assignmentId'] as String,
    studentId: j['studentId'] as String,
    respuestas: _mapaInt(j['respuestas']),
    tiempos: _mapaInt(j['tiempos']),
    rechazado: j['rechazado'] == true,
    motivo: j['motivo'] as String?,
    enviado: j['enviado'] == true,
    score: (j['score'] as num?)?.toInt(),
    total: (j['total'] as num?)?.toInt(),
    late: j['late'] == true,
  );

  static Map<String, int> _mapaInt(dynamic m) => m is Map
      ? {for (final e in m.entries) e.key.toString(): (e.value as num).toInt()}
      : <String, int>{};
}

enum EstadoEnvio { enviando, exito, pendiente, rechazado }

class ResultadoEnvio {
  const ResultadoEnvio(this.estado, [this.resultado, this.motivo]);
  final EstadoEnvio estado;
  final ResultadoIntento? resultado;
  final String? motivo;
}

/// Motivo legible de un rechazo (4xx) del servidor. Lee `code` de problem+json.
String motivoRechazo(DioException e) {
  final s = e.response?.statusCode;
  final d = e.response?.data;
  final code = d is Map ? d['code']?.toString() : null;
  if (s == 403 && code == 'DEADLINE_PASSED') {
    return 'La fecha límite ya pasó y esta actividad ya no recibe entregas. '
        'Avísale a tu profesor o profesora.';
  }
  switch (s) {
    case 404:
      return 'Esta actividad ya no está disponible para ti.';
    case 409:
      return 'Este envío no es válido en tu cuenta. Pídele ayuda a tu profesor o profesora.';
    case 400:
      return 'No pudimos validar tus respuestas. Pídele ayuda a tu profesor o profesora.';
    case 403:
      return 'No tienes permiso para enviar esta actividad.';
    default:
      return 'El servidor no aceptó tus respuestas.';
  }
}

bool _esExito(int? status) => status != null && status >= 200 && status < 300;

/// Dos cajas (cifradas en la app real):
/// - [_progreso] (`progreso_minijuego`): respuestas en curso, se guardan tras CADA pregunta.
/// - [_pendientes] (`envios_pendientes`): intentos terminados esperando envío.
class ColaEnvios extends ChangeNotifier {
  ColaEnvios({
    required Box progreso,
    required Box pendientes,
    required Dio dio,
    DateTime Function()? ahora,
    Duration intervaloMinimo = intervaloMinimoSync,
    String Function()? generarId,
    Box? vistos,
  }) : _vistos = vistos,
       _generarId = generarId,
       _progreso = progreso,
       _pendientes = pendientes,
       _dio = dio,
       _ahora = ahora ?? DateTime.now,
       _intervalo = intervaloMinimo;

  final Box _progreso;
  final Box? _vistos; // material_vistos: avisos pendientes de EXPLORADOR
  final Box _pendientes;
  final Dio _dio;
  final DateTime Function() _ahora;
  final Duration _intervalo;
  final String Function()? _generarId;

  final Map<String, DateTime> _ultimoIntento = {};
  bool _sincronizando = false;

  // ---------------------------------------------------------------- progreso

  EnvioPendiente? _leer(Box caja, String clave) {
    final j = caja.get(clave);
    if (j is! Map) return null;
    try {
      return EnvioPendiente.fromJson(Map<String, dynamic>.from(j));
    } catch (_) {
      return null;
    }
  }

  /// Retoma el progreso del alumno o crea un intento nuevo.
  EnvioPendiente iniciarOReanudar(String studentId, String assignmentId) {
    final clave = '${studentId}_$assignmentId';
    final previo = _leer(_progreso, clave);
    if (previo != null) return previo;
    return EnvioPendiente(
      attemptId: (_generarId ?? _uuidV4)(),
      assignmentId: assignmentId,
      studentId: studentId,
    );
  }

  /// Hay un envío ya terminado (pendiente, enviado o rechazado) para esta asignación.
  EnvioPendiente? envioTerminado(String studentId, String assignmentId) =>
      _leer(_pendientes, '${studentId}_$assignmentId');

  Future<void> registrarRespuesta(
    EnvioPendiente envio,
    String preguntaId,
    int opcionId,
    int ms,
  ) async {
    envio.respuestas[preguntaId] = opcionId; // REEMPLAZA si ya había respuesta
    envio.tiempos[preguntaId] = ms;
    await _progreso.put(envio.clave, envio.toJson()); // tras CADA pregunta
  }

  // ------------------------------------------------------------------- envío

  /// Pasa el intento de progreso a la cola e intenta enviarlo ya.
  /// Una sola entrega calificada: si ya hay una (en cola o enviada) no se crea otra.
  Future<ResultadoEnvio> finalizarYEnviar(EnvioPendiente envio) async {
    final previo = envioTerminado(envio.studentId, envio.assignmentId);
    if (previo != null &&
        !previo.rechazado &&
        previo.attemptId != envio.attemptId) {
      return previo.enviado
          ? ResultadoEnvio(
              EstadoEnvio.exito,
              previo.score == null
                  ? null
                  : ResultadoIntento(
                      score: previo.score!,
                      total: previo.total ?? 0,
                      late: previo.late,
                    ),
            )
          : const ResultadoEnvio(EstadoEnvio.pendiente);
    }
    await _pendientes.put(envio.clave, envio.toJson());
    await _progreso.delete(envio.clave);
    notifyListeners();
    final r = await _enviar(envio);
    notifyListeners();
    return r;
  }

  /// Modo práctica: manda las respuestas para que el servidor guarde su mejor resultado (insignia
  /// «Superándote»). «Mejor esfuerzo»: sin cola ni reintentos, no guarda nada en disco, nunca lanza
  /// y no bloquea al alumno; si falla (sin red, aún no entrega, etc.) simplemente no cuenta.
  Future<void> enviarPractica(
    String assignmentId,
    Map<String, int> respuestas,
  ) async {
    if (respuestas.isEmpty) return;
    try {
      await _dio.post(
        '/api/v1/assignments/$assignmentId/practice',
        data: {
          'respuestas': [
            for (final r in respuestas.entries)
              {'preguntaId': r.key, 'opcionId': r.value},
          ],
        },
      );
    } catch (_) {
      // Silenciado a propósito: la práctica nunca muestra errores.
    }
  }

  Future<ResultadoEnvio> _enviar(EnvioPendiente e) async {
    try {
      final res = await _dio.post(
        '/api/v1/attempts',
        data: {
          'id': e.attemptId,
          'assignmentId': e.assignmentId,
          'respuestas': e.respuestas.entries
              .map(
                (r) => {
                  'preguntaId': r.key,
                  'opcionId': r.value,
                  if (e.tiempos[r.key] != null) 'responseMs': e.tiempos[r.key],
                },
              )
              .toList(),
        },
      );
      if (_esExito(res.statusCode)) {
        ResultadoIntento? r;
        try {
          r = ResultadoIntento.fromJson(
            Map<String, dynamic>.from(res.data as Map),
          );
        } catch (_) {}
        // No se borra: queda como marca «enviado» (ver [EnvioPendiente.enviado]).
        e.enviado = true;
        e.rechazado = false;
        e.motivo = null;
        e.score = r?.score;
        e.total = r?.total;
        e.late = r?.late ?? false;
        await _pendientes.put(e.clave, e.toJson());
        return ResultadoEnvio(EstadoEnvio.exito, r);
      }
      return const ResultadoEnvio(EstadoEnvio.pendiente);
    } on DioException catch (err) {
      final s = err.response?.statusCode;
      final reintentable =
          s == null || s == 401 || s == 408 || s == 429 || s >= 500;
      if (!reintentable) {
        e.rechazado = true;
        e.motivo = motivoRechazo(err);
        await _pendientes.put(e.clave, e.toJson());
        return ResultadoEnvio(EstadoEnvio.rechazado, null, e.motivo);
      }
      return const ResultadoEnvio(EstadoEnvio.pendiente);
    }
  }

  /// Envía los pendientes del alumno con sesión activa (solo los suyos).
  /// Respeta un mínimo de [intervaloMinimo] entre intentos salvo [forzar].
  /// Devuelve cuántos se enviaron con éxito.
  Future<int> sincronizarPendientes(
    String studentIdActual, {
    bool forzar = false,
  }) async {
    if (_sincronizando) return 0;
    final ahora = _ahora();
    final ultimo = _ultimoIntento[studentIdActual];
    if (!forzar && ultimo != null && ahora.difference(ultimo) < _intervalo) {
      return 0;
    }
    _sincronizando = true;
    _ultimoIntento[studentIdActual] = ahora;
    var enviados = 0;
    try {
      final pendientes = pendientesDe(studentIdActual);
      for (final e in pendientes) {
        final r = await _enviar(e);
        if (r.estado == EstadoEnvio.exito) enviados++;
      }
      await _enviarVistos(studentIdActual);
    } finally {
      _sincronizando = false;
    }
    if (enviados > 0) notifyListeners();
    return enviados;
  }

  // ------------------------------------------------- material visto (EXPLORADOR)

  String _claveVisto(String studentId, String assignmentId, String key) =>
      '$studentId|$assignmentId|$key';

  /// Avisa al backend que el alumno abrió una pieza de material. Mejor esfuerzo:
  /// no lanza, no bloquea la UI y, si falla por red, queda en cola para después.
  Future<void> registrarMaterialVisto(
    String studentId,
    String assignmentId,
    String key,
  ) async {
    final caja = _vistos;
    if (caja == null) return;
    final clave = _claveVisto(studentId, assignmentId, key);
    if (caja.containsKey(clave)) return; // ya se avisó o está en cola
    await caja.put(clave, {
      'studentId': studentId,
      'assignmentId': assignmentId,
      'key': key,
    });
    await _enviarUnVisto(clave);
  }

  Future<void> _enviarUnVisto(String clave) async {
    final caja = _vistos;
    final j = caja?.get(clave);
    if (caja == null || j is! Map) return;
    try {
      await _dio.post(
        '/api/v1/assignments/${j['assignmentId']}/material-viewed',
        data: {'key': j['key']},
      );
      // Se deja la marca (valor 'ok') para no repetir el aviso en esta instalación.
      await caja.put(clave, 'ok');
    } on DioException catch (err) {
      final s = err.response?.statusCode;
      final reintentable =
          s == null || s == 401 || s == 408 || s == 429 || s >= 500;
      if (!reintentable) await caja.put(clave, 'ok'); // 4xx: no insistir
    } catch (_) {}
  }

  Future<void> _enviarVistos(String studentId) async {
    final caja = _vistos;
    if (caja == null) return;
    for (final k in caja.keys.toList()) {
      final j = caja.get(k);
      if (j is Map && j['studentId'] == studentId) {
        await _enviarUnVisto(k.toString());
      }
    }
  }

  /// Avisos de material pendientes de enviar (para pruebas/diagnóstico).
  int vistosPendientes(String studentId) => _vistos == null
      ? 0
      : _vistos.keys.where((k) {
          final j = _vistos.get(k);
          return j is Map && j['studentId'] == studentId;
        }).length;

  // ----------------------------------------------------------------- consultas

  List<EnvioPendiente> _todos() {
    final out = <EnvioPendiente>[];
    for (final k in _pendientes.keys.toList()) {
      final e = _leer(_pendientes, k.toString());
      if (e != null) out.add(e);
    }
    return out;
  }

  List<EnvioPendiente> pendientesDe(String studentId) => _todos()
      .where((e) => e.studentId == studentId && !e.rechazado && !e.enviado)
      .toList();

  /// Entregas ya enviadas (marca local de «Completada»).
  List<EnvioPendiente> enviadosDe(String studentId) =>
      _todos().where((e) => e.studentId == studentId && e.enviado).toList();

  List<EnvioPendiente> rechazadosDe(String studentId) =>
      _todos().where((e) => e.studentId == studentId && e.rechazado).toList();

  Future<void> descartar(EnvioPendiente e) async {
    await _pendientes.delete(e.clave);
    notifyListeners();
  }
}

const _uuid = Uuid();
String _uuidV4() => _uuid.v4();
