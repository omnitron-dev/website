---
sidebar_position: 2
id: "pt-br/reference/glossary"
slug: "/pt-br/docs/reference/glossary"
title: "Glossário"
description: "Todos os termos usados na stack, com referências cruzadas."
locale: "pt-br"
canonicalId: "reference/glossary"
canonicalSha256: "ede9d3828a67cfd5"
---

# Glossário {#glossary}

Termos usados em toda a stack. Com referências cruzadas; clique para acessar
a página detalhada.

## A {#a}

**Application** — O objeto raiz do Titan criado por
`Application.create(module, options)`. Possui o contêiner de DI,
os transportes do Netron e os hooks de ciclo de vida.
→ [Application](../titan/application)

**`@Auth(opts)`** — Decorador de método de `@omnitron-dev/titan/decorators`
que restringe uma chamada RPC do Netron por função (role)/permissão/política.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` fornece os decoradores
separados `@RequireAuth` / `@RequireRole`.)
→ [Autenticação no Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Gerenciador de estado de autenticação no navegador
(de `@omnitron-dev/netron-browser`): armazena tokens,
faz renovação automática e sincroniza entre abas.
→ [Autenticação no netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Escalador de pool de workers integrado ao `titan-pm`.
Ajusta `instances` com base em CPU / tamanho da fila / memória.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Atraso exponencial entre tentativas de repetição.
`computeBackoff()` é a primitiva compartilhada.

**`BackendPool`** — Gerenciador subjacente de pool de conexões usado por
`MultiBackendClient` (`createMultiBackendClient`) para inicialização tardia
de backends, estado de integridade/drenagem e ciclo de vida (`MultiBackendClient`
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
Os argumentos são comparados por igualdade profunda.

**`@Cacheable`** — Memoriza o valor de retorno de um método no `titan-cache`.

**`cuid`** — Gerador de IDs seguros para URL e resistentes a colisões.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Desarma após N falhas consecutivas;
falha rapidamente durante o período de espera (cooldown). Entra em estado semiaberto com uma sondagem.
→ [Cliente de navegador / Interface HTTP fluente](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Modo legado de inicialização por aplicação (`mode: 'classic'`, `entry.script`)
que cria um fork de um único script autônomo sem `bootstrap` / `defineSystem()`.
Compare com o **modo bootstrap** (`mode: 'bootstrap'`, `entry.bootstrap`), que
carrega `defineSystem()` e supervisiona workers por processo e em pool.

**Cluster** — Conjunto de daemons do Omnitron com eleição de líder +
replicação de estado. Diferente de **fleet** (sem eleição).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Claim JWT que vincula um token de acesso de curta duração ao
ID de um refresh token de longa duração via HMAC. Invalida o token de acesso
imediatamente quando a cadeia de renovação rotaciona.

**Codegen** — Etapa de tradução entre servidor e cliente (por exemplo,
OpenAPI → TS, protobuf → TS). Esta stack usa **zero** codegen.

**Container** — O registro de DI; resolve e armazena provedores em cache.
Construído sobre a primitiva Nexus.

**Container identity check** — Verificação no momento da inicialização que garante que a
classe `Container` importada pelos módulos de uma aplicação seja fisicamente
a mesma classe que a do daemon. Versões diferentes causam
um erro explícito em vez de uma falha misteriosa.

**Contextual injection** — Mesmo token de DI, provedores diferentes
selecionados por contexto de requisição (multi-tenant, multiambiente).

**Contract** — A interface de serviço em TypeScript. O contrato
entre servidor e cliente.

## D {#d}

**Daemon** — O processo supervisor de longa duração do Omnitron.
Sempre ativo; todo o restante (CLI, aplicação web) é transitório.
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
Registro apoiado em Redis com heartbeats; compatível com múltiplos pods.

**DLQ** — Fila de mensagens mortas (Dead-letter queue). Notificações que falharam vão para cá para
inspeção manual.

**DTO** — Data Transfer Object. Uma estrutura tipada retornada por um
método RPC.

## E {#e}

**Ecosystem** — Configuração de nível superior do projeto (`omnitron.config.ts`).
Lista aplicações, stacks, supervisão e infraestrutura.

**Edge** — Runtimes projetados para requisições de curta duração próximas aos usuários
(Cloudflare Workers, Deno Deploy). Não suportados pelo daemon do Omnitron
(somente Node).

**Event-bus** — Distribuição de eventos entre serviços. `titan-events`
inclui um barramento em processo; `titan-notifications` adiciona entrega
durável entre processos.

## F {#f}

**Fan-out architecture** — Formato de produção: uma aplicação de identidade
+ N aplicações especialistas compartilhando JWT + registro de sessões no Redis.

**`<Field>`** — Namespace de campos de formulário do Prism vinculado ao RHF (`Field.Text`,
`Field.Select`, …), combinado com `zodResolver` e construtores opcionais de validação
localizada do `<SchemaProvider>`.

**Fleet** — Inventário de daemons remotos endereçados por alias.
Separado de **cluster** (que adiciona eleição de líder).

**`forFeature(...)`** — Fábrica de módulo que adiciona configuração adicional
por funcionalidade (repositórios, indicadores, clientes nomeados) após
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Fábrica de módulo de nível superior. Configuração síncrona vs. assíncrona.

**`forWorker(...)`** — Fábrica específica de `titan-notifications` para
o pod worker (em oposição ao pod produtor).

## G {#g}

**Gateway** — Proxy reverso OpenResty/Lua empacotado com o Omnitron.
Provisionado por stack; suporta modo de manutenção em Lua.

**Glossary** — Esta página.

## H {#h}

**Health probe** — Verificação de Live/Ready que retorna o status do
serviço. Alimentada pelos indicadores do `titan-health`.

**Hook** — Callback de ciclo de vida (`beforeStart`, `afterStart`,
`onHealthCheck`, etc.) declarado em `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — O provisionador declarativo do Omnitron
para Postgres / Redis / S3 / contêineres personalizados.
→ [Infraestrutura](../omnitron/infrastructure.md)

