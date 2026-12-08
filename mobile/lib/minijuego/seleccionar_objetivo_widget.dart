import 'package:flutter/material.dart';

import '../models/asignacion.dart';
import '../services/ajustes_controller.dart';
import '../theme/app_theme.dart';
import '../widgets/presionable.dart';
import 'estilo_lectura.dart';
import 'opcion_multiple_widget.dart' show RetroMinijuego;
import 'skin_assets.dart';

/// Mecánica `seleccionar_objetivo`: el personaje salta al objetivo elegido.
/// Sin tiempo límite, sin penalización: la retroalimentación es siempre positiva.
class SeleccionarObjetivoWidget extends StatelessWidget {
  const SeleccionarObjetivoWidget({
    super.key,
    required this.pregunta,
    required this.skin,
    required this.seleccion,
    required this.onElegir,
    this.lectura = const AjustesLectura(),
  });

  final Pregunta pregunta;
  final String? skin;
  final int? seleccion;
  final ValueChanged<int> onElegir;
  final AjustesLectura lectura;

  static const double _personaje = 64;
  static const double _altoSlot = 84;
  static const double _paso = 144; // alto de slot + espacio para el personaje

  @override
  Widget build(BuildContext context) {
    final dur = movimientoReducido(context) ? Duration.zero : Tokens.movNormal;
    final ops = pregunta.opciones;
    final filas = (ops.length / 2).ceil();
    final idx = ops.indexWhere((o) => o.id == seleccion);

    return LayoutBuilder(
      builder: (context, c) {
        final ancho = c.maxWidth.isFinite ? c.maxWidth : 360.0;
        const sep = 12.0;
        final anchoSlot = (ancho - sep) / 2;
        final alto = _personaje + 8 + filas * _paso;

        Offset slotPos(int i) {
          final fila = i ~/ 2, col = i % 2;
          // Si hay un número impar, la última opción se centra.
          final ultimaSola = ops.length.isOdd && i == ops.length - 1;
          final x = ultimaSola
              ? (ancho - anchoSlot) / 2
              : col * (anchoSlot + sep);
          return Offset(x, _personaje + 8 + fila * _paso);
        }

        final inicio = Offset((ancho - _personaje) / 2, 0);
        final destino = idx < 0
            ? inicio
            : Offset(
                slotPos(idx).dx + (anchoSlot - _personaje) / 2,
                slotPos(idx).dy - _personaje + 6,
              );

        return Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(
              width: ancho,
              height: alto,
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  for (var i = 0; i < ops.length; i++)
                    Positioned(
                      left: slotPos(i).dx,
                      top: slotPos(i).dy,
                      width: anchoSlot,
                      height: _altoSlot,
                      child: _Objetivo(
                        key: ValueKey('objetivo_${ops[i].id}'),
                        opcion: ops[i],
                        skin: skin,
                        elegido: ops[i].id == seleccion,
                        lectura: lectura,
                        onTap: () => onElegir(ops[i].id),
                      ),
                    ),
                  AnimatedPositioned(
                    key: const ValueKey('personaje'),
                    duration: dur,
                    curve: Tokens.curva,
                    left: destino.dx,
                    top: destino.dy,
                    width: _personaje,
                    height: _personaje,
                    child: IgnorePointer(
                      child: AnimatedScale(
                        duration: dur,
                        scale: idx < 0 ? 1.0 : 1.1,
                        child: SkinImage(
                          skin: skin,
                          rol: RolSkin.personaje,
                          size: _personaje,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: Tokens.espM),
            RetroMinijuego(
              key: const ValueKey('retro'),
              texto: idx < 0
                  ? 'Toca el lugar que creas correcto.'
                  : '¡Muy bien! Respuesta guardada.',
              positiva: idx >= 0,
            ),
          ],
        );
      },
    );
  }
}

class _Objetivo extends StatelessWidget {
  const _Objetivo({
    super.key,
    required this.opcion,
    required this.skin,
    required this.elegido,
    required this.lectura,
    required this.onTap,
  });
  final Opcion opcion;
  final String? skin;
  final bool elegido;
  final AjustesLectura lectura;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    return Semantics(
      container: true,
      button: true,
      selected: elegido,
      label: 'Opción: ${opcion.texto}',
      onTap: onTap,
      child: ExcludeSemantics(
        child: Presionable(
          child: InkWell(
            borderRadius: BorderRadius.circular(20),
            onTap: onTap,
            child: Stack(
              alignment: Alignment.center,
              children: [
                Positioned.fill(
                  child: SkinImage(
                    skin: skin,
                    rol: RolSkin.objetivo,
                    fit: BoxFit.fill,
                  ),
                ),
                Container(
                  margin: const EdgeInsets.symmetric(horizontal: 8),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: p.superficie.withValues(alpha: 0.92),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: elegido ? p.primario : p.borde,
                      width: elegido ? 3 : 2,
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (elegido) ...[
                        Icon(Icons.check_circle, color: p.primario, size: 22),
                        const SizedBox(width: 6),
                      ],
                      Flexible(
                        child: Text(
                          opcion.texto,
                          textAlign: TextAlign.center,
                          maxLines: 3,
                          overflow: TextOverflow.ellipsis,
                          style:
                              estiloLectura(
                                context,
                                lectura,
                                peso: FontWeight.w600,
                                color: p.texto,
                              ).copyWith(
                                fontSize: lectura.letra
                                    .clamp(14, 24)
                                    .toDouble(),
                              ),
                        ),
                      ),
                    ],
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
