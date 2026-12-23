import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:hive_ce/hive.dart';

import '../core/api_client.dart';
import '../core/env.dart';
import '../models/asignacion.dart';
import '../models/usuario.dart';
import 'auth_service.dart';

/// Resultado con indicador de datos guardados (sin red).
class ConCache<T> {
  const ConCache(this.datos, {this.desdeCache = false});
  final T datos;
  final bool desdeCache;
}

class AsignacionService {
  AsignacionService(this._api, this._cache);
  final ApiClient _api;
  final Box _cache;

  Future<ConCache<List<AsignacionResumen>>> bandeja(String studentId) async {
    final clave = '${studentId}_bandeja';
    try {
      final res = await _api.dio.get('$apiPrefix/assignments/me');
      await _cache.put(clave, jsonEncode(res.data));
      return ConCache(_parseLista(res.data));
    } on DioException catch (e) {
      final guardado = _cache.get(clave);
      if (e.response == null && guardado is String) {
        return ConCache(_parseLista(jsonDecode(guardado)), desdeCache: true);
      }
      rethrow;
    }
  }

  List<AsignacionResumen> _parseLista(dynamic data) => (data as List)
      .map(
        (e) => AsignacionResumen.fromJson(Map<String, dynamic>.from(e as Map)),
      )
      .toList();

  /// El snapshot nunca cambia: se guarda por id para usarlo sin red.
  /// Si hay red se pide siempre (URLs firmadas nuevas y `attempt` al día).
  Future<ConCache<AsignacionPlay>> play(String studentId, String id) async {
    final clave = '${studentId}_play_$id';
    try {
      final res = await _api.dio.get('$apiPrefix/assignments/$id/play');
      await _cache.put(clave, jsonEncode(res.data));
      return ConCache(
        AsignacionPlay.fromJson(Map<String, dynamic>.from(res.data as Map)),
      );
    } on DioException catch (e) {
      final guardado = _cache.get(clave);
      if (e.response == null && guardado is String) {
        return ConCache(
          AsignacionPlay.fromJson(
            Map<String, dynamic>.from(jsonDecode(guardado) as Map),
          ),
          desdeCache: true,
        );
      }
      rethrow;
    }
  }
}

class SalonService {
  SalonService(this._api, [this._cache]);
  final ApiClient _api;
  final Box? _cache;

  /// Detalle del salón para el alumno; sin red usa el último guardado.
  Future<ConCache<SalonOverview>> overview(String studentId, String id) async {
    final clave = '${studentId}_overview_$id';
    try {
      final res = await _api.dio.get('$apiPrefix/classrooms/$id/overview');
      await _cache?.put(clave, jsonEncode(res.data));
      return ConCache(
        SalonOverview.fromJson(Map<String, dynamic>.from(res.data as Map)),
      );
    } on DioException catch (e) {
      final guardado = _cache?.get(clave);
      if (e.response == null && guardado is String) {
        return ConCache(
          SalonOverview.fromJson(
            Map<String, dynamic>.from(jsonDecode(guardado) as Map),
          ),
          desdeCache: true,
        );
      }
      rethrow;
    }
  }

  /// Perfil de un compañero del salón. Sin caché: es una consulta puntual y siempre fresca.
  Future<PerfilCompanero> perfilCompanero(
    String salonId,
    String studentId,
  ) async {
    final res = await _api.dio.get(
      '$apiPrefix/classrooms/$salonId/classmates/$studentId',
    );
    return PerfilCompanero.fromJson(Map<String, dynamic>.from(res.data as Map));
  }

  /// Sale del salón (solo borra la pertenencia; las entregas se conservan).
  Future<void> salir(String studentId, String id) async {
    await _api.dio.delete('$apiPrefix/classrooms/$id/membership');
    await _cache?.delete('${studentId}_overview_$id');
  }

