import 'dart:async';
import 'dart:collection';

import 'package:flutter/widgets.dart';

import '../servicios.dart';

/// Un aviso dentro de la app (tarjeta de insignia, banner de tarea cercana...).
/// Es código puro: no sabe dibujarse; la capa visual lo traduce.
abstract class AvisoApp {
  const AvisoApp();

  /// Identifica el «hueco» del aviso. Si ya hay uno con la misma clave esperando,
  /// se intenta [combinar] en vez de encolar otro.
  String get clave;

  /// Texto que se anuncia a lectores de pantalla y se muestra.
  String get titulo;
  String get mensaje;

  /// Une este aviso (el que espera) con uno nuevo de la misma clave.
  /// `null` = no se combinan y el nuevo se encola aparte.
  AvisoApp? combinar(AvisoApp nuevo) => null;

  /// Se llama una sola vez, cuando el aviso por fin se muestra.
  void alMostrar() {}
}

/// Decide CUÁNDO puede verse un aviso. Mantiene una pila de «zonas silenciosas»
/// (actividad, material, vista previa de la actividad): mientras haya alguna,
/// los avisos se encolan; al salir de la última se muestran uno a uno.
/// Un aviso se muestra una sola vez (no se pierde ni se repite).
class ControladorAvisos extends ChangeNotifier {
  final List<Object> _zonas = [];
  final Queue<AvisoApp> _cola = Queue();
  AvisoApp? _actual;
  bool _habilitado = true;

  /// Aviso que debe verse ahora (o null).
  AvisoApp? get actual => _actual;

  /// Cuántos avisos esperan turno (sin contar el que se ve).
  int get enEspera => _cola.length;

  bool get enZonaSilenciosa => _zonas.isNotEmpty;
  int get zonasActivas => _zonas.length;

  /// Entra a una zona silenciosa y devuelve su ficha; hay que liberarla con [salirZona].
  Object entrarZona() {
    final ficha = Object();
    _zonas.add(ficha);
    // Si había un aviso a la vista, se retira (ya se mostró: no vuelve a salir).
    if (_actual != null) _actual = null;
    _notificar();
    return ficha;
  }

  /// Libera la zona. Es idempotente: liberar dos veces no desbalancea la pila.
  void salirZona(Object ficha) {
    if (!_zonas.remove(ficha)) return;
    _avanzar();
    _notificar();
  }

  /// Encola un aviso (o lo combina con uno que ya espera de la misma clave).
  void encolar(AvisoApp aviso) {
    final lista = _cola.toList();
    final i = lista.indexWhere((a) => a.clave == aviso.clave);
    if (i >= 0) {
      final unido = lista[i].combinar(aviso);
      if (unido != null) {
        lista[i] = unido;
        _cola
          ..clear()
          ..addAll(lista);
        _avanzar();
        _notificar();
        return;
      }
    }
    _cola.add(aviso);
    _avanzar();
    _notificar();
  }

  /// El aviso a la vista terminó (pasó el tiempo o se tocó): sigue el siguiente.
  void descartar(AvisoApp aviso) {
    if (!identical(_actual, aviso)) return;
    _actual = null;
    _avanzar();
    _notificar();
  }

  /// Silencia todo (p. ej. sesión cerrada): vacía la cola y retira el aviso visible.
  void limpiar() {
    _cola.clear();
    _actual = null;
    _notificar();
  }

  /// Interruptor global (cierre de sesión, etc.). Apagado: no se muestra nada.
  set habilitado(bool v) {
    _habilitado = v;
    if (v) _avanzar();
    _notificar();
  }

  bool _liberado = false;

  /// Las zonas se abren/cierran en initState/dispose, es decir, mientras el árbol está
  /// bloqueado: avisar a la capa visual ahí mismo daría error. Se avisa al terminar.
  void _notificar() {
    scheduleMicrotask(() {
      if (!_liberado) notifyListeners();
    });
  }

  @override
  void dispose() {
    _liberado = true;
    super.dispose();
  }

  void _avanzar() {
    if (!_habilitado || _zonas.isNotEmpty || _actual != null) return;
    if (_cola.isEmpty) return;
    _actual = _cola.removeFirst();
    _actual!.alMostrar();
  }
}

/// Clave global del navegador (para abrir pantallas desde un aviso o notificación).
final GlobalKey<NavigatorState> navegadorKey = GlobalKey<NavigatorState>();

/// Marca una pantalla como «zona silenciosa»: se activa en `initState` y se libera
/// SIEMPRE en `dispose` (también si se sale con atrás, gesto o cierre de sesión).
mixin SinAvisos<T extends StatefulWidget> on State<T> {
  Object? _fichaSinAvisos;
  ControladorAvisos? _controladorSinAvisos;

  @override
  void initState() {
    super.initState();
    final ControladorAvisos c;
    try {
      c = Servicios.I.avisos;
    } on Error {
      return; // pruebas de widgets sin Servicios montado: no hay avisos que silenciar
    }
    _controladorSinAvisos = c;
    _fichaSinAvisos = c.entrarZona();
  }

  @override
  void dispose() {
    final f = _fichaSinAvisos;
    if (f != null) _controladorSinAvisos?.salirZona(f);
    _fichaSinAvisos = null;
    super.dispose();
  }
}
