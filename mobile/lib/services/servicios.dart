import 'package:flutter/foundation.dart';

import '../core/api_client.dart';
import 'ajustes_controller.dart';
import 'api_services.dart';
import 'auth_service.dart';
import 'cola_envios.dart';
import 'local_store.dart';
import 'material_cache.dart';
import 'avisos/aviso_tarea_cercana.dart';
import 'avisos/avisos_insignias.dart';
import 'avisos/controlador_avisos.dart';
import 'avisos/notificador_plugin.dart';
import 'avisos/recordatorios.dart';
import 'voz.dart';
import '../models/asignacion.dart';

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

  // --- Avisos y recordatorios (ticket E) ---
  final ControladorAvisos avisos = ControladorAvisos();
  late RecordatoriosService recordatorios;
  late AvisosInsignias insignias;
  late SeguimientoTareaCercana seguimiento;

  /// Payload de una notificación tocada antes de que la interfaz estuviera lista.
  String? toquePendiente;

  /// Ids de actividades con respuesta ya hecha en este teléfono (en cola o enviada).
  Set<String> hechasLocalDe(String usuarioId) => {
    ...cola.pendientesDe(usuarioId).map((e) => e.assignmentId),
    ...cola.enviadosDe(usuarioId).map((e) => e.assignmentId),
  };

  void _armarAvisos(NotificadorLocal notificador) {
    final caja = store.cache;
    recordatorios = RecordatoriosService(notificador: notificador, caja: caja);
    insignias = AvisosInsignias(
      api: api,
      caja: caja,
      controlador: avisos,
      activo: () => ajustes.avisoInsignia,
    );
    seguimiento = SeguimientoTareaCercana(
      controlador: avisos,
      activo: () => ajustes.avisoTareaCercana,
      huella: () {
        final u = auth.usuario.value;
        return '${ajustes.cambios}|${u?.avatarId}|${u?.bannerId}|${u?.showcase.join(',')}';
      },
      cargar: () async {
        final u = auth.usuario.value;
        if (u == null) return const [];
        return (await asignaciones.bandeja(u.id)).datos;
      },
      hechasLocal: () {
        final u = auth.usuario.value;
        return u == null ? <String>{} : hechasLocalDe(u.id);
      },
    );
    // Al cerrar sesión (o cambiar de usuario) se cancela todo lo del anterior.
    String? previo = auth.usuario.value?.id;
    auth.usuario.addListener(() {
      final ahora = auth.usuario.value?.id;
      if (ahora == previo) return;
      final viejo = previo;
      previo = ahora;
      if (viejo != null) recordatorios.cancelarTodoDe(viejo);
      avisos.limpiar();
      seguimiento.reiniciar();
    });
  }

  /// Llamar tras cada carga de la bandeja: reconcilia los recordatorios.
  Future<void> alCargarBandeja(String usuarioId, List<AsignacionResumen> lista) =>
      recordatorios.alCargarAsignaciones(
        usuarioId: usuarioId,
        asignaciones: lista,
        activo: ajustes.recordatorio24h,
        hechasLocal: hechasLocalDe(usuarioId),
      );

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
    s._armarAvisos(NotificadorNulo());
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
    final notificador = NotificadorPlugin();
    s._armarAvisos(notificador);
    I = s;
    try {
      await notificador.iniciar((p) {
        final f = s.recordatorios.alTocar;
        if (f == null) {
          s.toquePendiente = p; // la app abrió por la notificación: main lo recoge
        } else {
          f(p);
        }
      });
    } catch (_) {}
    await s.auth.restaurar();
    s.seguimiento.reiniciar();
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
