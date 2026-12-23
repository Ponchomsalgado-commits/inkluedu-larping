import 'package:flutter/material.dart';

import '../core/api_error.dart';
import '../services/ajustes_controller.dart';
import '../services/logros_service.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import '../widgets/estados.dart';
import '../widgets/logros/compartir_logro.dart';
import '../widgets/logros/hoja_insignia.dart';
import '../widgets/logros/medalla_logro.dart';
import '../widgets/logros/vitrina_logros.dart';

/// Logros: tu vitrina (3 espacios), tus insignias ganadas en un desplegable y, en el menú ⋮,
/// las que te faltan. Tono positivo: sin rankings ni comparaciones.
class MisBadgesScreen extends StatefulWidget {
  const MisBadgesScreen({super.key, this.embebida = false, this.compartir});

  /// Dentro del shell: sin Scaffold ni AppBar.
  final bool embebida;

  /// Cómo se comparte la imagen (por defecto, la hoja del sistema). Inyectable en pruebas.
  final CompartirImagen? compartir;

  @override
  State<MisBadgesScreen> createState() => _MisBadgesScreenState();
}

class _MisBadgesScreenState extends State<MisBadgesScreen> {
  late final ValueNotifier<List<String>> _vitrina = ValueNotifier(
    List.of(Servicios.I.auth.usuario.value?.showcase ?? const []),
  );
  late final LogrosService _servicio = LogrosService(Servicios.I.api);
  final ValueNotifier<Arrastre?> _enArrastre = ValueNotifier(null);

  /// Último catálogo cargado (lo usan el menú ⋮ y los diálogos).
  List<Logro> _logros = const [];

  /// Los guardados se encadenan para que dos cambios rápidos no se pisen.
  Future<void> _cola = Future.value();

  @override
  void initState() {
    super.initState();
    Servicios.I.auth.usuario.addListener(_sincronizar);
  }

  @override
  void dispose() {
    Servicios.I.auth.usuario.removeListener(_sincronizar);
    _vitrina.dispose();
    _enArrastre.dispose();
    super.dispose();
  }

  /// Si otra pantalla cambia la vitrina, esta se entera.
  void _sincronizar() {
    final u = Servicios.I.auth.usuario.value;
    if (u != null) _vitrina.value = List.of(u.showcase);
  }

  Future<void> _fijarUsuario(List<String> codigos) async {
    final a = Servicios.I.auth;
    final u = a.usuario.value;
    if (u == null) return;
    final nuevo = u.copyWith(showcase: codigos);
    a.usuario.value = nuevo;
    await Servicios.I.api.tokens.guardarUsuario(nuevo);
  }

  Logro? _porCodigo(String c) {
    for (final l in _logros) {
      if (l.code == c) return l;
    }
    return null;
  }

  /// Aplica un cambio a la vitrina de forma optimista (si el PUT falla, regresa a como estaba).
  /// [cambio] recibe la vitrina vigente y devuelve la nueva (o null si ya no procede).
  Future<String> _mutar(
    List<String>? Function(List<String> actual) cambio,
    String exito,
  ) {
    final r = _cola.then<String>((_) async {
      final antes = List<String>.of(_vitrina.value);
      final despues = cambio(antes);
      if (despues == null) return 'Tu vitrina sigue igual.';
      _vitrina.value = despues;
      try {
        final confirmada = await _servicio.guardarVitrina(despues);
        _vitrina.value = confirmada;
        await _fijarUsuario(confirmada);
        return exito;
      } catch (e) {
        _vitrina.value = antes;
        return ApiError.esSinRed(e)
            ? 'No pudimos guardar tu vitrina porque no hay conexión. Inténtalo de nuevo.'
            : 'No pudimos guardar tu vitrina. Inténtalo de nuevo.';
      }
    });
    _cola = r;
    return r;
  }

  static List<String> _moverA(List<String> a, String code, int pos) {
    final l = List<String>.of(a)..remove(code);
    l.insert(pos.clamp(0, l.length), code);
    return l;
  }

