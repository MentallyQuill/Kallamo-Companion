// @ts-nocheck
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import { createCompanionClient } from '../src/lib/api-client';
import { pairConnection } from '../src/lib/connection';
import { createSessionStore } from '../src/lib/session-store';
import { WorkspacePicker } from '../src/features/workspaces/WorkspacePicker';

describe('Companion connection and workspaces', () => {
  test('pairs a saved host and activates a workspace', async () => {
    const client = {
      pair: vi.fn().mockResolvedValue({ deviceId: 'd1', token: 'new-token' }),
      setToken: vi.fn(),
      activateSession: vi.fn().mockResolvedValue({ workspaceId: 'w1', revision: 1 }),
    };
    const result = await pairConnection(client, { host: 'localhost', port: 7342, code: '123456', deviceName: 'Phone' });
    expect(client.pair).toHaveBeenCalledWith(expect.objectContaining({ code: '123456' }));
    expect(client.setToken).toHaveBeenCalledWith('new-token');
    const store = createSessionStore(client);
    await store.activateWorkspace('w1');
    expect(client.activateSession).toHaveBeenCalledWith(expect.objectContaining({ workspaceId: 'w1' }));
    expect(result.token).toBe('new-token');
  });

  test('replaces the bearer token on the API client', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, text: async () => JSON.stringify({ deviceId: 'd1', token: 'next-token' }) })
      .mockResolvedValueOnce({ ok: true, text: async () => JSON.stringify({ workspaceId: 'w1', revision: 1 }) });
    vi.stubGlobal('fetch', fetchMock);
    const client = createCompanionClient({ baseUrl: 'http://localhost:7342', token: 'old-token' });
    const paired = await client.pair({ code: '123456' });
    client.setToken(paired.token);
    await client.activateSession({ workspaceId: 'w1', area: 'chat', thread: 'chat' });
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer next-token');
  });

  test('shows a stale session instead of overwriting it', async () => {
    const client = {
      activateSession: vi.fn().mockRejectedValue({ code: 'session_conflict', current: { workspaceId: 'w2', revision: 4 } }),
    };
    const store = createSessionStore(client);
    store.session = { workspaceId: 'w1', revision: 2 };
    await store.activateWorkspace('w2');
    expect(store.session.workspaceId).toBe('w1');
    expect(store.error).toMatchObject({ code: 'session_conflict', current: { workspaceId: 'w2', revision: 4 } });
  });

  test('renders workspace cards and conflict guidance', () => {
    const html = renderToStaticMarkup(React.createElement(WorkspacePicker, {
      workspaces: [{ id: 'w1', title: 'The Lighthouse' }],
      error: { code: 'session_conflict', current: { workspaceId: 'w2' } },
      onSelect: () => {},
    }));
    expect(html).toContain('The Lighthouse');
    expect(html).toContain('newer session');
  });
});
