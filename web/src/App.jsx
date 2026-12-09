import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import RutaPrivada from './routes/RutaPrivada';
import RutaPublica from './routes/RutaPublica';
import ScrollAlNavegar from './routes/ScrollAlNavegar';
import Inicio from './Pages/Inicio';
import Login from './Pages/Login';

// Pantallas pesadas con React.lazy
const Register = lazy(() => import('./Pages/Register'));
const Grupos = lazy(() => import('./Pages/Grupos'));
const Individual = lazy(() => import('./Pages/Individual'));
const CrearSalones = lazy(() => import('./Pages/CrearSalones'));
const PrevisualizarActividad = lazy(() => import('./Pages/PrevisualizarActividad'));
const Actividades = lazy(() => import('./Pages/Actividades'));
const CrearActividad = lazy(() => import('./Pages/CrearActividad'));
const Clase = lazy(() => import('./Pages/Clase'));
const Calendario = lazy(() => import('./Pages/Calendario'));

export default function App() {
  return (
    <>
      <ScrollAlNavegar />
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Inicio />} />
            <Route element={<RutaPublica />}>
              <Route path="/inicio" element={<Inicio />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
            </Route>
            <Route element={<RutaPrivada />}>
              <Route path="/actividades" element={<Actividades />} />
              <Route path="/galeria" element={<Navigate to="/actividades" replace />} />
              <Route path="/editor" element={<Navigate to="/actividades" replace />} />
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
              <Route path="/tutorias" element={<Navigate to="/individual" replace />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
    </>
  );
}
