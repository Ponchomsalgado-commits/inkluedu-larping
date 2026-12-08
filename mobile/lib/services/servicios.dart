import 'package:flutter/foundation.dart';

import '../core/api_client.dart';
import 'ajustes_controller.dart';
import 'api_services.dart';
import 'auth_service.dart';
import 'cola_envios.dart';
import 'local_store.dart';
import 'material_cache.dart';
import 'voz.dart';

/// Contenedor simple de servicios de la app (se inicializa en main).
class Servicios {
  Servicios._(
    this.api,
    this.store,
    this.auth,
    this.cola,
    this.ajustes,
    this.asignaciones,
    this.salones,
    this.badges,
    this.material,
    this.perfil, {
    Voz? voz,
  }) : voz = voz ?? VozTts.instancia;

  final ApiClient api;
  final LocalStore store;
  final AuthService auth;
  final ColaEnvios cola;
  final AjustesController ajustes;
  final AsignacionService asignaciones;
  final SalonService salones;
  final BadgeService badges;
  final MaterialCache material;
  final PerfilService perfil;
  final Voz voz;

  static late Servicios I;

  /// Solo para pruebas: arma el contenedor con piezas falsas y lo deja en [I].
  @visibleForTesting
  factory Servicios.paraPruebas({
    required ApiClient api,
    required LocalStore store,
    required AuthService auth,
    required ColaEnvios cola,
    required MaterialCache material,
  }) {
    final s = Servicios._(
      api,
      store,
      auth,
      cola,
      AjustesController(),
      AsignacionService(api, store.cache),
      SalonService(api, store.cache),
      BadgeService(api),
      material,
      PerfilService(api, store.cache, auth),
      voz: _VozSilenciosa(),
    );
    I = s;
    return s;
  }

  static Future<Servicios> iniciar() async {
    final api = ApiClient.instance;
    final store = await LocalStore.abrir();
    final auth = AuthService(api);
    final s = Servicios._(
      api,
      store,
      auth,
      ColaEnvios(
        progreso: store.progreso,
        pendientes: store.pendientes,
        dio: api.dio,
        vistos: store.vistos,
      ),
      AjustesController(store.ajustes),
      AsignacionService(api, store.cache),
      SalonService(api, store.cache),
      BadgeService(api),
      MaterialCache(api.crearDioPlano()),
      PerfilService(api, store.cache, auth),
    );
    I = s;
    await s.auth.restaurar();
    s.material.purgar();
    api.sesionExpirada.listen((_) => s.auth.cerrarLocal());
    return s;
  }
}

/// Voz de pruebas: no toca el plugin de texto a voz (que no existe en `flutter test`).
class _VozSilenciosa implements Voz {
  @override
  Future<void> detener() async {}
  @override
  Future<void> hablar(String texto) async {}
  @override
  Future<void> ponerVelocidad(double v) async {}
}
