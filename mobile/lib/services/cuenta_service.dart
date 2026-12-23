import 'package:dio/dio.dart';

import '../core/api_client.dart';
import '../core/env.dart';
import 'auth_service.dart';

/// La contraseña actual que escribió el alumno no es correcta (400 `WRONG_PASSWORD`).
class ContrasenaActualIncorrecta implements Exception {
  const ContrasenaActualIncorrecta();
  @override
  String toString() => 'La contraseña actual no es correcta.';
}

/// El código de 6 dígitos no es correcto, ya venció o ya se usó (400 `INVALID_CODE`).
class CodigoInvalido implements Exception {
  const CodigoInvalido();
  @override
  String toString() => 'El código no es correcto o ya venció.';
}

/// No se pudo enviar el correo ahora mismo (503 `MAIL_UNAVAILABLE`).
class CorreoNoDisponible implements Exception {
  const CorreoNoDisponible();
  @override
  String toString() => 'No pudimos enviar el correo ahora.';
}

/// El correo de recuperación no puede ser el mismo con el que entra (400 `RECOVERY_SAME_AS_LOGIN`).
class CorreoIgualAlDeAcceso implements Exception {
  const CorreoIgualAlDeAcceso();
  @override
  String toString() => 'Usa un correo distinto al de tu cuenta.';
}

/// Estado del correo de recuperación (el correo siempre llega enmascarado).
class EstadoCorreoRecuperacion {
  const EstadoCorreoRecuperacion({this.correo, this.verificado = false});
  final String? correo;
  final bool verificado;

  factory EstadoCorreoRecuperacion.fromJson(Map<String, dynamic> j) =>
      EstadoCorreoRecuperacion(
        correo: j['recoveryEmail'] as String?,
        verificado: j['recoveryEmailVerified'] == true,
      );
}

/// Operaciones de la cuenta: cambiar contraseña y correo de recuperación.
class CuentaService {
  CuentaService(this._api);
  final ApiClient _api;

  /// `POST /auth/password`. Al éxito guarda el par de tokens nuevo (el servidor revoca los anteriores).
  Future<void> cambiarPassword({
    required String actual,
    required String nueva,
  }) async {
    try {
      final res = await _api.dio.post(
        '$apiPrefix/auth/password',
        data: {'currentPassword': actual, 'newPassword': nueva},
      );
      final d = Map<String, dynamic>.from(res.data as Map);
      await _api.tokens.guardarTokens(
        d['accessToken'] as String,
        d['refreshToken'] as String,
      );
    } on DioException catch (e) {
      final d = e.response?.data;
      if (e.response?.statusCode == 400 &&
          d is Map &&
          d['code'] == 'WRONG_PASSWORD') {
        throw const ContrasenaActualIncorrecta();
      }
      rethrow;
    }
  }

  /// `PUT /auth/recovery-email`: guarda el correo y envía el código (reenvía si se repite).
  Future<EstadoCorreoRecuperacion> guardarCorreoRecuperacion(String email, String passwordActual) async {
    try {
      final res = await _api.dio.put(
        '$apiPrefix/auth/recovery-email',
        data: {'email': email.trim(), 'currentPassword': passwordActual},
      );
      return EstadoCorreoRecuperacion.fromJson(
        Map<String, dynamic>.from(res.data as Map),
      );
    } on DioException catch (e) {
      final d = e.response?.data;
      final code = d is Map ? d['code'] : null;
      if (code == 'WRONG_PASSWORD') throw const ContrasenaActualIncorrecta();
      if (code == 'RECOVERY_SAME_AS_LOGIN') throw const CorreoIgualAlDeAcceso();
      if (code == 'MAIL_UNAVAILABLE') throw const CorreoNoDisponible();
      rethrow;
    }
  }

  /// `POST /auth/recovery-email/verify`: confirma el correo con el código de 6 dígitos.
  Future<EstadoCorreoRecuperacion> verificarCorreoRecuperacion(String codigo) async {
    try {
      final res = await _api.dio.post(
        '$apiPrefix/auth/recovery-email/verify',
        data: {'code': codigo},
      );
      return EstadoCorreoRecuperacion.fromJson(
        Map<String, dynamic>.from(res.data as Map),
      );
    } on DioException catch (e) {
      if (_esCodigoInvalido(e)) throw const CodigoInvalido();
      rethrow;
    }
  }

  /// Refleja el estado nuevo en el usuario de la sesión (y en el guardado local).
  Future<void> aplicarAlUsuario(AuthService auth, EstadoCorreoRecuperacion e) async {
    final u = auth.usuario.value;
    if (u == null) return;
    final nuevo = u.copyWith(
      recoveryEmail: e.correo,
      recoveryEmailVerified: e.verificado,
    );
    await _api.tokens.guardarUsuario(nuevo);
    auth.usuario.value = nuevo;
  }

  /// `POST /auth/forgot`: siempre responde 204 (no revela si la cuenta existe).
  Future<void> olvideContrasena(String email) async {
    await _api.dio.post('$apiPrefix/auth/forgot', data: {'email': email.trim()});
  }

  /// `POST /auth/reset`: cambia la contraseña con el código. No inicia sesión.
  Future<void> restablecerContrasena({
    required String email,
    required String codigo,
    required String nueva,
  }) async {
    try {
      await _api.dio.post(
        '$apiPrefix/auth/reset',
        data: {'email': email.trim(), 'code': codigo, 'newPassword': nueva},
      );
    } on DioException catch (e) {
      if (_esCodigoInvalido(e)) throw const CodigoInvalido();
      rethrow;
    }
  }

  static bool _esCodigoInvalido(DioException e) {
    final d = e.response?.data;
    return e.response?.statusCode == 400 && d is Map && d['code'] == 'INVALID_CODE';
  }
}