**`@Inject(token)`** — Decorador de DI que marca um parâmetro ou
propriedade para resolução baseada em token.

**`@Injectable()`** — Decorador de classe que marca uma classe como
instanciável via DI.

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
RLS, exclusão lógica (soft-delete), timestamps, auditoria.

## L {#l}

**L1 / L2 cache** — Cache em duas camadas: L1 em processo (LRU/LFU),
L2 no Redis (durável).

**Leader election** — Coordenação baseada em concessões (leases) no PostgreSQL para o modo cluster
(`discovery: 'postgres'`, `leaseTtlMs` padrão de 15 s, `heartbeatInterval`
padrão de 2 s).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` em provedores; `onStart`/`onStop` em classes `@Module` e hooks de `Application`).

**Logger** — Logger estruturado baseado em pino; módulo integrado.

**Lua maintenance flag** — Alternador no nível do gateway no Redis; ative
para retornar 503 com página de manutenção sem reiniciar.

**Lumen** — Compilador de documentos e sistema de publicação (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Visão geral do Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Padrão para agentes de IA descobrirem e
chamarem ferramentas. O servidor MCP do Omnitron expõe 62 ferramentas tipadas
(51 ferramentas do daemon + 11 ferramentas de KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Formato de serialização binária. Formato de transmissão
padrão do Netron; preserva Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook conectável por chamada. Três estágios:
pré-requisição / pós-resposta / erro.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Uma unidade de composição. Classe com `@Module({...})`.
Declara providers + imports + exports.

**Module-worker mode** — Modo de inicialização por aplicação em que cada
`IProcessEntry` é um fork separado importando apenas o arquivo de módulo
daquele processo. Compare com o **modo clássico**.

## N {#n}

**Nexus** — O contêiner de DI personalizado que o Titan usa. Baseado em tokens
de classe; suporta injeção contextual.

**Netron** — O plano RPC do Titan. O mesmo `@Service` sobre quatro
transportes. → [Netron](../titan/netron)

**Node** — Um processo Node.js OU um nó de frota (máquina).
Desambiguado pelo contexto.

**`NodeInfo`** — Metadados por nó do Discovery: ID, endereço,
serviços e timestamp.

## O {#o}

**`OmnitronDaemon`** — O serviço RPC primário do daemon.
32 métodos: start/stop/restart/scale/inspect/watch/etc.
→ [Referência de serviços](../omnitron/services-reference.md)

**Operator** — Pessoa / agente operando a plataforma via CLI /
console / MCP. Também: papel intermediário de RBAC
(`viewer < operator < admin`).

**Orchestrator** — Subsistema dentro do daemon que lida com a
inicialização por aplicação (bootstrap loader, ts-compiler, file-watcher,
dependency-resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Balanceamento de carga Power-of-two-choices. Escolhe 2 workers
aleatórios; despacha para o menos carregado. Equilíbrio quase ótimo.

**PaaS** — Platform-as-a-Service (Plataforma como Serviço). Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Decoradores de ciclo de vida
em métodos.

**`@Process()`** — Marca uma classe como um processo worker do `titan-pm`.

**`@Public()`** — Expõe um método no Netron (core);
marcador de bypass de autenticação (titan-auth); marcador de IPC de worker (titan-pm).
Três decoradores, efeitos diferentes — diferenciados pelo import.

**Pillar** — Camada de nível superior da stack: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Provedor raiz para componentes do Prism;
configura tema MUI, snackbar, etc.

## Q {#q}

**Query cache** — Cache com reconhecimento do React do netron-react, construído sobre
QueryCache. Alimenta `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Controle de acesso baseado em funções (Role-Based Access Control). Três papéis integrados:
viewer, operator, admin.

