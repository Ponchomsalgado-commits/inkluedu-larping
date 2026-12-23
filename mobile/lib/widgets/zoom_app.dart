import 'package:flutter/widgets.dart';

/// Agranda o encoge TODA la app (letra, iconos, botones y espacios), como el zoom
/// del navegador: 0.5, 0.67, 1.0, 1.5, 2.0…
///
/// Con zoom > 1 la app se dibuja en una pantalla «más pequeña» (menos píxeles
/// lógicos) y luego se amplía, así que los diseños se reacomodan solos (el texto
/// salta de renglón, las filas se apilan) en vez de salirse. Con zoom < 1 pasa lo
/// contrario: cabe más contenido. Los toques siguen cayendo donde se ven.
class ZoomApp extends StatelessWidget {
  const ZoomApp({super.key, required this.zoom, required this.child});
  final double zoom;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (zoom == 1.0) return child;
    final mq = MediaQuery.of(context);
    final ancho = mq.size.width / zoom;
    final alto = mq.size.height / zoom;
    return FittedBox(
      fit: BoxFit.fill,
      child: SizedBox(
        width: ancho,
        height: alto,
        child: MediaQuery(
          data: mq.copyWith(
            size: Size(ancho, alto),
            padding: mq.padding / zoom,
            viewPadding: mq.viewPadding / zoom,
            viewInsets: mq.viewInsets / zoom,
            systemGestureInsets: mq.systemGestureInsets / zoom,
          ),
          child: child,
        ),
      ),
    );
  }
}
