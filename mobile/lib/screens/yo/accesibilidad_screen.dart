import 'package:flutter/material.dart';

import '../../services/ajustes_controller.dart';
import '../../services/servicios.dart';
import '../../theme/app_theme.dart';
import 'yo_widgets.dart';

String _si(bool v) => v ? 'Activado' : 'Desactivado';

String _modoNombre(ModoTema m) => switch (m) {
  ModoTema.automatico => 'Automático',
  ModoTema.claro => 'Claro',
  ModoTema.oscuro => 'Oscuro',
};

String _vozNombre(double v) =>
    v < 0.4 ? 'Lenta' : (v < 0.55 ? 'Normal' : 'Rápida');

/// Apartado «Accesibilidad»: lista de menús, cada uno con una sola decisión.
class AccesibilidadScreen extends StatelessWidget {
  const AccesibilidadScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final a = Servicios.I.ajustes;
    return ListenableBuilder(
      listenable: a,
      builder: (context, _) => PantallaYo(
        titulo: 'Accesibilidad',
        intro: 'Cambia cómo se lee y se escucha la app. Se guarda solo.',
        hijos: [
          FilaMenu(
            key: const ValueKey('menu_letra'),
            icono: Icons.format_size,
            etiqueta: 'Tamaño de letra',
            valor: '${(a.escalaTexto * 100).round()} %',
            alTocar: () => irA(context, const TamanoLetraScreen()),
          ),
          FilaMenu(
            key: const ValueKey('menu_zoom'),
            icono: Icons.zoom_in,
            etiqueta: 'Tamaño de la app',
            valor: '${(a.zoomApp * 100).round()} %',
            alTocar: () => irA(context, const TamanoAppScreen()),
          ),
          FilaMenu(
            key: const ValueKey('menu_fuente'),
            icono: Icons.text_fields,
            etiqueta: 'Fuente',
            valor: FuenteApp.porId(a.fuenteId).nombre,
            alTocar: () => irA(context, const FuenteScreen()),
          ),
          FilaMenu(
            key: const ValueKey('menu_modo'),
            icono: Icons.dark_mode_outlined,
            etiqueta: 'Modo oscuro',
            valor: _modoNombre(a.modoTema),
            alTocar: () => irA(context, const ModoOscuroScreen()),
          ),
          FilaMenu(
            key: const ValueKey('menu_contraste'),
            icono: Icons.contrast,
            etiqueta: 'Alto contraste',
            valor: _si(a.altoContraste),
            alTocar: () => irA(context, const AltoContrasteScreen()),
          ),
          FilaMenu(
            key: const ValueKey('menu_movimiento'),
            icono: Icons.animation,
            etiqueta: 'Movimiento reducido',
            valor: _si(a.movimientoReducido),
            alTocar: () => irA(context, const MovimientoScreen()),
          ),
          FilaMenu(
            key: const ValueKey('menu_espaciado'),
            icono: Icons.format_line_spacing,
            etiqueta: 'Espaciado del texto',
            valor: a.espaciadoAmplio ? 'Amplio' : 'Normal',
            alTocar: () => irA(context, const EspaciadoScreen()),
          ),
          FilaMenu(
            key: const ValueKey('menu_sonidos'),
            icono: Icons.volume_up_outlined,
            etiqueta: 'Timbre',
            valor: _si(a.sonidos),
            alTocar: () => irA(context, const SonidosScreen()),
          ),
          FilaMenu(
            key: const ValueKey('menu_voz'),
            icono: Icons.record_voice_over_outlined,
            etiqueta: 'Voz',
            valor: _vozNombre(a.velocidadVoz),
            alTocar: () => irA(context, const VozScreen()),
          ),
        ],
      ),
    );
  }
}

