import 'package:flutter/material.dart';

import '../../theme/app_theme.dart';

IconData iconoLogro(String code) => switch (code) {
  'PRIMER_PASO' => Icons.flag,
  'CONSTANCIA' => Icons.event_available,
  'RACHA_SEMANAL' => Icons.local_fire_department,
  'EXPLORADOR' => Icons.explore,
  _ => Icons.emoji_events,
};

/// Color de la medalla por insignia, tomado de la paleta (así respeta oscuro, acento y alto contraste).
Color colorLogro(String code, Paleta p) => switch (code) {
  'PRIMER_PASO' => p.primario,
  'CONSTANCIA' => p.ok,
  'RACHA_SEMANAL' => p.aviso,
  'EXPLORADOR' => p.acento,
  _ => p.primario,
};

/// Medalla de una insignia. Ganada: a color con aro y estrella. Por ganar: gris suave con candado
/// (el estado se distingue por icono y por texto, nunca solo por color).
class MedallaLogro extends StatelessWidget {
  const MedallaLogro({
    super.key,
    required this.code,
    required this.ganada,
    this.tamano = 72,
    this.paleta,
  });
  final String code;
  final bool ganada;
  final double tamano;

  /// Paleta fija (la tarjeta para compartir); si es null usa la del tema.
  final Paleta? paleta;

  @override
  Widget build(BuildContext context) {
    final p = paleta ?? AppTheme.paleta(context);
    final color = colorLogro(code, p);
    final sobre = ThemeData.estimateBrightnessForColor(color) == Brightness.dark
        ? Colors.white
        : Colors.black;
    final chico = tamano * 0.3;
    return ExcludeSemantics(
      child: SizedBox(
        width: tamano,
        height: tamano,
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            Positioned.fill(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: ganada ? color : p.superficieSuave,
                  border: Border.all(
                    color: ganada ? p.superficie : p.borde,
                    width: tamano * 0.06,
                  ),
                  boxShadow: ganada
                      ? [
                          BoxShadow(
                            color: color.withValues(alpha: 0.35),
                            blurRadius: tamano * 0.18,
                          ),
                        ]
                      : null,
                ),
                child: Icon(
                  iconoLogro(code),
                  size: tamano * 0.5,
                  color: ganada ? sobre : p.textoSuave.withValues(alpha: 0.55),
                ),
              ),
            ),
            Positioned(
              right: -chico * 0.1,
              bottom: -chico * 0.1,
              child: Container(
                width: chico,
                height: chico,
                decoration: BoxDecoration(
                  color: ganada ? p.ok : p.superficie,
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: ganada ? p.superficie : p.borde,
                    width: 2,
                  ),
                ),
                child: Icon(
                  ganada ? Icons.check : Icons.lock_outline,
                  size: chico * 0.65,
                  color: ganada ? Colors.white : p.textoSuave,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
