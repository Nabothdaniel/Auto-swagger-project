import { Request, RequestHandler, Response, Router } from 'express';

export interface Product {
  id: string;
}

export interface ListProductsQuery {
  page?: number;
  search?: string;
  sort: 'price' | 'name';
  tags?: string[];
}

const router = Router();

router.get(
  '/products',
  (
    req: Request<Record<string, never>, Product[], never, ListProductsQuery>,
    res: Response<Product[]>
  ) => {
    res.json([]);
  }
);

const find: RequestHandler<{ id: string }, Product, never, { fields?: string }> = (req, res) => {
  res.json({ id: req.params.id });
};
router.get('/products/:id', find);

router.get('/plain', (req: Request, res: Response<Product[]>) => {
  res.json([]);
});

export default router;
