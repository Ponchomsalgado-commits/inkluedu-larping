const Object _sinCambio = Object();

class Usuario {
  const Usuario({
    required this.id,
    required this.email,
    required this.name,
    required this.role,
    this.avatarId,
    this.bannerId,
    this.lastName,
    this.showcase = const [],
    this.recoveryEmail,
    this.recoveryEmailVerified = false,
  });

  final String id;
  final String email;
  final String name;
  final String role;

  /// Foto y banner elegidos del catálogo (null = sin elegir).
  final String? avatarId;
  final String? bannerId;

  /// Apellidos (puede ser null en usuarios antiguos).
  final String? lastName;

  /// Códigos de las (máx. 3) insignias que el alumno presume en su vitrina.
  final List<String> showcase;

  /// Correo de recuperación ENMASCARADO por el servidor (`ma***@dominio.com`), o null si no hay.
  /// Es privado: solo lo ve su dueño.
  final String? recoveryEmail;

  /// true si ya confirmó el correo de recuperación con el código.
  final bool recoveryEmailVerified;

  /// Nombre(s) y apellidos; solo el nombre si no hay apellidos.
  String get nombreCompleto {
    final l = lastName?.trim() ?? '';
    return l.isEmpty ? name : '$name $l';
  }

  factory Usuario.fromJson(Map<String, dynamic> j) => Usuario(
    id: j['id'].toString(),
    email: (j['email'] ?? '').toString(),
    name: (j['name'] ?? '').toString(),
    role: (j['role'] ?? '').toString(),
    avatarId: j['avatarId'] as String?,
    bannerId: j['bannerId'] as String?,
    lastName: j['lastName'] as String?,
    showcase: [
      for (final c in (j['showcase'] as List? ?? const [])) c.toString(),
    ],
    recoveryEmail: j['recoveryEmail'] as String?,
    recoveryEmailVerified: j['recoveryEmailVerified'] == true,
  );

  Map<String, dynamic> toJson() => {
    'id': id,
    'email': email,
    'name': name,
    'role': role,
    'avatarId': avatarId,
    'bannerId': bannerId,
    'lastName': lastName,
    'showcase': showcase,
    'recoveryEmail': recoveryEmail,
    'recoveryEmailVerified': recoveryEmailVerified,
  };

  /// Para quitar una elección pasa `null` de forma explícita.
  Usuario copyWith({
    String? name,
    Object? avatarId = _sinCambio,
    Object? bannerId = _sinCambio,
    List<String>? showcase,
    Object? recoveryEmail = _sinCambio,
    bool? recoveryEmailVerified,
  }) => Usuario(
    id: id,
    email: email,
    name: name ?? this.name,
    role: role,
    avatarId: identical(avatarId, _sinCambio)
        ? this.avatarId
        : avatarId as String?,
    bannerId: identical(bannerId, _sinCambio)
        ? this.bannerId
        : bannerId as String?,
    lastName: lastName,
    showcase: showcase ?? this.showcase,
    recoveryEmail: identical(recoveryEmail, _sinCambio)
        ? this.recoveryEmail
        : recoveryEmail as String?,
    recoveryEmailVerified: recoveryEmailVerified ?? this.recoveryEmailVerified,
  );
}
