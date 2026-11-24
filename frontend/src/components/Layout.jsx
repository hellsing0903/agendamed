import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';

const MENU = {
  paciente: [['/mis-citas', 'Mis citas'], ['/agendar', 'Agendar cita']],
  recepcionista: [['/agenda', 'Agenda'], ['/nueva-cita', 'Nueva cita'], ['/pacientes', 'Pacientes']],
  medico: [['/agenda', 'Agenda'], ['/nueva-cita', 'Nueva cita'], ['/pacientes', 'Pacientes'], ['/horario', 'Horario'], ['/personal', 'Personal']],
};
const ROL = { paciente: 'Paciente', recepcionista: 'Recepción', medico: 'Médico' };

export function Marca() {
  return (
    <span className="marca">
      <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" /><path d="M9 16h14M16 9v14" /></svg>
      AgendaMed
    </span>
  );
}

export default function Layout({ children }) {
  const { usuario, salir } = useAuth();
  const nav = useNavigate();
  return (
    <div className="app">
      <header className="barra">
        <div className="barra-interior">
          <Marca />
          <nav className="menu" aria-label="Principal">
            {MENU[usuario.rol].map(([to, txt]) => <NavLink key={to} to={to}>{txt}</NavLink>)}
          </nav>
          <div className="cuenta">
            <span className="cuenta-nombre">{usuario.nombre}<small>{ROL[usuario.rol]}</small></span>
            <button type="button" className="btn btn-texto" onClick={() => { salir(); nav('/login'); }}>Salir</button>
          </div>
        </div>
      </header>
      <main className="contenido">{children}</main>
    </div>
  );
}
