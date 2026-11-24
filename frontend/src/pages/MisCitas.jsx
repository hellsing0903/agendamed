import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api';
import { Aviso, Encabezado, Estado, SelectorHorario } from '../components/ui';
import { ESTADOS, fechaConAnio, fechaLarga } from '../fechas';

function Reprogramar({ cita, onListo, onCancelar }) {
  const [sel, setSel] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  async function guardar() {
    try {
      await api(`/citas/${cita.id}/reprogramar`, { method: 'POST', body: sel });
      onListo(`Tu cita se movió al ${fechaLarga(sel.fecha)} a las ${sel.hora}.`);
    } catch (e) { setError(e.message); setSel(null); setVersion((v) => v + 1); }
  }
  return (
    <div className="reprogramar">
      <SelectorHorario valor={sel} onCambio={setSel} version={version} />
      <Aviso>{error}</Aviso>
      <div className="acciones">
        <button type="button" className="btn btn-primario" disabled={!sel} onClick={guardar}>Mover a {sel ? `${sel.hora} h` : 'este horario'}</button>
        <button type="button" className="btn" onClick={onCancelar}>No cambiar</button>
      </div>
    </div>
  );
}

export default function MisCitas() {
  const { state } = useLocation();
  const [datos, setDatos] = useState(null);
  const [exito, setExito] = useState(state?.exito || '');
  const [error, setError] = useState('');
  const [editando, setEditando] = useState(null);
  const cargar = useCallback(() => api('/citas/mias').then(setDatos).catch((e) => setError(e.message)), []);
  useEffect(() => { cargar(); }, [cargar]);

  async function cancelar(c) {
    if (!window.confirm(`¿Cancelar tu cita del ${fechaLarga(c.fecha)} a las ${c.hora}? El horario quedará libre para otro paciente.`)) return;
    setError(''); setExito('');
    try { await api(`/citas/${c.id}/cancelar`, { method: 'POST' }); setExito('Tu cita fue cancelada.'); cargar(); } catch (e) { setError(e.message); }
  }

  return (
    <>
      <Encabezado titulo="Mis citas">
        <Link className="btn btn-primario" to="/agendar">Agendar cita</Link>
      </Encabezado>
      <Aviso tipo="exito" onCerrar={() => setExito('')}>{exito}</Aviso>
      <Aviso onCerrar={() => setError('')}>{error}</Aviso>
      {!datos ? <p className="cargando">Cargando…</p> : (
        <>
          <h2 className="seccion">Próximas</h2>
          {datos.proximas.length === 0 && <div className="tarjeta vacio-grande">No tienes citas próximas. <Link to="/agendar">Agenda una</Link>.</div>}
          <ul className="lista-citas">
            {datos.proximas.map((c) => (
              <li key={c.id} className="tarjeta cita">
                <div className="cita-cuando"><strong>{fechaLarga(c.fecha)}</strong><span>{c.hora} h</span></div>
                <div className="cita-motivo">{c.motivo}</div>
                {editando === c.id ? (
                  <Reprogramar cita={c} onCancelar={() => setEditando(null)} onListo={(m) => { setEditando(null); setExito(m); cargar(); }} />
                ) : c.puedeModificar ? (
                  <div className="acciones">
                    <button type="button" className="btn" onClick={() => setEditando(c.id)}>Reprogramar</button>
                    <button type="button" className="btn btn-peligro" onClick={() => cancelar(c)}>Cancelar</button>
                  </div>
                ) : (
                  <p className="nota">Faltan menos de 24 horas. Para cambiar esta cita, llama al consultorio.</p>
                )}
              </li>
            ))}
          </ul>
          {datos.historial.length > 0 && (
            <>
              <h2 className="seccion">Historial</h2>
              <ul className="lista-simple tarjeta">
                {datos.historial.map((c) => (
                  <li key={c.id}><span>{fechaConAnio(c.fecha)} · {c.hora} h</span><span className="tenue">{c.motivo}</span><Estado estado={c.estado} mapa={ESTADOS} /></li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </>
  );
}