/// Menú «Tamaño de letra»: 100 / 115 / 130 %.
class TamanoLetraScreen extends StatelessWidget {
  const TamanoLetraScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final a = Servicios.I.ajustes;
    return ListenableBuilder(
      listenable: a,
      builder: (context, _) => PantallaYo(
        titulo: 'Tamaño de letra',
        intro: 'Elige qué tan grande quieres ver el texto.',
        hijos: [
          const VistaPrevia(),
          const SizedBox(height: Tokens.espL),
          for (final v in const [1.0, 1.15, 1.3])
            OpcionTile(
              key: ValueKey('letra_${(v * 100).round()}'),
              etiqueta: '${(v * 100).round()} %',
              detalle: v == 1.0
                  ? 'Normal'
                  : (v == 1.15 ? 'Grande' : 'Más grande'),
              elegida: a.escalaTexto == v,
              alElegir: () => a.ponerEscala(v),
            ),
        ],
      ),
    );
  }
}

/// Menú «Tamaño de la app»: 50 / 67 / 100 / 150 / 200 % (letra, iconos y todo).
class TamanoAppScreen extends StatelessWidget {
  const TamanoAppScreen({super.key});

  static String _detalle(double v) => switch (v) {
    0.5 => 'Muy pequeño: cabe mucho más en pantalla.',
    0.67 => 'Pequeño.',
    1.0 => 'Normal.',
    1.5 => 'Grande.',
    _ => 'Muy grande: todo se ve el doble.',
  };

  @override
  Widget build(BuildContext context) {
    final a = Servicios.I.ajustes;
    return ListenableBuilder(
      listenable: a,
      builder: (context, _) => PantallaYo(
        titulo: 'Tamaño de la app',
        intro:
            'Cambia el tamaño de todo: letras, iconos y botones. Siempre puedes volver aquí.',
        hijos: [
          const VistaPrevia(),
          const SizedBox(height: Tokens.espL),
          for (final v in AjustesController.zoomesApp)
            OpcionTile(
              key: ValueKey('zoom_${(v * 100).round()}'),
              etiqueta: '${(v * 100).round()} %',
              detalle: _detalle(v),
              elegida: a.zoomApp == v,
              alElegir: () => a.ponerZoomApp(v),
            ),
        ],
      ),
    );
  }
}

/// Menú «Fuente»: Atkinson Hyperlegible, Lexend u OpenDyslexic.
class FuenteScreen extends StatelessWidget {
  const FuenteScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final a = Servicios.I.ajustes;
    return ListenableBuilder(
      listenable: a,
      builder: (context, _) => PantallaYo(
        titulo: 'Fuente',
        intro: 'Elige la letra que te resulte más cómoda de leer.',
        hijos: [
          const VistaPrevia(),
          const SizedBox(height: Tokens.espL),
          for (final f in FuenteApp.todas)
            OpcionTile(
              key: ValueKey('fuente_${f.id}'),
              etiqueta: f.nombre,
              detalle: f.descripcion,
              estiloEtiqueta: Theme.of(context).textTheme.titleMedium
                  ?.copyWith(fontFamily: f.familia),
              elegida: a.fuenteId == f.id,
              alElegir: () => a.ponerFuente(f.id),
            ),
        ],
      ),
    );
  }
}

/// Menú «Modo oscuro»: Automático / Claro / Oscuro (distinto del alto contraste).
class ModoOscuroScreen extends StatelessWidget {
  const ModoOscuroScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final a = Servicios.I.ajustes;
    const detalles = {
      ModoTema.automatico: 'Igual que tu teléfono.',
      ModoTema.claro: 'Fondo claro siempre.',
      ModoTema.oscuro: 'Fondo oscuro y suave, descansa la vista.',
    };
    return ListenableBuilder(
      listenable: a,
      builder: (context, _) => PantallaYo(
        titulo: 'Modo oscuro',
        intro: 'Elige entre fondo claro u oscuro.',
        hijos: [
          const VistaPrevia(),
          const SizedBox(height: Tokens.espL),
          for (final m in ModoTema.values)
            OpcionTile(
              key: ValueKey('modo_${m.name}'),
              etiqueta: _modoNombre(m),
              detalle: detalles[m],
              elegida: a.modoTema == m,
              alElegir: () => a.ponerModoTema(m),
            ),
          if (a.altoContraste)
            Padding(
              padding: const EdgeInsets.only(top: Tokens.espS),
              child: Text(
                'Ahora mismo el alto contraste tiene prioridad sobre este ajuste.',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            ),
        ],
      ),
    );
  }
}

