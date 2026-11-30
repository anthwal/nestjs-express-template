import type { ModelCtor } from 'sequelize-typescript';
import { ConnectionNames } from '../connection-names';

// @nest12-rollback: models are now registered per connection (see ConnectionModels below).
// export const DefaultConnectionModels: unknown[] = [];
//
// export function RegisterModel() {
//   return (target: unknown) => {
//     DefaultConnectionModels.push(target);
//   };
// }

/**
 * Models registered with @RegisterModel(), by connection name.
 */
export const ConnectionModels = new Map<string, ModelCtor[]>();

/**
 * Models of the default connection. Kept as an export for backward compatibility:
 * it is the same array the registry holds for ConnectionNames.DefaultConnection.
 */
export const DefaultConnectionModels: ModelCtor[] = [];
ConnectionModels.set(
  ConnectionNames.DefaultConnection,
  DefaultConnectionModels,
);

/**
 * Returns the models registered for a connection (an empty list when it has none)
 * @param connection
 */
export function getConnectionModels(connection: string): ModelCtor[] {
  return ConnectionModels.get(connection) ?? [];
}

/**
 * Registers a model for a database connection. The model is added to that
 * connection by DatabaseConfigService and made injectable by ModelBootstrapModule.forRoot().
 * @param connection defaults to the default connection
 */
export function RegisterModel(
  connection: ConnectionNames = ConnectionNames.DefaultConnection,
) {
  return (target: ModelCtor): void => {
    const models = ConnectionModels.get(connection) ?? [];
    if (!models.includes(target)) {
      models.push(target);
    }
    ConnectionModels.set(connection, models);
  };
}
