import * as api from '../api/endpoints';
import { crearAsignacion } from '../api/endpoints';

// Los errores se propagan: la UI decide cómo mostrarlos (nunca se oculta con []).
export const obtenerPlantillas = () => api.listarPlantillas();
export const obtenerMisActividades = () => api.listarActividades();
export const obtenerActividad = (id) => api.obtenerActividadPorId(id);

const cuerpo = ({ templateId, title, contentJson, mediaKeys, instructions, settings }) => ({
  ...(templateId ? { templateId } : {}),
  title,
  ...(contentJson ? { contentJson } : {}),
  mediaKeys: mediaKeys || [],
  ...(instructions !== undefined ? { instructions } : {}),
  ...(settings ? { settings } : {}),
});

export const crearActividad = (datos) => api.crearActividadApi(cuerpo(datos));
export const editarActividad = (id, datos) => api.editarActividadApi(id, cuerpo(datos));
export const archivarActividad = (id) => api.archivarActividadApi(id);
// Publicar = POST /assignments (el backend congela el snapshot; no se crean copias).
export const publicarActividad = ({ activityId, classroomId, dueDate, allowLate = true }) =>
  crearAsignacion({ activityId, classroomId, dueDate, allowLate });
