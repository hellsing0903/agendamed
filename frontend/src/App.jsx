import { Navigate, Route, Routes } from 'react-router-dom';
import { inicioPorRol, useAuth } from './auth';
import Layout from './components/Layout';
import Login from './pages/Login';
import Registro from './pages/Registro';
import Agendar from './pages/Agendar';
import MisCitas from './pages/MisCitas';
import Agenda from './pages/Agenda';
import NuevaCita from './pages/NuevaCita';
import Pacientes from './pages/Pacientes';
import Expediente from './pages/Expediente';
import Horario from './pages/Horario';
import Personal from './pages/Personal';

function Protegida({ roles, children }) {
  const { usuario } = useAuth();
  if (!usuario) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(usuario.rol)) return <Navigate to={inicioPorRol(usuario.rol)} replace />;
  return <Layout>{children}</Layout>;
}

const PACIENTE = ['paciente'];
const PERSONAL = ['recepcionista', 'medico'];
const MEDICO = ['medico'];

export default function App() {
  const { usuario } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={usuario ? <Navigate to={inicioPorRol(usuario.rol)} replace /> : <Login />} />
      <Route path="/registro" element={usuario ? <Navigate to={inicioPorRol(usuario.rol)} replace /> : <Registro />} />
      <Route path="/agendar" element={<Protegida roles={PACIENTE}><Agendar /></Protegida>} />
      <Route path="/mis-citas" element={<Protegida roles={PACIENTE}><MisCitas /></Protegida>} />
      <Route path="/agenda" element={<Protegida roles={PERSONAL}><Agenda /></Protegida>} />
      <Route path="/nueva-cita" element={<Protegida roles={PERSONAL}><NuevaCita /></Protegida>} />
      <Route path="/pacientes" element={<Protegida roles={PERSONAL}><Pacientes /></Protegida>} />
      <Route path="/pacientes/:id" element={<Protegida roles={MEDICO}><Expediente /></Protegida>} />
      <Route path="/horario" element={<Protegida roles={MEDICO}><Horario /></Protegida>} />
      <Route path="/personal" element={<Protegida roles={MEDICO}><Personal /></Protegida>} />
      <Route path="*" element={<Navigate to={usuario ? inicioPorRol(usuario.rol) : '/login'} replace />} />
    </Routes>
  );
}
