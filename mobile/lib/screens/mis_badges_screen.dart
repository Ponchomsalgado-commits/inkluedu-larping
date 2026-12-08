import 'package:flutter/material.dart';

import '../core/api_error.dart';
import '../core/formato.dart';
import '../services/ajustes_controller.dart';
import '../services/logros_service.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import '../widgets/estados.dart';
import '../widgets/logros/compartir_logro.dart';
import '../widgets/logros/hoja_logro.dart';
import '../widgets/logros/medalla_logro.dart';
import '../widgets/presionable.dart';

/// Logros: todas las insignias (ganadas y por ganar), tu vitrina y cómo presumirlas.
/// Tono positivo: sin rankings ni comparaciones.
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

  @override
  void initState() {
    super.initState();
    Servicios.I.auth.usuario.addListener(_sincronizar);
  }

  @override
  void dispose() {
    Servicios.I.auth.usuario.removeListener(_sincronizar);
    _vitrina.dispose();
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

  /// Añade o quita de la vitrina (máx. 3). Devuelve el aviso para el alumno.
  Future<String> _alternar(Logro l) async {
    final antes = List<String>.of(_vitrina.value);
    final quitar = antes.contains(l.code);
    if (!quitar && antes.length >= LogrosService.maxVitrina) {
      return 'Tu vitrina está llena (3 de 3). Quita una para añadir esta.';
    }
    final despues = quitar
        ? (List.of(antes)..remove(l.code))
        : [...antes, l.code];
    _vitrina.value = despues;
    try {
      final confirmada = await _servicio.guardarVitrina(despues);
      _vitrina.value = confirmada;
      await _fijarUsuario(confirmada);
      return quitar
          ? 'Quitada de tu vitrina.'
          : 'Listo, tu profe y tus compañeros la verán en tu vitrina.';
    } catch (e) {
      _vitrina.value = antes;
      return ApiError.esSinRed(e)
          ? 'No pudimos guardar tu vitrina porque no hay conexión. Inténtalo de nuevo.'
          : 'No pudimos guardar tu vitrina. Inténtalo de nuevo.';
    }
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
      builder: (_) => HojaLogro(
        logro: l,
        alumno: u?.nombreCompleto ?? '',
        paletaTarjeta: Paleta.claro.conAcento(acento.claro),
        vitrina: _vitrina,
        alternarVitrina: _alternar,
        compartir: widget.compartir ?? compartirImagenSistema,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final lista = CargaVista<List<Logro>>(
      cargar: _servicio.todas,
      estaVacio: (l) => l.isEmpty,
      iconoVacio: Icons.emoji_events_outlined,
      vacioTitulo: 'Tus logros llegarán pronto',
      vacioMensaje: 'Completa actividades y aquí verás tus insignias.',
      builder: (context, logros, recargar) => RefreshIndicator(
        onRefresh: recargar,
        child: _Contenido(
          logros: logros,
          vitrina: _vitrina,
          alTocar: (l) => _abrir(context, l),
        ),
      ),
    );
    if (!widget.embebida) {
      return Scaffold(
        appBar: AppBar(title: const Text('Logros')),
        body: lista,
      );
    }
    return Column(
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(
              Tokens.espL,
              Tokens.espL,
              Tokens.espL,
              Tokens.espS,
            ),
            child: Semantics(
              header: true,
              child: Text(
                'Logros',
                style: Theme.of(context).textTheme.headlineLarge,
              ),
            ),
          ),
        ),
        Expanded(child: lista),
      ],
    );
  }
}

class _Contenido extends StatelessWidget {
  const _Contenido({
    required this.logros,
    required this.vitrina,
    required this.alTocar,
  });
  final List<Logro> logros;
  final ValueNotifier<List<String>> vitrina;
  final void Function(Logro) alTocar;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final ganadas = logros.where((l) => l.earned).length;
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
              _Progreso(ganadas: ganadas, total: logros.length),
              const SizedBox(height: Tokens.espXl),
              ValueListenableBuilder<List<String>>(
                valueListenable: vitrina,
                builder: (context, v, _) =>
                    _Vitrina(logros: logros, codigos: v, alTocar: alTocar),
              ),
              const SizedBox(height: Tokens.espXl),
              Semantics(
                header: true,
                child: Text(
                  'Todas las insignias',
                  style: t.textTheme.titleLarge,
                ),
              ),
              const SizedBox(height: Tokens.espM),
            ],
          ),
        ),
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(
            Tokens.espL,
            0,
            Tokens.espL,
            Tokens.espXxl,
          ),
          sliver: SliverGrid.builder(
            gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(
              maxCrossAxisExtent: 220,
              mainAxisSpacing: Tokens.espM,
              crossAxisSpacing: Tokens.espM,
              mainAxisExtent: 226 * escala,
            ),
            itemCount: logros.length,
            itemBuilder: (context, i) => _TarjetaInsignia(
              logro: logros[i],
              alTocar: () => alTocar(logros[i]),
            ),
          ),
        ),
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

