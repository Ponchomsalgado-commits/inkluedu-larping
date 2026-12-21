import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/enlace.dart';
import '../models/asignacion.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import 'estados.dart';

/// Visor de enlaces: título, dirección y botón grande «Abrir enlace» que lo
/// abre en el navegador externo. Solo http/https.
class VisorEnlace extends StatefulWidget {
  const VisorEnlace({
    super.key,
    required this.item,
    this.obtenerTexto,
    this.abrir,
  });
  final MaterialItem item;

  /// Solo para pruebas.
  final Future<String> Function()? obtenerTexto;
  final Future<bool> Function(Uri)? abrir;

  @override
  State<VisorEnlace> createState() => _VisorEnlaceState();
}

class _VisorEnlaceState extends State<VisorEnlace> {
  Uri? _url;
  String? _error;
  bool _noSePudoAbrir = false;

  @override
  void initState() {
    super.initState();
    _cargar();
  }

  Future<void> _cargar() async {
    setState(() {
      _url = null;
      _error = null;
      _noSePudoAbrir = false;
    });
    try {
      final t = widget.obtenerTexto != null
          ? await widget.obtenerTexto!()
          : utf8.decode(
              await (await Servicios.I.material.descargar(
                widget.item,
              )).readAsBytes(),
              allowMalformed: true,
            );
      final u = urlWebSegura(t);
      if (!mounted) return;
      setState(() {
        _url = u;
        if (u == null) _error = 'Este enlace no es válido o no es una página web.';
      });
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'No pudimos obtener el enlace. Revisa tu conexión.');
      }
    }
  }

  Future<void> _abrir() async {
    final u = _url!;
    var ok = false;
    try {
      ok = widget.abrir != null
          ? await widget.abrir!(u)
          : await launchUrl(u, mode: LaunchMode.externalApplication);
    } catch (_) {}
    if (mounted && !ok) setState(() => _noSePudoAbrir = true);
  }

  Future<void> _copiar() async {
    await Clipboard.setData(ClipboardData(text: _url.toString()));
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Enlace copiado')),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_error != null) {
      return MensajeVista(
        icono: Icons.link_off,
        titulo: 'No pudimos abrir el enlace',
        mensaje: _error!,
        accion: 'Reintentar',
        alAccion: _cargar,
      );
    }
    final u = _url;
    if (u == null) {
      return Center(
        child: Semantics(
          label: 'Cargando',
          liveRegion: true,
          child: const CircularProgressIndicator(),
        ),
      );
    }
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(Tokens.espXl),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 480),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.link, size: 72, color: p.primario),
              const SizedBox(height: Tokens.espL),
              Text(
                widget.item.name,
                textAlign: TextAlign.center,
                style: t.textTheme.headlineSmall,
              ),
              const SizedBox(height: Tokens.espM),
              SelectableText(
                u.toString(),
                textAlign: TextAlign.center,
                style: t.textTheme.bodyLarge,
              ),
              const SizedBox(height: Tokens.espXl),
              FilledButton.icon(
                style: FilledButton.styleFrom(minimumSize: const Size(220, 64)),
                icon: const Icon(Icons.open_in_new),
                label: const Text('Abrir enlace'),
                onPressed: _abrir,
              ),
              if (_noSePudoAbrir) ...[
                const SizedBox(height: Tokens.espL),
                Text(
                  'No pudimos abrir el enlace en este dispositivo. Puedes copiarlo y pegarlo en tu navegador.',
                  textAlign: TextAlign.center,
                  style: t.textTheme.bodyLarge,
                ),
                const SizedBox(height: Tokens.espM),
                OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(minimumSize: const Size(220, 56)),
                  icon: const Icon(Icons.copy),
                  label: const Text('Copiar enlace'),
                  onPressed: _copiar,
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
