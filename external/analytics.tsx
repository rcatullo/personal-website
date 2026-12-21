// Wrapper for @vercel/analytics and @vercel/speed-insights — the only
// place those packages are imported. Their scripts are injected
// client-side and covered by the CSP 'strict-dynamic' trust
// propagation (see middleware.ts).
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/next';

export function AnalyticsScripts() {
  return (
    <>
      <Analytics />
      <SpeedInsights />
    </>
  );
}
