/**
 * OpenTelemetry tracing. Imported first by main.ts and cli.ts: instrumentations patch http and pg, so they
 * must load before anything requires those modules.
 *
 * Off unless an OTLP endpoint is configured (OTEL_EXPORTER_OTLP_ENDPOINT or
 * OTEL_EXPORTER_OTLP_TRACES_ENDPOINT); then @opentelemetry/api stays a no-op. The SDK reads the standard
 * OTEL_* variables itself (OTEL_SERVICE_NAME, OTEL_RESOURCE_ATTRIBUTES, OTEL_TRACES_SAMPLER, …).
 *
 * Not instrumented yet: Nest itself (controller / handler spans, route names).
 * @opentelemetry/instrumentation-nestjs-core supports @nestjs/core < 12 only.
 */
import { existsSync } from 'node:fs';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { PgInstrumentation } from '@opentelemetry/instrumentation-pg';
import { getEnvFileName } from './helpers/utils/check-env-file';
import { Telemetry } from './helpers/utils/telemetry/telemetry';

// ConfigModule loads the env file later; OTEL_* settings are needed now. Variables already set in the
// environment are kept (process.loadEnvFile does not override them), as ConfigModule does.
const envFile = getEnvFileName(
  process.env.OVERRIDE_ENV ? `.${process.env.OVERRIDE_ENV}` : '',
);
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const enabled = Boolean(
  process.env.OTEL_EXPORTER_OTLP_ENDPOINT ||
  process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT,
);

if (enabled) {
  const sdk = new NodeSDK({
    serviceName: process.env.OTEL_SERVICE_NAME || 'nestjs-app',
    traceExporter: new OTLPTraceExporter(),
    instrumentations: [new HttpInstrumentation(), new PgInstrumentation()],
  });
  sdk.start();
  // TelemetryShutdownService exports the remaining spans when the app shuts down
  Telemetry.register(sdk);
}
