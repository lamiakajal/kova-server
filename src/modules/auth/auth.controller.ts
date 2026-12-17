import type { Request, Response } from 'express';
import { AppError } from '../../utils/app-error.js';

export function getCurrentUser(req: Request, res: Response) {
  if (!req.auth) throw AppError.unauthorized();

  res.json({ success: true, data: { user: req.auth } });
}
