import os from 'os';

export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'FATAL';

export interface Sol9xLogPayload {
  level: LogLevel;
  message: string;
  service?: string;
  environment?: string;
  source?: string;
  timestamp?: string;
  requestId?: string;
  traceId?: string;
  userId?: string;
  sessionId?: string;
  errorType?: string;
  stackTrace?: string;
  httpMethod?: string;
  endpoint?: string;
  statusCode?: number;
  duration?: number;
  applicationVersion?: string;
  metadata?: Record<string, unknown>;
}

const DEFAULT_BATCH_URL = 'https://api.logger.sol9x.in/api/v1/logs/batch';
const MAX_BATCH_SIZE = 50;
const FLUSH_INTERVAL_MS = 500;
const MAX_BUFFER_SIZE = 5000;

class Sol9xBufferedLogger {
  private buffer: Sol9xLogPayload[] = [];
  private flushTimer: NodeJS.Timeout | null = null;
  private isFlushing = false;
  private defaultService = process.env.SOL9X_LOGGING_SERVICE || 'task-api';
  private defaultSource = process.env.SOL9X_LOGGING_SOURCE || 'backend';
  private shutdownRegistered = false;

  private get apiKey(): string {
    return (process.env.SOL9X_LOGGING_API_KEY || '').trim();
  }

  private get batchUrl(): string {
    return (process.env.SOL9X_LOGGING_BATCH_URL || DEFAULT_BATCH_URL).trim();
  }

  private get environment(): string {
    return process.env.NODE_ENV || 'development';
  }

  setContext(service: string, source: string): void {
    this.defaultService = service;
    this.defaultSource = source;
  }

  private ensureTimerAndShutdown(): void {
    if (!this.flushTimer) {
      this.flushTimer = setInterval(() => {
        void this.flush();
      }, FLUSH_INTERVAL_MS);
      this.flushTimer.unref();
    }

    if (!this.shutdownRegistered) {
      this.shutdownRegistered = true;
      const handleExit = () => {
        void this.flush();
      };
      process.once('SIGTERM', handleExit);
      process.once('SIGINT', handleExit);
    }
  }

  log(payload: Sol9xLogPayload): void {
    if (!this.apiKey) {
      return;
    }

    this.ensureTimerAndShutdown();

    if (this.buffer.length >= MAX_BUFFER_SIZE) {
      this.buffer.shift();
    }

    this.buffer.push({
      service: this.defaultService,
      source: this.defaultSource,
      environment: this.environment,
      timestamp: new Date().toISOString(),
      ...payload,
      metadata: {
        host: os.hostname(),
        pid: process.pid,
        ...payload.metadata,
      },
    });

    if (this.buffer.length >= MAX_BATCH_SIZE) {
      void this.flush();
    }
  }

  debug(message: string, extra: Partial<Sol9xLogPayload> = {}): void {
    this.log({ level: 'DEBUG', message, ...extra });
  }

  info(message: string, extra: Partial<Sol9xLogPayload> = {}): void {
    this.log({ level: 'INFO', message, ...extra });
  }

  warn(message: string, extra: Partial<Sol9xLogPayload> = {}): void {
    this.log({ level: 'WARN', message, ...extra });
  }

  error(message: string, err?: unknown, extra: Partial<Sol9xLogPayload> = {}): void {
    const errorObj = err instanceof Error ? err : undefined;
    this.log({
      level: 'ERROR',
      message,
      errorType: errorObj?.name ?? extra.errorType,
      stackTrace: errorObj?.stack ?? extra.stackTrace,
      ...extra,
    });
  }

  fatal(message: string, err?: unknown, extra: Partial<Sol9xLogPayload> = {}): void {
    const errorObj = err instanceof Error ? err : undefined;
    this.log({
      level: 'FATAL',
      message,
      errorType: errorObj?.name ?? extra.errorType,
      stackTrace: errorObj?.stack ?? extra.stackTrace,
      ...extra,
    });
    void this.flush();
  }

  async flush(): Promise<void> {
    if (this.isFlushing || this.buffer.length === 0 || !this.apiKey) {
      return;
    }

    this.isFlushing = true;
    try {
      while (this.buffer.length > 0) {
        const batch = this.buffer.splice(0, 100);
        const res = await fetch(this.batchUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': this.apiKey,
          },
          body: JSON.stringify({ logs: batch }),
          signal: AbortSignal.timeout(5000),
        });

        if (!res.ok) {
          console.warn(`[Sol9xLogger] Batch upload failed with status ${res.status}`);
        }
      }
    } catch (err) {
      console.warn(
        `[Sol9xLogger] Batch upload error: ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      this.isFlushing = false;
    }
  }
}

export const sol9xLogger = new Sol9xBufferedLogger();
