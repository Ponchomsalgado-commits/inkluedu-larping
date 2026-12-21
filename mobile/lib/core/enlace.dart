/// Valida la dirección de un material tipo enlace: solo http/https con host.
/// Rechaza javascript:, file:, data:, intent:, etc. Devuelve null si no sirve.
Uri? urlWebSegura(String? texto) {
  if (texto == null) return null;
  // Formato text/uri-list: ignora líneas vacías y comentarios (#).
  final linea = texto
      .split(RegExp(r'[\r\n]+'))
      .map((l) => l.trim().replaceFirst('\uFEFF', ''))
      .firstWhere((l) => l.isNotEmpty && !l.startsWith('#'), orElse: () => '');
  if (linea.isEmpty) return null;
  final u = Uri.tryParse(linea);
  if (u == null || !u.hasScheme || u.host.isEmpty) return null;
  final esquema = u.scheme.toLowerCase();
  if (esquema != 'http' && esquema != 'https') return null;
  return u;
}
