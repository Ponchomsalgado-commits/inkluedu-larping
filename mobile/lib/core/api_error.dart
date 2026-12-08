import 'package:dio/dio.dart';

/// Un solo traductor de errores (RFC 9457) a mensajes en lenguaje simple.
class ApiError {
  static bool esSinRed(Object e) => e is DioException && e.response == null;

  static int? status(Object e) =>
      e is DioException ? e.response?.statusCode : null;

  /// [porStatus] permite mensajes propios de cada pantalla (401, 404, 409...).
  static String mensaje(Object e, {Map<int, String> porStatus = const {}}) {
    if (e is DioException) {
      final s = e.response?.statusCode;
      if (s == null) {
        return 'No hay conexión. Revisa tu internet e inténtalo de nuevo.';
      }
      if (porStatus.containsKey(s)) return porStatus[s]!;
      final d = e.response?.data;
      if (d is Map &&
          d['detail'] is String &&
          (d['detail'] as String).isNotEmpty &&
          s < 500) {
        return d['detail'] as String;
      }
      if (s == 400) return 'Revisa los datos e inténtalo de nuevo.';
      if (s == 401) return 'Tu sesión terminó. Entra de nuevo.';
      if (s == 403) return 'No tienes permiso para hacer esto.';
      if (s == 404) return 'No encontramos lo que buscabas.';
      if (s == 429) return 'Hiciste muchos intentos. Espera un momento.';
      if (s >= 500) return 'El servidor tuvo un problema. Inténtalo más tarde.';
    }
    return 'Algo salió mal. Inténtalo de nuevo.';
  }
}
