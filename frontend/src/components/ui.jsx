import { useEffect, useState } from 'react';
import { api } from '../api';
import { fechaLarga, hoy, sumarDias } from '../fechas';

export function Campo({ etiqueta, error, ayuda, id, children, ...props }) {
  const cid = id || props.name;
  return (
    <div className={`campo${error ? ' con-error' : ''}`}>
      <label htmlFor={cid}>{etiqueta}</label>
      {children || <input id={cid} aria-invalid={!!error} aria-describedby={error ? `${cid}-error` : undefined} {...props} />}
      {error ? <p className="campo-error" id={`${cid}-error`}>{error}</p> : ayuda && <p className="campo-ayuda">{ayuda}</p>}
    </div>
  );
}

export function Aviso({ tipo = 'error', children, onCerrar }) {
  if (!children) return null;
  return (
    <div className={`aviso aviso-${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>
      <span>{children}</span>
      {onCerrar && <button type="button" className="aviso-cerrar" onClick={onCerrar} aria-label="Cerrar aviso">×</button>}
    </div>
  );
}

export function Encabezado({ titulo, children, sub }) {
  return (
    <div className="encabezado">
      <div>
        <h1>{titulo}</h1>
        {sub && <p className="sub">{sub}</p>}
      </div>
      {children && <div className="encabezado-acciones">{children}</div>}
    </div>
  );
}

export const Estado = ({ estado, mapa }) => <span className={`estado estado-${mapa[estado].clase}`}>{mapa[estado].texto}</span>;

// Selector de fecha y horario disponible (HU-03); recarga cuando cambia `version`
export function SelectorHorario({ valor, onCambio, version = 0 }) {
  const [fecha, setFecha] = useState(valor?.fecha || sumarDias(hoy(), 1));
  const [horarios, setHorarios] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    setHorarios(null); setError('');
    api(`/disponibilidad?fecha=${fecha}`)
      .then((r) => vivo && setHorarios(r.horarios))
      .catch((e) => vivo && setError(e.message));
    return () => { vivo = false; };
  }, [fecha, version]);

  const manana = [];
  const tarde = [];
  (horarios || []).forEach((h) => (h < '14:00' ? manana : tarde).push(h));
  const elegir = (h) => onCambio({ fecha, hora: h });

  return (
    <div className="selector">
      <Campo etiqueta="Fecha" name="fecha" type="date" value={fecha} min={hoy()} max={sumarDias(hoy(), 30)}
        onChange={(e) => { setFecha(e.target.value); onCambio(null); }} ayuda="Puedes agendar con hasta 30 días de anticipación." />
      <p className="selector-dia">{fecha && fechaLarga(fecha)}</p>
      {error && <Aviso>{error}</Aviso>}
      {horarios === null && !error && <p className="cargando">Buscando horarios…</p>}
      {horarios && horarios.length === 0 && (
        <p className="vacio">No hay horarios disponibles este día. Prueba con otra fecha.</p>
      )}
      {[['Mañana', manana], ['Tarde', tarde]].map(([nombre, lista]) => lista.length > 0 && (
        <fieldset key={nombre} className="horas">
          <legend>{nombre}</legend>
          <div className="horas-rejilla">
            {lista.map((h) => {
              const activo = valor && valor.fecha === fecha && valor.hora === h;
              return (
                <button key={h} type="button" className={`hora${activo ? ' activa' : ''}`} aria-pressed={activo} onClick={() => elegir(h)}>{h}</button>
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
