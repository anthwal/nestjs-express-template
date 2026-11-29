// @nest12-rollback: import { Injectable } from '@nestjs/common';
import { BeforeApplicationShutdown, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cluster, { Cluster, Worker } from 'node:cluster';
import os from 'node:os';
import { ClusterConfig } from '../../../environment/environment-types.interface';
import {
  auditTime,
  filter,
  interval,
  race,
  Subject,
  Subscription,
  switchMap,
  takeUntil,
  tap,
  timer,
} from 'rxjs';
import { ProcessMessagingService } from '../../../common/services/process-messaging/process-messaging.service';
import {
  BroadcastCommandMessage,
  CommunicationCommands,
} from '../../communication-commands';
import { map } from 'rxjs/operators';
import { HealthCheckResult } from '@nestjs/terminus';

const clusterManager: Cluster = cluster;

interface WorkerConfig {
  currentWorkerPid: number;
  attemptsRemaining: number;
  workerCpuId: number;
  allWorkerPid: number[];
  worker: Worker | null;
  broadcastSubscription?: Subscription | undefined;
  isOnline: boolean;
}

// @nest12-rollback: the console.log/warn/error calls here (no context, no LOG_FORMAT) became
// this.logger.log/warn/error(…, SetupClusterService.name)
// @nest12-rollback: export class SetupClusterService {
@Injectable()
export class SetupClusterService implements BeforeApplicationShutdown {
  /**
   * Worker attempt check list
   * @private
   */
  private workerAttemptCheck: WorkerConfig[] = [];

  private bootstrapFunc: () => Promise<void>;

  /**
   * Set once the primary starts shutting down: exited workers are no longer replaced
   * @private
   */
  private shuttingDown = false;

  /**
   * Emits when the primary starts shutting down, to stop the worker health checks
   * @private
   */
  private readonly shutdown$ = new Subject<void>();

  // @nest12-rollback: constructor(private configService: ConfigService, private processMessaging: ProcessMessagingService) {}
  constructor(
    private configService: ConfigService,
    private processMessaging: ProcessMessagingService,
    private logger: Logger,
  ) {}

  public closeEvent: Subject<true> = new Subject<true>();

  /**
   * True in the primary of an enabled cluster, the process that forks and supervises the workers
   */
  public isClusterPrimary(): boolean {
    return (
      this.configService.getOrThrow<ClusterConfig>('cluster').enable &&
      clusterManager.isPrimary
    );
  }

  public start(bootstrap: () => Promise<void>): void {
    this.bootstrapFunc = bootstrap;
    // @nest12-rollback: if (this.configService.getOrThrow<ClusterConfig>('cluster').enable && clusterManager.isPrimary) {
    if (this.isClusterPrimary()) {
      this.startInWorker();
    } else {
      this.startInMain();
    }
  }

  /**
   * Start process in cluster
   * @protected
   */
  protected startInWorker() {
    for (let i = 1; i <= this.numberOfCpus(); i++) {
      this.startWorker(i);
    }
  }

  /**
   * Starts a worker process
   * @param workerCpuId
   * @param previousWorker
   * @protected
   */
  protected startWorker(workerCpuId: number, previousWorker?: Worker): void {
    // checking if the worker is being created for the first time. If so then setting up the worker config attempt
    if (!previousWorker) {
      const workerConfig: WorkerConfig = {
        workerCpuId,
        currentWorkerPid: -1,
        attemptsRemaining:
          this.configService.getOrThrow<ClusterConfig>('cluster')
            .maxWorkerAttempts,
        allWorkerPid: [],
        worker: null,
        isOnline: false,
      };
      this.workerAttemptCheck.push(workerConfig);
    }

    // worker being restarted as previous worker instance found. Updating the attempt count and other information
    if (previousWorker) {
      this.logger.log(
        'Checking attempts left to restart worker on cpu',
        SetupClusterService.name,
      );
      const workerConfig = this.workerAttemptCheck.find(
        (worker) => worker.workerCpuId === workerCpuId,
      ) as WorkerConfig;
      this.logger.log(
        `Retry attempts left on worker for cpu ${workerCpuId} are ${workerConfig.attemptsRemaining}`,
        SetupClusterService.name,
      );

      // checking if attempts have not exhausted if so then checking if all attempts from all workers are not exhausted
      // if so then the master system will exit and system will go down
      if (workerConfig.attemptsRemaining <= 0) {
        this.logger.error(
          `Attempts exhausted to restart worker on cpu ${workerCpuId}.`,
          SetupClusterService.name,
        );
        this.checkAllWorkerRemainingAttempts();
        return;
      }

      workerConfig.attemptsRemaining -= 1;
    }

    const workerConfig = this.workerAttemptCheck.find(
      (worker) => worker.workerCpuId === workerCpuId,
    ) as WorkerConfig;
    const worker = clusterManager.fork();
    workerConfig.allWorkerPid.push(worker.process.pid as number);
    workerConfig.currentWorkerPid = worker.process.pid as number;
    workerConfig.worker = worker;

    this.setupSubscriptions(workerConfig, worker);

    this.logger.log(
      `Worker being started on cpu: ${workerCpuId} with process id ${worker.process.pid}`,
      SetupClusterService.name,
    );

    worker.on('exit', (code, signal) => {
      this.logger.warn(
        `Worker ${worker.process.pid} exited with code ${code} and signal ${signal}`,
        SetupClusterService.name,
      );
      workerConfig.isOnline = false;
      // Workers stopped by a shutdown are not replaced
      if (this.shuttingDown) {
        return;
      }
      this.logger.warn(
        `Attempting to fork new worker for exited worker ${worker.process.pid}`,
        SetupClusterService.name,
      );
      // @nest12-rollback: workerConfig.isOnline = false; (was after the warning above)
      this.startWorker(workerCpuId, worker);
    });

    worker.on('online', () => {
      this.logger.log(
        `Worker with pid ${worker.process.pid} is online`,
        SetupClusterService.name,
      );
      workerConfig.isOnline = true;
      this.startHealthCheckOnWorker(worker);
    });
  }

  /**
   * Starts health check for worker
   * @param worker
   * @protected
   */
  protected startHealthCheckOnWorker(worker: Worker): void {
    // checking health of worker for every {configured time through config} in millisecond
    // if health check is not returned in 500 ms then system auto marks the health check as failed
    // if health check found is failed the auditing is started which monitors for audit attempts and decides to kill or keep
    this.logger.log(
      `Starting health check for worker with pid ${worker.process.pid}`,
      SetupClusterService.name,
    );

    const healthCheckTimerConfig =
      this.configService.getOrThrow<ClusterConfig>('cluster').healthCheckConfig;

    const auditState = {
      isAuditing: false,
      totalChecks: healthCheckTimerConfig.totalAttempts,
      checks: 0,
      passedChecks: 0,
      threshold: healthCheckTimerConfig.thresholdPercentage,
      lastFailed: false,
      triggeredFinalHealthCheck: false,
    };

    const primaryCheckTimerObserver = interval(
      healthCheckTimerConfig.primaryCheckInterval,
    ).pipe(
      // No health checks (and so no audit kills) while the workers are being stopped
      takeUntil(this.shutdown$),
      switchMap(() => {
        timer(10).subscribe(() =>
          this.processMessaging.sendCommandToWorker(
            worker,
            CommunicationCommands.HealthCheckRequest,
            null,
          ),
        );
        return race(
          this.processMessaging
            .subscribeCommandsFromWorker<HealthCheckResult>(worker)
            .pipe(
              filter(
                (commandReceived) =>
                  commandReceived.command ===
                  CommunicationCommands.HealthCheckStatus,
              ),
            )
            .pipe(
              map((commandReceived) => commandReceived.message.status === 'ok'),
            ),
          timer(500).pipe(map(() => false)),
        );
      }),
    );

    // auditing for attempts as configured default 15.
    // Audit starts when previous state is was not in audit mode and a failed health status is found other wise status is passed to auditor
    // for the attempts passed checks counter and attempt counter are kept in audit state
    //  skips final till main check counter equals total check counter
    // at final stage the auditor decides to keep or kill the process
    // it is wise to keep audit interval same of bit higher than main check interval
    const auditSubscription = primaryCheckTimerObserver
      .pipe(filter((healthState) => !(healthState && !auditState.isAuditing)))
      .pipe(
        tap((result) => {
          if (auditState.isAuditing === false) {
            this.logger.log(
              `Worker with pid ${worker.process.pid} received failed health check. Starting audit process for health stability`,
              SetupClusterService.name,
            );
          }
          auditState.isAuditing = true;
          if (result) {
            auditState.passedChecks++;
          }
          auditState.checks++;
          auditState.lastFailed = !result;
        }),
      )
      .pipe(auditTime(healthCheckTimerConfig.auditInterval))
      .pipe(filter(() => auditState.checks >= auditState.totalChecks))
      .pipe(map(() => auditState))
      .subscribe((finalAuditStatus) => {
        this.logger.log(
          `Health check data collected for audit of Worker with pid ${worker.process.pid}. Now auditing`,
          SetupClusterService.name,
        );
        if (
          (finalAuditStatus.passedChecks / finalAuditStatus.totalChecks) *
            100 >=
            finalAuditStatus.threshold &&
          !finalAuditStatus.lastFailed
        ) {
          this.logger.log(
            `Main audit passed. Resetting audit state for worker ${worker.process.pid}`,
            SetupClusterService.name,
          );
          finalAuditStatus.isAuditing = false;
          finalAuditStatus.checks = 0;
          finalAuditStatus.passedChecks = 0;
          finalAuditStatus.lastFailed = false;
          return;
        }
        this.logger.log(
          `Killing the worker with pid ${worker.process.pid} as health check audit failed`,
          SetupClusterService.name,
        );
        auditSubscription.unsubscribe();
        worker.kill();
      });
  }

  /**
   * Shutdown hook of the cluster primary (shutdown hooks are enabled there only, see main.ts).
   * A container stop signals only the primary (PID 1); without this its workers would be cut off
   * mid-request when it exits. Each worker is sent SIGTERM, which runs the worker's own shutdown hooks
   * (stop accepting connections, finish in-flight requests, close the database pool), and the primary
   * waits until every worker has exited.
   * @param signal
   */
  public async beforeApplicationShutdown(signal?: string): Promise<void> {
    this.shuttingDown = true;
    this.shutdown$.next();
    this.shutdown$.complete();

    const workers = this.workerAttemptCheck
      .map((workerConfig) => workerConfig.worker)
      .filter((worker): worker is Worker => !!worker && !worker.isDead());

    this.logger.log(
      `Received ${signal ?? 'shutdown'}. Stopping ${workers.length} worker(s)`,
      SetupClusterService.name,
    );

    await Promise.all(
      workers.map(
        (worker) =>
          new Promise<void>((resolve) => {
            worker.once('exit', () => resolve());
            worker.process.kill('SIGTERM');
          }),
      ),
    );

    this.logger.log('All workers stopped', SetupClusterService.name);
  }

  /**
   * Start process in main
   * @protected
   */
  protected startInMain() {
    void this.bootstrapFunc();
  }

  /**
   * Number of cpus
   * @private
   */
  private numberOfCpus(): number {
    const numberOfCpus = os.cpus().length;
    const maxCpu =
      this.configService.getOrThrow<ClusterConfig>('cluster').cpuMax;

    if (maxCpu === 0) {
      return numberOfCpus;
    }

    return maxCpu <= numberOfCpus ? maxCpu : numberOfCpus;
  }

  /**
   * Checks if all the attempts on all the workers have exhausted. If so then exits the main process
   * @protected
   */
  protected checkAllWorkerRemainingAttempts(): void {
    const hasWorkerWithAttempts = !!this.workerAttemptCheck.find(
      (worker) => worker.attemptsRemaining > 0,
    );

    if (!hasWorkerWithAttempts) {
      this.logger.error(
        'All attempts on restart worker on all cpu exhausted. Exiting the master process',
        SetupClusterService.name,
      );
      this.closeEvent.next(true);
    }
  }

  /**
   * Setups various subscription that master needs to have on worker and clear any that is no longer needed from
   * previous worker if any
   * @param workerConfig
   * @param worker
   * @protected
   */
  protected setupSubscriptions(
    workerConfig: WorkerConfig,
    worker: Worker,
  ): void {
    if (workerConfig.broadcastSubscription) {
      workerConfig.broadcastSubscription.unsubscribe();
    }

    workerConfig.broadcastSubscription = this.processMessaging
      .subscribeCommandsFromWorker<BroadcastCommandMessage>(worker)
      .pipe(
        filter(
          (commandMessage) =>
            commandMessage.command === CommunicationCommands.BroadcastCommand,
        ),
      )
      .subscribe((commandMessage) => {
        this.broadcastToAllWorkers(
          commandMessage.command,
          commandMessage.message,
        );
      });
  }

  /**
   * Broadcast command to all workers
   * @param command
   * @param message
   */
  public broadcastToAllWorkers<T = any>(
    command: CommunicationCommands,
    message: T,
  ): void {
    this.workerAttemptCheck
      .filter((worker) => worker.isOnline)
      .forEach((worker) =>
        this.processMessaging.sendCommandToWorker(
          worker.worker as never,
          command,
          message,
        ),
      );
  }
}
