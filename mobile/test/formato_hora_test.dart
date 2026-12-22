import 'package:flutter_test/flutter_test.dart';
import 'package:inkluedu_mobile/core/formato.dart';

void main() {
  test('fechaHoraEntrega muestra fecha y hora en 12 h (hora local)', () {
    expect(fechaHoraEntrega(DateTime(2026, 12, 20, 15, 30)), '20 de diciembre, 3:30 p. m.');
    expect(fechaHoraEntrega(DateTime(2026, 12, 20, 0, 5)), '20 de diciembre, 12:05 a. m.');
    expect(fechaHoraEntrega(DateTime(2026, 12, 20, 12, 0)), '20 de diciembre, 12:00 p. m.');
    expect(fechaHoraEntrega(null), 'Sin fecha');
  });
}
