import 'package:flutter/material.dart';

import '../../core/api_error.dart';
import '../../core/env.dart';
import '../../models/usuario.dart';
import '../../services/cuenta_service.dart';
import '../../services/servicios.dart';
import '../../theme/app_theme.dart';
import '../../widgets/estados.dart';
import '../ajustes_screen.dart';
import 'correo_recuperacion_screen.dart';
import 'yo_widgets.dart';

/// Apartado «Cuenta»: datos, contraseña, envíos pendientes y cerrar sesión.
class CuentaScreen extends StatelessWidget {
  const CuentaScreen({super.key, required this.usuario});
  final Usuario usuario;

  @override
  Widget build(BuildContext context) {
    final s = Servicios.I;
    return ValueListenableBuilder<Usuario?>(
      valueListenable: s.auth.usuario,
      builder: (context, actual, _) {
        final u = actual ?? usuario;
        return ListenableBuilder(
          listenable: s.cola,
          builder: (context, _) {
            final rechazados = s.cola.rechazadosDe(u.id).length;
            return PantallaYo(
              titulo: 'Cuenta',
              intro: 'Tus datos y tu sesión.',
              hijos: [
                FilaMenu(
                  key: const ValueKey('menu_datos'),
                  icono: Icons.badge_outlined,
                  etiqueta: 'Mis datos',
                  valor: u.nombreCompleto,
                  alTocar: () => irA(context, DatosScreen(usuario: u)),
                ),
                FilaMenu(
                  key: const ValueKey('menu_password'),
                  icono: Icons.lock_outline,
                  etiqueta: 'Cambiar contraseña',
                  alTocar: () => irA(context, const PasswordScreen()),
                ),
                FilaMenu(
                  key: const ValueKey('menu_recuperacion'),
                  icono: Icons.mark_email_read_outlined,
                  etiqueta: 'Correo de recuperación',
                  valor: u.recoveryEmail == null
                      ? 'Sin enlazar'
                      : (u.recoveryEmailVerified
                            ? u.recoveryEmail
                            : '${u.recoveryEmail} · falta confirmar'),
                  alTocar: () =>
                      irA(context, CorreoRecuperacionScreen(usuario: u)),
                ),
                FilaMenu(
                  key: const ValueKey('menu_envios'),
                  icono: Icons.outbox_outlined,
                  etiqueta: 'Envíos pendientes',
                  valor: rechazados == 0
                      ? 'Todo en orden'
                      : (rechazados == 1
                            ? '1 sin enviar'
                            : '$rechazados sin enviar'),
                  alTocar: () => irA(context, AjustesScreen(usuario: u)),
                ),
                FilaMenu(
                  key: const ValueKey('menu_cerrar'),
                  icono: Icons.logout,
                  etiqueta: 'Cerrar sesión',
                  alTocar: () => irA(context, const CerrarSesionScreen()),
                ),
              ],
            );
          },
        );
      },
    );
  }
}

