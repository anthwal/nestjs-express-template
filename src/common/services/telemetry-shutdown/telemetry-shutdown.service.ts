import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { Telemetry } from '../../../helpers/utils/telemetry/telemetry';

/**
 * Exports the spans still buffered when the app shuts down (enableShutdownHooks), so the last requests'
 * traces are not lost. Nothing when tracing is off.
 */
@Injectable()
export class TelemetryShutdownService implements OnApplicationShutdown {
  public onApplicationShutdown(): Promise<void> {
    return Telemetry.shutdown();
  }
}
