# 🔌 SOL9X Centralized Logging — Multi-Platform Integration Guide

This guide explains how **any microservice, backend application, background worker, script, or log forwarder** across the company can integrate and ship logs directly to the **SOL9X Centralized Logging Service** via standard REST APIs.

---

## 🌐 Server Base URLs & Credentials

| Resource | Production URL |
| :--- | :--- |
| **API Base URL** | `https://api.logger.sol9x.in` |
| **Single Log Endpoint** | `POST https://api.logger.sol9x.in/api/v1/logs` |
| **Batch Log Endpoint** | `POST https://api.logger.sol9x.in/api/v1/logs/batch` |
| **Logging Web Dashboard** | `https://logger.sol9x.in` |

---

## ⚡ Quick Start (3 Steps)

### Step 1: Create an API Credential
1. Open the **SOL9X Logging Dashboard** at [https://logger.sol9x.in](https://logger.sol9x.in).
2. Navigate to **API Credentials** in the sidebar.
3. Click **+ Generate New Key**, name your service (e.g. `Payment Microservice`), and select the target **Project** and **Environment** (`production`, `staging`, `development`).
4. Copy the API Key (`sol9x_live_...` or `sol9x_test_...`).

### Step 2: Configure Environment Variables
In your service `.env` or secrets manager:
```env
SOL9X_LOGGING_API_KEY="sol9x_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxx"
SOL9X_LOGGING_URL="https://api.logger.sol9x.in/api/v1/logs"
SOL9X_LOGGING_BATCH_URL="https://api.logger.sol9x.in/api/v1/logs/batch"
```

### Step 3: Test with cURL

#### A. Single Log Test
```bash
curl -X POST https://api.logger.sol9x.in/api/v1/logs \
  -H "Content-Type: application/json" \
  -H "x-api-key: sol9x_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxx" \
  -d '{
    "service": "billing-service",
    "level": "INFO",
    "environment": "production",
    "message": "Invoice #4812 created successfully",
    "metadata": {
      "customerId": "cust_9821",
      "amount": 299.99
    }
  }'
```

#### B. Batch Log Test
```bash
curl -X POST https://api.logger.sol9x.in/api/v1/logs/batch \
  -H "Content-Type: application/json" \
  -H "x-api-key: sol9x_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxx" \
  -d '{
    "logs": [
      {
        "service": "order-service",
        "level": "INFO",
        "message": "Cart checked out",
        "metadata": { "cartId": "c_123" }
      },
      {
        "service": "order-service",
        "level": "WARN",
        "message": "Stock running low for SKU #4910",
        "metadata": { "sku": "4910", "remaining": 2 }
      }
    ]
  }'
```

---

## 🧭 Ingestion Strategies Comparison

Depending on your application's architecture and traffic volume, choose the ingestion approach that fits your service best:

| Ingestion Strategy | Network Cost | Latency Impact | Loss Risk on Crash | When to Use |
| :--- | :--- | :--- | :--- | :--- |
| **1. Single Log (Direct HTTP)** | 1 HTTP call per log | Zero if async/unawaited; minor network I/O | None (dispatched immediately) | Low-volume apps, critical real-time alerts (`FATAL`/`ERROR`), serverless functions (AWS Lambda, Google Cloud Functions) |
| **2. Direct Batch API** | 1 HTTP call per batch | Extremely low | None | Cron jobs, scheduled pipelines, bulk migration scripts, log forwarders (Fluent Bit / Vector) |
| **3. Client-Side Time & Size Buffer** *(Recommended)* | 1 HTTP call per 50 logs or 500ms | Zero runtime impact; minimal network sockets | Minimal (flushed on `SIGTERM`/`SIGINT`) | High-traffic web APIs (Express, NestJS, Spring Boot, FastAPI, Go Gin), microservices, payment gateways |

---

## 📋 API Specifications

### 1. Single Log Ingestion API
- **Endpoint**: `POST /api/v1/logs`
- **Authentication**: Header `x-api-key: <YOUR_API_KEY>` (or `Authorization: Bearer <YOUR_API_KEY>`)
- **Content-Type**: `application/json`

#### Request Body Schema:
| Field | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `message` | `string` | **Yes** | Log summary message |
| `level` | `string` | No | `'DEBUG'` \| `'INFO'` \| `'WARN'` \| `'ERROR'` \| `'FATAL'`. Default: `'INFO'` |
| `service` | `string` | No | Service or component identifier (e.g. `billing-api`). Default: `'api'` |
| `environment` | `string` | No | Runtime environment (`'production'`, `'staging'`, `'development'`). Defaults to key's env |
| `source` | `string` | No | Log emitter source (`'backend'`, `'worker'`, `'frontend'`). Default: `'backend'` |
| `timestamp` | `string` | No | ISO-8601 UTC timestamp. Auto-populated by server if omitted |
| `requestId` | `string` | No | HTTP Request correlation ID |
| `traceId` | `string` | No | OpenTelemetry or distributed trace ID |
| `userId` | `string` | No | Authenticated user ID (if applicable) |
| `sessionId` | `string` | No | Client session ID |
| `errorType` | `string` | No | Name or class of the error (e.g. `'QueryTimeoutError'`) |
| `stackTrace` | `string` | No | Stack trace string |
| `httpMethod` | `string` | No | HTTP verb (e.g. `'GET'`, `'POST'`) |
| `endpoint` | `string` | No | API route (e.g. `'/api/v1/checkout'`) |
| `statusCode` | `number` | No | HTTP response code (e.g. `200`, `500`) |
| `duration` | `number` | No | Execution duration in milliseconds |
| `applicationVersion`| `string` | No | Deployed application version or commit SHA |
| `device` / `os` / `browser` | `string` | No | Client device/runtime details |
| `metadata` | `object` | No | Arbitrary JSON object containing contextual key-value data |

#### Response:
```json
// Status: 202 Accepted
{
  "success": true,
  "message": "Log event accepted and enqueued.",
  "data": {
    "eventId": "log_a341b52f-e8b2-4d2c-a212-04981adbf822",
    "projectId": "proj_12345",
    "environment": "production",
    "status": "queued",
    "receivedAt": "2026-10-12T06:15:30.123Z"
  }
}
```

---

### 2. Batch Log Ingestion API
- **Endpoint**: `POST /api/v1/logs/batch`
- **Authentication**: Header `x-api-key: <YOUR_API_KEY>`
- **Content-Type**: `application/json`
- **Batch Size Limit**: **1 to 100** log items per request.

#### Request Body Schema:
```json
{
  "logs": [
    {
      "service": "auth-service",
      "level": "INFO",
      "message": "User login succeeded",
      "userId": "user_981",
      "metadata": { "ip": "203.0.113.19", "authProvider": "google" }
    },
    {
      "service": "auth-service",
      "level": "WARN",
      "message": "MFA prompt throttled",
      "userId": "user_981",
      "metadata": { "attempts": 3 }
    }
  ]
}
```

#### Response:
```json
// Status: 202 Accepted
{
  "success": true,
  "message": "2 log events accepted and enqueued.",
  "data": {
    "total": 2,
    "eventIds": [
      "log_11fa7a41-3829-4d6b-9c6f-65231c5d9821",
      "log_88ea210b-8192-41cc-b223-91823abce128"
    ],
    "projectId": "proj_12345",
    "status": "queued"
  }
}
```

---

## ⏱️ Buffered Batch Logging Architecture (Time Buffer & Size Trigger)

For high-throughput systems, issuing an HTTP request for every single log message consumes unnecessary network sockets, CPU, and TLS handshakes.

The **In-Memory Time & Size Buffered Batcher** pattern solves this:

```
 Application Code (e.g. logger.info(), logger.error())
        │
        ▼
 ┌─────────────────────────────────────────────────────────┐
 │               In-Memory Ring Buffer                     │
 │          [ Log 1, Log 2, Log 3, ... Log N ]             │
 └────────────────────────────┬────────────────────────────┘
                              │
               Trigger 1: Size reaches 50 logs
                             OR
               Trigger 2: Timer expires (e.g. every 500ms)
                             OR
               Trigger 3: Process Shutdown (SIGTERM / SIGINT)
                              │
                              ▼
 ┌─────────────────────────────────────────────────────────┐
 │               Background Batch Flusher                  │
 │      POST https://api.logger.sol9x.in/api/v1/logs/batch │
 │      Headers: x-api-key: "sol9x_live_..."               │
 │      Payload: { "logs": [ ... up to 100 logs ... ] }    │
 └────────────────────────────┬────────────────────────────┘
                              │ (On Network / 5xx Failure)
                              ▼
         Fallback to stdout & Local Console Warning
```

### Key Buffering Rules:
1. **Time Buffer (Flush Interval)**: A recurring timer (e.g. `500ms` or `1000ms`) flushes any pending logs even during low-traffic periods so logs show up on the dashboard promptly.
2. **Size Buffer (Batch Size Threshold)**: When the buffer reaches the threshold (e.g. `50` logs, max `100`), it triggers a flush immediately without waiting for the timer.
3. **Graceful Shutdown**: The logger listens to process exit signals (`SIGTERM`, `SIGINT`, `beforeExit`) to flush all remaining buffered logs before the application container stops.
4. **Buffer Limit & Fail-Safe**: A cap on buffer capacity (e.g. `5,000` logs) prevents memory leaks if the logging server is temporarily unreachable.

---

## 💻 Multi-Language Code Examples

### 1. Node.js / TypeScript

#### Approach A: Production Buffered Batch Logger with Time Buffer (Recommended)
Save this as `src/utils/sol9xLogger.ts`:

```typescript
import os from 'os';

export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'FATAL';

export interface Sol9xLogPayload {
  level: LogLevel;
  message: string;
  service?: string;
  environment?: string;
  source?: string;
  requestId?: string;
  traceId?: string;
  userId?: string;
  errorType?: string;
  stackTrace?: string;
  httpMethod?: string;
  endpoint?: string;
  statusCode?: number;
  duration?: number;
  metadata?: Record<string, any>;
  timestamp?: string;
}

export interface Sol9xLoggerOptions {
  apiKey?: string;
  batchEndpoint?: string;
  service?: string;
  environment?: string;
  batchSize?: number;       // Trigger flush when buffer reaches this count (default: 50, max: 100)
  flushIntervalMs?: number; // Trigger flush every X milliseconds (default: 500ms)
  echoToConsole?: boolean;  // Print to local console (default: true in dev)
}

export class Sol9xLogger {
  private readonly apiKey: string;
  private readonly batchEndpoint: string;
  private readonly service: string;
  private readonly environment: string;
  private readonly batchSize: number;
  private readonly flushIntervalMs: number;
  private readonly echoToConsole: boolean;

  private buffer: Sol9xLogPayload[] = [];
  private timer: NodeJS.Timeout | null = null;
  private isFlushing = false;
  private isShuttingDown = false;
  private readonly hostname = os.hostname();
  private readonly pid = process.pid;

  constructor(options: Sol9xLoggerOptions = {}) {
    this.apiKey = options.apiKey || process.env.SOL9X_LOGGING_API_KEY || '';
    this.batchEndpoint =
      options.batchEndpoint ||
      process.env.SOL9X_LOGGING_BATCH_URL ||
      'https://api.logger.sol9x.in/api/v1/logs/batch';
    this.service = options.service || process.env.SERVICE_NAME || 'api';
    this.environment = options.environment || process.env.NODE_ENV || 'production';
    this.batchSize = Math.min(options.batchSize || 50, 100);
    this.flushIntervalMs = options.flushIntervalMs || 500;
    this.echoToConsole = options.echoToConsole ?? (process.env.NODE_ENV !== 'production');

    this.startTimer();
    this.registerShutdownHooks();
  }

  public log(payload: Sol9xLogPayload): void {
    const item: Sol9xLogPayload = {
      service: payload.service || this.service,
      environment: payload.environment || this.environment,
      source: payload.source || 'backend',
      timestamp: payload.timestamp || new Date().toISOString(),
      metadata: {
        ...(payload.metadata || {}),
        hostname: this.hostname,
        pid: this.pid,
      },
      ...payload,
    };

    if (this.echoToConsole) {
      const fn = item.level === 'ERROR' || item.level === 'FATAL' ? console.error : console.log;
      fn(`[${item.timestamp}] [${item.level}] [${item.service}] ${item.message}`, item.metadata);
    }

    // Protect against unbounded memory growth during persistent outages
    if (this.buffer.length >= 5000) {
      this.buffer.shift(); // Drop oldest
    }

    this.buffer.push(item);

    // Flush immediately if size threshold reached
    if (this.buffer.length >= this.batchSize) {
      this.flush();
    }
  }

  public info(message: string, metadata?: Record<string, any>): void {
    this.log({ level: 'INFO', message, metadata });
  }

  public warn(message: string, metadata?: Record<string, any>): void {
    this.log({ level: 'WARN', message, metadata });
  }

  public error(message: string, error?: Error | any, metadata?: Record<string, any>): void {
    this.log({
      level: 'ERROR',
      message,
      errorType: error?.name,
      stackTrace: error?.stack,
      metadata: { ...(metadata || {}), ...(error && !error.stack ? { rawError: error } : {}) },
    });
  }

  public fatal(message: string, error?: Error | any, metadata?: Record<string, any>): void {
    this.log({
      level: 'FATAL',
      message,
      errorType: error?.name,
      stackTrace: error?.stack,
      metadata,
    });
  }

  public async flush(): Promise<void> {
    if (this.isFlushing || this.buffer.length === 0 || !this.apiKey) return;
    this.isFlushing = true;

    // Drain up to 100 items for this batch request
    const batch = this.buffer.splice(0, this.batchSize);

    try {
      const response = await fetch(this.batchEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
        },
        body: JSON.stringify({ logs: batch }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`⚠️ [Sol9xLogger] Ingest HTTP ${response.status}: ${errorText}`);
      }
    } catch (err: any) {
      // Re-queue items if service temporarily down and process isn't exiting
      if (!this.isShuttingDown && this.buffer.length < 4000) {
        this.buffer.unshift(...batch);
      }
      console.error('⚠️ [Sol9xLogger] Dispatch failed:', err.message);
    } finally {
      this.isFlushing = false;
      // If there are still items remaining in buffer, flush again
      if (this.buffer.length >= this.batchSize) {
        this.flush();
      }
    }
  }

  private startTimer(): void {
    this.timer = setInterval(() => {
      this.flush();
    }, this.flushIntervalMs);

    if (this.timer.unref) {
      this.timer.unref(); // Allow Node.js process to exit cleanly without keeping event loop alive
    }
  }

  private registerShutdownHooks(): void {
    const handleShutdown = async (signal: string) => {
      if (this.isShuttingDown) return;
      this.isShuttingDown = true;
      if (this.timer) clearInterval(this.timer);
      console.log(`[Sol9xLogger] Flushing remaining ${this.buffer.length} logs on ${signal}...`);
      await this.flush();
    };

    process.once('beforeExit', () => handleShutdown('beforeExit'));
    process.once('SIGINT', () => handleShutdown('SIGINT'));
    process.once('SIGTERM', () => handleShutdown('SIGTERM'));
  }
}

// Global Singleton Export
export const logger = new Sol9xLogger();
```

**Usage in your controllers/services:**
```typescript
import { logger } from './utils/sol9xLogger';

// Information log with metadata
logger.info('User successfully completed checkout', {
  orderId: 'ord_9182',
  amount: 149.99,
  currency: 'USD',
});

// Error log with error stack
try {
  await chargeCard();
} catch (err) {
  logger.error('Payment gateway rejected transaction', err, { customerId: 'cust_44' });
}
```

---

#### Approach B: Lightweight Single Log (Direct Fire-and-Forget)
For simple microservices or short-lived scripts:

```typescript
const LOG_URL = process.env.SOL9X_LOGGING_URL || 'https://api.logger.sol9x.in/api/v1/logs';
const API_KEY = process.env.SOL9X_LOGGING_API_KEY || '';

export async function sendLog(level: 'INFO' | 'WARN' | 'ERROR', message: string, metadata?: any) {
  fetch(LOG_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
    },
    body: JSON.stringify({
      service: 'payment-service',
      level,
      message,
      metadata,
    }),
  }).catch((err) => console.error('Failed to ship log:', err.message));
}
```

---

### 2. Python (FastAPI / Django / Flask / Celery)

#### Buffered Batch Logger with Background Thread & Time Buffer
Save as `sol9x_logger.py`:

```python
import os
import time
import atexit
import threading
import requests
from queue import Queue, Empty

class Sol9xLogger:
    def __init__(
        self,
        api_key: str = None,
        batch_url: str = None,
        service: str = "api",
        environment: str = None,
        batch_size: int = 50,
        flush_interval_sec: float = 0.5
    ):
        self.api_key = api_key or os.getenv("SOL9X_LOGGING_API_KEY", "")
        self.batch_url = batch_url or os.getenv("SOL9X_LOGGING_BATCH_URL", "https://api.logger.sol9x.in/api/v1/logs/batch")
        self.service = service
        self.environment = environment or os.getenv("ENV", "production")
        self.batch_size = min(batch_size, 100)
        self.flush_interval_sec = flush_interval_sec

        self.queue = Queue(maxsize=5000)
        self.is_running = True

        # Background daemon thread for time-buffered flushing
        self.worker_thread = threading.Thread(target=self._worker_loop, daemon=True)
        self.worker_thread.start()

        # Flush on process exit
        atexit.register(self.shutdown)

    def log(self, level: str, message: str, metadata: dict = None, stacktrace: str = None, **kwargs):
        item = {
            "service": self.service,
            "level": level.upper(),
            "environment": self.environment,
            "message": message,
            "stackTrace": stacktrace,
            "metadata": metadata or {},
            **kwargs
        }
        try:
            self.queue.put_nowait(item)
        except Exception:
            # Queue full, drop or print warning
            pass

    def info(self, message: str, metadata: dict = None, **kwargs):
        self.log("INFO", message, metadata, **kwargs)

    def error(self, message: str, exc: Exception = None, metadata: dict = None, **kwargs):
        import traceback
        stacktrace = "".join(traceback.format_exception(type(exc), exc, exc.__traceback__)) if exc else None
        self.log("ERROR", message, metadata, stacktrace=stacktrace, **kwargs)

    def _flush_batch(self, batch):
        if not batch or not self.api_key:
            return
        try:
            requests.post(
                self.batch_url,
                json={"logs": batch},
                headers={"x-api-key": self.api_key, "Content-Type": "application/json"},
                timeout=3.0
            )
        except Exception as e:
            print(f"⚠️ [Sol9xLogger] Batch dispatch failed: {e}")

    def _worker_loop(self):
        batch = []
        last_flush = time.time()

        while self.is_running:
            try:
                # Wait up to 100ms for new logs
                item = self.queue.get(timeout=0.1)
                batch.append(item)
                self.queue.task_done()
            except Empty:
                pass

            now = time.time()
            # Flush on size threshold OR time buffer elapsed
            if len(batch) >= self.batch_size or (batch and (now - last_flush) >= self.flush_interval_sec):
                self._flush_batch(batch)
                batch = []
                last_flush = now

        # Flush remaining upon thread exit
        if batch:
            self._flush_batch(batch)

    def shutdown(self):
        self.is_running = False
        remaining = []
        while not self.queue.empty():
            try:
                remaining.append(self.queue.get_nowait())
            except Empty:
                break
        if remaining:
            self._flush_batch(remaining)

# Global Instance
logger = Sol9xLogger()
```

**Usage:**
```python
from sol9x_logger import logger

logger.info("Order processed successfully", metadata={"order_id": "ORD-1234", "total": 99.50})

try:
    1 / 0
except Exception as e:
    logger.error("Division failed in computation worker", exc=e, metadata={"worker_id": "w1"})
```

---

### 3. Go (Golang)

#### High-Performance Channel-Based Buffered Batcher
```go
package logger

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"sync"
	"time"
)

type LogEvent struct {
	Service     string                 `json:"service"`
	Level       string                 `json:"level"`
	Environment string                 `json:"environment,omitempty"`
	Message     string                 `json:"message"`
	Metadata    map[string]interface{} `json:"metadata,omitempty"`
	StackTrace  string                 `json:"stackTrace,omitempty"`
}

type BatchRequest struct {
	Logs []LogEvent `json:"logs"`
}

type BufferedLogger struct {
	apiKey        string
	batchURL      string
	service       string
	env           string
	batchSize     int
	flushInterval time.Duration
	ch            chan LogEvent
	httpClient    *http.Client
	wg            sync.WaitGroup
	cancel        context.CancelFunc
}

func NewBufferedLogger() *BufferedLogger {
	apiKey := os.Getenv("SOL9X_LOGGING_API_KEY")
	url := os.Getenv("SOL9X_LOGGING_BATCH_URL")
	if url == "" {
		url = "https://api.logger.sol9x.in/api/v1/logs/batch"
	}

	ctx, cancel := context.WithCancel(context.Background())
	l := &BufferedLogger{
		apiKey:        apiKey,
		batchURL:      url,
		service:       "order-service-go",
		env:           os.Getenv("APP_ENV"),
		batchSize:     50,
		flushInterval: 500 * time.Millisecond,
		ch:            make(chan LogEvent, 2000),
		httpClient:    &http.Client{Timeout: 3 * time.Second},
		cancel:        cancel,
	}

	l.wg.Add(1)
	go l.worker(ctx)
	return l
}

func (l *BufferedLogger) Log(level, message string, meta map[string]interface{}) {
	event := LogEvent{
		Service:     l.service,
		Level:       level,
		Environment: l.env,
		Message:     message,
		Metadata:    meta,
	}
	select {
	case l.ch <- event:
	default:
		// Drop log if buffer channel full to avoid blocking business logic
	}
}

func (l *BufferedLogger) worker(ctx context.Context) {
	defer l.wg.Done()
	ticker := time.NewTicker(l.flushInterval)
	defer ticker.Stop()

	batch := make([]LogEvent, 0, l.batchSize)

	for {
		select {
		case item := <-l.ch:
			batch = append(batch, item)
			if len(batch) >= l.batchSize {
				l.flush(batch)
				batch = make([]LogEvent, 0, l.batchSize)
			}
		case <-ticker.C:
			if len(batch) > 0 {
				l.flush(batch)
				batch = make([]LogEvent, 0, l.batchSize)
			}
		case <-ctx.Done():
			// Drain remaining logs
			for {
				select {
				case item := <-l.ch:
					batch = append(batch, item)
				default:
					if len(batch) > 0 {
						l.flush(batch)
					}
					return
				}
			}
		}
	}
}

func (l *BufferedLogger) flush(batch []LogEvent) {
	if len(batch) == 0 || l.apiKey == "" {
		return
	}
	body, err := json.Marshal(BatchRequest{Logs: batch})
	if err != nil {
		return
	}

	req, err := http.NewRequest("POST", l.batchURL, bytes.NewBuffer(body))
	if err != nil {
		return
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-api-key", l.apiKey)

	resp, err := l.httpClient.Do(req)
	if err == nil {
		resp.Body.Close()
	}
}

func (l *BufferedLogger) Close() {
	l.cancel()
	l.wg.Wait()
}
```

---

### 4. Java / Spring Boot

#### Scheduled In-Memory Batch Flusher
```java
package com.sol9x.logging;

import org.springframework.http.*;
import org.springframework.web.client.RestTemplate;
import java.util.*;
import java.util.concurrent.*;

public class Sol9xBatchLogger {
    private static final String BATCH_URL = Optional.ofNullable(System.getenv("SOL9X_LOGGING_BATCH_URL"))
        .orElse("https://api.logger.sol9x.in/api/v1/logs/batch");
    private static final String API_KEY = System.getenv("SOL9X_LOGGING_API_KEY");
    private static final int BATCH_SIZE = 50;

    private static final Queue<Map<String, Object>> buffer = new ConcurrentLinkedQueue<>();
    private static final RestTemplate restTemplate = new RestTemplate();
    private static final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor();

    static {
        // Run flusher every 500 milliseconds (Time buffer)
        scheduler.scheduleWithFixedDelay(Sol9xBatchLogger::flush, 500, 500, TimeUnit.MILLISECONDS);

        // Hook into JVM shutdown
        Runtime.getRuntime().addShutdownHook(new Thread(Sol9xBatchLogger::flush));
    }

    public static void log(String level, String message, Map<String, Object> metadata) {
        Map<String, Object> item = new HashMap<>();
        item.put("service", "inventory-service");
        item.put("level", level.toUpperCase());
        item.put("message", message);
        item.put("metadata", metadata != null ? metadata : Collections.emptyMap());

        buffer.offer(item);

        if (buffer.size() >= BATCH_SIZE) {
            scheduler.execute(Sol9xBatchLogger::flush);
        }
    }

    public static synchronized void flush() {
        if (buffer.isEmpty() || API_KEY == null) return;

        List<Map<String, Object>> logsToSend = new ArrayList<>();
        while (!buffer.isEmpty() && logsToSend.size() < BATCH_SIZE) {
            Map<String, Object> item = buffer.poll();
            if (item != null) logsToSend.add(item);
        }

        if (logsToSend.isEmpty()) return;

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.set("x-api-key", API_KEY);

            Map<String, Object> payload = Collections.singletonMap("logs", logsToSend);
            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(payload, headers);

            restTemplate.postForEntity(BATCH_URL, entity, String.class);
        } catch (Exception e) {
            System.err.println("⚠️ [Sol9xBatchLogger] Flush failed: " + e.getMessage());
        }
    }
}
```

---

### 5. PHP / Laravel

#### Direct Single & Batch Dispatch
```php
<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;

class Sol9xLogger {
    private static function getBaseUrl(): string {
        return env('SOL9X_LOGGING_URL', 'https://api.logger.sol9x.in/api/v1/logs');
    }

    /** Single Log Dispatch */
    public static function log(string $level, string $message, array $metadata = []): void {
        $apiKey = env('SOL9X_LOGGING_API_KEY');
        if (!$apiKey) return;

        Http::async()
            ->withHeaders(['x-api-key' => $apiKey, 'Content-Type' => 'application/json'])
            ->timeout(2)
            ->post(self::getBaseUrl(), [
                'service' => config('app.name', 'laravel-app'),
                'level' => strtoupper($level),
                'environment' => config('app.env', 'production'),
                'message' => $message,
                'metadata' => $metadata,
            ]);
    }

    /** Batch Log Dispatch (up to 100 logs) */
    public static function logBatch(array $logs): void {
        $apiKey = env('SOL9X_LOGGING_API_KEY');
        if (!$apiKey || empty($logs)) return;

        $batchUrl = env('SOL9X_LOGGING_BATCH_URL', 'https://api.logger.sol9x.in/api/v1/logs/batch');

        Http::async()
            ->withHeaders(['x-api-key' => $apiKey, 'Content-Type' => 'application/json'])
            ->timeout(3)
            ->post($batchUrl, ['logs' => $logs]);
    }
}
```

---

### 6. Container Log Forwarders (Vector & Fluent Bit)

When running services inside Kubernetes or Docker containers, log shippers can collect stdout logs and batch them natively before sending to SOL9X:

#### **Vector (`vector.yaml`) with Batching**:
```yaml
sources:
  docker_logs:
    type: docker

sinks:
  sol9x_batch_sink:
    type: http
    inputs: ["docker_logs"]
    uri: "https://api.logger.sol9x.in/api/v1/logs/batch"
    method: "post"
    headers:
      x-api-key: "${SOL9X_LOGGING_API_KEY}"
      Content-Type: "application/json"
    encoding:
      codec: "json"
    batch:
      max_events: 50        # Flush when 50 logs accumulated
      timeout_secs: 1       # Flush every 1 second (Time buffer)
```

#### **Fluent Bit (`fluent-bit.conf`)**:
```ini
[OUTPUT]
    Name          http
    Match         *
    Host          api.logger.sol9x.in
    Port          443
    URI           /api/v1/logs/batch
    Header        x-api-key sol9x_live_xxxxxxxxxxxxxxxx
    Format        json
    tls           On
    Buffer_Send_Chunks On
```

---

## 🛡️ Best Practices & Production Guidelines

1. **Keep Batch Sizes Reasonable**:
   - The maximum batch limit is **100 events** per HTTP request. We recommend batches of **25 to 50** items for ideal latency/throughput balance.
2. **Buffer Flush Interval**:
   - Set flush interval timers between **200ms and 1000ms**. Shorter intervals ensure near real-time observability; longer intervals reduce HTTP requests.
3. **Never Block Core Request Flows**:
   - In single log mode, execute HTTP dispatches asynchronously (unawaited promise, background goroutine, daemon thread) so your user-facing requests complete without delay.
4. **Sanitize Sensitive Data (PII / Secrets)**:
   - Scrub passwords, tokens, API keys, and payment credentials prior to passing them into `metadata`.
5. **Use Structured Metadata Over String Concatenation**:
   - ❌ Bad: `logger.info("Order 123 completed for user 456 amount 99")`
   - ✅ Good: `logger.info("Order completed", { orderId: "123", userId: "456", amount: 99.0 })`
   - Structured metadata enables fast key/value filtering and indexing in the SOL9X dashboard.