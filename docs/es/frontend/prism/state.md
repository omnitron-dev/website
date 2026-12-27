---
id: "es/frontend/prism/state"
slug: "/es/docs/frontend/prism/state"
title: "Estado y persistencia"
description: "Almacenes locales de interfaz, preferencias persistidas, migraciones y la frontera con el estado del servidor."
locale: "es"
canonicalId: "frontend/prism/state"
canonicalSha256: "98573e8437ba6b5e"
---

# Estado y persistencia {#state-and-persistence}

Importa las fábricas de almacenes desde `@omnitron-dev/prism/state`. Envuelven
Zustand con actualizaciones de Immer, persistencia opcional e integración con
DevTools. Usa estos almacenes para el estado local de la interfaz. Mantén los
resultados de consultas remotas en la
[caché de consultas de Netron](../netron/caching.md), que controla sus reglas
de actualización e invalidación.

## Elegir un almacén {#choose-a-store}

| Fábrica | Úsala para | Persistencia |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Paneles, selección y controles transitorios | Deshabilitada |
| `createPrismStore(initializer, options)` | Un almacén con elecciones explícitas de middleware | Opcional mediante `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Preferencias que sobreviven a recargas | Habilitada; expone la API `persist` |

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

Lee la porción más pequeña en un componente:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Fuera de React, usa `getState()` y `subscribe()` del almacén devuelto. Llama a
la función de cancelación de suscripción cuando se libere el consumidor.

## Almacenes integrados {#built-in-stores}

| Hook | Responsabilidad |
| --- | --- |
| `useSettingsStore` | Preferencias de tema, densidad, navegación y configuración de la aplicación |
| `useThemeStore` | El almacén de tema independiente; no crees una segunda fuente de verdad para un árbol de `PrismProvider` |
| `useUIStore` | Estado compartido de la interfaz |
| `useAuthStore` | Estado local de presentación de autenticación |

Cada uno también exporta un alias sin hook: `settingsStore`, `themeStore`,
`uiStore` y `authStore`. Para una aplicación respaldada por un proveedor, sigue
la [guía de temas](./theme.md) y actualiza `useSettingsStore`. El estado de
autenticación en un almacén de navegador no aplica el acceso en el servidor;
usa el [proveedor de autenticación de Netron](../netron/auth.md) para las
sesiones RPC.

## Persistir preferencias de forma deliberada {#persist-preferences-deliberately}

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

La fábrica persistida captura errores cuando el almacenamiento no está
disponible. Su migración predeterminada conserva los campos cuyos nombres y
formas básicas siguen coincidiendo con los valores predeterminados actuales.
Un modelo de dominio modificado necesita una migración explícita: que coincidan
los tipos primitivos no establece compatibilidad semántica.

La superficie `persist` incluye `hasHydrated`, `rehydrate`, `clearStorage`,
`onHydrate`, `onFinishHydration`, `getOptions` y `setOptions`. Comprueba la
hidratación antes de renderizar una pantalla que dependa de preferencias;
libera los listeners de hidratación al desmontar.

Para migraciones estructuradas, el mismo subpaquete exporta `runMigrations`,
`createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`,
`createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration`
y `createTransformMigration`. `validateMigrations` y `getMigrationInfo` ayudan a
inspeccionar una cadena de migraciones. `exportSettings`, `importSettings`,
`checkSettingsVersion`, `clearSettings` y `createSettingsValidator` admiten la
importación y recuperación de preferencias. Consulta el
[índice de API](../../reference/api-index.mdx) para cada firma actual.

## Renderizado en servidor y pruebas {#server-rendering-and-tests}

Crea almacenes específicos por petición en el servidor; de lo contrario, un
almacén mutable a nivel de módulo puede compartir el estado de usuario entre
peticiones. La persistencia en el navegador solo está disponible después de la
hidratación. Renderiza un estado inicial estable en ambos lados y luego aplica
las preferencias persistidas.

Prueba el estado inicial, las acciones, la recarga, una actualización de versión
y el almacenamiento no disponible. Usa claves de almacenamiento aisladas y
restablece los almacenes entre pruebas. Nunca guardes contraseñas, claves
privadas ni una decisión de permisos autoritativa en un almacén de interfaz
persistido.
