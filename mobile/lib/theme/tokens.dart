// GENERADO por design/generar-tokens.mjs desde design/tokens.json. No editar a mano.
import 'package:flutter/animation.dart';
import 'package:flutter/painting.dart';

class Paleta {
  const Paleta({
    required this.fondo,
    required this.superficie,
    required this.superficieSuave,
    required this.texto,
    required this.textoSuave,
    required this.primario,
    required this.primarioTexto,
    required this.primarioSuave,
    required this.acento,
    required this.acentoTexto,
    required this.borde,
    required this.ok,
    required this.okSuave,
    required this.aviso,
    required this.avisoSuave,
    required this.error,
    required this.errorSuave,
    required this.foco,
  });
  final Color fondo;
  final Color superficie;
  final Color superficieSuave;
  final Color texto;
  final Color textoSuave;
  final Color primario;
  final Color primarioTexto;
  final Color primarioSuave;
  final Color acento;
  final Color acentoTexto;
  final Color borde;
  final Color ok;
  final Color okSuave;
  final Color aviso;
  final Color avisoSuave;
  final Color error;
  final Color errorSuave;
  final Color foco;

  static const claro = Paleta(
    fondo: Color(0xFFF5F3EE),
    superficie: Color(0xFFFFFFFF),
    superficieSuave: Color(0xFFECEEF6),
    texto: Color(0xFF1E2433),
    textoSuave: Color(0xFF4B5365),
    primario: Color(0xFF3D4FB8),
    primarioTexto: Color(0xFFFFFFFF),
    primarioSuave: Color(0xFFE4E8FA),
    acento: Color(0xFFF2A33A),
    acentoTexto: Color(0xFF2A1A00),
    borde: Color(0xFFC9CEDC),
    ok: Color(0xFF14753F),
    okSuave: Color(0xFFE1F3E8),
    aviso: Color(0xFF8F5200),
    avisoSuave: Color(0xFFFFF0D6),
    error: Color(0xFFB3261E),
    errorSuave: Color(0xFFFCE6E4),
    foco: Color(0xFFD97706),
  );

  static const alto = Paleta(
    fondo: Color(0xFF000000),
    superficie: Color(0xFF000000),
    superficieSuave: Color(0xFF1A1A1A),
    texto: Color(0xFFFFFFFF),
    textoSuave: Color(0xFFF0F0F0),
    primario: Color(0xFFFFE600),
    primarioTexto: Color(0xFF000000),
    primarioSuave: Color(0xFF2B2800),
    acento: Color(0xFF7DF9FF),
    acentoTexto: Color(0xFF000000),
    borde: Color(0xFFFFFFFF),
    ok: Color(0xFF7DFFB0),
    okSuave: Color(0xFF06240F),
    aviso: Color(0xFFFFD54F),
    avisoSuave: Color(0xFF2B2100),
    error: Color(0xFFFF8A8A),
    errorSuave: Color(0xFF2B0A0A),
    foco: Color(0xFF00E5FF),
  );
}

class Tokens {
  static const double radioSm = 10.0;
  static const double radioMd = 16.0;
  static const double radioLg = 24.0;
  static const double radioPill = 999.0;
  static const double espXs = 4.0;
  static const double espS = 8.0;
  static const double espM = 12.0;
  static const double espL = 16.0;
  static const double espXl = 24.0;
  static const double espXxl = 32.0;
  static const double tamChico = 14.0;
  static const double tamCuerpo = 17.0;
  static const double tamGrande = 20.0;
  static const double tamTitulo = 24.0;
  static const double tamPantalla = 30.0;
  static const String familia = 'AtkinsonHyperlegible';
  static const double interlineado = 1.5;
  static const double objetivoTactil = 52.0;
  static const Duration movRapido = Duration(milliseconds: 120);
  static const Duration movNormal = Duration(milliseconds: 220);
  static const Curve curva = Cubic(0.2, 0.8, 0.2, 1);
  static const double presion = 0.97;
  static const List<BoxShadow> sombraSuave = [
    BoxShadow(color: Color(0x121E2433), offset: Offset(0, 2), blurRadius: 8),
  ];
  static const List<BoxShadow> sombraMedia = [
    BoxShadow(color: Color(0x1a1E2433), offset: Offset(0, 6), blurRadius: 18),
  ];
}
