import { Request, Response, Router } from 'express';

export interface Flags {
  required: boolean;
  optional?: boolean;
  nullable: boolean | null;
  on: true;
  off?: false;
  list: (boolean | undefined)[];
  mixed?: boolean | string;
}

export type FlagChanges = Partial<Flags>;

const router = Router();

router.patch(
  '/flags',
  (req: Request<Record<string, string>, Flags, FlagChanges>, res: Response<Flags>) => {
    res.json(req.body as Flags);
  }
);

export default router;
