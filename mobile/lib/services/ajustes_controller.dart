import 'package:flutter/widgets.dart';
import 'package:hive_ce/hive.dart';

import 'efectos.dart';

/// Modo de color: automático (el del teléfono), claro u oscuro. Distinto del alto contraste.
enum ModoTema { automatico, claro, oscuro }

/// Ajustes de accesibilidad y personalización del alumno (5.9), guardados en Hive.
class AjustesController extends ChangeNotifier {
  AjustesController([this._caja]) {
    final c = _caja;
    if (c != null) {
      escalaTexto = (c.get('escalaTexto', defaultValue: 1.0) as num).toDouble();
      final z = (c.get('zoomApp', defaultValue: 1.0) as num).toDouble();
      zoomApp = zoomesApp.contains(z) ? z : 1.0;
      altoContraste = c.get('altoContraste', defaultValue: false) as bool;
      movimientoReducido =
          c.get('movimientoReducido', defaultValue: false) as bool;
      velocidadVoz = (c.get('velocidadVoz', defaultValue: 0.45) as num)
          .toDouble();
      acentoId = c.get('acento', defaultValue: 'azul') as String;
      final m = c.get('modoTema', defaultValue: 'automatico') as String;
      modoTema = ModoTema.values.firstWhere(
        (v) => v.name == m,
        orElse: () => ModoTema.automatico,
      );
      fuenteId = c.get('fuente', defaultValue: 'atkinson') as String;
      espaciadoAmplio = c.get('espaciadoAmplio', defaultValue: false) as bool;
      sonidos = c.get('sonidos', defaultValue: true) as bool;
      Efectos.activos = sonidos;
      avisoTareaCercana = c.get('avisoTareaCercana', defaultValue: true) as bool;
      recordatorio24h = c.get('recordatorio24h', defaultValue: true) as bool;
      avisoInsignia = c.get('avisoInsignia', defaultValue: true) as bool;
    }
  }

  final Box? _caja;

  /// 1.0 / 1.15 / 1.3 (igual que la web).
  double escalaTexto = 1.0;

  /// Tamaño de TODA la app (letra, iconos, botones y espacios), como el zoom del
  /// navegador. Uno de [zoomesApp]; 1.0 = 100 %.
  double zoomApp = 1.0;

  /// Zooms disponibles: 50, 67, 100, 150 y 200 %.
  static const List<double> zoomesApp = [0.5, 0.67, 1.0, 1.5, 2.0];
  bool altoContraste = false;
  bool movimientoReducido = false;
  double velocidadVoz = 0.45;

  /// Id de `Acento.todos` (azul, verde, morado, naranja).
  String acentoId = 'azul';
  ModoTema modoTema = ModoTema.automatico;

  /// 'atkinson' (por defecto), 'lexend' u 'opendyslexic'.
  String fuenteId = 'atkinson';
  bool espaciadoAmplio = false;

  /// Efectos de sonido cortos (click, acierto). Activos por defecto, a volumen bajo.
  bool sonidos = true;

  /// Avisos (ticket E), activos por defecto.
  /// Aviso suave al salir de Ajustes/Personalización si hay una actividad que vence pronto.
  bool avisoTareaCercana = true;

  /// Notificación del sistema 24 h antes de la entrega.
  bool recordatorio24h = true;

  /// Tarjeta «insignia ganada».
  bool avisoInsignia = true;

  /// Sube con cada cambio guardado (para saber si el alumno cambió algo).
  int cambios = 0;

  Future<void> _guardar(String k, Object v) async {
    // Primero se repinta y luego se guarda: en web Hive escribe en IndexedDB y
    // esperarlo retrasaba el inicio de la animación del tema.
    cambios++;
    notifyListeners();
    await _caja?.put(k, v);
  }

  Future<void> ponerEscala(double v) {
    escalaTexto = v;
    return _guardar('escalaTexto', v);
  }

  Future<void> ponerZoomApp(double v) {
    if (!zoomesApp.contains(v)) return Future.value();
    zoomApp = v;
    return _guardar('zoomApp', v);
  }

  Future<void> ponerContraste(bool v) {
    altoContraste = v;
    return _guardar('altoContraste', v);
  }

  Future<void> ponerMovimientoReducido(bool v) {
    movimientoReducido = v;
    return _guardar('movimientoReducido', v);
  }

  Future<void> ponerVelocidadVoz(double v) {
    velocidadVoz = v;
    return _guardar('velocidadVoz', v);
  }

  Future<void> ponerAcento(String id) {
    acentoId = id;
    return _guardar('acento', id);
  }

  Future<void> ponerModoTema(ModoTema m) {
    modoTema = m;
    return _guardar('modoTema', m.name);
  }

  Future<void> ponerFuente(String id) {
    fuenteId = id;
    return _guardar('fuente', id);
  }

  Future<void> ponerEspaciadoAmplio(bool v) {
    espaciadoAmplio = v;
    return _guardar('espaciadoAmplio', v);
  }

  Future<void> ponerSonidos(bool v) {
    sonidos = v;
    Efectos.activos = v;
    return _guardar('sonidos', v);
  }

  Future<void> ponerAvisoTareaCercana(bool v) {
    avisoTareaCercana = v;
    return _guardar('avisoTareaCercana', v);
  }

  Future<void> ponerRecordatorio24h(bool v) {
    recordatorio24h = v;
    return _guardar('recordatorio24h', v);
  }

  Future<void> ponerAvisoInsignia(bool v) {
    avisoInsignia = v;
    return _guardar('avisoInsignia', v);
  }
}

class AjustesScope extends InheritedNotifier<AjustesController> {
  const AjustesScope({
    super.key,
    required AjustesController ajustes,
    required super.child,
  }) : super(notifier: ajustes);

  static AjustesController? maybeOf(BuildContext c) =>
      c.dependOnInheritedWidgetOfExactType<AjustesScope>()?.notifier;
}

/// Movimiento reducido: ajuste del sistema O interruptor propio.
bool movimientoReducido(BuildContext c) =>
    MediaQuery.maybeOf(c)?.disableAnimations == true ||
    (AjustesScope.maybeOf(c)?.movimientoReducido ?? false);
