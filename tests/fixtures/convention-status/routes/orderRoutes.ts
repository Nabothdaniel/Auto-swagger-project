import { Router } from 'express';

export interface CreateOrderResponse {
  id: string;
}

export interface UpdateOrderResponse {
  updated: boolean;
}

export interface DeleteOrderResponse {
  removed: boolean;
}

const router = Router();

router.post('/orders', (req, res) => {
  res.status(201).json({ id: 'o_1' });
});

router.put('/orders/:id', (req, res) => {
  if (req.body.isNew) return res.status(201).json({ updated: false });
  if (!req.body) return res.status(400).end();
  return res.json({ updated: true });
});

router.delete('/orders/:id', (req, res) => {
  res.sendStatus(204);
});

export default router;
