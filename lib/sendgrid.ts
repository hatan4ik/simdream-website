import { Booking, GiftVoucher } from '@/types';
import { formatDate } from './utils';
import { findOnRequestRouteSummary } from './data/on-request-route-index';
import { getGiftCardDesign } from './catalog/gift-card-designs';
import { FACILITY_INFO } from './config/facility-info';
import { escapeHtml, isSendgridConfigured, isSendgridConfiguredNow, sendSendgridMail } from './sendgrid-transport';

export { isSendgridConfigured, isSendgridConfiguredNow };

function getSenderEmail(): string {
  return process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'info@simdream.co.il';
}

function getContactInquiryRecipient(): string {
  return process.env.CONTACT_INQUIRY_RECIPIENT?.trim() || FACILITY_INFO.contact.email;
}

export interface ContactInquiryEmail {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}

/**
 * Delivers a customer Dispatch request to the configured operations recipient.
 * Unlike local booking/voucher simulations, an unavailable mail transport is a
 * delivery failure: the contact form must not claim that Dispatch received it.
 */
export async function sendContactInquiryEmail(inquiry: ContactInquiryEmail): Promise<{ success: boolean; message: string }> {
  if (!isSendgridConfiguredNow()) {
    console.error('Contact inquiry delivery unavailable: SendGrid is not configured.');
    return { success: false, message: 'Contact delivery is unavailable.' };
  }

  const safeName = escapeHtml(inquiry.name);
  const safeEmail = escapeHtml(inquiry.email);
  const safePhone = escapeHtml(inquiry.phone || 'Not supplied');
  const safeSubject = escapeHtml(inquiry.subject);
  const safeMessage = escapeHtml(inquiry.message).replace(/\n/g, '<br>');
  const text = [
    'New SimDream Dispatch inquiry',
    `Subject: ${inquiry.subject}`,
    `Name: ${inquiry.name}`,
    `Email: ${inquiry.email}`,
    `Phone: ${inquiry.phone || 'Not supplied'}`,
    '',
    inquiry.message,
  ].join('\n');

  try {
    await sendSendgridMail({
      to: getContactInquiryRecipient(),
      from: getSenderEmail(),
      subject: `[SimDream Dispatch] ${inquiry.subject}`,
      text,
      html: `<div style="font-family:Arial,sans-serif;max-width:640px;color:#0f172a"><h1>New SimDream Dispatch inquiry</h1><p><strong>Subject:</strong> ${safeSubject}</p><p><strong>Name:</strong> ${safeName}<br><strong>Email:</strong> ${safeEmail}<br><strong>Phone:</strong> ${safePhone}</p><p><strong>Message</strong><br>${safeMessage}</p></div>`,
    });
    return { success: true, message: 'Contact inquiry delivered.' };
  } catch {
    console.error('Contact inquiry delivery failed.');
    return { success: false, message: 'Contact delivery failed.' };
  }
}

export interface WorkshopInquiryEmail {
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  teamSize: number;
  targetDate?: string;
  primaryGoal: string;
  message?: string;
}

