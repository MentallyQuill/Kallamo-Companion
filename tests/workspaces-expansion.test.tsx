// @ts-nocheck
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { AreaSwitcher } from '../src/features/workspace/AreaSwitcher';
import { WorkspaceShell } from '../src/features/workspace/WorkspaceShell';
import { SceneSheet } from '../src/features/roleplay/SceneSheet';
import { WritingScreen } from '../src/features/writing/WritingScreen';
import { WorldbuildScreen } from '../src/features/worldbuild/WorldbuildScreen';
import { MemoryScreen } from '../src/features/memory/MemoryScreen';
import { FilesScreen } from '../src/features/files/FilesScreen';
import { ConfigurationScreen } from '../src/features/configuration/ConfigurationScreen';
import {
  countDocumentWords, hasRichDesktopNodes, isLightHex, markdownToProseMirror, proseMirrorToMarkdown,
} from '../src/features/writing/prose';
import { createCompanionClient } from '../src/lib/api-client';

const noopClient = createCompanionClient({ baseUrl: 'http://127.0.0.1:47343', token: 'tok' });

describe('beta.8 multi-workspace Companion UI & helpers', () => {
  test('AreaSwitcher hides Desktop badges when bridge advertises full capabilities', () => {
    const fullCaps = {
      areas: {
        chat: 'full', roleplay: 'full', writing: 'full', worldbuild: 'full',
        memory: 'full', files: 'full', configuration: 'full',
      },
    };
    const fullMarkup = renderToStaticMarkup(<AreaSwitcher active="writing" onChange={() => {}} capabilities={fullCaps} />);
    expect(fullMarkup).toContain('Writing');
    expect(fullMarkup).toContain('Worldbuild');
    expect(fullMarkup).toContain('Configuration');
    expect(fullMarkup).toContain('kg-workspace');
    expect(fullMarkup).toContain('kg-writing');
    expect(fullMarkup).toContain('kg-worldbuild');
    expect(fullMarkup).toContain('kg-memory');
    expect(fullMarkup).not.toContain('Desktop');

    const shellMarkup = renderToStaticMarkup(<AreaSwitcher active="chat" onChange={() => {}} capabilities={{ areas: { chat: 'full', roleplay: 'full', writing: 'shell' } }} />);
    expect(shellMarkup).toContain('Desktop');
  });

  test('WorkspaceShell renders custom area header action and defaults to Scene', () => {
    const custom = renderToStaticMarkup(
      <WorkspaceShell workspaceId="w1" area="writing" onAreaChange={() => {}} onBack={() => {}} onScene={() => {}} headerAction={<button type="button">Chapters</button>}>
        <div>Body</div>
      </WorkspaceShell>,
    );
    expect(custom).toContain('Chapters');
    expect(custom).not.toContain('aria-label="Scene / Changes"');

    const fallback = renderToStaticMarkup(
      <WorkspaceShell workspaceId="w1" area="roleplay" onAreaChange={() => {}} onBack={() => {}} onScene={() => {}}>
        <div>Body</div>
      </WorkspaceShell>,
    );
    expect(fallback).toContain('aria-label="Scene / Changes"');
  });

  test('SceneSheet links directly to Worldbuild review when available', () => {
    const markup = renderToStaticMarkup(
      <SceneSheet
        scene={{}} characters={[]} turns={[]} status={{ pendingReviewCount: 3, allModelCallsComplete: true }}
        onAdd={() => {}} onRemove={() => {}} onPresence={() => {}} onPatch={() => {}} onOpenReview={() => {}}
      />,
    );
    expect(markup).toContain('3');
    const htmlWithReview = renderToStaticMarkup(
      <SceneSheet
        scene={{}} characters={[]} turns={[]} status={{ pendingReviewCount: 2 }}
        onAdd={() => {}} onRemove={() => {}} onPresence={() => {}} onPatch={() => {}}
      />,
    );
    expect(htmlWithReview).toContain('2');
  });

  test('Writing ProseMirror <-> Markdown converter preserves headings, marks, lists, and detects rich desktop nodes', () => {
    const md = '## Chapter Two\n\nHermione spoke **softly** under *two moons*.\n\n> Remember the wards.\n\n- Wand\n- Cloak\n\n* * *';
    const pm = markdownToProseMirror(md);
    expect(countDocumentWords(pm)).toBe(16);
    expect(hasRichDesktopNodes(pm)).toBe(false);
    const roundTripped = proseMirrorToMarkdown(pm);
    expect(roundTripped).toContain('## Chapter Two');
    expect(roundTripped).toContain('**softly**');
    expect(roundTripped).toContain('*two moons*');
    expect(roundTripped).toContain('> Remember the wards.');
    expect(roundTripped).toContain('- Wand');

    expect(hasRichDesktopNodes({ type: 'doc', content: [{ type: 'table', content: [] }] })).toBe(true);
    expect(isLightHex('#ffffff')).toBe(true);
    expect(isLightHex('#222428')).toBe(false);
  });

  test('API client exposes all beta.8 workspace endpoints', () => {
    for (const method of [
      'getWriting', 'getWritingDocument', 'createWritingDocument', 'updateWritingDocument', 'deleteWritingDocument',
      'createWritingFolder', 'updateWritingFolder', 'deleteWritingFolder',
      'createWritingDirective', 'updateWritingDirective', 'deleteWritingDirective',
      'createWritingNote', 'updateWritingNote', 'deleteWritingNote', 'resolveWritingSuggestion',
      'getWorldbuild', 'getWorldbuildEntity', 'createWorldbuildEntity', 'updateWorldbuildEntity', 'deleteWorldbuildEntity', 'reviewWorldbuildEntity',
      'listWorldbuildFacts', 'createWorldbuildFact', 'updateWorldbuildFact', 'deleteWorldbuildFact', 'getWorldbuildCalendar',
      'getMemory', 'createMemoryNote', 'updateMemoryNote', 'deleteMemoryNote', 'updateMemoryFile', 'listMemoryFileChunks', 'updateMemoryChunk', 'deleteMemoryChunk',
      'getMemorySummary', 'updateMemorySummary', 'deleteMemorySummary', 'searchMemory',
      'listFiles', 'uploadFile', 'previewFile', 'updateFile', 'deleteFile',
      'getConfiguration', 'patchConfiguration', 'resolveApproval',
    ]) {
      expect(typeof (noopClient as any)[method]).toBe('function');
    }
  });

  test('all five workspace screens render initial loading states cleanly', () => {
    expect(renderToStaticMarkup(<WritingScreen client={noopClient} workspaceId="w1" />)).toContain('Loading Writing workspace');
    expect(renderToStaticMarkup(<WorldbuildScreen client={noopClient} workspaceId="w1" />)).toContain('Loading Worldbuild');
    expect(renderToStaticMarkup(<MemoryScreen client={noopClient} workspaceId="w1" experienceMode="roleplay" />)).toContain('Loading memory');
    expect(renderToStaticMarkup(<FilesScreen client={noopClient} workspaceId="w1" />)).toContain('Loading files');
    expect(renderToStaticMarkup(<ConfigurationScreen client={noopClient} workspaceId="w1" experienceMode="roleplay" />)).toContain('Loading configuration');
  });
});
