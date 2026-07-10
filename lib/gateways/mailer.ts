// SMTP adapter — the only file that talks to nodemailer.
import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { APP_NAME } from "@/lib/config";

export function emailEnabled(): boolean {
  return Boolean(process.env.SMTP_HOST);
}

const g = globalThis as unknown as { __mailer?: Transporter };
function mailer(): Transporter {
  if (!g.__mailer) {
    g.__mailer = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
  }
  return g.__mailer;
}

export async function sendEmail(to: string, subject: string, text: string): Promise<void> {
  await mailer().sendMail({
    from: process.env.ALERT_FROM || `${APP_NAME} Alerts <alerts@localhost>`,
    to,
    subject,
    text,
  });
}
