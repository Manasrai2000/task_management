export type FrontendLogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'FATAL';

export interface FrontendLogPayload {
  level: FrontendLogLevel;
  message: string;
  httpMethod?: string;
  endpoint?: string;
  statusCode?: number;
  errorType?: string;
  stackTrace?: string;
  metadata?: Record<string, unknown>;
}

const DIRECT_LOGGER_URL =
  process.env.NEXT_PUBLIC_SOL9X_LOGGING_URL ||
  'https://api.logger.sol9x.in/api/v1/logs';
const PUBLIC_API_KEY = (
  process.env.NEXT_PUBLIC_SOL9X_LOGGING_API_KEY || ''
).trim();

function sendFrontendLog(payload: FrontendLogPayload): void {
  if (typeof window === 'undefined') {
    return;
  }

  const body = JSON.stringify({
    service: 'admin-panel',
    source: 'frontend',
    timestamp: new Date().toISOString(),
    ...payload,
    metadata: {
      url: window.location.href,
      userAgent: navigator.userAgent,
      ...payload.metadata,
    },
  });

  // Prefer Next.js server proxy (/api/logs) so API key stays server-side
  fetch('/api/logs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {
    // Fallback for static/Capacitor builds if NEXT_PUBLIC_SOL9X_LOGGING_API_KEY is set
    if (PUBLIC_API_KEY) {
      fetch(DIRECT_LOGGER_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': PUBLIC_API_KEY,
        },
        body,
        keepalive: true,
      }).catch(() => {});
    }
  });
}

export const sol9xFrontendLogger = {
  error(message: string, err?: unknown, extra: Partial<FrontendLogPayload> = {}): void {
    const errorObj = err instanceof Error ? err : undefined;
    sendFrontendLog({
      level: 'ERROR',
      message,
      errorType: errorObj?.name ?? extra.errorType,
      stackTrace: errorObj?.stack ?? extra.stackTrace,
      ...extra,
    });
  },
  fatal(message: string, err?: unknown, extra: Partial<FrontendLogPayload> = {}): void {
    const errorObj = err instanceof Error ? err : undefined;
    sendFrontendLog({
      level: 'FATAL',
      message,
      errorType: errorObj?.name ?? extra.errorType,
      stackTrace: errorObj?.stack ?? extra.stackTrace,
      ...extra,
    });
  },
};
