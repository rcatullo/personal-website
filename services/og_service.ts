import { ValidationError } from './service_errors';

export const MAX_OG_TITLE_LENGTH = 200;
export const DEFAULT_OG_TITLE = 'Ryan Catullo';

export function validateOgTitle(searchParams: URLSearchParams): string {
  const keys = Array.from(searchParams.keys());
  if (keys.some((key) => key !== 'title')) {
    throw new ValidationError('Only the title parameter is allowed');
  }
  const titles = searchParams.getAll('title');
  if (titles.length > 1) {
    throw new ValidationError('Only one title parameter is allowed');
  }
  const title = titles[0];
  if (title === undefined || title.trim() === '') {
    return DEFAULT_OG_TITLE;
  }
  if (/[\u0000-\u001f\u007f]/.test(title)) {
    throw new ValidationError('Title must not contain control characters');
  }
  if (title.length > MAX_OG_TITLE_LENGTH) {
    throw new ValidationError(
      `Title must be at most ${MAX_OG_TITLE_LENGTH} characters`
    );
  }
  return title;
}
