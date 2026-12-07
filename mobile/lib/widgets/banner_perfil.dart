import 'package:flutter/material.dart';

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
                Image.network(
                  urlPerfil(id, version),
                  fit: BoxFit.cover,
                  frameBuilder: (context, child, frame, sync) =>
                      frame == null && !sync ? const SizedBox.shrink() : child,
                  errorBuilder: (context, error, stack) => const SizedBox.shrink(),
                ),
              ?child,
            ],
          ),
        ),
      ),
    );
  }
}
