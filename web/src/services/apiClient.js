import axios from 'axios';
import { tokenStore } from '../auth/tokenStore';

export const API_URL = import.meta.env.VITE_API_URL || '/api/v1';

const apiClient = axios.create({ baseURL: API_URL, timeout: 30_000 });

// Cliente "limpio" para refrescar: sin interceptores, evita bucles.
export const clienteRefresco = axios.create({ baseURL: API_URL, timeout: 30_000 });

const RUTAS_AUTH = ['/auth/login', '/auth/registro', '/auth/refrescar', '/auth/logout'];
const esRutaAuth = (url = '') => RUTAS_AUTH.some((r) => url.includes(r));

// UNA sola promesa de refresh compartida entre peticiones simultáneas.
let refrescando = null;

export function refrescarSesion() {
  if (!refrescando) {
    const refresh = tokenStore.obtenerRefresh();
    if (!refresh) return Promise.reject(new Error('SIN_REFRESH'));
    refrescando = clienteRefresco
      .post('/auth/refrescar', { refreshToken: refresh })
      .then(({ data }) => {
        tokenStore.guardar(data);
        return data.accessToken;
      })
      .catch((err) => {
        tokenStore.limpiar();
        window.dispatchEvent(new Event('auth:logout'));
        throw err;
      })
      .finally(() => {
        refrescando = null;
      });
  }
  return refrescando;
}

apiClient.interceptors.request.use((config) => {
  const token = tokenStore.obtenerAccess();
  if (token && !esRutaAuth(config.url)) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && original && !original._reintentada && !esRutaAuth(original.url)) {
      original._reintentada = true;
      try {
        const nuevo = await refrescarSesion();
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${nuevo}`;
        return apiClient(original);
      } catch {
        // la sesión ya se limpió y se emitió auth:logout
      }
    }
    return Promise.reject(error);
  },
);

export default apiClient;
