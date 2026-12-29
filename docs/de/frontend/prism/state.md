---
id: "de/frontend/prism/state"
slug: "/de/docs/frontend/prism/state"
title: "State und Persistenz"
description: "Lokale UI-Stores, persistierte Einstellungen, Migrationen und die Abgrenzung zum Server-State."
locale: "de"
canonicalId: "frontend/prism/state"
canonicalSha256: "e8c907bb68139eba"
---

# State und Persistenz {#state-and-persistence}

Importieren Sie Store-Factories aus `@omnitron-dev/prism/state`. Sie umschließen Zustand
mit Immer-Updates, optionaler Persistenz und DevTools-Integration. Verwenden
Sie diese Stores für lokalen Interface-State. Belassen Sie Remote-Query-Ergebnisse im
[Query-Cache von Netron](../netron/caching.md), der deren Aktualisierungs- und
Invalidierungsregeln verwaltet.

## Store auswählen {#choose-a-store}

| Factory | Verwendungszweck | Persistenz |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Panels, Auswahl und flüchtige Steuerelemente | Deaktiviert |
| `createPrismStore(initializer, options)` | Ein Store mit expliziten Middleware-Optionen | Opt-in über `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Einstellungen, die Reloads überdauern | Aktiviert; stellt die `persist`-API bereit |

```typescript
import { createUIStore } from '@omnitron-dev/prism/state';

interface Selection {
  selectedId: string | null;
  select: (id: string | null) => void;
}

export const useSelection = createUIStore<Selection>((set) => ({
  selectedId: null,
  select: (id) => set((state) => { state.selectedId = id; }),
}), 'selection');
```

Lesen Sie den kleinstmöglichen Slice in einer Komponente:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Verwenden Sie außerhalb von React `getState()` und `subscribe()` des
zurückgegebenen Stores. Rufen Sie die Unsubscribe-Funktion auf, wenn der
Consumer verworfen wird. Umschließen Sie einen beliebigen Store mit
`createSelectors(store)`, um automatisch typisierte `.use.<field>()`-Selector-Hooks
zu generieren. `createPrismStore` stellt Persistenzschlüsseln standardmäßig
das Präfix `prism-${name}` voran, sofern Sie den Schlüssel nicht über
`persist.name` überschreiben; beachten Sie außerdem, dass `options.devtools`
immer dann standardmäßig auf `true` gesetzt ist, wenn
`typeof window !== 'undefined'` gilt (einschließlich Production-Builds,
sofern Sie nicht explizit `devtools: false` setzen). Rufen Sie bei
persistierten Stores, die von `createPersistedStore` zurückgegeben werden,
beim Bootstrapping der Standardeinstellungen `store.initializeDefaults(defaults)`
(zum Beispiel `useSettingsStore.initializeDefaults(defaults)`) zusammen mit
`getDefaultSettings()` auf.

## Integrierte Stores {#built-in-stores}

| Hook | Zuständigkeit |
| --- | --- |
| `useSettingsStore` | Theme-Einstellungen, Dichte, `fontSize` (begrenzt auf `12`–`20`), `sidebarCollapsed` (`setSidebarCollapsed` / `getSidebarCollapsed`), `tableRowsPerPage` (`setTableRowsPerPage` / `getTableRowsPerPage`), `updateSettings`, `reset` und `canReset` |
| `useThemeStore` | Eigenständiger Theme-Store (`@deprecated`); erstellen Sie keine zweite Source of Truth für einen `PrismProvider`-Baum |
| `useUIStore` | Gemeinsam genutzter Interface-State |
| `useAuthStore` | Lokaler Darstellungszustand der Authentifizierung (beginnt mit `status: 'loading'` und persistiert über `partialize` nur `{ status, sessionId }`) |

Jeder integrierte Store exportiert außerdem einen mit
`createSelectors(...)` umschlossenen Hook-Store — `settingsStore`,
`themeStore`, `uiStore` und `authStore` —, der generierte
`.use.<field>()`-React-Selector-Hooks zusammen mit `.getState()` und
`.subscribe()` außerhalb von React bereitstellt. Folgen Sie bei einer
Provider-gestützten Anwendung dem [Theme-Leitfaden](./theme.md) und
aktualisieren Sie `useSettingsStore`. Der Authentifizierungszustand in
einem Browser-Store erzwingt keinen Serverzugriff; verwenden Sie für
RPC-Sessions den [Netron-Auth-Provider](../netron/auth.md).

## Einstellungen gezielt persistieren {#persist-preferences-deliberately}

```typescript
import { createPersistedStore } from '@omnitron-dev/prism/state';

interface Preferences {
  compact: boolean;
  setCompact: (compact: boolean) => void;
}

export const usePreferences = createPersistedStore<Preferences>(
  (set) => ({
    compact: false,
    setCompact: (compact) => set((state) => { state.compact = compact; }),
  }),
  'preferences',
  { version: 1 },
);
```

Die persistierte Factory fängt Fehler durch nicht verfügbaren Storage ab.
Ihre Standardmigration behält Felder bei, deren Namen und grundlegende
Strukturen weiterhin den aktuellen Standardwerten entsprechen. Ein
geändertes Domänenmodell erfordert eine explizite Migration:
Übereinstimmende primitive Typen begründen keine semantische Kompatibilität.

Die `persist`-Schnittstelle umfasst `hasHydrated`, `rehydrate`, `clearStorage`,
`onHydrate`, `onFinishHydration`, `getOptions` und `setOptions`. Prüfen Sie
die Hydration, bevor Sie einen von Einstellungen abhängigen Bildschirm
rendern; entfernen Sie die Hydration-Listener beim Unmount.

Für strukturierte Migrationen exportiert derselbe Subpath `runMigrations`,
`createVersionedStorage`, `createVersionedPersistOptions`,
`createMigration`, `createRenameMigration`, `createAddFieldMigration`,
`createRemoveFieldMigration` und `createTransformMigration`.
`validateMigrations` und `getMigrationInfo` helfen bei der Inspektion einer
Migrationskette. `exportSettings`, `importSettings`, `checkSettingsVersion`,
`clearSettings` und `createSettingsValidator` unterstützen den Import und
die Wiederherstellung von Einstellungen. Konsultieren Sie den
[API-Index](../../reference/api-index.mdx) für die jeweils aktuelle Signatur.

## Server-Rendering und Tests {#server-rendering-and-tests}

Erstellen Sie auf dem Server Request-spezifische Stores; ein veränderlicher
Store auf Modulebene kann sonst Benutzerzustand zwischen Requests teilen.
Browser-Persistenz steht erst nach der Hydration zur Verfügung. Rendern Sie
auf beiden Seiten einen stabilen Initial-State und wenden Sie anschließend
die persistierten Einstellungen an.

Testen Sie Initial-State, Actions, Reload, ein Versions-Upgrade und nicht
verfügbaren Storage. Verwenden Sie isolierte Storage-Schlüssel und setzen
Sie Stores zwischen Tests zurück. Speichern Sie niemals Passwörter,
Private Keys oder eine maßgebliche Berechtigungsentscheidung in einem
persistierten UI-Store.
