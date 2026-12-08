import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../minijuego/estilo_lectura.dart';
import '../../models/asignacion.dart';
import '../../services/ajustes_controller.dart';
import '../../theme/app_theme.dart';
import '../../widgets/juego/mascota.dart';
import '../../widgets/juego/tema_juego.dart';
import '../../widgets/presionable.dart';

/// Presenta una pregunta de opción múltiple con la mecánica indicada.
/// Contrato idéntico al de `OpcionMultipleWidget`: cada opción es un botón con
/// `ValueKey('opcion_<id>')`, `onElegir(id)` con el id ENTERO, y se puede cambiar
/// la respuesta (no hay tiempo límite ni castigo).
class MecanicaPregunta extends StatelessWidget {
  const MecanicaPregunta({
    super.key,
    required this.mecanica,
    required this.tema,
    required this.pregunta,
    required this.seleccion,
    required this.onElegir,
    this.lectura = const AjustesLectura(),
  });

  final MecanicaJuego mecanica;
  final TemaJuego tema;
  final Pregunta pregunta;
  final int? seleccion;
  final ValueChanged<int> onElegir;
  final AjustesLectura lectura;

  @override
  Widget build(BuildContext context) {
    return switch (mecanica) {
      MecanicaJuego.tarjetas => _Tarjetas(this),
      MecanicaJuego.burbujas => _Burbujas(this),
      MecanicaJuego.puente => _Puente(this),
    };
  }
}

/// Envoltorio común: semántica de botón + feedback inmediato + objetivo grande.
class _Opcion extends StatelessWidget {
  const _Opcion({
    required this.opcion,
    required this.seleccionada,
    required this.onElegir,
    required this.forma,
    required this.child,
    this.minAlto = 64,
  });
  final Opcion opcion;
  final bool seleccionada;
  final ValueChanged<int> onElegir;
  final ShapeBorder forma;
  final Widget child;
  final double minAlto;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      container: true,
      button: true,
      selected: seleccionada,
      label: 'Opción: ${opcion.texto}',
      onTap: () => onElegir(opcion.id),
      child: ExcludeSemantics(
        child: Presionable(
          child: Material(
            type: MaterialType.transparency,
            child: InkWell(
              key: ValueKey('opcion_${opcion.id}'),
              customBorder: forma,
              onTap: () => onElegir(opcion.id),
              child: ConstrainedBox(
                constraints: BoxConstraints(minHeight: minAlto),
                child: child,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

String _letra(int i) => String.fromCharCode(65 + (i % 26));

// ---------------------------------------------------------------------------
// 1. Tarjetas que se voltean: la elegida gira y muestra el premio del tema.
// ---------------------------------------------------------------------------
class _Tarjetas extends StatelessWidget {
  const _Tarjetas(this.m);
  final MecanicaPregunta m;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    final b = Theme.of(context).brightness;
    final color = m.tema.acento(b);
    final reducido = movimientoReducido(context);
    return LayoutBuilder(
      builder: (context, c) {
        const gap = _gap;
        final dosColumnas = c.maxWidth >= 300 && m.pregunta.opciones.length > 1;
        final ancho = dosColumnas ? (c.maxWidth - gap) / 2 : c.maxWidth;
        return Wrap(
          key: const ValueKey('mecanica_tarjetas'),
          spacing: gap,
          runSpacing: gap,
          children: [
            for (var i = 0; i < m.pregunta.opciones.length; i++)
              SizedBox(
                width: ancho,
                child: _tarjeta(context, i, p, color, reducido),
              ),
          ],
        );
      },
    );
  }

  Widget _tarjeta(
    BuildContext context,
    int i,
    Paleta p,
    Color color,
    bool reducido,
  ) {
    final o = m.pregunta.opciones[i];
    final sel = o.id == m.seleccion;
    final forma = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(radioJuego),
    );
    final estilo = estiloLectura(
      context,
      m.lectura,
      peso: FontWeight.w700,
      color: p.texto,
    );
    return _Opcion(
      opcion: o,
      seleccionada: sel,
      onElegir: m.onElegir,
      forma: forma,
      minAlto: 96,
      child: TweenAnimationBuilder<double>(
        tween: Tween(end: sel ? 1.0 : 0.0),
        duration: reducido ? Duration.zero : const Duration(milliseconds: 320),
        curve: Curves.easeInOut,
        builder: (context, v, _) {
          final atras = v >= 0.5;
          // Cara trasera girada otra vez para que el texto no salga en espejo.
          final giro = atras ? (v - 1) * math.pi : v * math.pi;
          return Transform(
            alignment: Alignment.center,
            transform: Matrix4.identity()
              ..setEntry(3, 2, 0.0012)
              ..rotateY(giro),
            child: Container(
              padding: const EdgeInsets.all(12),
              decoration: ShapeDecoration(
                color: atras
                    ? m.tema.suave(Theme.of(context).brightness)
                    : p.superficie,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(radioJuego),
                  side: BorderSide(
                    color: atras ? color : p.borde,
                    width: atras ? 3 : 2,
                  ),
                ),
              ),
              child: atras
                  ? Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          m.tema.premio,
                          style: const TextStyle(fontSize: 30, height: 1.1),
                        ),
                        const SizedBox(height: 4),
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.check_circle, size: 20, color: p.ok),
                            const SizedBox(width: 6),
                            Flexible(
                              child: Text(
                                o.texto,
                                style: estilo,
                                textAlign: TextAlign.center,
                              ),
                            ),
                          ],
                        ),
                      ],
                    )
                  : Row(
                      children: [
                        CircleAvatar(
                          radius: 16,
                          backgroundColor: color,
                          child: Text(
                            _letra(i),
                            style: const TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(child: Text(o.texto, style: estilo)),
                      ],
                    ),
            ),
          );
        },
      ),
    );
  }
}

