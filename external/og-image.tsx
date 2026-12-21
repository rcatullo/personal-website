// Wrapper for @vercel/og — the only place that package is imported.
import { ImageResponse } from '@vercel/og';
import type { ReactElement } from 'react';

export function createOgImage(
  element: ReactElement,
  options: { width: number; height: number }
): ImageResponse {
  return new ImageResponse(element, options);
}
