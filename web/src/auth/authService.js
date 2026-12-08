import apiClient from '../services/apiClient';
import { tokenStore } from './tokenStore';

export const ROL_WEB = 'PROFESOR';

function aceptar(data) {
  if (data?.user?.role !== ROL_WEB) {
    const err = new Error('Rol no permitido en la web');
    err.code = 'ROL_NO_PERMITIDO';
    // Si el servidor ya emitió una sesión de otro rol, se revoca sin guardarla.
    if (data?.refreshToken) apiClient.post('/auth/logout', { refreshToken: data.refreshToken }).catch(() => {});
    throw err;
  }
  tokenStore.guardar(data);
  tokenStore.guardarUsuario(data.user);
  return data.user;
}

export const authService = {
  async iniciarSesion(email, password) {
    const { data } = await apiClient.post('/auth/login', { email, password });
    return aceptar(data);
  },
  async registrarse({ email, password, name, lastName }) {
    const { data } = await apiClient.post('/auth/registro', { email, password, name, ...(lastName ? { lastName } : {}), role: ROL_WEB });
    return aceptar(data);
  },
  async cerrarSesion() {
    const refreshToken = tokenStore.obtenerRefresh();
    try {
      if (refreshToken) await apiClient.post('/auth/logout', { refreshToken });
    } catch {
      /* se limpia igual en local */
    }
    tokenStore.limpiar();
  },
};

export default authService;
