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

  AsignacionResumen conEstado(EstadoAsignacion e) => AsignacionResumen(
    id: id,
    title: title,
    classroomId: classroomId,
    classroomName: classroomName,
    dueDate: dueDate,
    estado: e,
    templateType: templateType,
    templateSkin: templateSkin,
    hasMaterial: hasMaterial,
  );

  factory AsignacionResumen.fromJson(Map<String, dynamic> j) =>
      AsignacionResumen(
        id: j['id'].toString(),
        title: (j['title'] ?? '').toString(),
        classroomId: (j['classroomId'] ?? '').toString(),
        classroomName: (j['classroomName'] ?? '').toString(),
        dueDate: j['dueDate'] == null
            ? null
            : DateTime.tryParse(j['dueDate'].toString()),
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

  factory Opcion.fromJson(Map<String, dynamic> j) => Opcion(
    id: (j['id'] as num).toInt(),
    texto: (j['texto'] ?? '').toString(),
  );
}

class Pregunta {
  const Pregunta({
    required this.id,
    required this.pregunta,
    required this.opciones,
  });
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

enum TipoVisor { pdf, video, audio, imagen, texto, html, enlace, noSoportado }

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

  /// Texto plano por tipo declarado (con o sin `; charset=...`) o, si el
  /// servidor manda un tipo genérico, por extensión `.txt`.
  bool get esTexto {
    final t = contentType.toLowerCase().split(';').first.trim();
    if (t == 'text/plain') return true;
    final generico = t.isEmpty || t == 'application/octet-stream';
    return generico &&
        (name.toLowerCase().endsWith('.txt') ||
            key.toLowerCase().endsWith('.txt'));
  }

  String get _tipoBase => contentType.toLowerCase().split(';').first.trim();

  /// Documento Word ya convertido a HTML por el servidor (fragmento seguro).
  bool get esHtml => _tipoBase == 'text/html';

  /// Enlace web: la `url` sirve un texto con la dirección; `name` es el título.
  bool get esEnlace => _tipoBase == 'text/uri-list';

  /// PDF por tipo declarado o, si el servidor manda un tipo genérico, por extensión.
  bool get esPdf {
    final t = contentType.toLowerCase().split(';').first.trim();
    if (t == 'application/pdf' || t == 'application/x-pdf') return true;
    final generico = t.isEmpty || t == 'application/octet-stream';
    return generico &&
        (name.toLowerCase().endsWith('.pdf') ||
            key.toLowerCase().endsWith('.pdf'));
  }

  /// Qué visor abre este material (una sola decisión, probada).
  TipoVisor get visor {
    if (esPdf) return TipoVisor.pdf;
    if (esVideo) return TipoVisor.video;
    if (esAudio) return TipoVisor.audio;
    if (esImagen) return TipoVisor.imagen;
    if (esTexto) return TipoVisor.texto;
    if (esHtml) return TipoVisor.html;
    if (esEnlace) return TipoVisor.enlace;
    return TipoVisor.noSoportado;
  }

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
          letra: (j['letra'] is num)
              ? (j['letra'] as num).toInt().clamp(14, 40)
              : 20,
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
        .map(
          (d) => (
            questionId: (d as Map)['questionId'].toString(),
            isCorrect: d['isCorrect'] == true,
          ),
        )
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
              .map(
                (p) => Pregunta.fromJson(Map<String, dynamic>.from(p as Map)),
              )
              .toList()
        : <Pregunta>[];
    final att = j['attempt'];
    return AsignacionPlay(
      id: j['id'].toString(),
      title: (j['title'] ?? '').toString(),
      dueDate: j['dueDate'] == null
          ? null
          : DateTime.tryParse(j['dueDate'].toString()),
      templateType: j['templateType'] as String?,
      templateSkin: j['templateSkin'] as String?,
      preguntas: preguntas,
      media: ((j['media'] as List?) ?? const [])
          .map(
            (m) => MaterialItem.fromJson(Map<String, dynamic>.from(m as Map)),
          )
          .toList(),
      instructions: j['instructions'] as String?,
      settings: AjustesLectura.fromJson(j['settings'] as Map?),
      attempt: att is Map
          ? ResultadoIntento.fromJson(Map<String, dynamic>.from(att))
          : null,
    );
  }
}

class Salon {
  const Salon({
    required this.id,
    required this.name,
    required this.type,
    this.memberCount,
  });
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
    awardedAt: j['awardedAt'] == null
        ? null
        : DateTime.tryParse(j['awardedAt'].toString()),
    streakCount: (j['streakCount'] as num?)?.toInt() ?? 1,
  );
}

/// Actividad dentro del detalle de un salón (`GET /classrooms/:id/overview`).
class ActividadSalon {
  const ActividadSalon({
    required this.id,
    required this.title,
    required this.dueDate,
    required this.estado,
    this.hasMaterial = false,
  });
  final String id;
  final String title;
  final DateTime? dueDate;
  final EstadoAsignacion estado;
  final bool hasMaterial;

  factory ActividadSalon.fromJson(Map<String, dynamic> j) => ActividadSalon(
    id: j['id'].toString(),
    title: (j['title'] ?? '').toString(),
    dueDate: j['dueDate'] == null
        ? null
        : DateTime.tryParse(j['dueDate'].toString()),
    estado: estadoDesdeTexto(j['estado'] as String?),
    hasMaterial: j['hasMaterial'] == true,
  );
}

