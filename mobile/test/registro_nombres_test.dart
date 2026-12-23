import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/core/nombres.dart';
import 'package:inkluedu_mobile/screens/register_screen.dart';

void main() {
  String? v(String? t) => validarNombrePropio(t, vacio: 'vacío', campo: 'nombre');

  group('validarNombrePropio', () {
    test('acepta nombres y apellidos normales', () {
      for (final ok in [
        'Ana',
        'José Ángel',
        'Núñez',
        'María-José',
        "O'Brien",
        'de la Cruz',
        'Müller',
        '  Luis  ',
      ]) {
        expect(v(ok), isNull, reason: ok);
      }
    });

    test('rechaza vacío, números y caracteres especiales', () {
      expect(v(null), 'vacío');
      expect(v('   '), 'vacío');
      for (final mal in [
        'Ana3',
        '1234',
        'Ana@',
        'Pe#dro',
        'Luis_',
        '-Ana',
        "Ana''",
        'Ana--',
        'Ana 😀',
        'A.na',
      ]) {
        expect(v(mal), contains('solo puede llevar letras'), reason: mal);
      }
    });
  });

  testWidgets('Crear cuenta: avisa si el nombre o el apellido llevan números o símbolos',
      (t) async {
    await t.pumpWidget(const MaterialApp(home: RegisterScreen()));
    final campos = find.byType(TextFormField);

    await t.enterText(campos.at(0), 'Ana3');
    await t.enterText(campos.at(1), 'Pérez#');
    await t.pump();

    expect(find.textContaining('El nombre solo puede llevar letras'), findsOneWidget);
    expect(find.textContaining('El apellido solo puede llevar letras'), findsOneWidget);

    await t.enterText(campos.at(0), 'Ana');
    await t.enterText(campos.at(1), 'Pérez');
    await t.pump();

    expect(find.textContaining('solo puede llevar letras'), findsNothing);
  });
}
