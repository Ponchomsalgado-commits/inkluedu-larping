const Object _sinCambio = Object();

class Usuario {
  const Usuario({
    required this.id,
    required this.email,
    required this.name,
    required this.role,
    this.avatarId,
    this.bannerId,
  });

  final String id;
  final String email;
  final String name;
  final String role;

  /// Foto y banner elegidos del catálogo (null = sin elegir).
  final String? avatarId;
  final String? bannerId;

  factory Usuario.fromJson(Map<String, dynamic> j) => Usuario(
        id: j['id'].toString(),
        email: (j['email'] ?? '').toString(),
        name: (j['name'] ?? '').toString(),
        role: (j['role'] ?? '').toString(),
        avatarId: j['avatarId'] as String?,
        bannerId: j['bannerId'] as String?,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'email': email,
        'name': name,
        'role': role,
        'avatarId': avatarId,
        'bannerId': bannerId,
      };

  /// Para quitar una elección pasa `null` de forma explícita.
  Usuario copyWith({
    String? name,
    Object? avatarId = _sinCambio,
    Object? bannerId = _sinCambio,
  }) =>
      Usuario(
        id: id,
        email: email,
        name: name ?? this.name,
        role: role,
        avatarId: identical(avatarId, _sinCambio) ? this.avatarId : avatarId as String?,
        bannerId: identical(bannerId, _sinCambio) ? this.bannerId : bannerId as String?,
      );
}
