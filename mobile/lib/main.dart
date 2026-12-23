import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';

import 'screens/asignacion_screen.dart';
import 'screens/auth_gate.dart';
import 'screens/mis_badges_screen.dart';
import 'services/ajustes_controller.dart';
import 'services/avisos/controlador_avisos.dart';
import 'services/avisos/recordatorios.dart';
import 'services/efectos.dart';
import 'widgets/capa_avisos.dart';
import 'widgets/zoom_app.dart';
import 'services/servicios.dart';
import 'theme/app_theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final s = await Servicios.iniciar();
  _conectarNotificaciones(s);
  runApp(InkluEduApp(ajustes: s.ajustes));
}

/// Tocar un recordatorio abre la actividad, solo si hay sesión del MISMO usuario.
void _conectarNotificaciones(Servicios s) {
  void abrir(String payload) {
    final r = resolverToque(payload, s.auth.usuario.value?.id);
    final u = s.auth.usuario.value;
    if (r == null || u == null) return;
    final nav = navegadorKey.currentState;
    if (nav == null) {
      // Arranque en frío: la interfaz aún no está lista.
      WidgetsBinding.instance.addPostFrameCallback((_) => abrir(payload));
      return;
    }
    nav.push(
      MaterialPageRoute(builder: (_) => AsignacionScreen(resumen: r, usuario: u)),
    );
  }

  s.recordatorios.alTocar = abrir;
  final p = s.toquePendiente;
  s.toquePendiente = null;
  if (p != null) WidgetsBinding.instance.addPostFrameCallback((_) => abrir(p));
}

class InkluEduApp extends StatelessWidget {
  const InkluEduApp({super.key, required this.ajustes});
  final AjustesController ajustes;

  @override
  Widget build(BuildContext context) {
    return AjustesScope(
      ajustes: ajustes,
      child: ListenableBuilder(
        listenable: ajustes,
        builder: (context, _) => MaterialApp(
          title: 'InkluEdu',
          debugShowCheckedModeBanner: false,
          theme: AppTheme.claro(
            acento: Acento.porId(ajustes.acentoId),
            fuente: ajustes.fuenteId,
            amplio: ajustes.espaciadoAmplio,
          ),
          // Alto contraste tiene prioridad sobre el modo oscuro suave.
          darkTheme: ajustes.altoContraste
              ? AppTheme.altoContraste(
                  fuente: ajustes.fuenteId,
                  amplio: ajustes.espaciadoAmplio,
                )
              : AppTheme.oscuro(
                  acento: Acento.porId(ajustes.acentoId),
                  fuente: ajustes.fuenteId,
                  amplio: ajustes.espaciadoAmplio,
                ),
          themeMode: ajustes.altoContraste
              ? ThemeMode.dark
              : switch (ajustes.modoTema) {
                  ModoTema.automatico => ThemeMode.system,
                  ModoTema.claro => ThemeMode.light,
                  ModoTema.oscuro => ThemeMode.dark,
                },
          locale: const Locale('es', 'MX'),
          builder: (context, child) {
            final mq = MediaQuery.of(context);
            // Escala del sistema x escala propia, acotada a [1.0, 2.0].
            final escala = (mq.textScaler.scale(1.0) * ajustes.escalaTexto)
                .clamp(1.0, 2.0);
            return MediaQuery(
              data: mq.copyWith(
                textScaler: TextScaler.linear(escala),
                disableAnimations:
                    mq.disableAnimations || ajustes.movimientoReducido,
              ),
              // Tamaño de toda la app (Accesibilidad → Tamaño de la app).
              child: ZoomApp(
                zoom: ajustes.zoomApp,
                // Click suave solo en toques (no al desplazar). Ver Efectos.
                child: CapaAvisos(
                  controlador: Servicios.I.avisos,
                  abrirLogros: () => navegadorKey.currentState?.push(
                    MaterialPageRoute(builder: (_) => const MisBadgesScreen()),
                  ),
                  abrirActividad: (r) {
                    final u = Servicios.I.auth.usuario.value;
                    if (u == null) return;
                    navegadorKey.currentState?.push(
                      MaterialPageRoute(
                        builder: (_) =>
                            AsignacionScreen(resumen: r, usuario: u),
                      ),
                    );
                  },
                  child: _SonidoToque(child: child!),
                ),
              ),
            );
          },
          navigatorKey: navegadorKey,
          home: const AuthGate(),
        ),
      ),
    );
  }
}

/// Reproduce un click suave cuando el usuario TOCA UN BOTÓN (no al desplazar ni mantener
/// pulsado). Así no suena al hacer scroll, que sería molesto y distraería.
class _SonidoToque extends StatefulWidget {
  const _SonidoToque({required this.child});
  final Widget child;

  @override
  State<_SonidoToque> createState() => _SonidoToqueState();
}

class _SonidoToqueState extends State<_SonidoToque> {
  Offset? _inicio;
  Duration? _t0;

  /// ¿Hay un elemento pulsable (botón, InkWell, fila, interruptor) bajo el dedo?
  /// Los widgets pulsables de Material declaran el cursor `click` cuando están
  /// habilitados; los deshabilitados y el texto normal no, y por eso no suenan.
  bool _sobreBoton(Offset pos) {
    final r = HitTestResult();
    GestureBinding.instance.hitTestInView(r, pos, View.of(context).viewId);
    for (final e in r.path) {
      final t = e.target;
      if (t is RenderMouseRegion && t.cursor == SystemMouseCursors.click) {
        return true;
      }
    }
    return false;
  }

  @override
  Widget build(BuildContext context) {
    return Listener(
      behavior: HitTestBehavior.translucent,
      onPointerDown: (e) {
        _inicio = e.position;
        _t0 = e.timeStamp;
      },
      onPointerUp: (e) {
        final i = _inicio, t = _t0;
        if (i == null || t == null) return;
        final esToque =
            (e.position - i).distance < 18 &&
            (e.timeStamp - t) < const Duration(milliseconds: 400);
        if (esToque && _sobreBoton(e.position)) Efectos.click();
        _inicio = null;
      },
      onPointerCancel: (_) => _inicio = null,
      child: widget.child,
    );
  }
}
