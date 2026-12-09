import { Router, type Request, type Response } from 'express';

interface Env<T> {
  success: true;
  data: T;
}
interface Fail {
  success: false;
  message: string;
}
interface Dto {
  id: string;
}

const router = Router();

router.get('/x', (_req: Request<object, Env<Dto>>, res: Response<Env<Dto>>) => {
  res.json({ success: true, data: { id: '1' } });
});

router.get('/y', (_req: Request<object, Fail>, res: Response<Fail>) => {
  res.status(400).json({ success: false, message: 'no' });
});

export default router;
