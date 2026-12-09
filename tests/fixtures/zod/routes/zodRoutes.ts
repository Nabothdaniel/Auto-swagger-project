import { Request, Response, Router } from 'express';
import { z } from 'zod';

export const createUserSchema = z.object({
  name: z.string(),
  age: z.number().int().optional(),
  email: z.string().email().nullable(),
  role: z.enum(['admin', 'member']),
  tags: z.array(z.string()),
  active: z.boolean(),
});

export type CreateUser = z.infer<typeof createUserSchema>;
export type UserOut = z.output<typeof createUserSchema> & { id: string };

const router = Router();

router.post('/users', (req: Request<object, UserOut, CreateUser>, res: Response<UserOut>) => {
  const body = createUserSchema.parse(req.body);
  res.json({ ...body, id: '1' });
});

export default router;