/** Delivers a corporate workshop inquiry to Dispatch when database storage is absent (Wix Hosting). */
export async function sendWorkshopInquiryEmail(
  inquiry: WorkshopInquiryEmail
): Promise<{ success: boolean; message: string }> {
  if (!isSendgridConfiguredNow()) {
    return { success: false, message: 'Workshop inquiry email delivery is unavailable.' };
  }

  const safeCompany = escapeHtml(inquiry.companyName);
  const safeContact = escapeHtml(inquiry.contactName);
  const safeEmail = escapeHtml(inquiry.email);
  const safePhone = escapeHtml(inquiry.phone);
  const safeGoal = escapeHtml(inquiry.primaryGoal);
  const safeDate = escapeHtml(inquiry.targetDate || 'Flexible');
  const safeMessage = escapeHtml(inquiry.message || 'None').replace(/\n/g, '<br>');
  const text = [
    'New SimDream Corporate Workshop Inquiry',
    `Company: ${inquiry.companyName}`,
    `Contact: ${inquiry.contactName}`,
    `Email: ${inquiry.email}`,
    `Phone: ${inquiry.phone}`,
    `Team Size: ${inquiry.teamSize}`,
    `Target Date: ${inquiry.targetDate || 'Flexible'}`,
    `Primary Goal: ${inquiry.primaryGoal}`,
    '',
    inquiry.message || '',
  ].join('\n');

  try {
    await sendSendgridMail({
      to: getContactInquiryRecipient(),
      from: getSenderEmail(),
      subject: `[SimDream Workshops] ${inquiry.companyName} (${inquiry.teamSize} pax)`,
      text,
      html: `<div style="font-family:Arial,sans-serif;max-width:640px;color:#0f172a"><h1>New SimDream Corporate Workshop Inquiry</h1><p><strong>Company:</strong> ${safeCompany}<br><strong>Contact:</strong> ${safeContact}<br><strong>Email:</strong> ${safeEmail}<br><strong>Phone:</strong> ${safePhone}<br><strong>Team Size:</strong> ${escapeHtml(inquiry.teamSize)}<br><strong>Target Date:</strong> ${safeDate}<br><strong>Goal:</strong> ${safeGoal}</p><p><strong>Notes</strong><br>${safeMessage}</p></div>`,
    });
    return { success: true, message: 'Workshop inquiry delivered.' };
  } catch {
    console.error('Workshop inquiry email delivery failed.');
    return { success: false, message: 'Workshop inquiry email delivery failed.' };
  }
}

export interface GroundSchoolInquiryEmail {
  fullName: string;
  email: string;
  phone: string;
  pathway: string;
  modality: string;
  focusTopics?: string;
}

/** Delivers a Ground School enrollment inquiry to Dispatch when database storage is absent (Wix Hosting). */
export async function sendGroundSchoolInquiryEmail(
  inquiry: GroundSchoolInquiryEmail
): Promise<{ success: boolean; message: string }> {
  if (!isSendgridConfiguredNow()) {
    return { success: false, message: 'Ground School inquiry email delivery is unavailable.' };
  }

  const safeName = escapeHtml(inquiry.fullName);
  const safeEmail = escapeHtml(inquiry.email);
  const safePhone = escapeHtml(inquiry.phone);
  const safePathway = escapeHtml(inquiry.pathway);
  const safeModality = escapeHtml(inquiry.modality);
  const safeTopics = escapeHtml(inquiry.focusTopics || 'Not specified').replace(/\n/g, '<br>');
  const text = [
    'New SimDream Ground School Enrollment Inquiry',
    `Candidate: ${inquiry.fullName}`,
    `Email: ${inquiry.email}`,
    `Phone: ${inquiry.phone}`,
    `Pathway: ${inquiry.pathway}`,
    `Format: ${inquiry.modality}`,
    '',
    inquiry.focusTopics || '',
  ].join('\n');

  try {
    await sendSendgridMail({
      to: getContactInquiryRecipient(),
      from: getSenderEmail(),
      subject: `[SimDream Ground School] ${inquiry.pathway.toUpperCase()} — ${inquiry.fullName}`,
      text,
      html: `<div style="font-family:Arial,sans-serif;max-width:640px;color:#0f172a"><h1>New SimDream Ground School Inquiry</h1><p><strong>Candidate:</strong> ${safeName}<br><strong>Email:</strong> ${safeEmail}<br><strong>Phone:</strong> ${safePhone}<br><strong>Pathway:</strong> ${safePathway}<br><strong>Format:</strong> ${safeModality}</p><p><strong>Focus Topics</strong><br>${safeTopics}</p></div>`,
    });
    return { success: true, message: 'Ground School inquiry delivered.' };
  } catch {
    console.error('Ground School inquiry email delivery failed.');
    return { success: false, message: 'Ground School inquiry email delivery failed.' };
  }
}

