import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../../core/formato.dart';
import '../../services/logros_service.dart';
import '../../theme/app_theme.dart';
import 'compartir_logro.dart';
import 'medalla_logro.dart';

/// Hoja inferior con el detalle de una insignia y las acciones «Presumir» y «Compartir».
class HojaLogro extends StatefulWidget {
  const HojaLogro({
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

  /// Códigos que hay hoy en la vitrina.
  final ValueListenable<List<String>> vitrina;

  /// Añade o quita de la vitrina. Devuelve el aviso para mostrar al alumno.
  final Future<String> Function(Logro) alternarVitrina;
  final CompartirImagen compartir;

  @override
  State<HojaLogro> createState() => _HojaLogroState();
}

class _HojaLogroState extends State<HojaLogro> {
  final _llaveTarjeta = GlobalKey();
  String? _aviso;
  bool _ocupado = false;

  Future<void> _presumir() async {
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
            MedallaLogro(
              code: l.code,
              ganada: l.earned,
              tamano: 112,
              nivel: l.nivelMostrado,
              maxNivel: l.maxLevel,
            ),
            if (l.earned && l.tieneNiveles) ...[
              const SizedBox(height: Tokens.espS),
              Text(
                'Nivel ${l.nivelMostrado} de ${l.maxLevel} · ${nombreNivel(l.nivelMostrado)}',
                key: const ValueKey('nivel_logro'),
                textAlign: TextAlign.center,
                style: t.textTheme.titleMedium?.copyWith(color: p.primario),
              ),
            ],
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
            if (!l.earned) ...[
              Text(
                'Así se gana: ${l.howTo}',
                textAlign: TextAlign.center,
                style: t.textTheme.bodyLarge?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: Tokens.espS),
              Text(
                'Todavía no la tienes. ¡Tú puedes!',
                textAlign: TextAlign.center,
                style: t.textTheme.bodyMedium,
              ),
            ] else ...[
              Text(
                'Ganada el ${fechaLarga(l.awardedAt)}',
                textAlign: TextAlign.center,
                style: t.textTheme.bodyMedium,
              ),
              if (l.streakCount > 1 && !l.tieneNiveles)
                Text(
                  'Racha: ${l.streakCount}',
                  textAlign: TextAlign.center,
                  style: t.textTheme.bodyMedium,
                ),
              if (l.textoProgreso != null) ...[
                const SizedBox(height: Tokens.espM),
                _ProgresoNivel(logro: l),
              ] else if (l.tieneNiveles) ...[
                const SizedBox(height: Tokens.espS),
                Text(
                  '¡Llegaste al nivel máximo!',
                  key: const ValueKey('nivel_maximo'),
                  textAlign: TextAlign.center,
                  style: t.textTheme.bodyMedium,
                ),
              ],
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
                        label: Text(en ? 'Quitar de mi vitrina' : 'Presumir'),
                        onPressed: _ocupado ? null : _presumir,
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

/// Barra «3 de 5» hacia el siguiente nivel. El texto dice lo mismo que la barra.
class _ProgresoNivel extends StatelessWidget {
  const _ProgresoNivel({required this.logro});
  final Logro logro;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final texto =
        '${logro.textoProgreso} para el nivel ${logro.nivelMostrado + 1}';
    return Semantics(
      label: 'Progreso: $texto',
      child: ExcludeSemantics(
        child: Column(
          children: [
            Text(texto, key: const ValueKey('progreso_nivel'), style: t.textTheme.bodyMedium),
            const SizedBox(height: Tokens.espXs),
            ClipRRect(
              borderRadius: BorderRadius.circular(Tokens.radioPill),
              child: LinearProgressIndicator(
                value: logro.progresoSiguiente,
                minHeight: 8,
                color: p.primario,
                backgroundColor: p.superficieSuave,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