  void _avisar(String mensaje) {
    if (!mounted || mensaje.isEmpty) return;
    ScaffoldMessenger.maybeOf(context)
      ?..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(mensaje)));
  }

  /// Pregunta cuál de las 3 insignias reemplazar. null = el alumno canceló.
  Future<String?> _preguntarReemplazo(Logro nueva) {
    return showDialog<String>(
      context: context,
      builder: (ctx) => SimpleDialog(
        title: Text('Tu vitrina está llena. ¿Cuál quieres cambiar por «${nueva.name}»?'),
        children: [
          for (final c in _vitrina.value)
            SimpleDialogOption(
              key: ValueKey('reemplazar_$c'),
              onPressed: () => Navigator.pop(ctx, c),
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: Tokens.objetivoTactil),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: Text('Reemplazar «${_porCodigo(c)?.name ?? c}»'),
                ),
              ),
            ),
          SimpleDialogOption(
            key: const ValueKey('reemplazar_cancelar'),
            onPressed: () => Navigator.pop(ctx),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: Tokens.objetivoTactil),
              child: const Align(
                alignment: Alignment.centerLeft,
                child: Text('Cancelar, dejar todo como está'),
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// Pone [l] en la vitrina (en [posicion] si se indica). Con la vitrina llena pregunta
  /// cuál reemplazar; si el alumno cancela no cambia nada.
  Future<String> _poner(Logro l, {int? posicion}) async {
    if (!l.earned) return 'Esa insignia todavía no es tuya.';
    final actual = _vitrina.value;
    if (actual.contains(l.code)) {
      if (posicion == null) return 'Ya está en tu vitrina.';
      return _mutar(
        (a) => a.contains(l.code) ? _moverA(a, l.code, posicion) : null,
        'Listo, cambié el orden de tu vitrina.',
      );
    }
    if (actual.length >= LogrosService.maxVitrina) {
      final reemplazar = await _preguntarReemplazo(l);
      if (reemplazar == null) return 'No cambié nada en tu vitrina.';
      return _mutar((a) {
        final i = a.indexOf(reemplazar);
        if (i < 0 || a.contains(l.code)) return null;
        return List.of(a)..[i] = l.code;
      }, 'Listo, «${l.name}» reemplazó a «${_porCodigo(reemplazar)?.name ?? reemplazar}».');
    }
    return _mutar(
      (a) => a.contains(l.code) || a.length >= LogrosService.maxVitrina
          ? null
          : (List.of(a)..insert((posicion ?? a.length).clamp(0, a.length), l.code)),
      'Listo, tu profe y tus compañeros la verán en tu vitrina.',
    );
  }

  Future<String> _quitar(String code) => _mutar(
    (a) => a.contains(code) ? (List.of(a)..remove(code)) : null,
    'Quitada de tu vitrina.',
  );

  /// Botón de la hoja de información: pone o quita según esté.
  Future<String> _alternar(Logro l) =>
      _vitrina.value.contains(l.code) ? _quitar(l.code) : _poner(l);

  Future<void> _tocarMas(int posicion) async {
    final l = await _elegirGanada();
    if (l == null) return;
    _avisar(await _poner(l, posicion: posicion));
  }

  Future<void> _tocarCambiar() async {
    final l = await _elegirGanada();
    if (l == null) return;
    _avisar(await _poner(l));
  }

  Future<void> _soltar(Arrastre a, int posicion) async {
    final l = _porCodigo(a.code);
    if (l == null || !l.earned) return;
    _avisar(await _poner(l, posicion: posicion));
  }

  Future<void> _mover(String code, int posicion) async => _avisar(
    await _mutar(
      (a) => a.contains(code) ? _moverA(a, code, posicion) : null,
      'Listo, cambié el orden de tu vitrina.',
    ),
  );

  Future<void> _quitarYAvisar(String code) async => _avisar(await _quitar(code));

  /// Hoja inferior con las insignias ganadas (las que ya están en la vitrina, marcadas).
  Future<Logro?> _elegirGanada() {
    final ganadas = _logros.where((l) => l.earned).toList();
    return showModalBottomSheet<Logro>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      sheetAnimationStyle: movimientoReducido(context)
          ? AnimationStyle.noAnimation
          : null,
      builder: (ctx) => _HojaElegir(ganadas: ganadas, vitrina: _vitrina),
    );
  }

  void _abrir(BuildContext context, Logro l) {
    final u = Servicios.I.auth.usuario.value;
    final acento = Acento.porId(Servicios.I.ajustes.acentoId);
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      sheetAnimationStyle: movimientoReducido(context)
          ? AnimationStyle.noAnimation
          : null,
      builder: (_) => HojaInsignia(
        logro: l,
        alumno: u?.nombreCompleto ?? '',
        paletaTarjeta: Paleta.claro.conAcento(acento.claro),
        vitrina: _vitrina,
        alternarVitrina: _alternar,
        compartir: widget.compartir ?? compartirImagenSistema,
      ),
    );
  }

  void _verPorConseguir() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (ctx) => _PorConseguirScreen(
          logros: [for (final l in _logros) if (!l.earned) l],
          alTocar: (l) => _abrir(ctx, l),
        ),
      ),
    );
  }

  Widget _menu() => PopupMenuButton<String>(
    key: const ValueKey('menu_logros'),
    tooltip: 'Más opciones',
    onSelected: (v) {
      if (v == 'por_conseguir') _verPorConseguir();
    },
    itemBuilder: (_) => const [
      PopupMenuItem(
        value: 'por_conseguir',
        height: Tokens.objetivoTactil,
        child: Text('Por conseguir'),
      ),
    ],
  );

  @override
  Widget build(BuildContext context) {
    final lista = CargaVista<List<Logro>>(
      cargar: _servicio.todas,
      estaVacio: (l) => l.isEmpty,
      iconoVacio: Icons.emoji_events_outlined,
      vacioTitulo: 'Tus logros llegarán pronto',
      vacioMensaje: 'Completa actividades y aquí verás tus insignias.',
      builder: (context, logros, recargar) {
        _logros = logros;
        return RefreshIndicator(
          onRefresh: recargar,
          child: _Contenido(
            logros: logros,
            vitrina: _vitrina,
            enArrastre: _enArrastre,
            alTocar: (l) => _abrir(context, l),
            alElegir: _tocarMas,
            alCambiar: _tocarCambiar,
            alSoltar: _soltar,
            alQuitar: _quitarYAvisar,
            alMover: _mover,
          ),
        );
      },
    );
    if (!widget.embebida) {
      return Scaffold(
        appBar: AppBar(title: const Text('Logros'), actions: [_menu()]),
        body: lista,
      );
    }
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(
            Tokens.espL,
            Tokens.espL,
            Tokens.espS,
            Tokens.espS,
          ),
          child: Row(
            children: [
              Expanded(
                child: Semantics(
                  header: true,
                  child: Text(
                    'Logros',
                    style: Theme.of(context).textTheme.headlineLarge,
                  ),
                ),
              ),
              _menu(),
            ],
          ),
        ),
        Expanded(child: lista),
      ],
    );
  }
}

