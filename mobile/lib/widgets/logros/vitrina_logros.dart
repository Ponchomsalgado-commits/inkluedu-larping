import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';

import '../../services/ajustes_controller.dart';
import '../../services/logros_service.dart';
import '../../theme/app_theme.dart';
import 'medalla_logro.dart';

/// Lo que se arrastra: el código de una insignia ganada y si sale de un espacio de la vitrina.
class Arrastre {
  const Arrastre(this.code, {required this.desdeVitrina});
  final String code;
  final bool desdeVitrina;
}

/// Una medalla que se puede arrastrar con pulsación larga (para el desplegable y la vitrina).
class MedallaArrastrable extends StatelessWidget {
  const MedallaArrastrable({
    super.key,
    required this.arrastre,
    required this.enArrastre,
    required this.hijo,
    this.tamanoFeedback = 72,
  });
  final Arrastre arrastre;
  final ValueNotifier<Arrastre?> enArrastre;
  final Widget hijo;
  final double tamanoFeedback;

  @override
  Widget build(BuildContext context) => LongPressDraggable<Arrastre>(
    data: arrastre,
    delay: const Duration(milliseconds: 350),
    hapticFeedbackOnStart: true,
    onDragStarted: () => enArrastre.value = arrastre,
    onDragEnd: (_) => enArrastre.value = null,
    feedback: Material(
      color: Colors.transparent,
      child: MedallaLogro(
        code: arrastre.code,
        ganada: true,
        tamano: tamanoFeedback,
      ),
    ),
    childWhenDragging: Opacity(opacity: 0.35, child: hijo),
    child: hijo,
  );
}

/// «Mi vitrina»: 3 espacios. Vacío = «+»; lleno = medalla con nombre y nivel.
class VitrinaLogros extends StatefulWidget {
  const VitrinaLogros({
    super.key,
    required this.logros,
    required this.codigos,
    required this.enArrastre,
    required this.alTocar,
    required this.alElegir,
    required this.alCambiar,
    required this.alSoltar,
    required this.alQuitar,
    required this.alMover,
  });
  final List<Logro> logros;
  final List<String> codigos;
  final ValueNotifier<Arrastre?> enArrastre;
  final void Function(Logro) alTocar;

  /// «+» de un espacio libre (posición 0-2).
  final void Function(int posicion) alElegir;

  /// Con la vitrina llena: elegir una insignia para reemplazar otra.
  final VoidCallback alCambiar;
  final void Function(Arrastre, int posicion) alSoltar;
  final void Function(String code) alQuitar;
  final void Function(String code, int posicion) alMover;

  @override
  State<VitrinaLogros> createState() => _VitrinaLogrosState();
}

class _VitrinaLogrosState extends State<VitrinaLogros> {
  Set<String> _nuevos = {};

  @override
  void didUpdateWidget(VitrinaLogros old) {
    super.didUpdateWidget(old);
    _nuevos = widget.codigos.toSet().difference(old.codigos.toSet());
  }

