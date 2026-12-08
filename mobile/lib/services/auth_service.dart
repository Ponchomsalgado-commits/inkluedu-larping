import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../core/api_client.dart';
import '../core/env.dart';
import '../models/usuario.dart';

/// El rol del JWT/usuario no es el de esta app.
class RolNoPermitidoException implements Exception {
  const RolNoPermitidoException();
  @override
  String toString() => 'Esta app es solo para alumnos.';
}

class AuthService {
  AuthService(this._api);
  final ApiClient _api;

  /// Esta app solo admite alumnos.
  static const rolUsuarioA = 'ESTUDIANTE';

  final ValueNotifier<Usuario?> usuario = ValueNotifier(null);

  /// Recupera la sesión guardada (si hay refresh token y usuario).
  Future<void> restaurar() async {
    final u = await _api.tokens.leerUsuario();
    final r = await _api.tokens.refreshToken;
    usuario.value = (u != null && r != null && u.role == rolUsuarioA)
        ? u
        : null;
  }

  Future<Usuario> iniciarSesion(String email, String password) => _autenticar(
    '$apiPrefix/auth/login',
    {'email': email.trim(), 'password': password},
  );

  Future<Usuario> registrarse(
    String email,
    String password,
    String nombre,
    String apellidos,
  ) => _autenticar('$apiPrefix/auth/registro', {
    'email': email.trim(),
    'password': password,
    'name': nombre.trim(),
    'lastName': apellidos.trim(),
    'role': rolUsuarioA,
  });

  Future<Usuario> _autenticar(String ruta, Map<String, dynamic> body) async {
    final res = await _api.dio.post(ruta, data: body);
    final d = Map<String, dynamic>.from(res.data as Map);
    final u = Usuario.fromJson(Map<String, dynamic>.from(d['user'] as Map));
    if (u.role != rolUsuarioA) {
      // No guardamos nada; revocamos el refresh recién emitido (mejor esfuerzo).
      try {
        await _api.dio.post(
          '$apiPrefix/auth/logout',
          data: {'refreshToken': d['refreshToken']},
          options: Options(
            headers: {'Authorization': 'Bearer ${d['accessToken']}'},
          ),
        );
      } catch (_) {}
      throw const RolNoPermitidoException();
    }
    await _api.tokens.guardarTokens(
      d['accessToken'] as String,
      d['refreshToken'] as String,
    );
    await _api.tokens.guardarUsuario(u);
    usuario.value = u;
    return u;
  }

  /// Cierra sesión. Los envíos pendientes NO se borran (5.6).
  Future<void> cerrarSesion() async {
    final refresh = await _api.tokens.refreshToken;
    if (refresh != null) {
      try {
        await _api.dio.post(
          '$apiPrefix/auth/logout',
          data: {'refreshToken': refresh},
        );
      } catch (_) {}
    }
    await cerrarLocal();
  }

  Future<void> cerrarLocal() async {
    await _api.tokens.limpiar();
    usuario.value = null;
  }
}
