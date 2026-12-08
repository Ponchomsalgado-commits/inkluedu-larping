import 'package:flutter/material.dart';

import 'screens/auth_gate.dart';
import 'services/ajustes_controller.dart';
import 'services/servicios.dart';
import 'theme/app_theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final s = await Servicios.iniciar();
  runApp(InkluEduApp(ajustes: s.ajustes));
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
              child: child!,
            );
          },
          home: const AuthGate(),
        ),
      ),
    );
  }
}
