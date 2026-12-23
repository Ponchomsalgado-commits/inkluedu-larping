import 'dart:io';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

import '../../core/formato.dart';
import '../../services/logros_service.dart';
import '../../theme/app_theme.dart';
import 'medalla_logro.dart';

/// Comparte una imagen PNG con la hoja del sistema. Inyectable para pruebas.
typedef CompartirImagen = Future<void> Function(Uint8List png, String texto);

/// Implementación real: guarda el PNG en la carpeta temporal y abre la hoja de compartir.
Future<void> compartirImagenSistema(Uint8List png, String texto) async {
  final dir = await getTemporaryDirectory();
  final f = File('${dir.path}${Platform.pathSeparator}logro_inkluedu.png');
  await f.writeAsBytes(png, flush: true);
  await SharePlus.instance.share(
    ShareParams(
      text: texto,
      files: [XFile(f.path, mimeType: 'image/png', name: 'logro_inkluedu.png')],
    ),
  );
}

/// Convierte lo pintado dentro de un `RepaintBoundary` en PNG.
Future<Uint8List> capturarPng(GlobalKey llave, {double pixelRatio = 3}) async {
  final objeto = llave.currentContext?.findRenderObject();
  if (objeto is! RenderRepaintBoundary) {
    throw StateError('La tarjeta aún no está lista para compartirse.');
  }
  final imagen = await objeto.toImage(pixelRatio: pixelRatio);
  try {
    final datos = await imagen.toByteData(format: ui.ImageByteFormat.png);
    return datos!.buffer.asUint8List();
  } finally {
    imagen.dispose();
  }
}

/// Texto que acompaña a la imagen al compartir.
String textoCompartir(Logro l) => l.tieneNiveles
    ? 'Gané la insignia «${l.name}», nivel ${l.nivelMostrado}, en InkluEdu.'
    : 'Gané la insignia «${l.name}» en InkluEdu.';

/// Tarjeta bonita de un logro (4:5). Colores del tema claro con el acento elegido,
/// para que se lea igual en cualquier teléfono. Solo lleva el nombre que el alumno decide compartir.
class TarjetaLogro extends StatelessWidget {
  const TarjetaLogro({
    super.key,
    required this.logro,
    required this.alumno,
    required this.paleta,
  });
  static const ancho = 320.0;
  static const alto = 420.0;

  final Logro logro;
  final String alumno;
  final Paleta paleta;

  @override
  Widget build(BuildContext context) {
    final p = paleta;
    final color = colorLogro(logro.code, p);
    final base = Theme.of(context).textTheme;
    TextStyle e(TextStyle? s, {Color? c, double? tam, FontWeight? peso}) =>
        (s ?? const TextStyle()).copyWith(
          color: c ?? p.texto,
          fontSize: tam,
          fontWeight: peso,
          letterSpacing: 0,
          wordSpacing: 0,
          height: 1.2,
        );
    return MediaQuery(
      // La imagen no depende del tamaño de letra del teléfono.
      data: MediaQuery.of(context).copyWith(textScaler: TextScaler.noScaling),
      child: SizedBox(
        width: ancho,
        height: alto,
        child: DecoratedBox(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(Tokens.radioLg),
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [p.primarioSuave, p.superficie],
            ),
            border: Border.all(color: p.borde, width: 2),
          ),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(24, 24, 24, 18),
            child: Column(
              children: [
                Text(
                  '¡LOGRO DESBLOQUEADO!',
                  style: e(
                    base.bodySmall,
                    c: p.primario,
                    tam: 14,
                    peso: FontWeight.w700,
                  ).copyWith(letterSpacing: 1.5),
                ),
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: color.withValues(alpha: 0.18),
                  ),
                  child: MedallaLogro(
                    code: logro.code,
                    ganada: true,
                    tamano: 92,
                    paleta: p,
                    nivel: logro.nivelMostrado,
                    maxNivel: logro.maxLevel,
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  logro.name,
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: e(base.headlineMedium, tam: 26, peso: FontWeight.w700),
                ),
                if (logro.tieneNiveles) ...[
                  const SizedBox(height: 4),
                  Text(
                    'Nivel ${logro.nivelMostrado} · ${nombreNivel(logro.nivelMostrado)}',
                    style: e(base.titleMedium, c: p.primario, tam: 17, peso: FontWeight.w700),
                  ),
                ],
                const SizedBox(height: 8),
                Text(
                  logro.description,
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: e(base.bodyMedium, c: p.textoSuave, tam: 15),
                ),
                const Spacer(),
                Text(
                  alumno,
                  textAlign: TextAlign.center,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: e(base.titleMedium, tam: 20, peso: FontWeight.w700),
                ),
                if (logro.awardedAt != null)
                  Text(
                    fechaLarga(logro.awardedAt),
                    style: e(base.bodySmall, c: p.textoSuave, tam: 14),
                  ),
                const SizedBox(height: 10),
                DecoratedBox(
                  decoration: BoxDecoration(
                    color: p.primario,
                    borderRadius: BorderRadius.circular(Tokens.radioPill),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 18,
                      vertical: 4,
                    ),
                    child: Text(
                      'InkluEdu',
                      style: e(
                        base.titleMedium,
                        c: p.primarioTexto,
                        tam: 16,
                        peso: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