class _Contenido extends StatefulWidget {
  const _Contenido({
    required this.logros,
    required this.vitrina,
    required this.enArrastre,
    required this.alTocar,
    required this.alElegir,
    required this.alCambiar,
    required this.alSoltar,
    required this.alQuitar,
    required this.alMover,
  });
  final List<Logro> logros;
  final ValueNotifier<List<String>> vitrina;
  final ValueNotifier<Arrastre?> enArrastre;
  final void Function(Logro) alTocar;
  final void Function(int) alElegir;
  final VoidCallback alCambiar;
  final void Function(Arrastre, int) alSoltar;
  final void Function(String) alQuitar;
  final void Function(String, int) alMover;

  @override
  State<_Contenido> createState() => _ContenidoState();
}

class _ContenidoState extends State<_Contenido> {
  bool _abierto = false;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final ganadas = [for (final l in widget.logros) if (l.earned) l];
    final escala = MediaQuery.textScalerOf(context).scale(1).clamp(1.0, 2.0);
    return CustomScrollView(
      physics: const AlwaysScrollableScrollPhysics(),
      slivers: [
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(
            Tokens.espL,
            Tokens.espS,
            Tokens.espL,
            0,
          ),
          sliver: SliverList.list(
            children: [
              ValueListenableBuilder<List<String>>(
                valueListenable: widget.vitrina,
                builder: (context, v, _) => VitrinaLogros(
                  logros: widget.logros,
                  codigos: v,
                  enArrastre: widget.enArrastre,
                  alTocar: widget.alTocar,
                  alElegir: widget.alElegir,
                  alCambiar: widget.alCambiar,
                  alSoltar: widget.alSoltar,
                  alQuitar: widget.alQuitar,
                  alMover: widget.alMover,
                ),
              ),
              const SizedBox(height: Tokens.espL),
              _Progreso(ganadas: ganadas.length, total: widget.logros.length),
              const SizedBox(height: Tokens.espL),
              Semantics(
                button: true,
                expanded: _abierto,
                label: 'Mis insignias, ${ganadas.length}',
                child: ExcludeSemantics(
                  child: InkWell(
                    key: const ValueKey('desplegable_insignias'),
                    onTap: () => setState(() => _abierto = !_abierto),
                    borderRadius: BorderRadius.circular(Tokens.radioMd),
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(
                        minHeight: Tokens.objetivoTactil,
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              'Mis insignias (${ganadas.length})',
                              style: t.textTheme.titleLarge,
                            ),
                          ),
                          Icon(
                            _abierto ? Icons.expand_less : Icons.expand_more,
                            color: p.texto,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
              if (_abierto) ...[
                const SizedBox(height: Tokens.espXs),
                Text(
                  ganadas.isEmpty
                      ? 'Todavía no tienes insignias. Termina una actividad y aparecerán aquí.'
                      : 'Toca una para ver los detalles. Para ponerla en tu vitrina, mantenla pulsada y arrástrala a un espacio.',
                  key: const ValueKey('ayuda_insignias'),
                  style: t.textTheme.bodyMedium?.copyWith(color: p.textoSuave),
                ),
                const SizedBox(height: Tokens.espM),
              ],
            ],
          ),
        ),
        if (_abierto)
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(
              Tokens.espL,
              0,
              Tokens.espL,
              Tokens.espXxl,
            ),
            sliver: SliverGrid.builder(
              gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(
                maxCrossAxisExtent: 130,
                mainAxisSpacing: Tokens.espS,
                crossAxisSpacing: Tokens.espS,
                mainAxisExtent: 104 + 64 * escala,
              ),
              itemCount: ganadas.length,
              itemBuilder: (context, i) => _CeldaGanada(
                logro: ganadas[i],
                vitrina: widget.vitrina,
                enArrastre: widget.enArrastre,
                alTocar: () => widget.alTocar(ganadas[i]),
              ),
            ),
          )
        else
          const SliverToBoxAdapter(child: SizedBox(height: Tokens.espXxl)),
      ],
    );
  }
}