export async function sendBookingConfirmationEmail(booking: Booking): Promise<{ success: boolean; message: string }> {
  const requestedRoute = findOnRequestRouteSummary(booking.requestedRouteId);
  const routeRequestRow = requestedRoute
    ? `<tr>
                <td style="color: #94a3b8;">Route Request</td>
                <td style="color: #fbbf24; font-weight: bold;">${escapeHtml(requestedRoute.enTitle)}<br><span style="color: #cbd5e1; font-weight: normal;">Saved with your booking. Your captain will confirm the final mission plan before your visit.</span></td>
              </tr>`
    : '';
  // The birthday discount is already inside `totalIls`; this row only explains the amount.
  const birthdayRow = booking.birthdayDiscountIls
    ? `<tr>
                <td style="color: #94a3b8;">Birthday Discount</td>
                <td style="color: #10b981; font-weight: bold;">-₪${escapeHtml(booking.birthdayDiscountIls)}</td>
              </tr>`
    : '';
  const emailHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0b1120; color: #f8fafc; margin: 0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background: #0f172a; border-radius: 12px; border: 1px solid #1e293b; overflow: hidden; }
          .header { background: #176f95; padding: 24px; text-align: center; }
          .content { padding: 32px 24px; }
          .badge { display: inline-block; background: #176f95; color: #fff; padding: 4px 12px; border-radius: 9999px; font-weight: 600; font-size: 14px; }
          .details-table { width: 100%; border-collapse: collapse; margin: 24px 0; background: #1e293b; border-radius: 8px; overflow: hidden; }
          .details-table td { padding: 12px 16px; border-bottom: 1px solid #334155; font-size: 14px; }
          .footer { text-align: center; padding: 20px; font-size: 12px; color: #94a3b8; border-top: 1px solid #1e293b; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin:0; font-size: 24px; color: #ffffff; letter-spacing: 1px;">SIM DREAM LTD</h1>
            <p style="margin:4px 0 0 0; color: #e0f2fe; font-size: 13px;">Boeing 737 MAX Commercial Flight Simulation Center | Tel Aviv</p>
          </div>
          <div class="content">
            <span class="badge">FLIGHT RESERVATION CONFIRMED</span>
            <h2 style="color: #2096C7; margin-top: 16px;">Flight Clearance: ${escapeHtml(booking.bookingReference)}</h2>
            <p style="color: #cbd5e1; line-height: 1.6;">
              Dear <strong>${escapeHtml(booking.pilotName)}</strong>,<br>
              Your flight deck reservation in our Boeing 737 MAX flight simulator has been confirmed. Please arrive 15 minutes before your scheduled departure time for pre-flight mission briefing.
            </p>

            <table class="details-table">
              <tr>
                <td style="color: #94a3b8;">Flight Mission</td>
                <td style="color: #ffffff; font-weight: bold;">${escapeHtml(booking.packageTitle)}</td>
              </tr>
              <tr>
                <td style="color: #94a3b8;">Flight Date</td>
                <td style="color: #ffffff; font-weight: bold;">${escapeHtml(formatDate(booking.bookingDate))}</td>
              </tr>
              <tr>
                <td style="color: #94a3b8;">Cockpit Slot</td>
                <td style="color: #2096C7; font-weight: bold;">${escapeHtml(booking.startTime)} - ${escapeHtml(booking.endTime)} (IST)</td>
              </tr>
              ${routeRequestRow}
              <tr>
                <td style="color: #94a3b8;">Center Location</td>
                <td style="color: #ffffff;">Gershon Shatz St 36, Tel Aviv-Yafo (Yehudit Light Rail / HaShalom Station)</td>
              </tr>
              ${birthdayRow}
              <tr>
                <td style="color: #94a3b8;">Total Paid</td>
                <td style="color: #10b981; font-weight: bold;">₪${escapeHtml(booking.totalIls)}</td>
              </tr>
            </table>

            <p style="color: #94a3b8; font-size: 13px;">
              Observers / Guests: You may bring up to 2 companions to observe from the cockpit jumpseats free of charge. Comfortable casual clothes and flat-soled shoes are recommended.
            </p>
          </div>
          <div class="footer">
            Sim Dream LTD &bull; Tel Aviv, Israel &bull; www.simdream.co.il<br>
            For assistance, contact desk@simdream.co.il or +972-55-507-1307
          </div>
        </div>
      </body>
    </html>
  `;

  if (isSendgridConfiguredNow()) {
    try {
      await sendSendgridMail({
        to: booking.pilotEmail,
        from: getSenderEmail(),
        subject: `Sim Dream Boeing 737 MAX Confirmation - [${booking.bookingReference}]`,
        html: emailHtml,
      });
      return { success: true, message: 'Confirmation email dispatched via SendGrid.' };
    } catch (err: unknown) {
      console.error('SendGrid confirmation dispatch failed');
      return { success: false, message: err instanceof Error ? err.message : 'Failed to dispatch email.' };
    }
  }

  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_IN_MEMORY_STORE !== 'true') {
    console.error('Booking confirmation delivery unavailable: SendGrid is not configured.');
    return { success: false, message: 'Email delivery is not configured.' };
  }

  // Simulation mode (local dev/tests only)
  console.info('[SIMULATION EMAIL] Booking confirmation queued', { bookingReference: booking.bookingReference });
  return { success: true, message: 'Email queued in local simulator mode.' };
}

export async function sendVoucherActivationEmail(voucher: GiftVoucher): Promise<{ success: boolean; message: string }> {
  const safeRecipient = escapeHtml(voucher.recipientName);
  const safeSender = escapeHtml(voucher.senderName);
  const safeCode = escapeHtml(voucher.code);
  const safeValue = escapeHtml(voucher.initialValueIls);
  const safeMessage = escapeHtml(voucher.personalMessage);
  const safePackage = voucher.packageTitle ? escapeHtml(voucher.packageTitle) : '';
  const cardImage = voucher.giftCardDesignId
    ? `${(process.env.NEXT_PUBLIC_APP_URL || 'https://www.simdream.co.il').replace(/\/$/, '')}${getGiftCardDesign(voucher.giftCardDesignId).emailImage}`
    : '';
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:24px;color:#0f172a">
      <h1>Sim Dream ${safePackage ? 'Flight Gift Certificate' : 'Gift Voucher'}</h1>
      ${cardImage ? `<img src="${cardImage}" width="600" alt="Sim Dream digital gift card" style="display:block;width:100%;height:auto;margin:0 0 20px;" />` : ''}
      <p>Dear ${safeRecipient},</p>
      <p>${safeSender} has sent you a Boeing 737 MAX simulator ${safePackage ? `flight gift certificate (${safePackage})` : 'gift voucher'}.</p>
      <p><strong>Voucher code:</strong> ${safeCode}<br>${safePackage ? `<strong>Flight Experience:</strong> ${safePackage}<br>` : ''}<strong>Value:</strong> ₪${safeValue}</p>
      ${safeMessage ? `<p><em>${safeMessage}</em></p>` : ''}
      <p>Your voucher is active for one year. Enter the code at checkout to redeem it.</p>
    </div>`;

  if (!isSendgridConfiguredNow()) {
    if (process.env.NODE_ENV === 'production' && process.env.ALLOW_IN_MEMORY_STORE !== 'true') {
      console.error('Voucher activation delivery unavailable: SendGrid is not configured.');
      return { success: false, message: 'Email delivery is not configured.' };
    }
    console.info('[SIMULATION EMAIL] Voucher activation queued', { voucherId: voucher.id });
    return { success: true, message: 'Voucher activation queued in local simulator mode.' };
  }

  try {
    await sendSendgridMail({
      to: voucher.recipientEmail,
      from: getSenderEmail(),
      subject: 'Your Sim Dream gift voucher is ready',
      html,
    });
    return { success: true, message: 'Voucher activation email dispatched.' };
  } catch (error) {
    console.error('SendGrid voucher dispatch failed');
    return { success: false, message: error instanceof Error ? error.message : 'Failed to dispatch voucher email.' };
  }
}
