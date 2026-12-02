import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

// ---------------------------------------------------------------------------
// Envoi d'e-mails par SMTP (n'importe quel fournisseur : Brevo, Mailjet, OVH, Resend…).
//   SMTP_URL  = smtps://utilisateur:motdepasse@smtp.exemple.fr:465  (ou smtp://…:587 avec STARTTLS)
//   MAIL_FROM = "Sneakly <commandes@exemple.fr>"
// Sans SMTP_URL (développement, CI), rien ne part : l'e-mail est seulement résumé dans les logs.
// ---------------------------------------------------------------------------

let transporter: Transporter | null | undefined;

function getTransporter() {
  if (transporter === undefined) {
    const url = process.env.SMTP_URL;
    transporter = url ? nodemailer.createTransport(url) : null;
  }
  return transporter;
}

export function isMailConfigured() {
  return Boolean(process.env.SMTP_URL);
}

export type Mail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments?: { filename: string; content: Buffer; contentType: string }[];
};

/** Envoie l'e-mail. Renvoie false si l'envoi est désactivé (pas de SMTP_URL). Lève une erreur si le serveur refuse. */
export async function sendMail(mail: Mail): Promise<boolean> {
  const t = getTransporter();
  if (!t) {
    console.info(`[e-mail non envoyé, SMTP_URL absent] à ${mail.to} : ${mail.subject}`);
    return false;
  }
  await t.sendMail({
    from: process.env.MAIL_FROM || "Sneakly <no-reply@localhost>",
    to: mail.to,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    attachments: mail.attachments,
  });
  return true;
}