  Future<List<Salon>> misSalones() async {
    final res = await _api.dio.get('$apiPrefix/classrooms/mine');
    return (res.data as List)
        .map((e) => Salon.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }

  Future<Salon> unirse(String codigo) async {
    final res = await _api.dio.post(
      '$apiPrefix/classrooms/join',
      data: {'joinCode': codigo.trim().toUpperCase()},
    );
    return Salon.fromJson(Map<String, dynamic>.from(res.data as Map));
  }
}

class BadgeService {
  BadgeService(this._api);
  final ApiClient _api;

  Future<List<BadgeAlumno>> misBadges() async {
    final res = await _api.dio.get('$apiPrefix/students/me/badges');
    return (res.data as List)
        .map((e) => BadgeAlumno.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }
}

/// URL pública de una imagen del catálogo de perfil.
String urlPerfil(String id, [num? version]) {
  final v = version == null
      ? ''
      : '?v=${version == version.toInt() ? version.toInt() : version}';
  return '$apiUrl$apiPrefix/profile/assets/$id$v';
}

class ItemCatalogo {
  const ItemCatalogo({
    required this.id,
    required this.kind,
    required this.label,
    required this.available,
    this.version,
  });
  final String id;
  final String kind;
  final String label;
  final bool available;
  final num? version;

  factory ItemCatalogo.fromJson(Map<String, dynamic> j) => ItemCatalogo(
    id: j['id'].toString(),
    kind: (j['kind'] ?? '').toString(),
    label: (j['label'] ?? '').toString(),
    available: j['available'] == true,
    version: j['version'] as num?,
  );

  /// Número del espacio (avatar-05 -> 5).
  int get numero =>
      int.tryParse(RegExp(r'(\d+)$').firstMatch(id)?.group(1) ?? '') ?? 0;
}

class Catalogo {
  const Catalogo({required this.avatars, required this.banners});
  final List<ItemCatalogo> avatars;
  final List<ItemCatalogo> banners;

  bool get hayDisponibles =>
      avatars.any((e) => e.available) || banners.any((e) => e.available);

  factory Catalogo.fromJson(Map<String, dynamic> j) {
    List<ItemCatalogo> lista(dynamic l) => ((l as List?) ?? const [])
        .map((e) => ItemCatalogo.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
    return Catalogo(avatars: lista(j['avatars']), banners: lista(j['banners']));
  }
}

class PerfilService {
  PerfilService(this._api, this._cache, this._auth);
  final ApiClient _api;
  final Box _cache;
  final AuthService _auth;

  static const _claveCatalogo = 'perfil_catalogo';

  /// Catálogo de fotos y banners; sin red usa el último guardado.
  Future<ConCache<Catalogo>> catalogo() async {
    try {
      final res = await _api.dio.get('$apiPrefix/profile/catalog');
      await _cache.put(_claveCatalogo, jsonEncode(res.data));
      return ConCache(
        Catalogo.fromJson(Map<String, dynamic>.from(res.data as Map)),
      );
    } on DioException catch (e) {
      final guardado = _cache.get(_claveCatalogo);
      if (e.response == null && guardado is String) {
        return ConCache(
          Catalogo.fromJson(
            Map<String, dynamic>.from(jsonDecode(guardado) as Map),
          ),
          desdeCache: true,
        );
      }
      rethrow;
    }
  }

  /// Guarda la elección. Para quitarla usa `quitarAvatar` / `quitarBanner`.
  Future<Usuario> elegir({
    String? avatarId,
    String? bannerId,
    bool quitarAvatar = false,
    bool quitarBanner = false,
  }) async {
    final body = <String, dynamic>{
      if (avatarId != null || quitarAvatar) 'avatarId': avatarId,
      if (bannerId != null || quitarBanner) 'bannerId': bannerId,
    };
    final res = await _api.dio.put('$apiPrefix/profile/me', data: body);
    final nuevo = Usuario.fromJson(Map<String, dynamic>.from(res.data as Map));
    final actual = _auth.usuario.value;
    final u = actual == null
        ? nuevo
        : actual.copyWith(avatarId: nuevo.avatarId, bannerId: nuevo.bannerId);
    await _api.tokens.guardarUsuario(u);
    _auth.usuario.value = u;
    return u;
  }
}
