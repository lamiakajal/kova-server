import { Router } from 'express';
import { getCurrentUser } from './auth.controller.js';
import { authenticate } from './auth.guards.js';

export const authRouter = Router();

authRouter.get('/me', authenticate, getCurrentUser);
