import 'dart:io';

import 'package:flutter/foundation.dart' show ValueListenable, kIsWeb;
import 'package:flutter/material.dart';
import 'package:pdfrx/pdfrx.dart';

import '../models/asignacion.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import 'estados.dart';

/// Visor de PDF dentro de la app (pdfrx): zoom con pellizco o botones,
/// «Página X de N», controles grandes y errores amables con «Reintentar».
/// El archivo sale de `MaterialCache` (si ya está descargado funciona sin red
/// y nunca se descarga dos veces).
class VisorPdf extends StatefulWidget {
  const VisorPdf({super.key, required this.item, this.obtenerArchivo});
  final MaterialItem item;

  /// Solo para pruebas: reemplaza la descarga/lectura de la caché.
  final Future<File> Function()? obtenerArchivo;

  @override
  State<VisorPdf> createState() => _VisorPdfState();
}

class _VisorPdfState extends State<VisorPdf> {
  late Future<File> _archivo = _obtener();
  final _controller = PdfViewerController();
  final _pagina = ValueNotifier<int>(1);
  final _total = ValueNotifier<int>(0);
  bool _yaReparado = false;

  /// `ignore()`: el error lo muestra el FutureBuilder; evita un aviso de error
  /// sin manejar si falla antes de que el siguiente cuadro lo escuche.
  Future<File> _obtener() =>
      (widget.obtenerArchivo ??
            () => Servicios.I.material.descargar(widget.item))()
        ..ignore();

  @override
  void dispose() {
    _pagina.dispose();
    _total.dispose();
    super.dispose();
  }

  /// Reintentar: si la copia local estaba dañada se borra y se baja de nuevo.
  Future<void> _reintentar({bool borrarCopia = false}) async {
    if (borrarCopia && widget.obtenerArchivo == null) {
      await Servicios.I.material.eliminar(widget.item);
    }
    if (!mounted) return;
    setState(() {
      _pagina.value = 1;
      _total.value = 0;
      _archivo = _obtener();
    });
  }

  Widget _error(String mensaje, {bool borrarCopia = false}) => MensajeVista(
    icono: Icons.picture_as_pdf_outlined,
    titulo: 'No pudimos abrir el documento',
    mensaje: mensaje,
    accion: 'Reintentar',
    alAccion: () => _reintentar(borrarCopia: borrarCopia),
  );

  PdfViewerParams get _params => PdfViewerParams(
    onViewerReady: (doc, c) {
      _total.value = c.pageCount;
      _pagina.value = c.pageNumber ?? 1;
    },
    onPageChanged: (n) {
      if (n != null) _pagina.value = n;
    },
    errorBannerBuilder: (context, error, stack, ref) {
      // Una sola reparación automática: copia dañada -> se vuelve a bajar.
      if (!_yaReparado) {
        _yaReparado = true;
        WidgetsBinding.instance.addPostFrameCallback(
          (_) => _reintentar(borrarCopia: true),
        );
        return const SizedBox.shrink();
      }
      return _error('El archivo no se pudo leer.', borrarCopia: true);
    },
  );

  Widget _conBarra(Widget visor) => Column(
    children: [
      Expanded(child: visor),
      _BarraPdf(
        pagina: _pagina,
        total: _total,
        alAnterior: () => _ir(-1),
        alSiguiente: () => _ir(1),
        alAcercar: () => _controller.isReady ? _controller.zoomUp() : null,
        alAlejar: () => _controller.isReady ? _controller.zoomDown() : null,
      ),
    ],
  );

  @override
  Widget build(BuildContext context) {
    // En web no hay sistema de archivos (dart:io / path_provider no existen):
    // se abre directo desde la URL, sin la caché local de MaterialCache.
    if (kIsWeb && widget.obtenerArchivo == null) {
      return _conBarra(
        PdfViewer.uri(
          Uri.parse(widget.item.url),
          key: ValueKey(widget.item.url),
          controller: _controller,
          params: _params,
        ),
      );
    }
    return FutureBuilder<File>(
      future: _archivo,
      builder: (context, snap) {
        if (snap.connectionState != ConnectionState.done) {
          return Center(
            child: Semantics(
              label: 'Preparando el documento',
              liveRegion: true,
              child: const CircularProgressIndicator(),
            ),
          );
        }
        if (snap.hasError) {
          return _error(
            'No pudimos descargarlo. Revisa tu conexión e inténtalo de nuevo.',
          );
        }
        final ruta = snap.requireData.path;
        return _conBarra(
          PdfViewer.file(
            ruta,
            key: ValueKey(ruta),
            controller: _controller,
            params: _params,
          ),
        );
      },
    );
  }

  void _ir(int d) {
    if (!_controller.isReady) return;
    final destino = (_pagina.value + d).clamp(
      1,
      _total.value == 0 ? 1 : _total.value,
    );
    _controller.goToPage(pageNumber: destino);
  }
}

class _BarraPdf extends StatelessWidget {
  const _BarraPdf({
    required this.pagina,
    required this.total,
    required this.alAnterior,
    required this.alSiguiente,
    required this.alAcercar,
    required this.alAlejar,
  });
  final ValueListenable<int> pagina;
  final ValueListenable<int> total;
  final VoidCallback alAnterior;
  final VoidCallback alSiguiente;
  final VoidCallback? alAcercar;
  final VoidCallback? alAlejar;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    final t = Theme.of(context);
    Widget boton(IconData i, String tip, VoidCallback? f) =>
        IconButton.filledTonal(
          tooltip: tip,
          iconSize: 28,
          constraints: const BoxConstraints(minWidth: 56, minHeight: 56),
          icon: Icon(i),
          onPressed: f,
        );
    return Material(
      color: p.superficie,
      child: Container(
        padding: const EdgeInsets.symmetric(
          horizontal: Tokens.espM,
          vertical: Tokens.espS,
        ),
        decoration: BoxDecoration(
          border: Border(top: BorderSide(color: p.borde)),
        ),
        child: Row(
          children: [
            boton(Icons.chevron_left, 'Página anterior', alAnterior),
            Expanded(
              child: ValueListenableBuilder<int>(
                valueListenable: total,
                builder: (context, n, _) => ValueListenableBuilder<int>(
                  valueListenable: pagina,
                  builder: (context, pg, _) => Semantics(
                    liveRegion: true,
                    child: Text(
                      n == 0 ? 'Abriendo…' : 'Página $pg de $n',
                      key: const ValueKey('pdf_pagina'),
                      textAlign: TextAlign.center,
                      style: t.textTheme.titleMedium,
                    ),
                  ),
                ),
              ),
            ),
            boton(Icons.chevron_right, 'Página siguiente', alSiguiente),
            const SizedBox(width: Tokens.espM),
            boton(Icons.zoom_out, 'Alejar', alAlejar),
            const SizedBox(width: Tokens.espS),
            boton(Icons.zoom_in, 'Acercar', alAcercar),
          ],
        ),
      ),
    );
  }
}
