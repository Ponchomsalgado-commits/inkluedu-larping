import 'dart:convert';

import 'package:flutter/material.dart';

import '../core/env.dart';
import '../models/usuario.dart';
import '../services/cola_envios.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import '../widgets/avatar_perfil.dart';

/// Ajustes de accesibilidad (5.9) y envíos rechazados.
class AjustesScreen extends StatelessWidget {
  const AjustesScreen({super.key, required this.usuario});
  final Usuario usuario;

  String _titulo(EnvioPendiente e) {
    final raw = Servicios.I.store.cache.get('${e.studentId}_play_${e.assignmentId}');
    if (raw is String) {
      try {
        return (jsonDecode(raw) as Map)['title'].toString();
      } catch (_) {}
    }
    return 'Actividad sin nombre';
  }

  @override
  Widget build(BuildContext context) {
    final a = Servicios.I.ajustes;
    final cola = Servicios.I.cola;
    return ListenableBuilder(
      listenable: Listenable.merge([a, cola]),
      builder: (context, _) {
        final rechazados = cola.rechazadosDe(usuario.id);
        final t = Theme.of(context);
        final p = AppTheme.paleta(context);
        return Scaffold(
          appBar: AppBar(title: const Text('Ajustes')),
          body: ListView(
            padding: const EdgeInsets.all(Tokens.espL),
            children: [
              _Seccion(titulo: 'Pantalla', hijos: [
                Text('Tamaño de letra', style: t.textTheme.titleMedium),
                const SizedBox(height: Tokens.espS),
                SegmentedButton<double>(
                  showSelectedIcon: true,
                  segments: const [
                    ButtonSegment(value: 1.0, label: Text('100 %')),
                    ButtonSegment(value: 1.15, label: Text('115 %')),
                    ButtonSegment(value: 1.3, label: Text('130 %')),
                  ],
                  selected: {a.escalaTexto},
                  onSelectionChanged: (s) => a.ponerEscala(s.first),
                ),
                const SizedBox(height: Tokens.espM),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Alto contraste'),
                  subtitle: const Text('Fondo oscuro y colores más fuertes'),
                  value: a.altoContraste,
                  onChanged: a.ponerContraste,
                ),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Movimiento reducido'),
                  subtitle:
                      const Text('Sin animaciones. También se activa si tu teléfono lo pide.'),
                  value: a.movimientoReducido,
                  onChanged: a.ponerMovimientoReducido,
                ),
              ]),
              _Seccion(titulo: 'Voz', hijos: [
                Text('Velocidad de la voz', style: t.textTheme.titleMedium),
                Slider(
                  value: a.velocidadVoz,
                  min: 0.25,
                  max: 0.8,
                  divisions: 11,
                  label: a.velocidadVoz.toStringAsFixed(2),
                  semanticFormatterCallback: (v) => 'Velocidad ${v.toStringAsFixed(2)}',
                  onChanged: a.ponerVelocidadVoz,
                ),
                Align(
                  alignment: Alignment.centerLeft,
                  child: OutlinedButton.icon(
                    icon: const Icon(Icons.volume_up),
                    label: const Text('Probar voz'),
                    onPressed: () async {
                      await Servicios.I.voz.ponerVelocidad(a.velocidadVoz);
                      await Servicios.I.voz.hablar('Hola, así suena la lectura en voz alta.');
                    },
                  ),
                ),
              ]),
              if (rechazados.isNotEmpty)
                _Seccion(titulo: 'Respuestas que no se pudieron enviar', hijos: [
                  for (final e in rechazados)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      minTileHeight: 64,
                      leading: Icon(Icons.info_outline, color: p.aviso),
                      title: Text(_titulo(e)),
                      subtitle: Text(e.motivo ?? 'Pídele ayuda a tu profesor'),
                      trailing: TextButton(
                        onPressed: () => cola.descartar(e),
                        child: const Text('Descartar'),
                      ),
                    ),
                ]),
              _Seccion(titulo: 'Cuenta', hijos: [
                Row(children: [
                  AvatarPerfil(
                      avatarId: usuario.avatarId, nombre: usuario.name, tamano: 48),
                  const SizedBox(width: Tokens.espM),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(usuario.name, style: t.textTheme.titleMedium),
                      Text(usuario.email, style: t.textTheme.bodySmall),
                    ]),
                  ),
                ]),
                const SizedBox(height: Tokens.espL),
                OutlinedButton.icon(
                  icon: const Icon(Icons.logout),
                  label: const Text('Cerrar sesión'),
                  onPressed: () async {
                    Navigator.of(context).popUntil((r) => r.isFirst);
                    // Los envíos pendientes se conservan: se enviarán cuando su dueño vuelva a entrar.
                    await Servicios.I.auth.cerrarSesion();
                  },
                ),
              ]),
              Text('Servidor: $apiUrl', style: t.textTheme.bodySmall),
            ],
          ),
        );
      },
    );
  }
}

/// Sección de ajustes: título y tarjeta con su contenido.
class _Seccion extends StatelessWidget {
  const _Seccion({required this.titulo, required this.hijos});
  final String titulo;
  final List<Widget> hijos;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: Tokens.espXl),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Padding(
            padding: const EdgeInsets.only(bottom: Tokens.espS, left: Tokens.espXs),
            child: Semantics(
                header: true,
                child: Text(titulo, style: Theme.of(context).textTheme.titleLarge)),
          ),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(Tokens.espL),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: hijos),
            ),
          ),
        ]),
      );
}
