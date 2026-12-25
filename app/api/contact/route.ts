import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  buildContactRateLimitResponse,
  createContactMessage,
} from 'services/contact_service';
import {
  PRIVATE_CACHE_CONTROL,
  buildErrorResponse,
  readJsonBody,
  validateMutationRequest,
} from 'services/post_service';

export async function POST(req: NextRequest) {
  try {
    validateMutationRequest(req);
    const limited = buildContactRateLimitResponse(req);
    if (limited) return limited;
    const data = await createContactMessage(await readJsonBody(req));
    return NextResponse.json(
      { success: true, data },
      { status: 201, headers: { 'Cache-Control': PRIVATE_CACHE_CONTROL } }
    );
  } catch (error) {
    return buildErrorResponse(error, 'Error creating contact message:');
  }
}
