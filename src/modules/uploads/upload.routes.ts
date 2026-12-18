import { Router } from 'express';
import { authenticate } from '../auth/auth.guards.js';
import { signUpload } from './upload.controller.js';

export const uploadRouter = Router();

uploadRouter.post('/sign', authenticate, signUpload);
