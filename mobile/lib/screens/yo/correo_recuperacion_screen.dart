import 'package:flutter/material.dart';

import '../../core/api_error.dart';
import '../../models/usuario.dart';
import '../../services/cuenta_service.dart';
import '../../services/servicios.dart';
import '../../theme/app_theme.dart';
import '../../widgets/codigo_correo.dart';
import '../../widgets/estados.dart';
import 'yo_widgets.dart';

/// Mensajes amables para los errores de las pantallas de correo (compartidos con «olvidé mi contraseña»).
String mensajeCorreo(Object e) {
  if (e is ContrasenaActualIncorrecta) {
    return 'Esa no es tu contraseña actual. Revísala e inténtalo de nuevo.';
  }
  if (e is CodigoInvalido) {
    return 'Ese código no es correcto o ya venció. Revisa tu correo o pide uno nuevo.';
  }
  if (e is CorreoNoDisponible) {
    return 'No pudimos enviar el correo ahora. Inténtalo de nuevo en unos minutos.';
  }
  if (e is CorreoIgualAlDeAcceso) {
    return 'Usa un correo distinto al que usas para entrar. Así podemos ayudarte si lo necesitas.';
  }
  return ApiError.mensaje(
    e,
    porStatus: {
      400: 'Revisa el correo y vuelve a intentarlo.',
      429: 'Hiciste muchos intentos. Espera un momento y vuelve a probar.',
      503: 'No pudimos enviar el correo ahora. Inténtalo de nuevo en unos minutos.',
    },
  );
}

bool _correoValido(String v) => RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(v.trim());

/// «Correo de recuperación»: añadir o cambiar el correo y confirmarlo con un código.
class CorreoRecuperacionScreen extends StatefulWidget {
  const CorreoRecuperacionScreen({super.key, required this.usuario});
  final Usuario usuario;

  @override
  State<CorreoRecuperacionScreen> createState() => _CorreoRecuperacionScreenState();
}

class _CorreoRecuperacionScreenState extends State<CorreoRecuperacionScreen> {
  final _formCorreo = GlobalKey<FormState>();
  final _formCodigo = GlobalKey<FormState>();
  final _correo = TextEditingController();
  final _clave = TextEditingController();
  // Solo en memoria mientras dura la pantalla: sirve para reenviar el código sin volver a pedirla.
  String? _ultimaClave;
  final _codigo = TextEditingController();
  late bool _pasoCodigo =
      widget.usuario.recoveryEmail != null && !widget.usuario.recoveryEmailVerified;
  late String? _enmascarado = widget.usuario.recoveryEmail;
  late bool _verificado = widget.usuario.recoveryEmailVerified;
  bool _ocupado = false;
  String? _error;
  String? _errorCodigo;
  // Último correo escrito en esta pantalla (para reenviar sin volver a pedirlo).
  String? _ultimoEscrito;

  CuentaService get _svc => CuentaService(Servicios.I.api);

  @override
  void dispose() {
    _correo.dispose();
    _clave.dispose();
    _ultimaClave = null;
    _codigo.dispose();
    super.dispose();
  }

  Future<EstadoCorreoRecuperacion> _guardar(String email, String clave) async {
    final e = await _svc.guardarCorreoRecuperacion(email, clave);
    await _svc.aplicarAlUsuario(Servicios.I.auth, e);
    return e;
  }

  Future<void> _enviarCorreo() async {
    setState(() => _error = null);
    if (!_formCorreo.currentState!.validate()) return;
    setState(() => _ocupado = true);
    try {
      final email = _correo.text.trim();
      final clave = _clave.text;
      final e = await _guardar(email, clave);
      if (!mounted) return;
      setState(() {
        _ultimoEscrito = email;
        _ultimaClave = clave;
        _clave.clear();
        _enmascarado = e.correo;
        _verificado = e.verificado;
        _pasoCodigo = !e.verificado;
        _codigo.clear();
      });
    } catch (e) {
      if (mounted) setState(() => _error = mensajeCorreo(e));
    }
    if (mounted) setState(() => _ocupado = false);
  }

