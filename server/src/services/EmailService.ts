import nodemailer, { Transporter } from "nodemailer";
import { Resend, type CreateEmailOptions } from "resend";
import { config } from "../config/index.js";
import { createModuleLogger } from "../lib/logger.js";

const log = createModuleLogger("email", "app");

let transporter: Transporter | null = null;
let resendClient: Resend | null = null;

export interface SendMailInput {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  /**
   * Unique per API request — prevents duplicate sends on retries.
   * Pattern: `<event-type>/<entity-id>` (max 256 chars, expires after 24h).
   */
  idempotencyKey?: string;
}

const RESEND_TEST_FROM = "onboarding@resend.dev";

function warnIfTestFromAddress(): void {
  if (config.nodeEnv !== "production") return;
  if (config.email.resendFromEmail.includes(RESEND_TEST_FROM)) {
    log.warn(
      "RESEND_FROM_EMAIL uses onboarding@resend.dev — test-only address. " +
        "Verify your domain at https://resend.com/domains and set a verified sender.",
    );
  }
}

function getResend(): Resend | null {
  if (resendClient) return resendClient;
  if (!config.email.resendApiKey) return null;

  resendClient = new Resend(config.email.resendApiKey);
  return resendClient;
}

function isSmtpConfigured(): boolean {
  return Boolean(
    config.email.smtpHost &&
      config.email.smtpPort &&
      config.email.fromEmail,
  );
}

