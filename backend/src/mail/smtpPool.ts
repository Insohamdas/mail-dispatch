import nodemailer, { Transporter } from 'nodemailer';
import { Sender } from '@prisma/client';
import { escapeEmailHtml } from './formatEmailBody';

const transporterPool = new Map<string, Transporter>();

export interface SendEmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
  attachments?: { filename: string; content: Buffer; contentType?: string | null }[];
}

export interface SendEmailResult {
  messageId: string;
  previewUrl: string | null;
}

export function getOrCreateTransporter(sender: Sender): Transporter {
  if (transporterPool.has(sender.id)) {
    return transporterPool.get(sender.id)!;
  }

  const transporter = nodemailer.createTransport({
    host: sender.smtpHost,
    port: sender.smtpPort,
    secure: sender.smtpPort === 465,
    auth: {
      user: sender.smtpUser,
      pass: sender.smtpPass,
    },
    pool: true,
    disableFileAccess: true,
    disableUrlAccess: true,
    maxConnections: 5,
    maxMessages: 100,
  });

  transporterPool.set(sender.id, transporter);
  return transporter;
}

export async function sendEmailViaSender(
  sender: Sender,
  payload: SendEmailPayload
): Promise<SendEmailResult> {
  const transporter = getOrCreateTransporter(sender);

  const info = await transporter.sendMail({
    from: `"${sender.displayName}" <${sender.email}>`,
    to: payload.to,
    envelope: { from: sender.email, to: [payload.to] },
    subject: payload.subject,
    text: payload.text,
    attachments: payload.attachments?.map(({ filename, content, contentType }) => ({
      filename,
      content,
      contentType: contentType && contentType !== 'application/octet-stream' ? contentType : undefined,
      contentDisposition: 'attachment',
    })),
    html: payload.html || `<div style="font-family: sans-serif; line-height: 1.6;">${escapeEmailHtml(payload.text).replace(/\n/g, '<br/>')}</div>`,
  });

  const preview = nodemailer.getTestMessageUrl(info);

  return {
    messageId: info.messageId,
    previewUrl: preview ? preview.toString() : null,
  };
}

export async function sendEmailViaPool(
  sender: Sender,
  to: string,
  subject: string,
  text: string,
  html?: string
): Promise<SendEmailResult> {
  return sendEmailViaSender(sender, { to, subject, text, html });
}

export function closeAllTransporters(): void {
  for (const [, transporter] of transporterPool.entries()) {
    try {
      transporter.close();
    } catch {}
  }
  transporterPool.clear();
}

export const closeAllPools = closeAllTransporters;
