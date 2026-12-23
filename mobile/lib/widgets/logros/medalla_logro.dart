import 'package:flutter/material.dart';

import '../../theme/app_theme.dart';

/// Familias de insignias: cada una comparte color y estilo de icono.
enum FamiliaLogro { tiempo, estudio, aciertos, perfil, salon, estacional }

/// Familia de cada código del catálogo (`backend/src/catalog/badge-catalog.ts`).
/// Un código desconocido (backend más nuevo que la app) cae en `estudio`.
FamiliaLogro familiaLogro(String code) => switch (code) {
  'CONSTANCIA' ||
  'RACHA_SEMANAL' ||
  'A_TIEMPO' ||
  'MADRUGADOR' ||
  'MARATON' ||
  'DIA_PRODUCTIVO' ||
  'VETERANO' ||
  'DIAS_ACTIVOS' ||
  'IMPECABLE' ||
  'MANANERO' ||
  'REGRESO' ||
  'MAS_VALE_TARDE' => FamiliaLogro.tiempo,
  'ACIERTOS' ||
  'RACHA_ACIERTOS' ||
  'PROBANDO_PERFECCION' ||
  'RACHA_PERFECTA' ||
  'EN_ASCENSO' ||
  'SUPERACION' => FamiliaLogro.aciertos,
  'CARA_NUEVA' ||
  'CON_ESTILO' ||
  'VITRINA_LLENA' ||
  'TODO_UN_PERSONAJE' ||
  'CONTRASENA_RENOVADA' ||
  'CUENTA_SEGURA' ||
  'COLECCIONISTA' ||
  'PRIMER_PASO' => FamiliaLogro.perfil,
  'BIENVENIDO' || 'SALON_AL_CORRIENTE' || 'AL_DIA_CAMBIOS' => FamiliaLogro.salon,
  'FIESTAS' || 'FIN_DE_SEMANA' => FamiliaLogro.estacional,
  _ => FamiliaLogro.estudio,
};

/// Icono propio de cada insignia. Un código desconocido usa un trofeo.
IconData iconoLogro(String code) => switch (code) {
  // Constancia y tiempo
  'CONSTANCIA' => Icons.event_available,
  'RACHA_SEMANAL' => Icons.local_fire_department,
  'A_TIEMPO' => Icons.alarm_on,
  'MADRUGADOR' => Icons.wb_twilight,
  'MARATON' => Icons.directions_run,
  'DIA_PRODUCTIVO' => Icons.bolt,
  'VETERANO' => Icons.military_tech,
  'DIAS_ACTIVOS' => Icons.calendar_month,
  'IMPECABLE' => Icons.verified,
  'MANANERO' => Icons.wb_sunny,
  'REGRESO' => Icons.waving_hand,
  'MAS_VALE_TARDE' => Icons.hourglass_bottom,
  // Estudio
  'EXPLORADOR' => Icons.explore,
  'APRENDIZ' => Icons.school,
  'LECTOR' => Icons.menu_book,
  'ESTRENO_MATERIAL' => Icons.auto_stories,
  'TODOS_LOS_JUEGOS' => Icons.sports_esports,
  // Aciertos y superación
  'ACIERTOS' => Icons.gps_fixed,
  'RACHA_ACIERTOS' => Icons.auto_awesome,
  'PROBANDO_PERFECCION' => Icons.stars,
  'RACHA_PERFECTA' => Icons.workspace_premium,
  'EN_ASCENSO' => Icons.show_chart,
  'SUPERACION' => Icons.trending_up,
  // Perfil
  'PRIMER_PASO' => Icons.flag,
  'CARA_NUEVA' => Icons.face,
  'CON_ESTILO' => Icons.palette,
  'VITRINA_LLENA' => Icons.photo_library,
  'TODO_UN_PERSONAJE' => Icons.badge,
  'CONTRASENA_RENOVADA' => Icons.lock_reset,
  'CUENTA_SEGURA' => Icons.verified_user,
  'COLECCIONISTA' => Icons.collections_bookmark,
  // Salón
  'BIENVENIDO' => Icons.meeting_room,
  'SALON_AL_CORRIENTE' => Icons.fact_check,
  'AL_DIA_CAMBIOS' => Icons.notifications_active,
  // Estacional
  'FIESTAS' => Icons.card_giftcard,
  'FIN_DE_SEMANA' => Icons.weekend,
  _ => Icons.emoji_events,
};

/// Color de la medalla por familia, tomado de la paleta (así respeta oscuro, acento y alto contraste).
Color colorLogro(String code, Paleta p) => switch (familiaLogro(code)) {
  FamiliaLogro.tiempo => p.aviso,
  FamiliaLogro.estudio => p.primario,
  FamiliaLogro.aciertos => p.ok,
  FamiliaLogro.perfil => p.acento,
  FamiliaLogro.salon => p.primario,
  FamiliaLogro.estacional => p.aviso,
};

