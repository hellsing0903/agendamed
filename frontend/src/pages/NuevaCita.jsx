import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { Aviso, Campo, Encabezado, SelectorHorario } from '../components/ui';
import { fechaLarga } from '../fechas';

export function BuscadorPacientes({ onElegir, accion = 'Elegir' }) {
  const [q, setQ] = useState('');
  const [lista, setLista] = useState([]);
  useEffect(() => {
    const t = setTimeout(() => api(`/pacientes?q=${encodeURIComponent(q)}`).then((r) => setLista(r.pacientes)).catch(() => setLista([])), 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div>
      <Campo etiqueta="Buscar paciente" name="buscar" type="search" placeholder="Nombre o teléfono" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="lista-simple resultados">
        {lista.map((p) => (
          <li key={p.id}>
            <span><strong>{p.nombre}</strong><span className="tenue">{p.telefono || 'Sin teléfono'}</span></span>
            <button type="button" className="btn" onClick={() => onElegir(p)}>{accion}</button>
          </li>
        ))}
        {lista.length === 0 && <li className="vacio">Sin resultados.</li>}
      </ul>
    </div>
  );
}

function AltaRapida({ onCreado }) {
  const [f, setF] = useState({ nombre: '', telefono: '', email: '' });
  const [err, setErr] = useState({});
  const [msg, setMsg] = useState('');
  async function crear(e) {
    e.preventDefault();
    try {
      const r = await api('/pacientes', { method: 'POST', body: { ...f, email: f.email || undefined } });
      onCreado(r.paciente);
    } catch (x) { setErr(x.errores); setMsg(x.message); }
  }
  return (
    <form onSubmit={crear} className="alta-rapida" noValidate>
      <Aviso>{msg}</Aviso>
      <Campo etiqueta="Nombre completo" name="nombre" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} error={err.nombre} />
      <Campo etiqueta="Teléfono" name="telefono" inputMode="numeric" maxLength={10} value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value.replace(/\D/g, '') })} error={err.telefono} />
      <Campo etiqueta="Correo (opcional, para recordatorios)" name="email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} error={err.email} />
      <button className="btn btn-primario">Registrar paciente</button>
    </form>
  );
}

export default function NuevaCita() {
  const nav = useNavigate();
  const { state } = useLocation();
  const [paciente, setPaciente] = useState(state?.paciente || null);
  const [modo, setModo] = useState('buscar');
  const [sel, setSel] = useState(null);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  async function guardar() {
    if (!motivo.trim()) return setError('Escribe el motivo de la consulta.');
    try {
      await api('/citas', { method: 'POST', body: { ...sel, motivo, pacienteId: paciente.id } });
      nav('/agenda');
    } catch (e) { setError(e.message); if (e.status === 409) { setSel(null); setVersion((v) => v + 1); } }
  }

  return (
    <>
      <Encabezado titulo="Nueva cita" sub="Para pacientes que llaman por teléfono o escriben por WhatsApp." />
      <div className="dos-columnas">
        <section className="tarjeta">
          <h2 className="paso"><span>1</span> Paciente</h2>
          {paciente ? (
            <div className="elegido">
              <span><strong>{paciente.nombre}</strong><span className="tenue">{paciente.telefono}</span></span>
              <button type="button" className="btn btn-texto" onClick={() => setPaciente(null)}>Cambiar</button>
            </div>
          ) : (
            <>
              <div className="segmentado" role="group" aria-label="Tipo de paciente">
                <button type="button" aria-pressed={modo === 'buscar'} onClick={() => setModo('buscar')}>Ya registrado</button>
                <button type="button" aria-pressed={modo === 'nuevo'} onClick={() => setModo('nuevo')}>Paciente nuevo</button>
              </div>
              {modo === 'buscar' ? <BuscadorPacientes onElegir={setPaciente} /> : <AltaRapida onCreado={setPaciente} />}
            </>
          )}
          <h2 className="paso"><span>2</span> Horario</h2>
          <SelectorHorario valor={sel} onCambio={setSel} version={version} />
        </section>
        <aside className="tarjeta resumen">
          <h2>Resumen</h2>
          <p><span className="tenue">Paciente:</span> {paciente ? paciente.nombre : '—'}</p>
          <p><span className="tenue">Cuándo:</span> {sel ? `${fechaLarga(sel.fecha)}, ${sel.hora} h` : '—'}</p>
          <Campo etiqueta="Motivo de la consulta" name="motivo">
            <textarea id="motivo" rows={3} maxLength={200} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </Campo>
          <Aviso>{error}</Aviso>
          <button type="button" className="btn btn-primario btn-bloque" disabled={!paciente || !sel} onClick={guardar}>Guardar cita</button>
        </aside>
      </div>
    </>
  );
}
