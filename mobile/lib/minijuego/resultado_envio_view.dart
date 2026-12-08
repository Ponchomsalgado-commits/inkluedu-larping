import 'package:flutter/material.dart';

import '../models/asignacion.dart';
import '../services/cola_envios.dart';
import '../theme/app_theme.dart';

/// Pantalla de resultado según el estado del envío. Tono siempre positivo;
/// sin «Intentar de nuevo» (D3: un intento por asignación).
class ResultadoEnvioView extends StatelessWidget {
  const ResultadoEnvioView({
    super.key,
    required this.estado,
    this.resultado,
    this.motivo,
    required this.onVolver,
  });

  final EstadoEnvio estado;
  final ResultadoIntento? resultado;
  final String? motivo; // motivo legible si se rechazó
  final VoidCallback onVolver;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    late IconData icono;
    late String titulo;
    late String mensaje;
    switch (estado) {
      case EstadoEnvio.enviando:
        icono = Icons.cloud_upload_outlined;
        titulo = 'Enviando tus respuestas…';
        mensaje = 'Un momento, por favor.';
      case EstadoEnvio.exito:
        icono = Icons.emoji_events;
        titulo = '¡Terminaste la actividad!';
        mensaje = resultado == null
            ? 'Tus respuestas se enviaron. ¡Buen trabajo!'
            : 'Acertaste ${resultado!.score} de ${resultado!.total}. ¡Gracias por esforzarte!';
      case EstadoEnvio.pendiente:
        icono = Icons.cloud_queue;
        titulo = '¡Respuestas guardadas!';
        mensaje =
            'Se enviarán solas cuando haya conexión. No tienes que hacer nada.';
      case EstadoEnvio.rechazado:
        icono = Icons.info_outline;
        titulo = 'No pudimos enviar tus respuestas';
        mensaje = motivo ?? 'Pídele ayuda a tu profesor o profesora. Tus demás actividades siguen igual.';
    }
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(Tokens.espXl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (estado == EstadoEnvio.enviando)
              Semantics(
                label: 'Enviando',
                liveRegion: true,
                child: const CircularProgressIndicator(),
              )
            else
              ExcludeSemantics(
                child: Container(
                  width: 128,
                  height: 128,
                  decoration: BoxDecoration(
                    color: estado == EstadoEnvio.exito
                        ? p.okSuave
                        : p.primarioSuave,
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    icono,
                    size: 64,
                    color: estado == EstadoEnvio.exito ? p.ok : p.primario,
                  ),
                ),
              ),
            const SizedBox(height: Tokens.espXl),
            Semantics(
              liveRegion: true,
              child: Text(
                titulo,
                key: const ValueKey('resultado_titulo'),
                style: t.textTheme.headlineMedium,
                textAlign: TextAlign.center,
              ),
            ),
            const SizedBox(height: 12),
            Text(
              mensaje,
              key: const ValueKey('resultado_mensaje'),
              style: t.textTheme.bodyLarge,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 28),
            if (estado != EstadoEnvio.enviando)
              FilledButton.icon(
                key: const ValueKey('volver_bandeja'),
                onPressed: onVolver,
                icon: const Icon(Icons.home),
                label: const Text('Volver a mis actividades'),
              ),
          ],
        ),
      ),
    );
  }
}
