import 'dart:async';

import 'package:flutter/material.dart';

import '../minijuego/estilo_lectura.dart';
import '../minijuego/minijuego_factory.dart';
import '../minijuego/resultado_envio_view.dart';
import '../models/asignacion.dart';
import '../services/cola_envios.dart';
import '../services/voz.dart';
import '../theme/app_theme.dart';
import '../widgets/estados.dart';
import '../widgets/juego/camino_aventura.dart';
import '../widgets/juego/celebracion_final.dart';
import '../widgets/juego/tema_juego.dart';
import 'minijuego/mecanicas.dart';
import '../services/avisos/controlador_avisos.dart';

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
    this.practica = false,
  });

  final AsignacionPlay play;
  final String studentId;
  final ColaEnvios cola;
  final Voz voz;
  final double velocidadVoz;

  /// Modo práctica: no escribe en la cola ni guarda progreso y no cambia la calificación.
  /// Al terminar manda sus respuestas al servidor en modo «mejor esfuerzo» (solo se guarda el mejor
  /// resultado, para las insignias).
  final bool practica;

  @override
  State<MinijuegoScreen> createState() => _MinijuegoScreenState();
}

class _MinijuegoScreenState extends State<MinijuegoScreen> with SinAvisos<MinijuegoScreen> {
  late EnvioPendiente _envio;
  bool _yaCalificada =
      false; // ya hay entrega para nota: no se puede jugar de nuevo
  int _i = 0;
  final Stopwatch _reloj = Stopwatch();
  bool _retomado = false;
  bool _leyendo = false;
  bool _terminado = false;
  EstadoEnvio _estado = EstadoEnvio.enviando;
  ResultadoIntento? _resultado;
  String? _motivo;
  int _pulso = 0; // dispara el rebote de la mascota en cada respuesta
  late final TemaJuego _tema = temaPara(widget.play.id);

  List<Pregunta> get _preguntas => widget.play.preguntas;

  @override
  void initState() {
    super.initState();
    _iniciarIntento();
    widget.voz.ponerVelocidad(widget.velocidadVoz);
  }

  void _iniciarIntento() {
    if (widget.practica) {
      // Solo en memoria: la práctica nunca toca la cola ni el disco.
      _envio = EnvioPendiente(
        attemptId: 'practica',
        assignmentId: widget.play.id,
        studentId: widget.studentId,
      );
      _i = 0;
      _retomado = false;
      _reloj
        ..reset()
        ..start();
      return;
    }
    final previo = widget.cola.envioTerminado(widget.studentId, widget.play.id);
    _yaCalificada =
        widget.play.attempt != null || (previo != null && !previo.rechazado);
    _envio = widget.cola.iniciarOReanudar(widget.studentId, widget.play.id);
    // Reanudar: primera pregunta sin responder (o la última si ya están todas).
    final primera = _preguntas.indexWhere(
      (p) => !_envio.respuestas.containsKey(p.id),
    );
    _i = primera == -1
        ? (_preguntas.isEmpty ? 0 : _preguntas.length - 1)
        : primera;
    _retomado = _envio.respuestas.isNotEmpty;
    _reloj.start();
  }

  @override
  void dispose() {
    widget.voz.detener();
    super.dispose();
  }

  Pregunta get _actual => _preguntas[_i];

