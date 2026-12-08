import 'package:flutter/material.dart';

import '../models/asignacion.dart';

/// Aplica `settings.letra` / `espaciado` del profesor (se suma al escalado del usuario).
TextStyle estiloLectura(
  BuildContext context,
  AjustesLectura l, {
  FontWeight? peso,
  Color? color,
}) {
  return TextStyle(
    fontSize: l.letra.toDouble(),
    height: l.espaciado ? 1.7 : 1.3,
    letterSpacing: l.espaciado ? 1.0 : 0,
    wordSpacing: l.espaciado ? 3 : 0,
    fontWeight: peso,
    color: color,
  );
}
