# Kallamo Companion mobile design specification

26 December 2026 · [Implementation plan](../plans/2026-12-26-mobile-editing-and-scene.md)

This specification records the final decisions for message editing, player control and scene presence. The icon rules apply throughout Companion.

## 1. Shared design language

Use Kallamo’s existing typography, size preferences, spacing, surfaces, borders, radii and theme colors. Keep ordinary status text muted. Use the accent (gold by default) for primary actions and the controlled character. Reserve the danger color in the cast menu for removal from the scene. Give actions at least 44 CSS pixels of touch height and icon buttons a 44 by 44 target.

**No emoji in Companion interface copy, controls, placeholders or fallback artwork.** Preserve user content, model replies, character names and imported material verbatim. Reuse matching Kallamo or Lucide SVGs. When a suitable icon is missing, draw an original scalable SVG with matching proportions, stroke weight, rounded caps and joins, and currentColor. Use initials for missing portraits. Hide decorative icons from assistive technology and give icon-only controls accessible names.

Apply ordinary actions without confirmation screens or success notices. Show the result in context. Prevent duplicate writes. On failure, preserve the relevant content and show a concise inline error.

## 2. Message editing

In Story, Roleplay and every chat offering Edit, both authors follow the same path. Tap Edit beneath a message, revise the source and tap Save or Cancel to return to the same chat.

- Open one full-screen writing surface over the mounted chat. Hide navigation, message actions, model selector and composer from view and interaction. No title, author label, toolbar, word count or resize handle.
- Load the original source with Markdown, whitespace and paragraph breaks intact. Use a borderless native multiline field with comfortable padding and Kallamo typography. Enter inserts a newline. Preserve native selection, copy and paste.
- Focus on opening so the browser can show its keyboard. Fit the visible viewport, browser chrome and safe areas. Only the field scrolls. Keep the caret visible. Keyboard dismissal expands the field. Preserve text and selection on rotation.
- Place **Cancel** followed by accent **Save** at bottom right, below the field and above the keyboard. Both remain visible during long edits. Disable Save for unchanged or whitespace-only text and while saving.
- Cancel immediately discards the edit. Save updates only the original message. Never send, regenerate or trim later history. Close on success. Preserve the unsent reply draft and reading position on both paths.
- On failure keep the edited text selectable and editable. Show “Couldn’t save changes. Try again.” near the controls. Retry with Save, continue editing, copy manually or cancel. No extra copy button or recovery dialog.

## 3. Scene at rest

Keep location, cast and turn history in the existing Scene panel. Each cast row has a portrait or initials, name, one short icon-and-text status line and an ellipsis. Avoid presence badges, checkboxes and selector grids. Keep review information distinct from presence.

Pin the controlled character first even if the participant list omits them. Show each entity once. Initially group the rest by Participating, Nearby and Observer, preserving source order within groups. Keep ordinary rows stable during interaction. A player switch can move the new player to the top. Avoid scroll jumps on refresh.

Show **Add** in the cast header. Show **Play as** beside it only when control is unassigned and the bridge supports changes. With a player assigned, their ellipsis provides access to the roster. Older bridges retain read-only player identification and ordinary cast management. Omit controls that cannot work.

## 4. Character actions

Tap the ellipsis to open one themed dropdown anchored to the row. Overlay the list without moving cards or turn history. Open upward when necessary. Stay inside the visible viewport with vertical scrolling if needed. Keep labels on one line at normal sizes. At high text scale allow wrapping before clipping. No horizontal scrolling.

The status line communicates current presence. Offer only valid transitions, in this order.

| Status | Actions in display order |
| --- | --- |
| Playing | Change player · Remove player control |
| Participating | Play as · Move nearby · Make observer · Remove from scene |
| Nearby | Play as · Bring into scene · Make observer · Remove from scene |
| Observer | Play as · Bring into scene · Move nearby · Remove from scene |

Limit menus to four actions. Separate **Remove from scene** with a subtle divider. Omit Play as for ineligible entities such as proposed characters. No checkmarks, current-state actions or nested menus. Close on action, outside tap, trigger toggle, Escape or Back. Dismissing the menu leaves Scene open. Restore focus to the trigger where possible.

- **Play as** switches directly in two taps including the ellipsis. Taking control promotes a nearby character or observer to participating. The former player remains a participant.
- **Change player** closes the menu and opens the existing inline searchable picker. Choosing a replacement applies the same switch.
- **Remove player control** clears the player setting and leaves the character participating. This replaces the earlier “No player character” picker option. The header Play as action returns.
- **Bring into scene**, **Move nearby** and **Make observer** move the character into exactly one presence group. A controlled character cannot change presence or leave until control is released.
- **Remove from scene** immediately removes ordinary cast membership. The character remains available in the roster.

## 5. Picker and synchronization

Reuse inline search by name and alias. Add excludes existing cast members. Player selection includes confirmed characters and creatures inside and outside the scene. Prioritize current cast, then sort remaining choices by name. Identify the current player without making them a redundant action. Exclude proposed entities. Reuse portraits and initials. Keep search and selection accessible above the keyboard.

Keep Scene open during changes. Update from the authoritative result and reflect desktop changes while the panel is open. Reject stale mutations, refresh current state and keep errors near the controls. Never show a failed switch as successful or render two Playing rows.

## 6. Boundaries

Larger portrait viewing, character detail pages, full roleplay settings, bulk controls, swipe gestures, edit history and regeneration from the editor are outside this work. A collapsible cast was suggested for large scenes and remains optional pending a separate decision. Preserve access to turn history without adding permanent controls in this pass.
