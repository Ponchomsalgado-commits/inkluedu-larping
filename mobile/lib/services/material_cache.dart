import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import '../models/asignacion.dart';

/// Descarga el material a la carpeta de la app para verlo sin red (5.7).
/// Usa un Dio plano: las URLs firmadas no deben recibir el Bearer de la API.
///
/// En web (Chrome) no existe carpeta de la app (`path_provider` no tiene
/// implementación web): no hay caché, el material se lee directo por red con
/// [bytes] y los visores de video/audio/imagen usan la URL. Sirve para probar
/// en el navegador; NO prueba la ruta con caché que usa el dispositivo real.
class MaterialCache {
  // ignore: prefer_initializing_formals (un parámetro con nombre no puede ser privado)
  MaterialCache(this._dio, {bool esWeb = kIsWeb}) : _esWeb = esWeb;
  final Dio _dio;
  final bool _esWeb;

  /// Contenido completo del material. En el dispositivo pasa por la caché
  /// (funciona sin red si ya estaba descargado); en web lo pide por red.
  Future<Uint8List> bytes(MaterialItem m) async {
    if (_esWeb) {
      final r = await _dio.get<List<int>>(
        m.url,
        options: Options(responseType: ResponseType.bytes),
      );
      return Uint8List.fromList(r.data ?? const <int>[]);
    }
    return (await descargar(m)).readAsBytes();
  }

  static const maxBytes = 300 * 1024 * 1024;
  static const maxDias = 30;

  Future<Directory> _dir() async {
    final base = await getApplicationSupportDirectory();
    final d = Directory(p.join(base.path, 'material'));
    if (!await d.exists()) await d.create(recursive: true);
    return d;
  }

  String _nombre(MaterialItem m) =>
      m.key.replaceAll(RegExp(r'[^A-Za-z0-9._-]'), '_');

  Future<File?> local(MaterialItem m) async {
    if (_esWeb) return null; // sin sistema de archivos en el navegador
    final f = File(p.join((await _dir()).path, _nombre(m)));
    return await f.exists() ? f : null;
  }

  final Map<String, Future<File>> _enCurso = {};

  /// Descarga (si no existe) y devuelve el archivo. Varias llamadas a la vez
  /// por el mismo material comparten UNA sola descarga.
  Future<File> descargar(MaterialItem m, {void Function(double)? progreso}) {
    if (_esWeb) {
      return Future.error(UnsupportedError('Sin carpeta local en web: usa bytes() o la URL'));
    }
    final k = _nombre(m);
    // Ojo: el callback de whenComplete NO debe devolver el valor de remove():
    // devolvería este mismo Future y whenComplete se esperaría a sí mismo
    // (la descarga termina pero la llamada nunca vuelve).
    return _enCurso[k] ??= _descargar(m, progreso).whenComplete(() {
      _enCurso.remove(k);
    });
  }

  Future<File> _descargar(
    MaterialItem m,
    void Function(double)? progreso,
  ) async {
    final ya = await local(m);
    if (ya != null) return ya;
    final destino = p.join((await _dir()).path, _nombre(m));
    final tmp = '$destino.part';
    try {
      await _dio.download(
        m.url,
        tmp,
        onReceiveProgress: (r, t) {
          if (t > 0) progreso?.call(r / t);
        },
      );
      return await File(tmp).rename(destino);
    } catch (_) {
      try {
        await File(tmp).delete();
      } catch (_) {}
      rethrow;
    }
  }

  /// Borra la copia local (p. ej. si quedó dañada) para volver a descargarla.
  Future<void> eliminar(MaterialItem m) async {
    try {
      await File(p.join((await _dir()).path, _nombre(m))).delete();
    } catch (_) {}
  }

  /// Purga por antigüedad y por tamaño máximo (los más viejos primero).
  Future<void> purgar() async {
    if (_esWeb) return;
    try {
      final d = await _dir();
      final archivos = (await d.list().toList()).whereType<File>().toList();
      final limite = DateTime.now().subtract(const Duration(days: maxDias));
      final vivos = <File>[];
      for (final f in archivos) {
        if ((await f.lastModified()).isBefore(limite) ||
            f.path.endsWith('.part')) {
          await f.delete();
        } else {
          vivos.add(f);
        }
      }
      vivos.sort(
        (a, b) => a.lastModifiedSync().compareTo(b.lastModifiedSync()),
      );
      var total = vivos.fold<int>(0, (s, f) => s + f.lengthSync());
      for (final f in vivos) {
        if (total <= maxBytes) break;
        total -= f.lengthSync();
        await f.delete();
      }
    } catch (_) {}
  }
}
