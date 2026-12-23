import 'package:flutter/material.dart';

import '../../core/api_error.dart';
import '../../models/usuario.dart';
import '../../services/api_services.dart';
import '../../services/servicios.dart';
import '../../theme/app_theme.dart';
import '../mis_badges_screen.dart';
import 'catalogo_widgets.dart';
import 'yo_widgets.dart';

/// Apartado «Personalización»: foto, banner, color y presumir logros.
class PersonalizacionScreen extends StatelessWidget {
  const PersonalizacionScreen({super.key, required this.usuario});
  final Usuario usuario;

  @override
  Widget build(BuildContext context) {
    final s = Servicios.I;
    return ValueListenableBuilder<Usuario?>(
      valueListenable: s.auth.usuario,
      builder: (context, actual, _) {
        final u = actual ?? usuario;
        return ListenableBuilder(
          listenable: s.ajustes,
          builder: (context, _) => PantallaYo(
            titulo: 'Personalización',
            intro: 'Haz que InkluEdu se vea como tú.',
            hijos: [
              FilaMenu(
                key: const ValueKey('menu_foto'),
                icono: Icons.account_circle_outlined,
                etiqueta: 'Foto de perfil',
                valor: u.avatarId == null ? 'Sin elegir' : 'Foto elegida',
                alTocar: () => irA(context, const FotoScreen()),
              ),
              FilaMenu(
                key: const ValueKey('menu_banner'),
                icono: Icons.panorama_outlined,
                etiqueta: 'Banner',
                valor: u.bannerId == null ? 'Sin elegir' : 'Banner elegido',
                alTocar: () => irA(context, const BannerScreen()),
              ),
              FilaMenu(
                key: const ValueKey('menu_color'),
                icono: Icons.palette_outlined,
                etiqueta: 'Color',
                valor: Acento.porId(s.ajustes.acentoId).nombre,
                alTocar: () => irA(context, const ColorScreen()),
              ),
              FilaMenu(
                key: const ValueKey('menu_presumir'),
                icono: Icons.emoji_events_outlined,
                etiqueta: 'Presumir logros',
                valor: 'Tu vitrina: ${u.showcase.length} de 3',
                alTocar: () => irA(context, const MisBadgesScreen()),
              ),
            ],
          ),
        );
      },
    );
  }
}

/// Menú «Foto de perfil»: una decisión, la cuadrícula del catálogo.
class FotoScreen extends StatelessWidget {
  const FotoScreen({super.key});

  @override
  Widget build(BuildContext context) => const _SelectorImagen(esFoto: true);
}

/// Menú «Banner».
class BannerScreen extends StatelessWidget {
  const BannerScreen({super.key});

  @override
  Widget build(BuildContext context) => const _SelectorImagen(esFoto: false);
}

class _SelectorImagen extends StatefulWidget {
  const _SelectorImagen({required this.esFoto});
  final bool esFoto;

  @override
  State<_SelectorImagen> createState() => _SelectorImagenState();
}

class _SelectorImagenState extends State<_SelectorImagen> {
  late Future<ConCache<Catalogo>> _catalogo = Servicios.I.perfil.catalogo();
  late String? _elegido = widget.esFoto
      ? Servicios.I.auth.usuario.value?.avatarId
      : Servicios.I.auth.usuario.value?.bannerId;

  void _recargar() => setState(() => _catalogo = Servicios.I.perfil.catalogo());

  /// Las fotos 1–17 son el gato con rayas y las 18–34 el gato blanco.
  static const _fotosPorGato = 17;

  /// 0 = con rayas, 1 = blanco. Al abrir se muestra el gato de la foto elegida.
  late int _gato = _indiceElegido() >= _fotosPorGato ? 1 : 0;

  int _indiceElegido() {
    final id = _elegido;
    if (id == null) return 0;
    final n = int.tryParse(RegExp(r'(\d+)$').firstMatch(id)?.group(1) ?? '');
    return n == null ? 0 : n - 1;
  }

  List<ItemCatalogo> _fotosVisibles(List<ItemCatalogo> todas) {
    if (todas.length <= _fotosPorGato) return todas;
    return _gato == 0
        ? todas.sublist(0, _fotosPorGato)
        : todas.sublist(_fotosPorGato);
  }

  /// Dos botones pegados que parecen uno partido por la mitad.
  Widget _selectorGato(List<ItemCatalogo> todas) => SizedBox(
    width: double.infinity,
    child: SegmentedButton<int>(
      key: const ValueKey('selector_gato'),
      showSelectedIcon: false,
      style: ButtonStyle(
        minimumSize: const WidgetStatePropertyAll(Size.fromHeight(52)),
      ),
      segments: const [
        ButtonSegment(value: 0, label: Text('Gato con rayas')),
        ButtonSegment(value: 1, label: Text('Gato blanco')),
      ],
      selected: {_gato},
      onSelectionChanged: (s) => setState(() => _gato = s.first),
    ),
  );

