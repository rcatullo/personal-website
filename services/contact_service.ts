import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { checkRateLimit, getClientIp } from 'external/external_rate_limit';
import { getAdminEmail, getContactFromEmail } from 'external/external_config';
import { writeError, writeLog } from 'external/external_logger';
import { writeEmail } from 'external/external_resend';
import * as contactMessageModel from 'models/contact_message_model';
import type { ContactMessage } from 'models/contact_message_model';
import { checkIsObject } from './post_service';
import { UnauthorizedError, ValidationError } from './service_errors';

export const CONTACT_LIMIT = { limit: 5, windowMs: 10 * 60_000 };
export const MAX_NAME_LENGTH = 100;
export const MAX_EMAIL_LENGTH = 254;
export const MAX_MESSAGE_LENGTH = 5000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ContactInput {
  name: string;
  email: string;
  message: string;
  middle_initial_x: string;
}

export function validateContactInput(input: unknown): ContactInput {
  if (!checkIsObject(input)) {
    throw new ValidationError('Request body must be a JSON object');
  }
  const { name, email, message, middle_initial_x } = input;
  if (typeof name !== 'string' || !name.trim()) {
    throw new ValidationError('Name is required');
  }
  if (name.trim().length > MAX_NAME_LENGTH) {
    throw new ValidationError(`Name must be at most ${MAX_NAME_LENGTH} characters`);
  }
  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
    throw new ValidationError('A valid email is required');
  }
  if (email.trim().length > MAX_EMAIL_LENGTH) {
    throw new ValidationError(`Email must be at most ${MAX_EMAIL_LENGTH} characters`);
  }
  if (typeof message !== 'string' || !message.trim()) {
    throw new ValidationError('Message is required');
  }
  if (message.trim().length > MAX_MESSAGE_LENGTH) {
    throw new ValidationError(
      `Message must be at most ${MAX_MESSAGE_LENGTH} characters`
    );
  }
  return {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    message: message.trim(),
    middle_initial_x: typeof middle_initial_x === 'string' ? middle_initial_x : '',
  };
}

export async function createContactMessage(
  input: unknown
): Promise<{ received: true }> {
  const validated = validateContactInput(input);
  if (validated.middle_initial_x) {
    return { received: true };
  }
  await contactMessageModel.add({
    name: validated.name,
    email: validated.email,
    message: validated.message,
  });
  await notifyAdminOfContactMessage(validated);
  return { received: true };
}

export function checkIsAdminEmail(email: string | null): boolean {
  const admin = getAdminEmail()?.trim().toLowerCase();
  return Boolean(admin && email && email.trim().toLowerCase() === admin);
}

export async function listContactMessages(
  email: string | null
): Promise<ContactMessage[]> {
  if (!checkIsAdminEmail(email)) {
    throw new UnauthorizedError();
  }
  const messages = await contactMessageModel.getAll();
  return messages.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function buildContactRateLimitResponse(
  req: NextRequest
): NextResponse | null {
  const { allowed, retryAfterSeconds } = checkRateLimit(
    `contact:${getClientIp(req)}`,
    CONTACT_LIMIT.limit,
    CONTACT_LIMIT.windowMs
  );
  if (allowed) return null;
  return NextResponse.json(
    { success: false, error: 'Too many requests' },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } }
  );
}


export function buildContactNotificationSubject(input: ContactInput): string {
  return `New contact message from ${input.name}`;
}

export function buildContactNotificationText(input: ContactInput): string {
  return [
    `Name: ${input.name}`,
    `Email: ${input.email}`,
    '',
    input.message,
  ].join('\n');
}

export async function notifyAdminOfContactMessage(
  input: ContactInput
): Promise<boolean> {
  const adminEmail = getAdminEmail()?.trim();
  if (!adminEmail) {
    writeLog('warn', 'contact_notification_skipped', {
      reason: 'admin_email_unset',
    });
    return false;
  }
  try {
    const sent = await writeEmail({
      to: adminEmail,
      from: getContactFromEmail()?.trim() || 'onboarding@resend.dev',
      replyTo: input.email,
      subject: buildContactNotificationSubject(input),
      text: buildContactNotificationText(input),
    });
    if (!sent) {
      writeLog('info', 'contact_notification_skipped', {
        reason: 'resend_api_key_unset',
      });
    }
    return sent;
  } catch (error) {
    writeError('contact_notification_failed', error);
    return false;
  }
}
