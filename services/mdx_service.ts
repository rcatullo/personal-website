export function checkHasUnsafeUrlCharacters(value: unknown): boolean {
  return (
    typeof value !== 'string' ||
    value.length === 0 ||
    /[\u0000-\u0020\u007f\\]/.test(value)
  );
}

export function getUrlScheme(value: string): string | null {
  const match = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(value);
  return match ? match[1].toLowerCase() : null;
}

export function checkIsSafeLinkHref(href: unknown): boolean {
  if (checkHasUnsafeUrlCharacters(href)) {
    return false;
  }
  const value = href as string;
  if (value.startsWith('//')) {
    return false;
  }
  const scheme = getUrlScheme(value);
  if (scheme !== null) {
    return scheme === 'https' || scheme === 'http';
  }
  return true;
}

export function checkIsSafeImageSrc(src: unknown): boolean {
  if (checkHasUnsafeUrlCharacters(src)) {
    return false;
  }
  const value = src as string;
  if (value.startsWith('//') || value.startsWith('#')) {
    return false;
  }
  const scheme = getUrlScheme(value);
  if (scheme !== null) {
    return scheme === 'https';
  }
  return true;
}

export function checkIsSafeQuiverSrc(src: unknown): boolean {
  if (checkHasUnsafeUrlCharacters(src)) {
    return false;
  }
  try {
    const url = new URL(src as string);
    return (
      url.protocol === 'https:' &&
      url.hostname === 'q.uiver.app' &&
      url.username === '' &&
      url.password === '' &&
      (url.port === '' || url.port === '443')
    );
  } catch {
    return false;
  }
}
