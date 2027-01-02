---
sidebar_position: 2
id: "pt-br/reference/glossary"
slug: "/pt-br/docs/reference/glossary"
title: "Glossário"
description: "Todos os termos usados em toda a stack, com referências cruzadas."
locale: "pt-br"
canonicalId: "reference/glossary"
canonicalSha256: "a5fc44c09cb1c7a7"
---

# Glossário {#glossary}

Termos usados em toda a stack. Com referências cruzadas; clique para
acessar a página mais detalhada.

## A {#a}

**Application** — O objeto raiz do Titan criado por
`Application.create(module, options)`. Possui o contêiner de DI,
os transportes do Netron e os hooks de ciclo de vida.
→ [Application](../titan/application)

**`@Auth(opts)`** — Decorador de método de `@omnitron-dev/titan/decorators`
que restringe uma chamada RPC do Netron por role/permissão/política.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` fornece os decoradores separados
`@RequireAuth` / `@RequireRole`.)
→ [Autenticação do Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Gerenciador de estado de autenticação no navegador
(de `@omnitron-dev/netron-browser`): armazena tokens,
renova automaticamente e sincroniza entre abas.
→ [Autenticação do netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Escalador de pool de workers integrado do `titan-pm`.
Ajusta `instances` com base em CPU / profundidade da fila / memória.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Atraso exponencial entre tentativas de repetição (retry).
`computeBackoff()` é a primitiva compartilhada.

**`BackendPool`** — Gerenciador de pool de conexões subjacente usado pelo
`MultiBackendClient` (`createMultiBackendClient`) para inicialização
preguiçosa (lazy) de backends, estado de integridade/drenagem e ciclo de vida (`MultiBackendClient`
roteia chamadas para servidores Netron por padrão de nome de serviço via `ServiceRouter`).
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Block** — Componente composto de alto nível do Prism — `AuthBlock` (`AuthBlock.Login`,
`AuthBlock.Register`, etc.), `<DashboardBlock>`, `<DataGridBlock>`.
→ [Blocos do Prism](../frontend/prism/blocks.md)

**Bootstrap** — O ponto de entrada por aplicação que exporta
`defineSystem({...})`. O orquestrador o importa para conhecer
a topologia de processos de uma aplicação.
→ [Configuração](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` para `useQuery`.
Os argumentos (`args`) são comparados por igualdade profunda (deep-equal).

**`@Cacheable`** — Faz memoização do valor de retorno de um método no `titan-cache`.

