import { describe, expect, it } from 'vitest';
import { validateOgTitle } from 'services/og_service';
import { ValidationError } from 'services/service_errors';

describe('validateOgTitle', () => {
  it('should return the title when only the title parameter is present', () => {
    expect(validateOgTitle(new URLSearchParams('title=Hello+World'))).toBe(
      'Hello World'
    );
  });

  it('should default when the title is missing or blank', () => {
    expect(validateOgTitle(new URLSearchParams(''))).toBe('Ryan Catullo');
    expect(validateOgTitle(new URLSearchParams('title='))).toBe('Ryan Catullo');
    expect(validateOgTitle(new URLSearchParams('title=++'))).toBe('Ryan Catullo');
  });

  it('should reject unknown and repeated parameters', () => {
    expect(() =>
      validateOgTitle(new URLSearchParams('title=Hi&admin=1'))
    ).toThrow(ValidationError);
    expect(() => validateOgTitle(new URLSearchParams('foo=bar'))).toThrow(
      ValidationError
    );
    expect(() =>
      validateOgTitle(new URLSearchParams('title=One&title=Two'))
    ).toThrow(ValidationError);
  });

  it('should reject control characters and overlong titles', () => {
    expect(() =>
      validateOgTitle(new URLSearchParams('title=Hi%0AThere'))
    ).toThrow(ValidationError);
    expect(() =>
      validateOgTitle(new URLSearchParams('title=Hi%00There'))
    ).toThrow(ValidationError);
    expect(() =>
      validateOgTitle(new URLSearchParams(`title=${'a'.repeat(201)}`))
    ).toThrow(ValidationError);
    expect(
      validateOgTitle(new URLSearchParams(`title=${'a'.repeat(200)}`))
    ).toHaveLength(200);
  });
});
