import 'package:flutter/material.dart';

import '../services/cuenta_service.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import '../widgets/codigo_correo.dart';
import '../widgets/estados.dart';
import 'yo/correo_recuperacion_screen.dart' show mensajeCorreo;
import 'yo/yo_widgets.dart';

/// «¿Olvidaste tu contraseña?»: correo de la cuenta → código + contraseña nueva.
/// Al terminar regresa al inicio de sesión (el servidor cierra todas las sesiones).
class OlvidoPasswordScreen extends StatefulWidget {
  const OlvidoPasswordScreen({super.key, this.correoInicial = ''});
  final String correoInicial;

  @override
  State<OlvidoPasswordScreen> createState() => _OlvidoPasswordScreenState();
}

class _OlvidoPasswordScreenState extends State<OlvidoPasswordScreen> {
  final _formCorreo = GlobalKey<FormState>();
  final _formReset = GlobalKey<FormState>();
  late final _correo = TextEditingController(text: widget.correoInicial);
  final _codigo = TextEditingController();
  final _nueva = TextEditingController();
  final _confirmar = TextEditingController();
  bool _pasoCodigo = false;
  bool _ver = false;
  bool _ocupado = false;
  String? _error;
  String? _errorCodigo;

  CuentaService get _svc => CuentaService(Servicios.I.api);

  @override
  void dispose() {
    _correo.dispose();
    _codigo.dispose();
    _nueva.dispose();
    _confirmar.dispose();
    super.dispose();
  }

  Future<void> _pedirCodigo() async {
    setState(() => _error = null);
    if (!_formCorreo.currentState!.validate()) return;
    setState(() => _ocupado = true);
    try {
      await _svc.olvideContrasena(_correo.text);
      if (mounted) setState(() => _pasoCodigo = true);
    } catch (e) {
      if (mounted) setState(() => _error = mensajeCorreo(e));
    }
    if (mounted) setState(() => _ocupado = false);
  }

  Future<void> _reenviar() async {
    try {
      await _svc.olvideContrasena(_correo.text);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Si podemos ayudarte, te enviamos un código nuevo.')),
      );
    } catch (e) {
      if (mounted) setState(() => _errorCodigo = mensajeCorreo(e));
      rethrow;
    }
  }

  Future<void> _cambiar() async {
    setState(() => _errorCodigo = null);
    if (!_formReset.currentState!.validate()) return;
    setState(() => _ocupado = true);
    try {
      await _svc.restablecerContrasena(
        email: _correo.text,
        codigo: _codigo.text,
        nueva: _nueva.text,
      );
      if (!mounted) return;
      Navigator.of(context).pop();
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Listo, cambiaste tu contraseña. Ya puedes entrar.')),
      );
      return;
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorCodigo = mensajeCorreo(e);
          _ocupado = false;
        });
        _formReset.currentState?.validate();
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!_pasoCodigo) {
      return PantallaYo(
        titulo: 'Olvidé mi contraseña',
        intro: 'Escribe el correo con el que entras. Si tienes un correo de recuperación confirmado, '
            'te mandaremos un código ahí.',
        hijos: [
          Form(
            key: _formCorreo,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                TextFormField(
                  key: const ValueKey('olvido_correo'),
                  controller: _correo,
                  keyboardType: TextInputType.emailAddress,
                  textInputAction: TextInputAction.done,
                  autocorrect: false,
                  autofillHints: const [AutofillHints.email],
                  onFieldSubmitted: (_) => _ocupado ? null : _pedirCodigo(),
                  decoration: const InputDecoration(labelText: 'Correo electrónico'),
                  validator: (v) => (v == null || !v.contains('@'))
                      ? 'Escribe tu correo electrónico'
                      : null,
                ),
                if (_error != null) ...[
                  const SizedBox(height: Tokens.espM),
                  ErrorFormulario(texto: _error!),
                ],
                const SizedBox(height: Tokens.espL),
                FilledButton(
                  key: const ValueKey('olvido_enviar'),
                  onPressed: _ocupado ? null : _pedirCodigo,
                  child: Text(_ocupado ? 'Enviando…' : 'Enviarme un código'),
                ),
              ],
            ),
          ),
        ],
      );
    }
    return PantallaYo(
      titulo: 'Contraseña nueva',
      // Mismo texto exista o no la cuenta: la app tampoco revela nada.
      intro: 'Si ese correo tiene un correo de recuperación confirmado, te enviamos un código de 6 dígitos. '
          'Escríbelo y elige tu contraseña nueva.',
      hijos: [
        Form(
          key: _formReset,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              CampoCodigo(
                key: const ValueKey('olvido_codigo'),
                controller: _codigo,
                errorDe: () => _errorCodigo,
              ),
              const SizedBox(height: Tokens.espM),
              TextFormField(
                key: const ValueKey('olvido_nueva'),
                controller: _nueva,
                obscureText: !_ver,
                enableSuggestions: false,
                autocorrect: false,
                textInputAction: TextInputAction.next,
                decoration: const InputDecoration(labelText: 'Contraseña nueva'),
                validator: (v) => (v ?? '').length < 8 ? 'Usa al menos 8 caracteres.' : null,
              ),
              const SizedBox(height: Tokens.espM),
              TextFormField(
                key: const ValueKey('olvido_confirmar'),
                controller: _confirmar,
                obscureText: !_ver,
                enableSuggestions: false,
                autocorrect: false,
                textInputAction: TextInputAction.done,
                decoration: const InputDecoration(labelText: 'Repite la contraseña nueva'),
                validator: (v) => v != _nueva.text ? 'Las dos contraseñas deben ser iguales.' : null,
              ),
              CheckboxListTile(
                key: const ValueKey('olvido_ver'),
                contentPadding: EdgeInsets.zero,
                controlAffinity: ListTileControlAffinity.leading,
                title: const Text('Mostrar contraseñas'),
                value: _ver,
                onChanged: (v) => setState(() => _ver = v ?? false),
              ),
              if (_errorCodigo != null) ...[
                const SizedBox(height: Tokens.espM),
                ErrorFormulario(texto: _errorCodigo!),
              ],
              const SizedBox(height: Tokens.espL),
              FilledButton(
                key: const ValueKey('olvido_cambiar'),
                onPressed: _ocupado ? null : _cambiar,
                child: Text(_ocupado ? 'Guardando…' : 'Cambiar contraseña'),
              ),
              const SizedBox(height: Tokens.espS),
              ReenviarConCuenta(alReenviar: _reenviar),
              TextButton(
                key: const ValueKey('olvido_otro_correo'),
                onPressed: _ocupado ? null : () => setState(() => _pasoCodigo = false),
                child: const Text('Usar otro correo'),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
