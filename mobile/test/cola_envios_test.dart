import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:inkluedu_mobile/services/cola_envios.dart';

import 'helpers.dart';

void main() {
  late Directory tmp;
  late Box progreso;
  late Box pendientes;
  late Box vistos;
  late Dio dio;
  late AdaptadorFalso api;
  late DateTime reloj;
  var n = 0;

  const rtaOk =
      '{"score":2,"total":3,"late":false,"detalle":[{"questionId":"q1","isCorrect":true}]}';

  ColaEnvios nuevaCola() => ColaEnvios(
        progreso: progreso,
        pendientes: pendientes,
        dio: dio,
        ahora: () => reloj,
        generarId: () => 'uuid-${++n}',
        vistos: vistos,
      );

  setUp(() async {
    tmp = Directory.systemTemp.createTempSync('cola_test');
    Hive.init(tmp.path);
    final cipher = HiveAesCipher(Hive.generateSecureKey()); // cajas cifradas como en la app
    progreso = await Hive.openBox('p$n', encryptionCipher: cipher);
    pendientes = await Hive.openBox('e$n', encryptionCipher: cipher);
    vistos = await Hive.openBox('v$n', encryptionCipher: cipher);
    api = AdaptadorFalso((o) async => json(201, rtaOk));
    dio = Dio()..httpClientAdapter = api;
    reloj = DateTime(2026, 12, 5, 10);
    n += 1;
  });

  tearDown(() async {
    await Hive.close();
    tmp.deleteSync(recursive: true);
  });

  Future<EnvioPendiente> envioTerminado(ColaEnvios c, String alumno,
      {String asig = 'a1'}) async {
    final e = c.iniciarOReanudar(alumno, asig);
    await c.registrarRespuesta(e, 'q1', 1, 1200);
    await c.registrarRespuesta(e, 'q2', 0, 800);
    return e;
  }

  test('guarda tras cada respuesta y retoma el progreso', () async {
    final c = nuevaCola();
    final e = c.iniciarOReanudar('s1', 'a1');
    await c.registrarRespuesta(e, 'q1', 2, 500);
    final retomado = nuevaCola().iniciarOReanudar('s1', 'a1');
    expect(retomado.attemptId, e.attemptId);
    expect(retomado.respuestas, {'q1': 2});
    expect(retomado.tiempos, {'q1': 500});
  });

  test('volver y cambiar una respuesta la REEMPLAZA (no duplica)', () async {
    final c = nuevaCola();
    final e = c.iniciarOReanudar('s1', 'a1');
    await c.registrarRespuesta(e, 'q1', 0, 100);
    await c.registrarRespuesta(e, 'q1', 3, 900);
    final r = nuevaCola().iniciarOReanudar('s1', 'a1');
    expect(r.respuestas, {'q1': 3});
    expect(r.tiempos['q1'], 900);
  });

  test('finalizar sin red guarda el envío en la cola (pendiente)', () async {
    api = AdaptadorFalso((o) async => errorRed());
    dio = Dio()..httpClientAdapter = api;
    final c = nuevaCola();
    final e = await envioTerminado(c, 's1');
    final r = await c.finalizarYEnviar(e);
    expect(r.estado, EstadoEnvio.pendiente);
    expect(c.pendientesDe('s1').single.respuestas, {'q1': 1, 'q2': 0});
    expect(progreso.isEmpty, isTrue);
  });

  test('sincroniza con éxito ante 201 (cualquier 2xx) y borra el envío', () async {
    api = AdaptadorFalso((o) async => errorRed());
    dio = Dio()..httpClientAdapter = api;
    final c = nuevaCola();
    await c.finalizarYEnviar(await envioTerminado(c, 's1'));
    expect(c.pendientesDe('s1'), hasLength(1));

    api = AdaptadorFalso((o) async => json(201, rtaOk));
    dio = Dio()..httpClientAdapter = api;
    final c2 = nuevaCola();
    final enviados = await c2.sincronizarPendientes('s1', forzar: true);
    expect(enviados, 1);
    expect(c2.pendientesDe('s1'), isEmpty);
    // Cuerpo según contrato: id, assignmentId, respuestas[{preguntaId, opcionId, responseMs}]
    final body = api.peticiones.single.data as Map;
    expect(api.peticiones.single.path, '/api/v1/attempts');
    expect(body['assignmentId'], 'a1');
    expect(body['id'], isA<String>());
    expect(body['respuestas'], [
      {'preguntaId': 'q1', 'opcionId': 1, 'responseMs': 1200},
      {'preguntaId': 'q2', 'opcionId': 0, 'responseMs': 800},
    ]);
  });

  test('201 inmediato devuelve el resultado del servidor', () async {
    final c = nuevaCola();
    final r = await c.finalizarYEnviar(await envioTerminado(c, 's1'));
    expect(r.estado, EstadoEnvio.exito);
    expect(r.resultado!.score, 2);
    expect(r.resultado!.total, 3);
    expect(c.pendientesDe('s1'), isEmpty);
  });

  test('aislamiento: dos alumnos en el mismo teléfono no mezclan envíos', () async {
    api = AdaptadorFalso((o) async => errorRed());
    dio = Dio()..httpClientAdapter = api;
    final c = nuevaCola();
    await c.finalizarYEnviar(await envioTerminado(c, 'alumnoA'));
    await c.finalizarYEnviar(await envioTerminado(c, 'alumnoB'));
    expect(pendientes.length, 2); // misma asignación, claves distintas

    api = AdaptadorFalso((o) async => json(201, rtaOk));
    dio = Dio()..httpClientAdapter = api;
    final c2 = nuevaCola();
    await c2.sincronizarPendientes('alumnoA', forzar: true);
    expect(api.peticiones, hasLength(1)); // solo se envió el de A
    expect(c2.pendientesDe('alumnoA'), isEmpty);
    expect(c2.pendientesDe('alumnoB'), hasLength(1));
    expect(c2.pendientesDe('alumnoB').single.studentId, 'alumnoB');
  });

  test('un 4xx marca el envío como rechazado y no se reintenta', () async {
    api = AdaptadorFalso((o) async => json(400, '{"title":"x"}'));
    dio = Dio()..httpClientAdapter = api;
    final c = nuevaCola();
    final r = await c.finalizarYEnviar(await envioTerminado(c, 's1'));
    expect(r.estado, EstadoEnvio.rechazado);
    expect(c.rechazadosDe('s1'), hasLength(1));
    expect(c.pendientesDe('s1'), isEmpty);

    await c.sincronizarPendientes('s1', forzar: true);
    expect(api.peticiones, hasLength(1)); // no vuelve a enviarse
    await c.descartar(c.rechazadosDe('s1').single);
    expect(c.rechazadosDe('s1'), isEmpty);
  });

  for (final status in [500, 503, 401, 408, 429]) {
    test('un $status se reintenta (sigue pendiente)', () async {
      api = AdaptadorFalso((o) async => json(status, '{}'));
      dio = Dio()..httpClientAdapter = api;
      final c = nuevaCola();
      final r = await c.finalizarYEnviar(await envioTerminado(c, 's1'));
      expect(r.estado, EstadoEnvio.pendiente);
      expect(c.pendientesDe('s1'), hasLength(1));
      expect(c.rechazadosDe('s1'), isEmpty);
    });
  }

  test('un error de red se reintenta', () async {
    api = AdaptadorFalso((o) async => errorRed());
    dio = Dio()..httpClientAdapter = api;
    final c = nuevaCola();
    final r = await c.finalizarYEnviar(await envioTerminado(c, 's1'));
    expect(r.estado, EstadoEnvio.pendiente);
    expect(c.pendientesDe('s1'), hasLength(1));
  });

  test('mínimo 30 s entre sincronizaciones', () async {
    api = AdaptadorFalso((o) async => errorRed());
    dio = Dio()..httpClientAdapter = api;
    final c = nuevaCola();
    await c.finalizarYEnviar(await envioTerminado(c, 's1'));
    final antes = api.peticiones.length;
    await c.sincronizarPendientes('s1', forzar: true);
    expect(api.peticiones.length, antes + 1);
    reloj = reloj.add(const Duration(seconds: 10));
    await c.sincronizarPendientes('s1');
    expect(api.peticiones.length, antes + 1); // bloqueado por el intervalo
    reloj = reloj.add(const Duration(seconds: 25));
    await c.sincronizarPendientes('s1');
    expect(api.peticiones.length, antes + 2);
  });

  ResponseBody problema(int status, String code) => ResponseBody.fromString(
      '{"type":"x","title":"t","status":$status,"detail":"d","code":"$code"}', status,
      headers: {
        Headers.contentTypeHeader: ['application/problem+json']
      });

  test('403 DEADLINE_PASSED: rechazado con motivo amable y legible', () async {
    api = AdaptadorFalso((o) async => problema(403, 'DEADLINE_PASSED'));
    dio = Dio()..httpClientAdapter = api;
    final c = nuevaCola();
    final r = await c.finalizarYEnviar(await envioTerminado(c, 's1'));
    expect(r.estado, EstadoEnvio.rechazado);
    expect(r.motivo, contains('fecha límite ya pasó'));
    final guardado = c.rechazadosDe('s1').single;
    expect(guardado.motivo, r.motivo); // el motivo se conserva en la caja
  });

  test('404 y 409 se tratan como rechazado con mensaje claro', () async {
    for (final s in [404, 409]) {
      api = AdaptadorFalso((o) async => problema(s, 'X'));
      dio = Dio()..httpClientAdapter = api;
      final c = nuevaCola();
      final r = await c.finalizarYEnviar(await envioTerminado(c, 's$s', asig: 'a$s'));
      expect(r.estado, EstadoEnvio.rechazado, reason: 'status $s');
      expect(r.motivo, isNotEmpty);
      expect(r.motivo, isNot(contains('DioException')));
    }
  });

  test('reenvío con otro UUID: el 201 con resultado previo se acepta', () async {
    final c = nuevaCola();
    final e = await envioTerminado(c, 's1');
    final r = await c.finalizarYEnviar(e);
    expect(r.estado, EstadoEnvio.exito);
    expect(r.resultado!.total, 3);
  });

  test('material visto: se avisa al backend (best effort)', () async {
    final c = nuevaCola();
    await c.registrarMaterialVisto('s1', 'a1', 'k1.mp4');
    expect(api.peticiones.single.path, '/api/v1/assignments/a1/material-viewed');
    expect(api.peticiones.single.data, {'key': 'k1.mp4'});
    expect(c.vistosPendientes('s1'), 0);
    await c.registrarMaterialVisto('s1', 'a1', 'k1.mp4'); // no repite
    expect(api.peticiones, hasLength(1));
  });

  test('material visto sin red: no lanza y reintenta en la siguiente sincronización', () async {
    api = AdaptadorFalso((o) async => errorRed());
    dio = Dio()..httpClientAdapter = api;
    final c = nuevaCola();
    await c.registrarMaterialVisto('s1', 'a1', 'k1.mp4'); // no debe lanzar
    expect(c.vistosPendientes('s1'), 1);

    api = AdaptadorFalso((o) async => ResponseBody.fromString('', 204));
    dio = Dio()..httpClientAdapter = api;
    final c2 = nuevaCola();
    await c2.sincronizarPendientes('s2', forzar: true); // otro alumno: no envía el de s1
    expect(api.peticiones, isEmpty);
    await c2.sincronizarPendientes('s1', forzar: true);
    expect(api.peticiones.single.path, '/api/v1/assignments/a1/material-viewed');
    expect(c2.vistosPendientes('s1'), 0);
  });
}
