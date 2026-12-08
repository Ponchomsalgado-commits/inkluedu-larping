import 'package:flutter/material.dart';

import 'camino_aventura.dart';
import 'confeti.dart';
import 'mascota.dart';
import 'tema_juego.dart';

/// Cabecera compacta del resumen final: mascota celebrando y estrellas.
/// El confeti ([ConfetiTema]) se coloca en un Stack por encima de la pantalla.
class CelebracionFinal extends StatelessWidget {
  const CelebracionFinal({
    super.key,
    required this.tema,
    required this.estrellas,
  });
  final TemaJuego tema;
  final int estrellas;

  @override
  Widget build(BuildContext context) {
    final b = Theme.of(context).brightness;
    return Container(
      key: const ValueKey('celebracion_final'),
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: 8),
      color: tema.suave(b),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Mascota(
            color: tema.acento(b),
            estado: EstadoMascota.celebra,
            pulso: 1,
            tamano: 56,
          ),
          const SizedBox(width: 16),
          EstrellasResumen(ganadas: estrellas),
        ],
      ),
    );
  }
}

/// Capa de confeti con los colores del tema (y acentos alegres).
class ConfetiTema extends StatelessWidget {
  const ConfetiTema({super.key, required this.tema});
  final TemaJuego tema;

  @override
  Widget build(BuildContext context) {
    final b = Theme.of(context).brightness;
    return Confeti(
      colores: [
        tema.acento(b),
        const Color(0xFFE9A010),
        const Color(0xFFE5528B),
        const Color(0xFF2FA4D8),
        const Color(0xFF55B86A),
      ],
    );
  }
}
