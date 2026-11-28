import { Test, TestingModule } from '@nestjs/testing';
import { NodeRequest } from '@nestjs/platform-node';
import { IntendContent, IntendManagerService } from './intend-manager.service';
import { FlashService } from '../flash/flash.service';
import { SESSION_FLASH_INTENDS_KEY } from '../../constants';

/** A request with connect-flash's request.flash(), which the specs spy on */
interface FlashRequest {
  flash: (key: string, ...messages: string[]) => string[];
}
const flashRequest = (): FlashRequest => ({
  flash: (): string[] => [],
});
const asRequest = (request: object) => request as unknown as NodeRequest;

// The specs mock connect-flash's request.flash(); this FlashService forwards to that mock
const requestFlash = {
  pull: (request: FlashRequest, key: string) => request.flash(key),
  add: (request: FlashRequest, key: string, ...messages: string[]) =>
    request.flash(key, ...messages),
} as unknown as FlashService;

describe('IntendManagerService', () => {
  let service: IntendManagerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      // @nest12-rollback: providers: [IntendManagerService],
      providers: [
        IntendManagerService,
        { provide: FlashService, useValue: requestFlash },
      ],
    }).compile();

    service = module.get<IntendManagerService>(IntendManagerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return default value', () => {
    expect(service.getDefaultValue()).toEqual(
      expect.objectContaining({ url: null }),
    );
  });

  it('should return correct flash key', () => {
    expect(service.intendFlashKey()).toEqual(SESSION_FLASH_INTENDS_KEY);
  });

  it('should update intend content in request session', () => {
    const request = flashRequest();
    const flashSpy = jest.spyOn(request, 'flash');
    service.updateContent(asRequest(request), service.getDefaultValue());
    expect(flashSpy).toHaveBeenCalledWith(
      service.intendFlashKey(),
      JSON.stringify(service.getDefaultValue()),
    );
  });

  it('should return current intend content', () => {
    const request = flashRequest();
    const flashSpy = jest
      .spyOn(request, 'flash')
      .mockReturnValueOnce([JSON.stringify(service.getDefaultValue())]);

    expect(service.getIntend(asRequest(request))).toEqual(
      service.getDefaultValue(),
    );
    expect(flashSpy).toHaveBeenCalledTimes(2);
    expect(flashSpy).toHaveBeenNthCalledWith(1, service.intendFlashKey());
    expect(flashSpy).toHaveBeenNthCalledWith(
      2,
      service.intendFlashKey(),
      JSON.stringify(service.getDefaultValue()),
    );
  });

  it('should setup initial stage of intend when no intend value is set', () => {
    const request = flashRequest();
    const updateSpy = jest.spyOn(service, 'updateContent').mockImplementation();
    const flashSpy = jest.spyOn(request, 'flash').mockReturnValueOnce([]);
    service.setupIntend(asRequest(request));
    expect(flashSpy).toHaveBeenCalledWith(service.intendFlashKey());
    expect(updateSpy).toHaveBeenCalledWith(request, service.getDefaultValue());
    updateSpy.mockClear();
  });

  it('should skip initialization if request is already setup with intend content', () => {
    const request = flashRequest();
    const updateSpy = jest.spyOn(service, 'updateContent');
    const flashValue = service.getDefaultValue();
    flashValue.url = 'changed';
    const flashSpy = jest
      .spyOn(request, 'flash')
      .mockReturnValueOnce([JSON.stringify(flashValue)]);
    service.setupIntend(asRequest(request));
    expect(flashSpy).toHaveBeenCalledWith(service.intendFlashKey());
    expect(updateSpy).toHaveBeenCalledWith(request, flashValue);
    updateSpy.mockClear();
  });

  it('should set url in intend', () => {
    const getIntendSpy = jest
      .spyOn(service, 'getIntend')
      .mockReturnValueOnce(service.getDefaultValue());
    const updateIntendSpy = jest
      .spyOn(service, 'updateContent')
      .mockImplementation();
    const request = {};
    service.setUrl(asRequest(request), 'testUrl');
    expect(getIntendSpy).toHaveBeenCalled();
    const defaultValue = service.getDefaultValue();
    defaultValue.url = 'testUrl';
    expect(updateIntendSpy).toHaveBeenCalledWith(request, defaultValue);

    getIntendSpy.mockClear();
    updateIntendSpy.mockClear();
  });

  it('should get url in intend', () => {
    const getIntendSpy = jest
      .spyOn(service, 'getIntend')
      .mockReturnValueOnce({ url: 'test' });
    const request = {};

    expect(service.getUrl(asRequest(request))).toEqual('test');
    expect(getIntendSpy).toHaveBeenCalled();

    getIntendSpy.mockClear();
  });

  it('should return null when intend is empty', () => {
    const getIntendSpy = jest
      .spyOn(service, 'getIntend')
      // getIntend() is typed non-null; getUrl() still guards against an empty intend
      .mockReturnValueOnce(null as unknown as IntendContent);
    const request = asRequest({});
    expect(service.getUrl(request)).toEqual(null);
    expect(getIntendSpy).toHaveBeenCalledWith(request);
  });

  it('should call setup intend if get action fails for some reason', () => {
    let isFailCalled = false;
    const request = flashRequest();
    const flashSpy = jest.spyOn(request, 'flash').mockImplementation(() => {
      if (!isFailCalled) {
        isFailCalled = true;
        return ['should fail'];
      }

      return [JSON.stringify(service.getDefaultValue())];
    });

    const updateSpy = jest.spyOn(service, 'updateContent').mockImplementation();
    const setupIntend = jest.spyOn(service, 'setupIntend').mockImplementation();

    expect(service.getIntend(asRequest(request))).toEqual(
      service.getDefaultValue(),
    );
    expect(flashSpy).toHaveBeenCalledTimes(2);
    expect(setupIntend).toHaveBeenCalled();
    expect(updateSpy).toHaveBeenCalled();
  });
});