**Reconciler** — Loop do subsistema de infraestrutura: serviços declarados
vs. contêineres reais; criar / recriar / reiniciar / remover.

**RLS** — Segurança em nível de linha (Row-Level Security). Recurso do Postgres; o plugin Kysera do
`titan-database` impõe isolamento de tenants na camada SQL.

**Route** — Em RPC: nada (serviços possuem métodos, não URLs).
Em aplicações web: caminho do react-router-dom.

## S {#s}

**Sandbox** — Escopo de DI isolado por contexto. Usado para
tratamento de requisições multi-tenant.

**Schema-aware form** — Padrão `<SchemaProvider>` + `<Field>` do Prism.
O schema define tipo de entrada, obrigatoriedade e restrições.

**Service** — Classe com `@Service('name@version')`. Expõe
métodos `@Public()` pelo Netron.

**Service descriptor** — Metadados em tempo de execução sobre um serviço:
nome, versão, métodos, schemas. Retornado por
`getServiceDescriptor`.

**Session** — Sessão de autenticação do usuário. Em aplicações Titan que usam `@omnitron-dev/titan-auth/preset/shared-session`,
os IDs de sessão são armazenados no Redis em `omni:session:{sid}` com revogação
instantânea via exclusão; as sessões humanas do Console/daemon do Omnitron são armazenadas no
PostgreSQL (`omnitron_sessions`).

**Stack** — Ambiente nomeado em um projeto (dev / staging /
prod). Cada um pode ter suas próprias substituições de infraestrutura.

**Stale-while-revalidate** — Estratégia de cache: servir dados obsoletos e atualizar
em segundo plano. As opções do `titan-cache` com esse nome são declaradas, mas não são
consumidas pela implementação atual.

## T {#t}

**TTL** — Tempo de vida (Time-to-live). Usado para entradas de cache, registros de sessão
e heartbeats de descoberta.

**`titan-X`** — Pacote oficial do workspace instalável separadamente (por exemplo,
`titan-auth`, `titan-cache`).

**Topology** — Declaração por processo de `expose` /
`access` que controla a malha de serviços entre processos.

**Transport** — Formato de transporte na rede. O Netron suporta quatro: HTTP, WS, TCP,
Unix.

**Tutorial** — O guia passo a passo em 6 etapas.
→ [Tutorial](../tutorial)

## U {#u}

**Unix socket** — Mecanismo de IPC local. Plano de gerenciamento
padrão do daemon Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** — Visualização de 90 dias em verde/amarelo/vermelho
por nó na aplicação web.

## V {#v}

**`@Validate({ input: schema })`** — Decorador de método que anexa metadados de
validação Zod consumidos pelo `ValidationMiddleware` (que lança `ValidationError`
de `@omnitron-dev/titan/validation`). A validação automática na camada de transporte
do Netron usa `@Contract(...)` em nível de classe e lança `TitanError` (`ErrorCode.INVALID_ARGUMENT`).

**Viewer** — Papel de RBAC mais restrito. Somente leitura: listar / inspecionar /
status / métricas / integridade / logs.

## W {#w}

**WAL** — Write-Ahead Log. Usado pelo `titan-telemetry-relay` para
buffering durável.

**Worker pool** — Grupo de processos com múltiplas instâncias e balanceamento
de carga P2C; gerenciado pelo `titan-pm`.

## Z {#z}

**Zod** — Biblioteca de schemas. Usada em toda a plataforma para validação,
configuração e tipos de contrato. Reexportada de
`@omnitron-dev/titan/validation`.

**Zero codegen** — A característica marcante da stack: nenhum código
gerado entre servidor e cliente; o compilador TypeScript
é a única fonte da verdade.

## Veja também {#see-also}

- [Referência de pacotes](./packages.md) — todos os pacotes npm
- [Arquitetura](../foundations/architecture.md) — onde cada peça se encaixa
- [Comparação](../comparison.md) — termos no contexto de alternativas
