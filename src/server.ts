import 'dotenv/config';
import { loadConfig } from './config/env';
import { buildApp } from './api/app';
import { getPool, closePool } from './infrastructure/db/pool';
import { runMigrations } from './infrastructure/db/migrate';
import { logger } from './infrastructure/logging/logger';
import { PgPreferencesRepository } from './infrastructure/repositories/preferencesRepository';
import { PgPolicyRepository } from './infrastructure/repositories/policyRepository';
import { PreferencesService } from './application/preferencesService';
import { EvaluationService } from './application/evaluationService';
import { PolicyService } from './application/policyService';

async function main(): Promise<void> {
  const config = loadConfig();
  const pool = getPool(config.databaseUrl);

  await runMigrations();

  const preferencesRepo = new PgPreferencesRepository(pool);
  const policyRepo = new PgPolicyRepository(pool);

  const preferences = new PreferencesService(preferencesRepo, logger);
  const evaluation = new EvaluationService(preferencesRepo, policyRepo, logger);
  const policies = new PolicyService(policyRepo, logger);

  const app = buildApp({ preferences, evaluation, policies, logger });

  const server = app.listen(config.port, () => {
    logger.info({ port: config.port }, 'notification preferences service listening');
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'shutting down');
    server.close(async (err) => {
      if (err) logger.error({ err }, 'error closing http server');
      await closePool();
      process.exit(err ? 1 : 0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch(async (err) => {
  logger.error({ err }, 'failed to start service');
  await closePool();
  process.exit(1);
});
