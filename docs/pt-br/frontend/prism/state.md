---
id: "pt-br/frontend/prism/state"
slug: "/pt-br/docs/frontend/prism/state"
title: "Estado e persistência"
description: "Stores locais de UI, preferências persistidas, migrações e a fronteira com o estado do servidor."
locale: "pt-br"
canonicalId: "frontend/prism/state"
canonicalSha256: "e8c907bb68139eba"
---

# Estado e persistência {#state-and-persistence}

Importe fábricas de stores de `@omnitron-dev/prism/state`. Elas encapsulam o Zustand
com atualizações via Immer, persistência opcional e integração com DevTools. Use
esses stores para o estado local da interface. Mantenha resultados de consultas remotas no
[cache de consultas do Netron](../netron/caching.md), que é responsável por suas regras de
atualização e invalidação.

## Escolha um store {#choose-a-store}

| Fábrica | Use para | Persistência |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Painéis, seleção e controles transitórios | Desabilitada |
| `createPrismStore(initializer, options)` | Um store com escolhas explícitas de middleware | Opcional por meio de `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Preferências que sobrevivem a recarregamentos | Habilitada; expõe a API `persist` |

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

Leia a menor fatia possível em um componente:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Fora do React, use `getState()` e `subscribe()` do store retornado.
Chame a função de cancelamento de inscrição quando o consumidor for descartado. Envolva qualquer store
com `createSelectors(store)` para gerar hooks seletores tipados `.use.<field>()`
automaticamente. `createPrismStore` prefixa as chaves de persistência como `prism-${name}`
por padrão, a menos que você substitua a chave por meio de `persist.name`; observe também que
`options.devtools` tem como padrão `true` sempre que `typeof window !== 'undefined'`
(incluindo builds de produção, a menos que você defina explicitamente `devtools: false`). Nos
stores persistidos retornados por `createPersistedStore`, chame
`store.initializeDefaults(defaults)` (por exemplo,
`useSettingsStore.initializeDefaults(defaults)`) em conjunto com
`getDefaultSettings()` ao inicializar os valores padrão de configurações.

## Stores integrados {#built-in-stores}

| Hook | Responsabilidade |
| --- | --- |
| `useSettingsStore` | Preferências de tema, densidade, `fontSize` (limitado entre `12`–`20`), `sidebarCollapsed` (`setSidebarCollapsed` / `getSidebarCollapsed`), `tableRowsPerPage` (`setTableRowsPerPage` / `getTableRowsPerPage`), `updateSettings`, `reset` e `canReset` |
| `useThemeStore` | Store de tema autônomo (`@deprecated`); não crie uma segunda fonte de verdade para uma árvore `PrismProvider` |
| `useUIStore` | Estado compartilhado da interface |
| `useAuthStore` | Estado local de apresentação da autenticação (inicia com `status: 'loading'` e persiste apenas `{ status, sessionId }` via `partialize`) |

Cada store integrado também exporta um store de hooks encapsulado com `createSelectors(...)` —
`settingsStore`, `themeStore`, `uiStore` e `authStore` — expondo hooks seletores React
`.use.<field>()` gerados junto com `.getState()` e `.subscribe()`
fora do React. Para uma aplicação baseada em provider, siga o
[guia de temas](./theme.md) e atualize `useSettingsStore`.
O estado de autenticação em um store do navegador não impõe acesso no servidor;
use o [provedor de autenticação do Netron](../netron/auth.md) para sessões RPC.

## Persista preferências deliberadamente {#persist-preferences-deliberately}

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

A fábrica persistida captura erros de armazenamento indisponível. Sua migração padrão
mantém campos cujos nomes e formatos básicos ainda correspondem aos
valores padrão atuais. Um modelo de domínio alterado precisa de uma migração explícita:
tipos primitivos correspondentes não estabelecem compatibilidade semântica.

A superfície `persist` inclui `hasHydrated`, `rehydrate`, `clearStorage`,
`onHydrate`, `onFinishHydration`, `getOptions` e `setOptions`. Verifique a
hidratação antes de renderizar uma tela dependente de preferências; descarte os
listeners de hidratação ao desmontar.

Para migrações estruturadas, o mesmo subcaminho exporta `runMigrations`,
`createVersionedStorage`, `createVersionedPersistOptions`,
`createMigration`, `createRenameMigration`, `createAddFieldMigration`,
`createRemoveFieldMigration` e `createTransformMigration`.
`validateMigrations` e `getMigrationInfo` ajudam a inspecionar uma cadeia de migrações.
`exportSettings`, `importSettings`, `checkSettingsVersion`,
`clearSettings` e `createSettingsValidator` oferecem suporte à importação e
recuperação de preferências. Consulte o [índice da API](../../reference/api-index.mdx)
para ver cada assinatura atual.

## Renderização no servidor e testes {#server-rendering-and-tests}

Crie stores específicos por requisição no servidor; caso contrário, um store mutável em nível de módulo
pode compartilhar estado de usuário entre requisições. A persistência no navegador fica
disponível somente após a hidratação. Renderize um estado inicial estável em ambos
os lados e, em seguida, aplique as preferências persistidas.

Teste o estado inicial, as ações, o recarregamento, uma atualização de versão e o armazenamento
indisponível. Use chaves de armazenamento isoladas e redefina os stores entre os testes.
Nunca coloque senhas, chaves privadas ou uma decisão de permissão autoritativa
em um store de UI persistido.
