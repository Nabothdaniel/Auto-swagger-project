import { Router, Request, RequestHandler } from 'express';
import {
  createProduct,
  getOrder,
  listProducts,
  patchProduct,
  untyped,
  untypedParam,
} from '../controllers/productController';
import { Filter, NumericId, OrderStatus, Priority, Product, Region, Sku } from '../types/product';

export interface Category {
  name: string;
  parent?: Category | null;
  children: Category[];
}

const requireAuth: RequestHandler = (_req, _res, next) => next();

const router = Router();

router.get('/products', listProducts);
router.post('/products', requireAuth, createProduct);
router.patch('/products/:id', patchProduct);
router.get('/products/:id', ((req, res) => {
  res.json({ id: req.params.id, createdAt: new Date(), name: 'n', price: 1, status: 'live' });
}) satisfies RequestHandler<{ id: string }, Product>);
router.get('/orders/:status/:id', getOrder);
router.get('/items/:id', untypedParam);
router.get('/untyped', untyped);

// No body, response, or status types: the params type is the only information
router.get('/shipments/:status', (_req: Request<{ status: OrderStatus }>, _res, next) => {
  next();
});
router.get('/regions/:region', (req: Request<{ region?: Region }>, res) => {
  res.json({});
});
router.get('/picked/:status', (req: Request<Record<'status', 'new' | 'used'>>, res) => {
  res.json({});
});
router.get(
  '/rejected/:sku/:numeric/:priority/:filter/:mixed',
  (
    req: Request<{
      sku: Sku;
      numeric: NumericId;
      priority: Priority;
      filter: Filter;
      mixed: 'all' | number;
    }>,
    res
  ) => {
    res.json({});
  }
);

export default router;
