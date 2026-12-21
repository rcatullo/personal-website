import type { ContactInput } from './contact_service';

export async function createContactMessageRequest(
  input: ContactInput
): Promise<void> {
  const response = await fetch(`${window.location.origin}/api/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(body?.error ?? 'Failed to send message');
  }
}
