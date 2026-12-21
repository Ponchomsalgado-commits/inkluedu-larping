import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { obtenerMisSalones, obtenerProgreso } from '../services/classroomService';
import { Cargando, ErrorEstado, Vacio } from '../components/Estados';
import { colorSalon } from '../components/shared/colorSalon';

const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const claveDia = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const inicioMes = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
const hora = (d) => d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
const diaLargo = (d) => d.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });

async function cargarEventos() {
  const salones = await obtenerMisSalones();
  const res = await Promise.allSettled(salones.map((s) => obtenerProgreso(s.id)));
  const eventos = [];
  let fallos = 0;
  res.forEach((r, i) => {
    if (r.status === 'rejected') { fallos++; return; }
    // Las publicadas sin fecha de entrega no tienen día en el calendario.
    for (const a of r.value.assignments || []) if (a.dueDate) eventos.push({ id: a.id, titulo: a.title, fecha: new Date(a.dueDate), salon: salones[i] });
  });
  return { eventos: eventos.sort((a, b) => a.fecha - b.fecha), fallos, salones: salones.length };
}

/** ¿El evento del teclado viene de un campo de texto? Entonces no es un atajo. */
const escribiendo = (e) => e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));

export default function Calendario() {
  const q = useQuery({ queryKey: ['calendario', 'eventos'], queryFn: cargarEventos, staleTime: 30_000 });
  const { data: datos, isPending: cargando, refetch: recargar } = q;
  const error = q.isError ? q.error : null;
  const [mes, setMes] = useState(() => inicioMes(new Date()));
  const [diaSel, setDiaSel] = useState(null);
  const [eventoSel, setEventoSel] = useState(null); // id del evento resaltado

  const eventos = useMemo(() => datos?.eventos || [], [datos]);
  const porDia = useMemo(() => {
    const m = {};
    eventos.forEach((e) => { (m[claveDia(e.fecha)] ||= []).push(e); });
    return m;
  }, [eventos]);

  const mover = (n) => { setMes((m) => new Date(m.getFullYear(), m.getMonth() + n, 1)); setDiaSel(null); setEventoSel(null); };
  const irAHoy = () => { const h = new Date(); setMes(inicioMes(h)); setDiaSel(h); setEventoSel(null); };
  const elegirDia = (d) => { setDiaSel(d); setEventoSel(null); };

  /** Salta al evento anterior o siguiente (cruza meses). Toma como punto de partida el evento o día elegido, o hoy. */
  const saltarEvento = (dir) => {
    if (!eventos.length) return;
    const i = eventos.findIndex((e) => e.id === eventoSel);
    let sig;
    if (i >= 0) sig = eventos[i + dir];
    else {
      // Sin evento elegido: desde el inicio del día elegido o desde este momento.
      const corte = diaSel ? new Date(diaSel.getFullYear(), diaSel.getMonth(), diaSel.getDate()) : new Date();
      sig = dir > 0 ? eventos.find((e) => e.fecha >= corte) : eventos.findLast((e) => e.fecha < corte);
    }
    if (!sig) return;
    setMes(inicioMes(sig.fecha));
    setDiaSel(sig.fecha);
    setEventoSel(sig.id);
  };

  // Atajos de teclado: ← → cambian de mes, Mayús + ← → saltan entre eventos, H vuelve a hoy.
  useEffect(() => {
    const alTeclear = (e) => {
      if (escribiendo(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const dir = e.key === 'ArrowLeft' ? -1 : 1;
        if (e.shiftKey) saltarEvento(dir); else mover(dir);
        e.preventDefault();
      } else if (e.key === 'h' || e.key === 'H') {
        irAHoy();
      }
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  });

  const nombreMes = mes.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
  const offset = (mes.getDay() + 6) % 7;
  const diasMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const celdas = Array.from({ length: Math.ceil((offset + diasMes) / 7) * 7 }, (_, i) => {
    const n = i - offset + 1;
    return n >= 1 && n <= diasMes ? new Date(mes.getFullYear(), mes.getMonth(), n) : null;
  });
  const delMes = eventos.filter((e) => e.fecha.getMonth() === mes.getMonth() && e.fecha.getFullYear() === mes.getFullYear());
  const salonesDelMes = [...new Map(delMes.map((e) => [e.salon.id, e.salon])).values()];
  const hoyClave = claveDia(new Date());
  const delDia = diaSel ? porDia[claveDia(diaSel)] || [] : [];
  const ahora = new Date();

  return (
    <div className="pagina pagina-ancha">
      <header className="encabezado-pagina">
        <h1>Calendario</h1>
        <p>Las fechas límite de lo que publicaste, por salón. Toca un día para ver sus actividades.</p>
      </header>
      {cargando ? <Cargando texto="Cargando fechas límite…" /> : error ? <ErrorEstado error={error} onReintentar={recargar} /> : (
        <>
          {datos.fallos > 0 && <p role="alert" className="error-texto">No se pudieron cargar las fechas de {datos.fallos} salón(es). <button type="button" className="btn btn-sec btn-chico" onClick={recargar}>Reintentar</button></p>}
          {datos.salones === 0 ? <Vacio titulo="Aún no tienes salones">Crea un grupo y publica una actividad para ver sus fechas aquí.<div className="acciones"><Link className="btn" to="/salones/crear">Crear un grupo</Link></div></Vacio> : (
            <>
              <div className="calendario-nav">
                <button type="button" className="btn btn-sec" onClick={() => mover(-1)} aria-label="Mes anterior" title="Mes anterior (←)">←</button>
                <h2 aria-live="polite" className="mes">{nombreMes}</h2>
                <button type="button" className="btn btn-sec" onClick={() => mover(1)} aria-label="Mes siguiente" title="Mes siguiente (→)">→</button>
              </div>
              <div className="calendario-atajos" role="group" aria-label="Atajos del calendario">
                <button type="button" className="btn btn-sec btn-chico" onClick={irAHoy} title="Atajo: H">Hoy</button>
                <button type="button" className="btn btn-sec btn-chico" onClick={() => saltarEvento(-1)} disabled={!eventos.length} title="Atajo: Mayús + ←">‹ Fecha anterior</button>
                <button type="button" className="btn btn-sec btn-chico" onClick={() => saltarEvento(1)} disabled={!eventos.length} title="Atajo: Mayús + →">Fecha siguiente ›</button>
                <p className="ayuda calendario-teclas">Teclado: <kbd>←</kbd> <kbd>→</kbd> mes · <kbd>Mayús</kbd>+<kbd>←</kbd> <kbd>→</kbd> fechas · <kbd>H</kbd> hoy</p>
              </div>
              {salonesDelMes.length > 0 && (
                <ul className="calendario-leyenda" aria-label="Salones con fechas este mes">
                  {salonesDelMes.map((s) => (
                    <li key={s.id}><span className="cal-punto" style={{ background: colorSalon(s.id) }} aria-hidden="true" />{s.name}</li>
                  ))}
                </ul>
              )}
              <div className="calendario-cuerpo">
                <table className="calendario">
                  <caption className="solo-lectores">Fechas límite de {nombreMes}</caption>
                  <thead><tr>{DIAS.map((d) => <th key={d} scope="col">{d}</th>)}</tr></thead>
                  <tbody>
                    {Array.from({ length: celdas.length / 7 }, (_, r) => (
                      <tr key={r}>
                        {celdas.slice(r * 7, r * 7 + 7).map((d, c) => {
                          if (!d) return <td key={c} className="vacia" />;
                          const clave = claveDia(d);
                          const lista = porDia[clave] || [];
                          const clases = [clave === hoyClave && 'hoy', diaSel && clave === claveDia(diaSel) && 'elegido', lista.length && 'con-eventos'].filter(Boolean).join(' ');
                          return (
                            <td key={c} className={clases}>
                              <button type="button" className="cal-dia" aria-pressed={Boolean(diaSel && clave === claveDia(diaSel))}
                                aria-label={`${diaLargo(d)}${lista.length ? `, ${lista.length} ${lista.length === 1 ? 'fecha límite' : 'fechas límite'}` : ''}`}
                                onClick={() => elegirDia(d)}>
                                <span className="num">{d.getDate()}</span>
                                <ul>
                                  {lista.slice(0, 3).map((e) => (
                                    <li key={e.id} className={e.id === eventoSel ? 'resaltado' : ''} style={{ borderLeftColor: colorSalon(e.salon.id) }}>{e.titulo}</li>
                                  ))}
                                  {lista.length > 3 && <li className="mas">+{lista.length - 3} más</li>}
                                </ul>
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <aside className="calendario-detalle" aria-labelledby="cal-detalle" aria-live="polite">
                  <h2 id="cal-detalle" className="h3">{diaSel ? diaLargo(diaSel) : 'Elige un día'}</h2>
                  {!diaSel ? (
                    <p className="ayuda">Toca un día del calendario o usa «Fecha siguiente» para recorrer tus fechas límite.</p>
                  ) : !delDia.length ? (
                    <p className="ayuda">No hay fechas límite este día.</p>
                  ) : (
                    <ul className="cal-eventos">
                      {delDia.map((e) => (
                        <li key={e.id} className={e.id === eventoSel ? 'resaltado' : ''} style={{ borderLeftColor: colorSalon(e.salon.id) }}>
                          <strong>{e.titulo}</strong>
                          <span className="ayuda">{e.salon.name} · hasta las {hora(e.fecha)}{e.fecha < ahora ? ' · fecha pasada' : ''}</span>
                          <Link to={`/grupos/${e.salon.id}?tab=calificacion`}>Ver avance</Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </aside>
              </div>
              <section aria-labelledby="cal-lista">
                <h2 id="cal-lista" className="h3">Fechas límite de este mes</h2>
                {!delMes.length ? <Vacio titulo="No hay fechas límite este mes">Publica una actividad en un salón para verla aquí.</Vacio> : (
                  <ul className="fechas-mes">{delMes.map((e) => {
                    const vencida = e.fecha < ahora;
                    return (
                      <li key={e.id} className={e.id === eventoSel ? 'resaltado' : ''}>
                        <button type="button" className="enlace-boton" onClick={() => { setDiaSel(e.fecha); setEventoSel(e.id); }}>
                          <strong>{e.fecha.toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })}</strong>
                        </button>: {e.titulo} ({e.salon.name}){' '}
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