  /// Elegir = un toque: se aplica al instante y se revierte si falla.
  Future<void> _elegir(ItemCatalogo it) async {
    if (!it.available || it.id == _elegido) return;
    final antes = _elegido;
    setState(() => _elegido = it.id);
    try {
      if (widget.esFoto) {
        await Servicios.I.perfil.elegir(avatarId: it.id);
      } else {
        await Servicios.I.perfil.elegir(bannerId: it.id);
      }
    } catch (e) {
      if (!mounted) return;
      if (_elegido == it.id) setState(() => _elegido = antes);
      final sinRed = ApiError.esSinRed(e);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            sinRed
                ? 'No pudimos guardar tu elección porque no hay conexión. Inténtalo de nuevo.'
                : 'No pudimos guardar tu elección. Inténtalo de nuevo.',
          ),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final foto = widget.esFoto;
    return PantallaYo(
      titulo: foto ? 'Foto de perfil' : 'Banner',
      hijos: [
        FutureBuilder<ConCache<Catalogo>>(
          future: _catalogo,
          builder: (context, snap) {
            if (snap.connectionState != ConnectionState.done) {
              return Padding(
                padding: const EdgeInsets.all(Tokens.espXl),
                child: Center(
                  child: Semantics(
                    label: 'Cargando',
                    child: const CircularProgressIndicator(),
                  ),
                ),
              );
            }
            if (snap.hasError) {
              return Card(
                child: Padding(
                  padding: const EdgeInsets.all(Tokens.espL),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'No pudimos cargar las imágenes',
                        style: t.textTheme.titleMedium,
                      ),
                      const SizedBox(height: Tokens.espXs),
                      Text(
                        ApiError.mensaje(snap.error!),
                        style: t.textTheme.bodyMedium,
                      ),
                      const SizedBox(height: Tokens.espM),
                      OutlinedButton(
                        onPressed: _recargar,
                        child: const Text('Reintentar'),
                      ),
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
                      child: Row(
                        children: [
                          Icon(Icons.hourglass_empty, color: p.primario),
                          const SizedBox(width: Tokens.espM),
                          Expanded(
                            child: Text(
                              'Pronto habrá más imágenes para elegir',
                              style: t.textTheme.bodyLarge,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: Tokens.espXl),
                ],
                Text(
                  'Elige entre las imágenes de InkluEdu.',
                  style: t.textTheme.bodyLarge,
                ),
                const SizedBox(height: Tokens.espM),
                if (foto && c.avatars.length > _fotosPorGato) ...[
                  _selectorGato(c.avatars),
                  const SizedBox(height: Tokens.espM),
                ],
                CuadriculaCatalogo(
                  // La clave reinicia el scroll/estado al cambiar de gato.
                  key: ValueKey('rejilla_${foto ? _gato : 'banner'}'),
                  columnas: foto ? 4 : 2,
                  proporcion: foto ? 1 : 2.2,
                  items: foto ? _fotosVisibles(c.avatars) : c.banners,
                  construir: (it) => CeldaCatalogo(
                    item: it,
                    nombre: foto ? 'Foto' : 'Banner',
                    circular: foto,
                    elegido: it.id == _elegido,
                    alElegir: () => _elegir(it),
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

/// Menú «Color»: 4 acentos con vista previa en vivo (el tema cambia al tocar).
class ColorScreen extends StatelessWidget {
  const ColorScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final a = Servicios.I.ajustes;
    return ListenableBuilder(
      listenable: a,
      builder: (context, _) {
        final oscuro = Theme.of(context).brightness == Brightness.dark;
        final contraste = a.altoContraste;
        return PantallaYo(
          titulo: 'Color',
          intro: 'Elige el color principal de la app.',
          hijos: [
            const VistaPrevia(),
            const SizedBox(height: Tokens.espL),
            if (contraste)
              Padding(
                padding: const EdgeInsets.only(bottom: Tokens.espL),
                child: Text(
                  'Con alto contraste se usa amarillo. Tu color se guarda para cuando lo apagues.',
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
              ),
            for (final c in Acento.todos)
              OpcionTile(
                key: ValueKey('acento_${c.id}'),
                etiqueta: c.nombre,
                elegida: a.acentoId == c.id,
                alElegir: () => a.ponerAcento(c.id),
                leading: Container(
                  width: 36,
                  height: 36,
                  decoration: BoxDecoration(
                    color: (oscuro ? c.oscuro : c.claro).primario,
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: AppTheme.paleta(context).borde,
                      width: 2,
                    ),
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}
