import { publicarActividad } from './activityService';
import { obtenerProgreso } from './classroomService';
import { apiRequest } from './orvalMutator';

export const publicar = (datos) => publicarActividad(datos);
/** Una actividad en varios salones, todo o nada. → [{ id, classroomId }] */
export const publicarEnVarios = ({ activityId, classroomIds, dueDate, allowLate = true }) =>
  apiRequest({ url: '/assignments/bulk', method: 'POST', data: { activityId, classroomIds, dueDate, allowLate } });
export const progresoDelSalon = (classroomId) => obtenerProgreso(classroomId);
