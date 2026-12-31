import { Router } from 'express';
import { confirmSchema, interviewDetailsSchema, statusSchema } from '../../shared/contract.ts';
import { parse } from '../middleware/errors.ts';
import type { InterviewService } from '../services/interview.service.ts';
import { recordId } from './params.ts';

export function interviewRoutes(interviews: InterviewService) {
  const router = Router();
  router.get('/', async (_req, res) => {
    res.json(await interviews.list());
  });
  router.post('/shuffle', async (req, res) => {
    res.json(await interviews.shuffle(parse(interviewDetailsSchema, req.body)));
  });
  router.post('/', async (req, res) => {
    res.status(201).json(await interviews.confirm(parse(confirmSchema, req.body)));
  });
  router.patch('/:id/status', async (req, res) => {
    res.json(await interviews.setStatus(recordId(req.params.id), parse(statusSchema, req.body).status));
  });
  return router;
}
