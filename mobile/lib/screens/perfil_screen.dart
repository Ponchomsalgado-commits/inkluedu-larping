import 'dart:ui' show PathMetric;

import 'package:flutter/material.dart';

import '../core/api_error.dart';
import '../models/usuario.dart';
import '../services/api_services.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import '../widgets/avatar_perfil.dart';
import '../widgets/banner_perfil.dart';
import '../widgets/presionable.dart';
import 'ajustes_screen.dart';

/// Pestaña «Yo»: foto, banner y acceso a Ajustes. El alumno solo elige del catálogo.
class PerfilScreen extends StatefulWidget {
  const PerfilScreen({super.key, required this.usuario});
  final Usuario usuario;

  @override
  State<PerfilScreen> createState() => _PerfilScreenState();
}

class _PerfilScreenState extends State<PerfilScreen> {
  late Future<ConCache<Catalogo>> _catalogo = Servicios.I.perfil.catalogo();
  late String? _avatarId = widget.usuario.avatarId;
  late String? _bannerId = widget.usuario.bannerId;

  void _recargar() => setState(() => _catalogo = Servicios.I.perfil.catalogo());

  /// Elegir = un toque: se aplica al instante y se revierte si falla.
  Future<void> _elegirAvatar(ItemCatalogo it) async {
    if (!it.available || it.id == _avatarId) return;
    final antes = _avatarId;
    setState(() => _avatarId = it.id);
    try {
      await Servicios.I.perfil.elegir(avatarId: it.id);
    } catch (e) {
      if (!mounted) return;
      if (_avatarId == it.id) setState(() => _avatarId = antes);
      _avisarFallo(e);
    }
  }

  Future<void> _elegirBanner(ItemCatalogo it) async {
    if (!it.available || it.id == _bannerId) return;
    final antes = _bannerId;
    setState(() => _bannerId = it.id);
    try {
      await Servicios.I.perfil.elegir(bannerId: it.id);
    } catch (e) {
      if (!mounted) return;
      if (_bannerId == it.id) setState(() => _bannerId = antes);
      _avisarFallo(e);
    }
  }

  void _avisarFallo(Object e) {
    final sinRed = ApiError.esSinRed(e);
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(sinRed
            ? 'No pudimos guardar tu elección porque no hay conexión. Inténtalo de nuevo.'
            : 'No pudimos guardar tu elección. Inténtalo de nuevo.')));
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final u = widget.usuario;
    return ListView(
      padding: const EdgeInsets.fromLTRB(
          Tokens.espL, Tokens.espL, Tokens.espL, Tokens.espXxl),
      children: [
        Stack(
          clipBehavior: Clip.none,
          children: [
            BannerPerfil(bannerId: _bannerId, alto: 132),
            Positioned(
              left: Tokens.espL,
              bottom: -44,
              child: Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(color: p.fondo, shape: BoxShape.circle),
                child: AvatarPerfil(avatarId: _avatarId, nombre: u.name, tamano: 96),
              ),
            ),
          ],
        ),
        const SizedBox(height: 56),
        Semantics(header: true, child: Text(u.name, style: t.textTheme.headlineMedium)),
        const SizedBox(height: Tokens.espL),
        Align(
          alignment: Alignment.centerLeft,
          child: OutlinedButton.icon(
            icon: const Icon(Icons.settings),
            label: const Text('Ajustes'),
            onPressed: () => Navigator.push(context,
                MaterialPageRoute(builder: (_) => AjustesScreen(usuario: u))),
          ),
        ),
        const SizedBox(height: Tokens.espXl),
        FutureBuilder<ConCache<Catalogo>>(
          future: _catalogo,
          builder: (context, snap) {
            if (snap.connectionState != ConnectionState.done) {
              return Padding(
                padding: const EdgeInsets.all(Tokens.espXl),
                child: Center(
                    child: Semantics(
                        label: 'Cargando', child: const CircularProgressIndicator())),
              );
            }
            if (snap.hasError) {
              return Card(
                child: Padding(
                  padding: const EdgeInsets.all(Tokens.espL),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('No pudimos cargar las imágenes', style: t.textTheme.titleMedium),
                      const SizedBox(height: Tokens.espXs),
                      Text(ApiError.mensaje(snap.error!), style: t.textTheme.bodyMedium),
                      const SizedBox(height: Tokens.espM),
                      OutlinedButton(onPressed: _recargar, child: const Text('Reintentar')),
                    ],
                  ),
                ),
              );
            }
            final c = snap.data!.datos;
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (!c.hayDisponibles) ...[
                  Card(
                    color: p.primarioSuave,
                    child: Padding(
                      padding: const EdgeInsets.all(Tokens.espL),
                      child: Row(children: [
                        Icon(Icons.hourglass_empty, color: p.primario),
                        const SizedBox(width: Tokens.espM),
                        Expanded(
                            child: Text('Pronto habrá más imágenes para elegir',
                                style: t.textTheme.bodyLarge)),
                      ]),
                    ),
                  ),
                  const SizedBox(height: Tokens.espXl),
                ],
                Semantics(header: true, child: Text('Tu foto', style: t.textTheme.titleLarge)),
                const SizedBox(height: Tokens.espXs),
                Text('Elige entre las imágenes de InkluEdu.', style: t.textTheme.bodyMedium),
                const SizedBox(height: Tokens.espM),
                _Cuadricula(
                  columnas: 4,
                  proporcion: 1,
                  items: c.avatars,
                  construir: (it) => _Celda(
                    item: it,
                    nombre: 'Foto',
                    circular: true,
                    elegido: it.id == _avatarId,
                    alElegir: () => _elegirAvatar(it),
                  ),
                ),
                const SizedBox(height: Tokens.espXl),
                Semantics(
                    header: true, child: Text('Tu banner', style: t.textTheme.titleLarge)),
                const SizedBox(height: Tokens.espXs),
                Text('Elige entre las imágenes de InkluEdu.', style: t.textTheme.bodyMedium),
                const SizedBox(height: Tokens.espM),
                _Cuadricula(
                  columnas: 2,
                  proporcion: 2.2,
                  items: c.banners,
                  construir: (it) => _Celda(
                    item: it,
                    nombre: 'Banner',
                    circular: false,
                    elegido: it.id == _bannerId,
                    alElegir: () => _elegirBanner(it),
                  ),
                ),
              ],
            );
          },
        ),
      ],
    );
  }
}

