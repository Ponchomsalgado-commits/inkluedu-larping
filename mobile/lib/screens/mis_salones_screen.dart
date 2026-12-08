import 'package:flutter/material.dart';

import '../models/asignacion.dart';
import '../models/usuario.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import '../widgets/carga_vista_segura.dart';
import '../widgets/presionable.dart';
import 'salon_screen.dart';
import 'unirme_salon_screen.dart';

/// Salones del alumno. Con [embebida] va dentro del shell (sin Scaffold ni AppBar).
class MisSalonesScreen extends StatefulWidget {
  const MisSalonesScreen({
    super.key,
    required this.usuario,
    this.embebida = false,
    this.alCambiarSalones,
  });
  final Usuario usuario;
  final bool embebida;

  /// Se llama al unirse o salir de un salón (para refrescar la bandeja).
  final VoidCallback? alCambiarSalones;

  @override
  State<MisSalonesScreen> createState() => _MisSalonesScreenState();
}

class _MisSalonesScreenState extends State<MisSalonesScreen> {
  final _vista = GlobalKey<CargaVistaSeguraState<List<Salon>>>();

  Future<void> _unirme() async {
    final ok = await Navigator.push<bool>(
      context,
      MaterialPageRoute(builder: (_) => const UnirmeSalonScreen()),
    );
    if (ok == true) {
      _vista.currentState?.recargar();
      widget.alCambiarSalones?.call();
    }
  }

  Future<void> _abrirSalon(Salon s) async {
    final salio = await Navigator.push<bool>(
      context,
      MaterialPageRoute(
        builder: (_) => SalonScreen(salon: s, usuario: widget.usuario),
      ),
    );
    if (!mounted || salio != true) return;
    _vista.currentState?.recargar();
    widget.alCambiarSalones?.call();
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          'Saliste de «${s.name}». Puedes volver a unirte con el código.',
        ),
      ),
    );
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
                Tokens.espL,
                Tokens.espL,
                Tokens.espL,
                Tokens.espS,
              ),
              child: Semantics(
                header: true,
                child: Text('Salones', style: t.textTheme.headlineLarge),
              ),
            ),
          ),
        Expanded(
          child: CargaVistaSegura<List<Salon>>(
            key: _vista,
            cargar: () => Servicios.I.salones.misSalones(),
            estaVacio: (l) => l.isEmpty,
            iconoVacio: Icons.groups_outlined,
            vacioTitulo: 'Aún no estás en ningún salón',
            vacioMensaje:
                'Pídele el código a tu profesor y toca «Unirme a un salón».',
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
                  return Semantics(
                    button: true,
                    label:
                        '${s.name}. ${individual ? 'Tutoría individual' : 'Grupo'}. Abrir salón',
                    child: ExcludeSemantics(
                      child: Presionable(
                        child: Card(
                          child: InkWell(
                            key: ValueKey('salon_${s.id}'),
                            borderRadius: BorderRadius.circular(Tokens.radioLg),
                            onTap: () => _abrirSalon(s),
                            child: Padding(
                              padding: const EdgeInsets.all(Tokens.espL),
                              child: Row(
                                children: [
                                  Container(
                                    width: 48,
                                    height: 48,
                                    decoration: BoxDecoration(
                                      color: p.primarioSuave,
                                      shape: BoxShape.circle,
                                    ),
                                    child: Icon(
                                      individual ? Icons.person : Icons.groups,
                                      color: p.primario,
                                      size: 28,
                                    ),
                                  ),
                                  const SizedBox(width: Tokens.espL),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          s.name,
                                          maxLines: 2,
                                          overflow: TextOverflow.ellipsis,
                                          style: t.textTheme.titleMedium,
                                        ),
                                        Text(
                                          individual
                                              ? 'Tutoría individual'
                                              : 'Grupo',
                                          style: t.textTheme.bodyMedium,
                                        ),
                                      ],
                                    ),
                                  ),
                                  const Icon(Icons.chevron_right),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(
            Tokens.espL,
            Tokens.espS,
            Tokens.espL,
            Tokens.espL,
          ),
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
