import {
  Injectable,
  Logger,
  RequestMethod,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  VERSION_METADATA,
} from '@nestjs/common/constants';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { Command, CommandRunner } from 'nest-commander';

/**
 * Version metadata of a route; same shape as Nest's VersionValue, which
 * @nestjs/common v12 does not export from its public entry point.
 */
type VersionValue =
  string | typeof VERSION_NEUTRAL | Array<string | typeof VERSION_NEUTRAL>;

@Injectable()
@Command({
  name: 'route:list',
  description: 'Returns list of routes registered',
})
export class RouteListCommand extends CommandRunner {
  constructor(
    private readonly logger: Logger,
    private readonly discovery: DiscoveryService,
    private readonly metadataScanner: MetadataScanner,
    private readonly reflector: Reflector,
  ) {
    super();
  }

  public async run(): Promise<void> {
    this.logger.log('List Of Routes are', RouteListCommand.name);
    this.logger.log(
      '-------------START OF ROUTE LIST--------------------',
      RouteListCommand.name,
    );
    this.routes().forEach((route) =>
      this.logger.log(route, RouteListCommand.name),
    );
    this.logger.log(
      '-------------END OF ROUTE LIST----------------------',
      RouteListCommand.name,
    );
  }

  /**
   * Routes declared by the application's controllers, as "METHOD /path",
   * read from Nest's route metadata so it works with every HTTP adapter.
   * Versioned routes carry their version, the URI prefix comes from enableVersioning().
   */
  public routes(): string[] {
    const routes: string[] = [];

    for (const { metatype, instance } of this.discovery.getControllers()) {
      if (!metatype || !instance) {
        continue;
      }
      const controllerPaths = this.paths(metatype);
      const controllerVersion = this.reflector.get<VersionValue | undefined>(
        VERSION_METADATA,
        metatype,
      );
      const prototype = Object.getPrototypeOf(instance) as Record<
        string,
        () => unknown
      >;

      for (const methodName of this.metadataScanner.getAllMethodNames(
        prototype,
      )) {
        const handler = prototype[methodName];
        if (
          this.reflector.get<string | undefined>(PATH_METADATA, handler) ===
          undefined
        ) {
          continue;
        }
        const method =
          RequestMethod[
            this.reflector.get<RequestMethod>(METHOD_METADATA, handler)
          ];
        const version =
          this.reflector.get<VersionValue | undefined>(
            VERSION_METADATA,
            handler,
          ) ?? controllerVersion;

        for (const controllerPath of controllerPaths) {
          for (const methodPath of this.paths(handler)) {
            routes.push(
              `${method} ${this.joinPaths(controllerPath, methodPath)}${this.versionLabel(version)}`,
            );
          }
        }
      }
    }

    return routes;
  }

  /**
   * Path(s) declared on a controller or handler
   * @param target
   */
  protected paths(target: object): string[] {
    const path = this.reflector.get<string | string[] | undefined>(
      PATH_METADATA,
      target as () => unknown,
    );
    return Array.isArray(path) ? path : [path ?? ''];
  }

  /**
   * Joins path segments into one absolute path
   * @param segments
   */
  protected joinPaths(...segments: string[]): string {
    return `/${segments
      .map((segment) => segment.replace(/^\/+|\/+$/g, ''))
      .filter(Boolean)
      .join('/')}`;
  }

  /**
   * Human readable version of a route, empty for unversioned routes
   * @param version
   */
  protected versionLabel(version: VersionValue | undefined): string {
    if (version === undefined) {
      return '';
    }
    const versions = (Array.isArray(version) ? version : [version]).map((v) =>
      v === VERSION_NEUTRAL ? 'neutral' : String(v),
    );
    return ` (version: ${versions.join(', ')})`;
  }
}
