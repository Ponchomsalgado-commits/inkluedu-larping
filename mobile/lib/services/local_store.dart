import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:hive_ce_flutter/hive_flutter.dart';

/// Cajas de Hive CE cifradas (AES). La clave vive en flutter_secure_storage (2.2).
class LocalStore {
  LocalStore._(
    this.progreso,
    this.pendientes,
    this.cache,
    this.ajustes,
    this.vistos,
  );

  final Box progreso; // progreso_minijuego
  final Box pendientes; // envios_pendientes
  final Box cache; // snapshots de asignaciones y bandeja (offline)
  final Box ajustes; // letra, contraste, movimiento
  final Box vistos; // material_vistos (aviso EXPLORADOR pendiente)

  static Future<LocalStore> abrir([FlutterSecureStorage? secure]) async {
    await Hive.initFlutter();
    final s = secure ?? const FlutterSecureStorage();
    var claveB64 = await s.read(key: 'hive_key');
    if (claveB64 == null) {
      claveB64 = base64UrlEncode(Hive.generateSecureKey());
      await s.write(key: 'hive_key', value: claveB64);
    }
    final cipher = HiveAesCipher(base64Url.decode(claveB64));
    Future<Box> abrirCaja(String n) =>
        Hive.openBox(n, encryptionCipher: cipher);
    return LocalStore._(
      await abrirCaja('progreso_minijuego'),
      await abrirCaja('envios_pendientes'),
      await abrirCaja('cache_asignaciones'),
      await abrirCaja('ajustes'),
      await abrirCaja('material_vistos'),
    );
  }
}
