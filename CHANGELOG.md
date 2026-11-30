# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [Versionado Semántico](https://semver.org/lang/es/).

## [Sin publicar]

## [1.0.0-rc.2] - 2026-11-30

Segunda candidata: prepara el despliegue en Render. Pendiente de las pruebas de aceptación con el cliente.

### Agregado
- Blueprint de despliegue en Render (`render.yaml`) con PostgreSQL.
- Script `crear-medico` para dar de alta la cuenta inicial en producción.
- Job de CI que ejecuta las pruebas contra PostgreSQL 16.

### Cambiado
- La API no arranca en producción si falta `JWT_SECRET`.
- Se excluye del repositorio la caché local de herramientas de diseño (`.impeccable/`).
- El blueprint usa el plan gratuito de Render para la demostración académica.

### Corregido
- La compilación en Render instalaba el *frontend* sin dependencias de desarrollo (por `NODE_ENV=production`) y fallaba al no encontrar Vite.

## [1.0.0-rc.1] - 2026-11-23

Candidata a versión 1.0.0: incluye las 14 historias Must y Should del Product Backlog. Pendiente de las pruebas de aceptación con el cliente.

### Agregado
- Registro de pacientes con aviso de privacidad e inicio de sesión con JWT y bloqueo tras 5 intentos fallidos (HU-01, HU-02).
- Consulta de horarios disponibles, agendado, cancelación y reprogramación con regla de 24 horas (HU-03 a HU-06).
- Configuración del horario de atención, duración de la consulta y días bloqueados (HU-07).
- Agenda del médico en vista de día y semana, cambio de estado de las citas y registro de citas por recepción (HU-08 a HU-10).
- Expediente básico con datos clínicos y notas, y búsqueda de pacientes sin distinguir acentos (HU-11, HU-12).
- Recordatorios por correo 24 horas antes con reintento y bitácora de fallos (HU-13).
- Administración de cuentas del personal (HU-16).
- 55 pruebas automatizadas (unitarias y de integración) e integración continua en GitHub Actions.

### Corregido
- Una ruta inexistente de la API respondía 401 en lugar de 404 (DEF-01).
