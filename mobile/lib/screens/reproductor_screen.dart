import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:just_audio/just_audio.dart';
import 'package:open_filex/open_filex.dart';
import 'package:video_player/video_player.dart';

import '../core/formato.dart';
import '../models/asignacion.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import '../widgets/estados.dart';

/// Reproductor del material real. Muestra UN material a la vez: al cambiar de
/// material el anterior se libera (solo uno suena/lee a la vez, 5.7).
class ReproductorScreen extends StatefulWidget {
  const ReproductorScreen({
    super.key,
    required this.items,
    this.inicial = 0,
    this.settings = const AjustesLectura(),
    this.assignmentId,
    this.studentId,
  });
  final String? assignmentId;
  final String? studentId;
  final List<MaterialItem> items;
  final int inicial;
  final AjustesLectura settings;

  @override
  State<ReproductorScreen> createState() => _ReproductorScreenState();
}

class _ReproductorScreenState extends State<ReproductorScreen> {
  late int _i = widget.inicial;

  @override
  void initState() {
    super.initState();
    _avisarVisto();
  }

  /// Aviso best-effort a /material-viewed (badge EXPLORADOR). No bloquea ni muestra errores.
  void _avisarVisto() {
    final a = widget.assignmentId, s = widget.studentId;
    if (a == null || s == null) return;
    Servicios.I.cola.registrarMaterialVisto(s, a, widget.items[_i].key);
  }

  @override
  void dispose() {
    Servicios.I.voz.detener();
    super.dispose();
  }

  void _cambiar(int d) {
    Servicios.I.voz.detener();
    setState(() => _i += d);
    _avisarVisto();
  }

  Widget _vista(MaterialItem m) {
    if (m.esVideo) return _VideoView(key: ValueKey(m.key), item: m);
    if (m.esAudio) return _AudioView(key: ValueKey(m.key), item: m);
    if (m.esTexto) {
      return _TextoView(key: ValueKey(m.key), item: m, settings: widget.settings);
    }
    if (m.esImagen) return _ImagenView(key: ValueKey(m.key), item: m);
    if (m.esPdf) return _PdfView(key: ValueKey(m.key), item: m);
    return const _Mensaje(
      'Este tipo de archivo todavía no se puede abrir en la app.',
    );
  }

  @override
  Widget build(BuildContext context) {
    final m = widget.items[_i];
    return Scaffold(
      appBar: AppBar(
        title: Text(m.name, maxLines: 1, overflow: TextOverflow.ellipsis),
      ),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(child: _vista(m)),
            if (widget.items.length > 1)
              Padding(
                padding: const EdgeInsets.all(Tokens.espL),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      'Material ${_i + 1} de ${widget.items.length}',
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    const SizedBox(height: Tokens.espS),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton.icon(
                            onPressed: _i == 0 ? null : () => _cambiar(-1),
                            icon: const Icon(Icons.chevron_left),
                            label: const Text('Anterior'),
                          ),
                        ),
                        const SizedBox(width: Tokens.espM),
                        Expanded(
                          child: OutlinedButton.icon(
                            onPressed: _i == widget.items.length - 1
                                ? null
                                : () => _cambiar(1),
                            iconAlignment: IconAlignment.end,
                            icon: const Icon(Icons.chevron_right),
                            label: const Text('Siguiente'),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _Mensaje extends StatelessWidget {
  const _Mensaje(this.mensaje);
  final String mensaje;
  @override
  Widget build(BuildContext context) => MensajeVista(
    icono: Icons.folder_off_outlined,
    titulo: 'No pudimos abrir esto',
    mensaje: mensaje,
  );
}

/// Botón grande de reproducir/pausar con etiqueta de texto (nunca solo icono).
class _BotonReproducir extends StatelessWidget {
  const _BotonReproducir({required this.suena, required this.onPressed});
  final bool suena;
  final VoidCallback onPressed;
  @override
  Widget build(BuildContext context) => Center(
    child: FilledButton.icon(
      style: FilledButton.styleFrom(minimumSize: const Size(200, 64)),
      icon: Icon(suena ? Icons.pause : Icons.play_arrow, size: 32),
      label: Text(suena ? 'Pausar' : 'Reproducir'),
      onPressed: onPressed,
    ),
  );
}

class _Cargando extends StatelessWidget {
  const _Cargando();
  @override
  Widget build(BuildContext context) => Center(
    child: Semantics(
      label: 'Cargando',
      liveRegion: true,
      child: const CircularProgressIndicator(),
    ),
  );
}

// ------------------------------------------------------------------- video
class _VideoView extends StatefulWidget {
  const _VideoView({super.key, required this.item});
  final MaterialItem item;
  @override
  State<_VideoView> createState() => _VideoViewState();
}

class _VideoViewState extends State<_VideoView> {
  VideoPlayerController? _c;
  String? _error;

  @override
  void initState() {
    super.initState();
    _iniciar();
  }

  Future<void> _iniciar() async {
    try {
      final mat = Servicios.I.material;
      final local = await mat.local(widget.item);
      final c = local != null
          ? VideoPlayerController.file(local)
          : VideoPlayerController.networkUrl(Uri.parse(widget.item.url));
      if (local == null) {
        // Descarga en segundo plano para la próxima vez (sin red).
        unawaited(mat.descargar(widget.item).then((_) {}, onError: (_) {}));
      }
      await c.initialize();
      if (!mounted) {
        await c.dispose();
        return;
      }
      c.addListener(() {
        if (mounted) setState(() {});
      });
      setState(() => _c = c);
    } catch (_) {
      if (mounted) {
        setState(
          () => _error = 'No pudimos abrir el video. Revisa tu conexión.',
        );
      }
    }
  }

  @override
  void dispose() {
    _c?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_error != null) return _Mensaje(_error!);
    final c = _c;
    if (c == null) return const _Cargando();
    final v = c.value;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        AspectRatio(
          aspectRatio: v.aspectRatio == 0 ? 16 / 9 : v.aspectRatio,
          child: VideoPlayer(c),
        ),
        const SizedBox(height: 8),
        VideoProgressIndicator(
          c,
          allowScrubbing: true,
          padding: const EdgeInsets.symmetric(vertical: 12),
        ),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [Text(duracion(v.position)), Text(duracion(v.duration))],
        ),
        const SizedBox(height: 8),
        _BotonReproducir(
          suena: v.isPlaying,
          onPressed: () => v.isPlaying ? c.pause() : c.play(),
        ),
      ],
    );
  }
}

// ------------------------------------------------------------------- audio
class _AudioView extends StatefulWidget {
  const _AudioView({super.key, required this.item});
  final MaterialItem item;
  @override
  State<_AudioView> createState() => _AudioViewState();
}

class _AudioViewState extends State<_AudioView> {
  final AudioPlayer _p = AudioPlayer();
  String? _error;
  bool _listo = false;

