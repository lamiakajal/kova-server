/**
 * Seeds demo categories, sellers and listings so the marketplace has content to browse.
 * Safe to run repeatedly: records are matched by slug, email or title and updated in place.
 *
 * Usage: npm run seed
 */
import type { ObjectId } from 'mongodb';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { ensureIndexes } from '../config/indexes.js';
import type { ListingCondition, ListingStatus } from '../modules/listings/listing.types.js';

const categories = [
  {
    slug: 'electronics',
    name: 'Electronics',
    description: 'Phones, audio, laptops and everyday tech.',
  },
  {
    slug: 'furniture',
    name: 'Furniture',
    description: 'Sofas, desks, storage and design pieces for every room.',
  },
  {
    slug: 'vehicles',
    name: 'Vehicles',
    description: 'Cars, bicycles and two-wheelers, ready for a new owner.',
  },
  {
    slug: 'books',
    name: 'Books',
    description: 'Collections, textbooks and out-of-print favourites.',
  },
  {
    slug: 'fashion',
    name: 'Fashion',
    description: 'Pre-loved clothing, footwear and accessories.',
  },
  {
    slug: 'home-appliances',
    name: 'Home Appliances',
    description: 'Kitchen and household appliances in working order.',
  },
  {
    slug: 'art-collectibles',
    name: 'Art & Collectibles',
    description: 'Prints, vintage cameras and collectible finds.',
  },
  {
    slug: 'sports-outdoors',
    name: 'Sports & Outdoors',
    description: 'Gear for the mountains, the water and the road.',
  },
];

const sellers = [
  {
    key: 'north-street',
    name: 'Elena Marques',
    email: 'seller.northstreet@kova.demo',
    businessName: 'North Street Vintage',
    businessDescription: 'Carefully restored furniture, books and homeware from Lisbon.',
  },
  {
    key: 'parallel',
    name: 'Daniel Okafor',
    email: 'seller.parallel@kova.demo',
    businessName: 'Parallel Goods',
    businessDescription:
      'Refurbished electronics and appliances, tested and photographed honestly.',
  },
  {
    key: 'wayfarer',
    name: 'Mia Lindqvist',
    email: 'seller.wayfarer@kova.demo',
    businessName: 'Wayfarer Supply',
    businessDescription: 'Outdoor gear, bikes and fashion, curated across three continents.',
  },
] as const;

type SellerKey = (typeof sellers)[number]['key'];

interface SeedListing {
  slug: string;
  title: string;
  description: string;
  price: number;
  category: string;
  condition: ListingCondition;
  location: string;
  seller: SellerKey;
  featured?: boolean;
  views: number;
  status?: ListingStatus;
}

