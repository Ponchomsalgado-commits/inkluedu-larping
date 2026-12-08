import 'package:flutter/material.dart';

import '../../theme/app_theme.dart';
import '../../widgets/presionable.dart';

/// Abre una pantalla de «Yo» (siempre con flecha de volver visible).
Future<T?> irA<T>(BuildContext context, Widget pantalla) =>
    Navigator.of(context).push<T>(MaterialPageRoute(builder: (_) => pantalla));

/// Pantalla corta de «Yo»: barra con título y volver, y contenido con aire.
class PantallaYo extends StatelessWidget {
  const PantallaYo({
    super.key,
    required this.titulo,
    required this.hijos,
    this.intro,
  });
  final String titulo;

  /// Frase corta que explica la decisión de la pantalla.
  final String? intro;
  final List<Widget> hijos;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(titulo)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          Tokens.espL,
          Tokens.espS,
          Tokens.espL,
          Tokens.espXxl,
        ),
        children: [
          if (intro != null) ...[
            Text(intro!, style: t.textTheme.bodyLarge),
            const SizedBox(height: Tokens.espL),
          ],
          ...hijos,
        ],
      ),
    );
  }
}

/// Icono redondo con el color del tema.
class IconoRedondo extends StatelessWidget {
  const IconoRedondo(this.icono, {super.key, this.tamano = 44});
  final IconData icono;
  final double tamano;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    return ExcludeSemantics(
      child: Container(
        width: tamano,
        height: tamano,
        decoration: BoxDecoration(
          color: p.primarioSuave,
          shape: BoxShape.circle,
        ),
        child: Icon(icono, size: tamano * 0.55, color: p.primario),
      ),
    );
  }
}

