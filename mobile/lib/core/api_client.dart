import 'dart:async';

import 'package:dio/dio.dart';

import 'env.dart';
import 'token_storage.dart';

/// Cliente HTTP único (singleton).
///
/// - `dio` lleva el interceptor (Authorization + refresh ante 401).
/// - `_refreshDio` NO tiene interceptor, para no entrar en bucle.
/// - Un solo refresh simultáneo: las peticiones concurrentes comparten la misma promesa.
/// - Cada petición se reintenta una sola vez tras renovar.
/// - Un error de red durante el refresh NO cierra la sesión.
class ApiClient {
  ApiClient({TokenStorage? tokens, Dio? dio, Dio? refreshDio, String? baseUrl})
    : tokens = tokens ?? TokenStorage(),
      dio = dio ?? Dio(),
      _refreshDio = refreshDio ?? Dio() {
    final base = baseUrl ?? apiUrl;
    this.dio.options
      ..baseUrl = base
      ..connectTimeout = const Duration(seconds: 15)
      ..receiveTimeout = const Duration(seconds: 30)
      ..headers['Accept'] = 'application/json, application/problem+json';
    _refreshDio.options
      ..baseUrl = base
      ..connectTimeout = const Duration(seconds: 15)
      ..receiveTimeout = const Duration(seconds: 30);
    this.dio.interceptors.add(
      InterceptorsWrapper(onRequest: _alPedir, onError: _alFallar),
    );
  }

  static ApiClient? _instance;
  static ApiClient get instance => _instance ??= ApiClient();

  /// Para pruebas.
  static void reemplazarInstancia(ApiClient? c) => _instance = c;

  final TokenStorage tokens;
  final Dio dio;
  final Dio _refreshDio;

  Future<bool>? _refrescando;
  final _sesionExpirada = StreamController<void>.broadcast();

  /// Emite cuando el servidor rechazó el refresh (sesión realmente inválida).
  Stream<void> get sesionExpirada => _sesionExpirada.stream;

  static bool _esRutaAuth(String path) =>
      path.contains('/auth/login') ||
      path.contains('/auth/registro') ||
      path.contains('/auth/refrescar');

  Future<void> _alPedir(
    RequestOptions o,
    RequestInterceptorHandler handler,
  ) async {
    if (!_esRutaAuth(o.path)) {
      final t = await tokens.accessToken;
      if (t != null) o.headers['Authorization'] = 'Bearer $t';
    }
    handler.next(o);
  }

  Future<void> _alFallar(
    DioException e,
    ErrorInterceptorHandler handler,
  ) async {
    final o = e.requestOptions;
    final es401 = e.response?.statusCode == 401;
    if (!es401 || _esRutaAuth(o.path) || o.extra['reintentado'] == true) {
      return handler.next(e);
    }
    final ok = await _refrescarUnaVez();
    if (!ok) return handler.next(e);
    try {
      o.extra['reintentado'] = true;
      final t = await tokens.accessToken;
      if (t != null) o.headers['Authorization'] = 'Bearer $t';
      final res = await dio.fetch(o);
      handler.resolve(res);
    } on DioException catch (e2) {
      handler.next(e2);
    }
  }

  Future<bool> _refrescarUnaVez() {
    return _refrescando ??= _hacerRefresh().whenComplete(() {
      _refrescando = null;
    });
  }

  Future<bool> _hacerRefresh() async {
    final refresh = await tokens.refreshToken;
    if (refresh == null) {
      _sesionExpirada.add(null);
      return false;
    }
    try {
      final res = await _refreshDio.post(
        '$apiPrefix/auth/refrescar',
        data: {'refreshToken': refresh},
      );
      final d = res.data as Map<String, dynamic>;
      await tokens.guardarTokens(
        d['accessToken'] as String,
        d['refreshToken'] as String,
      );
      return true;
    } on DioException catch (e) {
      final s = e.response?.statusCode;
      // Solo un rechazo explícito del servidor invalida la sesión.
      if (s != null && s >= 400 && s < 500 && s != 408 && s != 429) {
        await tokens.limpiar();
        _sesionExpirada.add(null);
      }
      return false; // red caída o 5xx: se conserva la sesión
    } catch (_) {
      return false;
    }
  }

  /// Cliente sin interceptor ni credenciales (URLs firmadas de almacenamiento).
  Dio crearDioPlano() => Dio(
    BaseOptions(
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(minutes: 5),
    ),
  );
}
