import 'package:flutter/material.dart';

import '../models/usuario.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import '../widgets/avatar_perfil.dart';
import '../widgets/banner_perfil.dart';
import 'yo/accesibilidad_screen.dart';
import 'yo/avisos_screen.dart';
import 'yo/cuenta_screen.dart';
import 'yo/personalizacion_screen.dart';
import 'yo/yo_widgets.dart';

/// Pestaña «Yo»: cabecera (banner, foto y nombre) y tres apartados grandes:
/// Personalización, Accesibilidad y Cuenta. Cada uno abre una lista de menús.
class PerfilScreen extends StatelessWidget {
  const PerfilScreen({super.key, required this.usuario});
  final Usuario usuario;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        Tokens.espL,
        Tokens.espL,
        Tokens.espL,
        Tokens.espXxl,
      ),
      children: [
        // Solo la cabecera escucha al usuario: elegir foto o banner no reconstruye lo demás.
        ValueListenableBuilder<Usuario?>(
          valueListenable: Servicios.I.auth.usuario,
          builder: (context, actual, _) =>
              _Cabecera(usuario: actual ?? usuario),
        ),
        const SizedBox(height: Tokens.espXl),
        TarjetaApartado(
          key: const ValueKey('apartado_personalizacion'),
          icono: Icons.palette_outlined,
          titulo: 'Personalización',
          resumen: 'Tu foto, banner, color y logros',
          alTocar: () => Servicios.I.seguimiento.alrededor(
            () => irA(context, PersonalizacionScreen(usuario: usuario)),
          ),
        ),
        const SizedBox(height: Tokens.espM),
        TarjetaApartado(
          key: const ValueKey('apartado_accesibilidad'),
          icono: Icons.accessibility_new,
          titulo: 'Accesibilidad',
          resumen: 'Letra, fuente, modo oscuro y voz',
          alTocar: () => Servicios.I.seguimiento.alrededor(
            () => irA(context, const AccesibilidadScreen()),
          ),
        ),
        const SizedBox(height: Tokens.espM),
        TarjetaApartado(
          key: const ValueKey('apartado_avisos'),
          icono: Icons.notifications_none,
          titulo: 'Avisos',
          resumen: 'Recordatorios y avisos de logros',
          alTocar: () => irA(context, const AvisosScreen()),
        ),
        const SizedBox(height: Tokens.espM),
        TarjetaApartado(
          key: const ValueKey('apartado_cuenta'),
          icono: Icons.manage_accounts_outlined,
          titulo: 'Cuenta',
          resumen: 'Tus datos, contraseña y cerrar sesión',
          alTocar: () => irA(context, CuentaScreen(usuario: usuario)),
        ),
      ],
    );
  }
}

class _Cabecera extends StatelessWidget {
  const _Cabecera({required this.usuario});
  final Usuario usuario;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    final nombre = usuario.nombreCompleto;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Stack(
          clipBehavior: Clip.none,
          children: [
            BannerPerfil(bannerId: usuario.bannerId, alto: 132),
            Positioned(
              left: Tokens.espL,
              bottom: -44,
              child: Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: p.fondo,
                  shape: BoxShape.circle,
                ),
                child: AvatarPerfil(
                  avatarId: usuario.avatarId,
                  nombre: usuario.name,
                  tamano: 96,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 56),
        Semantics(
          header: true,
          child: Text(
            nombre,
            style: Theme.of(context).textTheme.headlineMedium,
          ),
        ),
      ],
    );
  }
}
