'use client';

import { useEffect } from 'react';
import { writeError } from 'external/external_logger';

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    writeError('client_global_error', error, { digest: error.digest ?? '' });
  }, [error]);

  return (
    <html lang="en">
      <body>
        <section>
          <h1>Something went wrong</h1>
          <p>This page hit an unexpected error.</p>
          <button type="button" onClick={() => reset()}>
            Try again
          </button>
        </section>
      </body>
    </html>
  );
}
