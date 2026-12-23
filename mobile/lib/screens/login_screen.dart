import 'package:flutter/material.dart';

import '../core/api_error.dart';
import '../services/auth_service.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import '../widgets/estados.dart';
import 'olvido_password_screen.dart';
import 'register_screen.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _pass = TextEditingController();
  bool _ver = false;
  bool _cargando = false;
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    _pass.dispose();
    super.dispose();
  }

  Future<void> _entrar() async {
    if (!_form.currentState!.validate()) return;
    setState(() {
      _cargando = true;
      _error = null;
    });
    try {
      await Servicios.I.auth.iniciarSesion(_email.text, _pass.text);
      // AuthGate reacciona al cambio de usuario.
    } on RolNoPermitidoException {
      _error = 'Esta app es solo para alumnos. Si eres profesor, entra desde la página web.';
    } catch (e) {
      _error = ApiError.mensaje(
        e,
        porStatus: {
          400: 'Revisa tu correo y tu contraseña, y vuelve a intentarlo.',
          401: 'Tu correo o tu contraseña no coinciden. Revísalos e inténtalo otra vez.',
        },
      );
    }
    if (mounted) setState(() => _cargando = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(Tokens.espXl),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: FocusTraversalGroup(
                child: Form(
                  key: _form,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const MarcaInkluEdu(
                        subtitulo: 'Inicia sesión para ver tus actividades',
                      ),
                      const SizedBox(height: Tokens.espXl),
                      TextFormField(
                        controller: _email,
                        keyboardType: TextInputType.emailAddress,
                        autofillHints: const [AutofillHints.email],
                        textInputAction: TextInputAction.next,
                        decoration: const InputDecoration(
                          labelText: 'Correo electrónico',
                        ),
                        validator: (v) => (v == null || !v.contains('@'))
                            ? 'Escribe tu correo electrónico'
                            : null,
                      ),
                      const SizedBox(height: Tokens.espL),
                      TextFormField(
                        controller: _pass,
                        obscureText: !_ver,
                        autofillHints: const [AutofillHints.password],
                        textInputAction: TextInputAction.done,
                        onFieldSubmitted: (_) => _entrar(),
                        decoration: InputDecoration(
                          labelText: 'Contraseña',
                          suffixIcon: IconButton(
                            tooltip: _ver
                                ? 'Ocultar contraseña'
                                : 'Mostrar contraseña',
                            icon: Icon(
                              _ver ? Icons.visibility_off : Icons.visibility,
                            ),
                            onPressed: () => setState(() => _ver = !_ver),
                          ),
                        ),
                        validator: (v) => (v == null || v.isEmpty)
                            ? 'Escribe tu contraseña'
                            : null,
                      ),
                      if (_error != null) ...[
                        const SizedBox(height: Tokens.espL),
                        ErrorFormulario(
                          texto: _error!,
                          textoKey: const ValueKey('error_login'),
                        ),
                      ],
                      const SizedBox(height: Tokens.espXl),
                      FilledButton(
                        onPressed: _cargando ? null : _entrar,
                        child: _cargando
                            ? const SizedBox(
                                height: 24,
                                width: 24,
                                child: CircularProgressIndicator(
                                  strokeWidth: 3,
                                ),
                              )
                            : const Text('Entrar'),
                      ),
                      const SizedBox(height: 8),
                      TextButton(
                        key: const ValueKey('olvide_password'),
                        onPressed: _cargando
                            ? null
                            : () => Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (_) => OlvidoPasswordScreen(
                                    correoInicial: _email.text.trim(),
                                  ),
                                ),
                              ),
                        child: const Text('¿Olvidaste tu contraseña?'),
                      ),
                      TextButton(
                        onPressed: _cargando
                            ? null
                            : () => Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (_) => const RegisterScreen(),
                                ),
                              ),
                        child: const Text('Crear una cuenta'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
