import { createHash } from 'node:crypto';

/** The caller's trace from a W3C traceparent header */
export interface TraceContext {
  traceId: string;
  parentSpanId: string;
  sampled: boolean;
}

/** What is logged about an X-Request-Id that was sent but not used */
export interface RejectedRequestId {
  /** The value, escaped (control characters, quotes) and cut to REPORTED_LENGTH characters */
  rejectedRequestId: string;
  /** Length of the whole value */
  rejectedRequestIdLength: number;
  /** SHA-256 of the whole value: finds the same value in other requests even when it is cut */
  rejectedRequestIdSha256: string;
}

/**
 * Request ids and traces from the caller (a gateway, proxy or client), for the request's log lines.
 */
export class RequestCorrelation {
  /** Ids used as they are: short, and only characters that are safe in logs, headers and urls */
  public static readonly REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

  public static readonly REPORTED_LENGTH = 256;

  /**
   * The X-Request-Id header when it is safe to use as the request's id (one value, REQUEST_ID_PATTERN).
   * Node joins repeated headers with ", ", so a repeated X-Request-Id is not used either.
   * @param header
   */
  public static requestId(
    header: string | string[] | undefined,
  ): string | null {
    return typeof header === 'string' &&
      RequestCorrelation.REQUEST_ID_PATTERN.test(header)
      ? header
      : null;
  }

  /**
   * A report of an X-Request-Id that was sent but is not used, or null
   * @param header
   */
  public static rejected(
    header: string | string[] | undefined,
  ): RejectedRequestId | null {
    if (header === undefined || RequestCorrelation.requestId(header)) {
      return null;
    }

    const value = Array.isArray(header) ? header.join(', ') : header;
    return {
      rejectedRequestId: JSON.stringify(
        value.slice(0, RequestCorrelation.REPORTED_LENGTH),
      ).slice(1, -1),
      rejectedRequestIdLength: value.length,
      rejectedRequestIdSha256: createHash('sha256').update(value).digest('hex'),
    };
  }

  /**
   * The caller's trace from a W3C traceparent header (version 00: `00-<trace id>-<parent id>-<flags>`), or
   * null when it is missing or invalid (all-zero ids are invalid)
   * @param header
   */
  public static traceContext(
    header: string | string[] | undefined,
  ): TraceContext | null {
    const match =
      typeof header === 'string'
        ? /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/.exec(header.trim())
        : null;
    if (!match || /^0+$/.test(match[1]) || /^0+$/.test(match[2])) {
      return null;
    }

    return {
      traceId: match[1],
      parentSpanId: match[2],
      sampled: (parseInt(match[3], 16) & 1) === 1,
    };
  }
}
