import { Router, type Request, type Response, type NextFunction } from 'express';
import type { PolicyService } from '../../application/policyService';
import { policySchema } from '../schemas';

export function policiesRouter(service: PolicyService): Router {
  const router = Router();

  router.get('/policies', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(await service.list());
    } catch (err) {
      next(err);
    }
  });

  router.post('/policies', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const policy = policySchema.parse(req.body);
      const saved = await service.upsert(policy);
      res.status(201).json(saved);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
