import nodemailer from "nodemailer";
import { config } from "./config.js";

export type MailPayload = {
  to: string;
  subject: string;
  text: string;
};

export async function sendMail(payload: MailPayload): Promise<void> {
  if (config.authEmailDriver === "log") {
    console.info("[auth-email:log]", {
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
    });
    return;
  }

  const { host, port, user, pass, from } = config.smtp;
  if (!host) {
    throw new Error("SMTP_HOST is required when AUTH_EMAIL_DRIVER=smtp");
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: user ? { user, pass } : undefined,
  });

  await transporter.sendMail({
    from,
    to: payload.to,
    subject: payload.subject,
    text: payload.text,
  });
}
