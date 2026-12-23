import 'package:dio/dio.dart';
import 'package:flutter/material.dart';

import '../core/api_error.dart';
import '../models/asignacion.dart';
import '../services/servicios.dart';
import '../theme/app_theme.dart';
import 'avatar_perfil.dart';
import 'banner_perfil.dart';
import 'logros/medalla_logro.dart';

/// Evita abrir dos hojas con un doble toque. Se libera al cerrarse la hoja o al destruirse su
/// widget (por ejemplo, si la sesión se cierra con la hoja abierta y el `Future` nunca termina).
bool _abierta = false;

/// Abre la hoja con el perfil de un compañero. Ignora un segundo toque mientras haya una abierta.
Future<void> mostrarHojaCompanero(
  BuildContext context, {
  required String salonId,
  required CompaneroSalon companero,
}) async {
  if (_abierta) return;
  _abierta = true;
  try {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      useSafeArea: true,
      builder: (_) => HojaCompanero(salonId: salonId, companero: companero),
    );
  } finally {
    _abierta = false;
  }
}

/// Perfil de un compañero en una hoja sencilla: banner, foto, nombre (con inicial del apellido),
/// insignias de su vitrina y en cuántos salones coinciden. Sin correo ni notas.
class HojaCompanero extends StatefulWidget {
  const HojaCompanero({
    super.key,
    required this.salonId,
    required this.companero,
  });
  final String salonId;
  final CompaneroSalon companero;

  @override
  State<HojaCompanero> createState() => _HojaCompaneroState();
}

class _HojaCompaneroState extends State<HojaCompanero> {
  late Future<PerfilCompanero> _f;

  @override
  void initState() {
    super.initState();
    _f = _cargar();
  }

  @override
  void dispose() {
    _abierta = false;
    super.dispose();
  }

  Future<PerfilCompanero> _cargar() => Servicios.I.salones.perfilCompanero(
    widget.salonId,
    widget.companero.studentId,
  );

  void _reintentar() {
    final nuevo = _cargar();
    setState(() {
      _f = nuevo;
    });
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<PerfilCompanero>(
      future: _f,
      builder: (context, snap) {
        final Widget cuerpo;
        if (snap.connectionState != ConnectionState.done) {
          cuerpo = const _Cargando();
        } else if (snap.hasError) {
          final e = snap.error;
          final yaNoEsta = e is DioException && e.response?.statusCode == 404;
          cuerpo = _Error(
            titulo: yaNoEsta
                ? 'Ya no está en este salón'
                : 'No pudimos cargar el perfil',
            mensaje: yaNoEsta
                ? 'Esta persona salió del salón.'
                : ApiError.mensaje(e!),
            alReintentar: yaNoEsta ? null : _reintentar,
          );
        } else {
          cuerpo = _Contenido(perfil: snap.data!, esYo: widget.companero.isMe);
        }
        return SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(
            Tokens.espL,
            0,
            Tokens.espL,
            Tokens.espXl,
          ),
          child: cuerpo,
        );
      },
    );
  }
}

class _Cargando extends StatelessWidget {
  const _Cargando();
  @override
  Widget build(BuildContext context) => SizedBox(
    height: 220,
    child: Center(
      child: Semantics(
        label: 'Cargando perfil',
        liveRegion: true,
        child: const CircularProgressIndicator(),
      ),
    ),
  );
}

class _Error extends StatelessWidget {
  const _Error({
    required this.titulo,
    required this.mensaje,
    this.alReintentar,
  });
  final String titulo;
  final String mensaje;
  final VoidCallback? alReintentar;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: Tokens.espXl),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const ExcludeSemantics(
            child: Icon(Icons.person_off_outlined, size: 48),
          ),
          const SizedBox(height: Tokens.espM),
          Semantics(
            header: true,
            liveRegion: true,
            child: Text(
              titulo,
              style: t.textTheme.titleMedium,
              textAlign: TextAlign.center,
            ),
          ),
          const SizedBox(height: Tokens.espS),
          Text(mensaje, textAlign: TextAlign.center),
          const SizedBox(height: Tokens.espL),
          if (alReintentar != null)
            FilledButton(
              key: const ValueKey('reintentar_perfil'),
              onPressed: alReintentar,
              child: const Text('Reintentar'),
            )
          else
            FilledButton(
              key: const ValueKey('cerrar_perfil'),
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('Cerrar'),
            ),
        ],
      ),
    );
  }
}

String textoSalonesEnComun(int n) =>
    n == 1 ? 'Coinciden en 1 salón' : 'Coinciden en $n salones';

class _Contenido extends StatelessWidget {
  const _Contenido({required this.perfil, required this.esYo});
  final PerfilCompanero perfil;
  final bool esYo;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final p = AppTheme.paleta(context);
    const alturaBanner = 110.0;
    const avatar = 84.0;
    final nombre = esYo ? '${perfil.nombreCorto} (tú)' : perfil.nombreCorto;
    final comunes = textoSalonesEnComun(perfil.sharedClassrooms);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          height: alturaBanner + avatar / 2,
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              BannerPerfil(bannerId: perfil.bannerId, alto: alturaBanner),
              Positioned(
                left: Tokens.espL,
                bottom: 0,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(color: p.superficie, width: 4),
                  ),
                  child: AvatarPerfil(
                    avatarId: perfil.avatarId,
                    nombre: perfil.name,
                    tamano: avatar,
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: Tokens.espM),
        Semantics(
          header: true,
          child: Text(
            nombre,
            key: const ValueKey('perfil_nombre'),
            style: t.textTheme.headlineSmall?.copyWith(
              fontWeight: FontWeight.w800,
            ),
          ),
        ),
        const SizedBox(height: Tokens.espXs),
        Row(
          children: [
            ExcludeSemantics(
              child: Icon(Icons.groups_outlined, size: 20, color: p.textoSuave),
            ),
            const SizedBox(width: Tokens.espS),
            Expanded(
              child: Text(
                comunes,
                key: const ValueKey('perfil_salones'),
                style: t.textTheme.bodyMedium?.copyWith(color: p.textoSuave),
              ),
            ),
          ],
        ),
        const SizedBox(height: Tokens.espL),
        Text('Insignias', style: t.textTheme.titleMedium),
        const SizedBox(height: Tokens.espS),
        if (perfil.showcase.isEmpty)
          Text(
            esYo
                ? 'Todavía no elegiste insignias para presumir.'
                : 'Todavía no eligió insignias para presumir.',
            key: const ValueKey('perfil_sin_insignias'),
            style: t.textTheme.bodyMedium?.copyWith(color: p.textoSuave),
          )
        else
          Wrap(
            spacing: Tokens.espL,
            runSpacing: Tokens.espM,
            children: [
              for (final b in perfil.showcase)
                SizedBox(
                  width: 84,
                  child: Semantics(
                    container: true,
                    label: b.maxLevel > 1 ? 'Insignia ${b.name}, nivel ${b.level} de ${b.maxLevel}' : 'Insignia ${b.name}',
                    child: ExcludeSemantics(
                      child: Column(
                        key: ValueKey('perfil_insignia_${b.code}'),
                        children: [
                          MedallaLogro(
                            code: b.code,
                            ganada: true,
                            tamano: 56,
                            nivel: b.level,
                            maxNivel: b.maxLevel,
                          ),
                          const SizedBox(height: Tokens.espXs),
                          Text(
                            b.name,
                            textAlign: TextAlign.center,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: t.textTheme.bodySmall,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
            ],
          ),
      ],
    );
  }
}
