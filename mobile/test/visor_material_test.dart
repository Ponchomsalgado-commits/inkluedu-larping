import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/core/enlace.dart';
import 'package:inkluedu_mobile/models/asignacion.dart';
import 'package:inkluedu_mobile/theme/app_theme.dart';
import 'package:inkluedu_mobile/widgets/visor_enlace.dart';
import 'package:inkluedu_mobile/widgets/visor_html.dart';

MaterialItem _m(String tipo, {String name = 'archivo'}) =>
    MaterialItem(key: 'k/$name', name: name, contentType: tipo, url: 'http://x/y');

Widget _app(Widget w) =>
    MaterialApp(theme: AppTheme.claro(), home: Scaffold(body: w));

void main() {
  test('visor por contentType: html, enlace y charset', () {
    expect(_m('text/html').visor, TipoVisor.html);
    expect(_m('text/html; charset=utf-8', name: 'Guia.docx').visor, TipoVisor.html);
    expect(_m('TEXT/HTML').esHtml, isTrue);
    expect(_m('text/uri-list').visor, TipoVisor.enlace);
    expect(_m('text/uri-list; charset=utf-8').visor, TipoVisor.enlace);
    expect(_m('text/plain').visor, TipoVisor.texto);
    expect(_m('video/webm').visor, TipoVisor.video); // lo bloquea el backend
  });

  test('urlWebSegura: solo http/https', () {
    expect(urlWebSegura('https://ejemplo.com/a?b=1')?.host, 'ejemplo.com');
    expect(urlWebSegura('  http://ejemplo.com\n')?.scheme, 'http');
    expect(urlWebSegura('# nota\nhttps://ejemplo.com')?.host, 'ejemplo.com');
    for (final malo in [
      'javascript:alert(1)',
      'file:///etc/passwd',
      'data:text/html,hola',
      'intent://x#Intent;end',
      'ftp://x.com',
      'https://',
      'no es url',
      '',
    ]) {
      expect(urlWebSegura(malo), isNull, reason: malo);
    }
    expect(urlWebSegura(null), isNull);
  });

  test('textoPlanoDeHtml quita etiquetas', () {
    expect(textoPlanoDeHtml('<h1>Hola</h1><p>mundo  <b>azul</b></p>'), 'Hola mundo azul');
  });

  testWidgets('VisorEnlace: muestra título, dirección y abre', (t) async {
    Uri? abierto;
    await t.pumpWidget(_app(VisorEnlace(
      item: _m('text/uri-list', name: 'Mi sitio'),
      obtenerTexto: () async => 'https://ejemplo.com/clase',
      abrir: (u) async {
        abierto = u;
        return true;
      },
    )));
    await t.pumpAndSettle();
    expect(find.text('Mi sitio'), findsOneWidget);
    expect(find.text('https://ejemplo.com/clase'), findsOneWidget);
    await t.tap(find.text('Abrir enlace'));
    await t.pumpAndSettle();
    expect(abierto.toString(), 'https://ejemplo.com/clase');
    expect(find.text('Copiar enlace'), findsNothing);
  });

  testWidgets('VisorEnlace: si no abre ofrece Copiar enlace', (t) async {
    await t.pumpWidget(_app(VisorEnlace(
      item: _m('text/uri-list'),
      obtenerTexto: () async => 'https://ejemplo.com',
      abrir: (_) async => false,
    )));
    await t.pumpAndSettle();
    await t.tap(find.text('Abrir enlace'));
    await t.pumpAndSettle();
    expect(find.text('Copiar enlace'), findsOneWidget);
  });

  testWidgets('VisorEnlace: dirección peligrosa muestra error y Reintentar', (t) async {
    await t.pumpWidget(_app(VisorEnlace(
      item: _m('text/uri-list'),
      obtenerTexto: () async => 'javascript:alert(1)',
    )));
    await t.pumpAndSettle();
    expect(find.text('Abrir enlace'), findsNothing);
    expect(find.text('Reintentar'), findsOneWidget);
  });

  testWidgets('VisorHtml: renderiza un fragmento y muestra Leer en voz alta', (t) async {
    await t.pumpWidget(_app(VisorHtml(
      item: _m('text/html', name: 'Guia.docx'),
      settings: const AjustesLectura(),
      obtenerHtml: () async => '<h1>Título</h1><p>Hola <b>mundo</b></p>',
    )));
    await t.pumpAndSettle();
    expect(find.text('Leer en voz alta'), findsOneWidget);
    expect(find.textContaining('Hola', findRichText: true), findsOneWidget);
  });

  testWidgets('VisorHtml: error amable con Reintentar', (t) async {
    var n = 0;
    await t.pumpWidget(_app(VisorHtml(
      item: _m('text/html'),
      settings: const AjustesLectura(),
      obtenerHtml: () async {
        n++;
        throw Exception('sin red');
      },
    )));
    await t.pumpAndSettle();
    expect(find.text('Reintentar'), findsOneWidget);
    await t.tap(find.text('Reintentar'));
    await t.pumpAndSettle();
    expect(n, 2);
  });
}
