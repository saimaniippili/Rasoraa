import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface ReceiptEmailPayload {
  toEmail: string;
  customerName: string;
  orderNumber: string;
  invoiceNumber?: string;
  tableCode?: string | null;
  subtotalPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  totalPaise: number;
  paymentMethod: string;
  items: { itemName: string; quantity: number; lineTotalPaise: number }[];
}

export interface ReservationEmailPayload {
  toEmail: string;
  customerName: string;
  date: string;
  timeSlot: string;
  guests: number;
  tableCode?: string | null;
  specialRequests?: string | null;
  status: string;
}

function formatInr(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format((paise || 0) / 100);
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private readonly config: ConfigService) {}

  getMailboxes() {
    return {
      otpFrom: this.config.get<string>('OTP_FROM_EMAIL', 'Admin@rasoraa.com').trim(),
      receiptFrom: this.config.get<string>('RECEIPT_FROM_EMAIL', 'Reservations@rasoraa.com').trim(),
      supportReplyTo: this.config.get<string>('SUPPORT_EMAIL', 'Rajan@rasoraa.com').trim(),
    };
  }

  isEmailProviderConfigured(): boolean {
    const provider = this.config.get<string>('EMAIL_PROVIDER', '').toLowerCase();
    if (provider === 'brevo') return Boolean(this.config.get<string>('BREVO_API_KEY', '').trim());
    if (provider === 'resend') return Boolean(this.config.get<string>('RESEND_API_KEY', '').trim());
    return false;
  }

  private async sendViaProvider(params: {
    fromEmail: string;
    fromName: string;
    toEmail: string;
    replyTo: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<boolean> {
    const provider = this.config.get<string>('EMAIL_PROVIDER', '').toLowerCase();

    if (provider === 'brevo') {
      const apiKey = this.config.get<string>('BREVO_API_KEY', '').trim();
      if (!apiKey) return false;
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: params.fromName, email: params.fromEmail },
          to: [{ email: params.toEmail }],
          replyTo: { email: params.replyTo },
          subject: params.subject,
          htmlContent: params.html,
          textContent: params.text,
        }),
      });
      if (!res.ok) {
        const err = await res.text().catch(() => '');
        this.logger.error(`Brevo email failed (${res.status}): ${err}`);
        return false;
      }
      return true;
    }

    if (provider === 'resend') {
      const apiKey = this.config.get<string>('RESEND_API_KEY', '').trim();
      if (!apiKey) return false;
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: `${params.fromName} <${params.fromEmail}>`,
          to: [params.toEmail],
          reply_to: params.replyTo,
          subject: params.subject,
          html: params.html,
          text: params.text,
        }),
      });
      if (!res.ok) {
        const err = await res.text().catch(() => '');
        this.logger.error(`Resend email failed (${res.status}): ${err}`);
        return false;
      }
      return true;
    }

    this.logger.log(`[Email Console Preview] From: ${params.fromEmail} -> To: ${params.toEmail} | ${params.subject}`);
    return false;
  }

  async sendOtpEmail(toEmail: string, code: string): Promise<boolean> {
    const { otpFrom, supportReplyTo } = this.getMailboxes();
    const html = `
      <div style="font-family:Georgia,serif;max-width:520px;margin:0 auto;padding:28px;background:#f8f3e5;color:#26352b;border:1px solid #d5c7a6;border-radius:16px;">
        <p style="font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#1b512d;margin:0 0 8px;">RASORAA · PURE VEG &amp; JAIN DINING</p>
        <h2 style="margin:0 0 12px;font-weight:500;">Your One-Time Verification Code</h2>
        <p style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;">Use the 6-digit code below to complete your sign-in to RASORAA. This code expires in 5 minutes.</p>
        <div style="margin:20px 0;padding:16px;text-align:center;background:#174f31;color:#faf8f5;font-family:monospace;font-size:28px;letter-spacing:0.35em;border-radius:12px;">
          ${code}
        </div>
        <p style="font-family:Arial,sans-serif;font-size:12px;color:#596258;">Need help? Reply to this email or write to <a href="mailto:${supportReplyTo}" style="color:#1b512d;">${supportReplyTo}</a>.</p>
      </div>
    `;
    const text = `Your RASORAA verification code is ${code}. It expires in 5 minutes. Queries: ${supportReplyTo}`;
    return this.sendViaProvider({
      fromEmail: otpFrom,
      fromName: 'RASORAA Verification',
      toEmail,
      replyTo: supportReplyTo,
      subject: `${code} is your RASORAA verification code`,
      html,
      text,
    });
  }

  async sendThankYouAndReceipt(payload: ReceiptEmailPayload): Promise<boolean> {
    const { receiptFrom, supportReplyTo } = this.getMailboxes();
    const itemRows = payload.items
      .map(
        (item) =>
          `<tr><td style="padding:6px 0;border-bottom:1px solid #e2d8c2;">${item.quantity}× ${item.itemName}</td><td style="padding:6px 0;border-bottom:1px solid #e2d8c2;text-align:right;">${formatInr(item.lineTotalPaise)}</td></tr>`,
      )
      .join('');

    const html = `
      <div style="font-family:Georgia,serif;max-width:580px;margin:0 auto;padding:28px;background:#f8f3e5;color:#26352b;border:1px solid #d5c7a6;border-radius:16px;">
        <p style="font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#1b512d;margin:0 0 8px;">RASORAA · HERITAGE TOWN, PONDICHERRY</p>
        <h2 style="margin:0 0 8px;font-weight:500;">Thank You for Dining With Us, ${payload.customerName}!</h2>
        <p style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;">We are honored to have hosted you${payload.tableCode ? ` at <strong>Table ${payload.tableCode}</strong>` : ''}. Here is your official dining receipt.</p>
        <div style="margin:16px 0;padding:14px;background:#ffffff;border:1px solid #ded2b7;border-radius:12px;font-family:Arial,sans-serif;font-size:13px;">
          <p style="margin:0 0 8px;"><strong>Order:</strong> ${payload.orderNumber}${payload.invoiceNumber ? ` · <strong>Invoice:</strong> ${payload.invoiceNumber}` : ''}</p>
          <table style="width:100%;border-collapse:collapse;">${itemRows}</table>
          <div style="margin-top:10px;font-size:12px;color:#596258;">
            <div style="display:flex;justify-content:space-between;"><span>Subtotal</span><span>${formatInr(payload.subtotalPaise)}</span></div>
            <div style="display:flex;justify-content:space-between;"><span>CGST</span><span>${formatInr(payload.cgstPaise)}</span></div>
            <div style="display:flex;justify-content:space-between;"><span>SGST</span><span>${formatInr(payload.sgstPaise)}</span></div>
            <div style="display:flex;justify-content:space-between;font-weight:bold;color:#174f31;font-size:14px;margin-top:6px;"><span>Total Paid (${payload.paymentMethod})</span><span>${formatInr(payload.totalPaise)}</span></div>
          </div>
        </div>
        <p style="font-family:Arial,sans-serif;font-size:12px;color:#596258;">Warm regards, Team RASORAA · For feedback or queries, reply to <a href="mailto:${supportReplyTo}" style="color:#1b512d;">${supportReplyTo}</a>.</p>
      </div>
    `;
    const text = `Thank you for dining at RASORAA, ${payload.customerName}! Order ${payload.orderNumber}${payload.invoiceNumber ? ` (Invoice ${payload.invoiceNumber})` : ''}. Total Paid: ${formatInr(payload.totalPaise)}. Queries: ${supportReplyTo}`;

    return this.sendViaProvider({
      fromEmail: receiptFrom,
      fromName: 'RASORAA Dining & Receipts',
      toEmail: payload.toEmail,
      replyTo: supportReplyTo,
      subject: `Thank You & Dining Receipt (${payload.invoiceNumber || payload.orderNumber}) — RASORAA`,
      html,
      text,
    });
  }

  async sendReservationConfirmationEmail(payload: ReservationEmailPayload): Promise<boolean> {
    const { receiptFrom, supportReplyTo } = this.getMailboxes();
    const tableLine = payload.tableCode ? `Table ${payload.tableCode}` : 'Best available sanctuary table';
    const html = `
      <div style="font-family:Georgia,serif;max-width:580px;margin:0 auto;padding:28px;background:#f8f3e5;color:#26352b;border:1px solid #d5c7a6;border-radius:16px;">
        <p style="font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#1b512d;margin:0 0 8px;">RASORAA · HERITAGE TOWN, PONDICHERRY</p>
        <h2 style="margin:0 0 8px;font-weight:500;">Your Table Reservation Request is Received, ${payload.customerName}</h2>
        <p style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;">Thank you for choosing RASORAA. We have registered your dining reservation details below:</p>
        <div style="margin:16px 0;padding:16px;background:#ffffff;border:1px solid #ded2b7;border-radius:12px;font-family:Arial,sans-serif;font-size:13px;line-height:1.8;">
          <div><strong>Date:</strong> ${payload.date}</div>
          <div><strong>Time:</strong> ${payload.timeSlot}</div>
          <div><strong>Party Size:</strong> ${payload.guests} ${payload.guests === 1 ? 'Guest' : 'Guests'}</div>
          <div><strong>Table:</strong> ${tableLine}</div>
          <div><strong>Status:</strong> ${payload.status}</div>
          ${payload.specialRequests ? `<div><strong>Notes:</strong> ${payload.specialRequests}</div>` : ''}
        </div>
        <p style="font-family:Arial,sans-serif;font-size:13px;line-height:1.6;color:#465347;">
          <strong>Location:</strong> 39, Ambalathadayar Madam St, opposite YES BANK, Heritage Town, Puducherry, 605001<br/>
          <strong>Phone:</strong> +91 94845 94845
        </p>
        <p style="font-family:Arial,sans-serif;font-size:12px;color:#596258;">Warm regards, Team RASORAA · For changes or enquiries, reply to <a href="mailto:${supportReplyTo}" style="color:#1b512d;">${supportReplyTo}</a>.</p>
      </div>
    `;
    const text = `RASORAA Table Reservation: ${payload.customerName}, we received your reservation for ${payload.guests} guest(s) on ${payload.date} at ${payload.timeSlot} (${tableLine}). Status: ${payload.status}. Address: 39, Ambalathadayar Madam St, Heritage Town, Puducherry 605001. Enquiries: ${supportReplyTo}`;

    return this.sendViaProvider({
      fromEmail: receiptFrom,
      fromName: 'RASORAA Reservations',
      toEmail: payload.toEmail,
      replyTo: supportReplyTo,
      subject: `Table Reservation (${payload.date} · ${payload.timeSlot}) — RASORAA`,
      html,
      text,
    });
  }
}
