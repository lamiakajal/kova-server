import type { ObjectId } from 'mongodb';

export const listingConditions = ['new', 'like-new', 'used', 'refurbished'] as const;
export type ListingCondition = (typeof listingConditions)[number];

export const listingStatuses = [
  'pending',
  'approved',
  'rejected',
  'sold',
  'active',
  'removed',
  'suspended',
] as const;
export type ListingStatus = (typeof listingStatuses)[number];

/** Statuses that are visible on the public marketplace. */
export const PUBLIC_LISTING_STATUSES: ListingStatus[] = ['approved', 'active'];

export interface ListingDocument {
  _id: ObjectId;
  title: string;
  description: string;
  images: string[];
  price: number;
  categoryId: ObjectId;
  condition: ListingCondition;
  location: string;
  sellerId: ObjectId;
  status: ListingStatus;
  isFeatured: boolean;
  views: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListingDto {
  id: string;
  title: string;
  description: string;
  images: string[];
  price: number;
  condition: ListingCondition;
  location: string;
  status: ListingStatus;
  isFeatured: boolean;
  views: number;
  rejectionReason: string | null;
  createdAt: string;
  category: { id: string; name: string; slug: string } | null;
  seller: {
    id: string;
    name: string;
    businessName: string | null;
    image: string | null;
    verified: boolean;
    memberSince: string | null;
    rating?: { average: number | null; count: number };
  } | null;
}

export interface PaginatedListings {
  items: ListingDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
