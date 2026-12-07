import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { rutaInterna } from '../components/shared/rutaInterna';

export default function RutaPublica() {
  const { haySesion } = useAuth();
  const loc = useLocation();
  if (haySesion) return <Navigate to={rutaInterna(loc.state?.desde, '/galeria')} replace />;
  return <Outlet />;
}
