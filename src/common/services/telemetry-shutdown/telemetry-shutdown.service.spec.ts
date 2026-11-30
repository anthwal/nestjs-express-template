import { Test, TestingModule } from '@nestjs/testing';
import { TelemetryShutdownService } from './telemetry-shutdown.service';
import { Telemetry } from '../../../helpers/utils/telemetry/telemetry';

describe('TelemetryShutdownService', () => {
  let service: TelemetryShutdownService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [TelemetryShutdownService],
    }).compile();

    service = module.get<TelemetryShutdownService>(TelemetryShutdownService);
  });

  afterEach(() => jest.restoreAllMocks());

  it('should stop the telemetry SDK when the app shuts down', async () => {
    const shutdown = jest
      .spyOn(Telemetry, 'shutdown')
      .mockResolvedValue(undefined);

    await service.onApplicationShutdown();

    expect(shutdown).toHaveBeenCalled();
  });

  it('should do nothing when tracing is off', async () => {
    await expect(service.onApplicationShutdown()).resolves.toBeUndefined();
  });
});
