import { Logger } from '@nestjs/common';
import { existsSync } from 'fs';

export const getEnvFileName = (envSuffix: string): string => {
  const isOverridden = envSuffix !== '';

  const defaultFile = `${process.cwd()}/.env`;

  if (isOverridden && existsSync(`${defaultFile}${envSuffix}`)) {
    return `${defaultFile}${envSuffix}`;
  }

  if (isOverridden) {
    // @nest12-rollback: console.warn(`Override file .env${envSuffix} not found falling back to .env`);
    new Logger(getEnvFileName.name).warn(
      `Override file .env${envSuffix} not found falling back to .env`,
    );
  }

  if (!existsSync(defaultFile)) {
    // @nest12-rollback: console.warn('Default environment .env not found default process env variables would be utilized');
    new Logger(getEnvFileName.name).warn(
      'Default environment .env not found default process env variables would be utilized',
    );
  }

  return defaultFile;
};
