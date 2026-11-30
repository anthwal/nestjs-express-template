/**
 * The OpenTelemetry SDK started by src/instrumentation.ts, if tracing is on. Kept apart from that file,
 * which starts the SDK when imported: the app reaches the SDK through here without starting it.
 */
export class Telemetry {
  private static sdk: { shutdown(): Promise<void> } | null = null;

  /**
   * Called by src/instrumentation.ts once the SDK is started
   * @param sdk
   */
  public static register(sdk: { shutdown(): Promise<void> }): void {
    Telemetry.sdk = sdk;
  }

  /**
   * Exports the spans still buffered and stops the SDK; nothing when tracing is off
   */
  public static shutdown(): Promise<void> {
    return Telemetry.sdk?.shutdown() ?? Promise.resolve();
  }
}
