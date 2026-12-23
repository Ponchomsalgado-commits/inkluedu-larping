import 'package:flutter/material.dart';

import '../core/api_error.dart';
import '../core/nombres.dart';
import '../services/auth_service.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import '../widgets/estados.dart';

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _form = GlobalKey<FormState>();
  final _nombre = TextEditingController();
  final _apellidos = TextEditingController();
  final _email = TextEditingController();
  final _pass = TextEditingController();
  bool _ver = false;
  bool _cargando = false;
  String? _error;

  @override
  void dispose() {
    _nombre.dispose();
    _apellidos.dispose();
    _email.dispose();
    _pass.dispose();
    super.dispose();
  }

  Future<void> _registrar() async {
    if (!_form.currentState!.validate()) return;
    setState(() {
      _cargando = true;
      _error = null;
    });
    try {
      await Servicios.I.auth.registrarse(
        _email.text,
        _pass.text,
        _nombre.text,
        _apellidos.text,
      );
      if (mounted) Navigator.of(context).popUntil((r) => r.isFirst);
      return;
    } on RolNoPermitidoException {
      _error = 'Esta app es solo para alumnos. Si eres profesor, entra desde la página web.';
    } catch (e) {
      _error = ApiError.mensaje(
        e,
        porStatus: {
          400:
              'Revisa tus datos: la contraseña necesita al menos 8 caracteres.',
          409: 'Ese correo ya está registrado. Prueba iniciar sesión.',
        },
      );
    }
    if (mounted) setState(() => _cargando = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Crear cuenta')),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(Tokens.espXl),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Form(
                key: _form,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const MarcaInkluEdu(
                      subtitulo: 'Crea tu cuenta para empezar',
                    ),
                    const SizedBox(height: Tokens.espXl),
                    TextFormField(
                      controller: _nombre,
                      textInputAction: TextInputAction.next,
                      textCapitalization: TextCapitalization.words,
                      autovalidateMode: AutovalidateMode.onUserInteraction,
                      decoration: const InputDecoration(labelText: 'Nombre'),
                      validator: (v) => validarNombrePropio(
                        v,
                        vacio: 'Escribe tu nombre',
                        campo: 'nombre',
                      ),
                    ),
                    const SizedBox(height: Tokens.espL),
                    TextFormField(
                      controller: _apellidos,
                      textInputAction: TextInputAction.next,
                      textCapitalization: TextCapitalization.words,
                      autovalidateMode: AutovalidateMode.onUserInteraction,
                      decoration: const InputDecoration(labelText: 'Apellidos'),
                      validator: (v) => validarNombrePropio(
                        v,
                        vacio: 'Escribe tus apellidos',
                        campo: 'apellido',
                      ),
                    ),
                    const SizedBox(height: Tokens.espL),
                    TextFormField(
                      controller: _email,
                      keyboardType: TextInputType.emailAddress,
                      textInputAction: TextInputAction.next,
                      decoration: const InputDecoration(
                        labelText: 'Correo electrónico',
                      ),
                      validator: (v) => (v == null || !v.contains('@'))
                          ? 'Escribe un correo electrónico válido'
                          : null,
                    ),
                    const SizedBox(height: Tokens.espL),
                    TextFormField(
                      controller: _pass,
                      obscureText: !_ver,
                      autofillHints: const [AutofillHints.newPassword],
                      textInputAction: TextInputAction.done,
                      onFieldSubmitted: (_) => _registrar(),
                      decoration: InputDecoration(
                        labelText: 'Contraseña (mínimo 8 caracteres)',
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
                      validator: (v) => (v == null || v.length < 8)
                          ? 'Usa al menos 8 caracteres'
                          : null,
                    ),
                    if (_error != null) ...[
                      const SizedBox(height: Tokens.espL),
                      ErrorFormulario(texto: _error!),
                    ],
                    const SizedBox(height: Tokens.espXl),
                    FilledButton(
                      onPressed: _cargando ? null : _registrar,
                      child: _cargando
                          ? const SizedBox(
                              height: 24,
                              width: 24,
                              child: CircularProgressIndicator(strokeWidth: 3),
                            )
                          : const Text('Crear cuenta'),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
