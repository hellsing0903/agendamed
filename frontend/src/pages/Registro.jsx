import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { Aviso, Campo } from '../components/ui';
import { Portada } from './Login';

function validar(f) {
  const e = {};
  if (!f.nombre.trim()) e.nombre = 'Escribe tu nombre completo';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email)) e.email = 'Correo electrónico no válido';
  if (!/^\d{10}$/.test(f.telefono)) e.telefono = 'El teléfono debe tener 10 dígitos';
  if (f.password.length < 8) e.password = 'Debe tener al menos 8 caracteres';
  if (!f.privacidad) e.privacidad = 'Debes aceptar el aviso de privacidad';
  return e;
}

export default function Registro() {
  const { registrar } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ nombre: '', email: '', telefono: '', password: '', privacidad: false });
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const cambiar = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function enviar(e) {
    e.preventDefault();
    const v = validar(f);
    setErrores(v); setError('');
    if (Object.keys(v).length) return;
    setEnviando(true);
    try {
      await registrar({ nombre: f.nombre, email: f.email, telefono: f.telefono, password: f.password });
      nav('/agendar', { replace: true });
    } catch (err) {
      setError(err.message); setErrores(err.errores);
    } finally { setEnviando(false); }
  }

  return (
    <Portada>
      <form className="tarjeta form-acceso" onSubmit={enviar} noValidate>
        <h1>Crear cuenta de paciente</h1>
        <Aviso>{error}</Aviso>
        <Campo etiqueta="Nombre completo" name="nombre" autoComplete="name" value={f.nombre} onChange={cambiar('nombre')} error={errores.nombre} />
        <Campo etiqueta="Correo electrónico" name="email" type="email" autoComplete="email" value={f.email} onChange={cambiar('email')} error={errores.email} />
        <Campo etiqueta="Teléfono celular" name="telefono" inputMode="numeric" maxLength={10} autoComplete="tel-national" value={f.telefono}
          onChange={(e) => setF({ ...f, telefono: e.target.value.replace(/\D/g, '') })} error={errores.telefono} ayuda="10 dígitos, sin espacios." />
        <Campo etiqueta="Contraseña" name="password" type="password" autoComplete="new-password" value={f.password} onChange={cambiar('password')} error={errores.password} ayuda="Mínimo 8 caracteres." />
        <details className="privacidad">
          <summary>Aviso de privacidad</summary>
          <p>El consultorio es responsable del tratamiento de tus datos personales (nombre, correo, teléfono y datos de salud que registre el médico), que se usan solo para agendar tus citas, enviarte recordatorios y llevar tu expediente. No se comparten con terceros. Puedes solicitar el acceso, rectificación, cancelación u oposición (derechos ARCO) en la recepción del consultorio, conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares.</p>
        </details>
        <label className={`casilla${errores.privacidad ? ' con-error' : ''}`}>
          <input type="checkbox" checked={f.privacidad} onChange={cambiar('privacidad')} /> He leído y acepto el aviso de privacidad
        </label>
        {errores.privacidad && <p className="campo-error">{errores.privacidad}</p>}
        <button className="btn btn-primario btn-bloque" disabled={enviando}>{enviando ? 'Creando cuenta…' : 'Crear cuenta'}</button>
        <p className="pie-form">¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link></p>
      </form>
    </Portada>
  );
}
