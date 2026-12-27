---
id: "pt-br/auth/access-policy"
slug: "/pt-br/docs/auth/access-policy"
title: "Política de acesso compartilhada"
description: "Papéis e permissões pequenos e portáteis compartilhados por emissores, servidores e interfaces."
locale: "pt-br"
canonicalId: "auth/access-policy"
canonicalSha256: "0fe572dc00beb837"
---

# Política de acesso compartilhada {#shared-access-policy}

`@omnitron-dev/access` é o núcleo de políticas implementado e sem dependências. Ele
é executado em navegadores, servidores e workers. Use seu próprio vocabulário de
papéis e catálogo de permissões, ou importe a predefinição opcional da
plataforma. Autenticação, persistência, propriedade de recursos e infraestrutura
permanecem como escolhas separadas.

Este guia acompanha o workspace de origem atual. Para uma versão de registro que
inclua o pacote, instale-o normalmente:

```bash
pnpm add @omnitron-dev/access
```

Antes desse lançamento, compile e empacote-o a partir do workspace do framework,
depois adicione o arquivo resultante à sua aplicação e faça commit do seu
lockfile:

```bash
pnpm --filter @omnitron-dev/access build
pnpm --filter @omnitron-dev/access pack --pack-destination /tmp/access-package
# In the consuming application:
mkdir -p vendor
cp /tmp/access-package/omnitron-dev-access-0.3.1.tgz vendor/
pnpm add ./vendor/omnitron-dev-access-0.3.1.tgz
```

Para um checkout reproduzível, copie o arquivo para o diretório `vendor/` da
aplicação e use uma dependência relativa `file:vendor/...tgz`. O workspace do
framework e a versão instalada do registro podem diferir; verifique os `exports`
do pacote instalado antes de adotar um novo ponto de entrada.

## Escolha exatamente o que você precisa {#choose-exactly-what-you-need}

| Ponto de entrada | Inclui |
| --- | --- |
| `@omnitron-dev/access` | Fábrica de papéis e primitivas de permissão |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Correspondência, verificações compiladas, auxiliares de catálogo e tipos |
| `@omnitron-dev/access/platform` | Predefinição opcional `user` → `superadmin` |
| `@omnitron-dev/titan-auth/access` | Fachada de compatibilidade para o núcleo e a predefinição da plataforma |

O pacote distribui ESM e declarações com `sideEffects: false`. Ele não importa
módulos integrados do Node, biblioteca JWT, contêiner Titan, React ou cliente de
rede. Tanto importações específicas quanto uma importação nomeada da raiz oferecem
suporte a tree shaking. Importar auxiliares de permissão não constrói a
hierarquia da plataforma.

## Defina uma política de papéis {#define-a-role-policy}

```ts
import { createRoleHierarchy } from '@omnitron-dev/access/roles';

export const rolePolicy = createRoleHierarchy({
  reader: { level: 0 },
  author: { level: 10, inherits: ['reader'] },
  reviewer: { level: 20, inherits: ['reader'] },
  editor: { level: 30, inherits: ['author', 'reviewer'] },
  owner: { level: 40, inherits: ['editor'], assignable: false },
});

rolePolicy.expandRoles('reviewer'); // ['reader', 'reviewer']
rolePolicy.canSeeRole(['editor'], 'editor'); // true: visible peers
rolePolicy.canModerateRole(['editor'], 'editor'); // false: strictly higher rank required
rolePolicy.assignableRolesFor(['owner'], ['reader', 'editor', 'owner']);
// ['reader', 'editor']; nonassignable roles stay out of selection lists
```

Classificação e herança respondem a perguntas diferentes. `level` ordena
visibilidade, moderação e atribuição. `inherits` adiciona capacidades
explicitamente. Um revisor tem uma classificação mais alta do que um autor, mas
não herda a autoria. Papéis de pesquisa e de cliente com a mesma classificação
podem permanecer independentes. A herança deve ser acíclica; pais desconhecidos,
classificações inválidas e definições vazias falham durante a construção.

