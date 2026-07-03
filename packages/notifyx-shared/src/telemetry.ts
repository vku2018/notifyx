import { AsyncLocalStorage } from "node:async_hooks";

export interface TelemetryContext {
  correlationId?: string;
  requestId?: string;
}

export interface LogPayload {
  message: string;
  level: "info" | "warn" | "error" | "debug";
  timestamp: string;
  service: string;
  correlationId?: string;
  requestId?: string;
  error?: string;
  [key: string]: unknown;
}

const telemetryStorage = new AsyncLocalStorage<TelemetryContext>();

export const runWithTelemetryContext = <T>(context: TelemetryContext, callback: () => T): T => {
  return telemetryStorage.run(context, callback);
};

export const runWithCorrelation = <T>(correlationId: string, callback: () => T): T => {
  const current = telemetryStorage.getStore();
  return runWithTelemetryContext({ correlationId, requestId: current?.requestId ?? correlationId }, callback);
};

export const runWithRequestId = <T>(requestId: string, callback: () => T): T => {
  const current = telemetryStorage.getStore();
  return runWithTelemetryContext({ correlationId: current?.correlationId ?? requestId, requestId }, callback);
};

export const getCorrelationId = (): string | undefined => {
  return telemetryStorage.getStore()?.correlationId;
};

export const getRequestId = (): string | undefined => {
  return telemetryStorage.getStore()?.requestId;
};

export const createLogger = (serviceName: string) => {
  const log = (level: LogPayload["level"], message: string, context?: Record<string, unknown>) => {
    const telemetry = telemetryStorage.getStore();
    const payload: LogPayload = {
      message,
      level,
      timestamp: new Date().toISOString(),
      service: serviceName,
      correlationId: telemetry?.correlationId,
      requestId: telemetry?.requestId,
      ...context,
    };
    
    if (context?.error instanceof Error) {
      payload.error = context.error.stack ?? context.error.message;
    }

    if (process.env.NODE_ENV !== "test") {
      process.stdout.write(JSON.stringify(payload) + "\n");
    }
  };

  return {
    info: (msg: string, ctx?: Record<string, unknown>) => log("info", msg, ctx),
    warn: (msg: string, ctx?: Record<string, unknown>) => log("warn", msg, ctx),
    error: (msg: string, ctx?: Record<string, unknown>) => log("error", msg, ctx),
    debug: (msg: string, ctx?: Record<string, unknown>) => log("debug", msg, ctx),
  };
};

export const generateTraceId = (): string => {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
};

