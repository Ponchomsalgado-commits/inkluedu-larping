import 'dart:async';

import 'package:flutter/material.dart';

import '../models/asignacion.dart';
import '../services/ajustes_controller.dart';
import '../services/efectos.dart';
import '../services/avisos/aviso_tarea_cercana.dart';
import '../services/avisos/avisos_insignias.dart';
import '../services/avisos/controlador_avisos.dart';
import '../theme/app_theme.dart';
import 'logros/medalla_logro.dart';

/// Capa global (se monta en `MaterialApp.builder`): dibuja sobre cualquier pantalla el
/// aviso que el [ControladorAvisos] permita ver. No bloquea: la app sigue usable.
class CapaAvisos extends StatefulWidget {
  const CapaAvisos({
    super.key,
    required this.controlador,
    required this.child,
    this.abrirLogros,
    this.abrirActividad,
    this.duracion = const Duration(seconds: 4),
  });
  final ControladorAvisos controlador;
  final Widget child;

  /// Qué hacer al tocar el aviso de insignia (abrir Logros).
  final VoidCallback? abrirLogros;

  /// Qué hacer al tocar el aviso de tarea cercana.
  final void Function(AsignacionResumen)? abrirActividad;
  final Duration duracion;

  @override
  State<CapaAvisos> createState() => _CapaAvisosState();
}

class _CapaAvisosState extends State<CapaAvisos> {
  Timer? _timer;
  AvisoApp? _visto;

  @override
  void initState() {
    super.initState();
    widget.controlador.addListener(_cambio);
  }

  @override
  void didUpdateWidget(CapaAvisos old) {
    super.didUpdateWidget(old);
    if (old.controlador != widget.controlador) {
      old.controlador.removeListener(_cambio);
      widget.controlador.addListener(_cambio);
    }
  }

  @override
  void dispose() {
    widget.controlador.removeListener(_cambio);
    _timer?.cancel();
    super.dispose();
  }

  void _cambio() {
    if (!mounted) return;
    final a = widget.controlador.actual;
    if (!identical(a, _visto)) {
      _timer?.cancel();
      _visto = a;
      if (a != null) {
        // Los avisos con acción se quedan un poco más.
        final extra = a is AvisoTareaCercana ? 2 : 0;
        if (a is AvisoInsignias) Efectos.acierto().catchError((_) {}); // respeta el ajuste «Sonidos»
        _timer = Timer(widget.duracion + Duration(seconds: extra), () {
          widget.controlador.descartar(a);
        });
      }
    }
    setState(() {});
  }

  void _tocar(AvisoApp a) {
    widget.controlador.descartar(a);
    if (a is AvisoInsignias) {
      widget.abrirLogros?.call();
    } else if (a is AvisoTareaCercana) {
      (a.abrir ?? widget.abrirActividad)?.call(a.asignacion);
    }
  }

  @override
  Widget build(BuildContext context) {
    final a = widget.controlador.actual;
    return Stack(
      fit: StackFit.expand,
      children: [
        widget.child,
        if (a != null)
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: SafeArea(
              bottom: false,
              child: Padding(
                padding: const EdgeInsets.all(Tokens.espM),
                child: Align(
                  alignment: Alignment.topCenter,
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 520),
                    child: _Animado(
                      key: ObjectKey(a),
                      reducido: movimientoReducido(context),
                      child: TarjetaAviso(aviso: a, alTocar: () => _tocar(a)),
                    ),
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

/// Baja desde arriba; con movimiento reducido aparece sin deslizar.
class _Animado extends StatelessWidget {
  const _Animado({super.key, required this.reducido, required this.child});
  final bool reducido;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (reducido) return child;
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: Tokens.movNormal,
      curve: Tokens.curva,
      child: child,
      builder: (context, t, c) => Opacity(
        opacity: t,
        child: Transform.translate(offset: Offset(0, -24 * (1 - t)), child: c),
      ),
    );
  }
}

/// La tarjeta corta («logro desbloqueado»). Pública para probarla.
class TarjetaAviso extends StatelessWidget {
  const TarjetaAviso({super.key, required this.aviso, required this.alTocar});
  final AvisoApp aviso;
  final VoidCallback alTocar;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    final t = Theme.of(context);
    final a = aviso;
    final Widget icono;
    if (a is AvisoInsignias && a.cambios.length == 1) {
      icono = MedallaLogro(code: a.cambios.first.insignia.code, ganada: true, tamano: 48);
    } else if (a is AvisoInsignias) {
      icono = Icon(Icons.emoji_events, color: p.primario, size: 40);
    } else {
      icono = Icon(Icons.schedule, color: p.aviso, size: 40);
    }
    final accion = a is AvisoTareaCercana ? 'Ir a la actividad' : null;
    return Semantics(
      liveRegion: true,
      container: true,
      button: true,
      label: '${a.titulo}. ${a.mensaje}${accion == null ? '' : '. $accion'}',
      child: ExcludeSemantics(
        child: Material(
          color: p.superficie,
          elevation: 6,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(Tokens.radioLg),
            side: BorderSide(color: p.borde),
          ),
          child: InkWell(
            key: const ValueKey('tarjeta_aviso'),
            borderRadius: BorderRadius.circular(Tokens.radioLg),
            onTap: alTocar,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: Tokens.objetivoTactil),
              child: Padding(
                padding: const EdgeInsets.all(Tokens.espM),
                child: Row(
                  children: [
                    icono,
                    const SizedBox(width: Tokens.espM),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            a.titulo,
                            style: t.textTheme.titleMedium?.copyWith(
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          Text(
                            a.mensaje,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: t.textTheme.bodyMedium,
                          ),
                          if (accion != null)
                            Padding(
                              padding: const EdgeInsets.only(top: Tokens.espXs),
                              child: Text(
                                accion,
                                style: t.textTheme.labelLarge?.copyWith(
                                  color: p.primario,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
