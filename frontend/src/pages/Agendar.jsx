import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { Aviso, Campo, Encabezado, SelectorHorario } from '../components/ui';
import { fechaLarga } from '../fechas';

export default function Agendar() {
  const nav = useNavigate();
  const [sel, setSel] = useState(null);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [enviando, setEnviando] = useState(false);

  async function confirmar(e) {
    e.preventDefault();
    if (!sel) return setError('Elige un horario disponible.');
    if (!motivo.trim()) return setError('Escribe brevemente el motivo de tu consulta.');
    setEnviando(true); setError('');
    try {
      await api('/citas', { method: 'POST', body: { ...sel, motivo } });
      nav('/mis-citas', { state: { exito: `Tu cita quedó agendada para el ${fechaLarga(sel.fecha)} a las ${sel.hora}.` } });
    } catch (err) {
      setError(err.message);
      if (err.status === 409) { setSel(null); setVersion((v) => v + 1); }
    } finally { setEnviando(false); }
  }

  return (
    <>
      <Encabezado titulo="Agendar cita" sub="Elige el día y el horario que mejor te acomode." />
      <form className="dos-columnas" onSubmit={confirmar}>
        <section className="tarjeta"><SelectorHorario valor={sel} onCambio={setSel} version={version} /></section>
        <aside className="tarjeta resumen">
          <h2>Resumen</h2>
          {sel ? (
            <p className="resumen-cita"><strong>{fechaLarga(sel.fecha)}</strong><span>{sel.hora} h</span></p>
          ) : <p className="vacio">Aún no eliges un horario.</p>}
          <Campo etiqueta="Motivo de la consulta" name="motivo">
            <textarea id="motivo" rows={3} maxLength={200} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej. limpieza dental, dolor de muela…" />
          </Campo>
          <Aviso>{error}</Aviso>
          <button className="btn btn-primario btn-bloque" disabled={enviando || !sel}>{enviando ? 'Agendando…' : 'Confirmar cita'}</button>
          <p className="nota">Podrás cancelar o reprogramar hasta 24 horas antes.</p>
        </aside>
      </form>
    </>
  );
}
