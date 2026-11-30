import { Test, TestingModule } from '@nestjs/testing';
import { NodeRequest as Request } from '@nestjs/platform-node';
import { FlashService } from './flash.service';

describe('FlashService', () => {
  let service: FlashService;
  const requestWith = (session: object | undefined): Request =>
    ({ session }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [FlashService],
    }).compile();

    service = module.get<FlashService>(FlashService);
  });

  it('should queue messages under a key and return the count', () => {
    const request = requestWith({});

    expect(service.add(request, 'info', 'first')).toEqual(1);
    expect(service.add(request, 'info', 'second', 'third')).toEqual(3);
    expect(request.session.flash).toEqual({
      info: ['first', 'second', 'third'],
    });
  });

  it('should return the messages of a key once, then nothing', () => {
    const request = requestWith({});
    service.add(request, 'info', 'sent');
    service.add(request, 'error', 'failed');

    expect(service.pull(request, 'info')).toEqual(['sent']);
    expect(service.pull(request, 'info')).toEqual([]);
    // other keys are kept
    expect(service.pull(request, 'error')).toEqual(['failed']);
  });

  it('should return nothing for a key never set', () => {
    expect(service.pull(requestWith({}), 'missing')).toEqual([]);
  });

  it('should read messages stored by connect-flash (same session field)', () => {
    const request = requestWith({ flash: { info: ['from connect-flash'] } });

    expect(service.pull(request, 'info')).toEqual(['from connect-flash']);
  });

  it('should fail without a session', () => {
    expect(() => service.add(requestWith(undefined), 'info', 'x')).toThrow(
      'Flash messages need a session',
    );
  });
});
