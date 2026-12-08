import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../theme/app_theme.dart';

/// Tema visual de una aventura: colores y emojis de sistema (sin assets externos).
/// Se elige de forma determinista por id de actividad, así una misma actividad
/// siempre luce igual y actividades distintas no se parecen entre sí.
class TemaJuego {
  const TemaJuego({
    required this.id,
    required this.nombre,
    required this.color,
    required this.colorSuave,
    required this.colorOscuro,
    required this.heroe,
    required this.premio,
    required this.decoracion,
    required this.forma,
  });

  final String id;
  final String nombre;

  /// Color de acento del tema (modo claro).
  final Color color;
  final Color colorSuave;

  /// Variante para modo oscuro.
  final Color colorOscuro;

  /// Emoji del personaje que avanza por el camino.
  final String heroe;

  /// Emoji de la recompensa de cada respuesta.
  final String premio;
  final List<String> decoracion;
  final FormaFondo forma;

  static const bosque = TemaJuego(
    id: 'bosque',
    nombre: 'Bosque',
    color: Color(0xFF2E7D4F),
    colorSuave: Color(0xFFDDF3E4),
    colorOscuro: Color(0xFF6FD79A),
    heroe: '🦊',
    premio: '🍄',
    decoracion: ['🌳', '🌲', '🍃'],
    forma: FormaFondo.colinas,
  );
  static const espacio = TemaJuego(
    id: 'espacio',
    nombre: 'Espacio',
    color: Color(0xFF5B3FB0),
    colorSuave: Color(0xFFE9E1FB),
    colorOscuro: Color(0xFFC0A0FF),
    heroe: '🚀',
    premio: '⭐',
    decoracion: ['🪐', '🌙', '✨'],
    forma: FormaFondo.estrellas,
  );
  static const mar = TemaJuego(
    id: 'mar',
    nombre: 'Mar',
    color: Color(0xFF0E7490),
    colorSuave: Color(0xFFD9F1F7),
    colorOscuro: Color(0xFF67D4EE),
    heroe: '🐙',
    premio: '🐚',
    decoracion: ['🐠', '🐳', '🫧'],
    forma: FormaFondo.olas,
  );
  static const granja = TemaJuego(
    id: 'granja',
    nombre: 'Granja',
    color: Color(0xFFB4570B),
    colorSuave: Color(0xFFFCE9D2),
    colorOscuro: Color(0xFFFFB066),
    heroe: '🐥',
    premio: '🌽',
    decoracion: ['🌻', '🐄', '🌾'],
    forma: FormaFondo.colinas,
  );

  static const todos = <TemaJuego>[bosque, espacio, mar, granja];

  Color acento(Brightness b) => b == Brightness.dark ? colorOscuro : color;
  Color suave(Brightness b) =>
      b == Brightness.dark ? colorOscuro.withValues(alpha: 0.18) : colorSuave;
}

/// Mecánicas de presentación sobre la misma pregunta de opción múltiple.
enum MecanicaJuego { tarjetas, burbujas, puente }

/// Hash estable (no depende de `String.hashCode`, que puede variar entre ejecuciones).
int hashEstable(String s) {
  var h = 17;
  for (final c in s.codeUnits) {
    h = (h * 31 + c) & 0x7fffffff;
  }
  return h;
}

TemaJuego temaPara(String actividadId) =>
    TemaJuego.todos[hashEstable(actividadId) % TemaJuego.todos.length];

/// Rota las mecánicas según la pregunta, con punto de partida distinto por actividad.
MecanicaJuego mecanicaPara(String actividadId, int indicePregunta) =>
    MecanicaJuego.values[(hashEstable(actividadId) + indicePregunta) %
        MecanicaJuego.values.length];

enum FormaFondo { colinas, estrellas, olas }

/// Fondo ilustrado: formas suaves dibujadas (sin imágenes). Estático y con
/// RepaintBoundary: no se repinta al animar el resto.
class FondoTema extends StatelessWidget {
  const FondoTema({super.key, required this.tema, this.child});
  final TemaJuego tema;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final b = Theme.of(context).brightness;
    // Alto contraste: sin decoración, solo fondo liso.
    if (AppTheme.paleta(context).fondo == Paleta.alto.fondo) {
      return child ?? const SizedBox.shrink();
    }
    return Stack(
      children: [
        Positioned.fill(
          child: ExcludeSemantics(
            child: RepaintBoundary(
              child: CustomPaint(
                painter: _PintorFondo(tema.forma, tema.acento(b), b),
              ),
            ),
          ),
        ),
        ?child,
      ],
    );
  }
}

class _PintorFondo extends CustomPainter {
  _PintorFondo(this.forma, this.color, this.brillo);
  final FormaFondo forma;
  final Color color;
  final Brightness brillo;

  @override
  void paint(Canvas canvas, Size size) {
    final suave = Paint()
      ..color = color.withValues(
        alpha: brillo == Brightness.dark ? 0.16 : 0.12,
      );
    final mas = Paint()
      ..color = color.withValues(alpha: brillo == Brightness.dark ? 0.26 : 0.2);
    final h = size.height;
    final w = size.width;
    switch (forma) {
      case FormaFondo.colinas:
        canvas.drawPath(_onda(w, h * 0.78, h * 0.1, 1.0, h), suave);
        canvas.drawPath(_onda(w, h * 0.88, h * 0.07, 1.7, h), mas);
      case FormaFondo.olas:
        canvas.drawPath(_onda(w, h * 0.70, h * 0.06, 3.0, h), suave);
        canvas.drawPath(_onda(w, h * 0.82, h * 0.05, 4.0, h), mas);
      case FormaFondo.estrellas:
        final r = math.Random(7);
        for (var i = 0; i < 22; i++) {
          canvas.drawCircle(
            Offset(r.nextDouble() * w, r.nextDouble() * h),
            1 + r.nextDouble() * 2.2,
            i.isEven ? mas : suave,
          );
        }
        canvas.drawCircle(Offset(w * 0.86, h * 0.14), 26, suave);
    }
  }

  Path _onda(double w, double base, double amp, double ciclos, double h) {
    final p = Path()..moveTo(0, h);
    p.lineTo(0, base);
    for (double x = 0; x <= w; x += 8) {
      p.lineTo(x, base + math.sin(x / w * ciclos * 2 * math.pi) * amp);
    }
    p.lineTo(w, h);
    p.close();
    return p;
  }

  @override
  bool shouldRepaint(_PintorFondo o) =>
      o.forma != forma || o.color != color || o.brillo != brillo;
}

/// Radio y sombra compartidos por las mecánicas.
const radioJuego = Tokens.radioLg;
