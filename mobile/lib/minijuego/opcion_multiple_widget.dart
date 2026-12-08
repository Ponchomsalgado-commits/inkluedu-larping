import 'package:flutter/material.dart';

import '../models/asignacion.dart';
import '../theme/app_theme.dart';
import '../widgets/presionable.dart';
import 'estilo_lectura.dart';

/// Mecánica `opcion_multiple`: lista de opciones grandes (>= 56 dp de alto).
class OpcionMultipleWidget extends StatelessWidget {
  const OpcionMultipleWidget({
    super.key,
    required this.pregunta,
    required this.seleccion,
    required this.onElegir,
    this.lectura = const AjustesLectura(),
  });

  final Pregunta pregunta;
  final int? seleccion;
  final ValueChanged<int> onElegir;
  final AjustesLectura lectura;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final o in pregunta.opciones) ...[
          Semantics(
            container: true,
            button: true,
            selected: o.id == seleccion,
            label: 'Opción: ${o.texto}',
            onTap: () => onElegir(o.id),
            child: ExcludeSemantics(
              child: Presionable(
                child: Material(
                  color: o.id == seleccion ? p.primarioSuave : p.superficie,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(Tokens.radioMd),
                    side: BorderSide(
                      color: o.id == seleccion ? p.primario : p.borde,
                      width: o.id == seleccion ? 3 : 2,
                    ),
                  ),
                  child: InkWell(
                    key: ValueKey('opcion_${o.id}'),
                    borderRadius: BorderRadius.circular(Tokens.radioMd),
                    onTap: () => onElegir(o.id),
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(minHeight: 64),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: Tokens.espL,
                          vertical: Tokens.espM,
                        ),
                        child: Row(
                          children: [
                            Icon(
                              o.id == seleccion
                                  ? Icons.check_circle
                                  : Icons.radio_button_unchecked,
                              color: o.id == seleccion
                                  ? p.primario
                                  : p.textoSuave,
                              size: 28,
                            ),
                            const SizedBox(width: Tokens.espM),
                            Expanded(
                              child: Text(
                                o.texto,
                                style: estiloLectura(
                                  context,
                                  lectura,
                                  peso: FontWeight.w600,
                                  color: p.texto,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(height: Tokens.espL),
        ],
        RetroMinijuego(
          key: const ValueKey('retro'),
          texto: seleccion == null
              ? 'Elige una opción.'
              : '¡Muy bien! Respuesta guardada.',
          positiva: seleccion != null,
        ),
      ],
    );
  }
}

/// Retroalimentación inmediata y positiva (icono + texto, nunca solo color).
/// Compartida por las mecánicas de minijuego.
class RetroMinijuego extends StatelessWidget {
  const RetroMinijuego({
    super.key,
    required this.texto,
    required this.positiva,
  });
  final String texto;
  final bool positiva;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    return Semantics(
      liveRegion: true,
      container: true,
      child: Container(
        padding: const EdgeInsets.symmetric(
          horizontal: Tokens.espL,
          vertical: Tokens.espM,
        ),
        decoration: BoxDecoration(
          color: positiva ? p.okSuave : p.superficieSuave,
          borderRadius: BorderRadius.circular(Tokens.radioMd),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              positiva ? Icons.check_circle : Icons.touch_app,
              color: positiva ? p.ok : p.textoSuave,
            ),
            const SizedBox(width: Tokens.espS),
            Flexible(
              child: Text(
                texto,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: Tokens.tamGrande,
                  fontWeight: FontWeight.w700,
                  color: positiva ? p.ok : p.texto,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
