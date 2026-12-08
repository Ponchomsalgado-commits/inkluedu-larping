import { useQuery } from '@tanstack/react-query';
import { obtenerActividad, obtenerMisActividades, obtenerPlantillas } from '../../services/activityService';
import { obtenerMisSalones } from '../../services/classroomService';
import { listarMaterial } from '../../services/mediaService';

// Claves estables: todo lo que cambie actividades invalida el prefijo ['actividades'].
export const claves = {
  actividades: (archivadas = false) => ['actividades', { archivadas }],
  actividad: (id) => ['actividad', id],
  plantillas: ['plantillas'],
  salones: ['salones', 'mios'],
  material: ['material'],
};

const CINCO_MIN = 5 * 60_000;

export const useActividades = (archivadas = false) =>
  useQuery({ queryKey: claves.actividades(archivadas), queryFn: () => obtenerMisActividades({ archivadas }), staleTime: 30_000 });

export const usePlantillas = () => useQuery({ queryKey: claves.plantillas, queryFn: obtenerPlantillas, staleTime: CINCO_MIN });

export const useSalonesAsignables = () =>
  useQuery({
    queryKey: claves.salones,
    queryFn: async () => (await obtenerMisSalones()).filter((s) => !s.type || s.type === 'GRUPO' || s.type === 'INDIVIDUAL'),
    staleTime: 60_000,
  });

export const useMaterial = () => useQuery({ queryKey: claves.material, queryFn: listarMaterial, staleTime: 30_000 });

export const useActividad = (id, enabled = true) =>
  useQuery({ queryKey: claves.actividad(id), queryFn: () => obtenerActividad(id), enabled: Boolean(id) && enabled, staleTime: 15_000 });

/** Texto sin acentos y en minúsculas para buscar. */
export const normalizar = (t = '') => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export const nombrePlantilla = (a) => a?.template?.displayName || 'Solo material';
