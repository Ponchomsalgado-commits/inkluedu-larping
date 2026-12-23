import * as api from '../api/endpoints';
import { apiRequest } from './orvalMutator';

export const crearSalon = ({ name, type }) => api.crearSalon({ name, type });
export const obtenerMisSalones = () => api.listarMisSalones();
export const obtenerMiembros = (id) => api.listarMiembros(id);
export const regenerarCodigo = (id) => api.regenerarCodigoSalon(id);
export const quitarMiembro = (id, studentId) => api.quitarMiembroSalon(id, studentId);
export const obtenerProgreso = (id) => api.obtenerProgresoSalon(id);
export const obtenerResumenBadges = (id) => api.obtenerBadgesSalon(id);

// Ronda 3: el profesor corrige nombre y apellidos de un alumno de su salón.
export const actualizarMiembro = (id, studentId, { name, lastName }) =>
  apiRequest({ url: `/classrooms/${id}/members/${studentId}`, method: 'PATCH', data: { name, lastName } });

// Ronda 4: ajustes del salón (por ahora, mostrar el correo del profesor a los alumnos).
export const actualizarSalon = (id, { showTeacherEmail }) =>
  apiRequest({ url: `/classrooms/${id}`, method: 'PATCH', data: { showTeacherEmail } });

// Ronda 3: asignaciones del profesor (más recientes primero) con submittedCount/memberCount.
export const obtenerAsignacionesProfesor = () => apiRequest({ url: '/assignments', method: 'GET' });
