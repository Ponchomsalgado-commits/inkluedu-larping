import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/models/asignacion.dart';
import 'package:inkluedu_mobile/services/material_cache.dart';

/// Servidor simulado: devuelve siempre estos bytes y cuenta las peticiones.
class _Adaptador implements HttpClientAdapter {
  _Adaptador(this.cuerpo);
  final List<int> cuerpo;
  int peticiones = 0;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    peticiones++;
    return ResponseBody.fromBytes(cuerpo, 200);
  }

  @override
  void close({bool force = false}) {}
}

const _item = MaterialItem(
  key: 'k/doc.html',
  name: 'Guia.docx',
  contentType: 'text/html',
  url: 'http://localhost:8333/inkluedu-material/doc.html?firma=1',
);

void main() {
  // En el navegador no hay carpeta de la app (path_provider no tiene
  // implementación web): la caché debe leer por red sin tocar el disco.
  group('MaterialCache en web', () {
    test('bytes() lee el contenido por red', () async {
      final texto = '<h1>Guía ñandú</h1>';
      final a = _Adaptador(utf8.encode(texto));
      final cache = MaterialCache(Dio()..httpClientAdapter = a, esWeb: true);

      final b = await cache.bytes(_item);

      expect(utf8.decode(b), texto);
      expect(a.peticiones, 1);
    });

    test('local() es null y no toca el sistema de archivos', () async {
      final cache = MaterialCache(Dio()..httpClientAdapter = _Adaptador([]), esWeb: true);
      expect(await cache.local(_item), isNull);
    });

    test('descargar() falla rápido con un error claro (los visores lo ignoran)', () async {
      final cache = MaterialCache(Dio()..httpClientAdapter = _Adaptador([]), esWeb: true);
      await expectLater(cache.descargar(_item), throwsA(isA<UnsupportedError>()));
    });

    test('purgar() no hace nada ni falla', () async {
      final cache = MaterialCache(Dio()..httpClientAdapter = _Adaptador([]), esWeb: true);
      await cache.purgar();
    });
  });
}
