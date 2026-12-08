import 'package:flutter/material.dart';

import '../../services/ajustes_controller.dart';
import '../../theme/app_theme.dart';
import 'tema_juego.dart';

/// Camino de aventura: barra de progreso con estrellas-hito y el personaje del
/// tema avanzando. Visible durante todo el juego. [hechas] = preguntas ya
/// respondidas (0..total). Estado = icono + texto (la estrella cambia de forma,
/// no solo de color).
class CaminoAventura extends StatelessWidget {
  const CaminoAventura({
    super.key,
    required this.tema,
    required this.hechas,
    required this.total,
  });
  final TemaJuego tema;
  final int hechas;
  final int total;

  static const _alto = 44.0;
  static const _heroe = 30.0;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    final b = Theme.of(context).brightness;
    final color = tema.acento(b);
    final reducido = movimientoReducido(context);
    final hitos = total < 5 ? total : 5;
    final frac = total == 0 ? 0.0 : (hechas / total).clamp(0.0, 1.0);
    final ganadas = [
      for (var k = 1; k <= hitos; k++) hechas * hitos >= total * k,
    ].where((v) => v).length;
    return Semantics(
      label:
          'Aventura: $hechas de $total respondidas, $ganadas de $hitos estrellas',
      excludeSemantics: true,
      child: SizedBox(
        key: const ValueKey('camino_aventura'),
        height: _alto,
        child: LayoutBuilder(
          builder: (context, c) {
            final ancho = c.maxWidth;
            final pista = ancho - _heroe; // el héroe recorre de 0 a pista
            return Stack(
              clipBehavior: Clip.none,
              children: [
                // Pista
                Positioned(
                  left: _heroe / 2,
                  right: _heroe / 2,
                  top: _alto / 2 - 6,
                  height: 12,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: p.superficieSuave,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: p.borde),
                    ),
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: AnimatedFractionallySizedBox(
                        duration: reducido
                            ? Duration.zero
                            : const Duration(milliseconds: 320),
                        curve: Curves.easeOutCubic,
                        widthFactor: frac,
                        heightFactor: 1,
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            color: color,
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
                // Estrellas-hito
                for (var k = 1; k <= hitos; k++)
                  Positioned(
                    left: _heroe / 2 + (ancho - _heroe) * (k / hitos) - 11,
                    top: _alto / 2 - 22,
                    child: Icon(
                      hechas * hitos >= total * k
                          ? Icons.star_rounded
                          : Icons.star_outline_rounded,
                      size: 22,
                      color: hechas * hitos >= total * k
                          ? const Color(0xFFE9A010)
                          : p.textoSuave,
                    ),
                  ),
                // Personaje
                AnimatedPositioned(
                  duration: reducido
                      ? Duration.zero
                      : const Duration(milliseconds: 320),
                  curve: Curves.easeOutCubic,
                  left: pista * frac,
                  top: _alto / 2 - _heroe / 2 + 4,
                  width: _heroe,
                  height: _heroe,
                  child: Center(
                    child: Text(
                      tema.heroe,
                      style: const TextStyle(fontSize: 22, height: 1),
                    ),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

/// Fila de 3 estrellas del resumen final; cada una "aparece" con un pequeño
/// retraso (sin retraso con movimiento reducido).
class EstrellasResumen extends StatelessWidget {
  const EstrellasResumen({super.key, required this.ganadas, this.max = 3});
  final int ganadas;
  final int max;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    final reducido = movimientoReducido(context);
    return Semantics(
      label: 'Ganaste $ganadas de $max estrellas',
      excludeSemantics: true,
      child: Row(
        key: const ValueKey('estrellas_resumen'),
        mainAxisSize: MainAxisSize.min,
        children: [
          for (var i = 0; i < max; i++)
            TweenAnimationBuilder<double>(
              tween: Tween(begin: reducido ? 1 : 0, end: 1),
              duration: reducido
                  ? Duration.zero
                  : Duration(milliseconds: 260 + i * 170),
              curve: Curves.elasticOut,
              builder: (context, v, child) =>
                  Transform.scale(scale: v.clamp(0.0, 1.4), child: child),
              child: Icon(
                i < ganadas ? Icons.star_rounded : Icons.star_outline_rounded,
                size: 36,
                color: i < ganadas ? const Color(0xFFE9A010) : p.textoSuave,
              ),
            ),
        ],
      ),
    );
  }
}
