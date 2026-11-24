import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { Aviso, Campo, Encabezado, Estado } from '../components/ui';
import { ESTADOS, fechaConAnio } from '../fechas';

export default function Expediente() {
  const { id } = useParams();
  const [d, setD] = useState(null);
  const [clin, setClin] = useState({ alergias: '', antecedentes: '' });
  const [nota, setNota] = useState({ texto: '', citaId: '' });
  const [msg, setMsg] = useState({ tipo: '', texto: '' });

  const cargar = useCallback(() => api(`/pacientes/${id}/expediente`).then((r) => {
    setD(r); setClin({ alergias: r.paciente.alergias || '', antecedentes: r.paciente.antecedentes || '' });
  }).catch((e) => setMsg({ tipo: 'error', texto: e.message })), [id]);
  useEffect(() => { cargar(); }, [cargar]);

  async function guardarClin(e) {
    e.preventDefault();
    try { await api(`/pacientes/${id}/clinico`, { method: 'PUT', body: clin }); setMsg({ tipo: 'exito', texto: 'Datos clínicos guardados.' }); } catch (x) { setMsg({ tipo: 'error', texto: x.message }); }
  }
  async function agregarNota(e) {
    e.preventDefault();
    try {
      await api(`/pacientes/${id}/notas`, { method: 'POST', body: { texto: nota.texto, citaId: nota.citaId ? Number(nota.citaId) : undefined } });
      setNota({ texto: '', citaId: '' }); setMsg({ tipo: 'exito', texto: 'Nota agregada.' }); cargar();
    } catch (x) { setMsg({ tipo: 'error', texto: x.message }); }
  }

  if (!d) return <><Aviso>{msg.texto}</Aviso><p className="cargando">Cargando expediente…</p></>;
  const p = d.paciente;
  return (
    <>
      <Encabezado titulo={p.nombre} sub={[p.telefono, p.email].filter(Boolean).join(' · ') || 'Sin datos de contacto'}>
        <Link className="btn" to="/pacientes">← Pacientes</Link>
      </Encabezado>
      <p className="nota-legal">Expediente básico de apoyo a la consulta. No sustituye al expediente clínico regulado por la NOM-004-SSA3-2012.</p>
      <Aviso tipo={msg.tipo || 'error'} onCerrar={() => setMsg({ tipo: '', texto: '' })}>{msg.texto}</Aviso>
      <div className="dos-columnas">
        <div>
          <form className="tarjeta" onSubmit={agregarNota}>
            <h2>Notas de consulta</h2>
            <Campo etiqueta="Nueva nota" name="texto">
              <textarea id="texto" rows={4} value={nota.texto} onChange={(e) => setNota({ ...nota, texto: e.target.value })} placeholder="Hallazgos, tratamiento, indicaciones…" />
            </Campo>
            <Campo etiqueta="Vincular a una cita (opcional)" name="cita">
              <select id="cita" value={nota.citaId} onChange={(e) => setNota({ ...nota, citaId: e.target.value })}>
                <option value="">Sin vincular</option>
                {d.citas.map((c) => <option key={c.id} value={c.id}>{fechaConAnio(c.fecha)} {c.hora} · {c.motivo}</option>)}
              </select>
            </Campo>
            <button className="btn btn-primario" disabled={!nota.texto.trim()}>Agregar nota</button>
            <ol className="notas">
              {d.notas.map((n) => (
                <li key={n.id}><time>{new Date(n.creado_en).toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' })}</time><p>{n.texto}</p></li>
              ))}
              {d.notas.length === 0 && <li className="vacio">Aún no hay notas.</li>}
            </ol>
          </form>
        </div>
        <div>
          <form className="tarjeta" onSubmit={guardarClin}>
            <h2>Datos clínicos</h2>
            <Campo etiqueta="Alergias" name="alergias"><textarea id="alergias" rows={2} value={clin.alergias} onChange={(e) => setClin({ ...clin, alergias: e.target.value })} /></Campo>
            <Campo etiqueta="Antecedentes" name="antecedentes"><textarea id="antecedentes" rows={3} value={clin.antecedentes} onChange={(e) => setClin({ ...clin, antecedentes: e.target.value })} /></Campo>
            <button className="btn">Guardar datos clínicos</button>
          </form>
          <section className="tarjeta">
            <h2>Citas</h2>
            <ul className="lista-simple">
              {d.citas.map((c) => <li key={c.id}><span>{fechaConAnio(c.fecha)} · {c.hora}</span><Estado estado={c.estado} mapa={ESTADOS} /></li>)}
              {d.citas.length === 0 && <li className="vacio">Sin citas registradas.</li>}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
