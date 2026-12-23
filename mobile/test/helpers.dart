import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:hive_ce/hive.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/core/api_client.dart';
import 'package:inkluedu_mobile/core/token_storage.dart';
import 'package:inkluedu_mobile/models/asignacion.dart';
import 'package:inkluedu_mobile/models/usuario.dart';
import 'package:inkluedu_mobile/services/auth_service.dart';
import 'package:inkluedu_mobile/services/cola_envios.dart';
import 'package:inkluedu_mobile/services/local_store.dart';
import 'package:inkluedu_mobile/services/material_cache.dart';
import 'package:inkluedu_mobile/services/servicios.dart';

/// Adaptador HTTP falso: responde con la función [responder].
class AdaptadorFalso implements HttpClientAdapter {
  AdaptadorFalso(this.responder);
  final Future<ResponseBody> Function(RequestOptions o) responder;
  final List<RequestOptions> peticiones = [];

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream,
      Future<void>? cancelFuture) {
    peticiones.add(options);
    return responder(options);
  }

  @override
  void close({bool force = false}) {}
}

ResponseBody json(int status, String body) => ResponseBody.fromString(body, status,
    headers: {
      Headers.contentTypeHeader: ['application/json']
    });

ResponseBody errorRed() => throw DioException(
    requestOptions: RequestOptions(path: '/'), type: DioExceptionType.connectionError);

/// Caja en memoria para pruebas de widgets (sin E/S de archivos).
class CajaMemoria implements Box {
  final Map<dynamic, dynamic> _m = {};
  @override
  dynamic get(dynamic key, {dynamic defaultValue}) => _m.containsKey(key) ? _m[key] : defaultValue;
  @override
  Future<void> put(dynamic key, dynamic value) async => _m[key] = value;
  @override
  Future<void> delete(dynamic key) async => _m.remove(key);
  @override
  Iterable<dynamic> get keys => _m.keys;
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

Pregunta pregunta(String id, {int n = 3}) => Pregunta(
      id: id,
      pregunta: 'Pregunta $id',
      opciones: [for (var i = 0; i < n; i++) Opcion(id: i, texto: 'Opción $i de $id')],
    );

/// Almacén local falso: solo expone la caja `cache` (en memoria).
class StoreFalso implements LocalStore {
  StoreFalso(this.cache);
  @override
  final Box cache;
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Arma `Servicios.I` con un adaptador HTTP falso y almacenamiento en memoria.
/// Devuelve también el usuario de la sesión (ya puesto en `auth.usuario`).
Servicios montarServicios(AdaptadorFalso adaptador, {Usuario? usuario}) {
  TestWidgetsFlutterBinding.ensureInitialized();
  FlutterSecureStorage.setMockInitialValues({});
  final dio = Dio()..httpClientAdapter = adaptador;
  final api = ApiClient(tokens: TokenStorage(), dio: dio, refreshDio: Dio(), baseUrl: 'http://prueba.local');
  final auth = AuthService(api);
  auth.usuario.value = usuario;
  return Servicios.paraPruebas(
    api: api,
    store: StoreFalso(CajaMemoria()),
    auth: auth,
    cola: ColaEnvios(progreso: CajaMemoria(), pendientes: CajaMemoria(), dio: dio),
    material: MaterialCache(Dio()),
  );
}

/// Catálogo de perfil de muestra: `disponibles` ids con imagen, el resto vacío.
String catalogoJson({Set<String> disponibles = const {}}) {
  String item(String kind, String prefijo, int n) {
    final id = '$prefijo-${n.toString().padLeft(2, '0')}';
    final ok = disponibles.contains(id);
    return '{"id":"$id","kind":"$kind","label":"${kind == 'avatar' ? 'Foto' : 'Banner'} $n","available":$ok,"version":${ok ? 1 : 'null'}}';
  }
  return '{"avatars":[${[for (var i = 1; i <= 20; i++) item('avatar', 'avatar', i)].join(',')}],'
      '"banners":[${[for (var i = 1; i <= 10; i++) item('banner', 'banner', i)].join(',')}]}';
}

/// Detalle de salón de muestra (`GET /classrooms/:id/overview`).
String overviewSalonJson({String type = 'GRUPO', bool conCompaneros = true, String? correoProfe}) => '''
{"id":"c1","name":"Lectura 3A","type":"$type",
 "teacher":{"name":"Marta","lastName":"Rivas Soto"${correoProfe == null ? '' : ',"email":"$correoProfe"'}},
 "assignments":[
  {"id":"a1","title":"Cuento del bosque","dueDate":"2030-05-10T12:00:00.000Z","estado":"pendiente","hasMaterial":true},
  {"id":"a2","title":"Sumas divertidas","dueDate":"2030-05-12T12:00:00.000Z","estado":"completada","hasMaterial":false}],
 "classmates":${type == 'INDIVIDUAL' || !conCompaneros ? '[]' : '''[
  {"studentId":"u1","name":"Ana","lastInitial":"P.","avatarId":null,"isMe":true,"showcase":[]},
  {"studentId":"u2","name":"Beto","lastInitial":"G.","avatarId":null,"isMe":false,"showcase":[{"code":"EXPLORADOR","name":"Explorador"}]}]'''}}''';

/// Play de muestra para pruebas del minijuego (con o sin intento ya calificado).
String playJson({String id = 'a1', bool conIntento = false}) => '''
{"id":"$id","title":"Cuento del bosque","dueDate":null,"templateType":"opcion_multiple","templateSkin":"rana_nenufar",
 "contentSnapshot":{"preguntas":[
  {"id":"q1","pregunta":"Pregunta uno","opciones":[{"id":0,"texto":"Sí"},{"id":1,"texto":"No"}]}]},
 "media":[],"instructions":null,"settings":{"letra":20,"espaciado":false},
 "attempt":${conIntento ? '{"score":1,"total":1,"late":false,"detalle":[]}' : 'null'}}''';