class _Progreso extends StatelessWidget {
  const _Progreso({required this.ganadas, required this.total});
  final int ganadas;
  final int total;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final texto =
        'Llevas $ganadas de $total ${total == 1 ? 'insignia' : 'insignias'}';
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(Tokens.espL),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Semantics(
              header: true,
              child: Text(texto, style: t.textTheme.titleLarge),
            ),
            const SizedBox(height: Tokens.espM),
            Semantics(
              label: 'Progreso',
              value: '$ganadas de $total',
              child: ClipRRect(
                borderRadius: BorderRadius.circular(Tokens.radioPill),
                child: LinearProgressIndicator(
                  value: total == 0 ? 0 : ganadas / total,
                  minHeight: 12,
                  color: p.primario,
                  backgroundColor: p.superficieSuave,
                ),
              ),
            ),
            const SizedBox(height: Tokens.espS),
            Text(
              ganadas == total && total > 0
                  ? '¡Las tienes todas! Presume las que más te gusten.'
                  : 'Cada actividad que terminas te acerca a la siguiente.',
              style: t.textTheme.bodyMedium,
            ),
          ],
        ),
      ),
    );
  }
}

/// Insignia ganada en la cuadrícula compacta: se toca para ver detalles o se arrastra a la vitrina.
class _CeldaGanada extends StatelessWidget {
  const _CeldaGanada({
    required this.logro,
    required this.vitrina,
    required this.enArrastre,
    required this.alTocar,
  });
  final Logro logro;
  final ValueNotifier<List<String>> vitrina;
  final ValueNotifier<Arrastre?> enArrastre;
  final VoidCallback alTocar;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final l = logro;
    return ValueListenableBuilder<List<String>>(
      valueListenable: vitrina,
      builder: (context, v, _) {
        final en = v.contains(l.code);
        return Semantics(
          button: true,
          label:
              '${l.name}, ganada${l.tieneNiveles ? ', nivel ${l.nivel} de ${l.maxLevel}' : ''}'
              '${en ? ', está en tu vitrina' : ''}',
          hint: 'Toca para ver los detalles',
          onTap: alTocar,
          child: ExcludeSemantics(
            child: MedallaArrastrable(
              arrastre: Arrastre(l.code, desdeVitrina: false),
              enArrastre: enArrastre,
              hijo: Card(
                clipBehavior: Clip.antiAlias,
                child: InkWell(
                  key: ValueKey('logro_${l.code}'),
                  onTap: alTocar,
                  child: Padding(
                    padding: const EdgeInsets.all(Tokens.espS),
                    child: Column(
                      children: [
                        Stack(
                          clipBehavior: Clip.none,
                          children: [
                            MedallaLogro(code: l.code, ganada: true, tamano: 56),
                            if (en)
                              Positioned(
                                left: -4,
                                top: -4,
                                child: Icon(
                                  Icons.star,
                                  size: 20,
                                  color: p.primario,
                                  semanticLabel: 'En tu vitrina',
                                ),
                              ),
                          ],
                        ),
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
          ),
        );
      },
    );
  }
}

/// Hoja para elegir qué insignia ganada poner (las que ya están en la vitrina, marcadas).
class _HojaElegir extends StatelessWidget {
  const _HojaElegir({required this.ganadas, required this.vitrina});
  final List<Logro> ganadas;
  final ValueNotifier<List<String>> vitrina;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    return SafeArea(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(
              Tokens.espXl,
              Tokens.espS,
              Tokens.espXl,
              Tokens.espM,
            ),
            child: Semantics(
              header: true,
              child: Text(
                'Elige una insignia para tu vitrina',
                textAlign: TextAlign.center,
                style: t.textTheme.titleLarge,
              ),
            ),
          ),
          if (ganadas.isEmpty)
            Padding(
              padding: const EdgeInsets.all(Tokens.espXl),
              child: Text(
                'Todavía no tienes insignias para poner. Termina una actividad y aparecerán aquí.',
                key: const ValueKey('sin_ganadas'),
                textAlign: TextAlign.center,
                style: t.textTheme.bodyLarge,
              ),
            )
          else
            Flexible(
              child: ValueListenableBuilder<List<String>>(
                valueListenable: vitrina,
                builder: (context, v, _) => ListView.builder(
                  shrinkWrap: true,
                  itemCount: ganadas.length,
                  itemBuilder: (context, i) {
                    final l = ganadas[i];
                    final en = v.contains(l.code);
                    return ListTile(
                      key: ValueKey('elegir_${l.code}'),
                      minTileHeight: Tokens.objetivoTactil + 8,
                      leading: MedallaLogro(code: l.code, ganada: true, tamano: 44),
                      title: Text(l.name),
                      subtitle: Text(
                        [
                          if (l.tieneNiveles) 'Nivel ${l.nivel} de ${l.maxLevel}',
                          if (en) 'Ya está en tu vitrina',
                        ].join(' · '),
                      ),
                      trailing: en
                          ? Icon(Icons.check_circle, color: p.primario)
                          : null,
                      onTap: () => Navigator.pop(context, l),
                    );
                  },
                ),
              ),
            ),
          const SizedBox(height: Tokens.espM),
        ],
      ),
    );
  }
}

/// Insignias que faltan: icono atenuado con candado y cómo se ganan.
class _PorConseguirScreen extends StatelessWidget {
  const _PorConseguirScreen({required this.logros, required this.alTocar});
  final List<Logro> logros;
  final void Function(Logro) alTocar;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Por conseguir')),
      body: logros.isEmpty
          ? const Center(
              child: Padding(
                padding: EdgeInsets.all(Tokens.espXl),
                child: Text(
                  '¡Las tienes todas! No te falta ninguna insignia.',
                  key: ValueKey('sin_pendientes'),
                  textAlign: TextAlign.center,
                ),
              ),
            )
          : ListView.builder(
              padding: const EdgeInsets.only(bottom: Tokens.espXxl),
              itemCount: logros.length,
              itemBuilder: (context, i) {
                final l = logros[i];
                return Semantics(
                  button: true,
                  label: '${l.name}, por conseguir. Así se gana: ${l.howTo}',
                  child: ExcludeSemantics(
                    child: ListTile(
                      key: ValueKey('pendiente_${l.code}'),
                      minTileHeight: Tokens.objetivoTactil + 16,
                      leading: Opacity(
                        opacity: 0.6,
                        child: MedallaLogro(code: l.code, ganada: false, tamano: 48),
                      ),
                      title: Text(l.name),
                      subtitle: Text('Así se gana: ${l.howTo}'),
                      trailing: Icon(Icons.lock_outline, color: p.textoSuave),
                      onTap: () => alTocar(l),
                    ),
                  ),
                );
              },
            ),
    );
  }
}
