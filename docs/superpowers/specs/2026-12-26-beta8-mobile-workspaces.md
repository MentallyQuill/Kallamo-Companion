# Kallamo Companion `beta.8` — Multi-Workspace Mobile Expansion Specification

**Date:** 2026-12-26
**Target Release:** `beta.8`
**Repositories:** `E:\Kallamo\Fork` (desktop bridge + contracts) & `E:\Kallamo\Kallamo-Companion` (PWA client)

---

## 1. Objective & Design Scope

In `beta.7`, Kallamo Companion supports `chat` and `roleplay` while `writing`, `worldbuild`, `memory`, `files`, and `configuration` remain desktop-only shells (`capabilities.areas.<area> = 'shell'`).

`beta.8` expands Kallamo Companion into **all five remaining workspace areas** with a cohesive, mobile-first initial slice for every area—designed specifically for touch screens, portrait phones, virtual keyboards, and quick companion workflows rather than miniaturized desktop panes.

### Core Mobile Design Principles
1. **Companion-Native Workflows First:** Prioritize reading, mid-session lookup, AI update triage, lightweight creation/editing, and session configuration. Desktop-only structural tools (3-column entity template designers, `.klwb`/`.klkb` package diffing, print A4/PDF pagination, global API/Library authoring) get an explicit, quiet *"Continue on Desktop"* note rather than broken miniature UI.
2. **Zero Hover / Zero Drag-Only Traps:** Every row action uses an always-visible `44 × 44px` control or `AnchoredMenu` (max 4 valid-transition items), `text-[16px]` inputs to prevent iOS zoom, and `useVisibleViewport` + `useOverlayBack` for virtual keyboards and back-button navigation.
3. **Visual Parity & No-Emoji Rule:** Strictly reuse Kallamo's semantic tokens (`tokens.css`: entity colors, memory mode colors, `.writing-prose` diff tokens, surface depth layers) and Lucide SVGs—zero emoji in Companion UI chrome.
4. **Backward-Compatible Capability Negotiation:** `GET /api/v1/capabilities` upgrades `areas.{writing,worldbuild,memory,files,configuration}` from `'shell'` to `'full'` only when the corresponding host adapter is registered, preserving clean degradation against `beta.7` bridges.

---

## 2. Shared Shell & Navigation Architecture

- **Area-Adaptive Header Slot (`WorkspaceShell.tsx`):** Keep `[ Back ] [ Workspace Title / Area ▾ ] [ Primary Area Action ] [ Settings ]`:
  - `chat` / `roleplay`: `Scene` (existing `SceneSheet` drawer)
  - `writing`: `Chapters` (opens chapter/folder drawer)
  - `worldbuild`: `Review` (when pending > 0) or `Overview`
  - `memory`: `Recall` (opens retrieval test sheet)
  - `files`: `Upload` (opens phone file/photo upload flow)
  - `configuration`: `Scene` when Roleplay is enabled, otherwise subtle auto-save indicator
- **AreaSwitcher (`AreaSwitcher.tsx`):** Removes `Desktop` tags whenever `capabilities.areas[area] === 'full'` and surfaces subtle attention badges when passed.
- **Cross-Workspace Navigation:**
  - `SceneSheet` pending review notice links directly to Worldbuild's Review Queue instead of telling the user to switch to desktop.
  - `.wd-entity-ref` spans in Writing open an entity peek sheet with a jump to that entity in Worldbuild.
  - Configuration's Roleplay section offers direct jumps to `SceneSheet` and Worldbuild.
- **SSE Event Fan-Out:** Extend `EVENT_TYPES` with `writing.changed`, `worldbuild.changed`, `memory.changed`, `files.changed`, and `configuration.changed` so desktop/other-device edits refresh the active Companion workspace automatically.

---

## 3. Initial Ship Scope per Workspace

### 3.1 Writing — "Pocket Manuscript & Co-Writer"
- **Bridge (`adapters/writing.js`):**
  - `GET /api/v1/workspaces/:workspaceId/writing` (folder tree, chapter list with computed word counts, status flags, directives count, last open doc)
  - `GET /api/v1/workspaces/:workspaceId/writing/documents/:documentId` (ProseMirror JSON content, notes, analyses, pending suggestions, in-world metadata, revision)
  - `POST / PATCH / DELETE` documents (optimistic `expectedRevision` -> `409 writing_conflict`, resets `vectorized = 0` on content change, cleans dependent rows on delete)
  - `POST / PATCH / DELETE` folders (with cycle protection)
  - `GET / POST / PATCH / DELETE` workspace `pinned_directives`
  - `POST / PATCH / DELETE` per-chapter `document_notes` (open/resolved)
  - `POST .../suggestions/:suggestionId/resolve` (accept or reject pending AI suggestions)
