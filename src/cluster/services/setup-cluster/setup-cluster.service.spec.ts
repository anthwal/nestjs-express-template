import { Test, TestingModule } from '@nestjs/testing';
import { SetupClusterService } from './setup-cluster.service';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import cluster, { Worker } from 'node:cluster';
import { EventEmitter } from 'node:events';
import { ProcessMessagingService } from '../../../common/services/process-messaging/process-messaging.service';

/**
 * A forked worker stand-in that exits (asynchronously, like a real process) when it is signalled
 */
const fakeWorker = (pid: number) => {
  const worker = Object.assign(new EventEmitter(), {
    dead: false,
    isDead: () => worker.dead,
    process: {
      pid,
      kill: jest.fn(() => {
        setImmediate(() => {
          worker.dead = true;
          worker.emit('exit', null, 'SIGTERM');
        });
        return true;
      }),
    },
  });
  return worker;
};

describe('SetupClusterService', () => {
  let service: SetupClusterService;

  const processMessaging = {
    subscribeCommandsFromWorker: jest.fn(() => ({
      pipe: () => ({ subscribe: () => ({ unsubscribe: jest.fn() }) }),
    })),
  };
  const cluster_config = { enable: true, maxWorkerAttempts: 3, cpuMax: 1 };
  const configService = { getOrThrow: jest.fn(() => cluster_config) };
  const logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };

  beforeEach(async () => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SetupClusterService,
        // @nest12-rollback: ConfigService,
        { provide: ConfigService, useValue: configService },
        {
          provide: ProcessMessagingService,
          useValue: processMessaging,
        },
        { provide: Logger, useValue: logger },
      ],
    }).compile();

    service = module.get<SetupClusterService>(SetupClusterService);
  });

  afterEach(() => jest.restoreAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should be the cluster primary only when clustering is enabled', () => {
    expect(service.isClusterPrimary()).toBe(cluster.isPrimary);

    cluster_config.enable = false;
    try {
      expect(service.isClusterPrimary()).toBe(false);
    } finally {
      cluster_config.enable = true;
    }
  });

  it('should stop every live worker on shutdown and not replace them', async () => {
    const workers = [fakeWorker(101), fakeWorker(102)];
    const fork = jest
      .spyOn(cluster, 'fork')
      .mockImplementationOnce(() => workers[0] as unknown as Worker)
      .mockImplementationOnce(() => workers[1] as unknown as Worker);
    const internals = service as unknown as {
      startWorker(workerCpuId: number): void;
    };
    internals.startWorker(1);
    internals.startWorker(2);

    await service.beforeApplicationShutdown('SIGTERM');

    for (const worker of workers) {
      expect(worker.process.kill).toHaveBeenCalledWith('SIGTERM');
      expect(worker.isDead()).toBe(true);
    }
    // the exits caused by the shutdown did not fork replacements
    expect(fork).toHaveBeenCalledTimes(2);
    expect(logger.log).toHaveBeenCalledWith(
      'Received SIGTERM. Stopping 2 worker(s)',
      SetupClusterService.name,
    );
    expect(logger.log).toHaveBeenCalledWith(
      'All workers stopped',
      SetupClusterService.name,
    );
  });

  it('should skip workers that have already exited', async () => {
    const worker = fakeWorker(103);
    worker.dead = true;
    jest.spyOn(cluster, 'fork').mockReturnValue(worker as unknown as Worker);
    (service as unknown as { startWorker(id: number): void }).startWorker(1);

    await service.beforeApplicationShutdown('SIGINT');

    expect(worker.process.kill).not.toHaveBeenCalled();
    expect(logger.log).toHaveBeenCalledWith(
      'Received SIGINT. Stopping 0 worker(s)',
      SetupClusterService.name,
    );
  });
});
