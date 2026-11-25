import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  SequelizeModuleOptions,
  SequelizeOptionsFactory,
} from '@nestjs/sequelize';
import { ConnectionNames } from '../../connection-names';
// @nest12-rollback: import { DefaultConnectionModels } from '../../model-bootstrap/default-connection-models';
import { getConnectionModels } from '../../model-bootstrap/default-connection-models';
import { LoggingService } from '../../../services/logging/logging.service';
import { ClsServiceManager } from 'nestjs-cls';

@Injectable()
export class DatabaseConfigService implements SequelizeOptionsFactory {
  constructor(private configService: ConfigService) {}

  createSequelizeOptions(
    connectionName?: string,
  ): Promise<SequelizeModuleOptions> | SequelizeModuleOptions {
    connectionName = connectionName || ConnectionNames.DefaultConnection;
    const config = this.configService.getOrThrow<SequelizeModuleOptions>(
      `databases.${connectionName}`,
    );

    if (config.logging) {
      config.logging = this.logger();
    }

    // @nest12-rollback: every connection received all registered (default) models.
    // config.models = DefaultConnectionModels as never;
    config.models = getConnectionModels(connectionName);

    return config;
  }

  /**
   * Returns logger function
   */
  public logger(): (sql: string, timing: number | undefined) => void {
    const logger = new LoggingService(
      this.configService,
      ClsServiceManager.getClsService(),
    );
    return (sql, timing) =>
      logger.debug(`Executed ${sql} Elapsed time: ${timing}`, 'DatabaseModule');
  }
}
