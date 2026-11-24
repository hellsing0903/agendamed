import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { Aviso, Encabezado, Estado } from '../components/ui';
import { ESTADOS, fechaCorta, fechaLarga, hoy, lunesDe, sumarDias } from '../fechas';

function Detalle({ cita, onCambio, onCerrar, esMedico }) {
  const [error, setError] = useState('');
  async function cambiar(estado) {
    try { await api(`/citas/${cita.id}/estado`, { method: 'PATCH', body: { estado } }); onCambio(); } catch (e) { setError(e.message); }
  }
  return (
    <aside className="tarjeta detalle" aria-label="Detalle de la cita">
      <div className="detalle-cab">
        <h2>{cita.paciente_nombre}</h2>
        <button type="button" className="aviso-cerrar" onClick={onCerrar} aria-label="Cerrar detalle">×</button>
      </div>
      <dl>
        <dt>Cuándo</dt><dd>{fechaLarga(cita.fecha)}, {cita.hora} h</dd>
        <dt>Motivo</dt><dd>{cita.motivo}</dd>
        <dt>Teléfono</dt><dd>{cita.paciente_telefono ? <a href={`tel:${cita.paciente_telefono}`}>{cita.paciente_telefono}</a> : '—'}</dd>
        <dt>Estado</dt><dd><Estado estado={cita.estado} mapa={ESTADOS} /></dd>
      </dl>
      <Aviso>{error}</Aviso>
      {cita.estado === 'programada' && (
        <div className="acciones apiladas">
          <button type="button" className="btn btn-primario" onClick={() => cambiar('atendida')}>Marcar como atendida</button>
          <button type="button" className="btn" onClick={() => cambiar('no_asistio')}>No asistió</button>
          <button type="button" className="btn btn-peligro" onClick={() => window.confirm('¿Cancelar esta cita?') && cambiar('cancelada')}>Cancelar cita</button>
        </div>
      )}
      {esMedico && <Link className="btn btn-texto" to={`/pacientes/${cita.paciente_id}`}>Ver expediente →</Link>}
    </aside>
  );
}

export default function Agenda() {
  const { usuario } = useAuth();
  const [vista, setVista] = useState('dia');
  const [fecha, setFecha] = useState(hoy());
  const [citas, setCitas] = useState(null);
  const [error, setError] = useState('');
  const [sel, setSel] = useState(null);

  const desde = vista === 'dia' ? fecha : lunesDe(fecha);
  const hasta = vista === 'dia' ? fecha : sumarDias(desde, 6);
  const cargar = useCallback(() => {
    api(`/agenda?desde=${desde}&hasta=${hasta}`).then((r) => {
      setCitas(r.citas);
      setSel((s) => (s ? r.citas.find((c) => c.id === s.id) || null : null));
    }).catch((e) => setError(e.message));
  }, [desde, hasta]);
  useEffect(() => { setCitas(null); cargar(); }, [cargar]);

  const paso = vista === 'dia' ? 1 : 7;
  const dias = vista === 'dia' ? [fecha] : Array.from({ length: 6 }, (_, i) => sumarDias(desde, i));
  const activas = (citas || []).filter((c) => c.estado === 'programada').length;

  return (
    <>
      <Encabezado titulo="Agenda" sub={vista === 'dia' ? fechaLarga(fecha) : `Semana del ${fechaCorta(desde)} al ${fechaCorta(sumarDias(desde, 5))}`}>
        <Link className="btn btn-primario" to="/nueva-cita">Nueva cita</Link>
      </Encabezado>
      <div className="barra-herramientas">
        <div className="segmentado" role="group" aria-label="Vista">
          <button type="button" aria-pressed={vista === 'dia'} onClick={() => setVista('dia')}>Día</button>
          <button type="button" aria-pressed={vista === 'semana'} onClick={() => setVista('semana')}>Semana</button>
        </div>
        <div className="navegacion-fecha">
          <button type="button" className="btn" onClick={() => setFecha(sumarDias(fecha, -paso))} aria-label="Anterior">‹</button>
          <button type="button" className="btn" onClick={() => setFecha(hoy())}>Hoy</button>
          <button type="button" className="btn" onClick={() => setFecha(sumarDias(fecha, paso))} aria-label="Siguiente">›</button>
          <input type="date" value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)} aria-label="Ir a fecha" />
        </div>
        {citas && <p className="tenue">{activas} cita{activas === 1 ? '' : 's'} programada{activas === 1 ? '' : 's'}</p>}
      </div>
      <Aviso onCerrar={() => setError('')}>{error}</Aviso>
      <div className={`agenda-cuerpo${sel ? ' con-detalle' : ''}`}>
        <div className={vista === 'semana' ? 'semana' : ''}>
          {!citas ? <p className="cargando">Cargando agenda…</p> : dias.map((d) => {
            const delDia = citas.filter((c) => c.fecha === d);
            return (
              <section key={d} className="dia">
                {vista === 'semana' && <h2 className={`dia-titulo${d === hoy() ? ' es-hoy' : ''}`}>{fechaCorta(d)}</h2>}
                {delDia.length === 0 ? <p className="vacio">Sin citas</p> : (
                  <ul className="agenda-lista">
                    {delDia.map((c) => (
                      <li key={c.id}>
                        <button type="button" className={`agenda-item borde-${ESTADOS[c.estado].clase}${sel?.id === c.id ? ' activo' : ''}`} onClick={() => setSel(c)}>
                          <span className="agenda-hora">{c.hora}</span>
                          <span className="agenda-info"><strong>{c.paciente_nombre}</strong><span className="tenue">{c.motivo}</span></span>
                          <Estado estado={c.estado} mapa={ESTADOS} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
        {sel && <Detalle cita={sel} esMedico={usuario.rol === 'medico'} onCambio={cargar} onCerrar={() => setSel(null)} />}
      </div>
    </>
  );
}
