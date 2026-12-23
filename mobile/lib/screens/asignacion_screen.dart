import 'package:flutter/material.dart';

import '../core/formato.dart';
import '../models/asignacion.dart';
import '../models/usuario.dart';
import '../services/api_services.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import '../widgets/carga_vista_segura.dart';
import '../widgets/presionable.dart';
import 'home_screen.dart';
import 'minijuego_screen.dart';
import 'reproductor_screen.dart';
import '../services/avisos/controlador_avisos.dart';

/// Detalle de una asignación: instrucciones, material y minijuego, en cualquier orden.
class AsignacionScreen extends StatefulWidget {
  const AsignacionScreen({
    super.key,
    required this.resumen,
    required this.usuario,
  });
  final AsignacionResumen resumen;
  final Usuario usuario;

  @override
  State<AsignacionScreen> createState() => _AsignacionScreenState();
}

class _AsignacionScreenState extends State<AsignacionScreen> with SinAvisos<AsignacionScreen> {
  final _vista = GlobalKey<CargaVistaSeguraState<ConCacheAsignacion>>();
  bool _leyendo = false;

  @override
  void dispose() {
    Servicios.I.voz.detener();
    super.dispose();
  }

  Future<void> _leer(String texto) async {
    final voz = Servicios.I.voz;
    if (_leyendo) {
      await voz.detener();
      setState(() => _leyendo = false);
      return;
    }
    await voz.ponerVelocidad(Servicios.I.ajustes.velocidadVoz);
    setState(() => _leyendo = true);
    await voz.hablar(texto);
  }

