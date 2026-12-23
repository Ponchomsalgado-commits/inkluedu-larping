import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';

import '../services/ajustes_controller.dart';
import '../services/api_services.dart';
import '../theme/app_theme.dart';

/// Banner rectangular de perfil. Sin banner o si falla la carga, degradado suave.
class BannerPerfil extends StatelessWidget {
  const BannerPerfil({
    super.key,
    required this.bannerId,
    this.alto = 120,
    this.version,
    this.radio = Tokens.radioLg,
    this.child,
  });

  final String? bannerId;
  final double alto;
  final num? version;
  final double radio;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    final degradado = DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [p.primarioSuave, p.primario.withValues(alpha: 0.55)],
        ),
      ),
      child: const SizedBox.expand(),
    );
    final id = bannerId;
    return ExcludeSemantics(
      child: ClipRRect(
        borderRadius: BorderRadius.circular(radio),
        child: SizedBox(
          height: alto,
          width: double.infinity,
          child: Stack(
            fit: StackFit.expand,
            children: [
              degradado,
              if (id != null)
                CachedNetworkImage(
                  imageUrl: urlPerfil(id, version),
                  // Decodifica al ancho de pantalla, no los 1500 px originales.
                  memCacheWidth:
                      (MediaQuery.sizeOf(context).width *
                              MediaQuery.devicePixelRatioOf(context))
                          .round()
                          .clamp(1, 1500),
                  fit: BoxFit.cover,
                  fadeInDuration: movimientoReducido(context)
                      ? Duration.zero
                      : Tokens.movNormal,
                  placeholder: (context, url) => const SizedBox.shrink(),
                  errorWidget: (context, url, error) => const SizedBox.shrink(),
                ),
              ?child,
            ],
          ),
        ),
      ),
    );
  }
}