  @override
  void initState() {
    super.initState();
    _iniciar();
  }

  Future<void> _iniciar() async {
    try {
      final mat = Servicios.I.material;
      final local = await mat.local(widget.item);
      if (local != null) {
        await _p.setFilePath(local.path);
      } else {
        unawaited(mat.descargar(widget.item).then((_) {}, onError: (_) {}));
        await _p.setUrl(widget.item.url);
      }
      if (mounted) setState(() => _listo = true);
    } catch (_) {
      if (mounted) {
        setState(
          () => _error = 'No pudimos abrir el audio. Revisa tu conexión.',
        );
      }
    }
  }

  @override
  void dispose() {
    _p.dispose(); // liberar siempre
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_error != null) return _Mensaje(_error!);
    if (!_listo) return const _Cargando();
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.headphones,
            size: 96,
            color: AppTheme.paleta(context).primario,
          ),
          const SizedBox(height: 24),
          StreamBuilder<Duration>(
            stream: _p.positionStream,
            builder: (context, snap) {
              final pos = snap.data ?? Duration.zero;
              final dur = _p.duration ?? Duration.zero;
              final max = dur.inMilliseconds <= 0
                  ? 1.0
                  : dur.inMilliseconds.toDouble();
              return Column(
                children: [
                  Slider(
                    value: pos.inMilliseconds.toDouble().clamp(0.0, max),
                    max: max,
                    semanticFormatterCallback: (v) =>
                        duracion(Duration(milliseconds: v.toInt())),
                    onChanged: (v) =>
                        _p.seek(Duration(milliseconds: v.toInt())),
                  ),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [Text(duracion(pos)), Text(duracion(dur))],
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: 16),
          StreamBuilder<PlayerState>(
            stream: _p.playerStateStream,
            builder: (context, snap) {
              final suena = snap.data?.playing ?? false;
              return _BotonReproducir(
                suena: suena,
                onPressed: () => suena ? _p.pause() : _p.play(),
              );
            },
          ),
        ],
      ),
    );
  }
}

// ------------------------------------------------------------------- texto
class _TextoView extends StatefulWidget {
  const _TextoView({super.key, required this.item, required this.settings});
  final MaterialItem item;
  final AjustesLectura settings;
  @override
  State<_TextoView> createState() => _TextoViewState();
}

class _TextoViewState extends State<_TextoView> {
  String? _texto;
  String? _error;
  bool _leyendo = false;

