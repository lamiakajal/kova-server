import type { Request, Response } from 'express';
import { AppError } from '../../utils/app-error.js';
import { toObjectId } from '../../utils/object-id.js';
import { objectIdParamSchema } from '../listings/listing.schema.js';
import {
  abandonUnpaidOrder,
  refundOrder,
  startCheckout,
  syncOrderPayment,
} from '../payments/payment.service.js';
import { markDelivered, markShipped } from './order.actions.js';
import {
  findAdminOrders,
  findBuyerOrders,
  findOrderForParticipant,
  findSellerOrders,
} from './order.repository.js';
import {
  adminOrdersQuerySchema,
  checkoutSchema,
  listOrdersQuerySchema,
  refundSchema,
} from './order.schema.js';

function currentUser(req: Request) {
  if (!req.auth) throw AppError.unauthorized();
  return req.auth;
}

const idParam = (req: Request) => objectIdParamSchema.parse(req.params).id;

export async function checkout(req: Request, res: Response) {
  const user = currentUser(req);
  // Only the listing id and address are read; the price is looked up on the server.
  const { listingId, shippingAddress } = checkoutSchema.parse(req.body);

  const data = await startCheckout({ buyer: user, listingId, shippingAddress });
  res.status(201).json({ success: true, data });
}

export async function listMyOrders(req: Request, res: Response) {
  const query = listOrdersQuerySchema.parse(req.query);
  const data = await findBuyerOrders(toObjectId(currentUser(req).id), query);
  res.json({ success: true, data });
}

export async function getOrder(req: Request, res: Response) {
  const data = await findOrderForParticipant(idParam(req), currentUser(req));
  res.json({ success: true, data });
}

export async function confirmPayment(req: Request, res: Response) {
  const data = await syncOrderPayment(idParam(req), currentUser(req).id);
  res.json({ success: true, data });
}

export async function deliverOrder(req: Request, res: Response) {
  await markDelivered(idParam(req), currentUser(req).id);
  res.json({ success: true, data: { id: idParam(req), status: 'delivered' } });
}

export async function cancelOrder(req: Request, res: Response) {
  await abandonUnpaidOrder(idParam(req), currentUser(req).id);
  res.json({ success: true, data: { id: idParam(req), status: 'cancelled' } });
}

export async function listSales(req: Request, res: Response) {
  const query = listOrdersQuerySchema.parse(req.query);
  const data = await findSellerOrders(toObjectId(currentUser(req).id), query);
  res.json({ success: true, data });
}

export async function shipOrder(req: Request, res: Response) {
  await markShipped(idParam(req), currentUser(req).id);
  res.json({ success: true, data: { id: idParam(req), status: 'shipped' } });
}

export async function listOrdersForAdmin(req: Request, res: Response) {
  const query = adminOrdersQuerySchema.parse(req.query);
  const data = await findAdminOrders(query);
  res.json({ success: true, data });
}

export async function refundAdminOrder(req: Request, res: Response) {
  const { reason } = refundSchema.parse(req.body ?? {});
  await refundOrder(idParam(req), reason);
  res.json({ success: true, data: { id: idParam(req), status: 'refunded' } });
}