  Future<void> _reenviar() async {
    final email = _ultimoEscrito;
    final clave = _ultimaClave;
    if (email == null || clave == null) {
      // Se entró directo al paso del código: hay que escribir el correo otra vez.
      setState(() {
        _pasoCodigo = false;
        _error = null;
      });
      return;
    }
    try {
      await _guardar(email, clave);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Listo, te enviamos un código nuevo.')),
      );
    } catch (e) {
      if (mounted) setState(() => _errorCodigo = mensajeCorreo(e));
      rethrow;
    }
  }

  Future<void> _confirmar() async {
    setState(() => _errorCodigo = null);
    if (!_formCodigo.currentState!.validate()) return;
    setState(() => _ocupado = true);
    try {
      final e = await _svc.verificarCorreoRecuperacion(_codigo.text);
      await _svc.aplicarAlUsuario(Servicios.I.auth, e);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('¡Listo! Tu correo de recuperación quedó confirmado.')),
      );
      Navigator.of(context).pop();
      return;
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorCodigo = mensajeCorreo(e);
          _ocupado = false;
        });
        _formCodigo.currentState?.validate();
      }
      return;
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    if (_pasoCodigo) {
      return PantallaYo(
        titulo: 'Confirma tu correo',
        intro: 'Te enviamos un código de 6 dígitos a ${_enmascarado ?? 'tu correo'}. Escríbelo aquí.',
        hijos: [
          Form(
            key: _formCodigo,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                CampoCodigo(
                  key: const ValueKey('rec_codigo'),
                  controller: _codigo,
                  errorDe: () => _errorCodigo,
                  accion: TextInputAction.done,
                  alCompletar: _ocupado ? null : _confirmar,
                ),
                if (_errorCodigo != null) ...[
                  const SizedBox(height: Tokens.espM),
                  ErrorFormulario(texto: _errorCodigo!),
                ],
                const SizedBox(height: Tokens.espL),
                FilledButton(
                  key: const ValueKey('rec_confirmar'),
                  onPressed: _ocupado ? null : _confirmar,
                  child: Text(_ocupado ? 'Comprobando…' : 'Confirmar correo'),
                ),
                const SizedBox(height: Tokens.espS),
                ReenviarConCuenta(alReenviar: _reenviar),
                TextButton(
                  key: const ValueKey('rec_cambiar'),
                  onPressed: _ocupado
                      ? null
                      : () => setState(() {
                          _pasoCodigo = false;
                          _error = null;
                          _errorCodigo = null;
                        }),
                  child: const Text('Usar otro correo'),
                ),
              ],
            ),
          ),
        ],
      );
    }
    return PantallaYo(
      titulo: 'Correo de recuperación',
      intro: 'Si olvidas tu contraseña, te mandaremos un código a este correo. '
          'Solo tú puedes verlo; ni tu profe ni tus compañeros.',
      hijos: [
        if (_enmascarado != null && _verificado)
          Padding(
            padding: const EdgeInsets.only(bottom: Tokens.espL),
            child: Text(
              'Ahora tienes enlazado: $_enmascarado. Si escribes otro, tendrás que confirmarlo de nuevo.',
              style: t.textTheme.bodyMedium,
            ),
          ),
        Form(
          key: _formCorreo,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                key: const ValueKey('rec_correo'),
                controller: _correo,
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.next,
                autocorrect: false,
                enableSuggestions: false,
                decoration: const InputDecoration(labelText: 'Correo de recuperación'),
                validator: (v) {
                  final x = (v ?? '').trim();
                  if (x.isEmpty) return 'Escribe un correo.';
                  if (!_correoValido(x)) return 'Ese correo no parece correcto.';
                  if (x.length > 254) return 'Ese correo es demasiado largo.';
                  if (x.toLowerCase() == widget.usuario.email.toLowerCase()) {
                    return 'Usa uno distinto al que usas para entrar.';
                  }
                  return null;
                },
              ),
              const SizedBox(height: Tokens.espM),
              TextFormField(
                key: const ValueKey('rec_clave'),
                controller: _clave,
                obscureText: true,
                textInputAction: TextInputAction.done,
                autocorrect: false,
                enableSuggestions: false,
                autofillHints: const [AutofillHints.password],
                onFieldSubmitted: (_) => _ocupado ? null : _enviarCorreo(),
                decoration: const InputDecoration(
                  labelText: 'Tu contraseña actual',
                  helperText: 'La pedimos para proteger tu cuenta.',
                ),
                validator: (v) => (v ?? '').isEmpty ? 'Escribe tu contraseña actual.' : null,
              ),
              if (_error != null) ...[
                const SizedBox(height: Tokens.espM),
                ErrorFormulario(texto: _error!),
              ],
              const SizedBox(height: Tokens.espL),
              FilledButton(
                key: const ValueKey('rec_enviar'),
                onPressed: _ocupado ? null : _enviarCorreo,
                child: Text(_ocupado ? 'Enviando…' : 'Enviarme un código'),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
