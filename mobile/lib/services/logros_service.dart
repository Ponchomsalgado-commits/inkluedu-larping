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
  });

  final String code;
  final String name;
  final String description;

  /// Frase corta de cómo se gana («Completa tu primera actividad»).
  final String howTo;
  final bool earned;
  final DateTime? awardedAt;
  final int streakCount;

  factory Logro.fromJson(Map<String, dynamic> j) => Logro(
    code: (j['code'] ?? '').toString(),
    name: (j['name'] ?? '').toString(),
    description: (j['description'] ?? '').toString(),
    howTo: (j['howTo'] ?? '').toString(),
    earned: j['earned'] == true,
    awardedAt: j['awardedAt'] == null
        ? null
        : DateTime.tryParse(j['awardedAt'].toString()),
    streakCount: (j['streakCount'] as num?)?.toInt() ?? 1,
  );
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
