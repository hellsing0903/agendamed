// Configuración central. Todo valor sensible se toma de variables de entorno.
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET es obligatorio en producción');
}
module.exports = {
  port: Number(process.env.PORT) || 4000,
  jwtSecret: process.env.JWT_SECRET || 'solo-para-desarrollo-cambiar-en-produccion',
  jwtExpira: '8h',
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  reglas: {
    maxIntentosLogin: 5,
    minutosBloqueo: 15,
    maxCitasActivas: 2,
    diasMaxAnticipacion: 30,
    horasMinCancelacion: 24,
    duracionesPermitidas: [15, 20, 30, 45, 60],
  },
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM || 'AgendaMed <no-responder@agendamed.local>',
  },
};
