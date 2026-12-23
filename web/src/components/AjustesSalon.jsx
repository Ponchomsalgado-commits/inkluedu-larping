import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { actualizarSalon } from '../services/classroomService';
import { mensajeDeError } from './shared/errorHandler';

/** Ajustes del salón: guardado inmediato; si falla la red, el switch vuelve a su valor y se avisa. */
export default function AjustesSalon({ salon }) {
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const activo = Boolean(salon.showTeacherEmail);
  const cambiar = useMutation({
    mutationFn: (valor) => actualizarSalon(salon.id, { showTeacherEmail: valor }),
    onMutate: async (valor) => {
      setError('');
      await qc.cancelQueries({ queryKey: ['salones', 'mios'] });
      const previo = qc.getQueryData(['salones', 'mios']);
      qc.setQueryData(['salones', 'mios'], (lista) => lista?.map((s) => (s.id === salon.id ? { ...s, showTeacherEmail: valor } : s)));
      return { previo };
    },
    onError: (err, _valor, ctx) => {
      qc.setQueryData(['salones', 'mios'], ctx?.previo);
      setError(`No se pudo guardar el cambio. ${mensajeDeError(err)}`);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['salones', 'mios'] }),
  });
  return (
    <section aria-labelledby="aj-t">
      <h2 id="aj-t">Ajustes del salón</h2>
      <label className="campo-check">
        <input type="checkbox" role="switch" checked={activo} onChange={(e) => cambiar.mutate(e.target.checked)} aria-describedby="aj-ayuda" />
        <span>Mostrar mi correo a los alumnos de este salón</span>
      </label>
      <p id="aj-ayuda" className="ayuda">
        Si lo activas, los alumnos de este salón verán tu correo de acceso en la tarjeta «Tu profe» de la app. Los compañeros nunca ven correos.
        Puedes apagarlo cuando quieras y deja de verse al instante.
      </p>
      <p role="alert" className="error-texto">{error}</p>
    </section>
  );
}
