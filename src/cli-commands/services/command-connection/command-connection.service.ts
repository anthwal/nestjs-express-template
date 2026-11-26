import { Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { getConnectionToken } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize';
import { ConnectionNames } from '../../../databases/connection-names';
import { DatabaseConnectionConfig } from '../../../environment/environment-types.interface';

/**
 * Resolves database connections, and their configuration, by name for CLI commands
 */
@Injectable()
export class CommandConnectionService {
  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Sequelize instance of a connection
   * @param name
   */
  public connection(name: ConnectionNames): Sequelize {
    return this.moduleRef.get<Sequelize>(getConnectionToken(name), {
      strict: false,
    });
  }

  /**
   * Configuration of a connection, including its migration and seeding directories
   * @param name
   */
  public connectionConfig(name: ConnectionNames): DatabaseConnectionConfig {
    return this.configService.getOrThrow<
      Record<ConnectionNames, DatabaseConnectionConfig>
    >('databases')[name];
  }
}
