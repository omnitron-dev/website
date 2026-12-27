---
sidebar_position: 2
id: "pt-br/reference/glossary"
slug: "/pt-br/docs/reference/glossary"
title: "Glossário"
description: "Todos os termos usados na stack, com referências cruzadas."
locale: "pt-br"
canonicalId: "reference/glossary"
canonicalSha256: "b07822155016a4fc"
---

# Glossário {#glossary}

Termos usados em toda a stack. Com referências cruzadas; clique para
acessar a página com mais detalhes.

## A {#a}

**Application** — O objeto raiz do Titan criado por
`Application.create(module, options)`. Gerencia o contêiner de DI,
os transportes do Netron e os hooks de ciclo de vida.
→ [Application](../titan/application)

**`@Auth(opts)`** — Decorator de método de `titan-auth` que
restringe uma chamada RPC por papel (role). `@Auth({roles: ['admin']})`.
→ [Decorators de Auth](../titan/modules/auth.mdx#decorators)

**`AuthenticationClient`** — Gerenciador de estado de autenticação no
navegador (de `@omnitron-dev/netron-browser/auth`): armazena tokens,
faz renovação automática e sincroniza entre abas.
→ [Autenticação no netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Escalonador de pool de workers integrado do `titan-pm`.
Ajusta `instances` com base em CPU / tamanho da fila / memória.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Atraso exponencial entre tentativas de repetição.
`computeBackoff()` é a primitiva compartilhada.

**`BackendPool`** — Cliente RPC multi-backend; roteia chamadas para
diferentes servidores Netron por padrão de nome de serviço.
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Block** — Componente composto de alto nível do Prism — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Blocos do Prism](../frontend/prism/blocks.md)

**Bootstrap** — O ponto de entrada por aplicação que exporta
`defineSystem({...})`. O orquestrador o importa para conhecer
a topologia de processos de uma aplicação.
→ [Configuração](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` para `useQuery`.
Os argumentos são comparados por igualdade profunda (deep-equal).

**`@Cacheable`** — Faz memoização do valor de retorno de um método em `titan-cache`.

**`cuid`** — Gerador de IDs seguro para URLs e resistente a colisões.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Dispara após N falhas consecutivas;
falha rapidamente (fail-fast) durante o período de resfriamento. Entra em estado semiaberto com uma sondagem.
→ [Cliente de navegador / Interface HTTP fluente](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Modo de inicialização por aplicação em que um único fork executa
o bootstrap completo de ponta a ponta. Compare com **module-worker mode**.

**Cluster** — Conjunto de daemons Omnitron com eleição de líder e
replicação de estado. Diferente de **fleet** (sem eleição).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Claim JWT que vincula um access token de curta duração a
um ID de refresh token de longa duração via HMAC. Invalida o access
token imediatamente quando a cadeia de refresh é rotacionada.

**Codegen** — Etapa de tradução entre servidor e cliente (ex.:
OpenAPI → TS, protobuf → TS). Esta stack usa **zero** codegen.

**Container** — O registro de DI; resolve e armazena provedores em cache.
Construído sobre a primitiva Nexus.

**Container identity check** — Proteção em tempo de boot que garante que a
classe `Container` importada pelos módulos de uma aplicação seja fisicamente
a mesma classe do daemon. Versões diferentes causam um erro
explícito em vez de uma falha misteriosa.

**Contextual injection** — Mesmo token de DI, provedores diferentes
selecionados por contexto de requisição (multi-tenant, multiambiente).

**Contract** — A interface de serviço TypeScript. O contrato
entre servidor e cliente.

## D {#d}

**Daemon** — O processo supervisor de longa duração do Omnitron.
Sempre ativo; todo o restante (CLI, webapp) é transiente.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Sintaxe de metadados do TypeScript. `@Service`,
`@Public`, `@Inject`, etc. Conduz a gramática de DI + Netron.
→ [Catálogo de decorators](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Função em `omnitron.config.ts`
que declara o ecossistema (aplicações, stacks, infraestrutura,
supervisão).

**`defineSystem(definition)`** — Função no `bootstrap.ts` por aplicação
que declara a topologia de processos (`IProcessEntry[]`).

**DI** — Injeção de dependência (Dependency Injection). O contêiner resolve dependências
declaradas via construtor ou `@Inject(token)`.

**Discovery** — Primitiva de descoberta de serviços (`titan-discovery`).
Registro respaldado por Redis com heartbeats; compatível com múltiplos pods.

**DLQ** — Dead-letter queue. Notificações que falharam vão para cá para
inspeção manual.

**DTO** — Data Transfer Object. Um formato tipado retornado por um
método RPC.

## E {#e}

**Ecosystem** — Configuração de projeto de nível superior (`omnitron.config.ts`).
Lista aplicações, stacks, supervisão e infraestrutura.

**Edge** — Runtimes projetados para requisições de curta duração próximas aos usuários
(Cloudflare Workers, Deno Deploy). Não suportado pelo daemon do Omnitron
(somente Node).

**Event-bus** — Distribuição de eventos entre serviços. `titan-events`
fornece um barramento em processo; `titan-notifications` adiciona entrega
durável entre processos.

## F {#f}

**Fan-out architecture** — Formato de produção: uma aplicação de identidade
+ N aplicações especialistas compartilhando JWT + registro de sessão no Redis.

**`@Field`** — Campo de formulário com suporte a esquema do Prism. Lê o esquema
zod de `<SchemaProvider>` para tipo / obrigatoriedade / restrições.

**Fleet** — Inventário de daemons remotos endereçados por alias.
Diferente de **cluster** (que adiciona eleição de líder).

**`forFeature(...)`** — Factory de módulo que adiciona configuração adicional
por funcionalidade (repositórios, indicadores, clientes nomeados) após
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Factory de módulo de nível superior. Configuração síncrona vs assíncrona.

**`forWorker(...)`** — Factory específica de `titan-notifications` para
o pod worker (em oposição ao pod produtor).

## G {#g}

**Gateway** — Proxy reverso OpenResty/Lua empacotado com o Omnitron.
Provisionado por stack; oferece suporte a modo de manutenção em Lua.

**Glossary** — Esta página.

## H {#h}

**Health probe** — Verificação Live/Ready que retorna o status do
serviço. Alimentada pelos indicadores de `titan-health`.

**Hook** — Callback de ciclo de vida (`beforeStart`, `afterStart`,
`onHealthCheck`, etc.) declarado em `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Provisionador declarativo do Omnitron
para Postgres / Redis / S3 / contêineres personalizados.
→ [Infraestrutura](../omnitron/infrastructure.md)

**`@Inject(token)`** — Decorator de DI que marca um parâmetro ou
propriedade para resolução baseada em token.

**`@Injectable()`** — Decorator de classe que marca uma classe como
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

**Kysera** — Kysely + plugins incluídos em `titan-database` —
RLS, soft-delete, timestamps, auditoria.

## L {#l}

**L1 / L2 cache** — Cache em duas camadas: L1 em processo (LRU/LFU),
L2 no Redis (durável).

**Leader election** — Variante simplificada de Raft para o modo cluster.
Timeout de eleição de 5–15 s, heartbeat de 2 s.

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy`,
disparado em ordem de dependência.

**Logger** — Logger estruturado baseado em pino; módulo integrado.

**Lua maintenance flag** — Alternância em nível de gateway no Redis; ative
para retornar 503 com página de manutenção sem reiniciar.

## M {#m}

**MCP** — Model Context Protocol. Padrão para agentes de IA
descobrirem e chamarem ferramentas. O servidor MCP do Omnitron expõe ~40 ferramentas.
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Formato de serialização binária. Formato de transmissão padrão
do Netron; preserva Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook plugável por chamada. Três estágios:
pré-requisição / pós-resposta / erro.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Uma unidade de composição. Classe com `@Module({...})`.
Declara provedores + importações + exportações.

**Module-worker mode** — Modo de inicialização por aplicação em que cada
`IProcessEntry` é um fork separado importando apenas o arquivo de módulo
daquele processo. Compare com **classic mode**.

## N {#n}

**Nexus** — O contêiner de DI personalizado que o Titan usa. Baseado em
tokens de classe; oferece suporte a injeção contextual.

**Netron** — Plano RPC do Titan. O mesmo `@Service` em quatro
transportes. → [Netron](../titan/netron)

**Node** — Um processo Node.js OU um nó de fleet (máquina).
Desambiguado pelo contexto.

**`NodeInfo`** — Metadados por nó do Discovery: ID, endereço,
serviços, timestamp.

## O {#o}

**`OmnitronDaemon`** — O serviço RPC principal do daemon.
26 métodos: start/stop/restart/scale/inspect/etc.

**Operator** — Pessoa ou agente que opera a plataforma via CLI /
console / MCP. Também: o papel intermediário de RBAC
(`viewer < operator < admin`).

**Orchestrator** — Subsistema dentro do daemon que cuida da
inicialização por aplicação (carregador de bootstrap, compilador TS, observador de arquivos,
resolvedor de dependências, …).
→ [Orquestrador](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Balanceamento de carga Power-of-two-choices. Escolhe 2 workers
aleatórios; despacha para o menos carregado. Balanceamento quase ótimo.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Decorators de ciclo de vida
em métodos.

**`@Process()`** — Marca uma classe como um processo worker do
`titan-pm`.

**`@Public()`** — Expõe um método no Netron (núcleo);
marcador de bypass de autenticação (titan-auth); marcador de IPC de worker (titan-pm).
Três decorators, efeitos diferentes — distinguidos pelo import.

**Pillar** — Camada de nível superior da stack: Titan, Netron,
Prism, Omnitron.

**`<PrismProvider>`** — Provedor raiz para componentes do Prism;
configura tema MUI, snackbar, etc.

## Q {#q}

**Query cache** — Cache com suporte a React do netron-react construído sobre
QueryCache. Alimenta `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Role-Based Access Control (Controle de Acesso Baseado em Papéis). Três papéis integrados:
viewer, operator, admin.

**Reconciler** — Loop do subsistema de infraestrutura: serviços declarados
vs contêineres reais; criar / recriar / reiniciar /
remover.

**RLS** — Row-Level Security. Recurso do Postgres; o plugin Kysera de
`titan-database` aplica isolamento de tenants na camada SQL.

**Route** — Em RPC: nada (serviços possuem métodos, não URLs).
No webapp: caminho do react-router-dom.

## S {#s}

**Sandbox** — Escopo de DI isolado por contexto. Usado para
tratamento de requisições multi-tenant.

**Schema-aware form** — Padrão `<SchemaProvider>` + `<Field>` do Prism.
O esquema define o tipo de entrada, obrigatoriedade e restrições.

**Service** — Classe com `@Service('name@version')`. Expõe
métodos `@Public()` pelo Netron.

**Service descriptor** — Metadados em tempo de execução sobre um serviço:
nome, versão, métodos, esquemas. Retornado por
`getServiceDescriptor`.

**Session** — Sessão de autenticação do usuário. ID armazenado no Redis em
`omni:session:{sid}`; revogação instantânea via exclusão.

**Stack** — Ambiente nomeado em um projeto (dev / staging /
prod). Cada um pode ter suas próprias sobrescrições de infraestrutura.

**Stale-while-revalidate** — Estratégia de cache: serve dados obsoletos e atualiza
em segundo plano. As opções de `titan-cache` com esse nome são declaradas, mas não
consumidas por sua implementação atual.

## T {#t}

**TTL** — Time-to-live. Usado para entradas de cache, registros de
sessão e heartbeats de descoberta.

**`titan-X`** — Pacote oficial de workspace instalável separadamente (ex.:
`titan-auth`, `titan-cache`).

**Topology** — Declaração por processo de `expose` /
`access` controlando a malha de serviços entre processos.

**Transport** — Formato de transmissão. O Netron fala quatro: HTTP, WS, TCP,
Unix.

**Tutorial** — O guia passo a passo em 6 etapas.
→ [Tutorial](../tutorial)

## U {#u}

**Unix socket** — Mecanismo de IPC local. Plano de gerenciamento
padrão do daemon do Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** — Visualização de 90 dias em verde/amarelo/vermelho por nó
no webapp.

## V {#v}

**`@Validate({ input: schema })`** — Decorator que executa um esquema zod antes
do corpo do método. Entrada inválida lança `Errors.validation`.

**Viewer** — Papel de RBAC mais baixo. Somente leitura: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log. Usado por `titan-telemetry-relay` para
armazenamento em buffer durável.

**Worker pool** — Grupo de processos com múltiplas instâncias e balanceamento
de carga P2C; gerenciado por `titan-pm`.

## Z {#z}

**Zod** — Biblioteca de esquemas. Usada em toda parte para validação,
configuração e tipos de contrato. Reexportada de
`@omnitron-dev/titan/validation`.

**Zero codegen** — A propriedade marcante da stack: nenhum
código gerado entre servidor e cliente; o compilador TypeScript
é a única fonte da verdade.

## Veja também {#see-also}

- [Referência de pacotes](./packages.md) — todos os pacotes npm
- [Arquitetura](../foundations/architecture.md) — o que se encaixa onde
- [Comparação](../comparison.md) — termos no contexto de alternativas
