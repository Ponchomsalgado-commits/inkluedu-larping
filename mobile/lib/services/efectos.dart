import 'package:just_audio/just_audio.dart';

/// Efectos de sonido cortos y suaves (pensados para TDAH: nada brusco ni repetitivo).
/// - Volumen bajo y sonidos de <100 ms.
/// - Un solo reproductor precargado: sin retraso y sin acumular sonidos.
/// - Antirrebote: si se toca muy rápido no se encadenan ni se amontonan.
/// - Se apaga desde Accesibilidad > Sonidos.
class Efectos {
  Efectos._();

  /// Lo actualiza `AjustesController` (ajuste «Sonidos»).
  static bool activos = true;

  static const _click = 'assets/sounds/sonido_click.wav';
  static const _acierto = 'assets/sounds/sonido_acierto.wav';
  static const _pausaMin = Duration(milliseconds: 150);

  static final AudioPlayer _p = AudioPlayer();
  static String? _cargado;
  static DateTime _ultimo = DateTime.fromMillisecondsSinceEpoch(0);

  static Future<void> click() => _tocar(_click, 0.5);
  static Future<void> acierto() => _tocar(_acierto, 0.7);

  static Future<void> _tocar(String asset, double volumen) async {
    if (!activos) return;
    final ahora = DateTime.now();
    if (ahora.difference(_ultimo) < _pausaMin) return;
    _ultimo = ahora;
    try {
      if (_cargado != asset) {
        await _p.setAsset(asset);
        _cargado = asset;
      } else {
        await _p.seek(Duration.zero);
      }
      await _p.setVolume(volumen);
      _p.play(); // sin await: no bloquea la interfaz
    } catch (_) {}
  }
}
