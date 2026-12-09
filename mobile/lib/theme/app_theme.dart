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

/// Fuente de lectura que el alumno puede elegir (menú «Fuente»).
class FuenteApp {
  const FuenteApp(this.id, this.nombre, this.familia, this.descripcion);
  final String id;
  final String nombre;
  final String familia;
  final String descripcion;

  static const atkinson = FuenteApp(
    'atkinson',
    'Atkinson Hyperlegible',
    Tokens.familia,
    'Letras muy distintas entre sí. La de siempre en InkluEdu.',
  );
  static const lexend = FuenteApp(
    'lexend',
    'Lexend',
    'Lexend',
    'Letras anchas y separadas, pensadas para leer con más fluidez.',
  );
  static const openDyslexic = FuenteApp(
    'opendyslexic',
    'OpenDyslexic',
    'OpenDyslexic',
    'Letras con base pesada, para que no se «muevan» al leer.',
  );

  static const todas = <FuenteApp>[atkinson, lexend, openDyslexic];

  static FuenteApp porId(String? id) =>
      todas.firstWhere((f) => f.id == id, orElse: () => atkinson);
}

/// Lleva la [Paleta] activa (base + acento) dentro del tema, para que
/// `AppTheme.paleta(context)` la devuelva tal cual.
class PaletaTema extends ThemeExtension<PaletaTema> {
  const PaletaTema(this.paleta);
  final Paleta paleta;

  @override
  PaletaTema copyWith({Paleta? paleta}) => PaletaTema(paleta ?? this.paleta);

  /// Transición suave entre paletas: sin ella los widgets que leen la paleta
  /// saltaban a mitad de la animación del tema mientras el resto se fundía.
  @override
  PaletaTema lerp(ThemeExtension<PaletaTema>? other, double t) {
    if (other is! PaletaTema) return this;
    final a = paleta, b = other.paleta;
    Color c(Color x, Color y) => Color.lerp(x, y, t)!;
    return PaletaTema(
      Paleta(
        fondo: c(a.fondo, b.fondo),
        superficie: c(a.superficie, b.superficie),
        superficieSuave: c(a.superficieSuave, b.superficieSuave),
        texto: c(a.texto, b.texto),
        textoSuave: c(a.textoSuave, b.textoSuave),
        primario: c(a.primario, b.primario),
        primarioTexto: c(a.primarioTexto, b.primarioTexto),
        primarioSuave: c(a.primarioSuave, b.primarioSuave),
        acento: c(a.acento, b.acento),
        acentoTexto: c(a.acentoTexto, b.acentoTexto),
        borde: c(a.borde, b.borde),
        ok: c(a.ok, b.ok),
        okSuave: c(a.okSuave, b.okSuave),
        aviso: c(a.aviso, b.aviso),
        avisoSuave: c(a.avisoSuave, b.avisoSuave),
        error: c(a.error, b.error),
        errorSuave: c(a.errorSuave, b.errorSuave),
        foco: c(a.foco, b.foco),
      ),
    );
  }
}

/// Tema "Calma": mismos tokens que la web (design/tokens.json → tokens.dart).
/// Para cambiar colores, radios o tipografía edita design/tokens.json y ejecuta
/// `node design/generar-tokens.mjs`; no edites tokens.dart a mano.
/// El tema se compone de: paleta base (claro/oscuro/alto) + acento + fuente + espaciado.
class AppTheme {
  static final Map<String, ThemeData> _memo = {};

  static ThemeData _componer(
    String clave,
    Paleta base,
    Brightness brillo, {
    AcentoColores? acento,
    String? fuente,
    bool amplio = false,
    bool contraste = false,
  }) {
    final familia = FuenteApp.porId(fuente).familia;
    return _memo.putIfAbsent(
      '$clave|${acento?.primario.toARGB32()}|$familia|$amplio',
      () => _base(
        acento == null ? base : base.conAcento(acento),
        brillo,
        contraste: contraste,
        familia: familia,
        amplio: amplio,
      ),
    );
  }

  static ThemeData claro({
    Acento? acento,
    String? fuente,
    bool amplio = false,
  }) => _componer(
    'claro',
    Paleta.claro,
    Brightness.light,
    acento: acento?.claro,
    fuente: fuente,
    amplio: amplio,
  );

  /// Modo oscuro suave (distinto del alto contraste).
  static ThemeData oscuro({
    Acento? acento,
    String? fuente,
    bool amplio = false,
  }) => _componer(
    'oscuro',
    Paleta.oscuro,
    Brightness.dark,
    acento: acento?.oscuro,
    fuente: fuente,
    amplio: amplio,
  );

  /// Alto contraste: fondo negro, texto blanco, acentos amarillos (AAA). Ignora el acento.
  static ThemeData altoContraste({String? fuente, bool amplio = false}) =>
      _componer(
        'alto',
        Paleta.alto,
        Brightness.dark,
        fuente: fuente,
        amplio: amplio,
        contraste: true,
      );

  /// Paleta activa a partir del tema (incluye acento y modo oscuro).
  static Paleta paleta(BuildContext context) {
    final t = Theme.of(context);
    return t.extension<PaletaTema>()?.paleta ??
        (t.brightness == Brightness.dark ? Paleta.alto : Paleta.claro);
  }

  static ThemeData _base(
    Paleta p,
    Brightness brillo, {
    bool contraste = false,
    String familia = Tokens.familia,
    bool amplio = false,
  }) {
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
    final forma = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(Tokens.radioMd),
    );
    final texto = TextStyle(
      fontSize: Tokens.tamGrande,
      fontWeight: FontWeight.w700,
    );

