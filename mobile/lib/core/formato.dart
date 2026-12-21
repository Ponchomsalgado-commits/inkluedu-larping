const _meses = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

String fechaLarga(DateTime? d) {
  if (d == null) return 'Sin fecha';
  final l = d.toLocal();
  return '${l.day} de ${_meses[l.month - 1]}';
}

/// Fecha y hora de entrega en hora local: «20 de diciembre, 3:30 p. m.».
String fechaHoraEntrega(DateTime? d) {
  if (d == null) return 'Sin fecha';
  final l = d.toLocal();
  final h12 = l.hour % 12 == 0 ? 12 : l.hour % 12;
  final min = l.minute.toString().padLeft(2, '0');
  final sufijo = l.hour < 12 ? 'a. m.' : 'p. m.';
  return '${fechaLarga(d)}, $h12:$min $sufijo';
}

String duracion(Duration d) {
  String dos(int n) => n.toString().padLeft(2, '0');
  final h = d.inHours;
  final m = d.inMinutes.remainder(60);
  final s = d.inSeconds.remainder(60);
  return h > 0 ? '$h:${dos(m)}:${dos(s)}' : '${dos(m)}:${dos(s)}';
}
