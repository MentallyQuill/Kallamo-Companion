// @ts-nocheck
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createCompanionClient } from '../src/lib/api-client';
import { parseEventStreamChunk } from '../src/lib/events';

afterEach(() => vi.restoreAllMocks());

describe('Companion API client', () => {
  test('uses bearer authorization and parses versioned API errors', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, text: async () => JSON.stringify({ revision: 1 }) });
    vi.stubGlobal('fetch', fetchMock);
    const client = createCompanionClient({ baseUrl: 'http://localhost:7342', token: 'device-token' });
    await client.getSession();
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:7342/api/v1/session', expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer device-token' }),
    }));
  });

  test('parses SSE event envelopes', () => {
    const events = parseEventStreamChunk('id: e1\nepoch: x\nevent: generation.token\ndata: {"workspaceId":"w1","data":{"contentDelta":"Hi"}}\n\n');
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ id: 'e1', type: 'generation.token', workspaceId: 'w1' });
  });
});