  Future<void> _abrir(Widget w) async {
    await Servicios.I.voz.detener();
    if (!mounted) return;
    _leyendo = false;
    await Navigator.push(context, MaterialPageRoute(builder: (_) => w));
    if (mounted) _vista.currentState?.recargar();
  }

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    var ev = estadoVisual(context, widget.resumen.estado);
    // «Atrasada» es un aviso amable, no una alarma.
    if (widget.resumen.estado == EstadoAsignacion.atrasada) {
      ev = EstadoVisual(Icons.schedule, p.aviso, ev.etiqueta);
    }
    return Scaffold(
      appBar: AppBar(title: const Text('Actividad')),
      body: CargaVistaSegura<ConCacheAsignacion>(
        key: _vista,
        cargar: () =>
            Servicios.I.asignaciones.play(widget.usuario.id, widget.resumen.id),
        vacioTitulo: '',
        vacioMensaje: '',
        builder: (context, r, recargar) {
          final play = r.datos;
          final cola = Servicios.I.cola;
          final terminado = cola.envioTerminado(widget.usuario.id, play.id);
          final enCurso = cola
              .iniciarOReanudar(widget.usuario.id, play.id)
              .respuestas
              .isNotEmpty;
          final t = Theme.of(context);

          // «Completada» de inmediato: con respuesta en cola o ya enviada, aunque la
          // caché de la asignación (sin red) todavía no tenga el intento.
          final completadaLocal =
              play.attempt != null ||
              (terminado != null && !terminado.rechazado);
          final evActual = completadaLocal
              ? estadoVisual(context, EstadoAsignacion.completada)
              : ev;
          final resultado =
              play.attempt ??
              (terminado != null && terminado.enviado && terminado.score != null
                  ? ResultadoIntento(
                      score: terminado.score!,
                      total: terminado.total ?? 0,
                      late: terminado.late,
                    )
                  : null);

          Widget accionMinijuego;
          if (!play.tieneMinijuego) {
            accionMinijuego = const SizedBox.shrink();
          } else if (resultado != null) {
            accionMinijuego = _Aviso(
              icono: Icons.emoji_events,
              titulo: '¡Ya completaste esta actividad!',
              texto:
                  'Acertaste ${resultado.score} de ${resultado.total}.'
                  '${resultado.late ? ' Se entregó después de la fecha, ¡pero cuenta!' : ''}',
            );
          } else if (terminado != null) {
            accionMinijuego = _Aviso(
              icono: terminado.rechazado
                  ? Icons.info_outline
                  : Icons.cloud_queue,
              titulo: terminado.rechazado
                  ? 'No se pudo enviar'
                  : terminado.enviado
                  ? '¡Ya completaste esta actividad!'
                  : '¡Respuestas guardadas!',
              texto: terminado.rechazado
                  ? (terminado.motivo ??
                        'Pídele ayuda a tu profesor o profesora.')
                  : terminado.enviado
                  ? 'Tus respuestas ya se enviaron. ¡Buen trabajo!'
                  : 'Se enviarán solas cuando haya conexión.',
            );
          } else {
            accionMinijuego = FilledButton.icon(
              key: const ValueKey('empezar_minijuego'),
              icon: const Icon(Icons.sports_esports),
              label: Text(
                enCurso ? 'Continuar el minijuego' : 'Empezar el minijuego',
              ),
              onPressed: () => _abrir(
                MinijuegoScreen(
                  play: play,
                  studentId: widget.usuario.id,
                  cola: cola,
                  voz: Servicios.I.voz,
                  velocidadVoz: Servicios.I.ajustes.velocidadVoz,
                ),
              ),
            );
          }
          final accionEsBoton =
              play.tieneMinijuego && !completadaLocal && terminado == null;
          // Practicar: solo cuando ya no se puede jugar para nota.
          final puedePracticar = play.tieneMinijuego && !accionEsBoton;

          final lista = RefreshIndicator(
            onRefresh: recargar,
            child: ListView(
              padding: const EdgeInsets.all(Tokens.espL),
              children: [
                if (r.desdeCache)
                  Padding(
                    padding: const EdgeInsets.only(bottom: Tokens.espL),
                    child: Card(
                      child: ListTile(
                        leading: Icon(Icons.cloud_off, color: p.aviso),
                        title: const Text('Sin conexión: usando lo guardado'),
                      ),
                    ),
                  ),
                Semantics(
                  header: true,
                  child: Text(play.title, style: t.textTheme.headlineMedium),
                ),
                const SizedBox(height: Tokens.espM),
                Wrap(
                  spacing: Tokens.espM,
                  runSpacing: Tokens.espS,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    _ChipEstado(ev: evActual),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.event, size: 20, color: p.textoSuave),
                        const SizedBox(width: Tokens.espS),
                        Text(
                          'Entrega: ${fechaHoraEntrega(play.dueDate)}',
                          style: t.textTheme.bodyMedium,
                        ),
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: Tokens.espXl),
                if ((play.instructions ?? '').trim().isNotEmpty) ...[
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(Tokens.espL),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  'Instrucciones',
                                  style: t.textTheme.titleMedium,
                                ),
                              ),
                              IconButton(
                                tooltip: _leyendo
                                    ? 'Detener lectura'
                                    : 'Leer instrucciones en voz alta',
                                icon: Icon(
                                  _leyendo
                                      ? Icons.stop_circle
                                      : Icons.volume_up,
                                ),
                                onPressed: () => _leer(play.instructions!),
                              ),
                            ],
                          ),
                          Text(
                            play.instructions!,
                            style: TextStyle(
                              fontSize: play.settings.letra.toDouble(),
                              color: p.texto,
                              height: play.settings.espaciado ? 1.7 : 1.4,
                              letterSpacing: play.settings.espaciado ? 1.0 : 0,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: Tokens.espXl),
                ],
                if (play.media.isNotEmpty) ...[
                  Semantics(
                    header: true,
                    child: Text('Material', style: t.textTheme.titleMedium),
                  ),
                  const SizedBox(height: Tokens.espS),
                  for (var i = 0; i < play.media.length; i++)
                    Padding(
                      padding: const EdgeInsets.only(bottom: Tokens.espM),
                      child: Presionable(
                        child: Card(
                          clipBehavior: Clip.antiAlias,
                          child: ListTile(
                            minTileHeight: 64,
                            leading: Icon(
                              _iconoMaterial(play.media[i]),
                              color: p.primario,
                            ),
                            title: Text(
                              play.media[i].name,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                            ),
                            trailing: const Icon(Icons.chevron_right),
                            onTap: () => _abrir(
                              ReproductorScreen(
                                items: play.media,
                                inicial: i,
                                settings: play.settings,
                                assignmentId: play.id,
                                studentId: widget.usuario.id,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
                if (!accionEsBoton) accionMinijuego,
                if (puedePracticar) ...[
                  const SizedBox(height: Tokens.espM),
                  Presionable(
                    child: OutlinedButton.icon(
                      key: const ValueKey('practicar_minijuego'),
                      icon: const Icon(Icons.fitness_center),
                      label: const Text('Practicar'),
                      onPressed: () => _abrir(
                        MinijuegoScreen(
                          play: play,
                          studentId: widget.usuario.id,
                          cola: cola,
                          voz: Servicios.I.voz,
                          velocidadVoz: Servicios.I.ajustes.velocidadVoz,
                          practica: true,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: Tokens.espXs),
                  Text(
                    'No cambia tu calificación.',
                    textAlign: TextAlign.center,
                    style: t.textTheme.bodySmall,
                  ),
                ],
                if (!play.tieneMinijuego && play.media.isEmpty)
                  const _Aviso(
                    icono: Icons.hourglass_empty,
                    titulo: 'Sin contenido por ahora',
                    texto: 'Esta actividad todavía no tiene material ni minijuego.',
                  ),
              ],
            ),
          );
          if (!accionEsBoton) return lista;
          // Una sola acción principal, siempre a la vista, fijada abajo.
          return Column(
            children: [
              Expanded(child: lista),
              SafeArea(
                top: false,
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(Tokens.espL),
                  decoration: BoxDecoration(
                    color: p.superficie,
                    border: Border(top: BorderSide(color: p.borde)),
                  ),
                  child: Presionable(child: accionMinijuego),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  IconData _iconoMaterial(MaterialItem m) {
    if (m.esVideo) return Icons.play_circle;
    if (m.esAudio) return Icons.headphones;
    if (m.esImagen) return Icons.image;
    if (m.esTexto) return Icons.article;
    if (m.esPdf) return Icons.picture_as_pdf;
    return Icons.insert_drive_file;
  }
}

typedef ConCacheAsignacion = ConCache<AsignacionPlay>;

class _ChipEstado extends StatelessWidget {
  const _ChipEstado({required this.ev});
  final EstadoVisual ev;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: 'Estado: ${ev.etiqueta}',
      excludeSemantics: true,
      child: Container(
        padding: const EdgeInsets.symmetric(
          horizontal: Tokens.espM,
          vertical: Tokens.espS,
        ),
        decoration: BoxDecoration(
          color: ev.color.withValues(alpha: 0.14),
          borderRadius: BorderRadius.circular(Tokens.radioPill),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(ev.icono, size: 20, color: ev.color),
            const SizedBox(width: Tokens.espS),
            Text(
              ev.etiqueta,
              style: TextStyle(
                color: ev.color,
                fontWeight: FontWeight.w700,
                fontSize: Tokens.tamCuerpo,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Aviso extends StatelessWidget {
  const _Aviso({
    required this.icono,
    required this.titulo,
    required this.texto,
  });
  final IconData icono;
  final String titulo;
  final String texto;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    return Semantics(
      container: true,
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(Tokens.espL),
          child: Row(
            children: [
              ExcludeSemantics(
                child: Container(
                  width: 56,
                  height: 56,
                  decoration: BoxDecoration(
                    color: p.okSuave,
                    shape: BoxShape.circle,
                  ),
                  child: Icon(icono, size: 30, color: p.ok),
                ),
              ),
              const SizedBox(width: Tokens.espL),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(titulo, style: t.textTheme.titleMedium),
                    const SizedBox(height: Tokens.espXs),
                    Text(texto, style: t.textTheme.bodyMedium),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
