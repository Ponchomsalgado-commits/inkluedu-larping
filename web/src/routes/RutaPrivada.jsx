import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';

export default function RutaPrivada() {
  const { haySesion } = useAuth();
  const loc = useLocation();
  if (!haySesion) return <Navigate to="/login" replace state={{ desde: loc.pathname + loc.search }} />;
  return <Outlet />;
}
