import type { Request, Response } from 'express';
import { getCloudinary } from '../../config/cloudinary.js';
import { AppError } from '../../utils/app-error.js';
import { toObjectId } from '../../utils/object-id.js';
import { objectIdParamSchema } from '../listings/listing.schema.js';
import {
  countApplicationsByStatus,
  decideApplication,
  findLatestApplication,
  listApplications,
  submitApplication,
} from './application.repository.js';
import {
  createApplicationSchema,
  decisionSchema,
  listApplicationsQuerySchema,
} from './application.schema.js';

function currentUser(req: Request) {
  if (!req.auth) throw AppError.unauthorized();
  return req.auth;
}

export async function createApplication(req: Request, res: Response) {
  const user = currentUser(req);
  const body = createApplicationSchema.parse(req.body);

  const id = await submitApplication({ userId: toObjectId(user.id), ...body });
  res.status(201).json({ success: true, data: { id } });
}

export async function getMyApplication(req: Request, res: Response) {
  const application = await findLatestApplication(toObjectId(currentUser(req).id));
  res.json({ success: true, data: { application } });
}

export async function listApplicationsForAdmin(req: Request, res: Response) {
  const query = listApplicationsQuerySchema.parse(req.query);

  const [result, counts] = await Promise.all([
    listApplications(query),
    countApplicationsByStatus(),
  ]);

  const items = (result.items as Record<string, unknown>[]).map((item) => {
    const document = item.document as { publicId: string; format: string } | null;
    let documentUrl: string | null = null;
    if (document) {
      try {
        documentUrl = getApplicationDocumentUrl(document.publicId, document.format);
      } catch {
        documentUrl = null;
      }
    }
    return { ...item, documentUrl };
  });

  res.json({ success: true, data: { ...result, items, counts } });
}

/** Private identity documents are only reachable through short-lived signed links. */
export function getApplicationDocumentUrl(publicId: string, format: string) {
  const cloudinary = getCloudinary();
  return cloudinary.url(publicId, {
    type: 'authenticated',
    sign_url: true,
    secure: true,
    format,
  });
}

export async function reviewApplication(req: Request, res: Response) {
  const admin = currentUser(req);
  const { id } = objectIdParamSchema.parse(req.params);
  const { decision, note } = decisionSchema.parse(req.body);

  await decideApplication(id, toObjectId(admin.id), decision, note);
  res.json({ success: true, data: { id, decision } });
}
