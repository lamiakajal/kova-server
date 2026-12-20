import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getDatabase } from '../../config/database.js';
import { createRateLimiter } from '../../middlewares/rate-limit.middleware.js';
import { AppError } from '../../utils/app-error.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { authenticate, authorize } from '../auth/auth.guards.js';
import { objectIdParamSchema } from '../listings/listing.schema.js';
import { contactSchema, listMessagesQuerySchema, messageStatusSchema } from './contact.schema.js';

const messages = () => getDatabase().collection('contactMessages');

/** Public contact form. */
export const contactRouter = Router();

const limiter = createRateLimiter({
  windowMs: 10 * 60_000,
  max: 5,
  message: 'You have sent several messages already. Please try again later.',
});

contactRouter.post(
  '/',
  limiter,
  asyncHandler(async (req, res) => {
    const { website, ...input } = contactSchema.parse(req.body);

    // A filled honeypot means a bot. Pretend it worked so it learns nothing.
    if (website && website.trim().length > 0) {
      res.status(201).json({ success: true, data: { received: true } });
      return;
    }

    await messages().insertOne({ ...input, status: 'new', createdAt: new Date() });
    res.status(201).json({ success: true, data: { received: true } });
  }),
);

/** Inbox for administrators. */
export const adminMessageRouter = Router();
adminMessageRouter.use(authenticate, authorize('admin'));

adminMessageRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { status, page, limit } = listMessagesQuerySchema.parse(req.query);
    const match = status ? { status } : {};

    const [items, total, unread] = await Promise.all([
      messages()
        .find(match)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
      messages().countDocuments(match),
      messages().countDocuments({ status: 'new' }),
    ]);

    res.json({
      success: true,
      data: {
        items: items.map(({ _id, ...rest }) => ({ id: _id.toString(), ...rest })),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
        unread,
      },
    });
  }),
);

adminMessageRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = objectIdParamSchema.parse(req.params);
    const { status } = messageStatusSchema.parse(req.body);

    const result = await messages().updateOne({ _id: new ObjectId(id) }, { $set: { status } });
    if (result.matchedCount === 0) throw AppError.notFound('Message not found');
    res.json({ success: true, data: { id, status } });
  }),
);
