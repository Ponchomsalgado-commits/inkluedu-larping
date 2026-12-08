import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../services/ajustes_controller.dart';

/// Lluvia de confeti de una sola pasada (~2.4 s). Con movimiento reducido se
/// muestra una versión estática, sin controlador. Se dibuja con un solo
/// CustomPainter (sin un widget por pieza) y no recibe toques.
class Confeti extends StatefulWidget {
  const Confeti({
    super.key,
    required this.colores,
    this.piezas = 36,
    this.semilla = 3,
  });
  final List<Color> colores;
  final int piezas;
  final int semilla;

  @override
  State<Confeti> createState() => _ConfetiState();
}

class _ConfetiState extends State<Confeti> with SingleTickerProviderStateMixin {
  AnimationController? _c;
  bool _iniciado = false;
  late final List<_Pieza> _piezas = _generar();

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_iniciado) return;
    _iniciado = true;
    if (!movimientoReducido(context)) {
      _c = AnimationController(
        vsync: this,
        duration: const Duration(milliseconds: 2400),
      )..forward();
    }
  }

  @override
  void dispose() {
    _c?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: IgnorePointer(
        child: RepaintBoundary(
          child: CustomPaint(
            key: const ValueKey('confeti'),
            painter: _PintorConfeti(_piezas, _c),
            size: Size.infinite,
          ),
        ),
      ),
    );
  }

  List<_Pieza> _generar() {
    final r = math.Random(widget.semilla);
    return List.generate(
      widget.piezas,
      (i) => _Pieza(
        x: r.nextDouble(),
        retraso: r.nextDouble() * 0.35,
        giro: r.nextDouble() * math.pi * 2,
        balanceo: 0.02 + r.nextDouble() * 0.04,
        tam: 6 + r.nextDouble() * 6,
        color: widget.colores[i % widget.colores.length],
        redonda: i % 3 == 0,
      ),
    );
  }
}

class _Pieza {
  const _Pieza({
    required this.x,
    required this.retraso,
    required this.giro,
    required this.balanceo,
    required this.tam,
    required this.color,
    required this.redonda,
  });
  final double x, retraso, giro, balanceo, tam;
  final Color color;
  final bool redonda;
}

class _PintorConfeti extends CustomPainter {
  _PintorConfeti(this.piezas, this.anim) : super(repaint: anim);
  final List<_Pieza> piezas;
  final Animation<double>? anim;

  @override
  void paint(Canvas canvas, Size size) {
    final t = anim?.value ?? 0.5; // estático: a media caída
    final paint = Paint();
    for (final p in piezas) {
      final k = ((t - p.retraso) / (1 - p.retraso)).clamp(0.0, 1.0);
      if (anim != null && (k <= 0 || k >= 1)) continue;
      final x = size.width * (p.x + math.sin(k * 9 + p.giro) * p.balanceo);
      final y =
          -20 +
          (size.height + 40) * (anim == null ? (0.1 + p.x * 0.8) * 0.6 : k);
      paint.color = p.color.withValues(
        alpha: anim == null ? 0.85 : (1 - k * k),
      );
      canvas.save();
      canvas.translate(x, y);
      canvas.rotate(p.giro + k * 6);
      if (p.redonda) {
        canvas.drawCircle(Offset.zero, p.tam / 2, paint);
      } else {
        canvas.drawRect(
          Rect.fromCenter(
            center: Offset.zero,
            width: p.tam,
            height: p.tam * 0.55,
          ),
          paint,
        );
      }
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(_PintorConfeti o) => o.piezas != piezas || o.anim != anim;
}
