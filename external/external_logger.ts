import { getSentryDsn } from 'external/external_config';

export type LogLevel = 'info' | 'warn' | 'error';

export type LogContext = Record<string, unknown>;

const SENSITIVE_KEY =
  /password|secret|token|cookie|authorization|email|dsn|database|api[-_]?key/i;
const MAX_VALUE_LENGTH = 500;

export function buildSanitizedValue(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.slice(0, MAX_VALUE_LENGTH);
  }
  if (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    value === null
  ) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map(buildSanitizedValue);
  }
  if (typeof value === 'object') {
    return buildSanitizedContext(value as LogContext);
  }
  return String(value).slice(0, MAX_VALUE_LENGTH);
}

export function buildSanitizedContext(context: LogContext): LogContext {
  const sanitized: LogContext = {};
  for (const [key, value] of Object.entries(context)) {
    sanitized[key] = SENSITIVE_KEY.test(key)
      ? '[redacted]'
      : buildSanitizedValue(value);
  }
  return sanitized;
}

export function buildLogLine(
  level: LogLevel,
  event: string,
  context: LogContext = {}
): string {
  return JSON.stringify({
    level,
    event,
    timestamp: new Date().toISOString(),
    ...buildSanitizedContext(context),
  });
}

export function writeLog(
  level: LogLevel,
  event: string,
  context: LogContext = {}
): void {
  const line = buildLogLine(level, event, context);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export function buildErrorContext(error: unknown): LogContext {
  if (error instanceof Error) {
    return {
      errorName: error.name,
      errorMessage: error.message.slice(0, MAX_VALUE_LENGTH),
    };
  }
  return { errorMessage: String(error).slice(0, MAX_VALUE_LENGTH) };
}

export async function writeSentryEvent(
  event: string,
  error: unknown,
  context: LogContext = {}
): Promise<boolean> {
  const dsn = getSentryDsn();
  if (!dsn) {
    return false;
  }
  try {
    const url = new URL(dsn);
    const projectId = url.pathname.replace(/^\//, '');
    const endpoint = `${url.protocol}//${url.host}/api/${projectId}/envelope/`;
    const eventId = crypto.randomUUID().replace(/-/g, '');
    const payload = {
      event_id: eventId,
      timestamp: new Date().toISOString(),
      platform: 'javascript',
      level: 'error',
      message: { formatted: event },
      extra: {
        ...buildSanitizedContext(context),
        ...buildErrorContext(error),
      },
    };
    const envelope = [
      JSON.stringify({ event_id: eventId, dsn }),
      JSON.stringify({ type: 'event' }),
      JSON.stringify(payload),
    ].join('\n');
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${url.username}`,
      },
      body: envelope,
    });
    return response.ok;
  } catch {
    return false;
  }
}

export function writeError(
  event: string,
  error: unknown,
  context: LogContext = {}
): void {
  writeLog('error', event, { ...context, ...buildErrorContext(error) });
  void writeSentryEvent(event, error, context);
}
