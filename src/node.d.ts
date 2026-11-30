declare global {
  namespace NodeJS {
    interface ProcessEnv {
      NODE_ENV: 'production' | 'local';
      APP_PORT: `${number}`;
      OVERRIDE_ENV: string | undefined;
      APP_URL: string;
      APP_DEBUG?: 'true' | 'false';
      /** json or pretty; unset: json when NODE_ENV=production */
      LOG_FORMAT?: 'json' | 'pretty';
      APP_SECRET: string;
      DB_HOST: string;
      DB_NAME: string;
      DB_USERNAME: string;
      DB_PASSWORD: string;
      DB_PORT?: `${number}`;
      DB_DEBUG?: 'true' | 'false';
      DB_POOL_CONNECTION_LIMIT?: `${number}`;
      DB_TIMEZONE?: string;
      CLUSTER_ENABLE: 'false' | 'true';
      CLUSTER_MAX_CPU: `${number}`;
      CLUSTER_MAX_ATTEMPTS: `${number}`;
      MAIL_DRIVER: `smtp` | 'log';
      MAIL_FROM_NAME: string;
      MAIL_FROM_ADDRESS: string;
      /** @deprecated fallback for MAIL_FROM_ADDRESS, read by older versions of the template */
      MAIL_FROM_EMAIL?: string;
      MAIL_SMTP_HOST?: string;
      MAIL_SMTP_PORT?: string;
      MAIL_SMTP_SECURE?: 'true' | 'false';
      MAIL_SMTP_STARTTLS?: 'required' | 'opportunistic' | 'never';
      /** JSON object of node:tls connection options */
      MAIL_SMTP_TLS?: string;
      MAIL_USERNAME?: string;
      MAIL_PASSWORD?: string;
      SESSION_DRIVER: 'file' | 'memory';
      SESSION_NAME?: string;
      SESSION_RESAVE?: 'false' | 'true';
      SAVE_UNINITIALIZED?: 'true' | 'false';
      DB_USE_READ_WRITE_CLUSTER?: 'true' | 'false';
      ALLOWED_ORIGINS?: string;
      /** Comma separated private-use uri schemes of native apps allowed as OAuth redirects */
      OAUTH_REDIRECT_SCHEMES?: string;
      /** OpenTelemetry (src/instrumentation.ts): tracing is off unless an OTLP endpoint is set */
      OTEL_EXPORTER_OTLP_ENDPOINT?: string;
      OTEL_EXPORTER_OTLP_TRACES_ENDPOINT?: string;
      OTEL_SERVICE_NAME?: string;
      VIEW_TEMPLATE_CACHING?: 'true' | 'false';
      SESSION_SECURE_COOKIE?: 'true' | 'false';
      /** Disk used when none is named (default: local) */
      FILESYSTEM_DISK?: 'local' | 's3';
      /** Disk uploads are stored on (default: FILESYSTEM_DISK) */
      FILESYSTEM_UPLOAD_DISK?: 'local' | 's3';
      /** Largest accepted upload in bytes (default: 10 MiB) */
      FILESYSTEM_MAX_UPLOAD_SIZE?: `${number}`;
      /** Registers the s3 disk when set */
      FILESYSTEM_S3_BUCKET?: string;
      FILESYSTEM_S3_REGION?: string;
      /** S3-compatible stores: R2, MinIO, B2, GCS interoperability */
      FILESYSTEM_S3_ENDPOINT?: string;
      FILESYSTEM_S3_FORCE_PATH_STYLE?: 'true' | 'false';
      FILESYSTEM_S3_PUBLIC_URL?: string;
    }
  }
}
