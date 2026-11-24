import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Aviso, Campo, Encabezado } from '../components/ui';

const VACIO = { nombre: '', email: '', telefono: '', password: '' };

export default function Personal() {
  const { usuario } = useAuth();
  const [lista, setLista] = useState([]);
  const [f, setF] = useState(VACIO);
  const [err, setErr] = useState({});
  const [msg, setMsg] = useState({ tipo: '', texto: '' });
  const cargar = useCallback(() => api('/personal').then((r) => setLista(r.personal)).catch((e) => setMsg({ tipo: 'error', texto: e.message })), []);
  useEffect(() => { cargar(); }, [cargar]);

  async function crear(e) {
    e.preventDefault();
    try {
      await api('/personal', { method: 'POST', body: { ...f, telefono: f.telefono || undefined } });
      setF(VACIO); setErr({}); setMsg({ tipo: 'exito', texto: 'Cuenta de recepción creada.' }); cargar();
    } catch (x) { setErr(x.errores); setMsg({ tipo: 'error', texto: x.message }); }
  }
  async function alternar(u) {
    try { await api(`/personal/${u.id}`, { method: 'PATCH', body: { activo: !u.activo } }); cargar(); } catch (x) { setMsg({ tipo: 'error', texto: x.message }); }
  }

  return (
    <>
      <Encabezado titulo="Personal" sub="Cuentas con acceso a la agenda del consultorio." />
      <Aviso tipo={msg.tipo || 'error'} onCerrar={() => setMsg({ tipo: '', texto: '' })}>{msg.texto}</Aviso>
      <div className="dos-columnas">
        <section className="tarjeta">
          <ul className="lista-simple">
            {lista.map((u) => (
              <li key={u.id} className={u.activo ? '' : 'inactivo'}>
                <span><strong>{u.nombre}</strong><span className="tenue">{u.email} · {u.rol === 'medico' ? 'Médico' : 'Recepción'}</span></span>
                {u.id !== usuario.id
                  ? <button type="button" className={`btn${u.activo ? ' btn-peligro' : ''}`} onClick={() => alternar(u)}>{u.activo ? 'Desactivar' : 'Reactivar'}</button>
                  : <span className="tenue">Tú</span>}
              </li>
            ))}
          </ul>
        </section>
        <form className="tarjeta" onSubmit={crear} noValidate>
          <h2>Nueva cuenta de recepción</h2>
          <Campo etiqueta="Nombre" name="nombre" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} error={err.nombre} />
          <Campo etiqueta="Correo" name="email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} error={err.email} />
          <Campo etiqueta="Teléfono (opcional)" name="telefono" inputMode="numeric" maxLength={10} value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value.replace(/\D/g, '') })} error={err.telefono} />
          <Campo etiqueta="Contraseña inicial" name="password" type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} error={err.password} ayuda="Mínimo 8 caracteres. Compártela en persona." />
          <button className="btn btn-primario">Crear cuenta</button>
        </form>
      </div>
    </>
  );
}
