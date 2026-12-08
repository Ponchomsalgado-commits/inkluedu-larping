import 'package:flutter/material.dart';

/// Rol de una imagen de skin. Archivos: `assets/minigames/SKIN/ROL.png`
enum RolSkin { fondo, personaje, objetivo }

class SkinAssets {
  /// Skins con imágenes incluidas en la app.
  static const conocidos = ['rana_nenufar', 'mariposa_flor'];

  static String ruta(String skin, RolSkin rol) =>
      'assets/minigames/$skin/${rol.name}.png';
}

/// Imagen de skin con **skin de reserva**: si el asset no existe (skin desconocido
/// o aún sin imágenes), dibuja figuras genéricas en vez de romperse.
class SkinImage extends StatelessWidget {
  const SkinImage({
    super.key,
    required this.skin,
    required this.rol,
    this.size,
    this.fit = BoxFit.contain,
  });

  final String? skin;
  final RolSkin rol;
  final double? size;
  final BoxFit fit;

  @override
  Widget build(BuildContext context) {
    final s = skin;
    if (s == null || s.isEmpty) return _generica(context);
    return ExcludeSemantics(
      child: Image.asset(
        SkinAssets.ruta(s, rol),
        width: size,
        height: size,
        fit: fit,
        errorBuilder: (ctx, _, _) => _generica(ctx),
      ),
    );
  }

  Widget _generica(BuildContext context) {
    final c = Theme.of(context).colorScheme;
    switch (rol) {
      case RolSkin.fondo:
        return DecoratedBox(
          key: const ValueKey('skin_generica_fondo'),
          decoration: BoxDecoration(color: c.primaryContainer),
        );
      case RolSkin.personaje:
        return Container(
          key: const ValueKey('skin_generica_personaje'),
          width: size,
          height: size,
          decoration: BoxDecoration(color: c.tertiary, shape: BoxShape.circle),
        );
      case RolSkin.objetivo:
        return Container(
          key: const ValueKey('skin_generica_objetivo'),
          width: size,
          height: size,
          decoration: BoxDecoration(
            color: c.secondaryContainer,
            borderRadius: BorderRadius.circular(40),
          ),
        );
    }
  }
}
