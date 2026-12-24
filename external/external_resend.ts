import { getResendApiKey } from './external_config';

export interface OutgoingEmail {
  to: string;
  from: string;
  replyTo: string;
  subject: string;
  text: string;
}

export async function writeEmail(email: OutgoingEmail): Promise<boolean> {
  const apiKey = getResendApiKey();
  if (!apiKey) {
    return false;
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to: email.to,
      from: email.from,
      reply_to: email.replyTo,
      subject: email.subject,
      text: email.text,
    }),
  });
  if (!response.ok) {
    throw new Error(`Resend responded with status ${response.status}`);
  }
  return true;
}
