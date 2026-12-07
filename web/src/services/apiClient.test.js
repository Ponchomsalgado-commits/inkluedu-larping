import apiClient, { clienteRefresco } from './apiClient';
import { tokenStore } from '../auth/tokenStore';

const respuesta = (config, status, data) => ({ data, status, statusText: '', headers: {}, config });
const rechazo = (config, status) => {
  const res = respuesta(config, status, { status });
  return Promise.reject(Object.assign(new Error(`HTTP ${status}`), { config, response: res, isAxiosError: true }));
};

describe('apiClient: refresh compartido', () => {
  beforeEach(() => {
    tokenStore.limpiar();
    tokenStore.guardar({ accessToken: 'viejo', refreshToken: 'r1' });
  });

  it('varias peticiones con 401 comparten UNA sola llamada de refresh y se reintentan', async () => {
    let refrescos = 0;
    clienteRefresco.defaults.adapter = async (config) => {
      refrescos++;
      await new Promise((r) => setTimeout(r, 20));
      return respuesta(config, 200, { accessToken: 'nuevo', refreshToken: 'r2' });
    };
    apiClient.defaults.adapter = async (config) =>
      config.headers.Authorization === 'Bearer nuevo' ? respuesta(config, 200, { ok: config.url }) : rechazo(config, 401);

    const res = await Promise.all([apiClient.get('/a'), apiClient.get('/b'), apiClient.get('/c')]);
    expect(res.map((r) => r.data.ok)).toEqual(['/a', '/b', '/c']);
    expect(refrescos).toBe(1);
    expect(tokenStore.obtenerRefresh()).toBe('r2');
  });

  it('si el refresh falla limpia la sesión y emite auth:logout', async () => {
    const alLogout = vi.fn();
    window.addEventListener('auth:logout', alLogout);
    clienteRefresco.defaults.adapter = (config) => rechazo(config, 401);
    apiClient.defaults.adapter = (config) => rechazo(config, 401);
    await expect(apiClient.get('/x')).rejects.toBeTruthy();
    expect(alLogout).toHaveBeenCalled();
    expect(tokenStore.haySesion()).toBe(false);
    window.removeEventListener('auth:logout', alLogout);
  });
});
