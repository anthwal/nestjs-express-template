import { createHash } from 'node:crypto';
import { RequestCorrelation } from './request-correlation';

describe('RequestCorrelation', () => {
  it.each([
    'client-abc-123',
    '01a2268f-4d8e-75fe-bd08-7d54854f89ea',
    'gw:req.42_x',
    'a'.repeat(128),
  ])('should use the X-Request-Id %s', (header) => {
    expect(RequestCorrelation.requestId(header)).toEqual(header);
    expect(RequestCorrelation.rejected(header)).toBeNull();
  });

  it('should use nothing and report nothing without an X-Request-Id', () => {
    expect(RequestCorrelation.requestId(undefined)).toBeNull();
    expect(RequestCorrelation.rejected(undefined)).toBeNull();
  });

  it.each([
    ['a quote and braces', 'abc" {"level":"error"'],
    ['spaces', 'two words'],
    ['a newline', 'abc\nfake line'],
    ['129 characters', 'a'.repeat(129)],
    ['repeated headers joined by Node', 'one, two'],
    ['an empty value', ''],
  ])('should not use an X-Request-Id with %s, and report it', (_, header) => {
    expect(RequestCorrelation.requestId(header)).toBeNull();
    expect(RequestCorrelation.rejected(header)).toEqual({
      rejectedRequestId: expect.any(String),
      rejectedRequestIdLength: header.length,
      rejectedRequestIdSha256: createHash('sha256')
        .update(header)
        .digest('hex'),
    });
  });

  it('should report a rejected value escaped, so it cannot break a log line', () => {
    const report = RequestCorrelation.rejected('abc"\n{"level":"error"}');

    expect(report?.rejectedRequestId).toEqual(
      'abc\\"\\n{\\"level\\":\\"error\\"}',
    );
    expect(report?.rejectedRequestId).not.toContain('\n');
  });

  it('should cut a long rejected value to 256 characters, keeping the full length and hash', () => {
    const header = `${'a'.repeat(300)} `;
    const report = RequestCorrelation.rejected(header);

    expect(report?.rejectedRequestId).toHaveLength(256);
    expect(report?.rejectedRequestIdLength).toEqual(301);
    expect(report?.rejectedRequestIdSha256).toEqual(
      createHash('sha256').update(header).digest('hex'),
    );
  });

  it('should read a W3C traceparent', () => {
    expect(
      RequestCorrelation.traceContext(
        '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01',
      ),
    ).toEqual({
      traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
      parentSpanId: '00f067aa0ba902b7',
      sampled: true,
    });
  });

  it.each([
    ['missing', undefined],
    [
      'all-zero trace id',
      '00-00000000000000000000000000000000-00f067aa0ba902b7-01',
    ],
    [
      'all-zero parent id',
      '00-4bf92f3577b34da6a3ce929d0e0e4736-0000000000000000-01',
    ],
    [
      'another version',
      'ff-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01',
    ],
    [
      'upper-case hex',
      '00-4BF92F3577B34DA6A3CE929D0E0E4736-00F067AA0BA902B7-01',
    ],
    ['a short trace id', '00-4bf92f3577b34da6-00f067aa0ba902b7-01'],
    ['not a traceparent', 'garbage'],
  ])('should ignore a traceparent that is %s', (_, header) => {
    expect(RequestCorrelation.traceContext(header)).toBeNull();
  });
});