/// Menú «Mis datos»: solo lectura.
class DatosScreen extends StatelessWidget {
  const DatosScreen({super.key, required this.usuario});
  final Usuario usuario;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    Widget dato(String etiqueta, String valor) => Padding(
      padding: const EdgeInsets.only(bottom: Tokens.espM),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(Tokens.espL),
          child: Semantics(
            container: true,
            label: '$etiqueta: $valor',
            child: ExcludeSemantics(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(etiqueta, style: t.textTheme.bodySmall),
                  Text(valor, style: t.textTheme.titleMedium),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    return PantallaYo(
      titulo: 'Mis datos',
      intro: 'Solo lectura. Si algo está mal, avísale a tu profesor.',
      hijos: [
        dato('Nombre completo', usuario.nombreCompleto),
        dato('Correo', usuario.email),
        Text('Servidor: $apiUrl', style: t.textTheme.bodySmall),
      ],
    );
  }
}

/// Menú «Cambiar contraseña»: actual, nueva y confirmar, con mostrar/ocultar.
class PasswordScreen extends StatefulWidget {
  const PasswordScreen({super.key});

  @override
  State<PasswordScreen> createState() => _PasswordScreenState();
}

class _PasswordScreenState extends State<PasswordScreen> {
  final _form = GlobalKey<FormState>();
  final _actual = TextEditingController();
  final _nueva = TextEditingController();
  final _confirmar = TextEditingController();
  bool _ver = false;
  bool _enviando = false;
  String? _errorActual;
  String? _errorGeneral;

  @override
  void dispose() {
    _actual.dispose();
    _nueva.dispose();
    _confirmar.dispose();
    super.dispose();
  }

  Future<void> _enviar() async {
    setState(() {
      _errorActual = null;
      _errorGeneral = null;
    });
    if (!_form.currentState!.validate()) return;
    setState(() => _enviando = true);
    try {
      await CuentaService(Servicios.I.api)
          .cambiarPassword(actual: _actual.text, nueva: _nueva.text);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Listo, cambiaste tu contraseña.')),
      );
      Navigator.of(context).pop();
    } on ContrasenaActualIncorrecta {
      if (!mounted) return;
      setState(() {
        _enviando = false;
        _errorActual = 'La contraseña actual no es correcta. Revísala e inténtalo otra vez.';
      });
      _form.currentState!.validate();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _enviando = false;
        _errorGeneral = ApiError.mensaje(e);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    Widget campo(
      String etiqueta,
      TextEditingController c,
      String? Function(String?) validar, {
      Key? key,
      TextInputAction accion = TextInputAction.next,
    }) => Padding(
      padding: const EdgeInsets.only(bottom: Tokens.espL),
      child: TextFormField(
        key: key,
        controller: c,
        obscureText: !_ver,
        enableSuggestions: false,
        autocorrect: false,
        textInputAction: accion,
        decoration: InputDecoration(labelText: etiqueta),
        validator: validar,
      ),
    );
    return PantallaYo(
      titulo: 'Cambiar contraseña',
      intro: 'Escribe la que usas ahora y elige una nueva.',
      hijos: [
        Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              campo('Contraseña actual', _actual, (v) {
                if ((v ?? '').isEmpty) return 'Escribe tu contraseña actual.';
                return _errorActual;
              }, key: const ValueKey('pw_actual')),
              campo('Contraseña nueva', _nueva, (v) {
                final t = v ?? '';
                if (t.length < 8) return 'Usa al menos 8 caracteres.';
                if (t == _actual.text) {
                  return 'Elige una contraseña distinta de la actual.';
                }
                return null;
              }, key: const ValueKey('pw_nueva')),
              campo(
                'Repite la contraseña nueva',
                _confirmar,
                (v) {
                  if (v != _nueva.text) {
                    return 'Las dos contraseñas deben ser iguales.';
                  }
                  return null;
                },
                key: const ValueKey('pw_confirmar'),
                accion: TextInputAction.done,
              ),
              CheckboxListTile(
                key: const ValueKey('pw_ver'),
                contentPadding: EdgeInsets.zero,
                controlAffinity: ListTileControlAffinity.leading,
                title: const Text('Mostrar contraseñas'),
                value: _ver,
                onChanged: (v) => setState(() => _ver = v ?? false),
              ),
              if (_errorGeneral != null) ...[
                const SizedBox(height: Tokens.espM),
                ErrorFormulario(texto: _errorGeneral!),
              ],
              const SizedBox(height: Tokens.espL),
              FilledButton(
                key: const ValueKey('pw_guardar'),
                onPressed: _enviando ? null : _enviar,
                child: Text(_enviando ? 'Guardando…' : 'Cambiar contraseña'),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Menú «Cerrar sesión»: explica qué pasa y pide una confirmación breve.
class CerrarSesionScreen extends StatelessWidget {
  const CerrarSesionScreen({super.key});

  Future<void> _confirmar(BuildContext context) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('¿Cerrar sesión?'),
        content: const Text(
          'Tus respuestas sin enviar se guardan y se mandan cuando vuelvas a entrar.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            key: const ValueKey('confirmar_cerrar'),
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Sí, cerrar sesión'),
          ),
        ],
      ),
    );
    if (ok != true || !context.mounted) return;
    Navigator.of(context).popUntil((r) => r.isFirst);
    // Los envíos pendientes se conservan: se enviarán cuando su dueño vuelva a entrar.
    await Servicios.I.auth.cerrarSesion();
  }

  @override
  Widget build(BuildContext context) => PantallaYo(
    titulo: 'Cerrar sesión',
    intro: 'Sales de tu cuenta en este teléfono. Tus respuestas sin enviar no se pierden.',
    hijos: [
      FilledButton.icon(
        key: const ValueKey('cerrar_sesion'),
        icon: const Icon(Icons.logout),
        label: const Text('Cerrar sesión'),
        onPressed: () => _confirmar(context),
      ),
    ],
  );
}
