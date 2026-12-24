import type { createCompanionClient } from './api-client';

type CompanionClient = ReturnType<typeof createCompanionClient>;
type PairInput = { host: string; port: number; code: string; deviceName?: string };

export async function pairConnection(client: CompanionClient, { host, port, code, deviceName = 'Companion' }: PairInput) {
  const paired = await client.pair({ code, deviceName });
  client.setToken(paired.token);
  return { ...paired, host, port };
}
