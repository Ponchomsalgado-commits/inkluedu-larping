import 'package:flutter/material.dart';

import '../core/formato.dart';
import '../models/asignacion.dart';
import '../models/usuario.dart';
import '../services/api_services.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import '../widgets/avatar_perfil.dart';
import '../widgets/banner_perfil.dart';
import '../widgets/carga_vista_segura.dart';
import '../widgets/presionable.dart';
import 'ajustes_screen.dart';
import 'asignacion_screen.dart';
import 'mis_badges_screen.dart';
import 'mis_salones_screen.dart';
import 'perfil_screen.dart';

/// Estado = icono + color + texto. «Atrasada» va en color de aviso, no de error.
EstadoVisual estadoVisual(BuildContext context, EstadoAsignacion e) {
  final p = AppTheme.paleta(context);
  switch (e) {
    case EstadoAsignacion.completada:
      return EstadoVisual(Icons.check_circle, p.ok, 'Completada');
    case EstadoAsignacion.atrasada:
      return EstadoVisual(Icons.hourglass_bottom, p.aviso, 'Atrasada');
    case EstadoAsignacion.pendiente:
      return EstadoVisual(Icons.schedule, p.primario, 'Pendiente');
  }
}

/// Estructura principal: 4 destinos, siempre con icono y etiqueta.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, required this.usuario});
  final Usuario usuario;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _i = 0;
  final Set<int> _visitadas = {0}; // las pestañas se cargan al visitarlas
  final _bandeja = GlobalKey<_BandejaTabState>();

  void _elegir(int i) => setState(() {
    _i = i;
    _visitadas.add(i);
  });

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<Usuario?>(
      valueListenable: Servicios.I.auth.usuario,
      builder: (context, actual, _) {
        final u = (actual != null && actual.id == widget.usuario.id)
            ? actual
            : widget.usuario;
        Widget pestana(int i, Widget Function() crear) =>
            _visitadas.contains(i) ? crear() : const SizedBox.shrink();
        return Scaffold(
          body: SafeArea(
            bottom: false,
            child: IndexedStack(
              index: _i,
              children: [
                pestana(
                  0,
                  () => _BandejaTab(
                    key: _bandeja,
                    usuario: u,
                    alSalones: () => _elegir(1),
                  ),
                ),
                pestana(
                  1,
                  () => MisSalonesScreen(
                    embebida: true,
                    usuario: u,
                    // Al salir de un salón la bandeja debe dejar de mostrar sus actividades.
                    alCambiarSalones: () => _bandeja.currentState?.refrescar(),
                  ),
                ),
                pestana(2, () => const MisBadgesScreen(embebida: true)),
                pestana(3, () => PerfilScreen(usuario: u)),
              ],
            ),
          ),
          bottomNavigationBar: NavigationBar(
            selectedIndex: _i,
            onDestinationSelected: _elegir,
            destinations: const [
              NavigationDestination(
                icon: Icon(Icons.assignment_outlined),
                selectedIcon: Icon(Icons.assignment),
                label: 'Actividades',
              ),
              NavigationDestination(
                icon: Icon(Icons.groups_outlined),
                selectedIcon: Icon(Icons.groups),
                label: 'Salones',
              ),
              NavigationDestination(
                icon: Icon(Icons.emoji_events_outlined),
                selectedIcon: Icon(Icons.emoji_events),
                label: 'Logros',
              ),
              NavigationDestination(
                icon: Icon(Icons.person_outline),
                selectedIcon: Icon(Icons.person),
                label: 'Yo',
              ),
            ],
          ),
        );
      },
    );
  }
}

/// Pestaña «Actividades»: lo siguiente primero, el resto más discreto.
class _BandejaTab extends StatefulWidget {
  const _BandejaTab({
    super.key,
    required this.usuario,
    required this.alSalones,
  });
  final Usuario usuario;
  final VoidCallback alSalones;

  @override
  State<_BandejaTab> createState() => _BandejaTabState();
}

class _BandejaTabState extends State<_BandejaTab> {
  final _vista =
      GlobalKey<CargaVistaSeguraState<ConCache<List<AsignacionResumen>>>>();
  bool _verCompletadas = false;

  @override
  void initState() {
    super.initState();
    Servicios.I.cola.addListener(_alCambiarCola);
  }

