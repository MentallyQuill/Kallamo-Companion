# Kallamo Companion beta.6 design specification

26 December 2026 · [Implementation plan](../plans/2026-12-26-beta6-appearance-and-cast.md) · [Beta.5 baseline](2026-12-26-mobile-editing-and-scene.md)

## Decisions

Keep the compact beta.5 Scene layout. Limit both character pickers to the active workspace. Give readers four precise, device-local appearance controls with a live view of their own conversation.

### Scene and character selection

Keep **Play as** beside **Add** when no player is assigned and the bridge supports switching. Once assigned, keep the Playing row and the existing ellipsis actions. Do not add a player heading, card or empty row. Preserve the four-action limit, release behavior and older-bridge compatibility.

Add, Play as, Change player and direct row actions must use only the active workspace’s eligible actors. This includes names, aliases, portraits, cached results and later pages. Keep beta.5 eligibility rules. Add excludes existing cast members. Player selection includes confirmed characters and creatures outside the current scene, prioritizes current cast and excludes proposals. Two workspaces may legitimately contain their own copies of the same character. Determine ownership from workspace records, never by matching display names.

On workspace or connection change, close the picker and clear its search, pending selections and stale rows immediately. While loading, on failure or with an empty roster, never fall back to the last workspace. Late responses cannot populate the new workspace. Validate ownership on the desktop before changing cast or control.

### Appearance in context

Open **Settings → Appearance** from a conversation. Replace Settings with a bottom sheet and keep the real conversation mounted, undimmed and scrollable above it. Keep the header and message actions visible for scale feedback. Suspend navigation, editing and sending while adjusting. Hide the composer, preserve its draft and dismiss the keyboard. Preserve the current reading position through reflow and restore normal interaction on exit.

Target approximately 40% of usable portrait height, about 316 CSS pixels on an 800px viewport. Fit four rows, a title and footer without wasted space. On short screens, keep the footer reachable and scroll the controls independently. Respect safe areas, browser chrome, zoom and rotation. Keep some conversation visible. No separate sample, sliders, drag handle, numeric keyboard or nested dialog.

```text
Appearance
Interface size       [ −   16 px   + ]
Message size         [ −   18 px   + ]
Line height          [ −   28 px   + ]
Message width        [ −  344 px   + ]

Reset                  Cancel   Apply
```

Values above illustrate the layout. On first use, show the effective inherited measurements. Do not impose new defaults on existing readers.

### Measurements

Use CSS pixels, independent of physical screen density. These starting bounds are design targets for mobile testing.

| Control | Range | Tap | Scope |
| --- | --- | --- | --- |
| Interface size | 12–22 px | 1 px | Base UI type, including headers, menus, workspace cards, labels, settings and Scene. Scale associated spacing and icons without shrinking touch targets. |
| Message size | 12–32 px | 1 px | User and model prose, narration, dialogue, editor and composer. Preserve relative Markdown hierarchy and native input minimums. |
| Line height | 1.2–2 times message size | 1 px | Baseline distance in prose. Round minimum up and maximum down to whole pixels. |
| Message width | 220 px to available thread width | 4 px | Maximum outer width of either message, including bubble padding. Preserve short-message alignment and existing document layout. |

Interface and message size are independent. Interface size is a typography base, never a fixed screen width. Preserve the user’s browser zoom and accessibility preferences. When changing message size, preserve the current line-height ratio until line height is explicitly set. After that, honor the chosen pixel height within safe bounds. For example, at 18 px text the allowed line height is 22–36 px.

For width, allow a final shorter step to reach the exact available edge. If less than 220 px fits, use the available width and disable both buttons. Temporarily clamp to a narrower viewport without overwriting the saved preference. Before an explicit width change, keep beta.5’s different user and reply widths. Show the available reply width as the initial reference. Apply a common cap only after adjustment.

### Stepper behavior

- Align all four minus buttons, values and plus buttons in columns. Aim for a 152px control with two 44 × 44px targets and a 64px centered, tabular readout. Use Kallamo’s rounded surface, subtle border, accent-colored 16–18px SVG icons and quiet pressed states. No emoji.
- Tap once for one step. Holding starts repeat after about 450 ms and accelerates gradually. Stop on release, leaving the target, cancellation, lost capture, focus loss, bounds or sheet closure. Never add an extra step on release. A vertical scroll must not start a repeat.
- Disable and mute controls at their limits. Each button needs a specific accessible name such as “Increase message size”, keyboard operation and visible focus. Announce values without flooding assistive technology during a hold.
- Preview continuously. The sheet itself retains stable sizing and button positions during changes. Reflow labels at narrow widths or enlarged system text rather than clipping them. The value is read-only.

### Applying preferences

| Action | Result |
| --- | --- |
| Apply | Save the changed properties on this browser and return to the conversation. |
| Cancel or Android Back | Discard the preview and restore the pre-session preferences. Escape behaves the same. |
| Reset | Preview the inherited appearance and keep the sheet open. Apply commits the reset. Cancel undoes it. |

Persist overrides across workspaces and browser restarts on this device only. Do not write desktop settings or send adjustment requests. Keep untouched properties inherited, including theme, font family and dialogue styles. New desktop preferences update inherited values without replacing explicit mobile choices. Missing or invalid storage falls back safely. If saving fails, retain the preview with a short inline error and allow retry or cancellation.

### Boundaries and acceptance

The feature is successful when a reader can adjust each setting one-handed, inspect the actual story without losing their place, undo a reset, and reopen a different workspace with the same appearance but only its own characters. Test 320px portrait, short landscape, enlarged browser text, long names, long messages and both extreme size combinations.

Defer font-family overrides, contrast, density, paragraph spacing, per-value reset, direct numeric entry and a resizable sheet. A landscape side panel is optional if testing shows the bottom sheet leaves insufficient reading space.
