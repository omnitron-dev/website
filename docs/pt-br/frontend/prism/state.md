---
id: "pt-br/frontend/prism/state"
slug: "/pt-br/docs/frontend/prism/state"
title: "Estado e persistência"
description: "Stores locais de UI, preferências persistidas, migrações e a fronteira com o estado do servidor."
locale: "pt-br"
canonicalId: "frontend/prism/state"
canonicalSha256: "98573e8437ba6b5e"
---

# Estado e persistência {#state-and-persistence}

Importe fábricas de stores de `@omnitron-dev/prism/state`. Elas encapsulam o Zustand com atualizações via Immer, persistência opcional e integração com DevTools. Use essas stores para o estado local da interface. Mantenha resultados de consultas remotas no [cache de consultas do Netron](../netron/caching.md), que é responsável pelas regras de atualização e invalidação.

## Escolhendo uma store {#choose-a-store}

| Fábrica | Use para | Persistência |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Painéis, seleção e controles transitórios | Desabilitada |
| `createPrismStore(initializer, options)` | Uma store com escolhas explícitas de middleware | Opcional por meio de `options.persist` |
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

Fora do React, use `getState()` e `subscribe()` da store retornada. Chame a função de cancelamento de inscrição quando o consumidor for descartado.

## Stores integradas {#built-in-stores}

| Hook | Responsabilidade |
| --- | --- |
| `useSettingsStore` | Preferências de tema, densidade, navegação e configurações da aplicação |
| `useThemeStore` | A store de tema independente; não crie uma segunda fonte de verdade para uma árvore `PrismProvider` |
| `useUIStore` | Estado compartilhado da interface |
| `useAuthStore` | Estado local de apresentação da autenticação |

Cada uma também exporta um alias que não é hook: `settingsStore`, `themeStore`, `uiStore` e `authStore`. Para uma aplicação apoiada por provider, siga o [guia de temas](./theme.md) e atualize `useSettingsStore`. O estado de autenticação em uma store de navegador não impõe controle de acesso no servidor; use o [provedor de autenticação do Netron](../netron/auth.md) para sessões RPC.

## Persistindo preferências deliberadamente {#persist-preferences-deliberately}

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

A fábrica persistida captura erros de armazenamento indisponível. Sua migração padrão mantém campos cujos nomes e formatos básicos ainda correspondem aos padrões atuais. Um modelo de domínio alterado exige uma migração explícita: tipos primitivos coincidentes não garantem compatibilidade semântica.

A superfície de `persist` inclui `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions` e `setOptions`. Verifique a hidratação antes de renderizar uma tela dependente de preferências; descarte os listeners de hidratação ao desmontar.

Para migrações estruturadas, o mesmo subcaminho exporta `runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`, `createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration` e `createTransformMigration`. `validateMigrations` e `getMigrationInfo` ajudam a inspecionar uma cadeia de migrações. `exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings` e `createSettingsValidator` oferecem suporte à importação e recuperação de preferências. Consulte o [índice da API](../../reference/api-index.mdx) para verificar cada assinatura atual.

## Renderização no servidor e testes {#server-rendering-and-tests}

Crie stores específicas por requisição no servidor; caso contrário, uma store mutável em nível de módulo pode compartilhar o estado de usuários entre requisições. A persistência no navegador fica disponível apenas após a hidratação. Renderize um estado inicial estável em ambos os lados e, em seguida, aplique as preferências persistidas.

Teste o estado inicial, as ações, o recarregamento, uma atualização de versão e o armazenamento indisponível. Use chaves de armazenamento isoladas e reinicie as stores entre os testes. Nunca coloque senhas, chaves privadas ou decisões autoritativas de permissão em uma store de UI persistida.
