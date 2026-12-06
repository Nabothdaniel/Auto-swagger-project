import { Request, Response, Router } from 'express';

export interface User {
  id: string;
  name: string;
}

export interface ErrorBody {
  error: string;
}

const router = Router();
const find = (id: string): User | undefined => (id ? { id, name: 'a' } : undefined);
const fail = (res: Response) => res.status(500).json({ error: 'failed' });

router.get('/users/:id', (req: Request<{ id: string }>, res: Response<User | ErrorBody>) => {
  const user = find(req.params.id);
  if (!user) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  res.json(user);
});

router.post('/users', (req: Request, res: Response<User | ErrorBody>) => {
  if (!req.body) return res.status(400).json({ error: 'Send a body' });
  return res.status(201).json({ id: '1', name: 'a' });
});

// The status is set apart from the body, so the union is kept
router.put('/detached', (req: Request, res: Response<User | ErrorBody>) => {
  if (!req.body) {
    res.status(400);
    res.json({ error: 'Send a body' });
    return;
  }
  res.json({ id: '1', name: 'a' });
});

// ErrorBody is only sent by a helper, so the union is kept
router.get('/helper', (req: Request, res: Response<User | ErrorBody>) => {
  if (!req.query.id) {
    fail(res);
    return;
  }
  res.json({ id: '1', name: 'a' });
});

export default router;
