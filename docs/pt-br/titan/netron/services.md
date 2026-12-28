---
sidebar_position: 1
id: "pt-br/titan/netron/services"
slug: "/pt-br/docs/titan/netron/services"
title: "Serviços"
description: "@Service, @Public, descritores de serviço e peers."
locale: "pt-br"
canonicalId: "titan/netron/services"
canonicalSha256: "f52fadc8dd30394e"
---

# Serviços {#services}

Um serviço Netron é uma classe TypeScript que o framework vincula a um
identificador nomeado e versionado na rede.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

O identificador segue o formato `name@semver`. Juntos, eles formam a
*identidade pública* do serviço — exatamente o que os clientes passam para `queryInterface`.

A versão faz parte da identidade, não é um detalhe de implementação.
`users@1.0.0` e `users@2.0.0` são **serviços distintos** que podem
coexistir na mesma aplicação, expor assinaturas de métodos diferentes e ser
chamados por clientes fixados em uma ou outra versão.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Essa é a forma canônica de fazer versionamento de API. Os clientes se fixam à
versão para a qual foram escritos; os servidores podem executar múltiplas versões
lado a lado até que os clientes migrem.

## `@Public()` — exposição explícita {#public--opt-in-exposure}

Por padrão, os métodos são privados ao processo. `@Public()` marca um
método como invocável via RPC.

```typescript
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { /* exposed */ }

  @Public()
  async create(input: CreateInput): Promise<User> { /* exposed */ }

  private async hash(password: string) { /* internal — not callable */ }
}
```

Esse é um ponto de atrito *deliberado*. Muitos frameworks expõem automaticamente
todo método público; o Netron não faz isso. O motivo: métodos
que parecem seguros dentro do processo podem ser perigosos quando expostos
(operações exclusivamente internas, métodos auxiliares que ignoram validação,
rotas descontinuadas). `@Public()` exige uma decisão explícita por
método.

## Descritores de serviço {#service-descriptors}

Ao registrar uma classe `@Service`, o Netron extrai os *metadados do
serviço* — um registro construído a partir dos tipos de design do `reflect-metadata`:

```typescript
{
  name:    'users',
  version: '1.0.0',
  methods: {
    findById: {
      type:      'Promise',                 // design:returntype name
      arguments: [{ index: 0, type: 'String' }],
    },
    create: { /* … */ },
  },
  properties: { /* @Public properties, if any */ },
}
```

(A reflexão registra os *nomes dos tipos* em tempo de execução, não esquemas completos — por exemplo,
`Promise`, `String`, `Object`. Argumentos de tipos genéricos são apagados.)

É com base nesses metadados que `queryInterface<T>()` faz a resolução. O
genérico `<T>` é a sua interface TypeScript, fornecida no lado do cliente;
a camada de comunicação transporta os metadados acima.

Os metadados do descritor são gravados na classe pelo decorador `@Service`
(via `reflect-metadata`) e lidos novamente quando o serviço é
exposto. O peer local pode ser acessado pela instância em execução do `Netron`:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Contratos tipados compartilhados — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Em vez de repetir nomes em string e genéricos no lado do cliente nas duas pontas, defina
um único `ServiceDescriptor` compartilhado em um pacote de contrato usando
`@omnitron-dev/netron-protocol` e passe-o para `@Service(...)` no servidor
e para `client.service(...)` / `client.invoke(...)` em clientes de navegador e React:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';

export interface CatalogContract {
  read(id: string): Promise<{ id: string; caller?: string }>;
}

export const CatalogServiceDesc = ServiceDescriptor.of<CatalogContract>('Catalog', '1.0.0');

