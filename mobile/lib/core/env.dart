/// Configuración de entorno. Uso:
///   flutter run --dart-define=API_URL=https://api.ejemplo.mx
/// Por defecto apunta al emulador Android (10.0.2.2 = host).
/// `http://` solo en desarrollo; en producción usar HTTPS.
const String apiUrl = String.fromEnvironment(
  'API_URL',
  defaultValue: 'http://10.0.2.2:3100',
);

const String apiPrefix = '/api/v1';

/// Mínimo entre sincronizaciones de la cola (cuida batería), 5.6.
const Duration intervaloMinimoSync = Duration(seconds: 30);
