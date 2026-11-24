import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { inicioPorRol, useAuth } from '../auth';
import { Marca } from '../components/Layout';
import { Aviso, Campo } from '../components/ui';

export function Portada({ children }) {
  return (
    <div className="portada">
      <section className="portada-lado">
        <Marca />
        <h2>Tu cita, sin llamadas ni esperas.</h2>
        <p>Consulta los horarios libres del consultorio, agenda en un minuto y recibe un recordatorio un día antes.</p>
      </section>
      <section className="portada-form">{children}</section>
    </div>
  );
}

export default function Login() {
  const { entrar, aviso, limpiarAviso } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setError(''); limpiarAviso(); setEnviando(true);
    try {
      const u = await entrar(f.email, f.password);
      nav(inicioPorRol(u.rol), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally { setEnviando(false); }
  }

  return (
    <Portada>
      <form className="tarjeta form-acceso" onSubmit={enviar} noValidate>
        <h1>Iniciar sesión</h1>
        <Aviso tipo="info">{aviso}</Aviso>
        <Aviso>{error}</Aviso>
        <Campo etiqueta="Correo electrónico" name="email" type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Campo etiqueta="Contraseña" name="password" type="password" autoComplete="current-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        <button className="btn btn-primario btn-bloque" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
        <p className="pie-form">¿Eres paciente nuevo? <Link to="/registro">Crea tu cuenta</Link></p>
      </form>
    </Portada>
  );
}
