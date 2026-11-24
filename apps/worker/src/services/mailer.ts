import nodemailer, { type TestAccount } from "nodemailer";

export interface SendEmailOptions {
  from?: string;
  to: string;
  subject: string;
  body: string;
  attachments?: Array<{
    filename: string;
    path: string;
    contentType?: string;
  }>;
  smtpConfig?: {
    host?: string | null;
    port?: number | null;
    user?: string | null;
    pass?: string | null;
    secure?: boolean | null;
  };
}

export interface SendEmailResult {
  messageId: string;
  previewUrl: string | false;
  accepted: string[];
  rejected: string[];
}

// Cached test account to avoid calling createTestAccount on every single dispatch
let cachedTestAccount: TestAccount | null = null;

async function getEtherealTransporter(customConfig?: SendEmailOptions["smtpConfig"]) {
  if (customConfig?.host && customConfig?.user && customConfig?.pass) {
    return nodemailer.createTransport({
      host: customConfig.host,
      port: customConfig.port || 587,
      secure: customConfig.secure || false,
      auth: {
        user: customConfig.user,
        pass: customConfig.pass,
      },
    });
  }

  if (!cachedTestAccount) {
    cachedTestAccount = await nodemailer.createTestAccount();
    console.log(
      `[Mailer] Created Ethereal test account: ${cachedTestAccount.user}`
    );
  }

  return nodemailer.createTransport({
    host: cachedTestAccount.smtp.host,
    port: cachedTestAccount.smtp.port,
    secure: cachedTestAccount.smtp.secure,
    auth: {
      user: cachedTestAccount.user,
      pass: cachedTestAccount.pass,
    },
  });
}

/**
 * Dispatches an email via Ethereal SMTP or configured sender credentials.
 */
export async function sendEmail(
  options: SendEmailOptions
): Promise<SendEmailResult> {
  const transporter = await getEtherealTransporter(options.smtpConfig);

  const senderAddress =
    options.from || (cachedTestAccount ? cachedTestAccount.user : "no-reply@ethereal.email");

  // Determine if body is HTML or plain text
  const isHtml = /<\/?[a-z][\s\S]*>/i.test(options.body);

  // Map attachments with path (and href only for remote HTTP/HTTPS URLs)
  const preparedAttachments = options.attachments?.map((att) => ({
    filename: att.filename,
    path: att.path,
    ...(att.path?.startsWith("http") ? { href: att.path } : {}),
    contentType: att.contentType,
  }));

  const info = await transporter.sendMail({
    from: senderAddress,
    to: options.to,
    subject: options.subject,
    text: isHtml ? undefined : options.body,
    html: isHtml ? options.body : undefined,
    attachments: preparedAttachments,
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);

  return {
    messageId: info.messageId,
    previewUrl,
    accepted: (info.accepted as string[]) || [],
    rejected: (info.rejected as string[]) || [],
  };
}
