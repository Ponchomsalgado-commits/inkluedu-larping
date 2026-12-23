import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';

import '../services/ajustes_controller.dart';
import '../services/api_services.dart';
import '../theme/app_theme.dart';

/// Foto de perfil redonda. Mientras carga, si no hay foto o si falla la red,
/// muestra la inicial del nombre con los colores del tema.
class AvatarPerfil extends StatelessWidget {
  const AvatarPerfil({
    super.key,
    required this.avatarId,
    required this.nombre,
    this.tamano = 48,
    this.version,
  });

  final String? avatarId;
  final String nombre;
  final double tamano;
  final num? version;

  String get _inicial {
    final n = nombre.trim();
    return n.isEmpty ? '?' : n.substring(0, 1).toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    final respaldo = Container(
      width: tamano,
      height: tamano,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: p.primarioSuave, shape: BoxShape.circle),
      child: Text(
        _inicial,
        style: TextStyle(
          color: p.texto,
          fontSize: tamano * 0.42,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
    final id = avatarId;
    return Semantics(
      image: true,
      label: nombre.trim().isEmpty ? 'Foto de perfil' : 'Foto de $nombre',
      child: ExcludeSemantics(
        child: SizedBox(
          width: tamano,
          height: tamano,
          child: id == null
              ? respaldo
              : ClipOval(
                  child: CachedNetworkImage(
                    imageUrl: urlPerfil(id, version),
                    width: tamano,
                    height: tamano,
                    // Decodifica al tamaño en pantalla, no los 512 px originales.
                    memCacheWidth: (tamano * MediaQuery.devicePixelRatioOf(context))
                        .round(),
                    fit: BoxFit.cover,
                    fadeInDuration: movimientoReducido(context)
                        ? Duration.zero
                        : Tokens.movNormal,
                    placeholder: (context, url) => respaldo,
                    errorWidget: (context, url, error) => respaldo,
                  ),
                ),
        ),
      ),
    );
  }
}
