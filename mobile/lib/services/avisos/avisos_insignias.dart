import 'dart:async';
import 'dart:convert';

import 'package:hive_ce/hive.dart';

import '../../core/api_client.dart';
import '../../core/env.dart';
import 'controlador_avisos.dart';

/// Una insignia ganada, tal como llega de `GET /students/me/badges/all`.
/// `level` aún no existe en el backend (ticket B): es opcional.
class InsigniaGanada {
  const InsigniaGanada({required this.code, required this.name, this.level});
  final String code;
  final String name;
  final int? level;

  /// Nivel comparable (sin nivel = 1).
  int get nivel => level ?? 1;
}

/// Un cambio detectado: insignia nueva o subida de nivel.
class CambioInsignia {
  const CambioInsignia(this.insignia, {required this.subioNivel});
  final InsigniaGanada insignia;
  final bool subioNivel;
  String get clave => '${insignia.code}:${insignia.nivel}';
}

/// Resultado de comparar contra la base guardada.
class ComparacionInsignias {
  const ComparacionInsignias({
    required this.cambios,
    required this.base,
    required this.primeraVez,
  });
  final List<CambioInsignia> cambios;

  /// Base nueva (código -> nivel) con todo lo ganado ahora.
  final Map<String, int> base;
  final bool primeraVez;
}

/// Compara lo ganado con la base guardada. Código puro.
/// [baseGuardada] == null significa «nunca se comparó»: solo fija la base.
ComparacionInsignias compararInsignias(
  List<InsigniaGanada> ganadas,
  Map<String, int>? baseGuardada,
) {
  final nueva = {for (final g in ganadas) g.code: g.nivel};
  if (baseGuardada == null) {
    return ComparacionInsignias(cambios: const [], base: nueva, primeraVez: true);
  }
  final cambios = <CambioInsignia>[];
  for (final g in ganadas) {
    final antes = baseGuardada[g.code];
    if (antes == null) {
      cambios.add(CambioInsignia(g, subioNivel: false));
    } else if (g.nivel > antes) {
      cambios.add(CambioInsignia(g, subioNivel: true));
    }
  }
  return ComparacionInsignias(cambios: cambios, base: nueva, primeraVez: false);
}

/// Aviso «logro desbloqueado». Agrupa varias insignias en una sola tarjeta.
class AvisoInsignias extends AvisoApp {
  AvisoInsignias(this.cambios, {this.alConfirmar});
  final List<CambioInsignia> cambios;

  /// Se llama al mostrarse (así la base se actualiza solo con lo que se vio).
  final void Function(List<CambioInsignia> cambios)? alConfirmar;

  @override
  String get clave => 'insignias';

  bool get soloSubidas => cambios.every((c) => c.subioNivel);

  @override
  String get titulo {
    if (cambios.length == 1) {
      return cambios.first.subioNivel ? '¡Subiste de nivel!' : '¡Insignia ganada!';
    }
    return soloSubidas
        ? '¡Subiste ${cambios.length} niveles!'
        : '¡Ganaste ${cambios.length} insignias!';
  }

  @override
  String get mensaje {
    if (cambios.length == 1) {
      final i = cambios.first.insignia;
      final nivel = cambios.first.subioNivel && i.level != null
          ? ' · nivel ${i.nivel}'
          : '';
      return '${i.name}$nivel';
    }
    return cambios.map((c) => c.insignia.name).join(', ');
  }

  @override
  AvisoApp? combinar(AvisoApp nuevo) {
    if (nuevo is! AvisoInsignias) return null;
    final porClave = <String, CambioInsignia>{
      for (final c in cambios) c.insignia.code: c,
    };
    for (final c in nuevo.cambios) {
      final previo = porClave[c.insignia.code];
      if (previo == null || c.insignia.nivel > previo.insignia.nivel) {
        porClave[c.insignia.code] = c;
      }
    }
    return AvisoInsignias(
      porClave.values.toList(),
      alConfirmar: (todos) {
        alConfirmar?.call(todos);
        nuevo.alConfirmar?.call(todos);
      },
    );
  }

