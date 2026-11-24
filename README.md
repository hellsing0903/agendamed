# AgendaMed

Sistema web de gestión de citas para consultorio. Es el proyecto integrador de la asignatura *Gestión de Desarrollo de Software*, Universidad Politécnica de Tulancingo, 2026.

- **Pacientes:** se registran, consultan los horarios libres, agendan, reprograman y cancelan citas (con 24 h de anticipación) y reciben un recordatorio por correo un día antes.
- **Recepción:** registra las citas de pacientes que llaman por teléfono, consulta la agenda y cambia el estado de las citas.
- **Médico:** configura el horario de atención y los días bloqueados, consulta el expediente básico, agrega notas de consulta y administra las cuentas del personal.

## Tecnología

| Capa | Herramientas |
|---|---|
| Frontend | React 18, React Router, Vite |
| Backend | Node.js, Express, Knex, JWT, bcrypt, node-cron, Nodemailer |
| Base de datos | PostgreSQL en producción · SQLite en desarrollo y pruebas |
| Calidad | Jest + Supertest (pruebas unitarias y de integración), ESLint, GitHub Actions |

## Cómo ejecutarlo en local

Requisitos: Node.js 20 o superior.

```bash
# 1. API (puerto 4000)
cd backend
npm install
npm run seed      # crea la base de datos SQLite con datos de demostración
npm run dev

# 2. Web (puerto 5173), en otra terminal
cd frontend
npm install
npm run dev
```

Abre http://localhost:5173.

### Cuentas de demostración

Todas usan la contraseña de prueba `Demo1234!` (definida en `backend/seeds/01_demo.js`):

| Rol | Correo |
|---|---|
| Médico | medico@demo.mx |
| Recepción | recepcion@demo.mx |
| Paciente | paciente@demo.mx |

## Pruebas

```bash
cd backend
npm test           # pruebas unitarias y de integración
npm run coverage   # con reporte de cobertura (umbral mínimo: 70 % de líneas)
```

## Estructura

```
backend/
  migrations/   esquema de la base de datos (Knex)
  seeds/        datos de demostración
  src/
    routes/     endpoints REST por recurso (auth, citas, horario, pacientes, personal)
    services/   reglas de negocio: disponibilidad, recordatorios, correo
    middleware/ autenticación JWT y autorización por rol
  tests/        unit/ e integration/
frontend/
  src/pages/    una pantalla por flujo de usuario
  src/components/
.github/        integración continua y plantilla de pull request
```

## Flujo de trabajo (GitFlow)

| Rama | Uso |
|---|---|
| `main` | Versiones liberadas; cada fusión lleva una etiqueta `vX.Y.Z` |
| `develop` | Integración del sprint en curso |
| `feature/HU-XX-descripcion` | Una historia de usuario; se fusiona a `develop` mediante pull request |
| `release/X.Y.Z` | Estabilización y pruebas de aceptación antes de liberar |
| `hotfix/X.Y.Z` | Correcciones urgentes sobre `main` |

Los mensajes de commit siguen *Conventional Commits* (`feat:`, `fix:`, `test:`, `docs:`, `chore:`), con la historia de usuario entre paréntesis cuando aplica, por ejemplo `feat(HU-04): agendar cita`.

## Despliegue

En producción, el backend sirve el frontend compilado (`frontend/dist`). Variables de entorno: ver `backend/.env.example`. Se necesitan al menos `DATABASE_URL`, `JWT_SECRET`, `APP_URL` y los datos `SMTP_*` del proveedor de correo.
