import 'package:flutter/material.dart';

import '../theme/tokens.dart';

/// Feedback inmediato al tocar: el contenido se encoge un poco en cuanto el dedo baja
/// (no al soltar). Con "movimiento reducido" no escala: el cambio es instantáneo.
/// Envuelve tarjetas o botones propios; el toque lo sigue manejando el hijo (InkWell, etc.).
class Presionable extends StatefulWidget {
  const Presionable({super.key, required this.child});
  final Widget child;

  @override
  State<Presionable> createState() => _PresionableState();
}

class _PresionableState extends State<Presionable> {
  bool _abajo = false;

  void _poner(bool v) {
    if (_abajo != v) setState(() => _abajo = v);
  }

  @override
  Widget build(BuildContext context) {
    final reducido = MediaQuery.of(context).disableAnimations;
    return Listener(
      behavior: HitTestBehavior.translucent,
      onPointerDown: (_) => _poner(true),
      onPointerUp: (_) => _poner(false),
      onPointerCancel: (_) => _poner(false),
      child: AnimatedScale(
        scale: _abajo && !reducido ? Tokens.presion : 1.0,
        duration: reducido ? Duration.zero : Tokens.movRapido,
        curve: Tokens.curva,
        child: widget.child,
      ),
    );
  }
}
