import { Router } from 'express';

const router = Router();

router.get('/monitors{/:id}', (req, res) => {
  res.json({});
});

router.get('/chain{/:first}{/:second}', (req, res) => {
  res.json({});
});

router.get('/docs/*path', (req, res) => {
  res.json({});
});

export default router;
