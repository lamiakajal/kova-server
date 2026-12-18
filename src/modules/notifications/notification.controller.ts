import type { Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../../utils/app-error.js';
import { toObjectId } from '../../utils/object-id.js';
import { objectIdParamSchema } from '../listings/listing.schema.js';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './notification.repository.js';

const listQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(50).default(15) });

function currentUserId(req: Request) {
  if (!req.auth) throw AppError.unauthorized();
  return toObjectId(req.auth.id);
}

export async function getNotifications(req: Request, res: Response) {
  const { limit } = listQuerySchema.parse(req.query);
  const data = await listNotifications(currentUserId(req), limit);
  res.json({ success: true, data });
}

export async function readNotification(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);
  const updated = await markNotificationRead(currentUserId(req), id);
  if (!updated) throw AppError.notFound('Notification not found');
  res.json({ success: true, data: { id } });
}

export async function readAllNotifications(req: Request, res: Response) {
  await markAllNotificationsRead(currentUserId(req));
  res.json({ success: true, data: {} });
}
