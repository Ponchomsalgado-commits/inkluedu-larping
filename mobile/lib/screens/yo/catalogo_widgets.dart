import 'dart:ui' show PathMetric;

import 'package:flutter/material.dart';

import '../../services/api_services.dart';
import '../../theme/app_theme.dart';
import '../../widgets/avatar_perfil.dart';
import '../../widgets/banner_perfil.dart';
import '../../widgets/presionable.dart';

class CuadriculaCatalogo extends StatelessWidget {
  const CuadriculaCatalogo({
    super.key,
    required this.columnas,
    required this.proporcion,
    required this.items,
    required this.construir,
  });
  final int columnas;
  final double proporcion;
  final List<ItemCatalogo> items;
  final Widget Function(ItemCatalogo) construir;

  @override
  Widget build(BuildContext context) => GridView.builder(
    gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
      crossAxisCount: columnas,
      childAspectRatio: proporcion,
      mainAxisSpacing: Tokens.espM,
      crossAxisSpacing: Tokens.espM,
    ),
    shrinkWrap: true,
    physics: const NeverScrollableScrollPhysics(),
    itemCount: items.length,
    itemBuilder: (context, i) => construir(items[i]),
  );
}

/// Un espacio del catálogo: elegible, elegido (borde grueso + marca) o vacío (discontinuo).
class CeldaCatalogo extends StatelessWidget {
  const CeldaCatalogo({
    super.key,
    required this.item,
    required this.nombre,
    required this.circular,
    required this.elegido,
    required this.alElegir,
  });
  final ItemCatalogo item;
  final String nombre;
  final bool circular;
  final bool elegido;
  final VoidCallback alElegir;

  @override
  Widget build(BuildContext context) {
    final p = AppTheme.paleta(context);
    final n = item.numero;
    final radio = BorderRadius.circular(
      circular ? Tokens.radioPill : Tokens.radioMd,
    );
    final etiqueta = item.available
        ? '$nombre $n${elegido ? ', elegida' : ''}'
        : '$nombre $n, espacio vacío';

    final numero = Text(
      '$n',
      style: TextStyle(
        color: p.textoSuave,
        fontSize: Tokens.tamChico,
        fontWeight: FontWeight.w700,
      ),
    );

    Widget contenido;
    if (!item.available) {
      contenido = CustomPaint(
        foregroundPainter: _BordeDiscontinuo(
          color: p.borde,
          circular: circular,
        ),
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: p.superficieSuave,
            borderRadius: radio,
          ),
          child: Center(child: numero),
        ),
      );
    } else {
      contenido = Stack(
        fit: StackFit.expand,
        children: [
          Padding(
            padding: EdgeInsets.all(elegido ? 4 : 0),
            child: LayoutBuilder(
              builder: (context, c) => circular
                  ? AvatarPerfil(
                      avatarId: item.id,
                      nombre: '$n',
                      tamano: c.biggest.shortestSide,
                      version: item.version,
                    )
                  : BannerPerfil(
                      bannerId: item.id,
                      alto: c.maxHeight,
                      version: item.version,
                      radio: elegido ? Tokens.radioMd - 4 : Tokens.radioMd,
                    ),
            ),
          ),
          DecoratedBox(
            decoration: BoxDecoration(
              borderRadius: radio,
              border: Border.all(
                color: elegido ? p.primario : p.borde,
                width: elegido ? 4 : 1.5,
              ),
            ),
          ),
          if (elegido)
            Positioned(
              right: 2,
              bottom: 2,
              child: Container(
                decoration: BoxDecoration(
                  color: p.fondo,
                  shape: BoxShape.circle,
                ),
                child: Icon(Icons.check_circle, color: p.primario, size: 24),
              ),
            ),
        ],
      );
    }

    return Semantics(
      button: item.available,
      enabled: item.available,
      selected: elegido,
      label: etiqueta,
      child: ExcludeSemantics(
        child: ConstrainedBox(
          constraints: const BoxConstraints(
            minWidth: Tokens.objetivoTactil,
            minHeight: Tokens.objetivoTactil,
          ),
          child: Presionable(
            child: InkWell(
              key: ValueKey('perfil_${item.id}'),
              customBorder: RoundedRectangleBorder(borderRadius: radio),
              onTap: item.available ? alElegir : null,
              child: contenido,
            ),
          ),
        ),
      ),
    );
  }
}

class _BordeDiscontinuo extends CustomPainter {
  _BordeDiscontinuo({required this.color, required this.circular});
  final Color color;
  final bool circular;

  @override
  void paint(Canvas canvas, Size size) {
    final r = Offset.zero & size;
    final base = Path()
      ..addRRect(
        circular
            ? RRect.fromRectAndRadius(r, Radius.circular(size.shortestSide / 2))
            : RRect.fromRectAndRadius(r, const Radius.circular(Tokens.radioMd)),
      );
    final pintura = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2;
    for (final PathMetric m in base.computeMetrics()) {
      var d = 0.0;
      while (d < m.length) {
        canvas.drawPath(m.extractPath(d, d + 6), pintura);
        d += 11;
      }
    }
  }

  @override
  bool shouldRepaint(_BordeDiscontinuo o) =>
      o.color != color || o.circular != circular;
}
