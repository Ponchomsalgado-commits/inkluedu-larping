import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/material.dart';

import '../models/usuario.dart';
import '../services/servicios.dart';
import 'home_screen.dart';
import 'login_screen.dart';

/// Decide entre Login y Home y dispara la sincronización de la cola (5.6):
/// al iniciar con sesión, al volver a primer plano y al cambiar la conectividad
/// (con un mínimo de 30 s entre intentos, controlado en ColaEnvios).
class AuthGate extends StatefulWidget {
  const AuthGate({super.key});

  @override
  State<AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<AuthGate> with WidgetsBindingObserver {
  StreamSubscription<List<ConnectivityResult>>? _con;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    Servicios.I.auth.usuario.addListener(_alCambiarUsuario);
    _con = Connectivity().onConnectivityChanged.listen((r) {
      if (r.any((x) => x != ConnectivityResult.none)) _sincronizar();
    });
    _sincronizar();
  }

  void _alCambiarUsuario() => _sincronizar(forzar: true);

  void _sincronizar({bool forzar = false}) {
    final u = Servicios.I.auth.usuario.value;
    if (u == null) return;
    Servicios.I.cola.sincronizarPendientes(u.id, forzar: forzar).then((n) {
      // Las insignias las otorga el servidor de forma asíncrona: si se envió algo,
      // se mira de nuevo a los ~3 s.
      Servicios.I.insignias.revisar(u.id, reintentar: n > 0);
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _sincronizar();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    Servicios.I.auth.usuario.removeListener(_alCambiarUsuario);
    _con?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<Usuario?>(
      valueListenable: Servicios.I.auth.usuario,
      builder: (context, u, _) {
        if (u == null) return const LoginScreen();
        return HomeScreen(key: ValueKey(u.id), usuario: u);
      },
    );
  }
}
