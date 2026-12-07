// Access token solo en memoria. Refresh en memoria + sessionStorage
// (pendiente de migrar a cookie httpOnly, ver documentación 3.8 / M-29).
const CLAVE_REFRESH = 'inkluedu.refresh';
const CLAVE_USUARIO = 'inkluedu.usuario';

let accessToken = null;
let refreshToken = null;

const sesion = () => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

export const tokenStore = {
  obtenerAccess: () => accessToken,
  obtenerRefresh() {
    if (refreshToken) return refreshToken;
    refreshToken = sesion()?.getItem(CLAVE_REFRESH) || null;
    return refreshToken;
  },
  guardar({ accessToken: a, refreshToken: r }) {
    if (a) accessToken = a;
    if (r) {
      refreshToken = r;
      sesion()?.setItem(CLAVE_REFRESH, r);
    }
  },
  guardarUsuario(usuario) {
    sesion()?.setItem(CLAVE_USUARIO, JSON.stringify(usuario));
  },
  obtenerUsuario() {
    try {
      return JSON.parse(sesion()?.getItem(CLAVE_USUARIO) || 'null');
    } catch {
      return null;
    }
  },
  limpiar() {
    accessToken = null;
    refreshToken = null;
    sesion()?.removeItem(CLAVE_REFRESH);
    sesion()?.removeItem(CLAVE_USUARIO);
  },
  haySesion: () => Boolean(accessToken || tokenStore.obtenerRefresh()),
};

export default tokenStore;
