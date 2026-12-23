/// Validación de nombres y apellidos al crear una cuenta.
///
/// Se aceptan letras de cualquier idioma (con acentos, ñ, ü…), espacios entre
/// palabras, guion y apóstrofo (María-José, O'Brien). No se aceptan números ni
/// otros caracteres especiales.
final RegExp _nombrePropio = RegExp(
  r"^\p{L}[\p{L}\p{M}]*(?:[ '\-]\p{L}[\p{L}\p{M}]*)*$",
  unicode: true,
);

/// Devuelve el aviso para el usuario, o `null` si el texto es válido.
/// [campo] va en singular y minúscula: «nombre», «apellido».
String? validarNombrePropio(
  String? valor, {
  required String vacio,
  required String campo,
}) {
  final v = valor?.trim() ?? '';
  if (v.isEmpty) return vacio;
  if (!_nombrePropio.hasMatch(v)) {
    return 'El $campo solo puede llevar letras. No uses números ni caracteres especiales.';
  }
  return null;
}
