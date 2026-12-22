import 'package:html/dom.dart' show Element, Text;
import 'package:html/parser.dart' as html_parser;

/// Parte un HTML grande en bloques de tamaño acotado para mostrarlos con una
/// lista perezosa (solo se construye lo que se ve). Dart puro: se puede
/// ejecutar en un isolate.
///
/// Un bloque se cierra al llegar a [maxElementos] elementos de primer nivel o a
/// [maxCaracteres] (las imágenes incrustadas pesan mucho). Un elemento nunca
/// se parte: si uno solo supera el tope, forma su propio bloque.
List<String> dividirHtmlEnBloques(
  String html, {
  int maxElementos = 40,
  int maxCaracteres = 120000,
}) {
  final cuerpo = html_parser.parse(html).body;
  if (cuerpo == null) return const [];
  final bloques = <String>[];
  final actual = StringBuffer();
  var n = 0;
  void cerrar() {
    if (n > 0) bloques.add(actual.toString());
    actual.clear();
    n = 0;
  }

  for (final nodo in cuerpo.nodes) {
    // Texto suelto entre elementos: se conserva solo si tiene contenido.
    final s = nodo is Element ? nodo.outerHtml : (nodo is Text ? nodo.text : '');
    if (s.trim().isEmpty) continue;
    if (n > 0 && (n >= maxElementos || actual.length + s.length > maxCaracteres)) {
      cerrar();
    }
    actual.write(s);
    n++;
  }
  cerrar();
  return bloques;
}