  Future<void> _elegir(int opcionId) async {
    final ms =
        _reloj.elapsedMilliseconds; // desde que se muestra hasta que se elige
    setState(() {
      _envio.respuestas[_actual.id] = opcionId;
      _pulso++;
    });
    if (widget.practica) {
      _envio.tiempos[_actual.id] = ms;
      return;
    }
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

  void _practicarOtraVez() {
    setState(() {
      _terminado = false;
      _leyendo = false;
      _iniciarIntento();
    });
  }

  Future<void> _finalizar() async {
    if (_terminado) return; // doble toque
    await widget.voz.detener();
    if (widget.practica) {
      // Mejor esfuerzo: sin esperar y sin errores visibles (solo cuenta si ya entregaste la actividad).
      if (_envio.respuestas.length == _preguntas.length) {
        unawaited(
          widget.cola.enviarPractica(
            widget.play.id,
            Map<String, int>.from(_envio.respuestas),
          ),
        );
      }
      if (mounted) setState(() => _terminado = true);
      return;
    }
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

  /// Estrellas del resumen: siempre al menos 1 (tono positivo). Sin nota aún
  /// (guardado sin conexión) se celebra haber terminado con 3.
  int _estrellasFinales() {
    final r = _resultado;
    if (r == null || r.total <= 0) return 3;
    final f = r.score / r.total;
    return f >= 0.7 ? 3 : (f >= 0.4 ? 2 : 1);
  }

  @override
  Widget build(BuildContext context) {
    if (_preguntas.isEmpty || !tipoSoportado(widget.play.templateType)) {
      return Scaffold(
        appBar: AppBar(title: Text(widget.play.title)),
        body: const Center(
          child: SingleChildScrollView(child: TipoDesconocidoWidget()),
        ),
      );
    }
    if (_yaCalificada && !widget.practica) {
      return Scaffold(
        appBar: AppBar(title: Text(widget.play.title)),
        body: MensajeVista(
          icono: Icons.emoji_events,
          titulo: 'Esta actividad ya está completa',
          mensaje: 'Solo cuenta la primera vez. Si quieres, puedes practicar sin que cambie tu calificación.',
          accion: 'Volver',
          alAccion: () => Navigator.of(context).pop(true),
        ),
      );
    }
    if (_terminado && widget.practica) {
      return Scaffold(
        appBar: AppBar(
          title: Text(widget.play.title),
          automaticallyImplyLeading: false,
        ),
        body: Stack(
          children: [
            Column(
              children: [
                const _AvisoPractica(),
                CelebracionFinal(tema: _tema, estrellas: 3),
                Expanded(
                  child: MensajeVista(
                    icono: Icons.fitness_center,
                    titulo: '¡Buen trabajo practicando!',
                    mensaje: 'Tu profe no la ve. Solo se guarda tu mejor resultado para tus insignias.',
                    accion: 'Practicar otra vez',
                    alAccion: _practicarOtraVez,
                  ),
                ),
                SafeArea(
                  top: false,
                  child: Padding(
                    padding: const EdgeInsets.all(Tokens.espL),
                    child: SizedBox(
                      width: double.infinity,
                      child: OutlinedButton(
                        key: const ValueKey('volver_practica'),
                        onPressed: () => Navigator.of(context).pop(false),
                        child: const Text('Volver'),
                      ),
                    ),
                  ),
                ),
              ],
            ),
            Positioned.fill(child: ConfetiTema(tema: _tema)),
          ],
        ),
      );
    }
    if (_terminado) {
      return PopScope(
        canPop: _estado != EstadoEnvio.enviando,
        child: Scaffold(
          appBar: AppBar(
            title: Text(widget.play.title),
            automaticallyImplyLeading: false,
          ),
          body:
              _estado == EstadoEnvio.enviando ||
                  _estado == EstadoEnvio.rechazado
              ? ResultadoEnvioView(
                  estado: _estado,
                  resultado: _resultado,
                  motivo: _motivo,
                  onVolver: () => Navigator.of(context).pop(true),
                )
              : Stack(
                  children: [
                    Column(
                      children: [
                        CelebracionFinal(
                          tema: _tema,
                          estrellas: _estrellasFinales(),
                        ),
                        Expanded(
                          child: SingleChildScrollView(
                            child: ResultadoEnvioView(
                              estado: _estado,
                              resultado: _resultado,
                              motivo: _motivo,
                              onVolver: () => Navigator.of(context).pop(true),
                            ),
                          ),
                        ),
                      ],
                    ),
                    Positioned.fill(child: ConfetiTema(tema: _tema)),
                  ],
                ),
        ),
      );
    }

    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final total = _preguntas.length;
    final respondida = _envio.respuestas.containsKey(_actual.id);
    final hechas = _preguntas
        .where((q) => _envio.respuestas.containsKey(q.id))
        .length;
    final esUltima = _i == total - 1;
    final lectura = widget.play.settings;

    return Scaffold(
      appBar: AppBar(
        title: Text(
          widget.play.title,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
      ),
      body: FondoTema(
        tema: _tema,
        child: SafeArea(
          child: Column(
            children: [
              if (widget.practica) const _AvisoPractica(),
              Padding(
                padding: const EdgeInsets.fromLTRB(
                  Tokens.espL,
                  Tokens.espS,
                  Tokens.espL,
                  Tokens.espS,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Pregunta ${_i + 1} de $total',
                      key: const ValueKey('progreso_texto'),
                      style: t.textTheme.titleMedium,
                    ),
                    const SizedBox(height: Tokens.espS),
                    CaminoAventura(tema: _tema, hechas: hechas, total: total),
                    if (_retomado)
                      Padding(
                        padding: const EdgeInsets.only(top: Tokens.espS),
                        child: Text(
                          'Retomamos donde te quedaste.',
                          style: TextStyle(
                            color: p.primario,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                  ],
                ),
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
                              child: Text(
                                _actual.pregunta,
                                key: const ValueKey('texto_pregunta'),
                                style: estiloLectura(
                                  context,
                                  lectura,
                                  peso: FontWeight.w700,
                                ),
                              ),
                            ),
                          ),
                          IconButton(
                            key: const ValueKey('leer_pregunta'),
                            tooltip: _leyendo
                                ? 'Detener lectura'
                                : 'Leer la pregunta en voz alta',
                            iconSize: 30,
                            icon: Icon(
                              _leyendo ? Icons.stop_circle : Icons.volume_up,
                            ),
                            onPressed: _leer,
                          ),
                        ],
                      ),
                      const SizedBox(height: Tokens.espXl),
                      if (widget.play.templateType == 'opcion_multiple') ...[
                        MecanicaPregunta(
                          key: ValueKey('mec_${_actual.id}'),
                          mecanica: mecanicaPara(widget.play.id, _i),
                          tema: _tema,
                          pregunta: _actual,
                          seleccion: _envio.respuestas[_actual.id],
                          onElegir: _elegir,
                          lectura: lectura,
                        ),
                        const SizedBox(height: Tokens.espXl),
                        ReaccionMascota(
                          tema: _tema,
                          respondida: respondida,
                          pulso: _pulso,
                        ),
                      ] else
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
                child: Row(
                  children: [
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
                        onPressed: !respondida
                            ? null
                            : (esUltima ? _finalizar : () => _ir(1)),
                        child: Text(esUltima ? 'Finalizar' : 'Siguiente'),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Aviso discreto, siempre visible en el modo práctica.
class _AvisoPractica extends StatelessWidget {
  const _AvisoPractica();

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    return Semantics(
      container: true,
      liveRegion: true,
      child: Container(
        key: const ValueKey('aviso_practica'),
        width: double.infinity,
        color: p.primarioSuave,
        padding: const EdgeInsets.symmetric(
          horizontal: Tokens.espL,
          vertical: Tokens.espS,
        ),
        child: Row(
          children: [
            Icon(Icons.fitness_center, size: 18, color: p.primario),
            const SizedBox(width: Tokens.espS),
            Expanded(
              child: Text(
                'Modo práctica · no cambia tu calificación',
                style: TextStyle(color: p.texto, fontWeight: FontWeight.w600),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
