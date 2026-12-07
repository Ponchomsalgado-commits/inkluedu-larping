import ListaSalones from '../components/ListaSalones';

export default function Individual() {
  return <ListaSalones tipo="INDIVIDUAL" titulo="Tutorías individuales" rutaCrear="/salones/tutorias/crear" textoCrear="+ Crear tutoría" vacioTexto="Todavía no tienes tutorías. Crea una para un solo alumno." />;
}
