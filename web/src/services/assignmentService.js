import { publicarActividad } from './activityService';
import { obtenerProgreso } from './classroomService';

export const publicar = (datos) => publicarActividad(datos);
export const progresoDelSalon = (classroomId) => obtenerProgreso(classroomId);
