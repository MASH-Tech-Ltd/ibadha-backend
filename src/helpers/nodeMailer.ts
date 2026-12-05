import nodemailer, { type Transporter } from "nodemailer";
import config from "../config";

let transporter: Transporter | null = null;

const getTransporter = (): Transporter | null => {
  if (!config.smtp.host || !config.smtp.user || !config.smtp.pass) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: {
        user: config.smtp.user,
        pass: config.smtp.pass,
      },
    });
  }
  return transporter;
};

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export const sendEmail = async (options: SendEmailOptions): Promise<void> => {
  const client = getTransporter();
  if (!client) {
    if (config.env === "development") {
      console.log(`[Mailer:dev] To=${options.to} Subject="${options.subject}"`);
    } else {
      console.warn("[Mailer] SMTP credentials missing; email not sent.");
    }
    return;
  }

  await client.sendMail({
    from: config.smtp.from,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
  });
};
