'use client';

import { useEffect } from 'react';
import { writeError } from 'external/external_logger';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    writeError('client_error', error, { digest: error.digest ?? '' });
  }, [error]);

  return (
    <section>
      <h1 className="mb-8 text-2xl font-semibold tracking-tighter">
        Something went wrong
      </h1>
      <p className="mb-4">This page hit an unexpected error.</p>
      <button
        type="button"
        onClick={() => reset()}
        className="underline underline-offset-4"
      >
        Try again
      </button>
    </section>
  );
}
