import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/models/asignacion.dart';
import 'package:inkluedu_mobile/theme/app_theme.dart';
import 'package:inkluedu_mobile/widgets/visor_pdf.dart';

MaterialItem _m(String tipo, {String name = 'archivo', String key = 'k/archivo'}) =>
    MaterialItem(key: key, name: name, contentType: tipo, url: 'http://x/y');

void main() {
  group('selección del visor según contentType', () {
    test('cada tipo abre su visor', () {
      expect(_m('application/pdf').visor, TipoVisor.pdf);
      expect(_m('application/pdf; charset=binary').visor, TipoVisor.pdf);
      expect(_m('APPLICATION/PDF').visor, TipoVisor.pdf);
      expect(_m('image/png').visor, TipoVisor.imagen);
      expect(_m('image/jpeg').visor, TipoVisor.imagen);
      expect(_m('audio/mpeg').visor, TipoVisor.audio);
      expect(_m('video/mp4').visor, TipoVisor.video);
      expect(_m('text/plain').visor, TipoVisor.texto);
      expect(_m('text/plain; charset=utf-8').visor, TipoVisor.texto);
      expect(_m('application/octet-stream', name: 'notas.TXT').visor, TipoVisor.texto);
    });

    test('tipo genérico: se decide por la extensión .pdf', () {
      expect(_m('application/octet-stream', name: 'Guía.PDF').visor, TipoVisor.pdf);
      expect(_m('', key: 'materials/u/guia.pdf').visor, TipoVisor.pdf);
      expect(_m('application/octet-stream', name: 'datos.zip').visor, TipoVisor.noSoportado);
    });

    test('un tipo desconocido no se abre (con mensaje amable en el reproductor)', () {
      expect(_m('application/zip').visor, TipoVisor.noSoportado);
      expect(_m('application/zip').esPdf, isFalse);
    });
  });

  Widget app(Widget w) => MaterialApp(theme: AppTheme.claro(), home: Scaffold(body: w));

  testWidgets('VisorPdf: si no se puede obtener el archivo muestra error y Reintentar',
      (t) async {
    var intentos = 0;
    await t.pumpWidget(app(VisorPdf(
      item: _m('application/pdf'),
      obtenerArchivo: () async {
        intentos++;
        throw const SocketException('sin red');
      },
    )));
    await t.pumpAndSettle();
    expect(find.text('No pudimos abrir el documento'), findsOneWidget);
    expect(find.textContaining('Revisa tu conexión'), findsOneWidget);
    expect(find.text('Reintentar'), findsOneWidget);
    expect(intentos, 1);

    await t.tap(find.text('Reintentar'));
    await t.pumpAndSettle();
    expect(intentos, 2);
  });

  testWidgets('VisorPdf: mientras prepara muestra «Cargando»', (t) async {
    await t.pumpWidget(app(VisorPdf(
      item: _m('application/pdf'),
      obtenerArchivo: () => Completer<File>().future, // nunca termina
    )));
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    expect(find.bySemanticsLabel('Preparando el documento'), findsOneWidget);
  });
}