  void _alCambiarCola() {
    if (!mounted) return;
    setState(() {});
    _vista.currentState?.recargar();
  }

  @override
  void dispose() {
    Servicios.I.cola.removeListener(_alCambiarCola);
    super.dispose();
  }

  /// Recarga la bandeja desde fuera (p. ej. tras salir de un salón).
  void refrescar() {
    if (mounted) _vista.currentState?.recargar();
  }

  Future<void> _ir(Widget w) async {
    await Navigator.push(context, MaterialPageRoute(builder: (_) => w));
    if (mounted) {
      setState(() {});
      _vista.currentState?.recargar();
    }
  }

  static int _porFecha(AsignacionResumen a, AsignacionResumen b) {
    final x = a.dueDate, y = b.dueDate;
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return x.compareTo(y);
  }

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    final t = Theme.of(context);
    final cola = Servicios.I.cola;
    final rechazados = cola.rechazadosDe(widget.usuario.id).length;
    final idsPendientes = cola
        .pendientesDe(widget.usuario.id)
        .map((e) => e.assignmentId)
        .toSet();
    // Completadas de inmediato: con respuesta en cola o ya enviada (aunque la
    // bandeja guardada, sin red, todavía las muestre como pendientes).
    final idsHechasLocal = {
      ...idsPendientes,
      ...cola.enviadosDe(widget.usuario.id).map((e) => e.assignmentId),
    };
    AsignacionResumen local(AsignacionResumen a) =>
        idsHechasLocal.contains(a.id) && a.estado != EstadoAsignacion.completada
        ? a.conEstado(EstadoAsignacion.completada)
        : a;

    Widget tarjeta(AsignacionResumen a, {bool destacada = false}) =>
        TarjetaAsignacion(
          asignacion: a,
          destacada: destacada,
          porEnviar: idsPendientes.contains(a.id),
          alTocar: () =>
              _ir(AsignacionScreen(resumen: a, usuario: widget.usuario)),
        );

