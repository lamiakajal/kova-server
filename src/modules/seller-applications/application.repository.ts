import { ObjectId, type Document } from 'mongodb';
import { getDatabase } from '../../config/database.js';
import { AppError } from '../../utils/app-error.js';
import { createNotification } from '../notifications/notification.repository.js';

const applications = () => getDatabase().collection('sellerApplications');
const users = () => getDatabase().collection('users');

interface NewApplication {
  userId: ObjectId;
  businessName: string;
  businessDescription: string;
  document: { publicId: string; format: string };
}

export async function submitApplication(input: NewApplication) {
  const account = await users().findOne({ _id: input.userId });
  if (!account) throw AppError.notFound('Account not found');

  const isRejectedSeller = account.role === 'seller' && account.sellerStatus === 'rejected';
  if (account.role === 'admin') throw AppError.forbidden();
  if (account.role === 'seller' && !isRejectedSeller) {
    throw AppError.conflict('You already have a seller account');
  }

  const existing = await applications().findOne({ userId: input.userId, status: 'pending' });
  if (existing) throw AppError.conflict('You already have an application under review');

  const now = new Date();
  const result = await applications().insertOne({
    userId: input.userId,
    businessName: input.businessName,
    businessDescription: input.businessDescription,
    nidOrDocument: input.document,
    source: 'upgrade',
    status: 'pending',
    reviewedBy: null,
    reviewedAt: null,
    note: null,
    createdAt: now,
  });

  // A previously rejected seller goes back to waiting for review.
  if (isRejectedSeller) {
    await users().updateOne({ _id: input.userId }, { $set: { sellerStatus: 'pending' } });
  }

  return result.insertedId.toString();
}

export async function findLatestApplication(userId: ObjectId) {
  const application = await applications().findOne({ userId }, { sort: { createdAt: -1 } });
  if (!application) return null;

  return {
    id: application._id.toString(),
    businessName: application.businessName as string,
    businessDescription: application.businessDescription as string,
    status: application.status as string,
    note: (application.note as string | null) ?? null,
    createdAt: application.createdAt as Date,
    reviewedAt: (application.reviewedAt as Date | null) ?? null,
  };
}

interface ListOptions {
  status?: 'pending' | 'approved' | 'rejected';
  page: number;
  limit: number;
}

export async function listApplications({ status, page, limit }: ListOptions) {
  const match: Document = status ? { status } : {};

  const [result] = await applications()
    .aggregate([
      { $match: match },
      {
        $facet: {
          items: [
            { $sort: { createdAt: -1, _id: -1 } },
            { $skip: (page - 1) * limit },
            { $limit: limit },
            {
              $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'user' },
            },
            { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
            {
              $project: {
                _id: 0,
                id: { $toString: '$_id' },
                status: 1,
                source: 1,
                businessName: 1,
                businessDescription: 1,
                note: { $ifNull: ['$note', null] },
                createdAt: 1,
                reviewedAt: { $ifNull: ['$reviewedAt', null] },
                document: { $ifNull: ['$nidOrDocument', null] },
                applicant: {
                  id: { $toString: '$user._id' },
                  name: '$user.name',
                  email: '$user.email',
                  image: { $ifNull: ['$user.image', null] },
                  role: '$user.role',
                },
              },
            },
          ],
          total: [{ $count: 'count' }],
          counts: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        },
      },
    ])
    .toArray();

  const total: number = result?.total?.[0]?.count ?? 0;
  return {
    items: result?.items ?? [],
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function countApplicationsByStatus() {
  const rows = await applications()
    .aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }])
    .toArray();
  const counts = { pending: 0, approved: 0, rejected: 0 };
  for (const row of rows) {
    if (row._id in counts) counts[row._id as keyof typeof counts] = row.count;
  }
  return counts;
}

export async function decideApplication(
  id: string,
  adminId: ObjectId,
  decision: 'approve' | 'reject',
  note?: string,
) {
  const application = await applications().findOne({ _id: new ObjectId(id) });
  if (!application) throw AppError.notFound('Application not found');
  if (application.status !== 'pending') {
    throw AppError.conflict('This application has already been reviewed');
  }

  const userId = application.userId as ObjectId;
  const account = await users().findOne({ _id: userId });
  if (!account) throw AppError.notFound('Applicant account no longer exists');

  const approved = decision === 'approve';

  // Claim the application first so concurrent decisions cannot both succeed.
  const claimed = await applications().updateOne(
    { _id: application._id, status: 'pending' },
    {
      $set: {
        status: approved ? 'approved' : 'rejected',
        reviewedBy: adminId,
        reviewedAt: new Date(),
        note: note ?? null,
      },
    },
  );
  if (claimed.modifiedCount === 0) {
    throw AppError.conflict('This application has already been reviewed');
  }

  if (approved) {
    await users().updateOne(
      { _id: userId },
      {
        $set: {
          role: 'seller',
          sellerStatus: 'approved',
          businessName: application.businessName,
          businessDescription: application.businessDescription,
        },
      },
    );
  } else if (account.role === 'seller') {
    // Seller accounts created at sign-up stay sellers, but cannot list.
    await users().updateOne({ _id: userId }, { $set: { sellerStatus: 'rejected' } });
  }

  await createNotification({
    userId,
    type: approved ? 'seller_approved' : 'seller_rejected',
    title: approved
      ? 'Your seller application was approved'
      : 'Your seller application was not approved',
    message: approved
      ? 'You can now create listings and start selling on Kova.'
      : (note ?? 'Your application did not meet our requirements. You may apply again.'),
    link: approved ? '/dashboard/seller' : '/dashboard/user/become-seller',
  });
}
