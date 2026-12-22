import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/core/html_bloques.dart';

String _doc(int parrafos) =>
    '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'
    '${List.generate(parrafos, (i) => '<p>Párrafo $i</p>').join()}</body></html>';

void main() {
  group('dividirHtmlEnBloques', () {
    test('un documento corto cabe en un solo bloque', () {
      final b = dividirHtmlEnBloques(_doc(5));
      expect(b.length, 1);
      expect(b.single, contains('Párrafo 0'));
      expect(b.single, contains('Párrafo 4'));
    });

    test('parte por número de elementos y no pierde ni repite nada', () {
      final b = dividirHtmlEnBloques(_doc(100), maxElementos: 40);
      expect(b.length, 3); // 40 + 40 + 20
      final todo = b.join();
      for (var i = 0; i < 100; i++) {
        expect('<p>Párrafo $i</p>'.allMatches(todo).length, 1, reason: 'párrafo $i');
      }
    });

    test('parte por tamaño (imágenes incrustadas pesadas)', () {
      final foto = '<p><img src="data:image/png;base64,${'A' * 5000}"></p>';
      final b = dividirHtmlEnBloques(
        '<body>${foto * 10}</body>',
        maxElementos: 40,
        maxCaracteres: 12000,
      );
      expect(b.length, greaterThan(2));
      expect('<img'.allMatches(b.join()).length, 10);
    });

    test('un elemento más grande que el tope forma su propio bloque (no se parte)', () {
      final gigante = '<p>${'x' * 5000}</p>';
      final b = dividirHtmlEnBloques(
        '<body><p>a</p>$gigante<p>b</p></body>',
        maxCaracteres: 1000,
      );
      expect(b.length, 3);
      expect(b[1], gigante);
    });

    test('conserva el orden, el formato y los acentos', () {
      final b = dividirHtmlEnBloques(
        '<body><h1>Título ñandú</h1><p>Hola <b>mundo</b></p></body>',
      );
      expect(b.single, '<h1>Título ñandú</h1><p>Hola <b>mundo</b></p>');
    });

    test('vacío o sin contenido -> sin bloques', () {
      expect(dividirHtmlEnBloques(''), isEmpty);
      expect(dividirHtmlEnBloques('<body>  \n </body>'), isEmpty);
    });
  });
}
