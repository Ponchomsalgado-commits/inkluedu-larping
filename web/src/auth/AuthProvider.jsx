import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthContext } from './authContext';
import { authService } from './authService';
import { tokenStore } from './tokenStore';

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => (tokenStore.haySesion() ? tokenStore.obtenerUsuario() : null));
  const [haySesion, setHaySesion] = useState(() => tokenStore.haySesion());

  useEffect(() => {
    const alLogout = () => {
      setUsuario(null);
      setHaySesion(false);
    };
    window.addEventListener('auth:logout', alLogout);
    return () => window.removeEventListener('auth:logout', alLogout);
  }, []);

  const iniciarSesion = useCallback(async (email, password) => {
    const u = await authService.iniciarSesion(email, password);
    setUsuario(u);
    setHaySesion(true);
    return u;
  }, []);

  const registrarse = useCallback(async (datos) => {
    const u = await authService.registrarse(datos);
    setUsuario(u);
    setHaySesion(true);
    return u;
  }, []);

  const cerrarSesion = useCallback(async () => {
    await authService.cerrarSesion();
    setUsuario(null);
    setHaySesion(false);
  }, []);

  const valor = useMemo(
    () => ({ haySesion, usuario, iniciarSesion, registrarse, cerrarSesion }),
    [haySesion, usuario, iniciarSesion, registrarse, cerrarSesion],
  );
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}
