import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../../core/formato.dart';
import '../../services/logros_service.dart';
import '../../theme/app_theme.dart';
import 'compartir_logro.dart';
import 'medalla_logro.dart';

/// Hoja tipo notificación de la vitrina: medalla, nombre, descripción, cómo se gana,
/// fecha o progreso y el botón para poner o quitar de la vitrina (solo si ya la tienes).
class HojaInsignia extends StatefulWidget {
  const HojaInsignia({
    super.key,
    required this.logro,
    required this.alumno,
    required this.paletaTarjeta,
    required this.vitrina,
    required this.alternarVitrina,
    required this.compartir,
  });

  final Logro logro;
  final String alumno;
  final Paleta paletaTarjeta;
  final ValueListenable<List<String>> vitrina;

  /// Pone o quita de la vitrina. Devuelve el aviso para el alumno.
  final Future<String> Function(Logro) alternarVitrina;
  final CompartirImagen compartir;

  @override
  State<HojaInsignia> createState() => _HojaInsigniaState();
}

class _HojaInsigniaState extends State<HojaInsignia> {
  final _llaveTarjeta = GlobalKey();
  String? _aviso;
  bool _ocupado = false;

  Future<void> _alternar() async {
    setState(() => _ocupado = true);
    final aviso = await widget.alternarVitrina(widget.logro);
    if (!mounted) return;
    setState(() {
      _ocupado = false;
      _aviso = aviso;
    });
  }

  Future<void> _compartir() async {
    setState(() {
      _ocupado = true;
      _aviso = null;
    });
    try {
      final png = await capturarPng(_llaveTarjeta);
      await widget.compartir(png, textoCompartir(widget.logro));
      if (!mounted) return;
      setState(() => _ocupado = false);
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _ocupado = false;
        _aviso = 'No pudimos preparar la tarjeta. Inténtalo de nuevo.';
      });
    }
  }

  /// Nivel y progreso: solo si el servidor manda esos datos.
  Widget _niveles(BuildContext context) {
    final l = widget.logro;
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    if (!l.tieneNiveles) return const SizedBox.shrink();
    final meta = l.nextTarget;
    final enMaximo = l.earned && meta == null;
    return Column(
      children: [
        if (l.earned)
          Text(
            'Nivel ${l.nivel} de ${l.maxLevel}',
            key: const ValueKey('nivel_hoja'),
            style: t.textTheme.titleMedium,
          )
        else
          Text(
            'Tiene ${l.maxLevel} niveles',
            style: t.textTheme.titleMedium,
          ),
        if (enMaximo)
          Text(
            '¡Llegaste al nivel máximo!',
            textAlign: TextAlign.center,
            style: t.textTheme.bodyMedium,
          )
        else if (meta != null && meta > 0) ...[
          const SizedBox(height: Tokens.espS),
          Semantics(
            label: l.earned ? 'Progreso al siguiente nivel' : 'Progreso',
            value: '${l.streakCount} de $meta',
            child: ExcludeSemantics(
              child: ClipRRect(
                borderRadius: BorderRadius.circular(Tokens.radioPill),
                child: LinearProgressIndicator(
                  key: const ValueKey('progreso_nivel'),
                  value: (l.streakCount / meta).clamp(0.0, 1.0),
                  minHeight: 10,
                  color: p.primario,
                  backgroundColor: p.superficieSuave,
                ),
              ),
            ),
          ),
          const SizedBox(height: Tokens.espXs),
          Text(
            l.earned
                ? 'Para el siguiente nivel: ${l.streakCount} de $meta'
                : 'Vas en ${l.streakCount} de $meta',
            textAlign: TextAlign.center,
            style: t.textTheme.bodyMedium,
          ),
        ],
        const SizedBox(height: Tokens.espM),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final l = widget.logro;
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(
          Tokens.espXl,
          Tokens.espS,
          Tokens.espXl,
          Tokens.espXl,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            MedallaLogro(code: l.code, ganada: l.earned, tamano: 112),
            const SizedBox(height: Tokens.espL),
            Semantics(
              header: true,
              child: Text(
                l.name,
                textAlign: TextAlign.center,
                style: t.textTheme.headlineMedium,
              ),
            ),
            const SizedBox(height: Tokens.espS),
            Text(
              l.description,
              textAlign: TextAlign.center,
              style: t.textTheme.bodyLarge,
            ),
            const SizedBox(height: Tokens.espM),
            if (l.howTo.isNotEmpty) ...[
              Text(
                'Así se gana: ${l.howTo}',
                key: const ValueKey('como_se_gana'),
                textAlign: TextAlign.center,
                style: t.textTheme.bodyLarge?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: Tokens.espM),
            ],
            _niveles(context),
            if (!l.earned)
              Text(
                'Todavía no la tienes. ¡Tú puedes!',
                textAlign: TextAlign.center,
                style: t.textTheme.bodyMedium,
              )
            else ...[
              Text(
                l.awardedAt == null
                    ? 'Ya es tuya.'
                    : 'Ganada el ${fechaLarga(l.awardedAt)}',
                textAlign: TextAlign.center,
                style: t.textTheme.bodyMedium,
              ),
              const SizedBox(height: Tokens.espL),
              ValueListenableBuilder<List<String>>(
                valueListenable: widget.vitrina,
                builder: (context, v, _) {
                  final en = v.contains(l.code);
                  return Column(
                    children: [
                      Semantics(
                        liveRegion: true,
                        child: Text(
                          'Tu vitrina: ${v.length} de ${LogrosService.maxVitrina}',
                          key: const ValueKey('estado_vitrina'),
                          style: t.textTheme.titleMedium?.copyWith(
                            color: p.primario,
                          ),
                        ),
                      ),
                      const SizedBox(height: Tokens.espM),
                      FilledButton.icon(
                        key: const ValueKey('btn_presumir'),
                        icon: Icon(en ? Icons.star : Icons.star_border),
                        label: Text(
                          en ? 'Quitar de mi vitrina' : 'Poner en mi vitrina',
                        ),
                        onPressed: _ocupado ? null : _alternar,
                      ),
                    ],
                  );
                },
              ),
              if (_aviso != null) ...[
                const SizedBox(height: Tokens.espM),
                Semantics(
                  liveRegion: true,
                  child: Text(
                    _aviso!,
                    key: const ValueKey('aviso_hoja'),
                    textAlign: TextAlign.center,
                    style: t.textTheme.bodyMedium,
                  ),
                ),
              ],
              const SizedBox(height: Tokens.espM),
              OutlinedButton.icon(
                key: const ValueKey('btn_compartir'),
                icon: const Icon(Icons.ios_share),
                label: const Text('Compartir'),
                onPressed: _ocupado ? null : _compartir,
              ),
              const SizedBox(height: Tokens.espL),
              Text('Así se ve tu tarjeta', style: t.textTheme.bodySmall),
              const SizedBox(height: Tokens.espS),
              ExcludeSemantics(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 260),
                  child: FittedBox(
                    child: RepaintBoundary(
                      key: _llaveTarjeta,
                      child: TarjetaLogro(
                        logro: l,
                        alumno: widget.alumno,
                        paleta: widget.paletaTarjeta,
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
