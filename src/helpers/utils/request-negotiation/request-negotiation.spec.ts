import { IncomingMessage } from 'node:http';
import { Socket } from 'node:net';
import { RequestNegotiation } from './request-negotiation';

const requestWith = (headers: Record<string, string>): IncomingMessage => {
  const request = new IncomingMessage(new Socket());
  request.headers = headers;
  return request;
};

describe('RequestNegotiation', () => {
  describe('accepts', () => {
    const types = ['html', 'text', 'json'];

    it('should return json for an application/json Accept header', () => {
      expect(
        RequestNegotiation.accepts(
          requestWith({ accept: 'application/json' }),
          types,
        ),
      ).toEqual('json');
    });

    it('should return html for a browser Accept header', () => {
      expect(
        RequestNegotiation.accepts(
          requestWith({
            accept:
              'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          }),
          types,
        ),
      ).toEqual('html');
    });

    it('should return the first type when there is no Accept header', () => {
      expect(RequestNegotiation.accepts(requestWith({}), types)).toEqual(
        'html',
      );
    });

    it('should return the first type for */*', () => {
      expect(
        RequestNegotiation.accepts(requestWith({ accept: '*/*' }), types),
      ).toEqual('html');
    });

    it('should return false when nothing matches', () => {
      expect(
        RequestNegotiation.accepts(requestWith({ accept: 'image/png' }), types),
      ).toEqual(false);
    });
  });

  describe('isXhr', () => {
    it('should be true for X-Requested-With: XMLHttpRequest in any case', () => {
      expect(
        RequestNegotiation.isXhr(
          requestWith({ 'x-requested-with': 'xmlhttprequest' }),
        ),
      ).toEqual(true);
    });

    it('should be false without the header', () => {
      expect(RequestNegotiation.isXhr(requestWith({}))).toEqual(false);
    });

    it('should be false for other values', () => {
      expect(
        RequestNegotiation.isXhr(requestWith({ 'x-requested-with': 'fetch' })),
      ).toEqual(false);
    });
  });
});