As definições são copiadas e as expansões são pré-computadas. Os arrays
retornados não podem mutar a política. Aplicações independentes podem reutilizar
nomes de papéis sem configuração global ou estado compartilhado.

| Operação | Contrato |
| --- | --- |
| `rolePriority(role)` | Classificação conhecida; `-1` para desconhecido, nulo ou indefinido |
| `effectiveLevel(roles)` | Maior classificação reconhecida; `-1` quando nenhuma existe |
| `canSeeRole(actorRoles, targetRole)` | Alvo conhecido na classificação do ator ou abaixo dela |
| `canModerateRole(actorRoles, targetRole)` | Alvo conhecido estritamente abaixo da classificação do ator |
| `visibleRolesFor(actorRoles, candidates)` | Filtra candidatos usando visibilidade |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Candidatos conhecidos e atribuíveis dentro da classificação; exclui o papel atual fornecido |
| `expandRoles(role)` / `expandRoleSet(roles)` | Expansão de herança estável e sem duplicatas |
| `priorities` | Tabela de consulta congelada e sem protótipo para adaptadores, como geração de SQL |

Papéis desconhecidos nunca se tornam alvos de visibilidade, moderação ou
atribuição. A expansão preserva declarações desconhecidas para aplicações com
papéis independentes; preservar uma string não estabelece sua autoridade.
Autentique o principal antes de invocar a política e valide as concessões
persistidas em relação ao seu catálogo.

## Compartilhe um catálogo de permissões {#share-a-permission-catalog}

```ts
import {
  definePermission, isValidPermissionKey, createPermissionChecker, resolvePermissions,
} from '@omnitron-dev/access/permissions';

export const catalog = [
  definePermission('workspace.documents.read', 'workspace', 'documents', 'content',
    'Read documents', 'Read documents in the current workspace'),
  definePermission('workspace.documents.edit', 'workspace', 'documents', 'content',
    'Edit documents', 'Change documents in the current workspace', 'high'),
];

isValidPermissionKey('workspace.documents.*', catalog); // true
const allows = createPermissionChecker(['workspace.documents.*'], 'explicit');
allows('workspace.documents.edit'); // true
resolvePermissions(['workspace.documents.*'], catalog, 'explicit');
// ['workspace.documents.read', 'workspace.documents.edit']
```

`PermissionDefinition<Scope>` preserva o vocabulário de escopo de uma aplicação.
`domain`, `category`, `label`, `description` e `risk` dão suporte a interfaces
administrativas; eles não alteram a correspondência. Restrinja o catálogo ao
escopo relevante antes de validar uma nova concessão. `*` é aceito pelo
validador, portanto imponha separadamente quem pode delegá-lo.

## Selecione explicitamente a semântica de correspondência {#select-matching-semantics-explicitly}

| Concessão → exigida | `explicit` | `hierarchical` (padrão) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, compatibilidade de transporte | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → qualquer chave | true | true |

Pontos definem hierarquia; dois-pontos são caracteres literais. Não há linguagem
geral de glob ou regex. Apenas um `*` completo e o sufixo `.*` têm significado de
curinga. Prefira chaves concretas validadas e não vazias no catálogo de uma
aplicação.

`permissionGrants` compara uma concessão. `hasPermission` percorre uma lista em
busca de uma chave exigida. `createPermissionChecker` cria um snapshot das
concessões uma vez, usa busca exata em Set e verifica os limites de ponto da
chave exigida. Portanto, verificações repetidas não percorrem todas as
concessões. Reconstrua o verificador após alterar o principal ou as concessões;
não mantenha um verificador global entre requisições.

`hasAllPermissions` e `hasAnyPermission` compilam uma vez por chamada. Requisitos
vazios satisfazem all-of (todas) e falham em any-of (qualquer uma).
`resolvePermissions` retorna as chaves efetivas reconhecidas na ordem do
catálogo. `expandWildcards` é um auxiliar de compatibilidade: ele expande
curingas, mas mantém concessões concretas literalmente, incluindo as não
registradas.