class _Cuadricula extends StatelessWidget {
  const _Cuadricula({
    required this.columnas,
    required this.proporcion,
    required this.items,
    required this.construir,
  });
  final int columnas;
  final double proporcion;
  final List<ItemCatalogo> items;
  final Widget Function(ItemCatalogo) construir;

  @override
  Widget build(BuildContext context) => GridView.count(
        crossAxisCount: columnas,
        childAspectRatio: proporcion,
        mainAxisSpacing: Tokens.espM,
        crossAxisSpacing: Tokens.espM,
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        children: [for (final it in items) construir(it)],
      );
}

/// Un espacio del catálogo: elegible, elegido (borde grueso + marca) o vacío (discontinuo).
class _Celda extends StatelessWidget {
  const _Celda({
    required this.item,
    required this.nombre,
    required this.circular,
    required this.elegido,
    required this.alElegir,
  });
  final ItemCatalogo item;
  final String nombre;
  final bool circular;
  final bool elegido;
  final VoidCallback alElegir;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    final n = item.numero;
    final radio = BorderRadius.circular(circular ? Tokens.radioPill : Tokens.radioMd);
    final etiqueta = item.available
        ? '$nombre $n${elegido ? ', elegida' : ''}'
        : '$nombre $n, espacio vacío';

    final numero = Text('$n',
        style: TextStyle(
            color: p.textoSuave, fontSize: Tokens.tamChico, fontWeight: FontWeight.w700));

    Widget contenido;
    if (!item.available) {
      contenido = CustomPaint(
        foregroundPainter: _BordeDiscontinuo(color: p.borde, circular: circular),
        child: DecoratedBox(
          decoration: BoxDecoration(color: p.superficieSuave, borderRadius: radio),
          child: Center(child: numero),
        ),
      );
    } else {
      contenido = Stack(
        fit: StackFit.expand,
        children: [
          Padding(
            padding: EdgeInsets.all(elegido ? 4 : 0),
            child: LayoutBuilder(
              builder: (context, c) => circular
                  ? AvatarPerfil(
                      avatarId: item.id,
                      nombre: '$n',
                      tamano: c.biggest.shortestSide,
                      version: item.version)
                  : BannerPerfil(
                      bannerId: item.id,
                      alto: c.maxHeight,
                      version: item.version,
                      radio: elegido ? Tokens.radioMd - 4 : Tokens.radioMd),
            ),
          ),
          DecoratedBox(
            decoration: BoxDecoration(
              borderRadius: radio,
              border: Border.all(
                  color: elegido ? p.primario : p.borde, width: elegido ? 4 : 1.5),
            ),
          ),
          if (elegido)
            Positioned(
              right: 2,
              bottom: 2,
              child: Container(
                decoration: BoxDecoration(color: p.fondo, shape: BoxShape.circle),
                child: Icon(Icons.check_circle, color: p.primario, size: 24),
              ),
            ),
        ],
      );
    }

    return Semantics(
      button: item.available,
      enabled: item.available,
      selected: elegido,
      label: etiqueta,
      child: ExcludeSemantics(
        child: ConstrainedBox(
          constraints: const BoxConstraints(
              minWidth: Tokens.objetivoTactil, minHeight: Tokens.objetivoTactil),
          child: Presionable(
            child: InkWell(
              key: ValueKey('perfil_${item.id}'),
              customBorder: RoundedRectangleBorder(borderRadius: radio),
              onTap: item.available ? alElegir : null,
              child: contenido,
            ),
          ),
        ),
      ),
    );
  }
}

class _BordeDiscontinuo extends CustomPainter {
  _BordeDiscontinuo({required this.color, required this.circular});
  final Color color;
  final bool circular;

  @override
  void paint(Canvas canvas, Size size) {
    final r = Offset.zero & size;
    final base = Path()
      ..addRRect(circular
          ? RRect.fromRectAndRadius(r, Radius.circular(size.shortestSide / 2))
          : RRect.fromRectAndRadius(r, const Radius.circular(Tokens.radioMd)));
    final pintura = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2;
    for (final PathMetric m in base.computeMetrics()) {
      var d = 0.0;
      while (d < m.length) {
        canvas.drawPath(m.extractPath(d, d + 6), pintura);
        d += 11;
      }
    }
  }

  @override
  bool shouldRepaint(_BordeDiscontinuo o) => o.color != color || o.circular != circular;
}
