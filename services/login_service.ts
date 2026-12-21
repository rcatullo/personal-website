export function getSafeCallbackUrl(value: string | undefined): string {
  if (!value) return '/';
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return '/';
  return value;
}

export function getLoginErrorMessage(error: string | undefined): string | undefined {
  if (!error) return undefined;
  if (error === 'AccessDenied') return 'That account is not authorized to sign in.';
  return 'Sign in failed. Please try again.';
}
