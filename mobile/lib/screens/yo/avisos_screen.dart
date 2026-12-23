import 'package:flutter/material.dart';

import '../../services/avisos/recordatorios.dart';
import '../../services/servicios.dart';
import '../../theme/app_theme.dart';
import 'yo_widgets.dart';

/// Apartado «Avisos»: tres interruptores, activos por defecto, cada uno con una frase.
class AvisosScreen extends StatefulWidget {
  const AvisosScreen({super.key});

  @override
  State<AvisosScreen> createState() => _AvisosScreenState();
}

class _AvisosScreenState extends State<AvisosScreen> {
  PermisoNotificaciones _permiso = PermisoNotificaciones.concedido;

  @override
  void initState() {
    super.initState();
    _leerPermiso();
  }

  Future<void> _leerPermiso() async {
    final p = await Servicios.I.recordatorios.notificador.permiso();
    if (mounted) setState(() => _permiso = p);
  }

  Future<void> _cambiarRecordatorio(bool v) async {
    final s = Servicios.I;
    await s.ajustes.ponerRecordatorio24h(v);
    final u = s.auth.usuario.value;
    if (u == null) return;
    if (!v) {
      await s.recordatorios.cancelarTodoDe(u.id);
      return;
    }
    // Se pide el permiso aquí, en contexto (el alumno acaba de pedir los avisos).
    await s.recordatorios.notificador.pedirPermiso();
    await _leerPermiso();
    try {
      final r = await s.asignaciones.bandeja(u.id);
      await s.alCargarBandeja(u.id, r.datos);
    } catch (_) {
      // Sin red: se programará en la próxima carga de actividades.
    }
  }

  @override
  Widget build(BuildContext context) {
    final a = Servicios.I.ajustes;
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    return ListenableBuilder(
      listenable: a,
      builder: (context, _) => PantallaYo(
        titulo: 'Avisos',
        intro: 'Elige qué avisos quieres. Son para ayudarte, nunca para presionarte.',
        hijos: [
          Card(
            child: Column(
              children: [
                SwitchListTile(
                  key: const ValueKey('aviso_recordatorio24h'),
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: Tokens.espL,
                    vertical: Tokens.espXs,
                  ),
                  title: const Text('Recordatorio un día antes'),
                  subtitle: const Text(
                    'Una notificación 24 horas antes de que venza una actividad, aunque la app esté cerrada.',
                  ),
                  value: a.recordatorio24h,
                  onChanged: _cambiarRecordatorio,
                ),
                if (a.recordatorio24h &&
                    _permiso != PermisoNotificaciones.concedido)
                  Padding(
                    key: const ValueKey('aviso_permiso'),
                    padding: const EdgeInsets.fromLTRB(
                      Tokens.espL,
                      0,
                      Tokens.espL,
                      Tokens.espM,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Icon(Icons.info_outline, color: p.aviso),
                            const SizedBox(width: Tokens.espS),
                            Expanded(
                              child: Text(
                                'Activa las notificaciones en el sistema para recibir este recordatorio.',
                                style: t.textTheme.bodyMedium,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: Tokens.espS),
                        OutlinedButton.icon(
                          key: const ValueKey('abrir_ajustes_sistema'),
                          icon: const Icon(Icons.settings_outlined),
                          label: const Text('Abrir ajustes del dispositivo'),
                          onPressed: () async {
                            await Servicios.I.recordatorios.notificador
                                .abrirAjustesDelSistema();
                          },
                        ),
                      ],
                    ),
                  ),
                const Divider(height: 1),
                SwitchListTile(
                  key: const ValueKey('aviso_tarea_cercana'),
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: Tokens.espL,
                    vertical: Tokens.espXs,
                  ),
                  title: const Text('Aviso de actividad cercana'),
                  subtitle: const Text(
                    'Al terminar de personalizar, te recuerda con suavidad una actividad que vence en 2 días o menos.',
                  ),
                  value: a.avisoTareaCercana,
                  onChanged: a.ponerAvisoTareaCercana,
                ),
                const Divider(height: 1),
                SwitchListTile(
                  key: const ValueKey('aviso_insignia'),
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: Tokens.espL,
                    vertical: Tokens.espXs,
                  ),
                  title: const Text('Aviso de insignia ganada'),
                  subtitle: const Text(
                    'Una tarjetita celebra tus insignias nuevas. Nunca aparece mientras juegas o estudias.',
                  ),
                  value: a.avisoInsignia,
                  onChanged: a.ponerAvisoInsignia,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
