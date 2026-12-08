import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { obtenerMisSalones, obtenerProgreso } from '../services/classroomService';
import { Cargando, ErrorEstado, Vacio } from '../components/Estados';
import { colorSalon } from '../components/shared/colorSalon';

const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const claveDia = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

async function cargarEventos() {
  const salones = await obtenerMisSalones();
  const res = await Promise.allSettled(salones.map((s) => obtenerProgreso(s.id)));
  const eventos = [];
  let fallos = 0;
  res.forEach((r, i) => {
    if (r.status === 'rejected') { fallos++; return; }
    for (const a of r.value.assignments || []) eventos.push({ id: a.id, titulo: a.title, fecha: new Date(a.dueDate), salon: salones[i] });
  });
  return { eventos: eventos.sort((a, b) => a.fecha - b.fecha), fallos, salones: salones.length };
}

export default function Calendario() {
  const q = useQuery({ queryKey: ['calendario', 'eventos'], queryFn: cargarEventos, staleTime: 30_000 });
  const { data: datos, isPending: cargando, refetch: recargar } = q;
  const error = q.isError ? q.error : null;
  const [mes, setMes] = useState(() => { const h = new Date(); return new Date(h.getFullYear(), h.getMonth(), 1); });

  const mover = (n) => setMes((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const nombreMes = mes.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
  const offset = (mes.getDay() + 6) % 7;
  const diasMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const celdas = Array.from({ length: Math.ceil((offset + diasMes) / 7) * 7 }, (_, i) => {
    const n = i - offset + 1;
    return n >= 1 && n <= diasMes ? new Date(mes.getFullYear(), mes.getMonth(), n) : null;
  });
  const porDia = {};
  (datos?.eventos || []).forEach((e) => { (porDia[claveDia(e.fecha)] ||= []).push(e); });
  const delMes = (datos?.eventos || []).filter((e) => e.fecha.getMonth() === mes.getMonth() && e.fecha.getFullYear() === mes.getFullYear());

  return (
    <div className="pagina">
      <header className="encabezado-pagina">
        <h1>Calendario</h1>
        <p>Las fechas límite de lo que publicaste, por salón.</p>
      </header>
      {cargando ? <Cargando texto="Cargando fechas límite…" /> : error ? <ErrorEstado error={error} onReintentar={recargar} /> : (
        <>
          {datos.fallos > 0 && <p role="alert" className="error-texto">No se pudieron cargar las fechas de {datos.fallos} salón(es). <button type="button" className="btn btn-sec btn-chico" onClick={recargar}>Reintentar</button></p>}
          <div className="calendario-nav">
            <button type="button" className="btn btn-sec" onClick={() => mover(-1)} aria-label="Mes anterior">←</button>
            <h2 aria-live="polite" className="mes">{nombreMes}</h2>
            <button type="button" className="btn btn-sec" onClick={() => mover(1)} aria-label="Mes siguiente">→</button>
          </div>
          {datos.salones === 0 ? <Vacio titulo="Aún no tienes salones">Crea un grupo y publica una actividad para ver sus fechas aquí.<div className="acciones"><Link className="btn" to="/salones/crear">Crear un grupo</Link></div></Vacio> : (
            <>
              <table className="calendario">
                <caption className="solo-lectores">Fechas límite de {nombreMes}</caption>
                <thead><tr>{DIAS.map((d) => <th key={d} scope="col">{d}</th>)}</tr></thead>
                <tbody>
                  {Array.from({ length: celdas.length / 7 }, (_, r) => (
                    <tr key={r}>
                      {celdas.slice(r * 7, r * 7 + 7).map((d, c) => (
                        <td key={c} className={d ? (claveDia(d) === claveDia(new Date()) ? 'hoy' : '') : 'vacia'}>
                          {d && <><span className="num">{d.getDate()}</span>
                            <ul>{(porDia[claveDia(d)] || []).map((e) => (
                              <li key={e.id} style={{ borderLeftColor: colorSalon(e.salon.id) }}>{e.titulo}<span className="chip chip-salon">{e.salon.name}</span></li>
                            ))}</ul></>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <section aria-labelledby="cal-lista">
                <h2 id="cal-lista" className="h3">Fechas límite de este mes</h2>
                {!delMes.length ? <Vacio titulo="No hay fechas límite este mes">Publica una actividad en un salón para verla aquí.</Vacio> : (
                  <ul className="fechas-mes">{delMes.map((e) => {
                    const vencida = e.fecha < new Date();
                    return (
                      <li key={e.id}>
                        <strong>{e.fecha.toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })}</strong>: {e.titulo} ({e.salon.name}){' '}
                        <span className={`chip ${vencida ? 'chip-aviso' : 'chip-ok'}`}><span aria-hidden="true">{vencida ? '!' : '…'}</span>{vencida ? 'Fecha pasada' : 'Próxima'}</span>
                      </li>
                    );
                  })}</ul>
                )}
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
