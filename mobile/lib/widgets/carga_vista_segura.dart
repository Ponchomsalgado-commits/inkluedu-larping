import 'package:flutter/material.dart';

import '../core/api_error.dart';
import 'estados.dart';

/// Igual que `CargaVista` (cargando, vacío, error con «Reintentar») pero con
/// `recargar` correcto: `CargaVista.recargar` hace `setState(() => _f = nuevo)`;
/// esa flecha devuelve un Future y, en modo debug, Flutter lanza una aserción
/// ANTES de redibujar, así que la pantalla se quedaba con datos viejos
/// (p. ej. seguía ofreciendo «Empezar el minijuego» tras terminarlo).
/// Cuando `CargaVista` se corrija, esta clase se puede reemplazar por ella.
class CargaVistaSegura<T> extends StatefulWidget {
  const CargaVistaSegura({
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
  State<CargaVistaSegura<T>> createState() => CargaVistaSeguraState<T>();
}

class CargaVistaSeguraState<T> extends State<CargaVistaSegura<T>> {
  late Future<T> _f = _iniciar();

  Future<T> _iniciar() => widget.cargar()..ignore();

  Future<void> recargar() async {
    final nuevo = _iniciar();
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