- **Mobile UI (`src/features/writing/`):**
  - Fluid single-column manuscript view (**Read Mode** default to prevent accidental keyboard popups, explicit **Edit Mode** toggle).
  - **Dark Reader vs. Chapter Paper** toggle so white A4 desktop chapters don't glare on phones at night.
  - Clean lossless ProseMirror JSON renderer (`ProseRenderer.tsx`) supporting headings, marks, blockquotes, lists, hr, scrollable tables, and interactive `.wd-entity-ref` entity-peek taps.
  - Mobile-safe Markdown/prose editor with keyboard-docked formatting helpers (`H2`, `Bold`, `Italic`, `Quote`, `Scene Break`) and `Cancel / Save` bar (preserving rich desktop nodes safely when untouched).
  - `ChapterDrawer` sidebar with nested folders, create/rename/move/delete menus, and `Review` / `In-world` badges.
  - Bottom utility bar opening sheets for **Notes**, **Analyses**, **Directives**, and **Word Goal**.
  - Inline pending AI suggestion diff review bar (`Accept` / `Reject`).
- **Deferred to Desktop:** Print Page Setup (A4/margins), PDF pagination, Book Export, `.docx`/`.pdf` Import, system local font picker, mouse table col-resize.

### 3.2 Worldbuild — "Field Guide & Review Inbox"
- **Bridge (`adapters/worldbuild.js`):**
  - `GET /api/v1/workspaces/:workspaceId/worldbuild` (entities summary, type counts, review counts, recent world changes, calendar/clock summary)
  - `GET /api/v1/workspaces/:workspaceId/worldbuild/entities/:entityId` (full entity fields, custom fields & definitions, lore, portrait/background mediaId, resolved outgoing & incoming links/inventory/relationships, roleplay resources/skills/conditions, knowledge/memories summary, pending `_enrichPending` updates)
  - `POST / PATCH / DELETE` entities (optimistic `expectedRevision` -> `409 worldbuild_conflict`)
  - `POST .../entities/:entityId/review` (keep/dismiss proposed entity, accept/reject all or per-field staged AI updates)
  - `GET / POST / PATCH / DELETE` workspace facts (`worldbuild_facts` / safe fallback)
  - `GET /api/v1/workspaces/:workspaceId/worldbuild/calendar` (calendar structure, current story day, chronological entries)
- **Mobile UI (`src/features/worldbuild/`):**
  - **Worldbuild Hub:** Sticky search + `+ Create` sheet, prominent **Review Inbox Banner**, 4-tab switcher (**Entities**, **Calendar**, **Facts**, **Overview**).
  - **Entities:** Type filter chips with Kallamo entity colors & counts, capped-indent **Location Tree / Flat** toggle, portraits via `MediaImage` (initials fallback).
  - **Entity Detail:** Compact hero header with type wash/location cover, aliases, `AI Policy` instant selector (`Open` / `Review` / `Locked`), sticky pill tabs (`Review`, `Data`, `Connections`, `Inventory`, `Knowledge`), tap-to-reveal **Spoilers**, visual `−100..+100` relationship gauges, and inline section edit sheet.
  - **Step-Through Review Queue:** Focused card-by-card triage (`Reject` | `Skip` | `Accept`) with expandable passage evidence.
  - **Calendar & Facts:** Agenda-first Calendar timeline grouped by month/season with story day highlight & spoiler-date toggle; searchable Facts feed with quick add/edit/delete.
- **Deferred to Desktop:** 3-column Entity Template Designer, Bulk Multi-Select & Merge, Calendar Structure Customization, `.klwb` Import/Export, local-file Create with AI, portrait crop framing.

### 3.3 Memory — "Context & Recall Manager"
- **Bridge (`adapters/memory.js`):**
  - `GET /api/v1/workspaces/:workspaceId/memory` (Always-on token meter, Always-on / Searchable / History items with roleplay/chat split, active profiles for scoping, World Index summary)
  - `POST / PATCH / DELETE` manual notes (mode switching `always` ↔ `searchable`, enable/disable, keywords, profile scoping)
  - `PATCH /api/v1/workspaces/:workspaceId/memory/files/:fileName` (toggle enabled, switch strategy `constant` ↔ `rag_search`, profile scoping)
  - `GET /api/v1/workspaces/:workspaceId/memory/files/:fileName/chunks` & `PATCH / DELETE .../chunks/:chunkId` (inspect, edit with `manuallyEdited = 1`, toggle, delete)
  - `GET / PATCH / DELETE` history summaries (recap + hydrated transcript messages, rename, delete)
  - `POST /api/v1/workspaces/:workspaceId/memory/search` (retrieval test over workspace chunks & memory blocks)
