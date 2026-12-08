import 'dart:convert';

import 'package:flutter/material.dart';

import '../models/usuario.dart';
import '../services/cola_envios.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import '../widgets/estados.dart';

/// «Envíos pendientes»: respuestas que el servidor rechazó y se pueden descartar.
/// (Antes era «Ajustes»; la accesibilidad vive ahora en Yo → Accesibilidad.
/// La clase conserva su nombre porque Inicio enlaza a ella.)
class AjustesScreen extends StatelessWidget {
  const AjustesScreen({super.key, required this.usuario});
  final Usuario usuario;

  String _titulo(EnvioPendiente e) {
    final raw = Servicios.I.store.cache.get(
      '${e.studentId}_play_${e.assignmentId}',
    );
    if (raw is String) {
      try {
        return (jsonDecode(raw) as Map)['title'].toString();
      } catch (_) {}
    }
    return 'Actividad sin nombre';
  }

  @override
  Widget build(BuildContext context) {
    final cola = Servicios.I.cola;
    return Scaffold(
      appBar: AppBar(title: const Text('Envíos pendientes')),
      body: ListenableBuilder(
        listenable: cola,
        builder: (context, _) {
          final rechazados = cola.rechazadosDe(usuario.id);
          final p = AppTheme.paleta(context);
          if (rechazados.isEmpty) {
            return const MensajeVista(
              icono: Icons.check_circle_outline,
              titulo: 'Todo en orden',
              mensaje: 'No tienes respuestas sin enviar.',
            );
          }
          return ListView(
            padding: const EdgeInsets.all(Tokens.espL),
            children: [
              Padding(
                padding: const EdgeInsets.only(
                  bottom: Tokens.espS,
                  left: Tokens.espXs,
                ),
                child: Semantics(
                  header: true,
                  child: Text(
                    'Respuestas que no se pudieron enviar',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                ),
              ),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(Tokens.espL),
                  child: Column(
                    children: [
                      for (final e in rechazados)
                        ListTile(
                          contentPadding: EdgeInsets.zero,
                          minTileHeight: 64,
                          leading: Icon(Icons.info_outline, color: p.aviso),
                          title: Text(_titulo(e)),
                          subtitle: Text(
                            e.motivo ?? 'Pídele ayuda a tu profesor',
                          ),
                          trailing: TextButton(
                            onPressed: () => cola.descartar(e),
                            child: const Text('Descartar'),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
