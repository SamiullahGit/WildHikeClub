import nodemailer, { type Transporter } from "nodemailer";

/**
 * Transactional email over SMTP. Works with a Gmail account (an App Password, not the
 * normal password), Brevo, Outlook or any other SMTP service. Configure in .env.local / Vercel:
 *   SMTP_HOST=smtp.gmail.com  SMTP_PORT=465  SMTP_USER=you@gmail.com  SMTP_PASS=app-password
 *   EMAIL_FROM="WILD Hike Club <you@gmail.com>"   (optional, defaults to SMTP_USER)
 */
export function isEmailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

let transporter: Transporter | null = null;
function getTransport(): Transporter {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

export type Email = { to: string; subject: string; html: string; text: string; replyTo?: string };

export async function sendEmail(mail: Email): Promise<void> {
  const from = process.env.EMAIL_FROM || `WILD Hike Club <${process.env.SMTP_USER}>`;
  await getTransport().sendMail({ from, ...mail });
}
