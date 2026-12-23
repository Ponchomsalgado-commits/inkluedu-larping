import '../core/api_client.dart';
import '../core/env.dart';

/// Una insignia del catálogo, ganada o no (`GET /students/me/badges/all`).
class Logro {
  const Logro({
    required this.code,
    required this.name,
    required this.description,
    required this.howTo,
    required this.earned,
    this.awardedAt,
    this.streakCount = 1,
    int? level,
    this.maxLevel = 1,
    this.nextTarget,
  }) : level = level ?? (earned ? 1 : 0);

  final String code;
  final String name;
  final String description;

  /// Frase corta de cómo se gana («Completa tu primera actividad»).
  final String howTo;
  final bool earned;
  final DateTime? awardedAt;

  /// Contador actual del alumno para esta insignia (puede bajar si se rompe una racha; el nivel no).
  final int streakCount;

  /// Nivel alcanzado: 0 si todavía no la gana. Con un backend viejo (sin el campo) es 1 si está ganada.
  final int level;

  /// Cuántos niveles tiene (1 = se gana una sola vez).
  final int maxLevel;

  /// Umbral del siguiente nivel; `null` en el nivel máximo.
  final int? nextTarget;

  /// Insignia con varios niveles (solo estas muestran numeral y barra de progreso).
  bool get tieneNiveles => maxLevel > 1;

  /// Alias de [nivelMostrado].
  int get nivel => nivelMostrado;

  /// Nivel listo para mostrar: 0 si no está ganada; si lo está, entre 1 y `maxLevel`.
  int get nivelMostrado => earned ? level.clamp(1, maxLevel) : 0;

  /// Avance hacia el siguiente nivel (0..1), o `null` si ya está en el máximo o no hay umbral.
  /// Nunca divide entre cero.
  double? get progresoSiguiente {
    final meta = nextTarget;
    if (meta == null || meta <= 0) return null;
    return (streakCount / meta).clamp(0.0, 1.0);
  }

  /// «3 de 5» hacia el siguiente nivel; `null` en el nivel máximo.
  String? get textoProgreso {
    final meta = nextTarget;
    if (meta == null || meta <= 0) return null;
    return '${streakCount.clamp(0, meta)} de $meta';
  }

  factory Logro.fromJson(Map<String, dynamic> j) {
    final earned = j['earned'] == true;
    final maxLevel = ((j['maxLevel'] as num?)?.toInt() ?? 1).clamp(1, 99);
    var level = (j['level'] as num?)?.toInt() ?? (earned ? 1 : 0);
    level = level.clamp(0, maxLevel);
    if (earned && level < 1) level = 1;
    final next = (j['nextTarget'] as num?)?.toInt();
    return Logro(
      code: (j['code'] ?? '').toString(),
      name: (j['name'] ?? '').toString(),
      description: (j['description'] ?? '').toString(),
      howTo: (j['howTo'] ?? '').toString(),
      earned: earned,
      awardedAt: j['awardedAt'] == null
          ? null
          : DateTime.tryParse(j['awardedAt'].toString()),
      streakCount: (j['streakCount'] as num?)?.toInt() ?? 1,
      level: level,
      maxLevel: maxLevel,
      nextTarget: level >= maxLevel ? null : next,
    );
  }
}

/// Logros y vitrina del alumno (Ronda 3).
class LogrosService {
  LogrosService(this._api);
  final ApiClient _api;

  /// Máximo de insignias en la vitrina.
  static const maxVitrina = 3;

  Future<List<Logro>> todas() async {
    final res = await _api.dio.get('$apiPrefix/students/me/badges/all');
    return [
      for (final e in res.data as List)
        Logro.fromJson(Map<String, dynamic>.from(e as Map)),
    ];
  }

  /// `PUT /profile/me {showcase}`. Devuelve la vitrina que confirma el servidor.
  Future<List<String>> guardarVitrina(List<String> codigos) async {
    final res = await _api.dio.put(
      '$apiPrefix/profile/me',
      data: {'showcase': codigos},
    );
    final d = res.data;
    if (d is Map && d['showcase'] is List) {
      return [for (final c in d['showcase'] as List) c.toString()];
    }
    return codigos;
  }
}