/// «Mi vitrina»: las (hasta 3) insignias que el alumno presume ante su profe y compañeros.
class _Vitrina extends StatelessWidget {
  const _Vitrina({
    required this.logros,
    required this.codigos,
    required this.alTocar,
  });
  final List<Logro> logros;
  final List<String> codigos;
  final void Function(Logro) alTocar;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final elegidas = [
      for (final c in codigos)
        for (final l in logros)
          if (l.code == c) l,
    ];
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
            padding: const EdgeInsets.all(Tokens.espL),
            child: Column(
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (var i = 0; i < LogrosService.maxVitrina; i++)
                      Expanded(
                        child: i < elegidas.length
                            ? _CasillaVitrina(
                                logro: elegidas[i],
                                alTocar: () => alTocar(elegidas[i]),
                              )
                            : const _CasillaLibre(),
                      ),
                  ],
                ),
                const SizedBox(height: Tokens.espM),
                Text(
                  elegidas.isEmpty
                      ? 'Elige hasta 3 para que tu profe y tus compañeros las vean. Toca una insignia ganada y pulsa «Presumir».'
                      : 'Tu profe y tus compañeros del salón ven estas insignias.',
                  textAlign: TextAlign.center,
                  style: t.textTheme.bodyMedium?.copyWith(color: p.textoSuave),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _CasillaVitrina extends StatelessWidget {
  const _CasillaVitrina({required this.logro, required this.alTocar});
  final Logro logro;
  final VoidCallback alTocar;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: 'En tu vitrina: ${logro.name}',
    child: ExcludeSemantics(
      child: InkWell(
        key: ValueKey('vitrina_${logro.code}'),
        onTap: alTocar,
        borderRadius: BorderRadius.circular(Tokens.radioMd),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: Tokens.objetivoTactil),
          child: Padding(
            padding: const EdgeInsets.all(Tokens.espXs),
            child: Column(
              children: [
                MedallaLogro(code: logro.code, ganada: true, tamano: 64),
                const SizedBox(height: Tokens.espS),
                Text(
                  logro.name,
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: AppTheme.paleta(context).texto,
                    fontWeight: FontWeight.w700,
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

class _CasillaLibre extends StatelessWidget {
  const _CasillaLibre();

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    return Semantics(
      label: 'Espacio libre en tu vitrina',
      child: ExcludeSemantics(
        child: Padding(
          padding: const EdgeInsets.all(Tokens.espXs),
          child: Column(
            children: [
              Container(
                width: 64,
                height: 64,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(color: p.borde, width: 2),
                ),
                child: Icon(Icons.add, color: p.textoSuave),
              ),
              const SizedBox(height: Tokens.espS),
              Text(
                'Libre',
                style: Theme.of(context).textTheme.bodySmall
                    ?.copyWith(color: p.textoSuave),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _TarjetaInsignia extends StatelessWidget {
  const _TarjetaInsignia({required this.logro, required this.alTocar});
  final Logro logro;
  final VoidCallback alTocar;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final l = logro;
    final estado = l.earned
        ? 'Ganada${l.awardedAt != null ? ' el ${fechaLarga(l.awardedAt)}' : ''}'
        : 'Así se gana: ${l.howTo}';
    return Semantics(
      button: true,
      label: '${l.name}, ${l.earned ? 'ganada' : 'por ganar'}. $estado',
      child: ExcludeSemantics(
        child: Presionable(
          child: Card(
            color: l.earned ? p.superficie : p.superficieSuave,
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              key: ValueKey('logro_${l.code}'),
              onTap: alTocar,
              child: Padding(
                padding: const EdgeInsets.all(Tokens.espM),
                child: Column(
                  children: [
                    MedallaLogro(code: l.code, ganada: l.earned, tamano: 72),
                    const SizedBox(height: Tokens.espM),
                    Text(
                      l.name,
                      textAlign: TextAlign.center,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: t.textTheme.titleMedium?.copyWith(
                        color: l.earned ? p.texto : p.textoSuave,
                      ),
                    ),
                    const SizedBox(height: Tokens.espXs),
                    Expanded(
                      child: Text(
                        estado,
                        textAlign: TextAlign.center,
                        maxLines: 4,
                        overflow: TextOverflow.ellipsis,
                        style: t.textTheme.bodySmall?.copyWith(
                          color: l.earned ? p.ok : p.textoSuave,
                          fontWeight: l.earned ? FontWeight.w700 : null,
                        ),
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
  }
}
