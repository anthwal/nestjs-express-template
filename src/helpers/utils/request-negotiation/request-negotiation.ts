import accepts from 'accepts';
import type { IncomingMessage } from 'node:http';

/**
 * Content negotiation helpers for the Node adapter, which does not provide
 * Express' `req.accepts()` and `req.xhr`. Both keep Express' exact semantics:
 * `accepts()` uses the same `accepts` package Express 5 used internally.
 */
export class RequestNegotiation {
  /**
   * Equivalent of Express `req.accepts(types)`: the best match for the request's
   * Accept header, in the given order of preference, or `false` if none match.
   * @param request
   * @param types
   */
  public static accepts(
    request: IncomingMessage,
    types: string[],
  ): string | false {
    const match = accepts(request).type(types);
    // accepts returns an array only when called without types (the whole Accept list).
    return Array.isArray(match) ? (match[0] ?? false) : match;
  }

  /**
   * Equivalent of Express `req.xhr`: true when the X-Requested-With header is XMLHttpRequest.
   * @param request
   */
  public static isXhr(request: IncomingMessage): boolean {
    const requestedWith = request.headers['x-requested-with'];
    return (
      typeof requestedWith === 'string' &&
      requestedWith.toLowerCase() === 'xmlhttprequest'
    );
  }
}
