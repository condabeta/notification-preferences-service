import pino from 'pino';
import { buildApp } from '../../src/api/app';
import {
  InMemoryPolicyRepository,
} from '../../src/infrastructure/repositories/policyRepository';
import {
  InMemoryPreferencesRepository,
} from '../../src/infrastructure/repositories/preferencesRepository';
import { PreferencesService } from '../../src/application/preferencesService';
import { EvaluationService } from '../../src/application/evaluationService';
import { PolicyService } from '../../src/application/policyService';

export function buildTestApp() {
  const logger = pino({ level: 'silent' });
  const preferencesRepo = new InMemoryPreferencesRepository();
  const policyRepo = new InMemoryPolicyRepository();
  const preferences = new PreferencesService(preferencesRepo, logger);
  const evaluation = new EvaluationService(preferencesRepo, policyRepo, logger);
  const policies = new PolicyService(policyRepo, logger);
  const app = buildApp({ preferences, evaluation, policies, logger });
  return { app, preferencesRepo, policyRepo, preferences, evaluation, policies };
}
