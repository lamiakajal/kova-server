import type { ObjectId } from 'mongodb';

export interface CategoryDocument {
  _id: ObjectId;
  name: string;
  slug: string;
  description: string;
  image: string;
  isActive: boolean;
  createdAt: Date;
}

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  listingCount: number;
}
