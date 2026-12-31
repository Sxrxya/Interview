import { Router } from 'express';
import { interviewerPatchSchema, interviewerSchema } from '../../shared/contract.ts';
import { parse } from '../middleware/errors.ts';
import type { RosterService } from '../services/roster.service.ts';
import { recordId } from './params.ts';

export function interviewerRoutes(roster: RosterService) {
  const router = Router();

  router.get('/', async (_req, res) => {
    res.json(await roster.list());
  });
  router.post('/', async (req, res) => {
    res.status(201).json(await roster.create(parse(interviewerSchema, req.body)));
  });
  router.patch('/:id', async (req, res) => {
    res.json(await roster.update(recordId(req.params.id), parse(interviewerPatchSchema, req.body)));
  });
  return router;
}
