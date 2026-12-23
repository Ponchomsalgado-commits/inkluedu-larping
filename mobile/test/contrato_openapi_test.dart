import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/models/asignacion.dart';
import 'package:inkluedu_mobile/models/usuario.dart';
import 'package:inkluedu_mobile/services/api_services.dart';

/// Comprueba que los modelos escritos a mano coinciden con ../backend/openapi.json
/// (nombres de campo y tipos). Si el backend cambia un campo, esta prueba falla.
void main() {
  final f = File('../backend/openapi.json');
  if (!f.existsSync()) {
    test('openapi.json no disponible', () {}, skip: 'no existe ../backend/openapi.json');
    return;
  }
  final spec = jsonDecode(f.readAsStringSync()) as Map<String, dynamic>;
  final schemas = (spec['components'] as Map)['schemas'] as Map<String, dynamic>;
  Map<String, dynamic> props(String n) =>
      Map<String, dynamic>.from((schemas[n] as Map)['properties'] as Map);

  late Map<String, dynamic> Function(String) objeto;

  // Valor de muestra construido a partir del schema.
  dynamic muestra(Map<String, dynamic> sc) {
    if (sc['\$ref'] != null) {
      final n = (sc['\$ref'] as String).split('/').last;
      return objeto(n);
    }
    if (sc['allOf'] != null) {
      return muestra(Map<String, dynamic>.from((sc['allOf'] as List).first as Map));
    }
    if (sc['enum'] != null) return (sc['enum'] as List).first;
    if (sc['example'] != null) return sc['example'];
    switch (sc['type']) {
      case 'string':
        return sc['format'] == 'date-time' ? '2026-12-05T10:00:00.000Z' : 'x';
      case 'integer':
      case 'number':
        return 1;
      case 'boolean':
        return false;
      case 'array':
        return [muestra(Map<String, dynamic>.from(sc['items'] as Map))];
      default:
        final alt = (sc['oneOf'] ?? sc['anyOf']) as List?;
        if (alt != null) {
          return muestra(Map<String, dynamic>.from(
              alt.firstWhere((a) => (a as Map)['type'] != 'null') as Map));
        }
        return {};
    }
  }

  objeto = (String n) => {
        for (final e in props(n).entries) e.key: muestra(Map<String, dynamic>.from(e.value as Map))
      };

  void campos(String schema, Set<String> leidos, {Set<String> opcionales = const {}}) {
    final p = props(schema).keys.toSet();
    expect(p.containsAll(leidos), isTrue,
        reason: '$schema: el móvil lee campos que el schema no tiene: ${leidos.difference(p)}');
    final req = ((schemas[schema] as Map)['required'] as List? ?? []).cast<String>().toSet();
    expect(leidos.containsAll(req.difference(opcionales)), isTrue,
        reason: '$schema: el móvil ignora campos requeridos: ${req.difference(leidos)}');
  }

  test('UserDto -> Usuario', () {
    campos('UserDto', {'id', 'email', 'name', 'lastName', 'role', 'avatarId', 'bannerId', 'showcase', 'recoveryEmail', 'recoveryEmailVerified'});
    final u = Usuario.fromJson(objeto('UserDto'));
    expect(u.role, isNotEmpty);
    expect(u.avatarId, isNotNull);
    expect(u.bannerId, isNotNull);
    expect(Usuario.fromJson({...objeto('UserDto'), 'avatarId': null}).avatarId, isNull);
  });

  test('CatalogDto / CatalogItemDto -> Catalogo; MemberDto trae avatarId', () {
    campos('CatalogItemDto', {'id', 'kind', 'label', 'available', 'version'});
    campos('CatalogDto', {'avatars', 'banners'});
    campos('MemberDto', {'studentId', 'name', 'avatarId', 'joinedAt'}, opcionales: {'studentId', 'name', 'lastName', 'email', 'joinedAt'}); // email: solo lo lee la web (profesor)
    final c = Catalogo.fromJson(objeto('CatalogDto'));
    expect(c.avatars.single.id, isNotEmpty);
    expect(c.banners, isNotEmpty);
    expect(props('UpdateProfileDto').keys.toSet(), {'avatarId', 'bannerId', 'showcase'});
  });

  test('AssignmentMeDto -> AsignacionResumen', () {
    campos('AssignmentMeDto', {
      'id', 'title', 'classroomId', 'classroomName', 'dueDate', 'estado',
      'templateType', 'templateSkin', 'hasMaterial'
    }, opcionales: {'editedAt'}); // editedAt: el movil aun no marca actividades editadas
    final a = AsignacionResumen.fromJson(objeto('AssignmentMeDto'));
    expect(a.id, isNotEmpty);
  });

  test('PlayDto -> AsignacionPlay (con preguntas y opciones int)', () {
    campos('PlayDto', {
      'id', 'title', 'dueDate', 'templateType', 'templateSkin', 'contentSnapshot',
      'media', 'instructions', 'settings', 'attempt'
    }, opcionales: {'editedAt'});
    campos('PlayMediaDto', {'key', 'name', 'contentType', 'url'});
    campos('PlayAttemptDto', {'score', 'total', 'late'});
    final j = objeto('PlayDto');
    j['contentSnapshot'] = {
      'preguntas': [
        {
          'id': 'q1',
          'pregunta': '¿?',
          'opciones': [
            {'id': 0, 'texto': 'a'},
            {'id': 1, 'texto': 'b'}
          ]
        }
      ]
    };
    final p = AsignacionPlay.fromJson(j);
    expect(p.preguntas.single.opciones.map((o) => o.id), [0, 1]);
    expect(p.media.single.url, isNotEmpty);
    expect(p.attempt, isNotNull);
  });

  test('ResultadoIntentoDto -> ResultadoIntento', () {
    campos('ResultadoIntentoDto', {'score', 'total', 'late', 'detalle'});
    campos('DetalleDto', {'questionId', 'isCorrect'});
    final r = ResultadoIntento.fromJson(objeto('ResultadoIntentoDto'));
    expect(r.detalle, isNotEmpty);
  });

  test('ClassroomMineDto / JoinResponseDto -> Salon', () {
    campos('ClassroomMineDto', {'id', 'name', 'type', 'memberCount'},
        opcionales: {'createdAt'}); // createdAt no se muestra en el móvil
    campos('JoinResponseDto', {'id', 'name', 'type'});
    expect(Salon.fromJson(objeto('ClassroomMineDto')).name, isNotEmpty);
  });

  test('ClassmateProfileDto -> PerfilCompanero', () {
    campos('ClassmateProfileDto',
        {'studentId', 'name', 'lastInitial', 'avatarId', 'bannerId', 'showcase', 'sharedClassrooms'});
    // El perfil nunca debe declarar correo ni notas.
    final claves = props('ClassmateProfileDto').keys;
    expect(claves, isNot(contains('email')));
    expect(claves, isNot(contains('lastName')));
    final p = PerfilCompanero.fromJson(objeto('ClassmateProfileDto'));
    expect(p.name, isNotEmpty);
    expect(p.showcase, isNotEmpty);
    expect(p.sharedClassrooms, 1);
  });

  test('StudentBadgeDto -> BadgeAlumno', () {
    // OJO: en openapi.json actual StudentBadgeDto no declara propiedades (falta
    // @ApiProperty en el backend). Se valida contra CONTRATO-API.md mientras tanto.
    if (props('StudentBadgeDto').isNotEmpty) {
      campos('StudentBadgeDto', {'code', 'name', 'description', 'awardedAt', 'streakCount', 'level', 'maxLevel'});
    }
    final b = BadgeAlumno.fromJson({
      'code': 'PRIMER_PASO',
      'name': 'Primer paso',
      'description': 'd',
      'awardedAt': '2026-12-05T10:00:00.000Z',
      'streakCount': 1,
      'level': 1,
      'maxLevel': 1
    });
    expect(b.code, 'PRIMER_PASO');
  });

  test('lo que el móvil ENVÍA coincide con EnviarIntentoDto / RespuestaDto', () {
    expect(props('EnviarIntentoDto').keys.toSet(), {'id', 'assignmentId', 'respuestas'});
    expect(props('RespuestaDto').keys.toSet(), {'preguntaId', 'opcionId', 'responseMs'});
    expect(props('MaterialViewedDto').keys.toSet(), {'key'});
    expect(props('PracticeDto').keys.toSet(), {'respuestas'});
    expect(props('LoginDto').keys.toSet(), {'email', 'password'});
    expect(props('RegistroDto').keys.toSet(), {'email', 'password', 'name', 'lastName', 'role'});
    expect(props('RefreshDto').keys.toSet(), {'refreshToken'});
    expect(props('JoinDto').keys.toSet(), {'joinCode'});
    expect(props('SetRecoveryEmailDto').keys.toSet(), {'email', 'currentPassword'});
    expect(props('VerifyRecoveryEmailDto').keys.toSet(), {'code'});
    expect(props('ForgotPasswordDto').keys.toSet(), {'email'});
    expect(props('ResetPasswordDto').keys.toSet(), {'email', 'code', 'newPassword'});
    campos('RecoveryEmailStatusDto', {'recoveryEmail', 'recoveryEmailVerified'});
  });

  test('el spec declara las rutas que usa el móvil', () {
    final paths = (spec['paths'] as Map).keys.toSet();
    for (final r in [
      '/auth/login', '/auth/registro', '/auth/refrescar', '/auth/logout',
      '/auth/recovery-email', '/auth/recovery-email/verify', '/auth/forgot', '/auth/reset',
      '/assignments/me', '/assignments/{id}/play', '/assignments/{id}/material-viewed', '/assignments/{id}/practice', '/students/me/badges/all',
      '/attempts', '/classrooms/mine', '/classrooms/join', '/students/me/badges',
      '/profile/catalog', '/profile/me', '/profile/assets/{id}'
    ]) {
      expect(paths, contains(r));
    }
  });
}
