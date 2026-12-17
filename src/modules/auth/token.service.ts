import { createRemoteJWKSet, jwtVerify } from 'jose';
import { env } from '../../config/env.js';

const jwks = createRemoteJWKSet(new URL(env.JWKS_URL), {
  cooldownDuration: 30_000,
  cacheMaxAge: 10 * 60_000,
});

/**
 * Verifies a Better Auth JWT against the client's public JWKS and returns the account id.
 * Throws when the signature, issuer, audience or expiry check fails.
 */
export async function verifyAccessToken(token: string): Promise<string> {
  const { payload } = await jwtVerify(token, jwks, {
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });

  if (!payload.sub) {
    throw new Error('Token has no subject');
  }

  return payload.sub;
}
