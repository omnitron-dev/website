---
sidebar_position: 1
id: "pt-br/titan/concepts/design-principles"
slug: "/pt-br/docs/titan/concepts/design-principles"
title: "Princípios de Design"
description: "As sete decisões de engenharia que moldam cada API no Titan."
locale: "pt-br"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "c26af7e112795a5f"
---

# Princípios de Design {#design-principles}

Todo framework tem algumas decisões estruturais fundamentais. O Titan tem sete.
Elas não são negociáveis dentro do framework — são a forma como o framework foi
projetado, o motivo pelo qual as APIs têm a aparência que têm e o que muda quando
você constrói sobre ele.

## 1. Explicitude acima de mágica {#1-explicitness-over-magic}

Registre os provedores e as importações da aplicação explicitamente:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Algumas APIs também utilizam descoberta e convenções: decoradores de agendamento
e eventos varrem provedores registrados, a descoberta de módulos pode carregar
caminhos configurados e certos decoradores de método leem campos convencionais da
instância ou um fallback de ambiente. Inspecione o contrato de conexão de cada
decorador em vez de assumir que a injeção por construtor é a única fonte de uma
dependência.

## 2. Pague apenas pelo que você usa {#2-pay-only-for-what-you-use}

Os módulos do Titan são pacotes de workspace separados, mas o núcleo do Titan já
depende de Pino, Zod, suporte a WebSocket e outras bibliotecas de runtime. Config
e Logger são carregados por padrão, a menos que os módulos principais sejam
desabilitados. Uma integração não utilizada pode evitar a inicialização sem
remover seu pacote do grafo de instalação.

Consulte o [inventário de dependências de módulos](../modules/module-map.mdx#install-footprint)
e os manifestos dos pacotes para entender o custo de instalação. A separação em
pacotes, por si só, não garante um footprint de runtime menor nem compatibilidade
independente de versões.

## 3. As mesmas primitivas operam o sistema {#3-the-same-primitives-operate-the-system}

O Omnitron é construído sobre o ciclo de vida, a DI do Titan e o Netron RPC. A CLI
e o Console utilizam serviços publicados pelo daemon. Serviços Titan independentes
ainda precisam de sua própria conexão, autenticação e instrumentação; eles não
herdam o servidor HTTP de métricas do daemon nem as pontes do orquestrador apenas
ao importar um módulo.

Health RPC e sondas HTTP são pontos de entrada diferentes. Rastreie a rota ou o
método de serviço real usado por um operador antes de atribuir seu comportamento
a um módulo.

## 4. O contrato é um tipo TypeScript {#4-the-contract-is-a-typescript-type}

O contrato de comunicação entre o servidor e qualquer chamador — navegador,
dispositivo móvel, serviço a serviço, CLI — é a **própria interface de serviço
TypeScript**. Não há etapa de geração de código. Nenhuma especificação OpenAPI
para manter sincronizada. Nenhuma compilação de protobuf.

```typescript
// Server — the contract is the class.
@Service('users@1.0.0')
export class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { … }
}

// Client — the same type, imported from a shared package.
const users = await client.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
//    ^? User | null   — the *server's* return type
```

Uma alteração de assinatura no servidor falha o build em todos os chamadores na
mesma invocação do `tsc`. Divergência de contrato é um erro de compilação, não um
alerta de produção às 3 da manhã.

## 5. Erros são valores {#5-errors-are-values}

Métodos de serviço que podem falhar lançam erros tipados (`TitanError` e suas
subclasses), cada um carregando um status no estilo HTTP, um payload estruturado
em `details` e um `code` estável. O cliente recebe o mesmo erro tipado com o mesmo
payload.

```typescript
// Server — typed failure.
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

class Users {
  @Public()
  async findById(id: string): Promise<User> {
    const user = await usersRepo.findById(id);
    if (!user) throw Errors.notFound('user', id);
    return user;
  }
}

// Client — discriminate by code (or by class for AuthError /
// PermissionError / RateLimitError subclasses).
try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    /* handle */
  }
}
```

Pelo transporte **HTTP**, instâncias nativas de `Error` que escapam do seu código
são convertidas via `toTitanError` para `ErrorCode.INTERNAL_ERROR` (status `500`)
e registradas em log no servidor. Pelos **transportes binários do Netron**
(WebSocket, TCP, Unix), subclasses padrão de `Error` são serializadas via
msgpack ext `126` com sua identidade de classe e mensagem intactas (stack traces
são omitidos por padrão). Lance instâncias explícitas de `TitanError` com
mensagens intencionais para erros voltados ao cliente em vez de deixar mensagens
brutas de `Error` trafegarem pela rede.

## 6. O ciclo de vida é observável {#6-lifecycle-is-observable}

Provedores declaram `onInit` e `onDestroy` (ou `@PostConstruct` / `@PreDestroy`),
enquanto classes `@Module` declaram `onStart(app)` e `onStop(app)`. O Titan
executa a inicialização e a parada dos módulos na ordem de dependência e na ordem
reversa de dependência, respectivamente, e descarta as instâncias dos provedores
de DI antes da desmontagem dos módulos. Uma falha na inicialização aborta a
transição e reverte os módulos já iniciados para que não exista um estado de
execução "meio inicializado".

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnDestroy {
  async onInit() { await this.cache.warm(); }
  async onDestroy() { await this.queue.flush(); }
}
```

O encerramento executa os hooks de ciclo de vida na ordem reversa com um watchdog
global `gracefulShutdownTimeout`. Uma saída forçada garante que não haja
processos zumbis.

## 7. O contêiner é a única fonte da verdade {#7-the-container-is-the-single-source-of-truth}

Todo objeto gerenciado pelo Titan pertence ao contêiner Nexus. O contêiner resolve
dependências, gerencia escopos, aplica middlewares e dispara hooks de ciclo de
vida. Três corolários:

- **Sem globais.** Um "serviço global" é um provedor com escopo singleton no
  contêiner.
- **Sem vazamento de instâncias.** Os testes instanciam um novo contêiner por
  teste; nada é carregado de um para o outro.
- **Um único lugar para consultar.** Quando você pergunta "o que esta aplicação
  contém?", a resposta é "tudo o que o contêiner armazena, na topologia declarada
  pelos módulos."

## A forma que essas decisões produzem {#the-shape-these-decisions-produce}

Uma aplicação Titan, vista de fora, é:

- Um único objeto `Application` que detém tudo.
- Uma árvore de módulos com importações / exportações / provedores declarados.
- Um conjunto de serviços expostos via Netron.
- Um conjunto de módulos opcionais do ecossistema (config, logger, db, cache etc.).
- Zero estado implícito de ambiente.

Uma aplicação Titan, vista de dentro de um método de serviço, é:

- `this` é a instância do serviço, com suas dependências injetadas pelo construtor.
- Os argumentos de entrada são validados automaticamente quando um `@Contract` em
  nível de classe é declarado acima de `@Service` (ou validação completa de
  entrada/saída via `ValidationMiddleware`).
- Quando conectado no middleware de entrada (`extractTraceparent` + `withTrace`),
  um contexto de rastreamento W3C permanece vinculado ao escopo assíncrono atual
  via `@omnitron-dev/titan/tracing`.
- O logging estruturado é injetado via `LOGGER_TOKEN` (`ILogger`) ou `@Logger()`.
- Erros lançados tornam-se respostas estruturadas na rede (`TitanError` em todos
  os transportes; o HTTP encapsula `Error` simples como `500 INTERNAL_ERROR`).

Esse é o framework inteiro. Continue lendo para conhecer a mecânica.
