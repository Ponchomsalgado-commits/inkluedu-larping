import 'package:flutter/widgets.dart';
import 'package:hive_ce/hive.dart';

/// Ajustes de accesibilidad del alumno (5.9), guardados en Hive.
class AjustesController extends ChangeNotifier {
  AjustesController([this._caja]) {
    final c = _caja;
    if (c != null) {
      escalaTexto = (c.get('escalaTexto', defaultValue: 1.0) as num).toDouble();
      altoContraste = c.get('altoContraste', defaultValue: false) as bool;
      movimientoReducido = c.get('movimientoReducido', defaultValue: false) as bool;
      velocidadVoz = (c.get('velocidadVoz', defaultValue: 0.45) as num).toDouble();
    }
  }

  final Box? _caja;

  /// 1.0 / 1.15 / 1.3 (igual que la web).
  double escalaTexto = 1.0;
  bool altoContraste = false;
  bool movimientoReducido = false;
  double velocidadVoz = 0.45;

  Future<void> _guardar(String k, Object v) async {
    await _caja?.put(k, v);
    notifyListeners();
  }

  Future<void> ponerEscala(double v) {
    escalaTexto = v;
    return _guardar('escalaTexto', v);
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
}

class AjustesScope extends InheritedNotifier<AjustesController> {
  const AjustesScope({super.key, required AjustesController ajustes, required super.child})
      : super(notifier: ajustes);

  static AjustesController? maybeOf(BuildContext c) =>
      c.dependOnInheritedWidgetOfExactType<AjustesScope>()?.notifier;
}

/// Movimiento reducido: ajuste del sistema O interruptor propio.
bool movimientoReducido(BuildContext c) =>
    MediaQuery.maybeOf(c)?.disableAnimations == true ||
    (AjustesScope.maybeOf(c)?.movimientoReducido ?? false);
