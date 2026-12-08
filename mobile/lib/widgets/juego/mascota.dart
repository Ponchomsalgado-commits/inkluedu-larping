import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../services/ajustes_controller.dart';

enum EstadoMascota { animo, feliz, celebra }

/// Mascota "Inki": cara redonda dibujada con CustomPainter. Reacciona con un
/// rebote corto (una sola vez por [pulso]); con movimiento reducido solo cambia
/// la expresión. No hay animaciones en bucle.
class Mascota extends StatefulWidget {
  const Mascota({
    super.key,
    required this.color,
    this.estado = EstadoMascota.animo,
    this.pulso = 0,
    this.tamano = 64,
  });

  final Color color;
  final EstadoMascota estado;

  /// Cambia para disparar un rebote (p. ej. cada respuesta guardada).
  final int pulso;
  final double tamano;

  @override
  State<Mascota> createState() => _MascotaState();
}

class _MascotaState extends State<Mascota> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 420),
  );

  @override
  void didUpdateWidget(Mascota old) {
    super.didUpdateWidget(old);
    if (old.pulso != widget.pulso && !movimientoReducido(context)) {
      _c.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  String get _etiqueta => switch (widget.estado) {
    EstadoMascota.animo => 'Inki te anima',
    EstadoMascota.feliz => 'Inki está contento',
    EstadoMascota.celebra => 'Inki celebra contigo',
  };

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: _etiqueta,
      image: true,
      child: ExcludeSemantics(
        child: RepaintBoundary(
          child: AnimatedBuilder(
            animation: _c,
            builder: (context, child) {
              // Salto + pequeño estiramiento; vuelve a 0 al terminar.
              final s = math.sin(_c.value * math.pi);
              return Transform.translate(
                offset: Offset(0, -s * widget.tamano * 0.18),
                child: Transform.scale(scale: 1 + s * 0.08, child: child),
              );
            },
            child: SizedBox(
              key: const ValueKey('mascota'),
              width: widget.tamano,
              height: widget.tamano,
              child: CustomPaint(
                painter: _PintorMascota(widget.color, widget.estado),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _PintorMascota extends CustomPainter {
  _PintorMascota(this.color, this.estado);
  final Color color;
  final EstadoMascota estado;

  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(Offset.zero);
    final r = size.width / 2;
    final cuerpo = Paint()..color = color;
    // Orejas/antenas
    canvas.drawCircle(c + Offset(-r * 0.55, -r * 0.82), r * 0.22, cuerpo);
    canvas.drawCircle(c + Offset(r * 0.55, -r * 0.82), r * 0.22, cuerpo);
    canvas.drawCircle(c + Offset(0, r * 0.05), r * 0.92, cuerpo);
    // Brillo de la barriga
    canvas.drawOval(
      Rect.fromCenter(
        center: c + Offset(0, r * 0.38),
        width: r * 1.2,
        height: r * 0.8,
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.28),
    );
    final blanco = Paint()..color = Colors.white;
    final tinta = Paint()..color = const Color(0xFF1E2433);
    final ojoY = c.dy - r * 0.12;
    for (final dx in [-r * 0.36, r * 0.36]) {
      if (estado == EstadoMascota.celebra) {
        // Ojos felices en arco (^ ^).
        final p = Paint()
          ..color = const Color(0xFF1E2433)
          ..style = PaintingStyle.stroke
          ..strokeWidth = r * 0.1
          ..strokeCap = StrokeCap.round;
        canvas.drawArc(
          Rect.fromCenter(
            center: Offset(c.dx + dx, ojoY + r * 0.06),
            width: r * 0.34,
            height: r * 0.3,
          ),
          math.pi,
          math.pi,
          false,
          p,
        );
      } else {
        canvas.drawCircle(Offset(c.dx + dx, ojoY), r * 0.2, blanco);
        canvas.drawCircle(Offset(c.dx + dx, ojoY + r * 0.02), r * 0.1, tinta);
      }
    }
    // Mejillas
    final mejilla = Paint()
      ..color = const Color(0xFFFF8FA3).withValues(alpha: 0.55);
    canvas.drawCircle(
      Offset(c.dx - r * 0.58, c.dy + r * 0.2),
      r * 0.11,
      mejilla,
    );
    canvas.drawCircle(
      Offset(c.dx + r * 0.58, c.dy + r * 0.2),
      r * 0.11,
      mejilla,
    );
    // Boca
    final boca = Paint()
      ..color = const Color(0xFF1E2433)
      ..style = PaintingStyle.stroke
      ..strokeWidth = r * 0.09
      ..strokeCap = StrokeCap.round;
    final by = c.dy + r * 0.28;
    switch (estado) {
      case EstadoMascota.animo:
        canvas.drawArc(
          Rect.fromCenter(
            center: Offset(c.dx, by),
            width: r * 0.36,
            height: r * 0.2,
          ),
          0.2,
          math.pi - 0.4,
          false,
          boca,
        );
      case EstadoMascota.feliz:
        canvas.drawArc(
          Rect.fromCenter(
            center: Offset(c.dx, by - r * 0.04),
            width: r * 0.55,
            height: r * 0.4,
          ),
          0.1,
          math.pi - 0.2,
          false,
          boca,
        );
      case EstadoMascota.celebra:
        canvas.drawArc(
          Rect.fromCenter(
            center: Offset(c.dx, by - r * 0.04),
            width: r * 0.6,
            height: r * 0.5,
          ),
          0,
          math.pi,
          true,
          Paint()..color = const Color(0xFF7A1F2B),
        );
    }
  }

  @override
  bool shouldRepaint(_PintorMascota o) =>
      o.color != color || o.estado != estado;
}
