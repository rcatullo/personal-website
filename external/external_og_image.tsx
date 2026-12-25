import { ImageResponse } from '@vercel/og';
import type { ReactElement } from 'react';

export function createOgImage(
  element: ReactElement,
  options: {
    width: number;
    height: number;
    headers?: Record<string, string>;
  }
): ImageResponse {
  return new ImageResponse(element, options);
}
