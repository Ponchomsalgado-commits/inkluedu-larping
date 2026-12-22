import 'dart:convert';

import 'package:flutter/foundation.dart' show compute;
import 'package:flutter/material.dart';
import 'package:flutter_widget_from_html_core/flutter_widget_from_html_core.dart';
import 'package:html/parser.dart' as html_parser;

import '../core/html_bloques.dart';
import '../models/asignacion.dart';
import '../services/servicios.dart';
import 'estados.dart';

/// Texto plano de un fragmento HTML (para «Leer en voz alta»).
String textoPlanoDeHtml(String html) {
  // Separa bloques con un espacio para que la voz no una palabras.
  final conEspacios = html.replaceAll(
    RegExp(r'</(p|h[1-6]|div|li|tr|td|th)>|<br\s*/?>', caseSensitive: false),
    ' ',
  );
  final doc = html_parser.parseFragment(conEspacios);
  doc.querySelectorAll('script,style').forEach((e) => e.remove());
  return doc.text?.replaceAll(RegExp(r'\s+'), ' ').trim() ?? '';
}

/// Solo imágenes incrustadas (data URI), reducidas al ancho de pantalla al
/// decodificar (poca RAM). Nada de red, archivos ni assets.
class _FabricaSegura extends WidgetFactory {
  _FabricaSegura(this.anchoPx);
  final int anchoPx;

  @override
  ImageProvider? imageProviderFromDataUri(String dataUri) {
    final p = super.imageProviderFromDataUri(dataUri);
    return p == null
        ? null
        : ResizeImage(p, width: anchoPx, policy: ResizeImagePolicy.fit);
  }

  @override
  ImageProvider? imageProviderFromNetwork(String url) => null;
  @override
  ImageProvider? imageProviderFromAsset(String url) => null;
  @override
  ImageProvider? imageProviderFromFileUri(String url) => null;
}

/// Visor de documentos Word (docx) que el servidor ya convirtió a HTML.
/// Sin WebView ni JavaScript. Respeta tamaño de letra y espaciado.
class VisorHtml extends StatefulWidget {
  const VisorHtml({
    super.key,
    required this.item,
    required this.settings,
    this.obtenerHtml,
  });
  final MaterialItem item;
  final AjustesLectura settings;

  /// Solo para pruebas: reemplaza la descarga/lectura de la caché.
  final Future<String> Function()? obtenerHtml;

  @override
  State<VisorHtml> createState() => _VisorHtmlState();
}

class _VisorHtmlState extends State<VisorHtml> {
  String? _html;

  /// El documento partido en bloques: la lista solo construye los que se ven.
  List<String> _bloques = const [];
  String? _error;
  bool _leyendo = false;

  @override
  void initState() {
    super.initState();
    _cargar();
  }

  Future<void> _cargar({bool borrarCopia = false}) async {
    setState(() {
      _html = null;
      _error = null;
    });
    try {
      if (borrarCopia && widget.obtenerHtml == null) {
        await Servicios.I.material.eliminar(widget.item);
      }
      final t = widget.obtenerHtml != null
          ? await widget.obtenerHtml!()
          : utf8.decode(
              await Servicios.I.material.bytes(widget.item),
              allowMalformed: true,
            );
      // Documentos grandes: partir fuera del hilo de la interfaz (parsear 9 MB lo congelaría).
      final bloques = t.length > 200000
          ? await compute(dividirHtmlEnBloques, t)
          : dividirHtmlEnBloques(t);
      if (mounted) {
        setState(() {
          _html = t;
          _bloques = bloques;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => _error = 'No pudimos descargarlo. Revisa tu conexión e inténtalo de nuevo.',
        );
      }
    }
  }

  @override
  void dispose() {
    if (_leyendo) Servicios.I.voz.detener();
    super.dispose();
  }

  Future<void> _leer() async {
    final voz = Servicios.I.voz;
    if (_leyendo) {
      await voz.detener();
      setState(() => _leyendo = false);
      return;
    }
    await voz.ponerVelocidad(Servicios.I.ajustes.velocidadVoz);
    setState(() => _leyendo = true);
    await voz.hablar(textoPlanoDeHtml(_html ?? ''));
    if (mounted) setState(() => _leyendo = false);
  }

  @override
  Widget build(BuildContext context) {
    if (_error != null) {
      return MensajeVista(
        icono: Icons.description_outlined,
        titulo: 'No pudimos abrir el documento',
        mensaje: _error!,
        accion: 'Reintentar',
        alAccion: () => _cargar(borrarCopia: true),
      );
    }
    if (_html == null) {
      return Center(
        child: Semantics(
          label: 'Cargando',
          liveRegion: true,
          child: const CircularProgressIndicator(),
        ),
      );
    }
    final s = widget.settings;
    final mq = MediaQuery.of(context);
    final anchoPx = (mq.size.width * mq.devicePixelRatio).round();
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.all(16),
          child: FilledButton.icon(
            icon: Icon(_leyendo ? Icons.stop_circle : Icons.volume_up),
            label: Text(_leyendo ? 'Detener lectura' : 'Leer en voz alta'),
            onPressed: _leer,
          ),
        ),
        Expanded(
          child: ListView.builder(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            itemCount: _bloques.length,
            itemBuilder: (_, i) => Padding(
              // Cada bloque pierde su margen de borde: se devuelve aquí (1 em) para que
              // la separación entre párrafos sea la misma en los cortes entre bloques.
              padding: EdgeInsets.only(bottom: s.letra.toDouble()),
              child: HtmlWidget(
                _bloques[i],
                key: ValueKey(i),
                factoryBuilder: () => _FabricaSegura(anchoPx),
                buildAsync: false, // bloques chicos: sin parpadeos de carga entre ellos
                onTapUrl: (_) async => true, // enlaces internos: no hacer nada
                textStyle: TextStyle(
                  fontSize: s.letra.toDouble(),
                  height: s.espaciado ? 1.7 : 1.4,
                  letterSpacing: s.espaciado ? 1.0 : 0,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
