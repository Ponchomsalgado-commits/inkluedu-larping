import 'package:flutter_tts/flutter_tts.dart';

/// Lectura en voz alta (es-MX). Interfaz propia para poder sustituirla en pruebas.
abstract class Voz {
  Future<void> hablar(String texto);
  Future<void> detener();
  Future<void> ponerVelocidad(double v);
}

class VozTts implements Voz {
  VozTts._();
  static final VozTts instancia = VozTts._();

  final FlutterTts _tts = FlutterTts();
  bool _listo = false;

  Future<void> _init() async {
    if (_listo) return;
    try {
      await _tts.setLanguage('es-MX');
    } catch (_) {}
    _listo = true;
  }

  @override
  Future<void> hablar(String texto) async {
    try {
      await _init();
      await _tts.stop();
      await _tts.speak(texto);
    } catch (_) {}
  }

  @override
  Future<void> detener() async {
    try {
      await _tts.stop();
    } catch (_) {}
  }

  @override
  Future<void> ponerVelocidad(double v) async {
    try {
      await _tts.setSpeechRate(v);
    } catch (_) {}
  }
}
