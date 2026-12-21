import type { NextRequest } from 'next/server';
import { buildHealthResponse } from 'services/health_service';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return buildHealthResponse(req);
}
