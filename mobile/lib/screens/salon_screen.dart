import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/api_error.dart';
import '../models/asignacion.dart';
import '../models/usuario.dart';
import '../services/api_services.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import '../widgets/avatar_perfil.dart';
import '../widgets/carga_vista_segura.dart';
import '../widgets/hoja_companero.dart';
import 'asignacion_screen.dart';
import 'home_screen.dart';

/// Detalle de un salón para el alumno: profe, actividades, compañeros y salir.
/// Termina con `true` (Navigator.pop) si el alumno salió del salón.
class SalonScreen extends StatefulWidget {
  const SalonScreen({super.key, required this.salon, required this.usuario});
  final Salon salon;
  final Usuario usuario;

  @override
  State<SalonScreen> createState() => _SalonScreenState();
}

class _SalonScreenState extends State<SalonScreen> {
  final _vista = GlobalKey<CargaVistaSeguraState<ConCache<SalonOverview>>>();
  bool _saliendo = false;

  Future<void> _abrirActividad(SalonOverview o, ActividadSalon a) async {
    final resumen = AsignacionResumen(
      id: a.id,
      title: a.title,
      classroomId: o.id,
      classroomName: o.name,
      dueDate: a.dueDate,
      estado: a.estado,
      hasMaterial: a.hasMaterial,
    );
    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) =>
            AsignacionScreen(resumen: resumen, usuario: widget.usuario),
      ),
    );
    if (mounted) _vista.currentState?.recargar();
  }

  Future<void> _salir() async {
    final confirmar = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('¿Salir de este salón?'),
        content: Text(
          'Saldrás de «${widget.salon.name}». '
          'Tus entregas se conservan para tu profe. Podrás volver a unirte con el código.',
        ),
        actions: [
          TextButton(
            key: const ValueKey('cancelar_salir'),
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Mejor me quedo'),
          ),
          FilledButton(
            key: const ValueKey('confirmar_salir'),
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Salir del salón'),
          ),
        ],
      ),
    );
    if (confirmar != true || !mounted) return;
    setState(() => _saliendo = true);
    try {
      await Servicios.I.salones.salir(widget.usuario.id, widget.salon.id);
    } catch (e) {
      // 404 = ya no eres miembro: para el alumno es lo mismo que haber salido.
      if (ApiError.status(e) != 404) {
        if (!mounted) return;
        setState(() => _saliendo = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              ApiError.esSinRed(e)
                  ? 'Necesitas conexión para salir del salón. Inténtalo de nuevo cuando la tengas.'
                  : ApiError.mensaje(e),
            ),
          ),
        );
        return;
      }
    }
    if (mounted) Navigator.pop(context, true);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(
          widget.salon.name,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
      ),
      body: SafeArea(
        top: false,
        child: CargaVistaSegura<ConCache<SalonOverview>>(
          key: _vista,
          cargar: () =>
              Servicios.I.salones.overview(widget.usuario.id, widget.salon.id),
          vacioTitulo: '',
          vacioMensaje: '',
          builder: (context, r, recargar) => _Contenido(
            datos: r.datos,
            desdeCache: r.desdeCache,
            saliendo: _saliendo,
            recargar: recargar,
            alAbrir: (a) => _abrirActividad(r.datos, a),
            alSalir: _salir,
            usuario: widget.usuario,
          ),
        ),
      ),
    );
  }
}

class _Contenido extends StatelessWidget {
  const _Contenido({
    required this.datos,
    required this.desdeCache,
    required this.saliendo,
    required this.recargar,
    required this.alAbrir,
    required this.alSalir,
    required this.usuario,
  });
  final SalonOverview datos;
  final bool desdeCache;
  final bool saliendo;
  final Future<void> Function() recargar;
  final void Function(ActividadSalon) alAbrir;
  final VoidCallback alSalir;
  final Usuario usuario;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final cola = Servicios.I.cola;
    // Completadas de inmediato: respuesta en cola o ya enviada.
    final hechasLocal = {
      ...cola.pendientesDe(usuario.id).map((e) => e.assignmentId),
      ...cola.enviadosDe(usuario.id).map((e) => e.assignmentId),
    };
    final pendientes = cola
        .pendientesDe(usuario.id)
        .map((e) => e.assignmentId)
        .toSet();
    final companeros = datos.classmates;