const listings: SeedListing[] = [
  {
    slug: 'refurbished-iphone-13',
    title: 'Refurbished iPhone 13, 128GB',
    description:
      'Midnight colour, battery health at 91 percent, new screen protector fitted. Unlocked and factory reset, with the original box and a new cable.',
    price: 410,
    category: 'electronics',
    condition: 'refurbished',
    location: 'Toronto, Canada',
    seller: 'parallel',
    featured: true,
    views: 184,
  },
  {
    slug: 'sony-wh-1000xm4-headphones',
    title: 'Sony WH-1000XM4 Wireless Headphones',
    description:
      'Noise cancelling headphones in black. Ear pads replaced last year, comes with the case and all original cables. Works perfectly.',
    price: 140,
    category: 'electronics',
    condition: 'used',
    location: 'Berlin, Germany',
    seller: 'parallel',
    views: 97,
  },
  {
    slug: 'mid-century-walnut-sideboard',
    title: 'Mid-Century Walnut Sideboard',
    description:
      'Solid walnut sideboard with sliding doors and tapered legs. Restored finish, minor wear on the top edge, very sturdy.',
    price: 520,
    category: 'furniture',
    condition: 'used',
    location: 'Lisbon, Portugal',
    seller: 'north-street',
    featured: true,
    views: 231,
  },
  {
    slug: 'ergonomic-office-chair',
    title: 'Ergonomic Office Chair with Lumbar Support',
    description:
      'Mesh back, adjustable arms and headrest. Used for six months in a home office and in excellent condition.',
    price: 180,
    category: 'furniture',
    condition: 'like-new',
    location: 'Singapore',
    seller: 'parallel',
    views: 76,
  },
  {
    slug: 'honda-civic-hatchback-2017',
    title: '2017 Honda Civic Hatchback',
    description:
      'Automatic, 64,000 km, full service history and two keys. One owner, non-smoker, new tyres fitted this spring.',
    price: 11800,
    category: 'vehicles',
    condition: 'used',
    location: 'Austin, United States',
    seller: 'wayfarer',
    featured: true,
    views: 342,
  },
  {
    slug: 'brompton-folding-bicycle',
    title: 'Brompton Folding Bicycle, 6-Speed',
    description:
      'Fully serviced with a new chain and brake pads. Folds in seconds and fits under a desk. Includes a front carrier block.',
    price: 780,
    category: 'vehicles',
    condition: 'refurbished',
    location: 'Melbourne, Australia',
    seller: 'wayfarer',
    views: 158,
  },
  {
    slug: 'penguin-classics-collection',
    title: 'Penguin Classics Collection, 24 Volumes',
    description:
      'Black spine editions in a mix of fiction and philosophy. Light shelf wear, no writing inside, sold as one set.',
    price: 95,
    category: 'books',
    condition: 'used',
    location: 'Lisbon, Portugal',
    seller: 'north-street',
    featured: true,
    views: 64,
  },
  {
    slug: 'architecture-design-hardcovers',
    title: 'Architecture and Design Hardcover Set',
    description:
      'Five large format books on modernist architecture and industrial design. Dust jackets intact, like new.',
    price: 60,
    category: 'books',
    condition: 'like-new',
    location: 'Lisbon, Portugal',
    seller: 'north-street',
    views: 41,
  },
  {
    slug: 'leather-chelsea-boots',
    title: 'Leather Chelsea Boots, Size 42',
    description:
      'Full grain leather with a Goodyear welt. Resoled once, worn a handful of times since, polished and ready to wear.',
    price: 85,
    category: 'fashion',
    condition: 'like-new',
    location: 'Berlin, Germany',
    seller: 'wayfarer',
    featured: true,
    views: 89,
  },
  {
    slug: 'vintage-trench-coat',
    title: 'Vintage Cotton Trench Coat',
    description:
      'Classic double breasted cut in stone, size medium. Fully lined, belt included, a few faint marks on the cuffs.',
    price: 120,
    category: 'fashion',
    condition: 'used',
    location: 'Toronto, Canada',
    seller: 'wayfarer',
    views: 55,
  },
  {
    slug: 'breville-espresso-machine',
    title: 'Breville Espresso Machine with Grinder',
    description:
      'Built-in conical burr grinder and steam wand. Descaled and serviced, comes with portafilters and a tamper.',
    price: 260,
    category: 'home-appliances',
    condition: 'refurbished',
    location: 'Melbourne, Australia',
    seller: 'parallel',
    featured: true,
    views: 143,
  },
  {
    slug: 'dyson-v10-cordless-vacuum',
    title: 'Dyson V10 Cordless Vacuum',
    description:
      'Strong suction with three attachments and a wall dock. New battery fitted, runs for about 50 minutes on eco mode.',
    price: 210,
    category: 'home-appliances',
    condition: 'used',
    location: 'Singapore',
    seller: 'parallel',
    views: 70,
  },
  {
    slug: 'framed-jazz-poster-1960s',
    title: 'Framed 1960s Jazz Festival Poster',
    description:
      'Original print in a new oak frame with museum glass. Colours are well preserved, with minor creasing at one corner.',
    price: 150,
    category: 'art-collectibles',
    condition: 'used',
    location: 'Lisbon, Portugal',
    seller: 'north-street',
    featured: true,
    views: 112,
  },
  {
    slug: 'pentax-k1000-film-camera',
    title: 'Pentax K1000 35mm Film Camera',
    description:
      'Mechanical SLR with a 50mm f/2 lens. Light seals renewed, shutter tested across all speeds, leather strap included.',
    price: 240,
    category: 'art-collectibles',
    condition: 'used',
    location: 'Berlin, Germany',
    seller: 'north-street',
    views: 166,
  },
  {
    slug: 'snowboard-with-bindings',
    title: 'All-Mountain Snowboard with Bindings',
    description:
      '157 cm board with medium flex bindings, waxed and edges tuned this season. Some topsheet scratches, base is clean.',
    price: 190,
    category: 'sports-outdoors',
    condition: 'used',
    location: 'Toronto, Canada',
    seller: 'wayfarer',
    views: 59,
  },
  {
    slug: 'four-person-camping-tent',
    title: 'Four-Person Backpacking Tent',
    description:
      'Two-door freestanding tent, used on two trips only. Comes with footprint, pegs and a compression bag.',
    price: 75,
    category: 'sports-outdoors',
    condition: 'like-new',
    location: 'Austin, United States',
    seller: 'wayfarer',
    featured: true,
    views: 48,
  },
  {
    slug: 'pending-review-sample',
    title: 'Walnut Desk Lamp (awaiting review)',
    description: 'This listing is waiting for moderator approval and is not visible to the public.',
    price: 45,
    category: 'furniture',
    condition: 'used',
    location: 'Lisbon, Portugal',
    seller: 'north-street',
    views: 0,
    status: 'pending',
  },
];

