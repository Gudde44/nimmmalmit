'use strict';
const nodemailer = require('nodemailer');

// Jede Mail landet im Postausgang (Tabelle mails, im Backoffice sichtbar).
// Ist SMTP_HOST gesetzt, wird sie zusätzlich verschickt.
function createMailer(db, env = process.env) {
  const transport = env.SMTP_HOST
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: Number(env.SMTP_PORT || 587),
        secure: env.SMTP_PORT === '465',
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
      })
    : null;
  const from = env.MAIL_FROM || 'nimmmalmit <hallo@nimmmalmit.de>';

  return async function send(to, subject, body) {
    if (!to) return;
    const { lastInsertRowid: id } = db
      .prepare('INSERT INTO mails (to_addr, subject, body) VALUES (?, ?, ?)')
      .run(to, subject, body);
    if (!transport) return;
    try {
      await transport.sendMail({ from, to, subject, text: body });
      db.prepare('UPDATE mails SET sent = 1 WHERE id = ?').run(id);
    } catch (e) {
      db.prepare('UPDATE mails SET error = ? WHERE id = ?').run(String(e.message), id);
    }
  };
}

module.exports = { createMailer };
