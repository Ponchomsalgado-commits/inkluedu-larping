/// Modelos alineados con CONTRATO-API.md (camelCase).
/// IDs de opción: int. IDs de pregunta: String.
enum EstadoAsignacion { pendiente, completada, atrasada }

EstadoAsignacion estadoDesdeTexto(String? s) {
  switch (s) {
    case 'completada':
      return EstadoAsignacion.completada;
    case 'atrasada':
      return EstadoAsignacion.atrasada;
    default:
      return EstadoAsignacion.pendiente;
  }
}

class AsignacionResumen {
  const AsignacionResumen({
    required this.id,
    required this.title,
    required this.classroomId,
    required this.classroomName,
    required this.dueDate,
    required this.estado,
    this.templateType,
    this.templateSkin,
    this.hasMaterial = false,
  });

  final String id;
  final String title;
  final String classroomId;
  final String classroomName;
  final DateTime? dueDate;
  final EstadoAsignacion estado;
  final String? templateType;
  final String? templateSkin;
  final bool hasMaterial;

  factory AsignacionResumen.fromJson(Map<String, dynamic> j) =>
      AsignacionResumen(
        id: j['id'].toString(),
        title: (j['title'] ?? '').toString(),
        classroomId: (j['classroomId'] ?? '').toString(),
        classroomName: (j['classroomName'] ?? '').toString(),
        dueDate: j['dueDate'] == null ? null : DateTime.tryParse(j['dueDate'].toString()),
        estado: estadoDesdeTexto(j['estado'] as String?),
        templateType: j['templateType'] as String?,
        templateSkin: j['templateSkin'] as String?,
        hasMaterial: j['hasMaterial'] == true,
      );
}

class Opcion {
  const Opcion({required this.id, required this.texto});
  final int id;
  final String texto;

  factory Opcion.fromJson(Map<String, dynamic> j) =>
      Opcion(id: (j['id'] as num).toInt(), texto: (j['texto'] ?? '').toString());
}

class Pregunta {
  const Pregunta({required this.id, required this.pregunta, required this.opciones});
  final String id;
  final String pregunta;
  final List<Opcion> opciones;

  factory Pregunta.fromJson(Map<String, dynamic> j) => Pregunta(
        id: j['id'].toString(),
        pregunta: (j['pregunta'] ?? '').toString(),
        opciones: ((j['opciones'] as List?) ?? const [])
            .map((o) => Opcion.fromJson(Map<String, dynamic>.from(o as Map)))
            .toList(),
      );
}

class MaterialItem {
  const MaterialItem({
    required this.key,
    required this.name,
    required this.contentType,
    required this.url,
  });
  final String key;
  final String name;
  final String contentType;
  final String url;

  bool get esVideo => contentType.startsWith('video/');
  bool get esAudio => contentType.startsWith('audio/');
  bool get esImagen => contentType.startsWith('image/');
  bool get esTexto => contentType == 'text/plain';
  bool get esPdf => contentType == 'application/pdf';

  factory MaterialItem.fromJson(Map<String, dynamic> j) => MaterialItem(
        key: j['key'].toString(),
        name: (j['name'] ?? '').toString(),
        contentType: (j['contentType'] ?? '').toString(),
        url: (j['url'] ?? '').toString(),
      );
}

class AjustesLectura {
  const AjustesLectura({this.letra = 20, this.espaciado = false});
  final int letra;
  final bool espaciado;

  factory AjustesLectura.fromJson(Map? j) => j == null
      ? const AjustesLectura()
      : AjustesLectura(
          letra: (j['letra'] is num) ? (j['letra'] as num).toInt().clamp(14, 40) : 20,
          espaciado: j['espaciado'] == true,
        );
}

class ResultadoIntento {
  const ResultadoIntento({
    required this.score,
    required this.total,
    required this.late,
    this.detalle = const [],
  });
  final int score;
  final int total;
  final bool late;
  final List<({String questionId, bool isCorrect})> detalle;

  factory ResultadoIntento.fromJson(Map<String, dynamic> j) => ResultadoIntento(
        score: (j['score'] as num).toInt(),
        total: (j['total'] as num).toInt(),
        late: j['late'] == true,
        detalle: ((j['detalle'] as List?) ?? const [])
            .map((d) => (
                  questionId: (d as Map)['questionId'].toString(),
                  isCorrect: d['isCorrect'] == true,
                ))
            .toList(),
      );
}

class AsignacionPlay {
  const AsignacionPlay({
    required this.id,
    required this.title,
    required this.dueDate,
    required this.templateType,
    required this.templateSkin,
    required this.preguntas,
    required this.media,
    required this.instructions,
    required this.settings,
    required this.attempt,
  });

  final String id;
  final String title;
  final DateTime? dueDate;
  final String? templateType;
  final String? templateSkin;
  final List<Pregunta> preguntas;
  final List<MaterialItem> media;
  final String? instructions;
  final AjustesLectura settings;
  final ResultadoIntento? attempt;

  bool get tieneMinijuego => templateType != null && preguntas.isNotEmpty;

  factory AsignacionPlay.fromJson(Map<String, dynamic> j) {
    final snap = j['contentSnapshot'];
    final preguntas = snap is Map
        ? ((snap['preguntas'] as List?) ?? const [])
            .map((p) => Pregunta.fromJson(Map<String, dynamic>.from(p as Map)))
            .toList()
        : <Pregunta>[];
    final att = j['attempt'];
    return AsignacionPlay(
      id: j['id'].toString(),
      title: (j['title'] ?? '').toString(),
      dueDate: j['dueDate'] == null ? null : DateTime.tryParse(j['dueDate'].toString()),
      templateType: j['templateType'] as String?,
      templateSkin: j['templateSkin'] as String?,
      preguntas: preguntas,
      media: ((j['media'] as List?) ?? const [])
          .map((m) => MaterialItem.fromJson(Map<String, dynamic>.from(m as Map)))
          .toList(),
      instructions: j['instructions'] as String?,
      settings: AjustesLectura.fromJson(j['settings'] as Map?),
      attempt: att is Map ? ResultadoIntento.fromJson(Map<String, dynamic>.from(att)) : null,
    );
  }
}

class Salon {
  const Salon({required this.id, required this.name, required this.type, this.memberCount});
  final String id;
  final String name;
  final String type;
  final int? memberCount;

  factory Salon.fromJson(Map<String, dynamic> j) => Salon(
        id: j['id'].toString(),
        name: (j['name'] ?? '').toString(),
        type: (j['type'] ?? '').toString(),
        memberCount: (j['memberCount'] as num?)?.toInt(),
      );
}

class BadgeAlumno {
  const BadgeAlumno({
    required this.code,
    required this.name,
    required this.description,
    this.awardedAt,
    this.streakCount = 1,
  });
  final String code;
  final String name;
  final String description;
  final DateTime? awardedAt;
  final int streakCount;

  factory BadgeAlumno.fromJson(Map<String, dynamic> j) => BadgeAlumno(
        code: (j['code'] ?? '').toString(),
        name: (j['name'] ?? '').toString(),
        description: (j['description'] ?? '').toString(),
        awardedAt: j['awardedAt'] == null ? null : DateTime.tryParse(j['awardedAt'].toString()),
        streakCount: (j['streakCount'] as num?)?.toInt() ?? 1,
      );
}
