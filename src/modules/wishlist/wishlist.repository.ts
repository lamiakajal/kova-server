import { ObjectId } from 'mongodb';
import { getDatabase } from '../../config/database.js';
import { AppError } from '../../utils/app-error.js';
import { detailStages } from '../listings/listing.repository.js';
import { PUBLIC_LISTING_STATUSES, type ListingDto } from '../listings/listing.types.js';

const users = () => getDatabase().collection('users');
const listings = () => getDatabase().collection('listings');

const MAX_WISHLIST_SIZE = 200;

export async function getWishlistIds(userId: ObjectId): Promise<string[]> {
  const user = await users().findOne({ _id: userId }, { projection: { wishlist: 1 } });
  return Array.isArray(user?.wishlist) ? (user.wishlist as string[]) : [];
}

export async function addToWishlist(userId: ObjectId, listingId: string) {
  const listing = await listings().findOne(
    { _id: new ObjectId(listingId), status: { $in: PUBLIC_LISTING_STATUSES } },
    { projection: { _id: 1, sellerId: 1 } },
  );
  if (!listing) throw AppError.notFound('Listing not found');
  if ((listing.sellerId as ObjectId).equals(userId)) {
    throw AppError.badRequest('You cannot save your own listing');
  }

  const current = await getWishlistIds(userId);
  if (!current.includes(listingId) && current.length >= MAX_WISHLIST_SIZE) {
    throw AppError.conflict('Your wishlist is full');
  }

  await users().updateOne({ _id: userId }, { $addToSet: { wishlist: listingId } });
}

export async function removeFromWishlist(userId: ObjectId, listingId: string) {
  await users().updateOne({ _id: userId }, { $pull: { wishlist: listingId } } as never);
}

/** Saved listings that are still on the marketplace, newest first. */
export async function getWishlistListings(userId: ObjectId): Promise<ListingDto[]> {
  const ids = (await getWishlistIds(userId))
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));
  if (ids.length === 0) return [];

  const items = await listings()
    .aggregate([
      { $match: { _id: { $in: ids }, status: { $in: PUBLIC_LISTING_STATUSES } } },
      { $sort: { createdAt: -1, _id: -1 } },
      ...detailStages,
    ])
    .toArray();

  return items as ListingDto[];
}
