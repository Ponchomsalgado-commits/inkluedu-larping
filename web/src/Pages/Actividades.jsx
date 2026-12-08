import { useCallback, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { archivarActividad, duplicarActividad, restaurarActividad } from '../services/activityService';
import { Cargando, ErrorEstado, Vacio } from '../components/Estados';
import Dialogo from '../components/Dialogo';
import TarjetaActividad from '../components/actividades/TarjetaActividad';
import AsignarActividad from '../components/actividades/AsignarActividad';
import VistaPreviaActividad from '../components/actividades/VistaPreviaActividad';
import MiMaterial from '../components/actividades/MiMaterial';
import Toast from '../components/actividades/Toast';
import { claves, normalizar, nombrePlantilla, useActividades } from '../components/actividades/consultas';
import { mensajeDeError } from '../components/shared/errorHandler';
import '../styles/actividades.css';

const FILTROS = [
  ['todas', 'Todas'],
  ['minijuego', 'Con minijuego'],
  ['material', 'Solo material'],
  ['archivadas', 'Archivadas'],
];

let contadorAvisos = 0;

export default function Actividades() {
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const [filtro, setFiltro] = useState('todas');
  const [busqueda, setBusqueda] = useState('');
  const [previa, setPrevia] = useState(null);
  const [asignar, setAsignar] = useState(null); // { ids: [] }
  const [porBorrar, setPorBorrar] = useState(null);
  const [materialAbierto, setMaterialAbierto] = useState(false);
  // Aviso inicial: viene de «Guardar» en el editor.
  const [aviso, setAviso] = useState(() => (location.state?.aviso ? { id: ++contadorAvisos, texto: location.state.aviso } : null));
  const cerrarAviso = useCallback(() => setAviso(null), []);
  const avisar = useCallback((texto, extra = {}) => setAviso({ id: ++contadorAvisos, texto, ...extra }), []);

  const archivadas = filtro === 'archivadas';
  const q = useActividades(archivadas);

  const visibles = useMemo(() => {
    const t = normalizar(busqueda);
    return (q.data || []).filter((a) => {
      if (filtro === 'minijuego' && !a.template) return false;
      if (filtro === 'material' && a.template) return false;
      return !t || normalizar(`${a.title} ${nombrePlantilla(a)}`).includes(t);
    });
  }, [q.data, filtro, busqueda]);

  // Mover una actividad entre la lista activa y la de archivadas, con actualización optimista.
  const mover = (desdeArchivadas) => ({
    onMutate: async (a) => {
      const clave = claves.actividades(desdeArchivadas);
      await qc.cancelQueries({ queryKey: ['actividades'] });
      const previo = qc.getQueryData(clave);
      qc.setQueryData(clave, (l) => (l || []).filter((x) => x.id !== a.id));
      return { previo, clave };
    },
    onError: (e, _a, ctx) => {
      if (ctx) qc.setQueryData(ctx.clave, ctx.previo);
      avisar(mensajeDeError(e), { tipo: 'error' });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['actividades'] }),
  });

  const restaurar = useMutation({ mutationFn: (a) => restaurarActividad(a.id), ...mover(true) });
  const archivar = useMutation({ mutationFn: (a) => archivarActividad(a.id), ...mover(false) });
  const duplicar = useMutation({
    mutationFn: (a) => duplicarActividad(a.id),
    onSuccess: (copia) => { avisar(`Se creó «${copia?.title || 'la copia'}».`); },
    onError: (e) => avisar(mensajeDeError(e), { tipo: 'error' }),
    onSettled: () => qc.invalidateQueries({ queryKey: ['actividades'] }),
  });

  const { mutate: restaurarMut } = restaurar;
  const { mutate: duplicarMut } = duplicar;
  const onVistaPrevia = useCallback((a) => setPrevia(a), []);
  const onEditar = useCallback((a) => navigate(`/actividades/editar?actividad=${a.id}`), [navigate]);
  const onDuplicar = useCallback((a) => duplicarMut(a), [duplicarMut]);
  const onBorrar = useCallback((a) => setPorBorrar(a), []);
  const onRestaurar = useCallback((a) => restaurarMut(a, { onSuccess: () => avisar(`«${a.title}» volvió a tu biblioteca.`) }), [restaurarMut, avisar]);
  const onAsignar = useCallback((a) => setAsignar({ ids: [a.id] }), []);

  const confirmarBorrar = () => {
    const a = porBorrar;
    setPorBorrar(null);
    archivar.mutate(a, {
      onSuccess: () => avisar(`«${a.title}» se archivó. Lo ya publicado no cambia.`, { accion: { texto: 'Deshacer', onClick: () => onRestaurar(a) } }),
    });
  };

  const sinNada = q.isSuccess && !q.data.length;

  return (
    <div className="pagina ac-pagina">
      <header className="ac-encabezado">
        <div>
          <h1>Actividades</h1>
          <p className="ac-sub">Crea, previsualiza y asigna tus actividades desde un solo lugar.</p>
        </div>
        <div className="ac-encabezado-acciones">
          <button type="button" className="btn btn-sec" onClick={() => setMaterialAbierto(true)}>Mi material</button>
          <Link className="btn" to="/actividades/nueva">Crear actividad</Link>
        </div>
      </header>

      <div className="ac-barra-herramientas">
        <label className="campo ac-buscar">
          <span className="solo-lectores">Buscar actividades</span>
          <input type="search" placeholder="Buscar por título o plantilla" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </label>
        <div role="group" aria-label="Filtrar actividades" className="ac-filtros">
          {FILTROS.map(([v, t]) => (
            <button key={v} type="button" className="ac-filtro" aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{t}</button>
          ))}
        </div>
      </div>

      {q.isPending ? <Cargando texto="Cargando tus actividades…" /> : q.isError ? <ErrorEstado error={q.error} onReintentar={() => q.refetch()} /> : sinNada ? (
        archivadas ? (
          <Vacio titulo="No tienes actividades archivadas">Lo que borres aparecerá aquí por si quieres recuperarlo.</Vacio>
        ) : (
          <Vacio titulo="Aún no tienes actividades">
            Crea la primera: elige una plantilla, escribe las preguntas y asígnala a tus salones.
            <div className="acciones"><Link className="btn" to="/actividades/nueva">Crear mi primera actividad</Link></div>
          </Vacio>
        )
      ) : visibles.length === 0 ? (
        <Vacio titulo="Nada coincide con tu búsqueda">
          Prueba con otras palabras o cambia el filtro.
          <div className="acciones"><button type="button" className="btn btn-sec" onClick={() => { setBusqueda(''); setFiltro('todas'); }}>Quitar filtros</button></div>
        </Vacio>
      ) : (
        <>
          <p className="ayuda" aria-live="polite">{visibles.length} {visibles.length === 1 ? 'actividad' : 'actividades'}</p>
          <ul className="ac-grid" aria-label={archivadas ? 'Actividades archivadas' : 'Tus actividades'}>
            {visibles.map((a) => (
              <TarjetaActividad
                key={a.id}
                actividad={a}
                archivada={archivadas}
                onVistaPrevia={onVistaPrevia}
                onEditar={onEditar}
                onDuplicar={onDuplicar}
                onBorrar={onBorrar}
                onRestaurar={onRestaurar}
                onAsignar={onAsignar}
              />
            ))}
          </ul>
        </>
      )}

      <VistaPreviaActividad
        id={previa?.id}
        abierto={Boolean(previa)}
        titulo={previa?.title}
        onCerrar={() => setPrevia(null)}
        acciones={previa && !archivadas && (
          <button type="button" className="btn btn-sec" onClick={() => { const id = previa.id; setPrevia(null); setAsignar({ ids: [id] }); }}>Asignar…</button>
        )}
      />

      <Dialogo abierto={Boolean(asignar)} titulo="Asignar actividades" onCerrar={() => setAsignar(null)}>
        <div className="ac-ancho">
          {asignar && <AsignarActividad actividadesIniciales={asignar.ids} onCancelar={() => setAsignar(null)} onTerminado={() => setAsignar(null)} />}
        </div>
      </Dialogo>

      <Dialogo abierto={Boolean(porBorrar)} titulo="¿Borrar esta actividad?" onCerrar={() => setPorBorrar(null)}>
        <p>«{porBorrar?.title}» se archivará y dejará de aparecer aquí. Las asignaciones ya publicadas no cambian y podrás deshacerlo.</p>
        <div className="acciones">
          <button type="button" className="btn btn-peligro" onClick={confirmarBorrar}>Borrar</button>
          <button type="button" className="btn btn-sec" autoFocus onClick={() => setPorBorrar(null)}>Cancelar</button>
        </div>
      </Dialogo>

      <Dialogo abierto={materialAbierto} titulo="Mi material" onCerrar={() => setMaterialAbierto(false)}>
        <MiMaterial />
        <div className="acciones"><button type="button" className="btn" onClick={() => setMaterialAbierto(false)}>Cerrar</button></div>
      </Dialogo>

      <Toast aviso={aviso} onCerrar={cerrarAviso} />
    </div>
  );
}
