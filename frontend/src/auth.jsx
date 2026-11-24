import { createContext, useContext, useEffect, useState } from 'react';
import { api, guardarSesion, leerSesion, onSesionExpirada } from './api';

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [sesion, setSesion] = useState(leerSesion);
  const [aviso, setAviso] = useState('');

  const fijar = (s) => { guardarSesion(s); setSesion(s); };
  useEffect(() => onSesionExpirada(() => { fijar(null); setAviso('Tu sesión expiró. Inicia sesión de nuevo.'); }), []);

  const valor = {
    usuario: sesion?.usuario || null,
    aviso,
    limpiarAviso: () => setAviso(''),
    async entrar(email, password) {
      const r = await api('/auth/login', { method: 'POST', body: { email, password } });
      fijar(r); setAviso('');
      return r.usuario;
    },
    async registrar(datos) {
      const r = await api('/auth/registro', { method: 'POST', body: datos });
      fijar(r);
      return r.usuario;
    },
    salir() { fijar(null); },
  };
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
export const inicioPorRol = (rol) => (rol === 'paciente' ? '/mis-citas' : '/agenda');
