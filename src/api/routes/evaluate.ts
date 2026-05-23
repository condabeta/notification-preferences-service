import { Router, type Request, type Response, type NextFunction } from 'express';
import type { EvaluationService } from '../../application/evaluationService';
import { evaluateSchema } from '../schemas';

export function evaluateRouter(service: EvaluationService): Router {
  const router = Router();

  router.post('/evaluate', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = evaluateSchema.parse(req.body);
      const result = await service.evaluate(input);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
