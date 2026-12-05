import { Request, RequestHandler, Response, Router } from 'express';
import { importRows, jobs, requireKey, runJob, validate } from '../controllers/jobController';

export interface CreateReportRequest {
  title: string;
}

const router = Router();

declare function wrap(handler: RequestHandler): RequestHandler;
declare function forward(value: unknown): void;

// None of these handlers read the body
router.post('/inline', (_req, res) => res.json({}));
router.post('/no-params', () => undefined);
router.post('/imported', runJob);
router.post('/method/:id', jobs.stop);
router.put('/read-others/:id', (req, res) => res.json({ id: req.params.id, q: req.query }));
router.patch('/destructured/:id', ({ params }: Request, res: Response) => res.json(params));
router.post('/guarded', requireKey, runJob);
router.post('/never', (req: Request<Record<string, string>, unknown, never>, res: Response) =>
  res.json({})
);

// These read the body, or might
router.post('/reads', (req, res) => res.json(req.body));
router.post('/destructures-body', ({ body }: Request, res: Response) => res.json(body));
router.post('/rest', ({ params, ...rest }: Request, res: Response) => res.json({ params, rest }));
router.post('/bracket', (req, res) => res.json(req['body']));
router.post('/passes-request', (req, res) => {
  forward(req);
  res.json({});
});
router.post('/streams', (req, res) => {
  req.pipe(res);
});
router.post('/imported-reads', importRows);
router.post('/validated', validate, runJob);
router.post(
  '/wrapped',
  wrap((_req, res) => res.json({}))
);
router.post(
  '/typed',
  (_req: Request<Record<string, string>, unknown, CreateReportRequest>, res: Response) =>
    res.json({})
);
router.post('/reports', (_req, res) => res.json({}));

export default router;
