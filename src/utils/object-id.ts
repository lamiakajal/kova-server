import { ObjectId } from 'mongodb';

/** Better Auth stores account ids as ObjectIds; convert the string form carried by tokens. */
export function toObjectId(id: string): ObjectId {
  return new ObjectId(id);
}
