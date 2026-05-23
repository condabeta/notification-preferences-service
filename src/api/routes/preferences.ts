import { Router, type Request, type Response, type NextFunction } from 'express';
import type { PreferencesService } from '../../application/preferencesService';
import { updatePreferencesSchema } from '../schemas';

export function preferencesRouter(service: PreferencesService): Router {
  const router = Router();

  router.get(
    '/users/:id/preferences',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const userId = req.params.id;
        if (!userId) {
          res.status(400).json({ error: 'missing_user_id' });
          return;
        }
        const prefs = await service.getOrInitialize(userId);
        res.json(prefs);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/users/:id/preferences',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const userId = req.params.id;
        if (!userId) {
          res.status(400).json({ error: 'missing_user_id' });
          return;
        }
        const command = updatePreferencesSchema.parse(req.body);
        const result = await service.update(userId, command);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
