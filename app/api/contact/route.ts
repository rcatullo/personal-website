import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  buildContactRateLimitResponse,
  createContactMessage,
} from 'services/contact_service';
import { buildErrorResponse, readJsonBody } from 'services/post_service';

export async function POST(req: NextRequest) {
  const limited = buildContactRateLimitResponse(req);
  if (limited) return limited;
  try {
    const data = await createContactMessage(await readJsonBody(req));
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    return buildErrorResponse(error, 'Error creating contact message:');
  }
}
