import 'package:flutter/material.dart';

import '../minijuego/estilo_lectura.dart';
import '../minijuego/minijuego_factory.dart';
import '../minijuego/resultado_envio_view.dart';
import '../models/asignacion.dart';
import '../services/cola_envios.dart';
import '../services/voz.dart';
import '../theme/app_theme.dart';

/// Minijuego sobre el snapshot real. Guarda cada respuesta localmente (se retoma
/// tras una interrupción), mide response_ms por pregunta y nunca castiga.
class MinijuegoScreen extends StatefulWidget {
  const MinijuegoScreen({
    super.key,
    required this.play,
    required this.studentId,
    required this.cola,
    required this.voz,
    this.velocidadVoz = 0.45,
  });

  final AsignacionPlay play;
  final String studentId;
  final ColaEnvios cola;
  final Voz voz;
  final double velocidadVoz;

  @override
  State<MinijuegoScreen> createState() => _MinijuegoScreenState();
}

class _MinijuegoScreenState extends State<MinijuegoScreen> {
  late EnvioPendiente _envio;
  int _i = 0;
  final Stopwatch _reloj = Stopwatch();
  bool _retomado = false;
  bool _leyendo = false;
  bool _terminado = false;
  EstadoEnvio _estado = EstadoEnvio.enviando;
  ResultadoIntento? _resultado;
  String? _motivo;

  List<Pregunta> get _preguntas => widget.play.preguntas;

  @override
  void initState() {
    super.initState();
    _envio = widget.cola.iniciarOReanudar(widget.studentId, widget.play.id);
    // Reanudar: primera pregunta sin responder (o la última si ya están todas).
    final primera = _preguntas.indexWhere((p) => !_envio.respuestas.containsKey(p.id));
    _i = primera == -1 ? (_preguntas.isEmpty ? 0 : _preguntas.length - 1) : primera;
    _retomado = _envio.respuestas.isNotEmpty;
    _reloj.start();
    widget.voz.ponerVelocidad(widget.velocidadVoz);
  }

  @override
  void dispose() {
    widget.voz.detener();
    super.dispose();
  }

  Pregunta get _actual => _preguntas[_i];

  Future<void> _elegir(int opcionId) async {
    final ms = _reloj.elapsedMilliseconds; // desde que se muestra hasta que se elige
    setState(() => _envio.respuestas[_actual.id] = opcionId);
    await widget.cola.registrarRespuesta(_envio, _actual.id, opcionId, ms);
  }

  void _ir(int delta) {
    widget.voz.detener();
    setState(() {
      _i += delta;
      _leyendo = false;
      _retomado = false;
      _reloj
        ..reset()
        ..start();
    });
  }

  Future<void> _leer() async {
    if (_leyendo) {
      await widget.voz.detener();
      if (mounted) setState(() => _leyendo = false);
      return;
    }
    final p = _actual;
    final ops = p.opciones.map((o) => o.texto).join('. ');
    setState(() => _leyendo = true);
    await widget.voz.hablar('${p.pregunta}. Opciones: $ops');
    if (mounted) setState(() => _leyendo = false);
  }

  Future<void> _finalizar() async {
    await widget.voz.detener();
    setState(() {
      _terminado = true;
      _estado = EstadoEnvio.enviando;
    });
    final r = await widget.cola.finalizarYEnviar(_envio);
    if (!mounted) return;
    setState(() {
      _estado = r.estado;
      _resultado = r.resultado;
      _motivo = r.motivo;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_preguntas.isEmpty || !tipoSoportado(widget.play.templateType)) {
      return Scaffold(
        appBar: AppBar(title: Text(widget.play.title)),
        body: const Center(child: SingleChildScrollView(child: TipoDesconocidoWidget())),
      );
    }
    if (_terminado) {
      return PopScope(
        canPop: _estado != EstadoEnvio.enviando,
        child: Scaffold(
          appBar: AppBar(title: Text(widget.play.title), automaticallyImplyLeading: false),
          body: ResultadoEnvioView(
            estado: _estado,
            resultado: _resultado,
            motivo: _motivo,
            onVolver: () => Navigator.of(context).pop(true),
          ),
        ),
      );
    }

    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final reducido = MediaQuery.of(context).disableAnimations;
    final total = _preguntas.length;
    final respondida = _envio.respuestas.containsKey(_actual.id);
    final esUltima = _i == total - 1;
    final lectura = widget.play.settings;

    return Scaffold(
      appBar: AppBar(title: Text(widget.play.title, maxLines: 1, overflow: TextOverflow.ellipsis)),
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(Tokens.espL, Tokens.espS, Tokens.espL, Tokens.espS),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Pregunta ${_i + 1} de $total',
                    key: const ValueKey('progreso_texto'), style: t.textTheme.titleMedium),
                const SizedBox(height: Tokens.espS),
                Semantics(
                  label: 'Progreso: pregunta ${_i + 1} de $total',
                  excludeSemantics: true,
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(Tokens.radioPill),
                    child: TweenAnimationBuilder<double>(
                      tween: Tween(end: (_i + 1) / total),
                      duration: reducido ? Duration.zero : Tokens.movNormal,
                      curve: Tokens.curva,
                      builder: (context, v, _) => LinearProgressIndicator(
                        value: v,
                        minHeight: 12,
                        backgroundColor: p.primarioSuave,
                        color: p.primario,
                      ),
                    ),
                  ),
                ),
                if (_retomado)
                  Padding(
                    padding: const EdgeInsets.only(top: Tokens.espS),
                    child: Text('Retomamos donde te quedaste.',
                        style: TextStyle(color: p.primario, fontWeight: FontWeight.w700)),
                  ),
              ]),
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(Tokens.espL),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Semantics(
                            header: true,
                            child: Text(_actual.pregunta,
                                key: const ValueKey('texto_pregunta'),
                                style: estiloLectura(context, lectura, peso: FontWeight.w700)),
                          ),
                        ),
                        IconButton(
                          key: const ValueKey('leer_pregunta'),
                          tooltip: _leyendo ? 'Detener lectura' : 'Leer la pregunta en voz alta',
                          iconSize: 30,
                          icon: Icon(_leyendo ? Icons.stop_circle : Icons.volume_up),
                          onPressed: _leer,
                        ),
                      ],
                    ),
                    const SizedBox(height: Tokens.espXl),
                    construirMinijuego(
                      type: widget.play.templateType,
                      skin: widget.play.templateSkin,
                      pregunta: _actual,
                      seleccion: _envio.respuestas[_actual.id],
                      onElegir: _elegir,
                      lectura: lectura,
                    ),
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(Tokens.espL),
              child: Row(children: [
                Expanded(
                  child: OutlinedButton(
                    key: const ValueKey('anterior'),
                    onPressed: _i == 0 ? null : () => _ir(-1),
                    child: const Text('Anterior'),
                  ),
                ),
                const SizedBox(width: Tokens.espM),
                Expanded(
                  flex: 2,
                  child: FilledButton(
                    key: const ValueKey('siguiente'),
                    onPressed: !respondida ? null : (esUltima ? _finalizar : () => _ir(1)),
                    child: Text(esUltima ? 'Finalizar' : 'Siguiente'),
                  ),
                ),
              ]),
            ),
          ],
        ),
      ),
    );
  }
}
