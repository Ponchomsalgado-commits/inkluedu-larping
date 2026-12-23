import 'package:app_settings/app_settings.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_timezone/flutter_timezone.dart';
import 'package:timezone/data/latest.dart' as tzdata;
import 'package:timezone/timezone.dart' as tz;

import 'recordatorios.dart';

/// Implementación real de [NotificadorLocal] con `flutter_local_notifications`.
/// No se puede probar con `flutter test` (usa canales nativos): la lógica de decisión
/// vive en `recordatorios.dart` y se prueba con un notificador falso.
class NotificadorPlugin implements NotificadorLocal {
  NotificadorPlugin();

  final _plugin = FlutterLocalNotificationsPlugin();
  bool _listo = false;
  bool _pidioPermiso = false;

  static const _canal = AndroidNotificationDetails(
    'recordatorios_tareas',
    'Recordatorios de tareas',
    channelDescription: 'Te avisa un día antes de que venza una actividad.',
    importance: Importance.defaultImportance,
    priority: Priority.defaultPriority,
  );

  bool get _soportado =>
      !kIsWeb &&
      (defaultTargetPlatform == TargetPlatform.android ||
          defaultTargetPlatform == TargetPlatform.iOS);

  /// Inicializa el plugin y la zona horaria. [alTocar] recibe el payload de la
  /// notificación tocada (también si fue la que abrió la app).
  Future<void> iniciar(void Function(String payload) alTocar) async {
    if (!_soportado || _listo) return;
    tzdata.initializeTimeZones();
    try {
      final zona = await FlutterTimezone.getLocalTimezone();
      tz.setLocalLocation(tz.getLocation(zona.identifier));
    } catch (_) {
      // Sin zona conocida se queda en UTC: «24 h antes» sigue siendo correcto
      // porque se programa un instante absoluto.
    }
    await _plugin.initialize(
      settings: const InitializationSettings(
        android: AndroidInitializationSettings('@mipmap/ic_launcher'),
        // El permiso de iOS se pide en contexto, no al abrir la app.
        iOS: DarwinInitializationSettings(
          requestAlertPermission: false,
          requestBadgePermission: false,
          requestSoundPermission: false,
        ),
      ),
      onDidReceiveNotificationResponse: (r) {
        final p = r.payload;
        if (p != null) alTocar(p);
      },
    );
    _listo = true;
    final lanzo = await _plugin.getNotificationAppLaunchDetails();
    final p = lanzo?.notificationResponse?.payload;
    if (lanzo?.didNotificationLaunchApp == true && p != null) alTocar(p);
  }

  @override
  Future<void> programar(RecordatorioPlan plan) async {
    if (!_soportado || !_listo) return;
    await _plugin.zonedSchedule(
      id: plan.id,
      title: plan.titulo,
      body: plan.cuerpo,
      scheduledDate: tz.TZDateTime.from(plan.cuando, tz.local),
      notificationDetails: const NotificationDetails(
        android: _canal,
        iOS: DarwinNotificationDetails(),
      ),
      // Inexacta: no hace falta el permiso SCHEDULE_EXACT_ALARM.
      androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
      payload: plan.payload,
    );
  }

  @override
  Future<void> cancelar(int id) async {
    if (!_soportado || !_listo) return;
    await _plugin.cancel(id: id);
  }

  @override
  Future<void> cancelarTodo() async {
    if (!_soportado || !_listo) return;
    await _plugin.cancelAll();
  }

  @override
  Future<PermisoNotificaciones> permiso() async {
    if (!_soportado || !_listo) return PermisoNotificaciones.noPedido;
    if (defaultTargetPlatform == TargetPlatform.android) {
      final a = _plugin
          .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin
          >();
      final activo = await a?.areNotificationsEnabled();
      if (activo == true) return PermisoNotificaciones.concedido;
      return _pidioPermiso
          ? PermisoNotificaciones.denegado
          : PermisoNotificaciones.noPedido;
    }
    final i = _plugin
        .resolvePlatformSpecificImplementation<
          IOSFlutterLocalNotificationsPlugin
        >();
    final o = await i?.checkPermissions();
    if (o?.isEnabled == true) return PermisoNotificaciones.concedido;
    return _pidioPermiso
        ? PermisoNotificaciones.denegado
        : PermisoNotificaciones.noPedido;
  }

  @override
  Future<bool> pedirPermiso() async {
    if (!_soportado || !_listo) return false;
    _pidioPermiso = true;
    if (defaultTargetPlatform == TargetPlatform.android) {
      final a = _plugin
          .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin
          >();
      return await a?.requestNotificationsPermission() ?? false;
    }
    final i = _plugin
        .resolvePlatformSpecificImplementation<
          IOSFlutterLocalNotificationsPlugin
        >();
    return await i?.requestPermissions(alert: true) ?? false;
  }

  @override
  Future<void> abrirAjustesDelSistema() async {
    try {
      await AppSettings.openAppSettings(type: AppSettingsType.notification);
    } catch (_) {}
  }
}
