'use strict';

const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  const useEthereal = process.env.SMTP_USE_ETHEREAL === 'true';

  if (useEthereal) {
    // For development: use Ethereal fake SMTP
    transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: process.env.ETHEREAL_USER || '',
        pass: process.env.ETHEREAL_PASS || ''
      }
    });
  } else {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      },
      tls: {
        rejectUnauthorized: process.env.NODE_ENV === 'production'
      }
    });
  }

  return transporter;
}

async function sendVerificationEmail(to, username, token) {
  const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
  const verifyUrl = `${baseUrl}/api/auth/verify-email?token=${token}`;

  const html = `
<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0a0a0f;font-family:Georgia,serif;">
  <div style="max-width:600px;margin:40px auto;background:#12121a;border:1px solid #2d6a4f;border-radius:12px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#1a3a2a 0%,#0d2010 100%);padding:32px;text-align:center;">
      <div style="font-size:48px;margin-bottom:8px;">🦕</div>
      <h1 style="color:#52b788;margin:0;font-size:28px;letter-spacing:2px;">DINOS WIKI</h1>
      <p style="color:#74c69d;margin:8px 0 0;font-size:13px;letter-spacing:1px;">LA ENCICLOPEDIA DEL MESOZOICO</p>
    </div>
    <div style="padding:32px;">
      <h2 style="color:#b7e4c7;margin:0 0 16px;">¡Bienvenido, ${username}!</h2>
      <p style="color:#95d5b2;line-height:1.7;margin:0 0 24px;">
        Gracias por unirte a DinosWiki. Para activar tu cuenta y comenzar tu exploración por la era Mesozoica, verifica tu dirección de correo electrónico.
      </p>
      <div style="text-align:center;margin:32px 0;">
        <a href="${verifyUrl}" 
           style="background:linear-gradient(135deg,#2d6a4f,#52b788);color:#0a0a0f;text-decoration:none;padding:14px 36px;border-radius:8px;font-weight:bold;font-size:16px;display:inline-block;letter-spacing:1px;">
          ✓ VERIFICAR CORREO
        </a>
      </div>
      <p style="color:#74c69d;font-size:13px;line-height:1.6;">
        Si el botón no funciona, copia y pega este enlace en tu navegador:<br>
        <a href="${verifyUrl}" style="color:#52b788;word-break:break-all;">${verifyUrl}</a>
      </p>
      <hr style="border:none;border-top:1px solid #2d6a4f;margin:24px 0;">
      <p style="color:#52b788;font-size:12px;margin:0;">
        Este enlace expirará en <strong>24 horas</strong>. Si no creaste esta cuenta, ignora este mensaje.
      </p>
    </div>
    <div style="background:#0d2010;padding:16px;text-align:center;">
      <p style="color:#40916c;font-size:12px;margin:0;">© ${new Date().getFullYear()} DinosWiki — Explorando el Mesozoico</p>
    </div>
  </div>
</body>
</html>`;

  const info = await getTransporter().sendMail({
    from: `"DinosWiki 🦕" <${process.env.SMTP_USER || 'noreply@dinoswiki.local'}>`,
    to,
    subject: '🦕 Verifica tu cuenta en DinosWiki',
    html
  });

  console.log(`[MAIL] Verificación enviada a ${to} — MessageId: ${info.messageId}`);
  if (info.previewURL) {
    console.log(`[MAIL] Preview URL (Ethereal): ${nodemailer.getTestMessageUrl(info)}`);
  }

  return info;
}

async function sendPasswordResetEmail(to, username, token) {
  const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
  const resetUrl = `${baseUrl}/?reset=${token}`;

  const html = `
<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#0a0a0f;font-family:Georgia,serif;">
  <div style="max-width:600px;margin:40px auto;background:#12121a;border:1px solid #9d4edd;border-radius:12px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#2d1b69 0%,#0d0d1a 100%);padding:32px;text-align:center;">
      <div style="font-size:48px;margin-bottom:8px;">🔑</div>
      <h1 style="color:#c77dff;margin:0;font-size:28px;">Restablecer Contraseña</h1>
      <p style="color:#e0aaff;margin:8px 0 0;font-size:13px;">DINOS WIKI</p>
    </div>
    <div style="padding:32px;">
      <p style="color:#e0aaff;line-height:1.7;">Hola <strong>${username}</strong>, recibimos una solicitud para restablecer tu contraseña.</p>
      <div style="text-align:center;margin:32px 0;">
        <a href="${resetUrl}" style="background:linear-gradient(135deg,#7b2fbe,#c77dff);color:#fff;text-decoration:none;padding:14px 36px;border-radius:8px;font-weight:bold;font-size:16px;display:inline-block;">
          🔑 RESTABLECER CONTRASEÑA
        </a>
      </div>
      <p style="color:#9d4edd;font-size:12px;">Este enlace expirará en <strong>1 hora</strong>. Si no solicitaste esto, ignora este mensaje.</p>
    </div>
  </div>
</body>
</html>`;

  const info = await getTransporter().sendMail({
    from: `"DinosWiki 🦕" <${process.env.SMTP_USER || 'noreply@dinoswiki.local'}>`,
    to,
    subject: '🔑 Restablecer contraseña — DinosWiki',
    html
  });

  console.log(`[MAIL] Reset enviado a ${to}`);
  return info;
}

module.exports = { sendVerificationEmail, sendPasswordResetEmail };
