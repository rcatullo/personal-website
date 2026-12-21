import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { checkRateLimit, getClientIp } from 'external/external_rate_limit';
import { getAdminEmail } from 'external/external_config';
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
  website: string;
}

export function validateContactInput(input: unknown): ContactInput {
  if (!checkIsObject(input)) {
    throw new ValidationError('Request body must be a JSON object');
  }
  const { name, email, message, website } = input;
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
    website: typeof website === 'string' ? website : '',
  };
}

export async function createContactMessage(
  input: unknown
): Promise<{ received: true }> {
  const validated = validateContactInput(input);
  if (validated.website) {
    return { received: true };
  }
  await contactMessageModel.add({
    name: validated.name,
    email: validated.email,
    message: validated.message,
  });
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

