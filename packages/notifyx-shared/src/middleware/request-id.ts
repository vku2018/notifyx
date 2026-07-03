import { randomUUID } from "node:crypto";
import type { IncomingHttpHeaders } from "node:http";
import { getRequestId, runWithTelemetryContext } from "../telemetry.js";

export const REQUEST_ID_HEADER = "x-request-id";
export const CORRELATION_ID_HEADER = "x-correlation-id";

export interface RequestIdRequest {
  headers: IncomingHttpHeaders;
  get?: (name: string) => string | undefined;
  requestId?: string;
}

export interface RequestIdResponse {
  setHeader: (name: string, value: string) => void;
}

export type RequestIdNext = () => void;

export const createRequestId = (): string => randomUUID();

const readHeader = (headers: IncomingHttpHeaders, name: string): string | undefined => {
  const lowerName = name.toLowerCase();
  const value = headers[lowerName] ?? Object.entries(headers).find(([key]) => key.toLowerCase() === lowerName)?.[1];
  if (Array.isArray(value)) return value[0];
  return value;
};

export const getRequestIdFromHeaders = (headers: IncomingHttpHeaders): string | undefined => {
  return readHeader(headers, REQUEST_ID_HEADER);
};

export const withRequestIdHeader = (
  headers: Record<string, string> = {},
  requestId = getRequestId(),
): Record<string, string> => {
  if (!requestId) return headers;
  return { ...headers, [REQUEST_ID_HEADER]: requestId };
};

export const requestIdMiddleware = (req: RequestIdRequest, res: RequestIdResponse, next: RequestIdNext): void => {
  const requestId = req.get?.(REQUEST_ID_HEADER) ?? getRequestIdFromHeaders(req.headers) ?? createRequestId();
  const correlationId =
    req.get?.(CORRELATION_ID_HEADER) ?? readHeader(req.headers, CORRELATION_ID_HEADER) ?? requestId;

  req.requestId = requestId;
  req.headers[REQUEST_ID_HEADER] = requestId;
  req.headers[CORRELATION_ID_HEADER] = correlationId;

  res.setHeader("X-Request-Id", requestId);
  res.setHeader("X-Correlation-Id", correlationId);

  runWithTelemetryContext({ correlationId, requestId }, next);
};
