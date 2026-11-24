const nodemailer = require('nodemailer');
const { smtp } = require('../config');

// Sin SMTP configurado (desarrollo), los correos se generan en formato JSON y se escriben en la consola.
let transporte;
function obtenerTransporte() {
  if (!transporte) {
    transporte = smtp.host
      ? nodemailer.createTransport({ host: smtp.host, port: smtp.port, secure: smtp.port === 465, auth: { user: smtp.user, pass: smtp.pass } })
      : nodemailer.createTransport({ jsonTransport: true });
  }
  return transporte;
}

async function enviarCorreo({ to, subject, text, html }) {
  const info = await obtenerTransporte().sendMail({ from: smtp.from, to, subject, text, html });
  if (!smtp.host && process.env.NODE_ENV !== 'test') console.log('[correo de desarrollo]', to, '|', subject);
  return info;
}

module.exports = { enviarCorreo };
