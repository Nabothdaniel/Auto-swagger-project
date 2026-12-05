import { NextFunction, Request, RequestHandler, Response } from 'express';

export const runJob = async (_req: Request, res: Response) => {
  res.json({});
};

export function importRows(req: Request, res: Response) {
  save(req.body);
  res.json({});
}

export const jobs = {
  stop(req: Request, res: Response) {
    res.json({ id: req.params.id });
  },
};

export const requireKey: RequestHandler = (req, res, next: NextFunction) => {
  if (!req.headers.authorization) {
    res.sendStatus(401);
    return;
  }
  next();
};

export const validate: RequestHandler = (req, _res, next) => {
  save(req.body);
  next();
};

declare function save(value: unknown): void;