## Componha autenticação e imposição {#compose-authentication-and-enforcement}

- Com sessões opacas, carregue a conta e as concessões do seu adaptador de
  sessão e, em seguida, avalie a política pura. JWT e Titan Auth são
  desnecessários.
- Com a [predefinição shared-session](../titan/modules/shared-session.md), passe
  `roleExpander: rolePolicy.expandRoleSet`. Use a mesma definição durante a
  emissão e a verificação do token. Mantenha o emissor, o namespace da sessão e
  a política de revogação no adaptador de autenticação.
- Com a barreira `@Auth` do Netron, a correspondência de permissões permanece
  **explícita**. Seus auxiliares existentes agora delegam para este núcleo sem
  alterar esse contrato de transporte.
- Em uma UI, use o mesmo catálogo e o mesmo comparador para decidir quais ações
  exibir. Toda mutação ainda exige uma decisão do servidor em relação à
  autoridade atual.

Antes de atribuir um papel, verifique se o ator pode moderar o papel atual do
alvo, valide o papel solicitado em relação às opções permitidas e imponha regras
de autoedição e de locatário (tenant). Apenas as opções de um menu suspenso não
constituem uma barreira de acesso. Para filtragem SQL, rejeite classificações
de alvo desconhecidas antes de comparar níveis: `-1 <= 3` sozinho exporia
incorretamente papéis desconhecidos. Em caso de falha na consulta da política,
recuse o acesso; uma lista de exclusão vazia é uma concessão irrestrita.

Identidades de serviço são separadas da classificação de papéis humanos. Uma
declaração chamada `service_role` não autentica por si só uma máquina nem
contorna a política de recursos. Apenas um limite de autenticação confiável pode
estabelecer essa identidade.

## Predefinição opcional da plataforma e migração {#optional-platform-preset-and-migration}

A predefinição exporta `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`,
`rolePriority`, `effectiveLevel`, `canSeeUserWithRole`,
`canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`,
`expandRoles` e `expandRoleSet`.

Suas classificações são `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`,
`superadmin: 4`. Security herda apenas de user; admin combina moderação e
segurança. A declaração descontinuada `boss` expande para `user` por
compatibilidade, mas não possui classificação independente nem atribuibilidade.
Declarações desconhecidas passam pela expansão sem se tornarem papéis
atribuíveis da plataforma.

As importações existentes de `titan-auth/access` permanecem com suporte. Novas
políticas compartilhadas entre UI/servidor devem importar `access/permissions` e
`access/roles` ou `access/platform` diretamente. O endurecimento significativo é
que papéis de alvo desconhecidos são recusados. Papéis válidos existentes da
plataforma e padrões de permissão mantêm seu comportamento. Mantenha o modo
explícito do Netron e o modo hierárquico da aplicação de forma intencional ao
migrar.

## Verificação e orçamento de compilação {#verification-and-build-budget}

Execute `pnpm --filter @omnitron-dev/access test` e
`pnpm --filter @omnitron-dev/access check:bundle` no workspace de origem. A
verificação de bundle compila ESM para navegador, rejeita módulos de runtime
externos e predefinições de papéis indesejadas, e impõe um limite de 8 KiB
minificados por entrada testada. Com o esbuild 0.28.2, o fixture do verificador
de permissões tem 328 bytes minificados / 242 bytes gzip; o fixture da fábrica
de papéis tem 1.651 / 797 bytes. Esses são fixtures isolados, não tamanhos de
bundle de aplicação nem medições de latência.

A suíte de regressão cobre hierarquias independentes, ciclos, nomes em formato
de protótipo, papéis desconhecidos, snapshots imutáveis e concordância exaustiva
entre a correspondência compilada e a de concessão única em ambos os modos. Os
testes do consumidor também devem cobrir propriedade de locatário (tenant),
revogação de token/sessão e imposição no banco de dados.
