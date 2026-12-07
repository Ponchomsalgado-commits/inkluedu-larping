import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import RutaPrivada from './routes/RutaPrivada';
import RutaPublica from './routes/RutaPublica';
import ScrollAlNavegar from './routes/ScrollAlNavegar';
import { useAuth } from './auth/useAuth';
import Inicio from './Pages/Inicio';
import Login from './Pages/Login';
import Register from './Pages/Register';
import Editor from './Pages/Editor';
import Grupos from './Pages/Grupos';
import Individual from './Pages/Individual';
import CrearSalones from './Pages/CrearSalones';
import PrevisualizarActividad from './Pages/PrevisualizarActividad';

// Pantallas pesadas con React.lazy
const Galeria = lazy(() => import('./Pages/Galeria'));
const CrearActividad = lazy(() => import('./Pages/CrearActividad'));
const Clase = lazy(() => import('./Pages/Clase'));
const Calendario = lazy(() => import('./Pages/Calendario'));

function Raiz() {
  const { haySesion } = useAuth();
  return haySesion ? <Navigate to="/galeria" replace /> : <Inicio />;
}

export default function App() {
  return (
    <>
      <ScrollAlNavegar />
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Raiz />} />
            <Route element={<RutaPublica />}>
              <Route path="/inicio" element={<Inicio />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
            </Route>
            <Route element={<RutaPrivada />}>
              <Route path="/galeria" element={<Galeria />} />
              <Route path="/editor" element={<Editor />} />
              <Route path="/grupos" element={<Grupos />} />
              <Route path="/grupos/:id" element={<Clase />} />
              <Route path="/individual" element={<Individual />} />
              <Route path="/calendario" element={<Calendario />} />
              <Route path="/salones/crear" element={<CrearSalones key="grupo" tipo="GRUPO" />} />
              <Route path="/salones/tutorias/crear" element={<CrearSalones key="tutoria" tipo="INDIVIDUAL" />} />
              <Route path="/actividades/nueva" element={<CrearActividad />} />
              <Route path="/actividades/editar" element={<CrearActividad />} />
              <Route path="/actividades/previa" element={<PrevisualizarActividad />} />
              <Route path="/salones" element={<Navigate to="/grupos" replace />} />
              <Route path="/actividades" element={<Navigate to="/editor" replace />} />
              <Route path="/tutorias" element={<Navigate to="/individual" replace />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
    </>
  );
}
