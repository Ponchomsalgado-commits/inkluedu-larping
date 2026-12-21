import { publicarActividad } from './activityService';
import { obtenerProgreso } from './classroomService';
import { apiRequest } from './orvalMutator';

export const publicar = (datos) => publicarActividad(datos);
/** Una actividad en varios salones, todo o nada. → [{ id, classroomId }] */
export const publicarEnVarios = ({ activityId, classroomIds, dueDate, allowLate = true }) =>
  apiRequest({ url: '/assignments/bulk', method: 'POST', data: { activityId, classroomIds, dueDate, allowLate } });
export const progresoDelSalon = (classroomId) => obtenerProgreso(classroomId);
/** Detalle de lo publicado, para editarlo (solo el profesor del salón). */
export const obtenerAsignacion = (id) => apiRequest({ url: `/assignments/${id}`, method: 'GET' });
/** Edita lo publicado: { dueDate (ISO|null), allowLate, mediaKeys, instructions }. Los alumnos ven un aviso. */
export const editarAsignacion = (id, cambios) => apiRequest({ url: `/assignments/${id}`, method: 'PATCH', data: cambios });
