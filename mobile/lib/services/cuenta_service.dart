import 'package:dio/dio.dart';

import '../core/api_client.dart';
import '../core/env.dart';

/// La contraseña actual que escribió el alumno no es correcta (400 `WRONG_PASSWORD`).
class ContrasenaActualIncorrecta implements Exception {
  const ContrasenaActualIncorrecta();
  @override
  String toString() => 'La contraseña actual no es correcta.';
}

/// Operaciones de la cuenta (Ronda 3): cambiar contraseña.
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
}
