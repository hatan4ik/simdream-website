import { FACILITY_INFO } from './config/facility-info';
import { defaultSenderEmail, escapeHtml, isSendgridConfiguredNow, sendSendgridMail } from './sendgrid-transport';

export { isSendgridConfiguredNow };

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
 * An unavailable mail transport is a delivery failure: the contact form must not claim receipt.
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
      from: defaultSenderEmail(),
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

/** Delivers a corporate workshop inquiry to Dispatch. */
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
      from: defaultSenderEmail(),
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
  courseId?: string;
  fullName: string;
  email: string;
  phone: string;
  pathway: string;
  modality: string;
  focusTopics?: string;
}

/** Delivers a Ground School enrollment inquiry to Dispatch. */
export async function sendGroundSchoolInquiryEmail(
  inquiry: GroundSchoolInquiryEmail
): Promise<{ success: boolean; message: string }> {
  if (!isSendgridConfiguredNow()) {
    return { success: false, message: 'Ground School inquiry email delivery is unavailable.' };
  }

  const courseCode = (inquiry.courseId || 'ppl').toUpperCase();
  const safeName = escapeHtml(inquiry.fullName);
  const safeEmail = escapeHtml(inquiry.email);
  const safePhone = escapeHtml(inquiry.phone);
  const safeCourse = escapeHtml(courseCode);
  const safePathway = escapeHtml(inquiry.pathway);
  const safeModality = escapeHtml(inquiry.modality);
  const safeTopics = escapeHtml(inquiry.focusTopics || 'Not specified').replace(/\n/g, '<br>');
  const text = [
    'New SimDream Ground School Enrollment Inquiry',
    `Course: ${courseCode}`,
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
      from: defaultSenderEmail(),
      subject: `[SimDream Ground School · ${courseCode}] ${inquiry.pathway.toUpperCase()} — ${inquiry.fullName}`,
      text,
      html: `<div style="font-family:Arial,sans-serif;max-width:640px;color:#0f172a"><h1>New SimDream Ground School Inquiry (${safeCourse})</h1><p><strong>Course:</strong> ${safeCourse}<br><strong>Candidate:</strong> ${safeName}<br><strong>Email:</strong> ${safeEmail}<br><strong>Phone:</strong> ${safePhone}<br><strong>Pathway:</strong> ${safePathway}<br><strong>Format:</strong> ${safeModality}</p><p><strong>Focus Topics</strong><br>${safeTopics}</p></div>`,
    });
    return { success: true, message: 'Ground School inquiry delivered.' };
  } catch {
    console.error('Ground School inquiry email delivery failed.');
    return { success: false, message: 'Ground School inquiry email delivery failed.' };
  }
}
