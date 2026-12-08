import 'dart:io';

import 'package:dio/dio.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import '../models/asignacion.dart';

/// Descarga el material a la carpeta de la app para verlo sin red (5.7).
/// Usa un Dio plano: las URLs firmadas no deben recibir el Bearer de la API.
class MaterialCache {
  MaterialCache(this._dio);
  final Dio _dio;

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
    final f = File(p.join((await _dir()).path, _nombre(m)));
    return await f.exists() ? f : null;
  }

  final Map<String, Future<File>> _enCurso = {};

  /// Descarga (si no existe) y devuelve el archivo. Varias llamadas a la vez
  /// por el mismo material comparten UNA sola descarga.
  Future<File> descargar(MaterialItem m, {void Function(double)? progreso}) {
    final k = _nombre(m);
    return _enCurso[k] ??= _descargar(
      m,
      progreso,
    ).whenComplete(() => _enCurso.remove(k));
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
