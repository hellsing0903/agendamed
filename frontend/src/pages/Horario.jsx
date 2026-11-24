import { useEffect, useState } from 'react';
import { api } from '../api';
import { Aviso, Campo, Encabezado } from '../components/ui';
import { DIAS, fechaLarga, hoy } from '../fechas';

const ORDEN = [1, 2, 3, 4, 5, 6, 0];

export default function Horario() {
  const [rangos, setRangos] = useState(null);
  const [duracion, setDuracion] = useState(30);
  const [bloqueados, setBloqueados] = useState([]);
  const [bloq, setBloq] = useState({ fecha: '', motivo: '' });
  const [msg, setMsg] = useState({ tipo: '', texto: '' });

  const aplicar = (r) => { setRangos(r.rangos); setDuracion(r.duracion); setBloqueados(r.bloqueados); };
  useEffect(() => { api('/horario').then(aplicar).catch((e) => setMsg({ tipo: 'error', texto: e.message })); }, []);

  const del = (d) => rangos.filter((r) => r.dia_semana === d);
  const actualizar = (i, campo, valor) => setRangos(rangos.map((r, k) => (k === i ? { ...r, [campo]: valor } : r)));

  async function guardar() {
    try { aplicar(await api('/horario', { method: 'PUT', body: { duracion, rangos } })); setMsg({ tipo: 'exito', texto: 'Horario guardado. La disponibilidad ya refleja los cambios.' }); } catch (e) { setMsg({ tipo: 'error', texto: e.message }); }
  }
  async function bloquear(e, forzar = false) {
    e?.preventDefault();
    try {
      aplicar(await api('/dias-bloqueados', { method: 'POST', body: { ...bloq, forzar } }));
      setBloq({ fecha: '', motivo: '' }); setMsg({ tipo: 'exito', texto: 'Fecha bloqueada.' });
    } catch (x) {
      if (x.status === 409 && window.confirm(`${x.message}\n\nLas citas existentes no se cancelan automáticamente.`)) return bloquear(null, true);
      if (x.status !== 409) setMsg({ tipo: 'error', texto: x.message });
    }
    return null;
  }
  async function desbloquear(f) { aplicar(await api(`/dias-bloqueados/${f}`, { method: 'DELETE' })); }

  if (!rangos) return <p className="cargando">Cargando horario…</p>;
  return (
    <>
      <Encabezado titulo="Horario de atención" sub="Define los días y horas en que atiendes. Solo esos horarios se ofrecen a los pacientes." />
      <Aviso tipo={msg.tipo || 'error'} onCerrar={() => setMsg({ tipo: '', texto: '' })}>{msg.texto}</Aviso>
      <div className="dos-columnas">
        <section className="tarjeta">
          <Campo etiqueta="Duración de cada consulta" name="duracion">
            <select id="duracion" value={duracion} onChange={(e) => setDuracion(Number(e.target.value))}>
              {[15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} minutos</option>)}
            </select>
          </Campo>
          <table className="tabla-horario">
            <thead><tr><th scope="col">Día</th><th scope="col">Rangos de atención</th></tr></thead>
            <tbody>
              {ORDEN.map((d) => (
                <tr key={d}>
                  <th scope="row">{DIAS[d]}</th>
                  <td>
                    {del(d).length === 0 && <span className="tenue">No atiende</span>}
                    {rangos.map((r, i) => r.dia_semana === d && (
                      <div key={i} className="rango">
                        <input type="time" step={900} value={r.hora_inicio} onChange={(e) => actualizar(i, 'hora_inicio', e.target.value)} aria-label={`Inicio ${DIAS[d]}`} />
                        <span>a</span>
                        <input type="time" step={900} value={r.hora_fin} onChange={(e) => actualizar(i, 'hora_fin', e.target.value)} aria-label={`Fin ${DIAS[d]}`} />
                        <button type="button" className="btn btn-texto" onClick={() => setRangos(rangos.filter((_, k) => k !== i))} aria-label="Quitar rango">Quitar</button>
                      </div>
                    ))}
                    <button type="button" className="btn btn-texto" onClick={() => setRangos([...rangos, { dia_semana: d, hora_inicio: '09:00', hora_fin: '14:00' }])}>+ Agregar rango</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" className="btn btn-primario" onClick={guardar}>Guardar horario</button>
        </section>
        <aside className="tarjeta">
          <h2>Días bloqueados</h2>
          <p className="nota">Vacaciones, congresos o días festivos. Esos días no se ofrecen horarios.</p>
          <form onSubmit={bloquear}>
            <Campo etiqueta="Fecha" name="fbloq" type="date" min={hoy()} value={bloq.fecha} onChange={(e) => setBloq({ ...bloq, fecha: e.target.value })} />
            <Campo etiqueta="Motivo (opcional)" name="motivo" value={bloq.motivo} onChange={(e) => setBloq({ ...bloq, motivo: e.target.value })} />
            <button className="btn" disabled={!bloq.fecha}>Bloquear fecha</button>
          </form>
          <ul className="lista-simple">
            {bloqueados.map((b) => (
              <li key={b.fecha}><span>{fechaLarga(b.fecha)}<span className="tenue">{b.motivo}</span></span><button type="button" className="btn btn-texto" onClick={() => desbloquear(b.fecha)}>Quitar</button></li>
            ))}
            {bloqueados.length === 0 && <li className="vacio">No hay fechas bloqueadas.</li>}
          </ul>
        </aside>
      </div>
    </>
  );
}
