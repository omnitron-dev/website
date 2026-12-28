---
id: "pt-br/frontend/prism/state"
slug: "/pt-br/docs/frontend/prism/state"
title: "Estado e persistência"
description: "Stores locais de interface, preferências persistidas, migrações e a fronteira com o estado de servidor."
locale: "pt-br"
canonicalId: "frontend/prism/state"
canonicalSha256: "abd74771073f6eff"
---

# Estado e persistência {#state-and-persistence}

Importe as fábricas de store de `@omnitron-dev/prism/state`. Elas encapsulam o Zustand
com atualizações via Immer, persistência opcional e integração com o DevTools. Use
essas stores para estado local da interface. Mantenha os resultados de consultas remotas no
[cache de consultas do Netron](../netron/caching.md), que detém as regras de atualização e
invalidação deles.

## Escolha uma store {#choose-a-store}

| Fábrica | Quando usar | Persistência |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Painéis, seleção e controles transitórios | Desabilitada |
| `createPrismStore(initializer, options)` | Uma store com escolhas explícitas de middleware | Opcional via `options.persist` |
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

Fora do React, use `getState()` e `subscribe()` da store retornada.
Chame a função de cancelamento de inscrição quando o consumidor for descartado. Envolva qualquer store
com `createSelectors(store)` para gerar hooks seletores tipados `.use.<field>()`
automaticamente. `createPrismStore` prefixa chaves de persistência como `prism-${name}`
automaticamente; use `PersistedStore.initializeDefaults(defaults)` e
`getDefaultSettings()` ao inicializar os padrões de configurações.

## Stores integradas {#built-in-stores}

| Hook | Responsabilidade |
| --- | --- |
| `useSettingsStore` | Preferências de tema, densidade, navegação e configurações da aplicação |
| `useThemeStore` | A store de tema autônoma; não crie uma segunda fonte de verdade para uma árvore `PrismProvider` |
| `useUIStore` | Estado compartilhado da interface |
| `useAuthStore` | Estado local de apresentação de autenticação |

Cada uma também exporta um alias que não é hook: `settingsStore`, `themeStore`,
`uiStore` e `authStore`. Para uma aplicação com provider, siga o
[guia de temas](./theme.md) e atualize `useSettingsStore`.
O estado de autenticação em uma store do navegador não impõe controle de acesso no servidor;
use o [provedor de autenticação do Netron](../netron/auth.md) para sessões RPC.

## Persista preferências de forma deliberada {#persist-preferences-deliberately}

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

A fábrica persistida captura erros de armazenamento indisponível. Sua migração
padrão mantém campos cujos nomes e formatos básicos ainda correspondem aos
padrões atuais. Um modelo de domínio alterado precisa de uma migração explícita:
tipos primitivos correspondentes não garantem compatibilidade semântica.

A superfície de `persist` inclui `hasHydrated`, `rehydrate`, `clearStorage`,
`onHydrate`, `onFinishHydration`, `getOptions` e `setOptions`. Verifique a
hidratação antes de renderizar uma tela dependente de preferências; descarte os
listeners de hidratação na desmontagem.

Para migrações estruturadas, o mesmo subcaminho exporta `runMigrations`,
`createVersionedStorage`, `createVersionedPersistOptions`,
`createMigration`, `createRenameMigration`, `createAddFieldMigration`,
`createRemoveFieldMigration` e `createTransformMigration`.
`validateMigrations` e `getMigrationInfo` ajudam a inspecionar uma cadeia de migrações.
`exportSettings`, `importSettings`, `checkSettingsVersion`,
`clearSettings` e `createSettingsValidator` dão suporte à importação e
recuperação de preferências. Consulte o [índice da API](../../reference/api-index.mdx)
para ver cada assinatura atual.

## Renderização no servidor e testes {#server-rendering-and-tests}

Crie stores específicas por requisição no servidor; caso contrário, uma store mutável em nível de módulo
pode compartilhar estado de usuário entre requisições. A persistência no navegador fica
disponível apenas após a hidratação. Renderize um estado inicial estável em ambos os
lados e, em seguida, aplique as preferências persistidas.

Teste o estado inicial, as ações, o recarregamento, uma atualização de versão e o armazenamento
indisponível. Use chaves de armazenamento isoladas e redefina as stores entre os testes.
Nunca coloque senhas, chaves privadas ou uma decisão autoritativa de permissão
em uma store de UI persistida.
