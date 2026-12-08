import AsignarActividad from './actividades/AsignarActividad';

/** Pestaña «Crear actividad» de un salón: el mismo flujo de asignar, con este salón bloqueado. */
export default function PublicarEnSalon({ id }) {
  return <AsignarActividad salonFijo={id} />;
}