    Widget seccion(String titulo) => Padding(
      padding: const EdgeInsets.only(top: Tokens.espXl, bottom: Tokens.espM),
      child: Semantics(
        header: true,
        child: Text(titulo, style: t.textTheme.titleMedium),
      ),
    );

    return RefreshIndicator(
      onRefresh: recargar,
      child: CustomScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(
              Tokens.espL,
              Tokens.espL,
              Tokens.espL,
              0,
            ),
            sliver: SliverList(
              delegate: SliverChildListDelegate([
                if (desdeCache)
                  const Padding(
                    padding: EdgeInsets.only(bottom: Tokens.espL),
                    child: Card(
                      child: ListTile(
                        leading: Icon(Icons.cloud_off),
                        title: Text(
                          'Sin conexión: mostrando lo último guardado',
                        ),
                      ),
                    ),
                  ),
                Semantics(
                  header: true,
                  child: Text(datos.name, style: t.textTheme.headlineMedium),
                ),
                const SizedBox(height: Tokens.espS),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      datos.esIndividual ? Icons.person : Icons.groups,
                      size: 20,
                      color: p.primario,
                    ),
                    const SizedBox(width: Tokens.espS),
                    Text(
                      datos.esIndividual ? 'Tutoría individual' : 'Grupo',
                      style: t.textTheme.bodyLarge,
                    ),
                  ],
                ),
                const SizedBox(height: Tokens.espL),
                _TarjetaProfe(
                  nombre: datos.profeNombreCompleto,
                  correo: datos.teacherEmail,
                ),
                seccion('Actividades de este salón'),
                if (datos.assignments.isEmpty)
                  const _VacioSeccion(
                    icono: Icons.assignment_outlined,
                    texto:
                        'Todavía no hay actividades en este salón. '
                        'Cuando tu profe publique una, la verás aquí.',
                  ),
              ]),
            ),
          ),
          SliverPadding(
            padding: const EdgeInsets.symmetric(horizontal: Tokens.espL),
            sliver: SliverList.builder(
              itemCount: datos.assignments.length,
              itemBuilder: (context, i) {
                final a = datos.assignments[i];
                final hecha = hechasLocal.contains(a.id);
                final resumen = AsignacionResumen(
                  id: a.id,
                  title: a.title,
                  classroomId: datos.id,
                  classroomName: datos.name,
                  dueDate: a.dueDate,
                  estado: hecha ? EstadoAsignacion.completada : a.estado,
                  hasMaterial: a.hasMaterial,
                );
                return Padding(
                  padding: const EdgeInsets.only(bottom: Tokens.espM),
                  child: TarjetaAsignacion(
                    asignacion: resumen,
                    porEnviar: pendientes.contains(a.id),
                    alTocar: () => alAbrir(a),
                  ),
                );
              },
            ),
          ),
          if (!datos.esIndividual) ...[
            SliverPadding(
              padding: const EdgeInsets.symmetric(horizontal: Tokens.espL),
              sliver: SliverToBoxAdapter(child: seccion('Compañeros')),
            ),
            if (companeros.length <= 1)
              const SliverPadding(
                padding: EdgeInsets.symmetric(horizontal: Tokens.espL),
                sliver: SliverToBoxAdapter(
                  child: _VacioSeccion(
                    icono: Icons.groups_outlined,
                    texto: 'Por ahora eres la única persona en este salón.',
                  ),
                ),
              )
            else
              SliverPadding(
                padding: const EdgeInsets.symmetric(horizontal: Tokens.espL),
                sliver: SliverList.builder(
                  itemCount: companeros.length,
                  itemBuilder: (context, i) =>
                      _FilaCompanero(salonId: datos.id, c: companeros[i]),
                ),
              ),
          ],
          SliverPadding(
            padding: const EdgeInsets.all(Tokens.espL),
            sliver: SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.only(top: Tokens.espXl),
                child: Center(
                  child: TextButton.icon(
                    key: const ValueKey('salir_salon'),
                    style: TextButton.styleFrom(
                      foregroundColor: p.error,
                      minimumSize: const Size(0, Tokens.objetivoTactil),
                    ),
                    onPressed: saliendo ? null : alSalir,
                    icon: saliendo
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.logout),
                    label: const Text('Salir de este salón'),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _TarjetaProfe extends StatelessWidget {
  const _TarjetaProfe({required this.nombre, this.correo});
  final String nombre;

  /// Correo del profe; solo se muestra si llega (el profe lo activó).
  final String? correo;

  Future<void> _copiar(BuildContext context) async {
    await Clipboard.setData(ClipboardData(text: correo!));
    if (!context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Correo copiado')),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(Tokens.espL),
        child: Row(
          children: [
            Expanded(
              child: Semantics(
                container: true,
                label: correo == null
                    ? 'Tu profe: $nombre'
                    : 'Tu profe: $nombre, correo $correo',
                child: ExcludeSemantics(
                  child: Row(
                    children: [
                      Container(
                        width: 48,
                        height: 48,
                        decoration: BoxDecoration(
                          color: p.primarioSuave,
                          shape: BoxShape.circle,
                        ),
                        child: Icon(Icons.school, color: p.primario, size: 28),
                      ),
                      const SizedBox(width: Tokens.espL),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('Tu profe', style: t.textTheme.bodySmall),
                            Text(
                              nombre.isEmpty ? 'Sin nombre' : nombre,
                              key: const ValueKey('nombre_profe'),
                              style: t.textTheme.titleMedium,
                            ),
                            if (correo != null)
                              Text(
                                correo!,
                                key: const ValueKey('correo_profe'),
                                style: t.textTheme.bodyMedium,
                              ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            if (correo != null)
              IconButton(
                key: const ValueKey('copiar_correo_profe'),
                tooltip: 'Copiar correo del profe',
                onPressed: () => _copiar(context),
                icon: const Icon(Icons.copy),
              ),
          ],
        ),
      ),
    );
  }
}

class _VacioSeccion extends StatelessWidget {
  const _VacioSeccion({required this.icono, required this.texto});
  final IconData icono;
  final String texto;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(Tokens.espL),
        child: Row(
          children: [
            Icon(icono, color: p.textoSuave, size: 32),
            const SizedBox(width: Tokens.espM),
            Expanded(
              child: Text(texto, style: Theme.of(context).textTheme.bodyMedium),
            ),
          ],
        ),
      ),
    );
  }
}

/// Compañero: foto, nombre con inicial del apellido y medallitas de su vitrina.
/// Sin notas ni posiciones.
class _FilaCompanero extends StatelessWidget {
  const _FilaCompanero({required this.salonId, required this.c});
  final String salonId;
  final CompaneroSalon c;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final nombre = c.isMe ? '${c.nombreCorto} (tú)' : c.nombreCorto;
    final insignias = c.showcase.map((b) => b.name).join(', ');
    return Semantics(
      container: true,
      button: true,
      onTapHint: 'Ver perfil',
      onTap: () =>
          mostrarHojaCompanero(context, salonId: salonId, companero: c),
      label: insignias.isEmpty ? nombre : '$nombre. Insignias: $insignias',
      child: ExcludeSemantics(
        child: InkWell(
          key: ValueKey('companero_${c.studentId}'),
          borderRadius: BorderRadius.circular(Tokens.radioMd),
          onTap: () =>
              mostrarHojaCompanero(context, salonId: salonId, companero: c),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: Tokens.objetivoTactil),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: Tokens.espS),
              child: Row(
                children: [
                  AvatarPerfil(
                    avatarId: c.avatarId,
                    nombre: c.name,
                    tamano: 44,
                  ),
                  const SizedBox(width: Tokens.espM),
                  Expanded(
                    child: Text(
                      nombre,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: t.textTheme.titleMedium?.copyWith(
                        fontWeight: c.isMe ? FontWeight.w800 : null,
                      ),
                    ),
                  ),
                  for (final b in c.showcase)
                    Padding(
                      padding: const EdgeInsets.only(left: Tokens.espXs),
                      child: Tooltip(
                        message: b.name,
                        child: Container(
                          key: ValueKey('medalla_${c.studentId}_${b.code}'),
                          width: 30,
                          height: 30,
                          decoration: BoxDecoration(
                            color: p.avisoSuave,
                            shape: BoxShape.circle,
                          ),
                          child: Icon(
                            Icons.workspace_premium,
                            size: 20,
                            color: p.aviso,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
