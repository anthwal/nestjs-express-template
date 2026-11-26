import { ConnectionNames } from '../../databases/connection-names';

export abstract class Seeder {
  /**
   * Connection this seeder writes to, used by `seeder:seed --connection <name>`
   * to select seeders. Override it in seeders of other connections.
   */
  public readonly connection: ConnectionNames =
    ConnectionNames.DefaultConnection;

  /**
   * Main seed action
   */
  public abstract seed(): Promise<boolean>;

  [key: string]: any;
}

export interface SeederConstruct {
  new (...args: any): Seeder;
}
