import { ObjectId } from 'mongodb';
import { getDatabase } from '../../config/database.js';

const notifications = () => getDatabase().collection('notifications');

export interface NewNotification {
  userId: ObjectId;
  type: string;
  title: string;
  message: string;
  link?: string;
}

export async function createNotification(input: NewNotification): Promise<void> {
  await notifications().insertOne({
    ...input,
    isRead: false,
    createdAt: new Date(),
  });
}

export async function listNotifications(userId: ObjectId, limit: number) {
  const [items, unreadCount] = await Promise.all([
    notifications()
      .find({ userId })
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit)
      .project({ userId: 0 })
      .toArray(),
    notifications().countDocuments({ userId, isRead: false }),
  ]);

  return {
    unreadCount,
    items: items.map(({ _id, ...rest }) => ({ id: _id.toString(), ...rest })),
  };
}

export async function markNotificationRead(userId: ObjectId, id: string): Promise<boolean> {
  const result = await notifications().updateOne(
    { _id: new ObjectId(id), userId },
    { $set: { isRead: true } },
  );
  return result.matchedCount > 0;
}

export async function markAllNotificationsRead(userId: ObjectId): Promise<void> {
  await notifications().updateMany({ userId, isRead: false }, { $set: { isRead: true } });
}
