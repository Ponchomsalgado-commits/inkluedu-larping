import 'package:flutter/material.dart';

import 'tokens.dart';

export 'tokens.dart';

/// Colores de estado: se distinguen por icono Y color (nunca solo color).
class EstadoVisual {
  const EstadoVisual(this.icono, this.color, this.etiqueta);
  final IconData icono;
  final Color color;
  final String etiqueta;
}

/// Tema "Calma": mismos tokens que la web (design/tokens.json → tokens.dart).
/// Para cambiar colores, radios o tipografía edita design/tokens.json y ejecuta
/// `node design/generar-tokens.mjs`; no edites tokens.dart a mano.
class AppTheme {
  static ThemeData claro() => _base(Paleta.claro, Brightness.light);

  /// Alto contraste: fondo negro, texto blanco, acentos amarillos (AAA).
  static ThemeData altoContraste() => _base(Paleta.alto, Brightness.dark, contraste: true);

  /// Paleta activa a partir del tema (para widgets propios: chips, avatares, banners…).
  static Paleta paleta(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? Paleta.alto : Paleta.claro;

  static ThemeData _base(Paleta p, Brightness brillo, {bool contraste = false}) {
    final scheme = ColorScheme(
      brightness: brillo,
      primary: p.primario,
      onPrimary: p.primarioTexto,
      primaryContainer: p.primarioSuave,
      onPrimaryContainer: contraste ? p.texto : p.primario,
      secondary: p.acento,
      onSecondary: p.acentoTexto,
      error: p.error,
      onError: contraste ? Colors.black : Colors.white,
      errorContainer: p.errorSuave,
      onErrorContainer: p.error,
      surface: p.fondo,
      onSurface: p.texto,
      onSurfaceVariant: p.textoSuave,
      surfaceContainerLowest: p.superficie,
      surfaceContainerLow: p.superficie,
      surfaceContainer: p.superficie,
      surfaceContainerHigh: p.superficieSuave,
      surfaceContainerHighest: p.superficieSuave,
      outline: p.borde,
      outlineVariant: p.borde,
    );
    final borde = BorderSide(color: p.borde, width: contraste ? 2 : 1);
    const minimo = Size(48, Tokens.objetivoTactil);
    final forma = RoundedRectangleBorder(borderRadius: BorderRadius.circular(Tokens.radioMd));
    final texto = TextStyle(fontSize: Tokens.tamGrande, fontWeight: FontWeight.w700);

    return ThemeData(
      useMaterial3: true,
      fontFamily: Tokens.familia,
      colorScheme: scheme,
      scaffoldBackgroundColor: p.fondo,
      visualDensity: VisualDensity.standard,
      materialTapTargetSize: MaterialTapTargetSize.padded,
      // Sin salpicadura grande: respuesta inmediata y calmada al tocar.
      splashFactory: InkRipple.splashFactory,
      textTheme: _texto(p),
      appBarTheme: AppBarTheme(
        backgroundColor: p.fondo,
        foregroundColor: p.texto,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
            fontFamily: Tokens.familia,
            fontSize: Tokens.tamTitulo,
            fontWeight: FontWeight.w700,
            color: p.texto),
      ),
      cardTheme: CardThemeData(
        color: p.superficie,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(Tokens.radioLg), side: borde),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: minimo,
          padding: const EdgeInsets.symmetric(horizontal: Tokens.espXl),
          textStyle: texto,
          shape: forma,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: minimo,
          padding: const EdgeInsets.symmetric(horizontal: Tokens.espXl),
          textStyle: texto,
          foregroundColor: contraste ? p.texto : p.primario,
          side: BorderSide(color: contraste ? p.texto : p.primario, width: 2),
          shape: forma,
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          minimumSize: const Size(48, 48),
          textStyle: TextStyle(fontSize: Tokens.tamCuerpo, fontWeight: FontWeight.w700),
          shape: forma,
        ),
      ),
      iconButtonTheme: IconButtonThemeData(
        style: IconButton.styleFrom(minimumSize: const Size(48, 48)),
      ),
      floatingActionButtonTheme: FloatingActionButtonThemeData(
        backgroundColor: p.primario,
        foregroundColor: p.primarioTexto,
        elevation: contraste ? 0 : 2,
        extendedTextStyle: texto,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Tokens.radioMd)),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: p.superficie,
        border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(Tokens.radioMd),
            borderSide: BorderSide(color: p.borde, width: 2)),
        enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(Tokens.radioMd),
            borderSide: BorderSide(color: p.borde, width: 2)),
        focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(Tokens.radioMd),
            borderSide: BorderSide(color: p.primario, width: 3)),
        errorBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(Tokens.radioMd),
            borderSide: BorderSide(color: p.error, width: 2)),
        focusedErrorBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(Tokens.radioMd),
            borderSide: BorderSide(color: p.error, width: 3)),
        contentPadding: const EdgeInsets.symmetric(horizontal: Tokens.espL, vertical: Tokens.espL),
        labelStyle: TextStyle(color: p.textoSuave, fontSize: Tokens.tamCuerpo),
      ),
      navigationBarTheme: NavigationBarThemeData(
        height: 72,
        backgroundColor: p.superficie,
        surfaceTintColor: Colors.transparent,
        indicatorColor: p.primarioSuave,
        indicatorShape: const StadiumBorder(),
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
        labelTextStyle: WidgetStateProperty.resolveWith((s) => TextStyle(
            fontFamily: Tokens.familia,
            fontSize: Tokens.tamChico,
            fontWeight: s.contains(WidgetState.selected) ? FontWeight.w700 : FontWeight.w400,
            color: p.texto)),
        iconTheme: WidgetStateProperty.resolveWith((s) => IconThemeData(
            size: 26,
            color: s.contains(WidgetState.selected) ? p.primario : p.textoSuave)),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: p.superficieSuave,
        side: BorderSide.none,
        shape: const StadiumBorder(),
        labelStyle: TextStyle(color: p.texto, fontWeight: FontWeight.w700),
      ),
      segmentedButtonTheme: SegmentedButtonThemeData(
        style: SegmentedButton.styleFrom(
          minimumSize: const Size(48, 48),
          textStyle: TextStyle(fontSize: Tokens.tamCuerpo, fontWeight: FontWeight.w700),
        ),
      ),
      dividerTheme: DividerThemeData(color: p.borde, space: Tokens.espXl),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Tokens.radioMd)),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: p.superficie,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Tokens.radioLg)),
      ),
    );
  }

  /// Jerarquía clara: pocos tamaños, con peso para distinguir (no solo tamaño).
  static TextTheme _texto(Paleta p) => TextTheme(
        headlineLarge: TextStyle(fontSize: Tokens.tamPantalla, fontWeight: FontWeight.w700, height: 1.2, color: p.texto),
        headlineMedium: TextStyle(fontSize: Tokens.tamTitulo + 2, fontWeight: FontWeight.w700, height: 1.2, color: p.texto),
        titleLarge: TextStyle(fontSize: Tokens.tamTitulo, fontWeight: FontWeight.w700, height: 1.25, color: p.texto),
        titleMedium: TextStyle(fontSize: Tokens.tamGrande, fontWeight: FontWeight.w700, height: 1.3, color: p.texto),
        bodyLarge: TextStyle(fontSize: Tokens.tamCuerpo + 1, height: Tokens.interlineado, color: p.texto),
        bodyMedium: TextStyle(fontSize: Tokens.tamCuerpo, height: Tokens.interlineado, color: p.texto),
        bodySmall: TextStyle(fontSize: Tokens.tamChico, height: 1.4, color: p.textoSuave),
        labelLarge: TextStyle(fontSize: Tokens.tamGrande, fontWeight: FontWeight.w700, color: p.texto),
      );
}