const _gap = 12.0;

// ---------------------------------------------------------------------------
// 2. Atrapa la respuesta: burbujas grandes escalonadas. Sin tiempo límite; al
//    tocar, la burbuja "explota" en un brillo y se queda marcada con premio.
// ---------------------------------------------------------------------------
class _Burbujas extends StatelessWidget {
  const _Burbujas(this.m);
  final MecanicaPregunta m;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    final b = Theme.of(context).brightness;
    final color = m.tema.acento(b);
    final reducido = movimientoReducido(context);
    return Column(
      key: const ValueKey('mecanica_burbujas'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (var i = 0; i < m.pregunta.opciones.length; i++) ...[
          Align(
            // Zigzag suave: izquierda / derecha, dando sensación de flotar.
            alignment: i.isEven ? Alignment.centerLeft : Alignment.centerRight,
            child: FractionallySizedBox(
              widthFactor: 0.88,
              child: _burbuja(
                context,
                m.pregunta.opciones[i],
                p,
                color,
                reducido,
              ),
            ),
          ),
          const SizedBox(height: _gap),
        ],
      ],
    );
  }

  Widget _burbuja(
    BuildContext context,
    Opcion o,
    Paleta p,
    Color color,
    bool reducido,
  ) {
    final sel = o.id == m.seleccion;
    final forma = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(40),
    );
    return AnimatedScale(
      scale: sel && !reducido ? 1.04 : 1,
      duration: reducido ? Duration.zero : const Duration(milliseconds: 220),
      curve: Curves.easeOutBack,
      child: _Opcion(
        opcion: o,
        seleccionada: sel,
        onElegir: m.onElegir,
        forma: forma,
        minAlto: 72,
        child: AnimatedContainer(
          duration: reducido
              ? Duration.zero
              : const Duration(milliseconds: 200),
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
          decoration: ShapeDecoration(
            gradient: RadialGradient(
              center: const Alignment(-0.5, -0.6),
              radius: 1.3,
              colors: sel
                  ? [
                      m.tema.suave(Theme.of(context).brightness),
                      color.withValues(alpha: 0.35),
                    ]
                  : [p.superficie, p.superficieSuave],
            ),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(40),
              side: BorderSide(
                color: sel ? color : p.borde,
                width: sel ? 3 : 2,
              ),
            ),
            shadows: sel
                ? null
                : const [
                    BoxShadow(
                      color: Color(0x14000000),
                      blurRadius: 8,
                      offset: Offset(0, 3),
                    ),
                  ],
          ),
          child: Row(
            children: [
              Text(
                sel ? m.tema.premio : '🫧',
                style: const TextStyle(fontSize: 26, height: 1),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  o.texto,
                  style: estiloLectura(
                    context,
                    m.lectura,
                    peso: FontWeight.w700,
                    color: p.texto,
                  ),
                ),
              ),
              if (sel) Icon(Icons.check_circle, color: p.ok, size: 26),
            ],
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 3. Puente: cada opción es una piedra; el personaje salta a la elegida.
// ---------------------------------------------------------------------------
class _Puente extends StatelessWidget {
  const _Puente(this.m);
  final MecanicaPregunta m;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    final b = Theme.of(context).brightness;
    final color = m.tema.acento(b);
    final reducido = movimientoReducido(context);
    final ops = m.pregunta.opciones;
    return Column(
      key: const ValueKey('mecanica_puente'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (var i = 0; i < ops.length; i++)
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Carril del puente: línea + nodo donde aterriza el personaje.
                SizedBox(
                  width: 48,
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      Positioned.fill(
                        child: Align(
                          child: Container(
                            width: 6,
                            margin: EdgeInsets.only(
                              top: i == 0 ? 36 : 0,
                              bottom: i == ops.length - 1 ? 36 : 0,
                            ),
                            color: m.tema.suave(b),
                          ),
                        ),
                      ),
                      AnimatedScale(
                        scale: ops[i].id == m.seleccion ? 1.25 : 1,
                        duration: reducido
                            ? Duration.zero
                            : const Duration(milliseconds: 260),
                        curve: Curves.easeOutBack,
                        child: Container(
                          width: 40,
                          height: 40,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: ops[i].id == m.seleccion
                                ? m.tema.suave(b)
                                : p.superficie,
                            border: Border.all(
                              color: ops[i].id == m.seleccion ? color : p.borde,
                              width: 3,
                            ),
                          ),
                          child: ops[i].id == m.seleccion
                              ? Text(
                                  m.tema.heroe,
                                  style: const TextStyle(
                                    fontSize: 22,
                                    height: 1,
                                  ),
                                )
                              : Text(
                                  _letra(i),
                                  style: TextStyle(
                                    color: p.textoSuave,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                        ),
                      ),
                    ],
                  ),
                ),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(bottom: _gap),
                    child: _piedra(context, ops[i], p, color),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }

  Widget _piedra(BuildContext context, Opcion o, Paleta p, Color color) {
    final sel = o.id == m.seleccion;
    final forma = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(18),
    );
    return _Opcion(
      opcion: o,
      seleccionada: sel,
      onElegir: m.onElegir,
      forma: forma,
      child: Ink(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        decoration: ShapeDecoration(
          color: sel
              ? m.tema.suave(Theme.of(context).brightness)
              : p.superficie,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(18),
            side: BorderSide(color: sel ? color : p.borde, width: sel ? 3 : 2),
          ),
        ),
        child: Row(
          children: [
            Expanded(
              child: Text(
                o.texto,
                style: estiloLectura(
                  context,
                  m.lectura,
                  peso: FontWeight.w700,
                  color: p.texto,
                ),
              ),
            ),
            if (sel) Icon(Icons.check_circle, color: p.ok, size: 26),
          ],
        ),
      ),
    );
  }
}

/// Mascota + mensaje corto bajo la mecánica. No sabemos cuál es la correcta
/// (el servidor califica), así que siempre refuerza el esfuerzo.
class ReaccionMascota extends StatelessWidget {
  const ReaccionMascota({
    super.key,
    required this.tema,
    required this.respondida,
    required this.pulso,
  });
  final TemaJuego tema;
  final bool respondida;
  final int pulso;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    final b = Theme.of(context).brightness;
    return Semantics(
      liveRegion: true,
      container: true,
      child: Row(
        key: const ValueKey('reaccion_mascota'),
        children: [
          Mascota(
            color: tema.acento(b),
            estado: respondida ? EstadoMascota.feliz : EstadoMascota.animo,
            pulso: pulso,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              decoration: BoxDecoration(
                color: respondida ? p.okSuave : p.superficieSuave,
                borderRadius: BorderRadius.circular(18),
              ),
              child: Row(
                children: [
                  Icon(
                    respondida ? Icons.check_circle : Icons.touch_app,
                    color: respondida ? p.ok : p.textoSuave,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      respondida
                          ? '¡Muy bien! Respuesta guardada.'
                          : '¡Tú puedes! Elige una opción.',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                        color: respondida ? p.ok : p.texto,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