  Logro? _porCodigo(String c) {
    for (final l in widget.logros) {
      if (l.code == c) return l;
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final elegidas = [
      for (final c in widget.codigos) ?_porCodigo(c),
    ];
    final llena = elegidas.length >= LogrosService.maxVitrina;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(
          header: true,
          child: Text('Mi vitrina', style: t.textTheme.titleLarge),
        ),
        Text(
          'Tu vitrina: ${elegidas.length} de ${LogrosService.maxVitrina}',
          key: const ValueKey('resumen_vitrina'),
          style: t.textTheme.bodyMedium,
        ),
        const SizedBox(height: Tokens.espM),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(Tokens.espM),
            child: Column(
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (var i = 0; i < LogrosService.maxVitrina; i++)
                      Expanded(
                        child: _Espacio(
                          posicion: i,
                          total: elegidas.length,
                          logro: i < elegidas.length ? elegidas[i] : null,
                          nuevo:
                              i < elegidas.length &&
                              _nuevos.contains(elegidas[i].code),
                          enArrastre: widget.enArrastre,
                          alTocar: widget.alTocar,
                          alElegir: widget.alElegir,
                          alSoltar: widget.alSoltar,
                          alQuitar: widget.alQuitar,
                          alMover: widget.alMover,
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: Tokens.espS),
                Text(
                  elegidas.isEmpty
                      ? 'Toca «+» para elegir hasta 3 insignias y que tu profe y tus compañeros las vean. También puedes mantener pulsada una y arrastrarla.'
                      : 'Tu profe y tus compañeros del salón ven estas insignias.',
                  textAlign: TextAlign.center,
                  style: t.textTheme.bodyMedium?.copyWith(color: p.textoSuave),
                ),
                if (llena) ...[
                  const SizedBox(height: Tokens.espS),
                  TextButton.icon(
                    key: const ValueKey('vitrina_cambiar'),
                    onPressed: widget.alCambiar,
                    icon: const Icon(Icons.swap_horiz),
                    label: const Text('Cambiar una insignia'),
                  ),
                ],
                ValueListenableBuilder<Arrastre?>(
                  valueListenable: widget.enArrastre,
                  builder: (context, a, _) => a != null && a.desdeVitrina
                      ? Padding(
                          padding: const EdgeInsets.only(top: Tokens.espS),
                          child: _ZonaQuitar(alSoltar: widget.alQuitar),
                        )
                      : const SizedBox.shrink(),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _ZonaQuitar extends StatelessWidget {
  const _ZonaQuitar({required this.alSoltar});
  final void Function(String code) alSoltar;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    return DragTarget<Arrastre>(
      onWillAcceptWithDetails: (d) => d.data.desdeVitrina,
      onAcceptWithDetails: (d) => alSoltar(d.data.code),
      builder: (context, cand, _) {
        final encima = cand.isNotEmpty;
        return Semantics(
          label: 'Suelta aquí para quitar de tu vitrina',
          child: ExcludeSemantics(
            child: AnimatedContainer(
              key: const ValueKey('zona_quitar'),
              duration: movimientoReducido(context)
                  ? Duration.zero
                  : Tokens.movRapido,
              constraints: const BoxConstraints(minHeight: Tokens.objetivoTactil),
              alignment: Alignment.center,
              padding: const EdgeInsets.all(Tokens.espS),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(Tokens.radioMd),
                color: encima ? p.superficieSuave : null,
                border: Border.all(
                  color: encima ? p.primario : p.borde,
                  width: encima ? 3 : 2,
                ),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.delete_outline, color: p.texto),
                  const SizedBox(width: Tokens.espS),
                  Flexible(
                    child: Text(
                      'Suelta aquí para quitar de tu vitrina',
                      textAlign: TextAlign.center,
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _Espacio extends StatelessWidget {
  const _Espacio({
    required this.posicion,
    required this.total,
    required this.logro,
    required this.nuevo,
    required this.enArrastre,
    required this.alTocar,
    required this.alElegir,
    required this.alSoltar,
    required this.alQuitar,
    required this.alMover,
  });
  final int posicion;
  final int total;
  final Logro? logro;
  final bool nuevo;
  final ValueNotifier<Arrastre?> enArrastre;
  final void Function(Logro) alTocar;
  final void Function(int) alElegir;
  final void Function(Arrastre, int) alSoltar;
  final void Function(String) alQuitar;
  final void Function(String, int) alMover;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    return DragTarget<Arrastre>(
      onWillAcceptWithDetails: (_) => true,
      onAcceptWithDetails: (d) => alSoltar(d.data, posicion),
      builder: (context, cand, _) {
        final encima = cand.isNotEmpty;
        final reducido = movimientoReducido(context);
        return AnimatedScale(
          scale: encima ? 1.06 : 1,
          duration: reducido ? Duration.zero : Tokens.movRapido,
          child: AnimatedContainer(
            key: ValueKey('espacio_$posicion'),
            duration: reducido ? Duration.zero : Tokens.movRapido,
            margin: const EdgeInsets.all(Tokens.espXs),
            padding: const EdgeInsets.symmetric(vertical: Tokens.espXs),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(Tokens.radioMd),
              color: encima ? p.superficieSuave : null,
              border: Border.all(
                color: encima ? p.primario : Colors.transparent,
                width: 3,
              ),
            ),
            child: logro == null
                ? _EspacioLibre(
                    posicion: posicion,
                    resaltado: encima,
                    alElegir: () => alElegir(posicion),
                  )
                : _EspacioLleno(
                    key: ValueKey('espacio_lleno_${logro!.code}'),
                    logro: logro!,
                    posicion: posicion,
                    total: total,
                    nuevo: nuevo,
                    enArrastre: enArrastre,
                    alTocar: () => alTocar(logro!),
                    alQuitar: () => alQuitar(logro!.code),
                    alMover: (pos) => alMover(logro!.code, pos),
                  ),
          ),
        );
      },
    );
  }
}

class _EspacioLibre extends StatelessWidget {
  const _EspacioLibre({
    required this.posicion,
    required this.resaltado,
    required this.alElegir,
  });
  final int posicion;
  final bool resaltado;
  final VoidCallback alElegir;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    return Semantics(
      button: true,
      label: 'Espacio ${posicion + 1} de ${LogrosService.maxVitrina}, libre',
      hint: 'Toca para elegir una insignia',
      onTap: alElegir,
      child: ExcludeSemantics(
        child: InkWell(
          key: ValueKey('vitrina_mas_$posicion'),
          onTap: alElegir,
          borderRadius: BorderRadius.circular(Tokens.radioMd),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: Tokens.objetivoTactil),
            child: Padding(
              padding: const EdgeInsets.all(Tokens.espXs),
              child: Column(
                children: [
                  Container(
                    width: 64,
                    height: 64,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: resaltado ? p.primario : p.borde,
                        width: 2,
                      ),
                    ),
                    child: Icon(Icons.add, color: p.texto),
                  ),
                  const SizedBox(height: Tokens.espS),
                  Text(
                    'Poner',
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: p.textoSuave,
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

class _EspacioLleno extends StatefulWidget {
  const _EspacioLleno({
    super.key,
    required this.logro,
    required this.posicion,
    required this.total,
    required this.nuevo,
    required this.enArrastre,
    required this.alTocar,
    required this.alQuitar,
    required this.alMover,
  });
  final Logro logro;
  final int posicion;
  final int total;
  final bool nuevo;
  final ValueNotifier<Arrastre?> enArrastre;
  final VoidCallback alTocar;
  final VoidCallback alQuitar;
  final void Function(int) alMover;

  @override
  State<_EspacioLleno> createState() => _EspacioLlenoState();
}

class _EspacioLlenoState extends State<_EspacioLleno>
    with SingleTickerProviderStateMixin {
  AnimationController? _anim;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Entrada corta (~250 ms, escala + rebote) solo si la medalla acaba de llegar.
    if (widget.nuevo && _anim == null && !movimientoReducido(context)) {
      _anim = AnimationController(
        vsync: this,
        duration: const Duration(milliseconds: 250),
      )..forward();
    }
  }

  @override
  void dispose() {
    _anim?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = widget.logro;
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final posiciones = [
      for (var i = 0; i < widget.total; i++)
        if (i != widget.posicion) i,
    ];
    final etiqueta =
        'Espacio ${widget.posicion + 1} de ${LogrosService.maxVitrina}: ${l.name}'
        '${l.tieneNiveles ? ', nivel ${l.nivel} de ${l.maxLevel}' : ''}';

    Widget medalla = MedallaLogro(code: l.code, ganada: true, tamano: 64);
    if (_anim != null) {
      medalla = ScaleTransition(
        scale: CurvedAnimation(
          parent: _anim!,
          curve: Curves.easeOutBack,
        ).drive(Tween(begin: 0.5, end: 1.0)),
        child: medalla,
      );
    }

    final visual = Stack(
      children: [
        MedallaArrastrable(
          arrastre: Arrastre(l.code, desdeVitrina: true),
          enArrastre: widget.enArrastre,
          hijo: InkWell(
            key: ValueKey('vitrina_${l.code}'),
            onTap: widget.alTocar,
            borderRadius: BorderRadius.circular(Tokens.radioMd),
            child: ConstrainedBox(
              constraints: const BoxConstraints(
                minHeight: Tokens.objetivoTactil,
              ),
              child: Padding(
                padding: const EdgeInsets.all(Tokens.espXs),
                child: Column(
                  children: [
                    medalla,
                    const SizedBox(height: Tokens.espS),
                    Text(
                      l.name,
                      textAlign: TextAlign.center,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: t.textTheme.bodySmall?.copyWith(
                        color: p.texto,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    if (l.tieneNiveles)
                      Text(
                        'Nivel ${l.nivel}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: t.textTheme.bodySmall?.copyWith(
                          color: p.textoSuave,
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
        Positioned(
          top: -6,
          right: -6,
          child: PopupMenuButton<String>(
            key: ValueKey('menu_vitrina_${l.code}'),
            tooltip: 'Opciones de ${l.name}',
            iconSize: 20,
            constraints: const BoxConstraints(minWidth: 48),
            icon: const Icon(Icons.more_vert),
            onSelected: (v) {
              if (v == 'ver') widget.alTocar();
              if (v == 'quitar') widget.alQuitar();
              if (v.startsWith('mover_')) {
                widget.alMover(int.parse(v.substring(6)) - 1);
              }
            },
            itemBuilder: (_) => [
              const PopupMenuItem(value: 'ver', child: Text('Ver detalles')),
              const PopupMenuItem(
                value: 'quitar',
                child: Text('Quitar de la vitrina'),
              ),
              for (final i in posiciones)
                PopupMenuItem(
                  value: 'mover_${i + 1}',
                  child: Text('Mover a posición ${i + 1}'),
                ),
            ],
          ),
        ),
      ],
    );

    return Semantics(
      button: true,
      label: etiqueta,
      hint: 'Toca para ver los detalles. Acciones: quitar o mover de posición',
      onTap: widget.alTocar,
      customSemanticsActions: {
        const CustomSemanticsAction(label: 'Quitar de la vitrina'):
            widget.alQuitar,
        for (final i in posiciones)
          CustomSemanticsAction(label: 'Mover a posición ${i + 1}'): () =>
              widget.alMover(i),
      },
      child: ExcludeSemantics(child: visual),
    );
  }
}
