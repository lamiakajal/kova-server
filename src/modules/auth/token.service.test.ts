import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';

const ISSUER = 'http://issuer.test';
const AUDIENCE = 'http://audience.test';

let server: Server;
let signingKey: CryptoKey;
let foreignKey: CryptoKey;
let verifyAccessToken: (token: string) => Promise<string>;

async function sign(key: CryptoKey, overrides: { issuer?: string; expiresIn?: string } = {}) {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'EdDSA', kid: 'test-key' })
    .setSubject('user-42')
    .setIssuer(overrides.issuer ?? ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(overrides.expiresIn ?? '5m')
    .sign(key);
}

before(async () => {
  const pair = await generateKeyPair('EdDSA', { extractable: true });
  signingKey = pair.privateKey;
  foreignKey = (await generateKeyPair('EdDSA')).privateKey;

  const publicJwk = { ...(await exportJWK(pair.publicKey)), kid: 'test-key', alg: 'EdDSA' };
  server = createServer((_req, res) => {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ keys: [publicJwk] }));
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));

  process.env.NODE_ENV = 'test';
  process.env.CLIENT_URL = 'http://localhost:3000';
  process.env.MONGODB_URI = 'mongodb://localhost:27017';
  process.env.JWKS_URL = `http://localhost:${(server.address() as AddressInfo).port}/jwks`;
  process.env.JWT_ISSUER = ISSUER;
  process.env.JWT_AUDIENCE = AUDIENCE;

  ({ verifyAccessToken } = await import('./token.service.js'));
});

after(() => {
  server.close();
});

describe('verifyAccessToken', () => {
  it('returns the subject of a valid token', async () => {
    assert.equal(await verifyAccessToken(await sign(signingKey)), 'user-42');
  });

  it('rejects a token signed with an unknown key', async () => {
    await assert.rejects(verifyAccessToken(await sign(foreignKey)));
  });

  it('rejects a token from a different issuer', async () => {
    await assert.rejects(
      verifyAccessToken(await sign(signingKey, { issuer: 'http://attacker.test' })),
    );
  });

  it('rejects an expired token', async () => {
    await assert.rejects(verifyAccessToken(await sign(signingKey, { expiresIn: '-1m' })));
  });
});