    return ThemeData(
      useMaterial3: true,
      fontFamily: familia,
      colorScheme: scheme,
      scaffoldBackgroundColor: p.fondo,
      visualDensity: VisualDensity.standard,
      materialTapTargetSize: MaterialTapTargetSize.padded,
      // Sin salpicadura grande: respuesta inmediata y calmada al tocar.
      splashFactory: InkRipple.splashFactory,
      textTheme: _texto(p, amplio),
      extensions: [PaletaTema(p)],
      appBarTheme: AppBarTheme(
        backgroundColor: p.fondo,
        foregroundColor: p.texto,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
          fontFamily: familia,
          fontSize: Tokens.tamTitulo,
          fontWeight: FontWeight.w700,
          color: p.texto,
        ),
      ),
      cardTheme: CardThemeData(
        color: p.superficie,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Tokens.radioLg),
          side: borde,
        ),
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
          textStyle: TextStyle(
            fontSize: Tokens.tamCuerpo,
            fontWeight: FontWeight.w700,
          ),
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
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Tokens.radioMd),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: p.superficie,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(Tokens.radioMd),
          borderSide: BorderSide(color: p.borde, width: 2),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(Tokens.radioMd),
          borderSide: BorderSide(color: p.borde, width: 2),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(Tokens.radioMd),
          borderSide: BorderSide(color: p.primario, width: 3),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(Tokens.radioMd),
          borderSide: BorderSide(color: p.error, width: 2),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(Tokens.radioMd),
          borderSide: BorderSide(color: p.error, width: 3),
        ),
        contentPadding: const EdgeInsets.symmetric(
          horizontal: Tokens.espL,
          vertical: Tokens.espL,
        ),
        labelStyle: TextStyle(color: p.textoSuave, fontSize: Tokens.tamCuerpo),
      ),
      navigationBarTheme: NavigationBarThemeData(
        height: 72,
        backgroundColor: p.superficie,
        surfaceTintColor: Colors.transparent,
        indicatorColor: p.primarioSuave,
        indicatorShape: const StadiumBorder(),
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
        labelTextStyle: WidgetStateProperty.resolveWith(
          (s) => TextStyle(
            fontFamily: familia,
            fontSize: Tokens.tamChico,
            fontWeight: s.contains(WidgetState.selected)
                ? FontWeight.w700
                : FontWeight.w400,
            color: p.texto,
          ),
        ),
        iconTheme: WidgetStateProperty.resolveWith(
          (s) => IconThemeData(
            size: 26,
            color: s.contains(WidgetState.selected) ? p.primario : p.textoSuave,
          ),
        ),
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
          textStyle: TextStyle(
            fontSize: Tokens.tamCuerpo,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
      dividerTheme: DividerThemeData(color: p.borde, space: Tokens.espXl),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Tokens.radioMd),
        ),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: p.superficie,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Tokens.radioLg),
        ),
      ),
    );
  }

  /// Jerarquía clara: pocos tamaños, con peso para distinguir (no solo tamaño).
  static TextTheme _texto(Paleta p, bool amplio) => _espaciar(
    TextTheme(
      headlineLarge: TextStyle(
        fontSize: Tokens.tamPantalla,
        fontWeight: FontWeight.w700,
        height: 1.2,
        color: p.texto,
      ),
      headlineMedium: TextStyle(
        fontSize: Tokens.tamTitulo + 2,
        fontWeight: FontWeight.w700,
        height: 1.2,
        color: p.texto,
      ),
      titleLarge: TextStyle(
        fontSize: Tokens.tamTitulo,
        fontWeight: FontWeight.w700,
        height: 1.25,
        color: p.texto,
      ),
      titleMedium: TextStyle(
        fontSize: Tokens.tamGrande,
        fontWeight: FontWeight.w700,
        height: 1.3,
        color: p.texto,
      ),
      bodyLarge: TextStyle(
        fontSize: Tokens.tamCuerpo + 1,
        height: Tokens.interlineado,
        color: p.texto,
      ),
      bodyMedium: TextStyle(
        fontSize: Tokens.tamCuerpo,
        height: Tokens.interlineado,
        color: p.texto,
      ),
      bodySmall: TextStyle(
        fontSize: Tokens.tamChico,
        height: 1.4,
        color: p.textoSuave,
      ),
      labelLarge: TextStyle(
        fontSize: Tokens.tamGrande,
        fontWeight: FontWeight.w700,
        color: p.texto,
      ),
    ),
    amplio,
  );

  /// Espaciado amplio: más aire entre letras, palabras y líneas (ayuda a no perder la línea).
  static TextTheme _espaciar(TextTheme t, bool amplio) {
    if (!amplio) return t;
    TextStyle? a(TextStyle? e) => e?.copyWith(
      letterSpacing: 0.8,
      wordSpacing: 3,
      height: (e.height ?? 1.3) + 0.2,
    );
    return t.copyWith(
      headlineLarge: a(t.headlineLarge),
      headlineMedium: a(t.headlineMedium),
      titleLarge: a(t.titleLarge),
      titleMedium: a(t.titleMedium),
      bodyLarge: a(t.bodyLarge),
      bodyMedium: a(t.bodyMedium),
      bodySmall: a(t.bodySmall),
      labelLarge: a(t.labelLarge),
    );
  }
}
