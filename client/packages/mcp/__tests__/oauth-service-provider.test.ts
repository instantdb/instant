import { expect, test } from 'vitest';
import type { InstantAdminDatabase } from '@instantdb/admin';
import type { OAuthClientInformationFull } from '@modelcontextprotocol/sdk/shared/auth.js';
import type { AppSchema } from '../src/db/instant.schema.ts';
import { ServiceProvider } from '../src/oauth-service-provider.ts';

const client: OAuthClientInformationFull = {
  client_id: 'client-id',
  redirect_uris: [],
};

function fakeDb() {
  const updates: any[] = [];
  const chunk = {
    update(attrs: any) {
      updates.push(attrs);
      return chunk;
    },
    link: () => chunk,
  };
  const anyKey = (value: any) => new Proxy({}, { get: () => value });
  const db = {
    query: async () => ({
      mcpRefreshTokens: [
        {
          id: 'refresh-token-id',
          scope: 'apps-read',
          client: { client_id: client.client_id },
          instantToken: { id: 'instant-token-id' },
        },
      ],
    }),
    tx: anyKey(anyKey(chunk)),
    transact: async () => {},
  } as unknown as InstantAdminDatabase<AppSchema>;
  return { db, updates };
}

test('exchangeRefreshToken returns the remaining lifetime of the new token', async () => {
  const { db, updates } = fakeDb();
  const provider = new ServiceProvider(
    db,
    {
      clientId: 'id',
      clientSecret: 'secret',
      serverOrigin: 'http://localhost',
    },
    {} as ConstructorParameters<typeof ServiceProvider>[2],
  );

  const tokens = await provider.exchangeRefreshToken(client, 'rt_test');

  const remaining = (updates[0].expiresAt - Date.now()) / 1000;
  expect(remaining).toBeGreaterThan(0);
  expect(Math.abs(tokens.expires_in! - remaining)).toBeLessThan(5);
  expect(Number.isInteger(tokens.expires_in)).toBe(true);
});
