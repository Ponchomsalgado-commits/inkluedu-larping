import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/models/asignacion.dart';
import 'package:inkluedu_mobile/services/material_cache.dart';

/// Servidor simulado: devuelve estos bytes y cuenta las peticiones.
class _Adaptador implements HttpClientAdapter {
  _Adaptador(this.cuerpo, {this.falla = false});
  final List<int> cuerpo;
  final bool falla;
  int peticiones = 0;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    peticiones++;
    await Future<void>.delayed(const Duration(milliseconds: 20));
    if (falla) return ResponseBody.fromBytes(const [], 500);
    return ResponseBody.fromBytes(
      cuerpo,
      200,
      headers: {
        Headers.contentLengthHeader: ['${cuerpo.length}'],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

const _item = MaterialItem(
  key: 'k/Prueba lectura.txt',
  name: 'prueba.txt',
  contentType: 'text/plain',
  url: 'http://localhost:8333/inkluedu-material/p.txt?firma=1',
);

// Si el bug del auto-await vuelve, la llamada no termina nunca: el timeout
// convierte el cuelgue en un fallo claro en vez de congelar la prueba.
const _limite = Duration(seconds: 5);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late Directory tmp;

  setUp(() async {
    tmp = await Directory.systemTemp.createTemp('inklu_cache_test');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
      const MethodChannel('plugins.flutter.io/path_provider'),
      (call) async => tmp.path,
    );
  });

  tearDown(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
      const MethodChannel('plugins.flutter.io/path_provider'),
      null,
    );
    if (await tmp.exists()) await tmp.delete(recursive: true);
  });

  group('MaterialCache en dispositivo (con carpeta local)', () {
    test('descargar() TERMINA y devuelve el archivo (regresión: txt/PDF/Word '
        'se quedaban cargando para siempre)', () async {
      final a = _Adaptador('Linea 1\nLinea 2'.codeUnits);
      final cache = MaterialCache(Dio()..httpClientAdapter = a, esWeb: false);

      final f = await cache.descargar(_item).timeout(_limite);

      expect(await f.readAsString(), 'Linea 1\nLinea 2');
      expect(a.peticiones, 1);
    });

    test('bytes() en dispositivo pasa por la caché y devuelve el contenido', () async {
      final a = _Adaptador('hola'.codeUnits);
      final cache = MaterialCache(Dio()..httpClientAdapter = a, esWeb: false);

      final b = await cache.bytes(_item).timeout(_limite);

      expect(String.fromCharCodes(b), 'hola');
    });

    test('la segunda vez usa la copia local sin pedir por red', () async {
      final a = _Adaptador('hola'.codeUnits);
      final cache = MaterialCache(Dio()..httpClientAdapter = a, esWeb: false);

      await cache.descargar(_item).timeout(_limite);
      await cache.descargar(_item).timeout(_limite);

      expect(a.peticiones, 1);
      expect(await cache.local(_item), isNotNull);
    });

    test('llamadas simultáneas comparten UNA sola descarga y todas terminan', () async {
      final a = _Adaptador('hola'.codeUnits);
      final cache = MaterialCache(Dio()..httpClientAdapter = a, esWeb: false);

      final r = await Future.wait([
        cache.descargar(_item),
        cache.descargar(_item),
        cache.descargar(_item),
      ]).timeout(_limite);

      expect(r.map((f) => f.path).toSet().length, 1);
      expect(a.peticiones, 1);
    });

    test('si la descarga falla, lanza el error y no deja ".part"; luego se puede reintentar', () async {
      final dio = Dio()..httpClientAdapter = _Adaptador(const [], falla: true);
      final cache = MaterialCache(dio, esWeb: false);

      await expectLater(
        cache.descargar(_item).timeout(_limite),
        throwsA(isA<DioException>()),
      );
      final partes = tmp
          .listSync(recursive: true)
          .where((e) => e.path.endsWith('.part'));
      expect(partes, isEmpty);
      expect(await cache.local(_item), isNull);

      // El fallo no debe quedar "pegado": un reintento con red buena funciona.
      dio.httpClientAdapter = _Adaptador('ok'.codeUnits);
      final f = await cache.descargar(_item).timeout(_limite);
      expect(await f.readAsString(), 'ok');
    });

    test('eliminar() borra la copia local', () async {
      final cache = MaterialCache(
        Dio()..httpClientAdapter = _Adaptador('x'.codeUnits),
        esWeb: false,
      );
      await cache.descargar(_item).timeout(_limite);
      await cache.eliminar(_item);
      expect(await cache.local(_item), isNull);
    });
  });
}