    return Column(
      children: [
        if (rechazados > 0)
          MaterialBanner(
            backgroundColor: p.avisoSuave,
            content: Text(
              'Hay respuestas que no se pudieron enviar.',
              style: TextStyle(color: p.texto),
            ),
            leading: Icon(Icons.info_outline, color: p.aviso),
            actions: [
              TextButton(
                onPressed: () => _ir(AjustesScreen(usuario: widget.usuario)),
                child: const Text('Ver'),
              ),
            ],
          ),
        Expanded(
          child: CargaVistaSegura<ConCache<List<AsignacionResumen>>>(
            key: _vista,
            cargar: () async {
              final r = await Servicios.I.asignaciones.bandeja(widget.usuario.id);
              // Reconcilia los recordatorios de 24 h con lo que acaba de cargar.
              Servicios.I.alCargarBandeja(widget.usuario.id, r.datos);
              return r;
            },
            vacioTitulo: 'Todavía no tienes actividades',
            vacioMensaje: 'Cuando tu profesor publique una, aparecerá aquí.',
            builder: (context, r, recargar) {
              final datos = r.datos.map(local).toList();
              final sinHacer =
                  datos
                      .where((a) => a.estado != EstadoAsignacion.completada)
                      .toList()
                    ..sort(_porFecha);
              final hechas = datos
                  .where((a) => a.estado == EstadoAsignacion.completada)
                  .toList();
              final despues = sinHacer.skip(1).toList();
              return RefreshIndicator(
                onRefresh: recargar,
                child: ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(
                    Tokens.espL,
                    Tokens.espL,
                    Tokens.espL,
                    Tokens.espXl,
                  ),
                  children: [
                    _Cabecera(usuario: widget.usuario),
                    const SizedBox(height: Tokens.espL),
                    if (r.desdeCache) ...[
                      const Card(
                        child: ListTile(
                          leading: Icon(Icons.cloud_off),
                          title: Text(
                            'Sin conexión: mostrando lo último guardado',
                          ),
                        ),
                      ),
                      const SizedBox(height: Tokens.espL),
                    ],
                    if (datos.isEmpty)
                      _Vacio(alSalones: widget.alSalones)
                    else ...[
                      if (sinHacer.isNotEmpty) ...[
                        const _Seccion('Tu siguiente actividad'),
                        tarjeta(sinHacer.first, destacada: true),
                      ] else
                        Card(
                          color: p.okSuave,
                          child: Padding(
                            padding: const EdgeInsets.all(Tokens.espL),
                            child: Row(
                              children: [
                                Icon(Icons.celebration, color: p.ok, size: 32),
                                const SizedBox(width: Tokens.espM),
                                Expanded(
                                  child: Text(
                                    '¡Todo al día! No tienes actividades pendientes.',
                                    style: t.textTheme.bodyLarge,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      if (despues.isNotEmpty) ...[
                        const SizedBox(height: Tokens.espXl),
                        const _Seccion('Después'),
                        for (final a in despues) ...[
                          tarjeta(a),
                          const SizedBox(height: Tokens.espM),
                        ],
                      ],
                      if (hechas.isNotEmpty) ...[
                        const SizedBox(height: Tokens.espL),
                        _EncabezadoColapsable(
                          titulo: 'Completadas (${hechas.length})',
                          abierto: _verCompletadas,
                          alTocar: () => setState(
                            () => _verCompletadas = !_verCompletadas,
                          ),
                        ),
                        if (_verCompletadas)
                          for (final a in hechas) ...[
                            const SizedBox(height: Tokens.espM),
                            tarjeta(a),
                          ],
                      ],
                    ],
                  ],
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}

class _Cabecera extends StatelessWidget {
  const _Cabecera({required this.usuario});
  final Usuario usuario;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    final nombre = usuario.name.trim().split(' ').first;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Stack(
          clipBehavior: Clip.none,
          children: [
            BannerPerfil(bannerId: usuario.bannerId, alto: 104),
            Positioned(
              left: Tokens.espL,
              bottom: -32,
              child: Container(
                padding: const EdgeInsets.all(3),
                decoration: BoxDecoration(
                  color: p.fondo,
                  shape: BoxShape.circle,
                ),
                child: AvatarPerfil(
                  avatarId: usuario.avatarId,
                  nombre: usuario.name,
                  tamano: 64,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 40),
        Semantics(
          header: true,
          child: Text(
            nombre.isEmpty ? 'Hola' : 'Hola, $nombre',
            style: Theme.of(context).textTheme.headlineMedium,
          ),
        ),
      ],
    );
  }
}

class _Seccion extends StatelessWidget {
  const _Seccion(this.titulo);
  final String titulo;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tokens.espM),
    child: Semantics(
      header: true,
      child: Text(titulo, style: Theme.of(context).textTheme.titleMedium),
    ),
  );
}

class _EncabezadoColapsable extends StatelessWidget {
  const _EncabezadoColapsable({
    required this.titulo,
    required this.abierto,
    required this.alTocar,
  });
  final String titulo;
  final bool abierto;
  final VoidCallback alTocar;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    return Semantics(
      button: true,
      expanded: abierto,
      label: titulo,
      child: ExcludeSemantics(
        child: Presionable(
          child: InkWell(
            borderRadius: BorderRadius.circular(Tokens.radioMd),
            onTap: alTocar,
            child: ConstrainedBox(
              constraints: const BoxConstraints(
                minHeight: Tokens.objetivoTactil,
              ),
              child: Row(
                children: [
                  Icon(Icons.check_circle, color: p.ok),
                  const SizedBox(width: Tokens.espM),
                  Expanded(
                    child: Text(
                      titulo,
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                  ),
                  Icon(abierto ? Icons.expand_less : Icons.expand_more),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _Vacio extends StatelessWidget {
  const _Vacio({required this.alSalones});
  final VoidCallback alSalones;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(Tokens.espXl),
        child: Column(
          children: [
            Icon(Icons.celebration, size: 56, color: p.primario),
            const SizedBox(height: Tokens.espM),
            Text(
              'Todavía no tienes actividades',
              style: t.textTheme.titleLarge,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: Tokens.espS),
            Text(
              'Cuando tu profesor publique una, aparecerá aquí. Si aún no estás en un salón, únete con tu código.',
              style: t.textTheme.bodyLarge,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: Tokens.espL),
            OutlinedButton(
              onPressed: alSalones,
              child: const Text('Ir a Salones'),
            ),
          ],
        ),
      ),
    );
  }
}

/// Tarjeta de estado: reconocible por icono + color + etiqueta corta.
/// [destacada] es la versión grande de «Tu siguiente actividad», con un botón principal.
class TarjetaAsignacion extends StatelessWidget {
  const TarjetaAsignacion({
    super.key,
    required this.asignacion,
    required this.alTocar,
    this.porEnviar = false,
    this.destacada = false,
  });
  final AsignacionResumen asignacion;
  final VoidCallback alTocar;
  final bool porEnviar;
  final bool destacada;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final ev = estadoVisual(context, asignacion.estado);
    final etiqueta = porEnviar ? 'Por enviar' : ev.etiqueta;
    final icono = porEnviar ? Icons.cloud_upload : ev.icono;

    final estado = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icono, size: 18, color: ev.color),
        const SizedBox(width: Tokens.espXs),
        Text(
          etiqueta,
          style: TextStyle(color: ev.color, fontWeight: FontWeight.w700),
        ),
      ],
    );

    final Widget contenido;
    if (destacada) {
      contenido = Padding(
        padding: const EdgeInsets.all(Tokens.espXl - 4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.symmetric(
                horizontal: Tokens.espM,
                vertical: 6,
              ),
              decoration: BoxDecoration(
                color: ev.color.withValues(alpha: 0.16),
                borderRadius: BorderRadius.circular(Tokens.radioPill),
              ),
              child: estado,
            ),
            const SizedBox(height: Tokens.espM),
            Text(
              asignacion.title,
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: t.textTheme.titleLarge,
            ),
            const SizedBox(height: Tokens.espS),
            Text(
              'Entrega: ${fechaHoraEntrega(asignacion.dueDate)}',
              style: t.textTheme.bodyLarge,
            ),
            Text(
              asignacion.classroomName,
              style: t.textTheme.bodySmall,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
            if (asignacion.hasMaterial) ...[
              const SizedBox(height: Tokens.espS),
              Row(
                children: [
                  Icon(Icons.menu_book, size: 18, color: p.textoSuave),
                  const SizedBox(width: Tokens.espXs),
                  Text(
                    'Incluye material de apoyo',
                    style: t.textTheme.bodySmall,
                  ),
                ],
              ),
            ],
            const SizedBox(height: Tokens.espL),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: alTocar,
                icon: const Icon(Icons.play_arrow),
                label: const Text('Empezar'),
              ),
            ),
          ],
        ),
      );
    } else {
      contenido = Padding(
        padding: const EdgeInsets.all(Tokens.espL),
        child: Row(
          children: [
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(
                color: ev.color.withValues(alpha: 0.16),
                shape: BoxShape.circle,
              ),
              child: Icon(icono, color: ev.color, size: 28),
            ),
            const SizedBox(width: Tokens.espL),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    asignacion.title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: t.textTheme.titleMedium,
                  ),
                  const SizedBox(height: Tokens.espXs),
                  Text(
                    'Entrega: ${fechaHoraEntrega(asignacion.dueDate)}',
                    style: t.textTheme.bodyMedium,
                  ),
                  Text(
                    asignacion.classroomName,
                    style: t.textTheme.bodySmall,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      Flexible(child: estado),
                      if (asignacion.hasMaterial) ...[
                        const SizedBox(width: Tokens.espM),
                        Icon(Icons.menu_book, size: 18, color: p.textoSuave),
                      ],
                    ],
                  ),
                ],
              ),
            ),
            const Icon(Icons.chevron_right),
          ],
        ),
      );
    }

    return Semantics(
      button: true,
      label:
          '${asignacion.title}. $etiqueta. Entrega: ${fechaHoraEntrega(asignacion.dueDate)}. ${asignacion.classroomName}',
      child: ExcludeSemantics(
        child: Presionable(
          child: Card(
            color: destacada ? p.primarioSuave : null,
            shape: destacada
                ? RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(Tokens.radioLg),
                    side: BorderSide(color: p.primario, width: 1.5),
                  )
                : null,
            child: InkWell(
              key: ValueKey('asignacion_${asignacion.id}'),
              borderRadius: BorderRadius.circular(Tokens.radioLg),
              onTap: alTocar,
              child: contenido,
            ),
          ),
        ),
      ),
    );
  }
}
