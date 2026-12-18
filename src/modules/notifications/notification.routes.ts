import { Router } from 'express';
import { asyncHandler } from '../../utils/async-handler.js';
import { authenticate } from '../auth/auth.guards.js';
import {
  getNotifications,
  readAllNotifications,
  readNotification,
} from './notification.controller.js';

export const notificationRouter = Router();

notificationRouter.use(authenticate);
notificationRouter.get('/', asyncHandler(getNotifications));
notificationRouter.patch('/read-all', asyncHandler(readAllNotifications));
notificationRouter.patch('/:id/read', asyncHandler(readNotification));
