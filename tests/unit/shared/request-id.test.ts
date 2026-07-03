import { describe, expect, it } from "vitest";
import {
  CORRELATION_ID_HEADER,
  REQUEST_ID_HEADER,
  getCorrelationId,
  getRequestId,
  requestIdMiddleware,
  withRequestIdHeader,
} from "../../../packages/notifyx-shared/src/index.js";

const uuidV4Pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type TestRequest = {
  headers: Record<string, string>;
  get: (name: string) => string | undefined;
  requestId?: string;
};

const createRequest = (headers: Record<string, string> = {}): TestRequest => ({
  headers,
  get(name: string) {
    return headers[name.toLowerCase()];
  },
});

const createResponse = () => {
  const headers: Record<string, string> = {};
  return {
    headers,
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
    },
  };
};

describe("requestIdMiddleware", () => {
  it("generates a UUID v4 request ID when the header is missing", () => {
    const req = createRequest();
    const res = createResponse();
    let contextRequestId: string | undefined;

    requestIdMiddleware(req, res, () => {
      contextRequestId = getRequestId();
    });

    expect(req.headers[REQUEST_ID_HEADER]).toMatch(uuidV4Pattern);
    expect(req.requestId).toBe(req.headers[REQUEST_ID_HEADER]);
    expect(res.headers[REQUEST_ID_HEADER]).toBe(req.headers[REQUEST_ID_HEADER]);
    expect(res.headers[CORRELATION_ID_HEADER]).toBe(req.headers[REQUEST_ID_HEADER]);
    expect(contextRequestId).toBe(req.headers[REQUEST_ID_HEADER]);
  });

  it("reuses an incoming request ID and preserves an incoming correlation ID", () => {
    const req = createRequest({
      [REQUEST_ID_HEADER]: "11111111-1111-4111-8111-111111111111",
      [CORRELATION_ID_HEADER]: "corr-existing",
    });
    const res = createResponse();
    let contextRequestId: string | undefined;
    let contextCorrelationId: string | undefined;

    requestIdMiddleware(req, res, () => {
      contextRequestId = getRequestId();
      contextCorrelationId = getCorrelationId();
    });

    expect(req.requestId).toBe("11111111-1111-4111-8111-111111111111");
    expect(req.headers[REQUEST_ID_HEADER]).toBe("11111111-1111-4111-8111-111111111111");
    expect(req.headers[CORRELATION_ID_HEADER]).toBe("corr-existing");
    expect(res.headers[REQUEST_ID_HEADER]).toBe("11111111-1111-4111-8111-111111111111");
    expect(res.headers[CORRELATION_ID_HEADER]).toBe("corr-existing");
    expect(contextRequestId).toBe("11111111-1111-4111-8111-111111111111");
    expect(contextCorrelationId).toBe("corr-existing");
  });

  it("adds the active request ID to outgoing headers", () => {
    const req = createRequest({ [REQUEST_ID_HEADER]: "22222222-2222-4222-8222-222222222222" });
    const res = createResponse();
    let outgoingHeaders: Record<string, string> = {};

    requestIdMiddleware(req, res, () => {
      outgoingHeaders = withRequestIdHeader({ "Content-Type": "application/json" });
    });

    expect(outgoingHeaders).toEqual({
      "Content-Type": "application/json",
      [REQUEST_ID_HEADER]: "22222222-2222-4222-8222-222222222222",
    });
  });
});