  @override
  void alMostrar() => alConfirmar?.call(cambios);
}

/// Detecta insignias nuevas y las encola como avisos.
class AvisosInsignias {
  AvisosInsignias({
    required this.api,
    required Box caja,
    required this.controlador,
    required this.activo,
    this.esperar = _esperarReal,
    this.reintentoTras = const Duration(seconds: 3),
  }) : _caja = caja; // ignore: prefer_initializing_formals

  final ApiClient api;
  final Box _caja;
  final ControladorAvisos controlador;

  /// Lee el interruptor `avisoInsignia` en el momento de revisar.
  final bool Function() activo;
  final Future<void> Function(Duration) esperar;
  final Duration reintentoTras;

  /// Cambios ya encolados o mostrados en esta ejecución (evita duplicar).
  final Set<String> _enCurso = {};

  static Future<void> _esperarReal(Duration d) => Future.delayed(d);

  String _clave(String usuarioId) => 'insignias_ganadas_$usuarioId';

  Map<String, int>? baseDe(String usuarioId) {
    final raw = _caja.get(_clave(usuarioId));
    if (raw is! String) return null;
    try {
      return {
        for (final e in (jsonDecode(raw) as Map).entries)
          e.key.toString(): (e.value as num).toInt(),
      };
    } catch (_) {
      return null;
    }
  }

  Future<void> _guardarBase(String usuarioId, Map<String, int> base) =>
      _caja.put(_clave(usuarioId), jsonEncode(base));

  Future<List<InsigniaGanada>> _consultar() async {
    final res = await api.dio.get('$apiPrefix/students/me/badges/all');
    final lista = <InsigniaGanada>[];
    for (final e in res.data as List) {
      final m = Map<String, dynamic>.from(e as Map);
      if (m['earned'] != true) continue;
      lista.add(
        InsigniaGanada(
          code: (m['code'] ?? '').toString(),
          name: (m['name'] ?? '').toString(),
          level: (m['level'] as num?)?.toInt(),
        ),
      );
    }
    return lista;
  }

  /// Consulta y compara. Con [reintentar] vuelve a mirar una vez a los ~3 s
  /// (el servidor otorga las insignias de forma asíncrona tras la entrega).
  /// Nunca lanza.
  Future<void> revisar(String usuarioId, {bool reintentar = false}) async {
    await _revisarUna(usuarioId);
    if (reintentar) {
      await esperar(reintentoTras);
      await _revisarUna(usuarioId);
    }
  }

  Future<void> _revisarUna(String usuarioId) async {
    final List<InsigniaGanada> ganadas;
    try {
      ganadas = await _consultar();
    } catch (_) {
      return; // sin red o error del servidor: no avisa y se reintenta luego
    }
    final base = baseDe(usuarioId);
    final cmp = compararInsignias(ganadas, base);
    if (cmp.primeraVez) {
      await _guardarBase(usuarioId, cmp.base);
      return;
    }
    if (!activo()) {
      // Interruptor apagado: se gana igual, solo no se anuncia. La base avanza
      // para que al encenderlo no salgan avisos viejos de golpe.
      await _guardarBase(usuarioId, cmp.base);
      return;
    }
    final nuevos = [
      for (final c in cmp.cambios)
        if (_enCurso.add('$usuarioId:${c.clave}')) c,
    ];
    if (nuevos.isEmpty) return;
    controlador.encolar(
      AvisoInsignias(
        nuevos,
        alConfirmar: (mostrados) {
          // Se marca como visto en el momento de mostrarse.
          final actual = baseDe(usuarioId) ?? {};
          for (final c in mostrados) {
            actual[c.insignia.code] = c.insignia.nivel;
          }
          unawaited(_guardarBase(usuarioId, actual));
        },
      ),
    );
  }
}
