---
sidebar_position: 1
id: "pt-br/titan/best-practices/structuring-services"
slug: "/pt-br/docs/titan/best-practices/structuring-services"
title: "Estruturando Serviços"
description: "Como dimensionar, organizar e compor serviços conforme a base de código cresce."
locale: "pt-br"
canonicalId: "titan/best-practices/structuring-services"
canonicalSha256: "c179097a238554be"
---

# Estruturando Serviços {#structuring-services}

Um serviço é a unidade de comportamento. Um módulo é a unidade de composição. Acerte nas proporções e a base de código escala; erre e ela não escala.

## Dimensione um serviço pelo seu contexto delimitado {#size-a-service-by-its-bounded-context}

Um serviço deve mapear para um *contexto delimitado* (*bounded context*) — uma área coesa de significado de negócio. Não uma tabela de banco de dados, não um endpoint HTTP, não uma tela. Um contexto delimitado.

| Dimensionamento ruim                  | Melhor                                 |
| ------------------------------------- | -------------------------------------- |
| `UsersTableService` (uma tabela)      | `UsersService` (o conceito de usuário) |
| `LoginEndpointService` (uma rota)     | `AuthService` (autenticação em geral)  |
| `OrderListPageService` (uma tela)     | `OrdersService` (pedidos em geral)     |

Um serviço pequeno demais afoga a base de código em boilerplate de coordenação. Um serviço grande demais torna-se desconfortável para testar e refatorar.

Regra prática: de 5 a 15 métodos `@Public` é um número saudável. Passando de 20, comece a dividir.

## Chamadas entre aplicações {#calls-across-applications}

Dentro de um mesmo processo, injete o serviço. Entre aplicações Titan, exponha um serviço Netron versionado e chame sua interface tipada por meio do cliente Netron. Defina a política de autorização do método do serviço uma única vez. O serviço avalia a mesma política para chamadores de navegador, CLI e serviço. Conceda acesso de acordo com a identidade autenticada de cada chamador.

Use um transporte Netron adequado à conexão. Por exemplo, um navegador pode usar HTTP para uma requisição e WebSocket para uma assinatura. O Netron gerencia o handshake, a invocação de métodos e o enquadramento de eventos nessas conexões. Ao integrar um provedor com seu próprio protocolo de comunicação, mantenha esse cliente no adaptador do provedor e exponha a operação da aplicação por meio do Netron. [Transportes do Netron](../netron/transports.md)

## Agrupe serviços em módulos por domínio, não por camada {#group-services-into-modules-by-domain-not-by-layer}

**Errado** — por camada:

```
@Module({ providers: [UsersController, OrdersController, BillingController] })
class ControllersModule {}

@Module({ providers: [UsersRepository, OrdersRepository, BillingRepository] })
class RepositoriesModule {}
```

O "módulo de controllers" não tem nada em comum — ele agrupa funcionalidades não relacionadas apenas porque compartilham o nome de uma camada.

**Certo** — por domínio:

```
@Module({ providers: [UsersService, UsersRepository] })
class UsersModule {}

@Module({ providers: [OrdersService, OrdersRepository] })
class OrdersModule {}
```

Agora o `UsersModule` é autocontido. Refatorá-lo não afeta código não relacionado.

## Mantenha os métodos `@Public` pequenos {#keep-public-methods-small}

Um método `@Public` é um contrato de comunicação (*wire contract*). Ele deve:

- Receber uma entrada tipada (validada na fronteira).
- Delegar o trabalho para auxiliares privados.
- Retornar uma saída tipada.

A maior parte da lógica deve ficar em métodos privados ou em auxiliares injetados (repositórios, validadores, calculadoras). O método `@Public` é apenas uma casca.

```typescript
@Public()
@Validate({ input: CreateOrderSchema })
async create(input: CreateOrder): Promise<Order> {
  await this.validateOwnership(input.userId, input.cartId);
  const order = await this.repo.create(input);
  await this.events.emit('order.created', { orderId: order.id });
  return order;
}

private async validateOwnership(userId: string, cartId: string) { /* … */ }
```

Ler o método `@Public` fornece ao leitor o contrato de comunicação e o fluxo de alto nível. Os auxiliares preenchem os detalhes.

## Evite chamadas de serviço para serviço no mesmo processo sempre que puder {#avoid-service-to-service-calls-in-the-same-process-when-you-can}

Dois serviços no mesmo processo podem chamar um ao outro diretamente via DI. Isso funciona — mas pode mascarar acoplamento. Dois padrões recomendados:

- **Repositório compartilhado.** Se tanto `UsersService` quanto `OrdersService` precisarem consultar usuários, ambos injetam `UsersRepository`. Eles não precisam do `UsersService` em si.
- **Eventos de domínio.** Se `OrdersService` precisar reagir a uma alteração de usuário, assine `user.updated` em vez de chamar `UsersService` diretamente.

Esses padrões reduzem dependências diretas entre serviços e facilitam a divisão em processos separados no futuro.

## Use provedores privados ao módulo livremente {#use-module-private-providers-liberally}

Um provedor em `providers`, mas não em `exports`, é invisível para outros módulos. Use isso para:

- Repositórios internos (`UsersRepository`).
- Validadores (`UsersValidator`).
- Mapeadores (`UsersDtoMapper`).
- Auxiliares que a API pública utiliza, mas dos quais ninguém mais precisa.

Superfícies de exportação menores significam menos acoplamento.

## Evite o padrão "serviço que estende serviço" {#avoid-the-service-sub-classes-service-pattern}

```typescript
class BaseService { /* shared methods */ }

@Service('users@1.0.0')
class UsersService extends BaseService { /* … */ }

@Service('orders@1.0.0')
class OrdersService extends BaseService { /* … */ }
```

Dois problemas:

- **Acoplamento oculto.** Uma mudança em `BaseService` afeta todas as subclasses.
- **Confusão na DI.** O que é injetado em `BaseService`? A mesma coisa ou coisas diferentes para cada subclasse?

Prefira composição: extraia a lógica compartilhada para um serviço auxiliar e injete-o.

```typescript
@Injectable()
class CommonHelper { /* shared methods */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly common: CommonHelper) {}
}
```

## Antipadrões {#anti-patterns}

- **Serviços Deus (*God services*).** Um único `AppService` com 30 métodos abrangendo todos os domínios. Sempre é possível dividi-lo.
- **Serviços anêmicos.** Um serviço com um único método que apenas delega para uma chamada de repositório. Faça o inline; o serviço não agrega valor.
- **Acesso direto ao banco de dados em métodos `@Public`.** Acopla o contrato de comunicação ao esquema do banco. Use um repositório (mesmo que seja fino).
- **Estado em serviços singleton.** O estado da instância é compartilhado entre todas as chamadas. Mova-o para um serviço com escopo `Request` ou armazene-o no banco de dados.