  @override
  void initState() {
    super.initState();
    _cargar();
  }

  Future<void> _cargar() async {
    try {
      final f = await Servicios.I.material.descargar(widget.item);
      final t = await f.readAsString();
      if (mounted) setState(() => _texto = t);
    } catch (_) {
      if (mounted) {
        setState(
          () => _error = 'No pudimos abrir el texto. Revisa tu conexión.',
        );
      }
    }
  }

  @override
  void dispose() {
    Servicios.I.voz.detener();
    super.dispose();
  }

  Future<void> _leer() async {
    final voz = Servicios.I.voz;
    if (_leyendo) {
      await voz.detener();
      setState(() => _leyendo = false);
      return;
    }
    await voz.ponerVelocidad(Servicios.I.ajustes.velocidadVoz);
    setState(() => _leyendo = true);
    await voz.hablar(_texto ?? '');
    if (mounted) setState(() => _leyendo = false);
  }

  @override
  Widget build(BuildContext context) {
    if (_error != null) return _Mensaje(_error!);
    if (_texto == null) return const _Cargando();
    final s = widget.settings;
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.all(16),
          child: FilledButton.icon(
            icon: Icon(_leyendo ? Icons.stop_circle : Icons.volume_up),
            label: Text(_leyendo ? 'Detener lectura' : 'Leer en voz alta'),
            onPressed: _leer,
          ),
        ),
        Expanded(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: Text(
              _texto!,
              style: TextStyle(
                fontSize: s.letra.toDouble(),
                height: s.espaciado ? 1.7 : 1.4,
                letterSpacing: s.espaciado ? 1.0 : 0,
              ),
            ),
          ),
        ),
      ],
    );
  }
}

// ------------------------------------------------------------------ imagen
class _ImagenView extends StatefulWidget {
  const _ImagenView({super.key, required this.item});
  final MaterialItem item;
  @override
  State<_ImagenView> createState() => _ImagenViewState();
}

class _ImagenViewState extends State<_ImagenView> {
  File? _local;

  @override
  void initState() {
    super.initState();
    _cargar();
  }

  Future<void> _cargar() async {
    try {
      final f = await Servicios.I.material.descargar(widget.item);
      if (mounted) setState(() => _local = f);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final l = _local;
    return InteractiveViewer(
      child: Center(
        child: l != null
            ? Image.file(l, semanticLabel: widget.item.name)
            : Image.network(
                widget.item.url,
                semanticLabel: widget.item.name,
                errorBuilder: (_, _, _) => const _Mensaje(
                  'No pudimos abrir la imagen. Revisa tu conexión.',
                ),
                loadingBuilder: (c, child, p) =>
                    p == null ? child : const _Cargando(),
              ),
      ),
    );
  }
}

// --------------------------------------------------------------------- pdf
/// PDF: se descarga a la carpeta de la app (disponible sin red) y se abre con
/// otra app del teléfono (open_filex). Sin visor embebido: evita dependencias nativas pesadas.
class _PdfView extends StatefulWidget {
  const _PdfView({super.key, required this.item});
  final MaterialItem item;
  @override
  State<_PdfView> createState() => _PdfViewState();
}

class _PdfViewState extends State<_PdfView> {
  String? _ruta;
  String? _error;
  String? _aviso;

  @override
  void initState() {
    super.initState();
    _descargar();
  }

  Future<void> _descargar() async {
    try {
      final f = await Servicios.I.material.descargar(widget.item);
      if (mounted) setState(() => _ruta = f.path);
    } catch (_) {
      if (mounted) {
        setState(
          () =>
              _error = 'No pudimos descargar el documento. Revisa tu conexión.',
        );
      }
    }
  }

  Future<void> _abrir() async {
    final r = await OpenFilex.open(_ruta!, type: 'application/pdf');
    if (r.type != ResultType.done && mounted) {
      setState(
        () => _aviso = 'No encontramos una app para abrir PDF. Instala un lector de PDF e inténtalo de nuevo.',
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_error != null) return _Mensaje(_error!);
    if (_ruta == null) return const _Cargando();
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              Icons.picture_as_pdf,
              size: 96,
              color: AppTheme.paleta(context).primario,
            ),
            const SizedBox(height: 16),
            Text(
              widget.item.name,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 24),
            FilledButton.icon(
              icon: const Icon(Icons.open_in_new),
              label: const Text('Abrir con otra app'),
              onPressed: _abrir,
            ),
            if (_aviso != null) ...[
              const SizedBox(height: 16),
              Text(_aviso!, textAlign: TextAlign.center),
            ],
          ],
        ),
      ),
    );
  }
}