/// Tarjeta grande del hub «Yo»: icono, título y una línea de resumen.
class TarjetaApartado extends StatelessWidget {
  const TarjetaApartado({
    super.key,
    required this.icono,
    required this.titulo,
    required this.resumen,
    required this.alTocar,
  });
  final IconData icono;
  final String titulo;
  final String resumen;
  final VoidCallback alTocar;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    return Semantics(
      button: true,
      label: '$titulo. $resumen',
      child: ExcludeSemantics(
        child: Presionable(
          child: Card(
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: alTocar,
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 88),
                child: Padding(
                  padding: const EdgeInsets.all(Tokens.espL),
                  child: Row(
                    children: [
                      IconoRedondo(icono, tamano: 56),
                      const SizedBox(width: Tokens.espL),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(titulo, style: t.textTheme.titleLarge),
                            const SizedBox(height: Tokens.espXs),
                            Text(resumen, style: t.textTheme.bodyMedium),
                          ],
                        ),
                      ),
                      Icon(Icons.chevron_right, color: p.textoSuave, size: 28),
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

/// Fila de una lista de menús: icono + etiqueta + valor actual + flecha (≥ 52 px).
class FilaMenu extends StatelessWidget {
  const FilaMenu({
    super.key,
    required this.icono,
    required this.etiqueta,
    required this.alTocar,
    this.valor,
    this.destructiva = false,
  });
  final IconData icono;
  final String etiqueta;
  final String? valor;
  final bool destructiva;
  final VoidCallback alTocar;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    return Padding(
      padding: const EdgeInsets.only(bottom: Tokens.espM),
      child: Semantics(
        button: true,
        label: valor == null ? etiqueta : '$etiqueta, $valor',
        child: ExcludeSemantics(
          child: Presionable(
            child: Card(
              clipBehavior: Clip.antiAlias,
              child: InkWell(
                onTap: alTocar,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 64),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: Tokens.espL,
                      vertical: Tokens.espM,
                    ),
                    child: Row(
                      children: [
                        IconoRedondo(icono),
                        const SizedBox(width: Tokens.espL),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                etiqueta,
                                style: t.textTheme.titleMedium?.copyWith(
                                  color: destructiva ? p.error : null,
                                ),
                              ),
                              if (valor != null)
                                Text(valor!, style: t.textTheme.bodySmall),
                            ],
                          ),
                        ),
                        Icon(Icons.chevron_right, color: p.textoSuave),
                      ],
                    ),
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

/// Opción de una lista de elección única (letra, fuente, color, modo…).
class OpcionTile extends StatelessWidget {
  const OpcionTile({
    super.key,
    required this.etiqueta,
    required this.elegida,
    required this.alElegir,
    this.detalle,
    this.leading,
    this.estiloEtiqueta,
  });
  final String etiqueta;
  final String? detalle;
  final bool elegida;
  final VoidCallback alElegir;
  final Widget? leading;
  final TextStyle? estiloEtiqueta;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    final contraste = p.borde == Paleta.alto.borde;
    return Padding(
      padding: const EdgeInsets.only(bottom: Tokens.espM),
      child: Semantics(
        button: true,
        selected: elegida,
        inMutuallyExclusiveGroup: true,
        label: detalle == null ? etiqueta : '$etiqueta. $detalle',
        child: ExcludeSemantics(
          child: Presionable(
            child: Material(
              color: elegida ? p.primarioSuave : p.superficie,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(Tokens.radioLg),
                side: BorderSide(
                  color: elegida ? p.primario : p.borde,
                  width: elegida ? 3 : (contraste ? 2 : 1),
                ),
              ),
              clipBehavior: Clip.antiAlias,
              child: InkWell(
                onTap: alElegir,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 64),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: Tokens.espL,
                      vertical: Tokens.espM,
                    ),
                    child: Row(
                      children: [
                        if (leading != null) ...[
                          leading!,
                          const SizedBox(width: Tokens.espL),
                        ],
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                etiqueta,
                                style:
                                    estiloEtiqueta ?? t.textTheme.titleMedium,
                              ),
                              if (detalle != null)
                                Text(detalle!, style: t.textTheme.bodyMedium),
                            ],
                          ),
                        ),
                        const SizedBox(width: Tokens.espM),
                        Icon(
                          elegida ? Icons.check_circle : Icons.circle_outlined,
                          color: elegida ? p.primario : p.textoSuave,
                          size: 28,
                        ),
                      ],
                    ),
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

/// Vista previa de lo que cambia (botones, chip y tarjeta con el tema vivo).
class VistaPrevia extends StatelessWidget {
  const VistaPrevia({super.key});

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(Tokens.espL),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Vista previa', style: t.textTheme.bodySmall),
            const SizedBox(height: Tokens.espS),
            Text('Así se ve InkluEdu', style: t.textTheme.titleLarge),
            const SizedBox(height: Tokens.espXs),
            Text(
              'Leer con calma, una cosa a la vez. Tú decides cómo se ve.',
              style: t.textTheme.bodyMedium,
            ),
            const SizedBox(height: Tokens.espM),
            Wrap(
              spacing: Tokens.espM,
              runSpacing: Tokens.espM,
              children: [
                FilledButton(onPressed: () {}, child: const Text('Empezar')),
                OutlinedButton(onPressed: () {}, child: const Text('Después')),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// Pantalla de una sola decisión sí/no.
class PantallaInterruptor extends StatelessWidget {
  const PantallaInterruptor({
    super.key,
    required this.titulo,
    required this.intro,
    required this.etiqueta,
    required this.detalle,
    required this.valor,
    required this.alCambiar,
    this.extra = const [],
  });
  final String titulo;
  final String intro;
  final String etiqueta;
  final String detalle;
  final bool Function() valor;
  final void Function(bool) alCambiar;
  final List<Widget> extra;

  @override
  Widget build(BuildContext context) => _Interruptor(this);
}

class _Interruptor extends StatefulWidget {
  const _Interruptor(this.p);
  final PantallaInterruptor p;

  @override
  State<_Interruptor> createState() => _InterruptorState();
}

class _InterruptorState extends State<_Interruptor> {
  @override
  Widget build(BuildContext context) {
    final p = widget.p;
    return PantallaYo(
      titulo: p.titulo,
      intro: p.intro,
      hijos: [
        Card(
          child: SwitchListTile(
            contentPadding: const EdgeInsets.symmetric(
              horizontal: Tokens.espL,
              vertical: Tokens.espXs,
            ),
            title: Text(p.etiqueta),
            subtitle: Text(p.detalle),
            value: p.valor(),
            onChanged: (v) {
              p.alCambiar(v);
              setState(() {});
            },
          ),
        ),
        const SizedBox(height: Tokens.espL),
        ...p.extra,
      ],
    );
  }
}
