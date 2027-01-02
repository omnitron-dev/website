---
id: "frontend/prism/accessibility"
slug: "/docs/frontend/prism/accessibility"
title: Accessibility
description: Vision simulation, keyboard interaction and accessible composition with Prism.
---

# Accessibility

Prism's accessibility subpath exports **vision simulation** tools:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` and
`VISION_MODE_OPTIONS`. General ARIA, skip-link, focus and keyboard helpers
live on `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown`, and
`useOverlayFocusReturn`). Component accessibility also depends on the labels,
semantics and focus behaviour supplied by the application.

## Simulate colour perception {#simulate-colour-perception}

```tsx
import {
  VisionModeProvider, useVisionMode, VISION_MODE_OPTIONS,
  type VisionMode,
} from '@omnitron-dev/prism/accessibility';

function VisionSelector() {
  const { mode, setMode } = useVisionMode();
  return (
    <label>
      Vision simulation
      <select value={mode} onChange={(event) => setMode(event.target.value as VisionMode)}>
        {VISION_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Preview() {
  return (
    <VisionModeProvider defaultMode="normal" disablePersistence>
      <VisionSelector />
      <p>Review your application controls in each mode.</p>
    </VisionModeProvider>
  );
}
```

The modes are `normal`, `protanopia`, `deuteranopia`, `tritanopia` and
`achromatopsia`. The hook also exposes `toggle`, `reset` and `isFiltered`.
The provider installs SVG filters and applies the selected mode globally.
Use it in a development or preview surface with a visible reset control.

| Provider option | Meaning |
| --- | --- |
| `defaultMode` | Initial mode when no persisted preference takes precedence |
| `storageKey` | Persistence key; defaults to `prism-vision-mode` |
| `disablePersistence` | Starts without reading or writing the stored preference |
| `attributeName` | Attribute used for the filter; defaults to `data-vision` |

Simulation helps find colour-dependent distinctions. It does not measure
contrast, establish conformance or replace keyboard and assistive-technology
testing.

## Compose accessible screens {#compose-accessible-screens}

| Surface | Application responsibility |
| --- | --- |
| Icon-only actions | Supply a clear accessible name such as `aria-label`; use [`iconFocusRingProps`](./theme.md#mixins) for compact circular icon focus rings |
| Inputs | Associate labels and descriptions; connect validation errors to the field |
| Dialogs and drawers | Verify initial focus, Escape behaviour and focus restoration; temporary `Drawer`s auto-wire `aria-labelledby` from visible `title`, support localized `closeLabel`, enforce a `44 × 44` px close button, and accept an ordered `fallbackFocusRef` array via `useOverlayFocusReturn` (checking `visualViewport`, clipping scroll containers and sticky overlaps) |
| Tables & comparisons | Preserve headings; expose sort state, localize `AdminDataTable` checkboxes with `selectionLabels`, pass `viewportRef` when a row-detail drawer needs a persistent focus fallback across refreshes/empty states, supply stable row keys (`rowKey` or `row.id`) so `AdminDataTable` preserves keyboard focus and unsaved cell edits across background `refreshing` updates, row expansion/sorting (flat sibling `detail:` rows), disabled header controls, disappearing bulk actions and pagination transitions (including pages that become empty), rely on automatic horizontal reveal of clipped `:focus-visible` controls and `scrollMarginBlock` wrapping bulk actions at 200% text size, and use [`ComparisonScale`](./components.md#table) for shared-range numeric comparisons |
| Interactive targets & disabled controls | Breadcrumb links enforce `24 × 24` px targets; scrollable `Tabs` use inset focus outlines (`outlineOffset: -4`) and cancel deferred close focus restoration if focus moves elsewhere; `ConfirmDialog` moves focus onto `[role="dialog"]` when `busy` or `disabled` disables the focused action button so `Escape` stays inside the dialog; `FilterToolbar` exposes `aria-pressed` on boolean chips and `<fieldset>`/`<legend>` bounds on numeric ranges; `DurationPicker` wraps long translated unit labels at high zoom and reports invalid drafts via `onValidityChange` and `role="alert"`; `CountrySelect` announces each country once while keeping decorative flags out of the accessibility tree and standalone `FlagIcon` keeps `role="img"` + `aria-label` on image-error fallbacks; unavailable `Editor` toolbar actions are truly disabled and skipped in Tab order; set `interactive={false}` on decorative [`MapMarker`](./maps.md#mapmarker) labels to apply `inert` |
| Async results | Provide loading, empty and failure states; announce meaningful changes |
| Status colours | Include text or an icon shape in addition to colour |
| Motion | Respect reduced-motion preferences (`FormAlert` `autoScroll` switches to `'instant'` and temporary `Drawer` uses `transitionDuration={0}` under `prefers-reduced-motion: reduce`) |

Start with the semantics of the underlying control. Avoid replacing a
button with a clickable `div`. Custom renderers and slots can remove
semantics that a default component supplies, so test the final composition.

## Menus and popovers {#menus-and-popovers}

Under `createPrismTheme` or `PrismProvider`, menus, Select dropdowns and
popovers release pointer input when `open` becomes `false`. Their exit
animation may finish in the DOM, but the next click on a neighbouring control
works immediately. Open overlays keep MUI's click-away behaviour, keyboard
navigation and focus restoration. Closing a menu inside a dialog leaves
the parent dialog modal.

Keep the trigger mounted and give it an accessible name. Use the native
Escape and focus-restoration behaviour; disabling it to compensate for
an animation can strand keyboard users. Prism's `Select`, `TextField` (with
`select`), `Field.Select`, `DurationPicker` unit selector, and table pagination
menus also reset roving menu focus to the selected option on rapid Escape +
reopen without remounting the field. In `AdminDataTable`, any open portalled
rows-per-page menu is dismissed
immediately if a read interrupts it. Where an interaction needs immediate
visual removal, the MUI `Menu` exported from `@omnitron-dev/prism/ui` accepts
`transitionDuration={{ exit: 0 }}` through its ordinary public API.

Test the first click after selection, immediate reopening, Escape followed
by Tab, and menus inside dialogs. A test that retries a blocked click until
an animation ends can hide a lost first click.

## Verification loop {#verification-loop}

Navigate a representative screen using only Tab, Shift+Tab, Enter, Space
and Escape. Check visible focus in both themes, then test zoom and a narrow
viewport. Run the repository's `pnpm -F @omnitron-dev/prism test:a11y`
suite for its test application and add checks for your own screens.
Read [React testing](../../testing/react.md) for component-level examples.