class InsigniaVitrina {
  const InsigniaVitrina({
    required this.code,
    required this.name,
    this.level = 1,
    this.maxLevel = 1,
  });
  final String code;
  final String name;

  /// Nivel del compañero (1 con un backend viejo que no lo manda) y niveles totales de la insignia.
  final int level;
  final int maxLevel;

  factory InsigniaVitrina.fromJson(Map<String, dynamic> j) {
    final max = ((j['maxLevel'] as num?)?.toInt() ?? 1).clamp(1, 99);
    return InsigniaVitrina(
      code: (j['code'] ?? '').toString(),
      name: (j['name'] ?? '').toString(),
      level: ((j['level'] as num?)?.toInt() ?? 1).clamp(1, max),
      maxLevel: max,
    );
  }
}

class CompaneroSalon {
  const CompaneroSalon({
    required this.studentId,
    required this.name,
    this.lastInitial,
    this.avatarId,
    this.isMe = false,
    this.showcase = const [],
  });
  final String studentId;
  final String name;
  final String? lastInitial;
  final String? avatarId;
  final bool isMe;
  final List<InsigniaVitrina> showcase;

  /// «Ana G.» (solo la inicial del apellido).
  String get nombreCorto {
    final i = (lastInitial ?? '').trim();
    return i.isEmpty ? name : '$name $i';
  }

  factory CompaneroSalon.fromJson(Map<String, dynamic> j) => CompaneroSalon(
    studentId: j['studentId'].toString(),
    name: (j['name'] ?? '').toString(),
    lastInitial: j['lastInitial'] as String?,
    avatarId: j['avatarId'] as String?,
    isMe: j['isMe'] == true,
    showcase: ((j['showcase'] as List?) ?? const [])
        .map(
          (e) => InsigniaVitrina.fromJson(Map<String, dynamic>.from(e as Map)),
        )
        .toList(),
  );
}

/// Perfil de un compañero del mismo salón (`GET /classrooms/:id/classmates/:studentId`).
/// Solo lo que el servidor permite ver: nunca correo ni apellido completo.
class PerfilCompanero {
  const PerfilCompanero({
    required this.studentId,
    required this.name,
    this.lastInitial,
    this.avatarId,
    this.bannerId,
    this.showcase = const [],
    this.sharedClassrooms = 1,
  });
  final String studentId;
  final String name;
  final String? lastInitial;
  final String? avatarId;
  final String? bannerId;
  final List<InsigniaVitrina> showcase;

  /// Salones en los que coinciden (incluye el actual).
  final int sharedClassrooms;

  String get nombreCorto {
    final i = (lastInitial ?? '').trim();
    return i.isEmpty ? name : '$name $i';
  }

  factory PerfilCompanero.fromJson(Map<String, dynamic> j) => PerfilCompanero(
    studentId: j['studentId'].toString(),
    name: (j['name'] ?? '').toString(),
    lastInitial: j['lastInitial'] as String?,
    avatarId: j['avatarId'] as String?,
    bannerId: j['bannerId'] as String?,
    showcase: ((j['showcase'] as List?) ?? const [])
        .map(
          (e) => InsigniaVitrina.fromJson(Map<String, dynamic>.from(e as Map)),
        )
        .toList(),
    sharedClassrooms: ((j['sharedClassrooms'] as num?)?.toInt() ?? 1).clamp(
      1,
      9999,
    ),
  );
}

class SalonOverview {
  const SalonOverview({
    required this.id,
    required this.name,
    required this.type,
    required this.teacherName,
    this.teacherLastName,
    this.teacherEmail,
    this.assignments = const [],
    this.classmates = const [],
  });
  final String id;
  final String name;
  final String type;
  final String teacherName;
  final String? teacherLastName;

  /// Solo llega si el profe activó mostrar su correo en este salón.
  final String? teacherEmail;
  final List<ActividadSalon> assignments;
  final List<CompaneroSalon> classmates;

  bool get esIndividual => type == 'INDIVIDUAL';

  /// Nombre completo del profe (nunca correo).
  String get profeNombreCompleto {
    final a = (teacherLastName ?? '').trim();
    return a.isEmpty ? teacherName : '$teacherName $a';
  }

  factory SalonOverview.fromJson(Map<String, dynamic> j) {
    final t = j['teacher'] is Map
        ? Map<String, dynamic>.from(j['teacher'] as Map)
        : const <String, dynamic>{};
    return SalonOverview(
      id: j['id'].toString(),
      name: (j['name'] ?? '').toString(),
      type: (j['type'] ?? '').toString(),
      teacherName: (t['name'] ?? '').toString(),
      teacherLastName: t['lastName'] as String?,
      teacherEmail: (t['email'] is String && (t['email'] as String).trim().isNotEmpty)
          ? (t['email'] as String).trim()
          : null,
      assignments: ((j['assignments'] as List?) ?? const [])
          .map(
            (e) => ActividadSalon.fromJson(Map<String, dynamic>.from(e as Map)),
          )
          .toList(),
      classmates: ((j['classmates'] as List?) ?? const [])
          .map(
            (e) => CompaneroSalon.fromJson(Map<String, dynamic>.from(e as Map)),
          )
          .toList(),
    );
  }
}
