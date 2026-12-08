import 'package:flutter/material.dart';

import '../core/api_error.dart';
import '../services/servicios.dart';

class UnirmeSalonScreen extends StatefulWidget {
  const UnirmeSalonScreen({super.key});

  @override
  State<UnirmeSalonScreen> createState() => _UnirmeSalonScreenState();
}

class _UnirmeSalonScreenState extends State<UnirmeSalonScreen> {
  final _form = GlobalKey<FormState>();
  final _codigo = TextEditingController();
  bool _cargando = false;
  String? _error;

  @override
  void dispose() {
    _codigo.dispose();
    super.dispose();
  }

  Future<void> _unir() async {
    if (!_form.currentState!.validate()) return;
    setState(() {
      _cargando = true;
      _error = null;
    });
    try {
      await Servicios.I.salones.unirse(_codigo.text);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('¡Te uniste al salón!')));
      Navigator.pop(context, true);
      return;
    } catch (e) {
      _error = ApiError.mensaje(
        e,
        porStatus: {
          400: 'Revisa el código e inténtalo de nuevo.',
          404: 'No encontramos ese código. Revísalo con tu profesor.',
          409: 'Ese salón no puede recibir más alumnos.',
        },
      );
    }
    if (mounted) setState(() => _cargando = false);
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Unirme a un salón')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Form(
            key: _form,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Escribe el código que te dio tu profesor.',
                  style: t.textTheme.titleMedium,
                ),
                const SizedBox(height: 16),
                TextFormField(
                  controller: _codigo,
                  textCapitalization: TextCapitalization.characters,
                  autocorrect: false,
                  maxLength: 8,
                  style: const TextStyle(fontSize: 24, letterSpacing: 4),
                  onFieldSubmitted: (_) => _unir(),
                  decoration: const InputDecoration(
                    labelText: 'Código del salón',
                  ),
                  validator: (v) => (v == null || v.trim().length < 4)
                      ? 'Escribe el código del salón'
                      : null,
                ),
                if (_error != null)
                  Semantics(
                    liveRegion: true,
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Text(
                        _error!,
                        style: TextStyle(
                          color: t.colorScheme.error,
                          fontSize: 16,
                        ),
                      ),
                    ),
                  ),
                FilledButton(
                  onPressed: _cargando ? null : _unir,
                  child: _cargando
                      ? const SizedBox(
                          height: 24,
                          width: 24,
                          child: CircularProgressIndicator(strokeWidth: 3),
                        )
                      : const Text('Unirme'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
