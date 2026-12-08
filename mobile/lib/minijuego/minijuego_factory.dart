import 'package:flutter/material.dart';

import '../models/asignacion.dart';
import '../theme/app_theme.dart';
import 'opcion_multiple_widget.dart';
import 'seleccionar_objetivo_widget.dart';

const mensajeTipoDesconocido =
    'Este minijuego necesita una versión más nueva de la app';

/// Tipos de minijuego que esta versión sabe dibujar.
const tiposSoportados = ['seleccionar_objetivo', 'opcion_multiple'];

bool tipoSoportado(String? type) => tiposSoportados.contains(type);

/// Fábrica: UN widget por `type` (mecánica), nunca por `skin`.
/// El skin solo cambia las imágenes (con figuras genéricas de reserva).
Widget construirMinijuego({
  required String? type,
  required String? skin,
  required Pregunta pregunta,
  required int? seleccion,
  required ValueChanged<int> onElegir,
  AjustesLectura lectura = const AjustesLectura(),
}) {
  switch (type) {
    case 'seleccionar_objetivo':
      return SeleccionarObjetivoWidget(
        key: ValueKey('so_${pregunta.id}'),
        pregunta: pregunta,
        skin: skin,
        seleccion: seleccion,
        onElegir: onElegir,
        lectura: lectura,
      );
    case 'opcion_multiple':
      return OpcionMultipleWidget(
        key: ValueKey('om_${pregunta.id}'),
        pregunta: pregunta,
        seleccion: seleccion,
        onElegir: onElegir,
        lectura: lectura,
      );
    default:
      return const TipoDesconocidoWidget();
  }
}

class TipoDesconocidoWidget extends StatelessWidget {
  const TipoDesconocidoWidget({super.key});

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.all(24),
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(
          Icons.system_update,
          size: 56,
          color: AppTheme.paleta(context).primario,
        ),
        const SizedBox(height: 12),
        Text(
          mensajeTipoDesconocido,
          textAlign: TextAlign.center,
          style: Theme.of(context).textTheme.titleMedium,
        ),
      ],
    ),
  );
}