function getTransporter(): Transporter | null {
  if (transporter) return transporter;
  if (!isSmtpConfigured()) return null;

  transporter = nodemailer.createTransport({
    host: config.email.smtpHost,
    port: config.email.smtpPort,
    secure: config.email.smtpSecure,
    auth: config.email.smtpUser
      ? {
          user: config.email.smtpUser,
          pass: config.email.smtpPass,
        }
      : undefined,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  return transporter;
}

export class EmailService {
  /**
   * Sends an email — prefers the Resend HTTP API, falls back to SMTP.
   * Returns false (and logs) if neither provider is configured — the app
   * still works but emails will not be delivered.
   */
  static async send(input: SendMailInput): Promise<boolean> {
    const resend = getResend();
    if (resend) {
      return EmailService.sendViaResend(resend, input);
    }

    const transport = getTransporter();
    if (transport) {
      return EmailService.sendViaSmtp(transport, input);
    }

    log.warn(
      { to: input.to, subject: input.subject },
      "No email provider configured (RESEND_API_KEY or SMTP) — email not sent",
    );
    return false;
  }

  private static async sendViaResend(
    resend: Resend,
    input: SendMailInput,
  ): Promise<boolean> {
    warnIfTestFromAddress();

    const payload: CreateEmailOptions = {
      from: config.email.resendFromEmail,
      to: [input.to],
      subject: input.subject,
      html: input.html ?? input.text ?? "",
    };
    if (input.html && input.text) payload.text = input.text;

    let result;
    try {
      // Network-level failures may throw; API-level errors return { data, error }.
      result = await resend.emails.send(
        payload,
        input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : undefined,
      );
    } catch (error) {
      log.error({ err: error, to: input.to, subject: input.subject }, "Resend request failed");
      return false;
    }

    const { data, error } = result;
    if (error) {
      log.error(
        { err: error, to: input.to, subject: input.subject },
        "Resend rejected email",
      );
      return false;
    }

    log.info(
      { to: input.to, subject: input.subject, id: data?.id },
      "Email sent via Resend",
    );
    return true;
  }

  private static async sendViaSmtp(
    transport: Transporter,
    input: SendMailInput,
  ): Promise<boolean> {
    try {
      await transport.sendMail({
        from: `"TalkBuddys" <${config.email.fromEmail}>`,
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html,
      });
      log.info({ to: input.to, subject: input.subject }, "Email sent via SMTP");
      return true;
    } catch (error) {
      log.error({ err: error, to: input.to }, "SMTP send failed");
      return false;
    }
  }

  /** Sends the better-auth password reset email containing a reset link. */
  static async sendPasswordReset(input: {
    to: string;
    url: string;
    /** The reset token — used to derive a unique idempotency key. */
    token: string;
    user: { name?: string | null };
  }): Promise<boolean> {
    const { to, url, token, user } = input;
    const firstName = user.name?.split(" ")[0] || "there";

    const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:0;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#fafafa;color:#18181b;">
  <div style="max-width:520px;margin:0 auto;padding:32px 16px;">
    <div style="background:#ffffff;border:2px solid #e4e4e7;border-radius:12px;padding:32px;">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:24px;">
        <img src="https://talkbuddys.com/talkbuddys.svg" alt="TalkBuddys" width="32" height="32" style="display:block;border-radius:6px;" />
        <span style="font-weight:900;font-size:20px;letter-spacing:-0.02em;">TalkBuddys</span>
      </div>
      <h1 style="margin:0 0 12px;font-size:22px;font-weight:800;">Reset your password</h1>
      <p style="margin:0 0 24px;color:#52525b;line-height:1.6;">Hi ${firstName},</p>
      <p style="margin:0 0 24px;color:#52525b;line-height:1.6;">
        We received a request to reset the password for your TalkBuddys account.
        Click the button below to choose a new password. This link expires in
        <strong>1 hour</strong>.
      </p>
      <a href="${url}" style="display:inline-block;background:#000000;color:#ffffff;text-decoration:none;font-weight:700;padding:14px 28px;border-radius:8px;margin-bottom:24px;">
        Reset password
      </a>
      <p style="margin:0 0 12px;color:#71717a;font-size:13px;line-height:1.6;">
        If the button doesn't work, copy and paste this link into your browser:
      </p>
      <p style="margin:0 0 24px;color:#2563eb;font-size:13px;word-break:break-all;line-height:1.6;">${url}</p>
      <p style="margin:0;color:#a1a1aa;font-size:12px;line-height:1.6;">
        If you didn't request this, you can safely ignore this email. Your password won't change until you use the link above.
      </p>
    </div>
    <p style="text-align:center;color:#a1a1aa;font-size:12px;margin:24px 0 0;">
      TalkBuddys &middot; Safe, real conversations with verified companions.
    </p>
  </div>
</body>
</html>`;

    const text = [
      "Reset your password",
      "",
      `Hi ${firstName},`,
      "",
      "We received a request to reset the password for your TalkBuddys account.",
      "Click the link below to choose a new password. It expires in 1 hour:",
      "",
      url,
      "",
      "If you didn't request this, you can safely ignore this email.",
    ].join("\n");

    return EmailService.send({
      to,
      subject: "Reset your TalkBuddys password",
      html,
      text,
      idempotencyKey: `password-reset/${token}`,
    });
  }

  /** Sends a 6-digit secure code for account verification. */
  static async sendOTP(input: {
    to: string;
    otp: string;
    user?: { name?: string | null };
  }): Promise<boolean> {
    const { to, otp, user } = input;
    const firstName = user?.name?.split(" ")[0] || "there";

    const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:0;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#fafafa;color:#18181b;">
  <div style="max-width:520px;margin:0 auto;padding:32px 16px;">
    <div style="background:#ffffff;border:2px solid #e4e4e7;border-radius:12px;padding:32px;text-align:center;">
      <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:24px;">
        <img src="https://talkbuddys.com/talkbuddys.svg" alt="TalkBuddys" width="32" height="32" style="display:block;border-radius:6px;" />
        <span style="font-weight:900;font-size:20px;letter-spacing:-0.02em;">TalkBuddys</span>
      </div>
      <h1 style="margin:0 0 12px;font-size:22px;font-weight:800;">Verify your email address</h1>
      <p style="margin:0 0 24px;color:#52525b;line-height:1.6;">Hi ${firstName},</p>
      <p style="margin:0 0 24px;color:#52525b;line-height:1.6;">
        Use the following 6-digit code to verify your email address. This code will expire in a few minutes.
      </p>
      <div style="background:#f4f4f5;padding:16px 24px;border-radius:8px;font-size:32px;font-weight:900;letter-spacing:4px;color:#000000;display:inline-block;margin-bottom:24px;">
        ${otp}
      </div>
      <p style="margin:0;color:#a1a1aa;font-size:12px;line-height:1.6;">
        If you didn't request this code, you can safely ignore this email.
      </p>
    </div>
  </div>
</body>
</html>`;

    const text = [
      "Verify your TalkBuddys email",
      "",
      `Hi ${firstName},`,
      "",
      `Your verification code is: ${otp}`,
      "",
      "This code will expire shortly.",
      "If you didn't request this code, you can safely ignore this email.",
    ].join("\n");

    return EmailService.send({
      to,
      subject: "Your TalkBuddys Verification Code",
      html,
      text,
    });
  }

  /** Sends an approval notification to a companion */
  static async sendCompanionApprovalEmail(input: {
    to: string;
    user?: { name?: string | null };
  }): Promise<boolean> {
    const { to, user } = input;
    const firstName = user?.name?.split(" ")[0] || "there";

    const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:0;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#fafafa;color:#18181b;">
  <div style="max-width:520px;margin:0 auto;padding:32px 16px;">
    <div style="background:#ffffff;border:2px solid #e4e4e7;border-radius:12px;padding:32px;text-align:center;">
      <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:24px;">
        <img src="https://talkbuddys.com/talkbuddys.svg" alt="TalkBuddys" width="32" height="32" style="display:block;border-radius:6px;" />
        <span style="font-weight:900;font-size:20px;letter-spacing:-0.02em;">TalkBuddys</span>
      </div>
      <h1 style="margin:0 0 12px;font-size:22px;font-weight:800;">Your Companion Profile Is Verified!</h1>
      <p style="margin:0 0 24px;color:#52525b;line-height:1.6;">Hi ${firstName},</p>
      <p style="margin:0 0 24px;color:#52525b;line-height:1.6;">
        Great news! Your companion profile has been reviewed and fully verified by our admin team.
      </p>
      <p style="margin:0 0 24px;color:#52525b;line-height:1.6;">
        You can now log in to the Companion Studio, toggle your status to online, and start receiving calls from users.
      </p>
      <a href="https://talkbuddys.com/companion" style="display:inline-block;background:#000000;color:#ffffff;text-decoration:none;font-weight:700;padding:14px 28px;border-radius:8px;margin-bottom:24px;">
        Go to Dashboard
      </a>
    </div>
  </div>
</body>
</html>`;

    const text = [
      "Your TalkBuddys Companion Profile Is Verified!",
      "",
      `Hi ${firstName},`,
      "",
      "Great news! Your companion profile has been reviewed and fully verified by our admin team.",
      "You can now log in to the Companion Studio and start receiving calls.",
      "",
      "Go to Dashboard: https://talkbuddys.com/companion",
    ].join("\n");

    return EmailService.send({
      to,
      subject: "Your companion profile on TalkBuddys is verified",
      html,
      text,
    });
  }

  /** Sends a welcome email to a standard user */
  static async sendUserWelcomeEmail(input: {
    to: string;
    user?: { name?: string | null; id: string };
  }): Promise<boolean> {
    const { to, user } = input;
    const firstName = user?.name?.split(" ")[0] || "there";

    const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:0;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#fafafa;color:#18181b;">
  <div style="max-width:520px;margin:0 auto;padding:32px 16px;">
    <div style="background:#ffffff;border:2px solid #e4e4e7;border-radius:12px;padding:32px;text-align:center;">
      <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:24px;">
        <img src="https://talkbuddys.com/talkbuddys.svg" alt="TalkBuddys" width="32" height="32" style="display:block;border-radius:6px;" />
        <span style="font-weight:900;font-size:20px;letter-spacing:-0.02em;">TalkBuddys</span>
      </div>
      <h1 style="margin:0 0 12px;font-size:22px;font-weight:800;">Account Verified!</h1>
      <p style="margin:0 0 24px;color:#52525b;line-height:1.6;">Hi ${firstName},</p>
      <p style="margin:0 0 24px;color:#52525b;line-height:1.6;">
        Welcome to TalkBuddys! Your account is fully verified. You can now start browsing and calling amazing companions.
      </p>
      <a href="https://talkbuddys.com/dashboard" style="display:inline-block;background:#000000;color:#ffffff;text-decoration:none;font-weight:700;padding:14px 28px;border-radius:8px;margin-bottom:24px;">
        Go to Dashboard
      </a>
    </div>
  </div>
</body>
</html>`;

    const text = [
      "TalkBuddys Account Verified!",
      "",
      `Hi ${firstName},`,
      "",
      "Welcome to TalkBuddys! Your account is fully verified. You can now start browsing and calling amazing companions.",
      "",
      "Go to Dashboard: https://talkbuddys.com/dashboard",
    ].join("\n");

    return EmailService.send({
      to,
      subject: "Welcome to TalkBuddys!",
      html,
      text,
      idempotencyKey: `welcome-user/${user?.id}`,
    });
  }

  /** Sends a notification to a companion that their account is under verification */
  static async sendCompanionUnderVerificationEmail(input: {
    to: string;
    user?: { name?: string | null; id: string };
  }): Promise<boolean> {
    const { to, user } = input;
    const firstName = user?.name?.split(" ")[0] || "there";

    const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:0;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#fafafa;color:#18181b;">
  <div style="max-width:520px;margin:0 auto;padding:32px 16px;">
    <div style="background:#ffffff;border:2px solid #e4e4e7;border-radius:12px;padding:32px;text-align:center;">
      <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:24px;">
        <img src="https://talkbuddys.com/talkbuddys.svg" alt="TalkBuddys" width="32" height="32" style="display:block;border-radius:6px;" />
        <span style="font-weight:900;font-size:20px;letter-spacing:-0.02em;">TalkBuddys</span>
      </div>
      <h1 style="margin:0 0 12px;font-size:22px;font-weight:800;">Account Under Verification</h1>
      <p style="margin:0 0 24px;color:#52525b;line-height:1.6;">Hi ${firstName},</p>
      <p style="margin:0 0 24px;color:#52525b;line-height:1.6;">
        Thank you for applying to be a companion! Your email is verified, and your application is now under review by our admin team.
      </p>
      <p style="margin:0 0 24px;color:#52525b;line-height:1.6;">
        This process usually takes 24-48 hours. We'll send you another email as soon as you're approved.
      </p>
      <a href="https://talkbuddys.com/companion" style="display:inline-block;background:#000000;color:#ffffff;text-decoration:none;font-weight:700;padding:14px 28px;border-radius:8px;margin-bottom:24px;">
        View Status
      </a>
    </div>
  </div>
</body>
</html>`;

    const text = [
      "TalkBuddys Account Under Verification",
      "",
      `Hi ${firstName},`,
      "",
      "Thank you for applying to be a companion! Your email is verified, and your application is now under review.",
      "This process usually takes 24-48 hours. We'll send you another email as soon as you're approved.",
      "",
      "View Status: https://talkbuddys.com/companion",
    ].join("\n");

    return EmailService.send({
      to,
      subject: "Your TalkBuddys Application is Under Review",
      html,
      text,
      idempotencyKey: `verification-pending/${user?.id}`,
    });
  }
}
