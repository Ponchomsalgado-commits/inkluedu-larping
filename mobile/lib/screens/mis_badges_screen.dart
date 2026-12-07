import 'package:flutter/material.dart';

import '../core/formato.dart';
import '../models/asignacion.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import '../widgets/estados.dart';

IconData _iconoBadge(String code) => switch (code) {
      'PRIMER_PASO' => Icons.flag,
      'CONSTANCIA' => Icons.event_available,
      'RACHA_SEMANAL' => Icons.local_fire_department,
      'EXPLORADOR' => Icons.explore,
      _ => Icons.emoji_events,
    };

/// Solo logros, en tono positivo: sin rankings ni comparaciones.
class MisBadgesScreen extends StatelessWidget {
  const MisBadgesScreen({super.key, this.embebida = false});

  /// Dentro del shell: sin Scaffold ni AppBar.
  final bool embebida;

  @override
  Widget build(BuildContext context) {
    final lista = CargaVista<List<BadgeAlumno>>(
        cargar: () => Servicios.I.badges.misBadges(),
        estaVacio: (l) => l.isEmpty,
        iconoVacio: Icons.emoji_events_outlined,
        vacioTitulo: 'Tu primer logro está cerca',
        vacioMensaje: 'Completa una actividad y lo conseguirás.',
        builder: (context, badges, recargar) => RefreshIndicator(
          onRefresh: recargar,
          child: ListView.separated(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(Tokens.espL),
            itemCount: badges.length,
            separatorBuilder: (_, _) => const SizedBox(height: 12),
            itemBuilder: (context, i) {
              final b = badges[i];
              final t = Theme.of(context);
              final p = AppTheme.paleta(context);
              return Card(
                child: Padding(
                  padding: const EdgeInsets.all(Tokens.espL),
                  child: Row(children: [
                    Container(
                      width: 64,
                      height: 64,
                      decoration: BoxDecoration(color: p.primarioSuave, shape: BoxShape.circle),
                      child: Icon(_iconoBadge(b.code), size: 36, color: p.primario),
                    ),
                    const SizedBox(width: Tokens.espL),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(b.name,
                            style: t.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                        Text(b.description, style: t.textTheme.bodyMedium),
                        if (b.streakCount > 1)
                          Text('Racha: ${b.streakCount}', style: t.textTheme.bodyMedium),
                        if (b.awardedAt != null)
                          Text('Ganada el ${fechaLarga(b.awardedAt)}',
                              style: t.textTheme.bodySmall),
                      ]),
                    ),
                  ]),
                ),
              );
            },
          ),
        ),
    );
    if (!embebida) {
      return Scaffold(appBar: AppBar(title: const Text('Mis logros')), body: lista);
    }
    return Column(children: [
      Align(
        alignment: Alignment.centerLeft,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(Tokens.espL, Tokens.espL, Tokens.espL, Tokens.espS),
          child: Semantics(
              header: true,
              child: Text('Logros', style: Theme.of(context).textTheme.headlineLarge)),
        ),
      ),
      Expanded(child: lista),
    ]);
  }
}
