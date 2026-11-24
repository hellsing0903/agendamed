import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { Encabezado } from '../components/ui';
import { BuscadorPacientes } from './NuevaCita';

export default function Pacientes() {
  const { usuario } = useAuth();
  const nav = useNavigate();
  const esMedico = usuario.rol === 'medico';
  return (
    <>
      <Encabezado titulo="Pacientes" sub="Busca por nombre (sin importar acentos) o por teléfono." />
      <section className="tarjeta angosta">
        <BuscadorPacientes
          accion={esMedico ? 'Expediente' : 'Agendar'}
          onElegir={(p) => (esMedico ? nav(`/pacientes/${p.id}`) : nav('/nueva-cita', { state: { paciente: p } }))}
        />
      </section>
    </>
  );
}
