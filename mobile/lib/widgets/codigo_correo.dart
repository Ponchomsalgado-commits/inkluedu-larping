import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Campo del código de 6 dígitos que llega por correo. Acepta pegar «123 456» o «123-456»:
/// solo conserva los dígitos y recorta a 6.
class CampoCodigo extends StatelessWidget {
  const CampoCodigo({
    super.key,
    required this.controller,
    this.etiqueta = 'Código de 6 dígitos',
    required this.errorDe,
    this.alCompletar,
    this.accion = TextInputAction.next,
  });
  final TextEditingController controller;
  final String etiqueta;

  /// Error del servidor a mostrar en el campo (p. ej. código incorrecto); `null` si no hay.
  final String? Function() errorDe;
  final VoidCallback? alCompletar;
  final TextInputAction accion;

  @override
  Widget build(BuildContext context) {
    return TextFormField(
      controller: controller,
      keyboardType: TextInputType.number,
      textInputAction: accion,
      autofillHints: const [AutofillHints.oneTimeCode],
      enableSuggestions: false,
      autocorrect: false,
      maxLength: 6,
      style: Theme.of(context).textTheme.headlineSmall?.copyWith(letterSpacing: 6),
      inputFormatters: [
        FilteringTextInputFormatter.digitsOnly,
        LengthLimitingTextInputFormatter(6),
      ],
      decoration: InputDecoration(labelText: etiqueta, counterText: ''),
      validator: (v) {
        if ((v ?? '').length != 6) return 'Escribe los 6 dígitos del código.';
        // Se lee en el momento de validar (no el valor del último redibujado): la pantalla lo borra justo
        // antes de reintentar, y un error viejo no debe impedir enviar el código bueno.
        return errorDe();
      },
      onFieldSubmitted: (_) => alCompletar?.call(),
    );
  }
}

/// Botón «Reenviar código» con cuenta regresiva (evita el doble toque y el spam).
class ReenviarConCuenta extends StatefulWidget {
  const ReenviarConCuenta({
    super.key,
    required this.alReenviar,
    this.segundos = 30,
  });

  /// Debe lanzar si falla; en ese caso no se reinicia la cuenta.
  final Future<void> Function() alReenviar;
  final int segundos;

  @override
  State<ReenviarConCuenta> createState() => _ReenviarConCuentaState();
}

class _ReenviarConCuentaState extends State<ReenviarConCuenta> {
  Timer? _timer;
  late int _faltan = widget.segundos;
  bool _enviando = false;

  @override
  void initState() {
    super.initState();
    _arrancar();
  }

  void _arrancar() {
    _timer?.cancel();
    _faltan = widget.segundos;
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) return;
      setState(() => _faltan = _faltan > 0 ? _faltan - 1 : 0);
      if (_faltan == 0) t.cancel();
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _pulsar() async {
    if (_enviando || _faltan > 0) return; // el doble toque no reenvía dos veces
    setState(() => _enviando = true);
    try {
      await widget.alReenviar();
      if (mounted) _arrancar();
    } catch (_) {
      // El llamador ya mostró el mensaje; se puede reintentar de inmediato.
    }
    if (mounted) setState(() => _enviando = false);
  }

  @override
  Widget build(BuildContext context) {
    final espera = _faltan > 0;
    return TextButton(
      key: const ValueKey('reenviar_codigo'),
      onPressed: (espera || _enviando) ? null : _pulsar,
      child: Text(espera ? 'Reenviar código en $_faltan s' : 'Reenviar código'),
    );
  }
}
