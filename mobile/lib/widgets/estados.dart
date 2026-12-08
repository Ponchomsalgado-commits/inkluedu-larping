import 'package:flutter/material.dart';

import '../core/api_error.dart';
import '../theme/app_theme.dart';

/// Estados de pantalla (1.8): cargando, vacío y error con Reintentar.
class CargaVista<T> extends StatefulWidget {
  const CargaVista({
    super.key,
    required this.cargar,
    required this.builder,
    required this.vacioTitulo,
    required this.vacioMensaje,
    this.estaVacio,
    this.iconoVacio = Icons.inbox_outlined,
  });

  final Future<T> Function() cargar;
  final Widget Function(BuildContext, T datos, Future<void> Function() recargar)
  builder;
  final bool Function(T)? estaVacio;
  final String vacioTitulo;
  final String vacioMensaje;
  final IconData iconoVacio;

  @override
  State<CargaVista<T>> createState() => CargaVistaState<T>();
}

class CargaVistaState<T> extends State<CargaVista<T>> {
  late Future<T> _f = widget.cargar();

  Future<void> recargar() async {
    final nuevo = widget.cargar();
    setState(() {
      _f = nuevo;
    });
    try {
      await nuevo;
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<T>(
      future: _f,
      builder: (context, snap) {
        if (snap.connectionState != ConnectionState.done) {
          return Center(
            child: Semantics(
              label: 'Cargando',
              liveRegion: true,
              child: const CircularProgressIndicator(),
            ),
          );
        }
        if (snap.hasError) {
          return MensajeVista(
            icono: Icons.cloud_off,
            titulo: 'No pudimos cargar esto',
            mensaje: ApiError.mensaje(snap.error!),
            accion: 'Reintentar',
            alAccion: recargar,
          );
        }
        final datos = snap.data as T;
        if (widget.estaVacio?.call(datos) ?? false) {
          return MensajeVista(
            icono: widget.iconoVacio,
            titulo: widget.vacioTitulo,
            mensaje: widget.vacioMensaje,
          );
        }
        return widget.builder(context, datos, recargar);
      },
    );
  }
}

class MensajeVista extends StatelessWidget {
  const MensajeVista({
    super.key,
    required this.icono,
    required this.titulo,
    required this.mensaje,
    this.accion,
    this.alAccion,
  });
  final IconData icono;
  final String titulo;
  final String mensaje;
  final String? accion;
  final VoidCallback? alAccion;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(Tokens.espXl),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ExcludeSemantics(
                child: Container(
                  width: 96,
                  height: 96,
                  decoration: BoxDecoration(
                    color: p.primarioSuave,
                    shape: BoxShape.circle,
                  ),
                  child: Icon(icono, size: 48, color: p.primario),
                ),
              ),
              const SizedBox(height: Tokens.espL),
              Semantics(
                header: true,
                child: Text(
                  titulo,
                  style: t.textTheme.titleLarge,
                  textAlign: TextAlign.center,
                ),
              ),
              const SizedBox(height: Tokens.espS),
              Text(
                mensaje,
                style: t.textTheme.bodyLarge,
                textAlign: TextAlign.center,
              ),
              if (accion != null) ...[
                const SizedBox(height: Tokens.espXl),
                FilledButton(onPressed: alAccion, child: Text(accion!)),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Marca simple de InkluEdu (icono sobre círculo suave + nombre) para login y registro.
class MarcaInkluEdu extends StatelessWidget {
  const MarcaInkluEdu({super.key, required this.subtitulo});
  final String subtitulo;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Center(
          child: ExcludeSemantics(
            child: Container(
              width: 80,
              height: 80,
              decoration: BoxDecoration(
                color: p.primario,
                shape: BoxShape.circle,
              ),
              child: Icon(Icons.school, size: 44, color: p.primarioTexto),
            ),
          ),
        ),
        const SizedBox(height: Tokens.espM),
        Semantics(
          header: true,
          child: Text(
            'InkluEdu',
            textAlign: TextAlign.center,
            style: t.textTheme.headlineLarge,
          ),
        ),
        const SizedBox(height: Tokens.espXs),
        Text(
          subtitulo,
          textAlign: TextAlign.center,
          style: t.textTheme.bodyLarge,
        ),
      ],
    );
  }
}

/// Mensaje de error de formulario: icono + texto en tono suave, con acción clara en el texto.
class ErrorFormulario extends StatelessWidget {
  const ErrorFormulario({super.key, required this.texto, this.textoKey});
  final String texto;
  final Key? textoKey;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    return Semantics(
      liveRegion: true,
      container: true,
      child: Container(
        padding: const EdgeInsets.all(Tokens.espM),
        decoration: BoxDecoration(
          color: p.errorSuave,
          borderRadius: BorderRadius.circular(Tokens.radioMd),
          border: Border.all(color: p.error),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(Icons.info_outline, color: p.error),
            const SizedBox(width: Tokens.espM),
            Expanded(
              child: Text(
                texto,
                key: textoKey,
                style: t.textTheme.bodyMedium?.copyWith(color: p.texto),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
