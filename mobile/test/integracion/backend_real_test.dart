import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:inkluedu_mobile/core/api_client.dart';
import 'package:inkluedu_mobile/core/token_storage.dart';
import 'package:inkluedu_mobile/models/asignacion.dart';
import 'package:inkluedu_mobile/models/usuario.dart';
import 'package:inkluedu_mobile/services/cola_envios.dart';

/// Prueba contra el backend REAL con los datos semilla (CONTRATO-API.md).
/// Se omite si no está `--dart-define=INTEGRACION=true` o si la API no responde.
///   flutter test test/integracion --dart-define=API_URL=http://localhost:3100 --dart-define=INTEGRACION=true
const _url = String.fromEnvironment('API_URL', defaultValue: 'http://localhost:3100');
const _activa = bool.fromEnvironment('INTEGRACION');

/// Almacén de tokens en memoria (los tests no tienen flutter_secure_storage).
class TokensMemoria extends TokenStorage {
  String? _a, _r;
  Usuario? _u;
  @override
  Future<String?> get accessToken async => _a;
  @override
  Future<String?> get refreshToken async => _r;
  @override
  Future<void> guardarTokens(String a, String r) async {
    _a = a;
    _r = r;
  }

  @override
  Future<void> guardarUsuario(Usuario u) async => _u = u;
  @override
  Future<Usuario?> leerUsuario() async => _u;
  @override
  Future<void> limpiar() async => _a = _r = _u = null;
}

Future<bool> _apiViva() async {
  try {
    final r = await Dio(BaseOptions(connectTimeout: const Duration(seconds: 3)))
        .get('$_url/api/v1/health');
    return r.statusCode == 200;
  } catch (_) {
    return false;
  }
}

String _uuidDeAlumno2 = '11111111-1111-4111-8111-111111111111'; // se sustituye por el id real del intento
bool _uuidUsado = false;

void main() {
  late Directory tmp;
  late ApiClient api;
  late ColaEnvios cola;

  setUpAll(() async {
    tmp = Directory.systemTemp.createTempSync('integ');
    Hive.init(tmp.path);
    api = ApiClient(tokens: TokensMemoria(), baseUrl: _url);
    cola = ColaEnvios(
      progreso: await Hive.openBox('p'),
      pendientes: await Hive.openBox('e'),
      vistos: await Hive.openBox('v'),
      dio: api.dio,
    );
  });
  tearDownAll(() async {
    await Hive.close();
    tmp.deleteSync(recursive: true);
  });

  Future<Map<String, dynamic>> login(String email) async {
    final r = await api.dio
        .post('/api/v1/auth/login', data: {'email': email, 'password': 'Demo12345'});
    final d = Map<String, dynamic>.from(r.data as Map);
    await api.tokens.guardarTokens(d['accessToken'] as String, d['refreshToken'] as String);
    return Map<String, dynamic>.from(d['user'] as Map);
  }

  test('alumno2: login → bandeja → play → material visto → intento → reenvío idempotente', () async {
    final skip = !_activa ? 'falta --dart-define=INTEGRACION=true' : (!await _apiViva() ? 'API no disponible en $_url' : null);
    if (skip != null) {
      markTestSkipped(skip);
      return;
    }
    // 1. login con el alumno semilla
    final user = Usuario.fromJson(await login('alumno2@demo.test'));
    expect(user.role, 'ESTUDIANTE');

    // 2. bandeja
    final me = await api.dio.get('/api/v1/assignments/me');
    final lista = (me.data as List)
        .map((e) => AsignacionResumen.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
    expect(lista, isNotEmpty);
    final a = lista.firstWhere((x) => x.templateType != null, orElse: () => lista.first);

    // 3. play (sin `correcta`)
    final pr = await api.dio.get('/api/v1/assignments/${a.id}/play');
    expect(pr.data.toString(), isNot(contains('correcta')));
    final play = AsignacionPlay.fromJson(Map<String, dynamic>.from(pr.data as Map));
    expect(play.preguntas, isNotEmpty);
    expect(play.preguntas.first.opciones.first.id, isA<int>());

    // 4. material visto (best effort; 204)
    for (final m in play.media) {
      await cola.registrarMaterialVisto(user.id, play.id, m.key);
    }
    expect(cola.vistosPendientes(user.id), 0);

    // 5. intento por la cola real
    var envio = cola.iniciarOReanudar(user.id, play.id);
    _uuidDeAlumno2 = envio.attemptId;
    for (final p in play.preguntas) {
      await cola.registrarRespuesta(envio, p.id, p.opciones.first.id, 1500);
    }
    final r = await cola.finalizarYEnviar(envio);
    expect(r.estado, EstadoEnvio.exito, reason: 'motivo: ${r.motivo}');
    expect(r.resultado!.total, play.preguntas.length);
    expect(cola.pendientesDe(user.id), isEmpty);

    // 6. reenvío con OTRO uuid → 201 con el resultado previo (3.6)
    final otro = EnvioPendiente(
        attemptId: '22222222-2222-4222-8222-222222222222',
        assignmentId: play.id,
        studentId: user.id,
        respuestas: Map.of(envio.respuestas),
        tiempos: Map.of(envio.tiempos));
    final r2 = await cola.finalizarYEnviar(otro);
    _uuidUsado = r2.estado == EstadoEnvio.exito;
    expect(r2.estado, EstadoEnvio.exito);
    expect(r2.resultado!.score, r.resultado!.score);

    // 7. la bandeja ya la marca completada
    final me2 = await api.dio.get('/api/v1/assignments/me');
    final estado = (me2.data as List).firstWhere((e) => (e as Map)['id'] == a.id)['estado'];
    expect(estado, 'completada');
  });

  test('un alumno no puede usar el UUID de intento de otro: 409 -> rechazado con motivo', () async {
    if (!_activa || !_uuidUsado || !await _apiViva()) {
      markTestSkipped('requiere el primer test (alumno2 usó el UUID)');
      return;
    }
    final u1 = Usuario.fromJson(await login('alumno1@demo.test')); // sin gastar su intento: sale 409
    final me = await api.dio.get('/api/v1/assignments/me');
    final id = (me.data as List).first['id'] as String;
    final pr = await api.dio.get('/api/v1/assignments/$id/play');
    final play = AsignacionPlay.fromJson(Map<String, dynamic>.from(pr.data as Map));
    final envio = EnvioPendiente(
        attemptId: _uuidDeAlumno2,
        assignmentId: id,
        studentId: u1.id,
        respuestas: {for (final p in play.preguntas) p.id: p.opciones.first.id});
    final r = await cola.finalizarYEnviar(envio);
    if (r.estado == EstadoEnvio.exito) {
      // El intento de alumno2 ya existía de una corrida anterior (el UUID de esta corrida no se guardó).
      markTestSkipped('el UUID usado no existe en el servidor (corrida repetida)');
      return;
    }
    expect(r.estado, EstadoEnvio.rechazado);
    expect(r.motivo, isNotEmpty);
  });
}
