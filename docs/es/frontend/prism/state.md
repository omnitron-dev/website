---
id: "es/frontend/prism/state"
slug: "/es/docs/frontend/prism/state"
title: "Estado y persistencia"
description: "Almacenes locales de interfaz de usuario, preferencias persistidas, migraciones y el límite con el estado del servidor."
locale: "es"
canonicalId: "frontend/prism/state"
canonicalSha256: "e8c907bb68139eba"
---

# Estado y persistencia {#state-and-persistence}

Importa las fábricas de almacenes desde `@omnitron-dev/prism/state`. Estas envuelven Zustand
con actualizaciones de Immer, persistencia opcional e integración con DevTools. Usa
estos almacenes para el estado local de la interfaz. Mantén los resultados de consultas remotas en
[la caché de consultas de Netron](../netron/caching.md), que controla sus reglas de actualización e
invalidación.

## Elige un almacén {#choose-a-store}

| Fábrica | Úsalo para | Persistencia |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Paneles, selección y controles transitorios | Deshabilitada |
| `createPrismStore(initializer, options)` | Un almacén con opciones explícitas de middleware | Opcional mediante `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Preferencias que sobreviven a las recargas | Habilitada; expone la API `persist` |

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

Lee el fragmento más pequeño en un componente:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Fuera de React, usa `getState()` y `subscribe()` del almacén devuelto.
Llama a la función de cancelación de suscripción cuando el consumidor se elimine. Envuelve cualquier almacén
con `createSelectors(store)` para generar automáticamente hooks selectores tipados `.use.<field>()`.
`createPrismStore` antepone el prefijo `prism-${name}` a las claves de persistencia
de forma predeterminada, a menos que sobrescribas la clave mediante `persist.name`; ten en cuenta también que
`options.devtools` toma el valor `true` por defecto siempre que `typeof window !== 'undefined'`
(incluidas las compilaciones de producción, a menos que establezcas explícitamente `devtools: false`). En
los almacenes persistidos devueltos por `createPersistedStore`, llama a
`store.initializeDefaults(defaults)` (por ejemplo,
`useSettingsStore.initializeDefaults(defaults)`) junto con
`getDefaultSettings()` al inicializar los valores predeterminados de configuración.

## Almacenes integrados {#built-in-stores}

| Hook | Responsabilidad |
| --- | --- |
| `useSettingsStore` | Preferencias de tema, densidad, `fontSize` (limitado entre `12` y `20`), `sidebarCollapsed` (`setSidebarCollapsed` / `getSidebarCollapsed`), `tableRowsPerPage` (`setTableRowsPerPage` / `getTableRowsPerPage`), `updateSettings`, `reset` y `canReset` |
| `useThemeStore` | Almacén de temas independiente (`@deprecated`); no crees una segunda fuente de verdad para un árbol de `PrismProvider` |
| `useUIStore` | Estado compartido de la interfaz |
| `useAuthStore` | Estado local de presentación de autenticación (comienza con `status: 'loading'` y persiste solo `{ status, sessionId }` mediante `partialize`) |

Cada almacén integrado también exporta un almacén de hooks envuelto con `createSelectors(...)` —
`settingsStore`, `themeStore`, `uiStore` y `authStore` — que expone los hooks selectores
de React generados `.use.<field>()` junto con `.getState()` y `.subscribe()`
fuera de React. Para una aplicación respaldada por un proveedor, sigue la
[guía de temas](./theme.md) y actualiza `useSettingsStore`.
El estado de autenticación en un almacén del navegador no aplica el acceso en el servidor;
usa el [proveedor de autenticación de Netron](../netron/auth.md) para las sesiones RPC.

## Persiste preferencias de forma deliberada {#persist-preferences-deliberately}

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

La fábrica persistida captura errores de almacenamiento no disponible. Su migración
predeterminada conserva los campos cuyos nombres y formas básicas siguen coincidiendo con los
valores predeterminados actuales. Un modelo de dominio modificado necesita una migración explícita:
la coincidencia de tipos primitivos no garantiza compatibilidad semántica.

La superficie de `persist` incluye `hasHydrated`, `rehydrate`, `clearStorage`,
`onHydrate`, `onFinishHydration`, `getOptions` y `setOptions`. Verifica
la hidratación antes de renderizar una pantalla dependiente de preferencias; elimina los
listeners de hidratación al desmontar.

Para migraciones estructuradas, la misma subruta exporta `runMigrations`,
`createVersionedStorage`, `createVersionedPersistOptions`,
`createMigration`, `createRenameMigration`, `createAddFieldMigration`,
`createRemoveFieldMigration` y `createTransformMigration`.
`validateMigrations` y `getMigrationInfo` ayudan a inspeccionar una cadena de migración.
`exportSettings`, `importSettings`, `checkSettingsVersion`,
`clearSettings` y `createSettingsValidator` dan soporte a la importación
y recuperación de preferencias. Consulta el [índice de la API](../../reference/api-index.mdx)
para conocer cada firma actual.

## Renderizado en el servidor y pruebas {#server-rendering-and-tests}

Crea almacenes específicos por solicitud en el servidor; de lo contrario, un almacén mutable a nivel de módulo
puede compartir el estado del usuario entre solicitudes. La persistencia en el navegador está
disponible solo después de la hidratación. Renderiza un estado inicial estable en ambos
lados y luego aplica las preferencias persistidas.

Prueba el estado inicial, las acciones, la recarga, una actualización de versión y el almacenamiento
no disponible. Usa claves de almacenamiento aisladas y reinicia los almacenes entre pruebas.
Nunca guardes contraseñas, claves privadas ni una decisión de permisos autoritativa
en un almacén de interfaz de usuario persistido.
