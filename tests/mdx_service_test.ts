import { describe, expect, it } from 'vitest';
import {
  checkHasUnsafeUrlCharacters,
  checkIsSafeImageSrc,
  checkIsSafeLinkHref,
  checkIsSafeQuiverSrc,
  getUrlScheme,
} from 'services/mdx_service';

describe('checkHasUnsafeUrlCharacters', () => {
  it('should reject non-strings, empty strings, controls, spaces and backslashes', () => {
    expect(checkHasUnsafeUrlCharacters(undefined)).toBe(true);
    expect(checkHasUnsafeUrlCharacters(null)).toBe(true);
    expect(checkHasUnsafeUrlCharacters(42)).toBe(true);
    expect(checkHasUnsafeUrlCharacters('')).toBe(true);
    expect(checkHasUnsafeUrlCharacters('java\tscript:alert(1)')).toBe(true);
    expect(checkHasUnsafeUrlCharacters(' https://example.com')).toBe(true);
    expect(checkHasUnsafeUrlCharacters('https://example.com/a b')).toBe(true);
    expect(checkHasUnsafeUrlCharacters('/\\evil.example')).toBe(true);
    expect(checkHasUnsafeUrlCharacters('https://example.com')).toBe(false);
  });
});

describe('getUrlScheme', () => {
  it('should return the lowercased scheme or null for relative urls', () => {
    expect(getUrlScheme('HTTPS://example.com')).toBe('https');
    expect(getUrlScheme('javascript:alert(1)')).toBe('javascript');
    expect(getUrlScheme('/stacks/bert')).toBeNull();
    expect(getUrlScheme('#section')).toBeNull();
    expect(getUrlScheme('stacks/bert')).toBeNull();
  });
});

describe('checkIsSafeLinkHref', () => {
  it('should allow https, http, relative and fragment hrefs', () => {
    expect(checkIsSafeLinkHref('https://example.com/x')).toBe(true);
    expect(checkIsSafeLinkHref('http://example.com/x')).toBe(true);
    expect(checkIsSafeLinkHref('HTTPS://example.com/x')).toBe(true);
    expect(checkIsSafeLinkHref('/stacks/bert')).toBe(true);
    expect(checkIsSafeLinkHref('stacks/bert')).toBe(true);
    expect(checkIsSafeLinkHref('./bert')).toBe(true);
    expect(checkIsSafeLinkHref('../bert')).toBe(true);
    expect(checkIsSafeLinkHref('?page=2')).toBe(true);
    expect(checkIsSafeLinkHref('#section')).toBe(true);
  });

  it('should reject scriptable, data and protocol-relative hrefs', () => {
    expect(checkIsSafeLinkHref('javascript:alert(1)')).toBe(false);
    expect(checkIsSafeLinkHref('JaVaScRiPt:alert(1)')).toBe(false);
    expect(checkIsSafeLinkHref('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(checkIsSafeLinkHref('vbscript:msgbox(1)')).toBe(false);
    expect(checkIsSafeLinkHref('//evil.example/x')).toBe(false);
    expect(checkIsSafeLinkHref('mailto:someone@example.com')).toBe(false);
    expect(checkIsSafeLinkHref('blob:https://example.com/id')).toBe(false);
    expect(checkIsSafeLinkHref(undefined)).toBe(false);
    expect(checkIsSafeLinkHref('')).toBe(false);
  });
});

describe('checkIsSafeImageSrc', () => {
  it('should allow https and relative image sources', () => {
    expect(checkIsSafeImageSrc('https://example.com/a.png')).toBe(true);
    expect(checkIsSafeImageSrc('/images/a.png')).toBe(true);
    expect(checkIsSafeImageSrc('images/a.png')).toBe(true);
    expect(checkIsSafeImageSrc('./a.png')).toBe(true);
  });

  it('should reject http, data, scriptable and protocol-relative image sources', () => {
    expect(checkIsSafeImageSrc('http://example.com/a.png')).toBe(false);
    expect(checkIsSafeImageSrc('data:image/svg+xml,<svg onload=alert(1)>')).toBe(false);
    expect(checkIsSafeImageSrc('javascript:alert(1)')).toBe(false);
    expect(checkIsSafeImageSrc('//evil.example/a.png')).toBe(false);
    expect(checkIsSafeImageSrc('#fragment')).toBe(false);
    expect(checkIsSafeImageSrc(undefined)).toBe(false);
  });
});

describe('checkIsSafeQuiverSrc', () => {
  it('should allow only https urls on q.uiver.app', () => {
    expect(checkIsSafeQuiverSrc('https://q.uiver.app/#q=abc')).toBe(true);
    expect(checkIsSafeQuiverSrc('https://q.uiver.app:443/#q=abc')).toBe(true);
  });

  it('should reject other hosts, schemes, credentials and ports', () => {
    expect(checkIsSafeQuiverSrc('http://q.uiver.app/#q=abc')).toBe(false);
    expect(checkIsSafeQuiverSrc('https://evil.example/#q=abc')).toBe(false);
    expect(checkIsSafeQuiverSrc('https://q.uiver.app.evil.example/')).toBe(false);
    expect(checkIsSafeQuiverSrc('https://user:pass@q.uiver.app/')).toBe(false);
    expect(checkIsSafeQuiverSrc('https://q.uiver.app:8443/')).toBe(false);
    expect(checkIsSafeQuiverSrc('javascript:alert(1)')).toBe(false);
    expect(checkIsSafeQuiverSrc('not a url')).toBe(false);
    expect(checkIsSafeQuiverSrc('https://')).toBe(false);
    expect(checkIsSafeQuiverSrc(undefined)).toBe(false);
  });
});
