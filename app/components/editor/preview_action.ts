'use server';

import type { ReactNode } from 'react';
import { CustomMDX } from 'app/components/mdx_component';
import { getAdminEmail } from 'external/external_config';
import { getSessionEmail } from 'external/external_next_auth';
import { checkRateLimit } from 'external/external_rate_limit';
import { validatePreviewContent } from 'services/preview_service';

export async function renderPreviewAction(
  content: unknown
): Promise<ReactNode> {
  const email = await getSessionEmail();
  const adminEmail = getAdminEmail()?.trim().toLowerCase();
  if (!email || !adminEmail || email.trim().toLowerCase() !== adminEmail) {
    throw new Error('Unauthorized');
  }
  const validatedContent = validatePreviewContent({ content });
  const { allowed } = checkRateLimit(`preview:${adminEmail}`, 120, 60_000);
  if (!allowed) {
    throw new Error('Too many requests');
  }
  return CustomMDX(validatedContent);
}
