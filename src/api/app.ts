import express, { type Express } from 'express';
import type { PreferencesService } from '../application/preferencesService';
import type { EvaluationService } from '../application/evaluationService';
import type { PolicyService } from '../application/policyService';
import type { Logger } from '../infrastructure/logging/logger';
import { preferencesRouter } from './routes/preferences';
import { evaluateRouter } from './routes/evaluate';
import { policiesRouter } from './routes/policies';
import { makeErrorMiddleware } from './errors';

export type AppDeps = {
  preferences: PreferencesService;
  evaluation: EvaluationService;
  policies: PolicyService;
  logger: Logger;
};

export function buildApp(deps: AppDeps): Express {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(preferencesRouter(deps.preferences));
  app.use(evaluateRouter(deps.evaluation));
  app.use(policiesRouter(deps.policies));

  app.use(makeErrorMiddleware(deps.logger));

  return app;
}
