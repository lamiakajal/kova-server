import type { Request, Response } from 'express';
import { z } from 'zod';
import { getCloudinary } from '../../config/cloudinary.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/app-error.js';

const signSchema = z.object({
  purpose: z.enum(['listing', 'avatar', 'document', 'category']),
});

const folders = {
  listing: 'kova/listings',
  avatar: 'kova/avatars',
  document: 'kova/documents',
  category: 'kova/categories',
} as const;

/**
 * Issues a short-lived signature so the browser can upload straight to Cloudinary
 * without ever seeing the API secret. Identity documents are stored as private assets.
 */
export function signUpload(req: Request, res: Response) {
  const auth = req.auth;
  if (!auth) throw AppError.unauthorized();

  const { purpose } = signSchema.parse(req.body);

  if (purpose === 'listing' && !(auth.role === 'seller' && auth.sellerStatus === 'approved')) {
    throw AppError.forbidden('Only approved sellers can upload listing images');
  }
  if (purpose === 'category' && auth.role !== 'admin') {
    throw AppError.forbidden('Only administrators can upload category images');
  }
  if (purpose === 'document' && auth.role === 'admin') {
    throw AppError.forbidden();
  }

  const cloudinary = getCloudinary();
  const timestamp = Math.round(Date.now() / 1000);
  const folder = folders[purpose];
  const paramsToSign: Record<string, string | number> = { folder, timestamp };
  if (purpose === 'document') paramsToSign.type = 'authenticated';

  const signature = cloudinary.utils.api_sign_request(paramsToSign, env.CLOUDINARY_API_SECRET!);

  res.json({
    success: true,
    data: {
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      apiKey: env.CLOUDINARY_API_KEY,
      timestamp,
      folder,
      type: purpose === 'document' ? 'authenticated' : undefined,
      signature,
    },
  });
}
