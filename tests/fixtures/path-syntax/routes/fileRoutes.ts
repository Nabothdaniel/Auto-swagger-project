import { Router } from 'express';

const router = Router();

router.get('/users/:id?', (req, res) => {
  res.json({});
});

router.get('/orders/:id(\\d+)', (req, res) => {
  res.json({});
});

router.get('/files/:name.:ext', (req, res) => {
  res.json({});
});

router.get('/pairs/:left-:right', (req, res) => {
  res.json({});
});

router.get('/tree/:org?/:repo?', (req, res) => {
  res.json({});
});

export default router;
