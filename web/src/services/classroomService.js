import * as api from '../api/endpoints';

export const crearSalon = ({ name, type }) => api.crearSalon({ name, type });
export const obtenerMisSalones = () => api.listarMisSalones();
export const obtenerMiembros = (id) => api.listarMiembros(id);
export const regenerarCodigo = (id) => api.regenerarCodigoSalon(id);
export const quitarMiembro = (id, studentId) => api.quitarMiembroSalon(id, studentId);
export const obtenerProgreso = (id) => api.obtenerProgresoSalon(id);
export const obtenerResumenBadges = (id) => api.obtenerBadgesSalon(id);