/// Menú «Alto contraste».
class AltoContrasteScreen extends StatelessWidget {
  const AltoContrasteScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final a = Servicios.I.ajustes;
    return PantallaInterruptor(
      titulo: 'Alto contraste',
      intro: 'Fondo negro y colores muy fuertes para distinguir todo mejor.',
      etiqueta: 'Alto contraste',
      detalle: 'Es distinto del modo oscuro: los colores son más intensos.',
      valor: () => a.altoContraste,
      alCambiar: a.ponerContraste,
      extra: const [VistaPrevia()],
    );
  }
}

/// Menú «Movimiento reducido».
class MovimientoScreen extends StatelessWidget {
  const MovimientoScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final a = Servicios.I.ajustes;
    return PantallaInterruptor(
      titulo: 'Movimiento reducido',
      intro: 'Quita las animaciones para que nada se mueva de más.',
      etiqueta: 'Movimiento reducido',
      detalle: 'También se activa si tu teléfono lo pide.',
      valor: () => a.movimientoReducido,
      alCambiar: a.ponerMovimientoReducido,
    );
  }
}

/// Menú «Timbre»: el clic suave al tocar botones (activar o desactivar).
class SonidosScreen extends StatelessWidget {
  const SonidosScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final a = Servicios.I.ajustes;
    return PantallaInterruptor(
      titulo: 'Timbre',
      intro: 'Un timbre muy corto y suave al tocar botones. Apágalo si te distrae.',
      etiqueta: 'Timbre',
      detalle: 'Un clic suave al tocar.',
      valor: () => a.sonidos,
      alCambiar: a.ponerSonidos,
    );
  }
}

/// Menú «Espaciado del texto».
class EspaciadoScreen extends StatelessWidget {
  const EspaciadoScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final a = Servicios.I.ajustes;
    return ListenableBuilder(
      listenable: a,
      builder: (context, _) => PantallaInterruptor(
        titulo: 'Espaciado del texto',
        intro: 'Más aire entre letras, palabras y renglones ayuda a no perder la línea.',
        etiqueta: 'Espaciado amplio',
        detalle: 'Separa más el texto.',
        valor: () => a.espaciadoAmplio,
        alCambiar: a.ponerEspaciadoAmplio,
        extra: const [VistaPrevia()],
      ),
    );
  }
}

/// Menú «Voz»: velocidad y «Probar voz».
class VozScreen extends StatelessWidget {
  const VozScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final a = Servicios.I.ajustes;
    final t = Theme.of(context);
    return ListenableBuilder(
      listenable: a,
      builder: (context, _) => PantallaYo(
        titulo: 'Voz',
        intro: 'Ajusta qué tan rápido te lee la voz.',
        hijos: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(Tokens.espL),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Velocidad: ${_vozNombre(a.velocidadVoz)}',
                    style: t.textTheme.titleMedium,
                  ),
                  Slider(
                    value: a.velocidadVoz,
                    min: 0.25,
                    max: 0.8,
                    divisions: 11,
                    label: _vozNombre(a.velocidadVoz),
                    semanticFormatterCallback: (v) =>
                        'Velocidad ${_vozNombre(v)}',
                    onChanged: a.ponerVelocidadVoz,
                  ),
                  const SizedBox(height: Tokens.espS),
                  FilledButton.icon(
                    icon: const Icon(Icons.volume_up),
                    label: const Text('Probar voz'),
                    onPressed: () async {
                      await Servicios.I.voz.ponerVelocidad(a.velocidadVoz);
                      await Servicios.I.voz.hablar(
                        'Hola, así suena la lectura en voz alta.',
                      );
                    },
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