- **Mobile UI (`src/features/memory/`):**
  - Always-on token budget bar, mode filter pills (`All`, `Always on`, `Searchable`, `History`), search bar, `+ Note` action, header `Recall` test sheet.
  - Touch cards with always-visible Enable/Disable switch and `⋯` `AnchoredMenu`.
  - Full-screen viewport-aware `NoteEditorDialog`, searchable file **Chunk Inspector**, **Summary Recap & Transcript Reader** (reusing `MessageMarkdown`), and **Recall Test** bottom sheet.
- **Deferred to Desktop:** Bulk multi-select delete, `.klkb` ZIP export/import.

### 3.4 Files — "Workspace Media & Attachments Vault"
- **Bridge (`adapters/files.js` + `media.js` + `server.js`):**
  - Extend signed media streaming (`/api/v1/media/:mediaId`) with `file:<workspaceId>:<name>` (strictly jailed to `ChatHistory/<workspaceId>/Files/`) and **HTTP `Range` (`206 Partial Content`)** support for mobile `<video>` / `<audio>` playback and safe downloads.
  - `GET /api/v1/workspaces/:workspaceId/files` (disk files with size, category, pin state, memory status, signed mediaId + AI-generated inline images from messages)
  - `POST /api/v1/workspaces/:workspaceId/files` (JSON base64 upload capped safely at 15MB, filename sanitization, duplicate handling, optional memory registration)
  - `GET /api/v1/workspaces/:workspaceId/files/:fileName/preview` (UTF-8 text/code or extracted text preview + signed URL)
  - `PATCH /api/v1/workspaces/:workspaceId/files/:fileName` (pin/unpin)
  - `DELETE /api/v1/workspaces/:workspaceId/files/:fileName` (removes disk file, KB file, chunks, and pin)
- **Mobile UI (`src/features/files/`):**
  - Search bar, full category pills (`All`, `Images`, `Videos`, `Audio`, `Documents`, `Code`), Grid/List toggle, header `Upload` button (native file/photo picker).
  - Always-visible `⋯` `AnchoredMenu` (`Pin / Unpin`, `Download`, `Delete` with memory warning).
  - Mobile-resilient `FilePreviewSheet` (lightbox image, Range-streamed `<video playsInline>` / `<audio>`, `CodeBlock` / `MessageMarkdown`, extracted text + Download fallback for PDF/DOCX).

### 3.5 Configuration — "Workspace Control Center"
- **Bridge (`adapters/configuration.js`):**
  - `GET /api/v1/workspaces/:workspaceId/configuration` (per-workspace profiles/workflows toggles, context & archive budgets, Writing Desk settings, Roleplay & Narrative State policies/opening scenario/pending approvals, workspace appearance)
  - `PATCH /api/v1/workspaces/:workspaceId/configuration` (validated partial updates persisted to SQLite, emitting `configuration.changed` & `workspace.changed`)
  - `POST /api/v1/workspaces/:workspaceId/configuration/approvals/:approvalId` (approve/reject pending roleplay/narrative items)
- **Mobile UI (`src/features/configuration/`):**
  - Scannable **Summary Hub** with inline Experience Mode toggle (`Standard` / `Roleplay`) and 5 tappable drill-down sections showing live values and attention badges.
  - Clean single-column drill-downs: **Profiles & Workflows**, **Context & Memory** (token preset chips + archive meter), **Roleplay & Narrative State** (quick `Open Scene`, Opening Scenario, Update Policy cards, Entity Creation sheet, Approvals list), **Writing Desk**, and **Workspace Appearance** (live bubble preview + opacity sliders).
- **Deferred to Desktop:** Global API Connections, Profile System Prompts, Workflow Editor, Variables, Database Backups.

---

## 4. Verification Plan
1. **Desktop Bridge (`Fork`):** Unit & integration tests for all 5 new adapters, contracts, HTTP Range streaming, file upload jail/validation, and OpenAPI parity (`npx vitest run tests/companion`).
2. **Contract Sync (`Kallamo-Companion`):** Sync identical `docs/companion-openapi.yaml` in both repos and run `npm run contract:sync` + `npm run contract:check`.
3. **Companion UI (`Kallamo-Companion`):** Unit/component tests covering all 5 workspace screens, `AreaSwitcher` capabilities, shell adaptation, and regression tests (`npm test`, `npm run typecheck`, `npm run build`).
4. **Full Integration Check:** Verify `Fork` `npm run build:companion` succeeds cleanly so desktop packaging stays green.