/// Nombre del acabado de cada nivel (el texto lo dice, no solo el color del aro).
String nombreNivel(int nivel) => switch (nivel) {
  <= 1 => 'Bronce',
  2 => 'Plata',
  3 => 'Oro',
  4 => 'Platino',
  _ => 'Diamante',
};

Color _colorAro(int nivel) => switch (nivel) {
  <= 1 => const Color(0xFFB87333),
  2 => const Color(0xFF9AA5B1),
  3 => const Color(0xFFE0A100),
  4 => const Color(0xFF3FB6C8),
  _ => const Color(0xFF8E6CFF),
};

/// Medalla de una insignia. Ganada: a color con aro y marca de «lista». Por ganar: gris suave con
/// candado. Si tiene varios niveles (`maxNivel` > 1) y está ganada, el aro cambia de acabado
/// (bronce, plata, oro, platino, diamante), se hace más grueso y lleva el numeral del nivel en una
/// insignia redonda arriba: el nivel se distingue por forma y por número, no solo por color.
class MedallaLogro extends StatelessWidget {
  const MedallaLogro({
    super.key,
    required this.code,
    required this.ganada,
    this.tamano = 72,
    this.paleta,
    this.nivel = 1,
    this.maxNivel = 1,
  });
  final String code;
  final bool ganada;
  final double tamano;

  /// Paleta fija (la tarjeta para compartir); si es null usa la del tema.
  final Paleta? paleta;

  /// Nivel alcanzado (se acota a 1..`maxNivel`). Solo se nota si `maxNivel` > 1.
  final int nivel;

  /// Cuántos niveles tiene la insignia (1 = se gana una vez, sin numeral).
  final int maxNivel;

  @override
  Widget build(BuildContext context) {
    final p = paleta ?? AppTheme.paleta(context);
    final color = colorLogro(code, p);
    final sobre = ThemeData.estimateBrightnessForColor(color) == Brightness.dark
        ? Colors.white
        : Colors.black;
    final tope = maxNivel < 1 ? 1 : maxNivel;
    final nv = nivel.clamp(1, tope);
    final conNiveles = ganada && tope > 1;
    final aro = conNiveles ? _colorAro(nv) : p.superficie;
    final grosor = tamano * (conNiveles ? 0.05 + 0.012 * nv : 0.06);
    final chico = tamano * 0.3;
    final tamNum = tamano * 0.32;
    return ExcludeSemantics(
      child: SizedBox(
        width: tamano,
        height: tamano,
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            Positioned.fill(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: ganada ? color : p.superficieSuave,
                  border: Border.all(
                    color: ganada ? aro : p.borde,
                    width: grosor,
                  ),
                  boxShadow: ganada
                      ? [
                          BoxShadow(
                            color: color.withValues(alpha: 0.35),
                            blurRadius: tamano * 0.18,
                          ),
                        ]
                      : null,
                ),
                child: Icon(
                  iconoLogro(code),
                  size: tamano * 0.5,
                  color: ganada ? sobre : p.textoSuave.withValues(alpha: 0.55),
                ),
              ),
            ),
            if (conNiveles && nv >= 3)
              // Segundo aro interior desde el nivel 3: se ve aunque no se distingan los colores.
              Positioned.fill(
                child: Padding(
                  padding: EdgeInsets.all(grosor + tamano * 0.03),
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: sobre.withValues(alpha: 0.55),
                        width: tamano * 0.015 + 0.5,
                      ),
                    ),
                  ),
                ),
              ),
            Positioned(
              right: -chico * 0.1,
              bottom: -chico * 0.1,
              child: Container(
                width: chico,
                height: chico,
                decoration: BoxDecoration(
                  color: ganada ? p.ok : p.superficie,
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: ganada ? p.superficie : p.borde,
                    width: 2,
                  ),
                ),
                child: Icon(
                  ganada ? Icons.check : Icons.lock_outline,
                  size: chico * 0.65,
                  color: ganada ? Colors.white : p.textoSuave,
                ),
              ),
            ),
            if (conNiveles)
              Positioned(
                left: -tamNum * 0.15,
                top: -tamNum * 0.15,
                child: Container(
                  key: ValueKey('nivel_$nv'),
                  width: tamNum,
                  height: tamNum,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: p.superficie,
                    shape: BoxShape.circle,
                    border: Border.all(color: _colorAro(nv), width: 2),
                  ),
                  child: Text(
                    '$nv',
                    style: TextStyle(
                      fontSize: tamNum * 0.6,
                      height: 1,
                      fontWeight: FontWeight.w800,
                      color: p.texto,
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
