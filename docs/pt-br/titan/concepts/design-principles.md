---
sidebar_position: 1
id: "pt-br/titan/concepts/design-principles"
slug: "/pt-br/docs/titan/concepts/design-principles"
title: "Princípios de design"
description: "As sete decisões de engenharia que moldam cada API no Titan."
locale: "pt-br"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "f03494cb9d62041c"
---

# Princípios de design {#design-principles}

Todo framework tem algumas decisões estruturais fundamentais. O Titan tem sete. Elas
não são negociáveis dentro do framework — são a forma como o framework foi
projetado, o motivo pelo qual as APIs têm a aparência que têm e o que muda quando você
constrói sobre ele.

## 1. Explicitude acima de mágica {#1-explicitness-over-magic}

Registre explicitamente os provedores e as importações da aplicação:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Algumas APIs também usam descoberta e convenções: decorators de agendador/eventos
varrem os provedores registrados, a descoberta de módulos pode carregar caminhos configurados
e certos decorators de método leem campos convencionais da instância ou um fallback ambiente.
Inspecione o contrato de conexão de cada decorator em vez de presumir que a injeção
via construtor é a única origem de uma dependência.

## 2. Pague apenas pelo que você usa {#2-pay-only-for-what-you-use}

Os módulos do Titan são pacotes separados no workspace, mas o núcleo do Titan já depende de
Pino, Zod, suporte a WebSocket e outras bibliotecas de runtime. Config e Logger são
carregados por padrão, a menos que os módulos principais sejam desativados. Uma integração não utilizada
pode evitar a inicialização sem remover seu pacote do grafo de instalação.

Use o [inventário de dependências de módulos](../modules/module-map.mdx#install-footprint)
e os manifestos de pacotes para entender o custo de instalação. A separação em pacotes, por si só,
não garante um footprint de runtime menor nem compatibilidade independente de versões.

## 3. As mesmas primitivas operam o sistema {#3-the-same-primitives-operate-the-system}

O Omnitron é construído sobre o ciclo de vida do Titan, DI e Netron RPC. A CLI e o Console
usam serviços publicados do daemon. Serviços Titan independentes ainda precisam de sua própria
conexão, autenticação e instrumentação; eles não adquirem o servidor HTTP de métricas do daemon
nem as pontes do orquestrador apenas importando um módulo.

RPC de health e sondas HTTP são pontos de entrada diferentes. Rastreie a rota real
ou o método de serviço usado por um operador antes de atribuir seu comportamento a um módulo.

## 4. O contrato é um tipo TypeScript {#4-the-contract-is-a-typescript-type}

O contrato de comunicação entre o servidor e qualquer chamador — navegador, mobile,
serviço para serviço, CLI — é a **própria interface de serviço TypeScript**.
Não há etapa de codegen. Nenhuma especificação OpenAPI para manter sincronizada.
Nenhuma compilação de protobuf.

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

Uma alteração de assinatura no servidor quebra o build em todos os chamadores na
mesma invocação do `tsc`. Divergência é um erro de compilação, não um alerta de
produção às 3h da manhã.

## 5. Erros são valores {#5-errors-are-values}

Métodos de serviço que podem falhar lançam erros tipados (`TitanError` e
suas subclasses), cada um carregando um status no estilo HTTP, um payload
estruturado `details` e um `code` estável. O cliente recebe o mesmo
erro tipado com o mesmo payload.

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

Instâncias nativas de `Error` que escapam do seu código são encapsuladas com
`ErrorCode.INTERNAL_ERROR` (status 500) e registradas no servidor
com o stack original. O cliente nunca vê um 500 opaco sem
estrutura.

## 6. O ciclo de vida é observável {#6-lifecycle-is-observable}

Todo serviço pode declarar `onInit`, `onStart`, `onStop`, `onDestroy`.
O container os dispara em **ordem de dependência** — serviços com mais
dependências são inicializados depois de suas dependências e encerrados antes delas. Uma
falha em qualquer fase aborta a transição correspondente com um erro tipado.
Não existe estado "meio inicializado" em que alguns serviços estão
prontos e outros não.

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnStop {
  async onInit() { await this.cache.warm(); }
  async onStop() { await this.queue.flush(); }
}
```

O encerramento executa os hooks de ciclo de vida na ordem inversa com um watchdog
global `gracefulShutdownTimeout`. Uma saída forçada garante que não fiquem
processos zumbis.

## 7. O container é a única fonte da verdade {#7-the-container-is-the-single-source-of-truth}

Todo objeto gerenciado pelo Titan pertence ao container Nexus. O
container resolve dependências, gerencia escopos, aplica middlewares e
dispara hooks de ciclo de vida. Três corolários:

- **Sem globais.** Um "serviço global" é um provedor com escopo singleton
  no container.
- **Sem vazamento de instâncias.** Os testes instanciam um novo container por
  teste; nada vaza entre eles.
- **Um único lugar para consultar.** Quando você pergunta "o que esta aplicação contém?",
  a resposta é "tudo o que o container armazena, na topologia
  declarada pelos módulos."

## A forma que essas decisões produzem {#the-shape-these-decisions-produce}

Uma aplicação Titan, vista de fora, é:

- Um único objeto `Application` que detém tudo.
- Uma árvore de módulos com imports / exports / providers declarados.
- Um conjunto de serviços expostos via Netron.
- Um conjunto de módulos opcionais do ecossistema (config, logger, db, cache, etc.).
- Zero estado ambiente.

Uma aplicação Titan, vista de dentro de um método de serviço, é:

- `this` é a instância do serviço, com suas dependências injetadas via construtor.
- Os parâmetros do método são validados contra o schema que você declarou.
- O contexto de trace é anexado ao escopo assíncrono atual.
- O logger acessível via `this.logger` está vinculado ao nome do serviço.
- Erros lançados tornam-se respostas tipadas na rede.

Esse é todo o framework. Continue lendo para ver a mecânica em detalhes.
