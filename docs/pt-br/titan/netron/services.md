---
sidebar_position: 1
id: "pt-br/titan/netron/services"
slug: "/pt-br/docs/titan/netron/services"
title: "Serviços"
description: "@Service, @Public, descritores de serviço e peers."
locale: "pt-br"
canonicalId: "titan/netron/services"
canonicalSha256: "835fd8d8734cee5f"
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
*identidade pública* do serviço — o que os clientes passam para `queryInterface`.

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

> **Requisito de token de classe para autoexposição:** `ServiceExposer` verifica
> `container.has(serviceClass)` ao vincular classes `@Service` ao `LocalPeer`.
> Registre toda classe `@Service` exposta automaticamente sob seu próprio token de classe (por
> exemplo, `providers: [UsersServiceV1]`) — se ela for registrada **apenas** sob um
> token de símbolo (`{ provide: USERS_TOKEN, useClass: UsersServiceV1 }`), a exposição
> automática a ignora. Se você também quiser um token de símbolo, crie um alias com
> `useExisting: UsersServiceV1`.

Essa é a forma canônica de fazer versionamento de API. Os clientes se fixam na
versão para a qual foram escritos; os servidores podem executar múltiplas versões
lado a lado até que os clientes migrem.

## `@Public()` — exposição explícita (opt-in) {#public--opt-in-exposure}

Os métodos são privados ao processo por padrão. `@Public()` marca um método
como invocável via RPC.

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

Esse é um ponto de atrito *intencional*. Muitos frameworks expõem todo
método público automaticamente; o Netron não. O motivo: métodos
que parecem seguros dentro do processo podem ser perigosos quando expostos
(operações apenas internas, métodos auxiliares que ignoram validação,
rotas descontinuadas). `@Public()` exige uma decisão explícita para cada
método.

## Descritores de serviço {#service-descriptors}

Quando você registra uma classe `@Service`, o Netron extrai os *metadados
do serviço* — um registro construído a partir dos design types de `reflect-metadata`:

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

Esses metadados são a base contra a qual `queryInterface<T>()` faz a resolução. O
genérico `<T>` é a sua interface TypeScript, fornecida no lado do cliente;
a rede transporta os metadados acima.

Os metadados do descritor são gravados na classe pelo decorador `@Service`
(via `reflect-metadata`) e lidos novamente quando o serviço é
exposto. O peer local é acessível por meio da instância `Netron` em
execução:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Contratos tipados compartilhados — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Em vez de repetir nomes em string e genéricos no lado do cliente em ambas as pontas, defina
um único `ServiceDescriptor` compartilhado em um pacote de contratos usando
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
`@omnitron-dev/titan/netron` para inspecionar `serviceName`, `methodName`,
`requestId`, `peerId`, `transport` e o contexto `auth` verificado ativos sem
inventar decoradores de parâmetro.

O console da Omnitron expõe os mesmos metadados por meio do serviço de
operador.

## Selecionando uma versão de serviço {#selecting-a-service-version}

Os transportes HTTP e persistentes do Netron resolvem nomes de forma idêntica. Uma
publicação exata sem versão, como `orders`, tem precedência sobre `orders@2.0.0`
quando o chamador solicita `orders`. Se não houver publicação sem versão, uma
requisição não qualificada seleciona a versão semântica válida mais alta. Uma requisição
explícita para `orders@1.0.0` exige essa publicação exata; ela nunca recorre
a outra versão. A ordem de registro não altera essa decisão.
Quando uma versão publicada é removida, as demais continuam disponíveis. Use versões
explícitas quando uma aplicação depender de um contrato de rede específico.

## Peers {#peers}

O modelo de execução do Netron possui dois tipos de peer:

- **`LocalPeer`** — representa o processo atual. Detém o conjunto de
  serviços registrados. Há um por `Application`.
- **`RemotePeer`** — um proxy para outro processo. As chamadas no proxy
  são serializadas como pacotes RPC.

O `LocalPeer` da aplicação é acessível via
`app.netron?.getLocalPeer()`. Você raramente interage com ele diretamente —
o framework conecta os serviços em seu nome.

`RemotePeer` é a visão do lado do cliente. `netron.connect(address)`
retorna um; você obtém o proxy tipado por meio de seu
`queryInterface<T>('name@version')`.

## Chamadas locais vs. remotas — o mesmo código {#local-vs-remote-calls--the-same-code}

Um serviço no mesmo processo pode ser chamado como um método normal —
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
mesmo código vindo de fora do processo passa pela rede.

Isso significa que **você escreve serviços da mesma forma, independentemente de onde
eles são chamados**. A otimização entre rede e chamada local é transparente.

## Múltiplos serviços por classe? Não. {#multiple-services-per-class-no}

Uma classe = um serviço = um identificador. Se uma classe tem métodos que
pertencem a serviços diferentes, divida-a em duas classes.

Isso é intencional. Agrupar métodos não relacionados em um único serviço torna
o contrato de rede menos coeso e complica o versionamento.

## Autorização em nível de serviço vs. nível de método {#service-level-decorators}

`@Service` descobre campos de instância `@Public()` a partir dos metadados do protótipo
(`netron:public-fields`) sem instanciar a classe no momento da importação, e
subclasses herdam e podem sobrescrever metadados de campo sem alterar sua classe
pai. As tarefas centrais de rede do Netron (`CORE_TASK_*`) são registradas com nomes de rede
explícitos (`TaskManager.addTask(fn, wireName)`), de modo que a minificação nunca quebra o roteamento.

`@Auth(...)` é um **decorador apenas de nível de método** na `v0.4.47` — ele não
compila em uma declaração de classe, e o autorizador de métodos do Netron nunca lê
metadados `@Auth` de nível de classe (nem `AuthConfig.inherit` / `override`). Declare
`@Auth(...)` (ou `@Public({ auth: ... })`) em cada método `@Public()` exposto:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:read'] })
  async get(id: string) { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* … */ }
}
```

Para regras padrão em todo o serviço abrangendo todos os métodos (com sobrescritas opcionais por método
via `methodACL.__override`), registre uma ACL de serviço no
`AuthorizationManager` e habilite `authDefaultDeny: true` para que qualquer método sem
uma política explícita ou ACL falhe de forma segura (fail closed). Consulte
[Autenticação](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache` e as opções de `@Public` também são apenas de nível de método
> (e observe que `@RateLimit` / `@Cache` de `@omnitron-dev/titan/decorators`
> armazenam apenas metadados — consulte [Middleware RPC](./middleware.md#per-method-policy-via-decorators)).

## Antipadrões {#anti-patterns}

- **Estado de serviço mutável.** Serviços singleton são compartilhados entre
  chamadas. O estado armazenado em `this` é estado compartilhado, com todos os
  riscos de concorrência que isso implica. Mantenha o estado da instância do serviço restrito a
  referências (banco de dados, cache, configuração); o estado por chamada pertence
  a variáveis locais do método ou a um contexto com escopo `Request`.
- **Decorar métodos privados com `@Public`.** Métodos privados não
  foram feitos para serem chamados de fora. Se você precisar de um método público,
  renomeie-o e torne-o parte do contrato.
- **Misturar identidades de serviço em uma única classe.** "UsersService" e
  "AdminService" devem ser duas classes, mesmo que compartilhem auxiliares.
  O contrato de rede é por classe.
- **Omitir a versão.** `@Service('users')` deixa a versão
  **vazia** (o nome qualificado é apenas `users`, não `users@1.0.0`).
  Essa é uma identidade válida, mas os clientes passam a resolver `'users'` sem
  fixação de versão. Sempre informe a versão explícita.
