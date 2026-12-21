import { describe, expect, it } from 'vitest';
import { getLoginErrorMessage, getSafeCallbackUrl } from 'services/login_service';

describe('getSafeCallbackUrl', () => {
  it('should default to home when missing', () => {
    expect(getSafeCallbackUrl(undefined)).toBe('/');
    expect(getSafeCallbackUrl('')).toBe('/');
  });
  it('should keep relative paths', () => {
    expect(getSafeCallbackUrl('/stacks/new')).toBe('/stacks/new');
  });
  it('should reject absolute and protocol-relative urls', () => {
    expect(getSafeCallbackUrl('https://evil.example')).toBe('/');
    expect(getSafeCallbackUrl('//evil.example')).toBe('/');
    expect(getSafeCallbackUrl('/\\evil.example')).toBe('/');
  });
});

describe('getLoginErrorMessage', () => {
  it('should return undefined without an error', () => {
    expect(getLoginErrorMessage(undefined)).toBeUndefined();
  });
  it('should explain access denied generically', () => {
    expect(getLoginErrorMessage('AccessDenied')).toContain('not authorized');
  });
  it('should hide other error details', () => {
    expect(getLoginErrorMessage('OAuthCallback')).toBe('Sign in failed. Please try again.');
  });
});
