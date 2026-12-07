import 'package:flutter/material.dart';

import '../models/asignacion.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import '../widgets/estados.dart';
import '../widgets/presionable.dart';
import 'unirme_salon_screen.dart';

/// Salones del alumno. Con [embebida] va dentro del shell (sin Scaffold ni AppBar).
class MisSalonesScreen extends StatefulWidget {
  const MisSalonesScreen({super.key, this.embebida = false});
  final bool embebida;

  @override
  State<MisSalonesScreen> createState() => _MisSalonesScreenState();
}

class _MisSalonesScreenState extends State<MisSalonesScreen> {
  final _vista = GlobalKey<CargaVistaState<List<Salon>>>();

  Future<void> _unirme() async {
    final ok = await Navigator.push<bool>(
        context, MaterialPageRoute(builder: (_) => const UnirmeSalonScreen()));
    if (ok == true) _vista.currentState?.recargar();
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final cuerpo = Column(
      children: [
        if (widget.embebida)
          Align(
            alignment: Alignment.centerLeft,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(
                  Tokens.espL, Tokens.espL, Tokens.espL, Tokens.espS),
              child: Semantics(
                  header: true, child: Text('Salones', style: t.textTheme.headlineLarge)),
            ),
          ),
        Expanded(
          child: CargaVista<List<Salon>>(
            key: _vista,
            cargar: () => Servicios.I.salones.misSalones(),
            estaVacio: (l) => l.isEmpty,
            iconoVacio: Icons.groups_outlined,
            vacioTitulo: 'Aún no estás en ningún salón',
            vacioMensaje: 'Pídele el código a tu profesor y toca «Unirme a un salón».',
            builder: (context, salones, recargar) => RefreshIndicator(
              onRefresh: recargar,
              child: ListView.separated(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.all(Tokens.espL),
                itemCount: salones.length,
                separatorBuilder: (_, _) => const SizedBox(height: Tokens.espM),
                itemBuilder: (context, i) {
                  final s = salones[i];
                  final individual = s.type == 'INDIVIDUAL';
                  return Card(
                    child: Padding(
                      padding: const EdgeInsets.all(Tokens.espL),
                      child: Row(children: [
                        Container(
                          width: 48,
                          height: 48,
                          decoration:
                              BoxDecoration(color: p.primarioSuave, shape: BoxShape.circle),
                          child: Icon(individual ? Icons.person : Icons.groups,
                              color: p.primario, size: 28),
                        ),
                        const SizedBox(width: Tokens.espL),
                        Expanded(
                          child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(s.name, style: t.textTheme.titleMedium),
                                Text(individual ? 'Tutoría individual' : 'Grupo',
                                    style: t.textTheme.bodyMedium),
                              ]),
                        ),
                      ]),
                    ),
                  );
                },
              ),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(
              Tokens.espL, Tokens.espS, Tokens.espL, Tokens.espL),
          child: Presionable(
            child: SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: _unirme,
                icon: const Icon(Icons.add),
                label: const Text('Unirme a un salón'),
              ),
            ),
          ),
        ),
      ],
    );
    if (widget.embebida) return cuerpo;
    return Scaffold(
      appBar: AppBar(title: const Text('Mis salones')),
      body: SafeArea(top: false, child: cuerpo),
    );
  }
}