**`cuid`** — Gerador de IDs seguros para URL e resistentes a colisões.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Dispara após N falhas consecutivas;
falha rapidamente (fail-fast) durante o período de espera (cooldown). Entra em estado semiaberto (half-open) com uma sondagem.
→ [Cliente de navegador / Interface HTTP fluente](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Modo legado de inicialização por aplicação (`mode: 'classic'`, `entry.script`)
que cria um fork de um único script independente sem `bootstrap` / `defineSystem()`.
Compare com o **modo bootstrap** (`mode: 'bootstrap'`, `entry.bootstrap`), que
carrega `defineSystem()` e supervisiona workers por processo e em pool.

**Cluster** — Conjunto de daemons do Omnitron com eleição de líder +
replicação de estado. Diferente de **fleet** (sem eleição).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Claim JWT que vincula um access token de curta duração a
um ID de refresh token de longa duração via HMAC. Invalida o access
token imediatamente quando a cadeia de refresh rotaciona.

**Codegen** — Etapa de tradução entre servidor e cliente (por exemplo,
OpenAPI → TS, protobuf → TS). Esta stack usa **zero** codegen.

**Container** — O registro de DI; resolve e armazena provedores em cache.
Construído sobre a primitiva Nexus.

**Container identity check** — Verificação em tempo de inicialização que garante que a
classe `Container` importada pelos módulos de uma aplicação seja fisicamente
a mesma classe do daemon. Versões diferentes causam um
erro explícito em vez de uma falha misteriosa.

**Contextual injection** — Mesmo token de DI, provedores diferentes
selecionados por contexto de requisição (multilocatário, multiambiente).

**Contract** — A interface TypeScript de serviço. O contrato
entre servidor e cliente.

## D {#d}

**Daemon** — O processo supervisor de longa duração do Omnitron.
Sempre ativo; todo o resto (CLI, aplicação web) é transiente.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Sintaxe de metadados do TypeScript. `@Service`,
`@Public`, `@Inject`, etc. Orienta a gramática de DI + Netron.
→ [Catálogo de decoradores](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Função em `omnitron.config.ts`
que declara o ecossistema (aplicações, stacks, infraestrutura,
supervisão).

**`defineSystem(definition)`** — Função no `bootstrap.ts` de cada aplicação
que declara a topologia de processos (`IProcessEntry[]`).

**DI** — Injeção de dependência (Dependency Injection). O contêiner resolve dependências
declaradas via construtor ou `@Inject(token)`.

**Discovery** — Primitiva de descoberta de serviços (`titan-discovery`).
Registro apoiado em Redis com heartbeats; ciente de múltiplos pods.

**DLQ** — Dead-letter queue (fila de mensagens mortas). Notificações que falharam vão parar aqui para
inspeção manual.

**DTO** — Data Transfer Object (Objeto de Transferência de Dados). Uma estrutura tipada retornada por um
método RPC.

## E {#e}

**Ecosystem** — Configuração de nível superior do projeto (`omnitron.config.ts`).
Lista aplicações, stacks, supervisão e infraestrutura.

**Edge** — Runtimes projetados para requisições de curta duração próximas aos usuários
(Cloudflare Workers, Deno Deploy). Não suportados pelo daemon do Omnitron
(apenas Node).

**Event-bus** — Distribuição de eventos entre serviços. `titan-events`
inclui um barramento em processo; `titan-notifications` adiciona entrega durável
entre processos.

## F {#f}

**Fan-out architecture** — Formato de produção: uma aplicação de identidade
+ N aplicações especialistas compartilhando JWT + registro de sessão no Redis.

**`<Field>`** — Namespace de campos de formulário do Prism vinculado ao RHF (`Field.Text`,
`Field.Select`, …), pareado com `zodResolver` e construtores opcionais
de validação localizada via `<SchemaProvider>`.

**Fleet** — Inventário de daemons remotos endereçados por alias.
Separado de **cluster** (que adiciona eleição de líder).

**`forFeature(...)`** — Factory de módulo que adiciona configurações adicionais
por funcionalidade (repositórios, indicadores, clientes nomeados) após
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Factory de módulo de nível superior. Configuração síncrona vs. assíncrona.

**`forWorker(...)`** — Factory específica do `titan-notifications` para
o pod worker (vs. pod produtor).

## G {#g}

**Gateway** — Proxy reverso OpenResty/Lua empacotado com o Omnitron.
Provisionado por stack; suporta modo de manutenção em Lua.

**Glossary** — Esta página.

## H {#h}

**Health probe** — Verificação de Live/Ready que retorna o status
do serviço. Alimentada pelos indicadores de `titan-health`.

**Hook** — Callback de ciclo de vida (`beforeStart`, `afterStart`,
`onHealthCheck`, etc.) declarado em `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Provisionador declarativo do Omnitron
para Postgres / Redis / S3 / contêineres personalizados.
→ [Infraestrutura](../omnitron/infrastructure.md)

**`@Inject(token)`** — Decorador de DI que marca um parâmetro ou
propriedade para resolução baseada em token.

**`@Injectable()`** — Decorador de classe que marca uma classe como
instanciável por DI.

**`IProcessEntry`** — Especificação por processo em `defineSystem`.
Torna-se exatamente um fork (ou N se `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Chaves públicas usadas para verificar JWTs
RS256; rotacionadas por URL.

**JWT** — JSON Web Token. A credencial de autenticação padrão.

## K {#k}

**Kb** — Framework de base de conhecimento que alimenta `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + plugins incluídos no `titan-database` —
RLS, soft-delete, timestamps e auditoria.

## L {#l}

**L1 / L2 cache** — Cache em duas camadas: L1 em processo (LRU/LFU),
L2 no Redis (durável).

**Leader election** — Coordenação baseada em lease do PostgreSQL para o modo cluster
(`discovery: 'postgres'`, `leaseTtlMs` padrão de 15 s, `heartbeatInterval`
padrão de 2 s).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` em provedores; `onStart`/`onStop` em classes `@Module` e hooks de `Application`).

**Logger** — Logger estruturado baseado em pino; módulo integrado.

**Lua maintenance flag** — Alternador no nível do gateway no Redis; ative
para retornar 503 com página de manutenção sem reiniciar.

**Lumen** — Sistema de compilação e publicação de documentos (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Visão geral do Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Padrão para agentes de IA
descobrirem e chamarem ferramentas. O servidor MCP do Omnitron expõe 62 ferramentas tipadas
(51 ferramentas de daemon + 11 ferramentas de KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Formato de serialização binária. Formato de transmissão padrão
do Netron; preserva Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook plugável por chamada. Três estágios:
pré-requisição / pós-resposta / erro.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Uma unidade de composição. Classe com `@Module({...})`.
Declara provedores + imports + exports.

**Module-worker mode** — Modo de inicialização por aplicação em que cada
`IProcessEntry` é um fork separado que importa apenas o arquivo
de módulo daquele processo. Compare com **classic mode**.

## N {#n}

**Nexus** — O contêiner de DI personalizado que o Titan usa. Baseado em
tokens de classe; suporta injeção contextual.

**Netron** — O plano RPC do Titan. O mesmo `@Service` sobre quatro
transportes. → [Netron](../titan/netron)

**Node** — Um processo Node.js OU um nó de fleet (máquina).
Desambiguado pelo contexto.

**`NodeInfo`** — Metadados por nó do Discovery: ID, endereço,
serviços, timestamp.

## O {#o}

**`OmnitronDaemon`** — O serviço RPC principal do daemon.
32 métodos: start/stop/restart/scale/inspect/watch/etc.
→ [Referência de serviços](../omnitron/services-reference.md)

**Operator** — Pessoa / agente que opera a plataforma via CLI /
console / MCP. Também: role intermediária de RBAC
(`viewer < operator < admin`).

**Orchestrator** — Subsistema dentro do daemon que cuida da
inicialização por aplicação (carregador de bootstrap, compilador ts, observador de arquivos,
resolvedor de dependências, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Balanceamento de carga Power-of-two-choices (potência de duas escolhas). Escolhe 2 workers
aleatórios; despacha para o menos carregado. Balanceamento quase ideal.

**PaaS** — Platform-as-a-Service (Plataforma como Serviço). Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Decoradores de ciclo de vida
em métodos.

**`@Process()`** — Marca uma classe como um processo worker do `titan-pm`.

**`@Public()`** — Expõe um método no Netron (core);
marcador de bypass de autenticação (titan-auth); marcador de IPC de worker (titan-pm).
Três decoradores, efeitos diferentes — distinguidos pelo import.

**Pillar** — Camada de nível superior da stack: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Provedor raiz para componentes do Prism;
configura o tema MUI, snackbar, etc.

## Q {#q}

**Query cache** — Cache ciente de React do netron-react construído sobre
QueryCache. Alimenta `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Role-Based Access Control (Controle de Acesso Baseado em Roles). Três roles integradas:
viewer, operator, admin.

**Reconciler** — Loop do subsistema de infraestrutura: serviços
declarados vs. contêineres reais; criar / recriar / reiniciar /
remover.

**RLS** — Row-Level Security (Segurança em Nível de Linha). Recurso do Postgres; o plugin Kysera
do `titan-database` impõe isolamento de locatário (tenant) na camada SQL.

**Route** — Em RPC: nada (serviços possuem métodos, não URLs).
Em aplicação web: caminho do react-router-dom.

## S {#s}

**Sandbox** — Escopo de DI isolado por contexto. Usado para
tratamento de requisições multilocatário.

**Schema-aware form** — Padrão `<SchemaProvider>` + `<Field>` do Prism.
O schema orienta o tipo de entrada, obrigatoriedade e restrições.

**Service** — Classe com `@Service('name@version')`. Expõe
métodos `@Public()` sobre o Netron.

**Service descriptor** — Metadados em tempo de execução sobre um serviço:
nome, versão, métodos, schemas. Retornado por
`getServiceDescriptor`.

**Session** — Sessão de autenticação de usuário. Em aplicações Titan que usam `@omnitron-dev/titan-auth/preset/shared-session`,
os IDs de sessão são armazenados no Redis em `omni:session:{sid}` com revogação
instantânea via exclusão; sessões humanas do Console/daemon do Omnitron são armazenadas no
PostgreSQL (`omnitron_sessions`).

**Stack** — Ambiente nomeado em um projeto (dev / staging /
prod). Cada um pode ter suas próprias sobrescritas de infraestrutura.

**Stale-while-revalidate** — Estratégia de cache: servir dados obsoletos e atualizar
em segundo plano. As opções do `titan-cache` com esse nome são declaradas, mas não
consumidas por sua implementação atual.

## T {#t}

**TTL** — Time-to-live (tempo de vida). Usado para entradas de cache, registros
de sessão e heartbeats de discovery.

**`titan-X`** — Pacote oficial do workspace instalável separadamente (por exemplo,
`titan-auth`, `titan-cache`).

**Topology** — Declaração por processo de `expose` /
`access` que controla a malha de serviços entre processos.

**Transport** — Formato de transporte. O Netron fala quatro: HTTP, WS, TCP,
Unix.

**Tutorial** — O guia passo a passo em 6 etapas.
→ [Tutorial](../tutorial)

## U {#u}

**Unix socket** — Mecanismo de IPC local. Plano de gerenciamento
padrão do daemon do Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** — Visualização de 90 dias em verde/amarelo/vermelho por nó
na aplicação web.

## V {#v}

**`@Validate({ input: schema })`** — Decorator que executa um schema zod antes
do corpo do método. Entradas inválidas lançam `Errors.validation`.

**Viewer** — Papel RBAC de menor privilégio. Somente leitura: listar / inspecionar /
status / métricas / saúde / logs.

## W {#w}

**WAL** — Write-Ahead Log. Usado pelo `titan-telemetry-relay` para
buffering durável.

**Worker pool** — Grupo de processos multi-instância com balanceamento de carga P2C;
gerenciado pelo `titan-pm`.

## Z {#z}

**Zod** — Biblioteca de schemas. Usada em todo o projeto para validação,
configuração e tipos de contrato. Reexportada de
`@omnitron-dev/titan/validation`.

**Zero codegen** — A propriedade distintiva da stack: nenhum
código gerado entre servidor e cliente; o compilador TypeScript
é a única fonte da verdade.

## Veja também {#see-also}

- [Referência de pacotes](./packages.md) — todos os pacotes npm
- [Arquitetura](../foundations/architecture.md) — o que se encaixa onde
- [Comparação](../comparison.md) — termos no contexto de alternativas
