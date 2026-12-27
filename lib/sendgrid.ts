import { FACILITY_INFO } from './config/facility-info';
import { defaultSenderEmail, escapeHtml, isSendgridConfiguredNow, sendSendgridMail } from './sendgrid-transport';

export { isSendgridConfiguredNow };

export function getContactInquiryRecipient(): string {
  return process.env.CONTACT_INQUIRY_RECIPIENT?.trim() || FACILITY_INFO.contact.email;
}

interface DispatchInquiryEmailSpec {
  subject: string;
  heading: string;
  fields: ReadonlyArray<readonly [label: string, value: string | number]>;
  bodyLabel: string;
  body: string;
  emptyBodyHtml: string;
  unavailableLog?: string;
  unavailableMessage: string;
  failedLog: string;
  failedMessage: string;
  deliveredMessage: string;
}

async function sendDispatchInquiryEmail(
  spec: DispatchInquiryEmailSpec
): Promise<{ success: boolean; message: string }> {
  if (!isSendgridConfiguredNow()) {
    if (spec.unavailableLog) console.error(spec.unavailableLog);
    return { success: false, message: spec.unavailableMessage };
  }

  const fieldsHtml = spec.fields
    .map(([label, value]) => `<strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}`)
    .join('<br>');
  const bodyHtml = escapeHtml(spec.body || spec.emptyBodyHtml).replace(/\n/g, '<br>');
  const text = [
    spec.heading,
    ...spec.fields.map(([label, value]) => `${label}: ${value}`),
    '',
    spec.body,
  ].join('\n');

  try {
    await sendSendgridMail({
      to: getContactInquiryRecipient(),
      from: defaultSenderEmail(),
      subject: spec.subject,
      text,
      html: `<div style="font-family:Arial,sans-serif;max-width:640px;color:#0f172a"><h1>${escapeHtml(spec.heading)}</h1><p>${fieldsHtml}</p><p><strong>${escapeHtml(spec.bodyLabel)}</strong><br>${bodyHtml}</p></div>`,
    });
    return { success: true, message: spec.deliveredMessage };
  } catch {
    console.error(spec.failedLog);
    return { success: false, message: spec.failedMessage };
  }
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
 * An unavailable mail transport is a delivery failure: the contact form must not claim receipt.
 */
export function sendContactInquiryEmail(inquiry: ContactInquiryEmail): Promise<{ success: boolean; message: string }> {
  return sendDispatchInquiryEmail({
    subject: `[SimDream Dispatch] ${inquiry.subject}`,
    heading: 'New SimDream Dispatch inquiry',
    fields: [
      ['Subject', inquiry.subject],
      ['Name', inquiry.name],
      ['Email', inquiry.email],
      ['Phone', inquiry.phone || 'Not supplied'],
    ],
    bodyLabel: 'Message',
    body: inquiry.message,
    emptyBodyHtml: '',
    unavailableLog: 'Contact inquiry delivery unavailable: SendGrid is not configured.',
    unavailableMessage: 'Contact delivery is unavailable.',
    failedLog: 'Contact inquiry delivery failed.',
    failedMessage: 'Contact delivery failed.',
    deliveredMessage: 'Contact inquiry delivered.',
  });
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

/** Delivers a corporate workshop inquiry to Dispatch. */
export function sendWorkshopInquiryEmail(inquiry: WorkshopInquiryEmail): Promise<{ success: boolean; message: string }> {
  return sendDispatchInquiryEmail({
    subject: `[SimDream Workshops] ${inquiry.companyName} (${inquiry.teamSize} pax)`,
    heading: 'New SimDream Corporate Workshop Inquiry',
    fields: [
      ['Company', inquiry.companyName],
      ['Contact', inquiry.contactName],
      ['Email', inquiry.email],
      ['Phone', inquiry.phone],
      ['Team Size', inquiry.teamSize],
      ['Target Date', inquiry.targetDate || 'Flexible'],
      ['Primary Goal', inquiry.primaryGoal],
    ],
    bodyLabel: 'Notes',
    body: inquiry.message || '',
    emptyBodyHtml: 'None',
    unavailableMessage: 'Workshop inquiry email delivery is unavailable.',
    failedLog: 'Workshop inquiry email delivery failed.',
    failedMessage: 'Workshop inquiry email delivery failed.',
    deliveredMessage: 'Workshop inquiry delivered.',
  });
}

export interface GroundSchoolInquiryEmail {
  courseId?: string;
  fullName: string;
  email: string;
  phone: string;
  pathway: string;
  modality: string;
  focusTopics?: string;
}

/** Delivers a Ground School enrollment inquiry to Dispatch. */
export function sendGroundSchoolInquiryEmail(
  inquiry: GroundSchoolInquiryEmail
): Promise<{ success: boolean; message: string }> {
  const courseCode = (inquiry.courseId || 'ppl').toUpperCase();
  return sendDispatchInquiryEmail({
    subject: `[SimDream Ground School · ${courseCode}] ${inquiry.pathway.toUpperCase()} — ${inquiry.fullName}`,
    heading: `New SimDream Ground School Inquiry (${courseCode})`,
    fields: [
      ['Course', courseCode],
      ['Candidate', inquiry.fullName],
      ['Email', inquiry.email],
      ['Phone', inquiry.phone],
      ['Pathway', inquiry.pathway],
      ['Format', inquiry.modality],
    ],
    bodyLabel: 'Focus Topics',
    body: inquiry.focusTopics || '',
    emptyBodyHtml: 'Not specified',
    unavailableMessage: 'Ground School inquiry email delivery is unavailable.',
    failedLog: 'Ground School inquiry email delivery failed.',
    failedMessage: 'Ground School inquiry email delivery failed.',
    deliveredMessage: 'Ground School inquiry delivered.',
  });
}
