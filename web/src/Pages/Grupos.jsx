import ListaSalones from '../components/ListaSalones';

export default function Grupos() {
  return <ListaSalones tipo="GRUPO" titulo="Grupos" rutaCrear="/salones/crear" textoCrear="+ Crear grupo" vacioTexto="Todavía no tienes grupos. Crea uno y comparte el código." />;
}
