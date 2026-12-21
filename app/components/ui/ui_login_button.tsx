"use client";
import { signIn } from "external/external_next_auth_client";

export function LoginButton({ callbackUrl }: { callbackUrl: string }) {
  return (
    <button
      type="button"
      onClick={() => signIn("google", { callbackUrl })}
      className="w-full max-w-xs rounded-full border border-line dark:border-line-on-dark px-6 py-3 text-base font-medium transition-colors hover:bg-surface-muted dark:hover:bg-surface-muted-on-dark focus:outline-none focus:ring-2 focus:ring-selection"
    >
      Sign in with Google
    </button>
  );
}
