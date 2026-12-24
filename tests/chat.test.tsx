// @ts-nocheck
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import { createDraftStore } from '../src/lib/drafts';
import { ChatMessageStore } from '../src/features/chat/message-store';
import { GenerationBubble } from '../src/features/chat/GenerationBubble';

describe('Companion chat', () => {
  test('preserves offline drafts without acknowledging sends', async () => {
    const drafts = createDraftStore();
    const client = { sendMessage: vi.fn().mockRejectedValue({ code: 'bridge_unavailable' }) };
    const store = new ChatMessageStore({ client, drafts, workspaceId: 'w1', thread: 'roleplay' });
    const result = await store.send('Keep this draft', 'p1');
    expect(result.error).toMatchObject({ code: 'bridge_unavailable' });
    expect(drafts.get('w1:roleplay')).toBe('Keep this draft');
  });

  test('restores an in-flight run snapshot', async () => {
    const client = {
      getRun: vi.fn().mockResolvedValue({ snapshot: { content: 'Partial', reasoning: 'Thinking', progress: { step: 2 } } }),
    };
    const store = new ChatMessageStore({ client, drafts: createDraftStore(), workspaceId: 'w1', thread: 'roleplay' });
    await store.restoreRun('r1');
    expect(store.streaming).toMatchObject({ content: 'Partial', reasoning: 'Thinking' });
    const html = renderToStaticMarkup(React.createElement(GenerationBubble, { streaming: store.streaming }));
    expect(html).toContain('Partial');
    expect(html).toContain('step 2');
  });

  test('paginates history and sends edit, regenerate, and cancel commands', async () => {
    const client = {
      listMessages: vi.fn().mockResolvedValue({ items: [{ id: 'm1' }], nextCursor: 'older', hasMore: true }),
      sendMessage: vi.fn().mockResolvedValue({ runId: 'r1' }),
      cancelRun: vi.fn().mockResolvedValue({}),
      getRun: vi.fn().mockResolvedValue({ snapshot: {} }),
    };
    const store = new ChatMessageStore({ client, drafts: createDraftStore(), workspaceId: 'w1', thread: 'roleplay' });
    await store.load();
    expect(store.messages).toHaveLength(1);
    expect(store.hasMore).toBe(true);
    await store.send('Edited', 'p1', { historyEdit: { messageId: 'm1', content: 'Edited' } });
    expect(client.sendMessage).toHaveBeenCalledWith('w1', expect.objectContaining({ historyEdit: { messageId: 'm1', content: 'Edited' } }));
    await store.send('Again', 'p1', { regenerateMessageId: 'm1' });
    expect(client.sendMessage).toHaveBeenCalledWith('w1', expect.objectContaining({ regenerateMessageId: 'm1' }));
    await store.cancel('r1');
    expect(client.cancelRun).toHaveBeenCalledWith('r1');
  });
});