const DAY = 24 * 60 * 60 * 1000;

async function main() {
  const db = await connectDatabase();
  await ensureIndexes();

  const categoryIds = new Map<string, ObjectId>();
  for (const category of categories) {
    const result = await db.collection('categories').findOneAndUpdate(
      { slug: category.slug },
      {
        $set: {
          name: category.name,
          description: category.description,
          image: `/images/categories/${category.slug}.jpg`,
          isActive: true,
        },
        $setOnInsert: { slug: category.slug, createdAt: new Date() },
      },
      { upsert: true, returnDocument: 'after' },
    );
    categoryIds.set(category.slug, result!._id as ObjectId);
  }

  const sellerIds = new Map<SellerKey, ObjectId>();
  for (const seller of sellers) {
    const result = await db.collection('users').findOneAndUpdate(
      { email: seller.email },
      {
        $set: {
          name: seller.name,
          role: 'seller',
          sellerStatus: 'approved',
          businessName: seller.businessName,
          businessDescription: seller.businessDescription,
          isBanned: false,
          emailVerified: true,
          updatedAt: new Date(),
        },
        $setOnInsert: {
          email: seller.email,
          wishlist: [],
          createdAt: new Date(Date.now() - 90 * DAY),
        },
      },
      { upsert: true, returnDocument: 'after' },
    );
    sellerIds.set(seller.key, result!._id as ObjectId);
  }

  const now = Date.now();
  for (const [index, listing] of listings.entries()) {
    const sellerId = sellerIds.get(listing.seller)!;
    const createdAt = new Date(now - (index + 1) * 2 * DAY);

    await db.collection('listings').updateOne(
      { title: listing.title, sellerId },
      {
        $set: {
          description: listing.description,
          images: [`/images/listings/${listing.slug}.jpg`],
          price: listing.price,
          categoryId: categoryIds.get(listing.category)!,
          condition: listing.condition,
          location: listing.location,
          status: listing.status ?? 'approved',
          isFeatured: listing.featured ?? false,
          views: listing.views,
          updatedAt: new Date(),
        },
        $setOnInsert: { title: listing.title, sellerId, createdAt },
      },
      { upsert: true },
    );
  }

  console.info(
    `Seeded ${categories.length} categories, ${sellers.length} sellers and ${listings.length} listings`,
  );
}

main()
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