@Service(CatalogServiceDesc)
export class CatalogService implements CatalogContract {
  @Public()
  async read(id: string) {
    const inv = getCurrentInvocationContext();
    return { id, caller: inv?.auth?.userId };
  }
}
```

Dentro de qualquer handler `@Public()`, chame `getCurrentInvocationContext()` de
`@omnitron-dev/titan/netron` para inspecionar os valores ativos de `serviceName`, `methodName`,
`requestId`, `peerId`, `transport` e o contexto `auth` verificado sem
precisar criar decoradores de parâmetro.

O console do Omnitron expõe os mesmos metadados por meio do serviço do operador.

## Selecionando uma versão de serviço {#selecting-a-service-version}

Os transportes HTTP e persistentes do Netron resolvem os nomes de forma idêntica. Uma publicação exata
sem versão, como `orders`, tem precedência sobre `orders@2.0.0`
quando o chamador solicita `orders`. Se não existir nenhuma publicação sem versão, uma
solicitação não qualificada seleciona a versão semântica válida mais alta. Uma solicitação explícita
por `orders@1.0.0` exige exatamente essa publicação; ela nunca faz fallback
para outra versão. A ordem de registro não altera essa decisão.
Ao retirar uma publicação, as demais versões continuam disponíveis. Use versões explícitas
quando uma aplicação depender de um contrato de comunicação específico.

## Peers {#peers}

O modelo de execução do Netron possui dois tipos de peer:

- **`LocalPeer`** — representa o processo atual. Detém o conjunto de
  serviços registrados. Há um por `Application`.
- **`RemotePeer`** — um proxy para outro processo. Chamadas feitas no proxy
  são serializadas como pacotes RPC.

O `LocalPeer` da aplicação é acessível por meio de
`app.netron?.getLocalPeer()`. Você raramente interage com ele diretamente —
o framework conecta os serviços em seu nome.

`RemotePeer` é a visão do lado do cliente. `netron.connect(address)`
retorna um; você obtém o proxy tipado por meio de seu método
`queryInterface<T>('name@version')`.

## Chamadas locais vs. remotas — o mesmo código {#local-vs-remote-calls--the-same-code}

Um serviço no mesmo processo pode ser chamado como um método comum —
sem envolvimento de RPC:

```typescript
@Service('orders@1.0.0')
class OrdersService {
  constructor(private readonly users: UsersService) {}

  @Public()
  async create(userId: string, items: Item[]) {
    const user = await this.users.findById(userId);   // direct method call
    if (!user) throw Errors.notFound('user', userId);
    // …
  }
}
```

O framework detecta que `users` é um provedor local e roteia as
chamadas diretamente. Sem serialização, sem transporte, sem middleware. O
mesmo código chamado de fora do processo trafega pela rede.

Isso significa que **você escreve serviços da mesma forma, independentemente de onde eles
são chamados**. A otimização entre chamada local e pela rede é invisível.

## Múltiplos serviços por classe? Não. {#multiple-services-per-class-no}

Uma classe = um serviço = um identificador. Se uma classe tiver métodos que
pertencem a serviços diferentes, divida-a em duas classes.

Isso é intencional. Agrupar métodos não relacionados em um único serviço torna
o contrato de comunicação menos coeso e complica o versionamento.

## Decoradores no nível do serviço {#service-level-decorators}

Além dos decoradores no nível do método, você pode aplicar `@Auth` no nível da
**classe** — assim ele passa a cobrir todos os métodos `@Public` da classe:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
@Auth({ scopes: ['orders:read'] })                    // class-level auth
class OrdersService {
  @Public() async list() { /* … */ }
  @Public() async get(id: string) { /* … */ }
  @Public()
  @Auth({ scopes: ['orders:write'] })                 // override for this method
  async create(input: CreateInput) { /* … */ }
}
```

O `@Auth` no nível do método **sobrescreve** a configuração no nível da classe para aquele
método (use as flags `inherit` / `override` em `AuthConfig` para um
controle mais granular). Para permitir acesso anônimo em um método, declare
`@Auth({ allowAnonymous: true })`.

> `@Auth` é o único decorador que se combina dessa forma no nível da
> classe. `@RateLimit`, `@Cache` e as demais opções de `@Public` são
> exclusivos do nível de método.

## Antipadrões {#anti-patterns}

- **Estado mutável no serviço.** Serviços singleton são compartilhados entre
  chamadas. O estado armazenado em `this` é um estado compartilhado, com todos os
  riscos de concorrência que isso implica. Mantenha o estado da instância do serviço restrito a
  referências (banco de dados, cache, configuração); o estado por chamada pertence
  a variáveis locais do método ou a um contexto com escopo de `Request`.
- **Decorar métodos privados com `@Public`.** Métodos privados não
  foram feitos para ser chamados externamente. Se você precisa de um método público,
  renomeie-o e torne-o parte do contrato.
- **Misturar identidades de serviço em uma única classe.** "UsersService" e
  "AdminService" devem ser duas classes, mesmo que compartilhem auxiliares.
  O contrato de comunicação é por classe.
- **Omitir a versão.** `@Service('users')` deixa a versão
  **vazia** (o nome qualificado é apenas `users`, não `users@1.0.0`).
  Essa é uma identidade válida, mas os clientes passam a resolver `'users'` sem
  fixação de versão. Sempre informe a versão explícita.
