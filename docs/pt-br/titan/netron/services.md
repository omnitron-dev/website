---
sidebar_position: 1
id: "pt-br/titan/netron/services"
slug: "/pt-br/docs/titan/netron/services"
title: "Serviços"
description: "@Service, @Public, descritores de serviço e peers."
locale: "pt-br"
canonicalId: "titan/netron/services"
canonicalSha256: "7f4d298b51d69b57"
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
*identidade pública* do serviço — aquilo que os clientes passam para `queryInterface`.

A versão faz parte da identidade, e não é um detalhe de implementação.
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
método como chamável via RPC.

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

Esse é um ponto de atrito *deliberado*. Muitos frameworks expõem todos os
métodos públicos automaticamente; o Netron não faz isso. O motivo: métodos
que parecem inofensivos dentro do processo podem ser perigosos quando expostos
(operações exclusivamente internas, métodos auxiliares que ignoram validações,
rotas obsoletas). `@Public()` exige uma decisão explícita para cada método.

## Descritores de serviço {#service-descriptors}

Quando você registra uma classe `@Service`, o Netron extrai os *metadados
do serviço* — um registro construído a partir dos tipos de design do `reflect-metadata`:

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

(A reflexão registra os *nomes de tipo* em tempo de execução, não esquemas completos — por exemplo,
`Promise`, `String`, `Object`. Argumentos de tipos genéricos são apagados.)

Esses metadados são a referência contra a qual `queryInterface<T>()` faz a resolução. O
genérico `<T>` é a sua interface TypeScript, fornecida no lado do cliente;
a rede transporta os metadados acima.

Os metadados do descritor são gravados na classe pelo decorador `@Service`
(via `reflect-metadata`) e lidos novamente quando o serviço é
exposto. O peer local é acessível por meio da instância do `Netron`
em execução:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

O console do Omnitron expõe os mesmos metadados por meio do serviço do operador.

## Selecionando uma versão de serviço {#selecting-a-service-version}

Os transportes HTTP e persistentes do Netron resolvem nomes de forma idêntica. Uma publicação
exata sem versão, como `orders`, tem precedência sobre `orders@2.0.0`
quando o chamador solicita `orders`. Se não existir nenhuma publicação sem versão, uma
solicitação não qualificada seleciona a maior versão semântica válida. Uma solicitação explícita
para `orders@1.0.0` exige essa publicação exata; ela nunca faz fallback
para outra versão. A ordem de registro não altera esse comportamento.
Ao retirar uma publicação, as demais versões permanecem disponíveis. Use versões
explícitas quando uma aplicação depender de um contrato de rede específico.

## Peers {#peers}

O modelo de execução do Netron possui dois tipos de peer:

- **`LocalPeer`** — representa o processo atual. Detém o conjunto de
  serviços registrados. Há um por `Application`.
- **`RemotePeer`** — um proxy para outro processo. Chamadas no proxy
  são serializadas como pacotes RPC.

O `LocalPeer` da aplicação é acessível via
`app.netron?.getLocalPeer()`. Você raramente interage com ele diretamente —
o framework conecta os serviços em seu nome.

`RemotePeer` é a visão do lado do cliente. `netron.connect(address)`
retorna um deles; você obtém o proxy tipado por meio de seu método
`queryInterface<T>('name@version')`.

## Chamadas locais vs. remotas — o mesmo código {#local-vs-remote-calls--the-same-code}

Um serviço no mesmo processo pode ser chamado como um método normal —
sem RPC envolvido:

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
mesmo código vindo de fora do processo passa pela rede.

Isso significa que **você escreve serviços da mesma forma, independentemente de onde eles
são chamados**. A otimização entre rede e chamada local é invisível.

## Múltiplos serviços por classe? Não. {#multiple-services-per-class-no}

Uma classe = um serviço = um identificador. Se uma classe possui métodos que
pertencem a serviços diferentes, divida-a em duas classes.

Isso é intencional. Agrupar métodos não relacionados em um único serviço torna
o contrato de rede menos coeso e complica o versionamento.

## Decoradores em nível de serviço {#service-level-decorators}

Além dos decoradores em nível de método, você pode aplicar `@Auth` no
nível da **classe** — ele passará a cobrir cada método `@Public` da classe:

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

O `@Auth` em nível de método **sobrescreve** a configuração em nível de classe para aquele
método (use as flags `inherit` / `override` em `AuthConfig` para um
controle mais refinado). Para permitir acesso anônimo em um método específico, declare
`@Auth({ allowAnonymous: true })`.

> `@Auth` é o único decorador que se combina dessa forma no nível da
> classe. `@RateLimit`, `@Cache` e as demais opções de `@Public` são
> apenas em nível de método.

## Antipadrões {#anti-patterns}

- **Estado mutável no serviço.** Serviços singleton são compartilhados entre
  chamadas. O estado armazenado em `this` é estado compartilhado, com todos os
  riscos de concorrência que isso implica. Mantenha o estado da instância do serviço restrito a
  referências (banco de dados, cache, configuração); o estado por chamada pertence
  a variáveis locais de método ou a um contexto com escopo de `Request`.
- **Decorar métodos privados com `@Public`.** Métodos privados não
  foram feitos para serem chamados de fora. Se precisar de um método público,
  renomeie-o e torne-o parte do contrato.
- **Misturar identidades de serviço em uma única classe.** "UsersService" e
  "AdminService" devem ser duas classes, mesmo que compartilhem auxiliares.
  O contrato de rede é por classe.
- **Omitir a versão.** `@Service('users')` deixa a versão
  **vazia** (o nome qualificado fica apenas `users`, e não `users@1.0.0`).
  Essa é uma identidade válida, mas os clientes passam a resolver `'users'` sem
  fixação de versão. Sempre informe a versão explícita.
