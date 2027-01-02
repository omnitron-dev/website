---
sidebar_position: 8
id: "pt-br/omnitron/infrastructure"
slug: "/pt-br/docs/omnitron/infrastructure"
title: "Infraestrutura"
description: "Provisionamento declarativo de Postgres / Redis / S3 / contêineres personalizados."
locale: "pt-br"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fec84a35bf44ed9e"
---

# Infraestrutura {#infrastructure}

O Omnitron trata a infraestrutura como **dependências declarativas dos
seus apps**. Um app declara o que precisa (um banco de dados Postgres,
uma instância Redis, um daemon de blockchain personalizado, qualquer coisa). A
stack proprietária provisiona os serviços ausentes, resolve os parâmetros de conexão e
os injeta na inicialização do app. Uma alocação de nó ou uma stack gerenciada externamente usa
configurações de conexão explícitas sem provisionar outra cópia desses serviços.

Use o [espaço de trabalho de topologia](./topology.md) para inspecionar posicionamentos e vínculos.
O reparo entre nós, o posicionamento com reconhecimento de recursos e a recuperação de dados seguem o
[design do plano de controle](./resilient-control-plane.md); provisionar um contêiner por si só
não implementa essas garantias.

Verificado em `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — serviço orquestrador
- `service-resolver.ts` — escolhe o provedor correto por stack
- `container-runtime.ts` — provedor Docker
- `stack-infra-manager.ts` — ciclo de vida por stack
- `server-registry.ts` — registro de conexões bare-metal
- `config-normalizer.ts` — validação de schema
- `host-ingress.service.ts` — ciclo de vida do ingress de host compartilhado
- `host-ingress-config.ts` — configuração do gateway de host
- `infrastructure-gate.ts` — barreira de prontidão (bloqueia o início do app até que as dependências estejam íntegras)
- `phantom-endpoint-janitor.ts` — limpa resoluções mortas
- `presets/` — presets integrados (postgres, redis, minio, openresty, tor)
- `runtime/` — contratos de runtime dos provedores
- `types.ts` — tipos públicos
:::

## Duas camadas de declaração {#two-layers-of-declaration}

| Camada | O que você declara | Onde |
| ------ | ------------------ | ---- |
| **Ecossistema** | Quais serviços existem para todo o projeto | `omnitron.config.ts` → `infrastructure: { ... }` |
| **App** | O que este app específico precisa | `config/default.json` → `omnitron: { ... }` |

A camada de ecossistema diz "executamos o Postgres na porta 5432 com estes
bancos de dados"; a camada de app diz "preciso de acesso ao banco de dados `main`
com estas variáveis de ambiente". O resolvedor conecta as duas
partes.

## Propriedade da infraestrutura {#infrastructure-ownership}

A descoberta de dependências responde do que uma aplicação precisa. Ela não concede a cada
nó permissão para provisionar essa dependência ou executar suas migrações. O campo
`infrastructureOwnership` de uma stack declara essa responsabilidade:

| Modo | Responsabilidade |
| ---- | ---------------- |
| `stack` (padrão) | A stack mescla os requisitos descobertos com as declarações de infraestrutura, provisiona os serviços e é responsável por suas migrações |
| `controller` | Uma alocação de nó local gerada inicia as aplicações usando configurações de conexão fornecidas pelo controlador; seu `managedOrigin` identifica o projeto/stack de origem |
| `external` | A stack inicia as aplicações apontando para serviços existentes configurados explicitamente; um operador externo é responsável pelo provisionamento e pelas migrações |

Alocações geradas incluem ambos os campos juntos:

```typescript
stacks: {
  deployed: {
    type: 'local',
    apps: ['api'],
    infrastructureOwnership: 'controller',
    managedOrigin: { project: 'sample', stack: 'test' },
  },
}
```

O controlador permanece responsável pela infraestrutura da stack de origem. Reiniciar
sua alocação de nó não deve reinterpretar os requisitos da aplicação como novos
contêineres `sample/deployed`, substituir endpoints padrão de banco de dados/Redis nem reexecutar
migrações. A alocação gerada retém a configuração resolvida da aplicação
e seu vínculo explícito de origem. Isso rege os estágios de provisionamento e migração
do Omnitron; hooks de inicialização pertencentes à aplicação ainda seguem a própria
configuração da aplicação e devem respeitar a mesma política de propriedade.

Modos não proprietários aplicam-se apenas a alocações locais de aplicação, não à stack
remota/de cluster do controlador. Eles rejeitam declarações de infraestrutura no nível da stack e
`serviceOverrides`, e ignoram padrões de ecossistema pertencentes a outras stacks;
forneça as conexões da aplicação explicitamente. Uma stack
proprietária ainda pode usar substituições externas por serviço quando apenas algumas dependências
forem externas. Os diagnósticos de propriedade distinguem esses casos de um daemon
Docker indisponível. A prontidão externa permanece **desconhecida** até que a alcançabilidade do endpoint,
as credenciais e o schema sejam verificados por checagens apropriadas; pular o provisionamento
não é prova de que um banco de dados está pronto.

Uma atualização de propriedade pode liberar monitores obsoletos em processo quando uma stack deixa de
ser proprietária. Ela não para nem remove contêineres, não altera volumes nem executa migrações.
Uma alocação legada com `managedOrigin`, mas sem modo de propriedade explícito, falha
de forma segura (fail-closed) até ser migrada. Uma configuração gerada mais antiga sem vínculo não pode ser identificada
pelo nome; ela precisa de um vínculo de origem auditado e de um runtime compatível. O novo
gerador não corrige retroativamente nós em execução.

Uma parada de manutenção com `--keep-infrastructure` também retém uma política
durável de preservação. A inicialização com preservação revisada reverifica os recursos
nativos existentes sem provisionar nem reexecutar a configuração inicial e as migrações. Inicializações simples
e inicialização automática não podem contornar essa política. Siga a [revisão de inicialização com preservação](./cli.md#restart-with-preserved-infrastructure)
ao retomar o release retido; escolha uma reconciliação revisada separadamente
apenas quando essas alterações forem intencionais.

## A prontidão inclui a configuração obrigatória do serviço {#readiness-includes-required-service-setup}

Um contêiner em execução, uma sonda de integridade nativa bem-sucedida e a configuração do serviço concluída
são fatos distintos. O Omnitron retém todos os três. Um preset com `postProvision` deve
terminar com sucesso antes de a infraestrutura se tornar pronta. A criação do banco de dados
PostgreSQL e das extensões necessárias, bem como a criação de buckets do MinIO com acesso anônimo
desabilitado, fazem parte da configuração obrigatória. O sucesso parcial não permite que a stack relate
prontidão; o diagnóstico identifica a declaração que falhou.

Use `omnitron infra status --stack <project>/<stack>` ou `omnitron stack status
<project> <stack>` para ver o estado da configuração e o motivo. O Console mostra as mesmas evidências
em Containers e na infraestrutura da stack. A coluna de integridade do Docker continua exibindo o resultado da sonda
nativa; ela pode mostrar `healthy` ao lado de uma configuração que falhou. `pending` significa que a configuração
não foi concluída, `ready` confirma a conclusão para a geração observada do contêiner,
e `failed` inclui o motivo. Uma observação de configuração ausente é **não verificada**;
um daemon mais antigo ou uma listagem apenas nativa não pode comprovar que a configuração teve sucesso. Quando o
daemon local está indisponível, o comando `infra status` sem escopo rotula os dados apenas nativos.

Sem `--stack`, o inventário cobre esta máquina. Com `--stack example/dev`,
o controlador resolve o projeto público e a stack e, em seguida, seleciona os contêineres locais
pelos seus rótulos de propriedade registrados. Para uma stack remota ou de cluster, a resposta
vem dos seus nós. Um nó que relata zero serviços é identificado separadamente
de um que não relatou seu inventário. A cobertura incompleta por nó retorna
um código de saída diferente de zero e preserva as linhas dos nós que responderam. Se o controlador
não conseguir resolver a stack solicitada, o comando relata a falha.

Uma configuração que falhou é tentada novamente com backoff limitado enquanto a integridade nativa permitir. Isso
não reinicia um contêiner que esteja íntegro por outros critérios. Uma nova identidade de contêiner, horário de
reinicialização ou declarações de configuração alteradas invalidam a confirmação anterior. A passagem de controle
do backend preserva as observações; a sondagem nativa não pode apagar uma configuração que falhou. Um
backend mais antigo não aplica esses novos diagnósticos de configuração após um rollback.

Hooks de preset personalizados devem ser idempotentes e lançar erro em qualquer falha de etapa obrigatória.
As extensões do PostgreSQL devem existir na imagem selecionada. Novas tentativas de configuração do MinIO restauram
`anonymous=none` mesmo para um bucket criado por uma configuração mais antiga. Erros de configuração
usam diagnósticos do Titan e ocultam credenciais de serviço conhecidas antes de limitar o texto.
Um resultado de prontidão da infraestrutura não atesta migrações de schema da aplicação,
serviços externos ou integridade de ponta a ponta da aplicação; esses possuem verificações separadas.

A verificação nativa de regressão `node test/runtime/preset-readiness.mjs dist` (a partir de
`apps/omnitron` após o build) requer imagens em cache dos presets PostgreSQL e MinIO.
Ela cria apenas contêineres privados sem rede nem portas publicadas, com limite de
CPU/memória e dados em memória, e remove exatamente esses contêineres em seguida.

## Camada de ecossistema — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

```typescript
// omnitron.config.ts
export default defineEcosystem({
  // ...
  infrastructure: {
    services: {
      db:      { preset: 'postgres', config: { databases: { main: {}, ledger: {} } } },
      cache:   { preset: 'redis' },
      storage: { preset: 'minio', config: { buckets: ['uploads'] } },
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
  },
});
```

Duas formas são suportadas por entrada:

- **Atalho de preset** — `{ preset: 'postgres', config?: {...} }`. O
  registro de presets expande isso para um `IServiceRequirement` completo.
- **Requisito completo** — objeto `IServiceRequirement` direto para
  serviços personalizados.

### Presets integrados {#built-in-presets}

| Preset | Tipo | Portas padrão | Observações |
| ------ | ---- | ------------- | ----------- |
| `postgres` | banco de dados | `5432` | Extensões, bancos de dados e versão configuráveis |
| `redis` | cache | `6379` | Política `maxmemory` configurável |
| `minio` | armazenamento | `9000` (API), `9001` (console) | Buckets, cota, público/privado |
| `openresty` | gateway | `8080` | Monta `configDir`, Lua com hot-reload |
| `tor` | daemon | configurável | Suporte a hidden service |

Os presets são versionados: atualizar a versão do omnitron pode alterar
os padrões dos presets, mas cada projeto fixa sua própria configuração de ecossistema.

### Formato legado {#legacy-shape}

```typescript
infrastructure: {
  postgres:   { ... },
  redis:      { ... },
  minio:      { ... },
  gateway:    { ... },
  tor:        { ... },
  containers: { my-service: { ... } },
}
```

Ainda funciona por compatibilidade retroativa, mas o mapa unificado
`services: { ... }` é a forma canônica daqui para frente.

## Camada do app — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

No `config/default.json` de cada app:

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

O resolvedor mescla isso com a declaração no nível do ecossistema
e produz a injeção de variáveis de ambiente por app.

### Booleanos abreviados {#shorthand-booleans}

| Declaração | Efeito |
| ---------- | ------ |
| `"database": true` | Cria automaticamente um banco de dados para este app no Postgres compartilhado; injeta `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Dica de dialeto (a arquitetura de presets suporta alternativas; hoje apenas `postgres` vem integrado) |
| `"redis": true` | Atribui automaticamente um índice de DB Redis no contêiner Redis compartilhado; injeta `REDIS_URL` |
| `"s3": true` | Bucket padrão no MinIO compartilhado (construído a partir do Dockerfile do MinIO incluído, a menos que seja fixado via `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket nomeado com cota |

`database.dedicated` e `redis.dedicated` existem na interface TypeScript para compatibilidade futura, mas **não são lidos** pelo resolvedor — cada app em uma stack compartilha um contêiner PostgreSQL (bancos de dados separados) e um contêiner Redis (índices de DB separados). Use uma stack separada ou um host `serviceOverrides.external` explícito quando um app exigir um servidor isolado.

### Infraestrutura personalizada {#custom-infrastructure}

Para apps que precisam de infraestrutura além dos presets, declare um
`IServiceRequirement` completo em `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — o formato universal {#iservicerequirement--the-universal-shape}

```typescript
interface IServiceRequirement {
  description?: string;
  type?: 'database' | 'cache' | 'daemon' | 'gateway' | 'storage' | 'sidecar' | 'tool';

  // Named ports this service exposes
  ports: Record<string, number>;

  // Env vars to inject INTO THE APP (not the service container)
  env: Record<string, string>;

  // Optional health check definition
  healthCheck?: IServiceHealthCheck;

  // Other services this service depends on
  dependsOn?: string[];

  // Secrets injected via ${secret:name} templates
  secrets?: Record<string, string | SecretRef>;

  // Docker provisioning (dev/test)
  docker?: IDockerServiceConfig;

  // Bare-metal provisioning (prod)
  bareMetal?: IBareMetalServiceConfig;

  version?:        string;
  networkMode?:    string;       // 'regtest' | 'testnet' | 'mainnet' | custom
  critical?:       boolean;      // default true; app blocks on this
  startupTimeout?: number;       // default 120 000
}
```

### Templates de variáveis de ambiente {#env-variable-templating}

Os valores de `env` suportam três marcadores de template:

| Template | Resolve para |
| -------- | ------------ |
| `${host}` | Hostname / IP resolvido pelo provisionador |
| `${port:<name>}` | Porta resolvida para a porta nomeada |
| `${secret:<name>}` | Valor do segredo descriptografado em tempo de execução |

Exemplo:

```json
{
  "infrastructure": {
    "search": {
      "type": "daemon",
      "ports": { "http": 9200 },
      "env": {
        "SEARCH_URL":      "http://${host}:${port:http}",
        "SEARCH_API_KEY":  "${secret:searchApiKey}"
      },
      "docker": { "image": "elasticsearch:8.11.0" }
    }
  }
}
```

O app recebe os valores literais `SEARCH_URL=http://localhost:9200` e
`SEARCH_API_KEY=<decrypted value>` na inicialização.

### Modos de rede {#network-modes}

`networkMode` permite que uma declaração provisione de forma diferente por
ambiente:

```json
{
  "ledger-daemon": {
    "type": "daemon",
    "ports": { "rpc": 18443 },
    "env":   { "LEDGER_URL": "http://${host}:${port:rpc}" },
    "docker": {
      "variants": {
        "regtest": { "image": "ledger:latest", "command": ["--regtest"] },
        "testnet": { "image": "ledger:latest", "command": ["--testnet"] },
        "mainnet": { "image": "ledger:latest", "command": ["--mainnet"] }
      }
    }
  }
}
```

Defina `networkMode` no nível da stack ou via variável de ambiente; o
resolvedor escolhe a variante correspondente. Quando uma substituição de stack alterna
`networkMode` em um serviço que já declara um `networkMode` padrão, uma
variante declarada para o provisionador ativo (`docker` ou `bareMetal`) é
obrigatória, e cada campo de comando ou template presente no bloco base
(`command`/`entrypoint` para Docker; `unitTemplate`/`configTemplate`/`installCommand`
para bare-metal) deve ser explicitamente fornecido pela variante ou substituição, em vez
de herdar silenciosamente o comando da rede original.

## Fluxo de provisionamento {#provisioning-flow}

```mermaid
sequenceDiagram
  participant A as App declaration
  participant E as Ecosystem config
  participant R as Resolver
  participant CR as Container runtime
  participant SR as Server registry
  participant G as Infrastructure gate
  participant App as App process

  A->>R: merge app + ecosystem declarations
  E->>R: stack-level overrides
  R->>R: pick provider per service (docker vs bare-metal)
  alt provider = docker
    R->>CR: provision container
    CR->>CR: pull image, create network, start container
    CR-->>R: ContainerState
  else provider = bare-metal
    R->>SR: connect to declared server
    SR-->>R: connection info
  end
  R->>R: build env map (resolve ${host} / ${port:name} / ${secret:name})
  R->>G: signal service ready
  G->>App: release start gate
  App->>App: receives env, connects to infrastructure
```

A **barreira de infraestrutura** (`infrastructure-gate.ts`) bloqueia a
inicialização do app até que todo serviço `critical: true` esteja íntegro. Serviços não
críticos operam em regime de melhor esforço (best-effort).

## Sobrescritas em nível de stack {#stack-level-overrides}

```typescript
stacks: {
  dev: {
    type: 'local',
    serviceOverrides: {
      // All apps using 'search' connect to a dev cluster:
      search: { external: { host: '10.0.1.5', ports: { http: 9200 } } },
    },
  },
  prod: {
    type: 'cluster',
    serviceOverrides: {
      // Use specific image in prod:
      search: { docker: { image: 'elasticsearch:8.11.0-secured' } },
    },
  },
}
```

Formato de `IServiceOverride`:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — desativa o provisionamento e aponta para um servidor existente.
- `docker: { ... }` — sobrescreve a configuração do Docker.
- `bareMetal: { ... }` — sobrescreve a configuração bare-metal.
- `startupTimeout?: number` — sobrescreve o prazo limite de prontidão na inicialização (ms).
- `critical?: true` — promove um serviço opcional a obrigatório para esta stack; uma sobrescrita com escopo de aplicativo (`app/service`) não pode relaxar um `critical: true` compartilhado.
- `internalProbeAuth?: 'basic' | 'digest'` — força [sondas de integridade JSON-RPC delimitadas](#bounded-jsonrpc-probes) com um volume dedicado somente leitura `probe-netrc` montado em `/run/probe/health.netrc` (`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, sem `jsonrpc.auth` embutido). Sobrescritas com escopo de aplicativo não podem alterar um `internalProbeAuth` compartilhado.
- `disabled: true` — ignora completamente este serviço para esta stack.

As sobrescritas também podem ter escopo de aplicativo usando chaves `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provedor Docker {#docker-provider}

Docker é o padrão para stacks `dev` / `test`. O provedor:

1. Faz o pull da imagem (se não estiver local).
2. Cria a rede de contêineres se estiver ausente.
3. Inicia o contêiner com as portas / volumes / variáveis de ambiente declarados.
4. Consulta periodicamente o healthcheck do Docker até ficar saudável (ou atingir `startupTimeout`).
5. Reporta `ContainerState` ao resolvedor.

O ciclo de vida dos contêineres é reconciliado — o provedor verifica periodicamente se os serviços declarados correspondem aos contêineres em execução. Contêineres com desvio são reiniciados; os órfãos são removidos.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerNetworkConfig {
  name:      string;
  driver?:   string;
  subnet?:   string;
  gateway?:  string;
  internal?: true;     // stack-local isolated rootless bridge `omni-internal-<sha256>`
}

interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  publishPorts?: readonly string[];                   // explicit distinct named ports published on loopback (for internal networks)
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped' ('no' required/default for internal groups)
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway' (forbidden on internal groups)
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Observe que `volumes` é um **mapa** (`name → path | spec`), não um array, e as variáveis de ambiente do contêiner ficam em `environment` (não `env`). Não há campo `privileged` / `capabilities`.

#### Grupos de serviços internos isolados {#isolated-internal-service-groups}

Definir `docker.network: { name: '<group>', internal: true }` insere um serviço em uma bridge Docker isolada local à stack chamada `omni-internal-<sha256([project, stack, group])>` com rótulos de propriedade (`omnitron.network-group`, `omnitron.network-id`). Redes comuns e IDs de rede Docker abreviados são rejeitados ao tentar ingressar em um grupo interno. Serviços internos impõem proteção rigorosa:

- **Sem reinicializações autônomas nem escalonamento de privilégios:** `restart` assume como padrão e exige `'no'` (e a reinicialização autônoma preservada para saída 255 é desativada), `critical` não pode ser `false`, `extraHosts`, montagens de `docker.sock`, namespaces do host e escalonamentos de privilégios são proibidos, e os listeners publicados ficam restritos a loopback (`127.0.0.1`).
- **Publicação explícita de portas (`publishPorts`):** restringe listeners de loopback a uma lista não vazia de portas nomeadas distintas. Templates de ambiente da aplicação `${port:<name>}` só podem referenciar portas publicadas, verificações de integridade de contêiner continuam usando portas internas do contêiner e sobrescritas com escopo de aplicativo não podem remover nem estender uma lista `publishPorts` compartilhada.
- **Fixação de volumes privados rootless:** novos volumes nomeados são alocados apenas em uma engine Docker rootless local (`name=rootless`) a partir de diretórios `_data` vazios, registram `omnitron.volume-owner`, um novo UUIDv4 `omnitron.volume-creation` e um recibo SHA-256 `omnitron.internal-volumes` levado adiante apenas entre recriações verificadas de predecessores.
- **Observação de workers:** o controlador propaga `managedServiceGroups` para alocações de nós, fixa identidades de contêiner, processo e endpoint antes da inicialização, força processos supervisionados nesse aplicativo para `critical: true` e expõe `RUNTIME_CONTEXT.observeInternalGroup(group)` (retornando `workersReady: true` apenas quando todos os workers e sua release de inicialização forem confirmados online). Consulte [Orquestrador — observação de serviço interno](./orchestrator.md#internal-service-group-observation).

### Limites de recursos de contêineres {#container-resource-limits}

`docker.resources` se aplica a contêineres de serviço e aplicativos Docker por meio do mesmo alocador:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Os tamanhos de memória usam as unidades binárias do Docker. Um limite ou reserva positiva de RAM deve ser de pelo menos 6 MiB; uma reserva não pode exceder um limite rígido diferente de zero. A reserva é uma meta flexível, não um teto rígido. Definir memória ou CPU como zero desativa essa restrição; isso não configura swap. Os valores de CPU devem ser finitos, não negativos e exatamente representáveis em nano CPUs. Um tamanho de memória compartilhada igual a zero seleciona o padrão do Docker. Quando presente, `docker.shmSize` de nível superior sobrescreve `docker.resources.shmSize`.

A validação é executada antes de criar redes, volumes ou contêineres. Após a criação, o Omnitron verifica o `HostConfig` real do Docker, incluindo sobrescritas de cota de CPU; um rótulo da especificação desejada por si só não comprova que os limites estão sendo aplicados. A mesma observação participa da reconciliação de infraestrutura e da adoção de handoff.

**Implantações existentes:** versões anteriores podiam manter declarações de recursos sem repassá-las ao Docker. A reconciliação agora reporta esses contêineres como exigindo recriação, incluindo serviços com estado. Inspecione o plano, os volumes nomeados, as fixações de imagem e os limites reais antes de uma janela de manutenção. Um handoff de backend deve rejeitar infraestrutura incompatível em vez de aceitá-la silenciosamente; IDs de contêiner substitutos são esperados quando a recriação é necessária. Volumes nomeados existentes são reutilizados, mas a substituição do contêiner interrompe o serviço.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Volumes nomeados são criados sob demanda e sobrevivem a reinicializações de contêineres. Bind mounts leem diretamente os caminhos do host literalmente.

## Provedor bare-metal {#bare-metal-provider}

Para stacks `prod` (ou onde você não quiser Docker), declare dicas de provisionamento bare-metal. Elas informam ao Omnitron como instalar / localizar / validar o serviço no host de destino:

```typescript
{
  type: 'database',
  ports: { tcp: 5432 },
  env: { DATABASE_URL: 'postgres://${secret:db_user}:${secret:db_pass}@${host}:${port:tcp}/main' },
  bareMetal: {
    systemdUnit:     'postgresql',
    dataDir:         '/var/lib/postgresql/data',
    validateCommand: 'pg_isready',
  },
  secrets: {
    db_user: { secret: 'db_user' },
    db_pass: { secret: 'db_pass' },
  },
}
```

Para um host externo que você não gerencia, prefira uma `serviceOverride` da stack com `external: { host, ports }` (veja abaixo) — isso desativa o provisionamento e apenas conecta o serviço.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
  binaryRelease?: {
    name:        string;
    version:     string;
    executables: string[];
    archives:    Record<string, { url: string; sha256: string; directory?: string }>;
  };
  installCommand?:  string;   // install the service executable
  systemdUnit?:     string;   // systemd service name
  configFile?:      string;   // config path on the target machine
  configTemplate?:  string;   // template (uses ${...} syntax)
  dataDir?:         string;   // data dir; omnitron ensures it exists
  user?:            string;   // user to run the service as
  bindAddress?:     string;   // bind address for remote/cluster stacks
  validateCommand?: string;   // check whether the service is installed
  variants?:        Record<string, Partial<IBareMetalServiceConfig>>; // per networkMode
}
```

Não há camada de descoberta de serviços aqui (sem provedor `consul` / `k8s`) — a configuração bare-metal descreve instalação + layout em disco. Endpoints externos ativos são conectados via `serviceOverrides.external`.

### Rastreamento de pacotes do host {#tracking-host-packages}

Declare dependências de host na variante bare-metal que as consome. Por exemplo, um serviço que usa um proxy Tor do sistema pode rastrear a release estável para a distribuição do host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

O repositório HTTPS opcional seleciona seu canal binário `<VERSION_CODENAME>/main`. Configure-o no nó com uma chave `Signed-By` com escopo definido. Sem um repositório, a política APT do host seleciona o candidato. Uma dependência systemd como `Requires=tor@default.service` ordena os serviços e não impõe restrição de versão de pacote.

`omnitron infra inspect <project>/<stack>` lê os índices locais e reporta versões instaladas e candidatas, bloqueios de pacotes e incompatibilidades de origem. Administradores podem consultar as mesmas evidências em **Stacks → Diagnose → Inspect hosts** no Console. O provisionamento de stack atualiza as listas de pacotes em um diretório de estado APT privado sem privilégios `0700` antes de resolver as versões. A pré-visualização lista quaisquer novas dependências transitivas. O provisionamento verifica a seleção novamente e recusa remoções, downgrades, alterações em outros pacotes instalados ou um conjunto de dependências alterado. Scripts de mantenedores de pacotes podem reiniciar serviços, portanto revise atualizações em produção dentro de uma janela de manutenção. As verificações de pacotes são executadas na inspeção e no provisionamento. Configure a manutenção agendada de patches no host quando precisar de atualizações entre implantações.

Para serviços bare-metal distribuídos como arquivos compactados verificados em vez de pacotes da distribuição, declare `binaryRelease` (`name`, `version`, `executables` e `archives[arch]` por arquitetura com `url`, `sha256` e `directory` opcional). O provisionamento verifica o digest do arquivo compactado e extrai os executáveis em `/opt/omnitron/binaries/<name>/<version>` usando o verificador Python 3.9+ do host.

O preset Docker `tor` tem um ciclo de vida de pacotes separado. Seu entrypoint Alpine 3.24 resolve o Tor a partir do branch estável na inicialização, inclusive quando o contêiner já tem um pacote instalado. Processos em execução mantêm seus binários atuais até serem reiniciados. Inspecione o proxy do sistema e o gateway onion de forma independente.

## Estado do contêiner {#container-state}

O serviço RPC `OmnitronInfra` expõe:

```typescript
interface ContainerState {
  name:        string;
  image:       string;
  status:      'not_found' | 'created' | 'running' | 'paused' | 'restarting' | 'exited' | 'dead';
  containerId?: string;
  ports?:      Record<string, number>;
  health?:     'healthy' | 'unhealthy' | 'starting' | 'none';
  healthCheckDeclared?: boolean;
  healthCheck?: {
    completedAt:    string;
    exitCode:       number;
    startedAt?:     string;
    failingStreak?: number;
    retries?:       number;
    maxAgeMs?:      number;
  };
  startedAt?:  string;
  internalNetwork?: { group: string; id: string };
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` exibem isso.

A integridade representa uma sonda atual do Docker apenas enquanto o contêiner está `running`. Um contêiner parado, pausado ou reiniciando reporta seu status de ciclo de vida e `health: none`; a sonda salva do Docker de sua execução anterior não é reutilizada como veredicto atual. `startedAt` e `healthCheck` (`{ completedAt, exitCode }`) são preenchidos em `IStackInfraStatus['services'][name]` apenas quando o contêiner está `running`, `exitCode` é um inteiro seguro e a comparação com precisão de nanossegundos confirma `completedAt >= startedAt` — sondas de uma encarnação anterior do contêiner são descartadas mesmo dentro do mesmo milissegundo. `healthCheck` é um metadado de diagnóstico para a última sonda nativa concluída (distinto do `health` agregado, e pode se repetir entre consultas enquanto nenhuma sonda mais recente for concluída). A admissão de preservação e `doctor` (`infra.health-probe`) exigem sondas nativas recentes: a string agregada `healthy` do Docker não é mais suficiente se a sonda concluída mais recente para o par `(containerId, startedAt)` atual estiver ausente, obsoleta (mais antiga que 60 segundos por padrão ou `interval + timeout`) ou com falha (`exitCode !== 0` ou `failingStreak > 0`); a verificação prévia de preservação reporta `probe-pending` quando uma sonda obsoleta ou com falha está em uma geração de contêiner inalterada e saudável nos demais aspectos (permitindo que a aceitação pós-inicialização aguarde dentro de seu prazo de observação) e bloqueia com `probe-unverified` quando a evidência da sonda não pode ser estabelecida. Falhas de saída, encerramentos por OOM e seus motivos permanecem disponíveis em `error`. A mesma leitura alimenta a CLI, o Console (**Not ready**) e a topologia.

Após uma reinicialização local do daemon Docker, contêineres retidos com `always`/`unless-stopped` que encerraram com código `255` são recuperados automaticamente quando um irmão foi reiniciado em até dois minutos, e um gateway de checkout recarregado verifica suas árvores montadas e bytes Lua em relação aos workers substitutos (use `omnitron stack revalidate --checkout-restart` ou `xec update revalidate` para integrar backends mais antigos).

## Loop de reconciliação {#reconcile-loop}

Um reconciliador periódico é executado dentro do daemon:

```mermaid
flowchart LR
  T((tick)) --> Read[Read declared services]
  Read --> List[List actual containers]
  List --> Diff[Diff declared vs actual]
  Diff --> Decide{action}
  Decide -- missing --> Create[Create + start]
  Decide -- stopped --> Start[Start it again]
  Decide -- changed-spec --> Recreate[Stop + remove + create]
  Decide -- unhealthy --> Confirm{Fresh failures + elapsed grace?}
  Confirm -- no --> Wait[Keep container and report reason]
  Confirm -- yes --> Delay{Recovery backoff elapsed?}
  Delay -- no --> Wait
  Delay -- yes --> Verify{Same incarnation still failing?}
  Verify -- no --> Wait
  Verify -- yes --> Rebuild[Remove + create under service lock]
  Decide -- restarting --> Yield[Yield to Docker]
  Decide -- ok --> NoOp[Skip]
  Create --> Update[Update state]
  Start --> Update
  Recreate --> Update
  Rebuild --> Update
```

O reconciliador é executado a cada 30 s, além de sob demanda (`omnitron infra up` /
`infra down`).

### Aplicando declarações alteradas {#applying-changed-declarations}

Após reler a configuração de um projeto, iniciar sua stack parada ou com falha
resolve novamente a declaração de infraestrutura atual. O gerenciador local e o
nó receptor aplicam esse plano pelo mesmo caminho de provisionamento. Um observador
existente é reutilizado; sua primeira declaração não é um cache permanente. Iniciar
uma stack que já está em execução continua sendo idempotente e não implanta alterações de configuração.

Uma alteração em imagem, ambiente, montagem, comando ou verificação de saúde nativa
passa pela reconciliação normal de especificação. Apenas os contêineres afetados são
recriados; serviços inalterados mantêm suas identidades nativas. Volumes nomeados
permanecem no lugar. Alterar a configuração de banco de dados ou bucket invalida seu
resultado anterior de prontidão, mesmo que a especificação do contêiner não tenha mudado,
e a configuração obrigatória precisa ter sucesso novamente. A substituição de contêineres
pode interromper o serviço afetado: planeje essa interrupção e verifique a compatibilidade
de dados e esquema antes de aplicar uma declaração alterada.

A definição candidata completa é resolvida antes de substituir a definição anterior.
Varreduras de saúde anteriores, reconciliação nativa e limpeza de endpoints são drenadas
primeiro. Provisionamento, parada, atualização de propriedade ou transferência de backend
concorrentes não podem confirmar silenciosamente uma operação conflitante para a mesma stack.
Uma nova tentativa com falha mantém o observador e o estado desejado aceito para diagnóstico
e nova tentativa. Uma resolução inválida deixa a definição anterior intacta.

A remoção de uma declaração desvincula o seu observador; ela **não** exclui esse
contêiner nem os seus dados. A remoção explícita ainda exige o fluxo normal e revisado
de parada para os recursos pertencentes à stack. A atualização de propriedade apenas para
monitoramento também permanece separada: ela não pode alterar a especificação de um contêiner retido.

Execute `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
a partir de `apps/omnitron` após compilar para exercitar a reconfiguração nativa, a nova
tentativa idempotente e a parada/inicialização revisada com uma sentinela de volume retido.
A fixture usa dois contêineres isolados a partir da imagem em cache `alpine:3.24`, não publica
portas e remove apenas seus próprios contêineres e o volume temporário após a verificação.

### Um contêiner que você parou volta a subir {#a-container-you-stopped-comes-back}

Este é o comportamento que os operadores encontram primeiro e é fácil confundi-lo
com outra coisa. **Um serviço declarado que não está em execução é iniciado novamente
em até um ciclo** — até 30 segundos após você tê-lo parado, `docker stop` parece
ter sido desfeito. O daemon registra `Service not running — auto-restarting`.

Vale a pena saber disso antes de tentar reproduzir uma indisponibilidade na
infraestrutura: `docker stop sample-dev-redis` dura apenas até o próximo ciclo
de reconciliação, em vez de manter o serviço fora do ar. O próprio `RestartCount`
do contêiner permanece `0` — não foi o Docker quem fez isso — enquanto `StartedAt` muda,
que é como você diferencia esse comportamento de uma política de reinicialização do Docker.
Para manter um serviço parado, pare-o por meio de `omnitron infra down` (o que representa
uma intenção declarada, e não um desvio que o reconciliador corrige), ou execute um
contêiner descartável que o daemon não gerencie.

### Quando ele para de tentar {#when-it-stops-trying}

Uma reinicialização com falha entra em backoff exponencial: 30 segundos, dobrando até um teto
de 15 minutos. A recuperação de um contêiner em execução **não saudável** usa o mesmo atraso
e contabiliza toda tentativa de recriação, incluindo uma criação bem-sucedida cujo novo
contêiner não se tornou saudável. `starting`, saúde desconhecida e uma chamada de criação
bem-sucedida não caracterizam recuperação. Um contêiner em execução observado como `healthy`
(ou que não declara nenhuma sonda nativa), sem falhas na configuração obrigatória, zera o atraso.
O backoff permanece visível no log de diagnóstico do daemon.

A recuperação de estado não saudável exige todas as condições a seguir:

- Sondas do Docker distintas, concluídas e com falha para o mesmo ID completo de contêiner e
  `StartedAt`; reler um resultado em cache não conta como outra falha.
- Pelo menos 60 segundos desde a primeira observação válida daquela encarnação não saudável,
  com uma nova falha no prazo ou após ele.
- Uma última sonda com no máximo 60 segundos de idade, não datada no futuro nem antes da
  inicialização atual do contêiner. Evidência nativa ausente ou inválida mantém o contêiner
  no lugar e registra o motivo pelo qual a recuperação está aguardando.
- Um atraso de nova tentativa expirado e uma inspeção nativa recente imediatamente antes
  da remoção. Um contêiner recuperado, reiniciado ou substituído cancela essa decisão.

O estado `restarting` do próprio Docker é deixado para sua política nativa de reinicialização.
A recuperação automática de saúde e o provisionamento normal usam o mesmo bloqueio de mutação
por contêiner, e ambos são drenados antes de a propriedade de monitoramento ser transferida.
Apenas o ID nativo exato com os rótulos de alocação do Omnitron correspondentes pode ser removido.
A saída do comando da sonda é excluída de `healthCheck`; os metadados contêm apenas o horário de
conclusão e o código de saída, de modo que a saída do comando não possa vazar por esse campo de diagnóstico.

A transferência de backend preserva as evidências nativas de falha e os atrasos de nova tentativa.
Importar um snapshot mais antigo inicia uma nova janela de confirmação: contagens históricas de
verificações não podem comprovar falhas distintas. Um rollback para um backend mais antigo restaura
a política de recuperação daquela versão; ele não mantém as garantias de segurança mais recentes.

Para verificar os timestamps reais das sondas do Docker e o tempo de carência decorrido, execute
`node test/runtime/native-health-recovery.mjs dist` a partir de `apps/omnitron` após
compilar. Ele usa uma imagem em cache `alpine:3.24` em um contêiner descartável com
0,25 CPU, 32 MiB de memória, sem rede, portas ou volumes. Ele observa a falha real e a
recuperação por pelo menos 60 segundos e depois remove apenas o seu próprio contêiner.

## Coletor de endpoints fantasmas {#phantom-endpoint-janitor}

Aplicações que travam ou são removidas deixam injeções de variáveis de ambiente
obsoletas no armazenamento de estado. O coletor de fantasmas faz a varredura disso:

- Endpoints referenciados apenas por aplicações removidas → marcados como fantasmas.
- Endpoints fantasmas mais antigos que a janela de retenção são descartados
  do armazenamento de estado.
- Os contêineres Docker subjacentes não são removidos, a menos que seja
  explicitamente solicitado (o operador pode querer manter os dados por perto).

## Segredos na infraestrutura {#secrets-in-infrastructure}

Declarados via `secrets` por serviço:

```json
{
  "secrets": {
    "db_password": { "secret": "production_db_password" },
    "api_key":     { "secret": "search_api_key" }
  },
  "env": {
    "DB_PASS": "${secret:db_password}",
    "API_KEY": "${secret:api_key}"
  }
}
```

A string antes de `:` é o nome lógico usado nos templates; `{ secret: 'X' }`
refere-se a uma chave no armazenamento criptografado de segredos do daemon
(`omnitron secret set X ...`). Os segredos são resolvidos **no momento da
injeção** — nunca gravados em disco.

## Verificações de saúde por serviço {#health-checks-per-service}

Uma verificação de saúde é um único par discriminado `{ type, target }`,
e não um conjunto de blocos de sonda aninhados:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: {
    port: string;
    method: string;
    path?: string;
    auth?: { type?: 'digest' | 'basic'; user: string; password: string } | { type: 'cookie'; file: string };
    report?: string[];               // fields surfaced by `omnitron infra inspect`
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
    resultProfile?: 'strict-v1';     // opt-in: process-group watchdog + streaming jq duplicate-field rejection
    probeNetrcFile?: string;         // absolute container path to read-only localhost netrc
    probeNetrcAuth?: 'basic' | 'digest';
  };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Quatro tipos de sonda — `http`, `tcp`, `command` e `jsonrpc` (para daemons
JSON-RPC 2.0 e nós RPC). O portão de infraestrutura usa essas sondas para decidir
quando desbloquear a inicialização das aplicações dependentes.

### Sondas JSON-RPC limitadas e contas privadas de sonda {#bounded-jsonrpc-probes}

As verificações de saúde JSON-RPC mantêm seu comando `CMD-SHELL` e seu
`containerSpecHash` existentes, a menos que você opte por `boundedProbe: true` (um
`docker.healthCheck` explícito sempre tem precedência). Alternar `boundedProbe` altera
a verificação de saúde imutável do Docker e exige a substituição revisada do contêiner
em ambas as direções (`--infrastructure preserve` recusa incompatibilidades de especificação):

- **Timeouts orçados e flags seguras do `curl`:** Exige um `timeout >= 2ms` externo do Docker
  (padrão `'10s'`). O Omnitron define o orçamento de tempo total de transferência em 80% do timeout
  do Docker e o timeout de conexão em metade disso até `2s` (mín. `1ms`; por exemplo, `10s`
  → `2s` de conexão, `8s` de `--max-time`) e executa `curl -q -sf --globoff --noproxy '*'`
  (desativando `.curlrc`, proxies e globbing de URL). Sem `requireResult`, ele
  substitui o shell externo por `exec curl ... --output /dev/null`.
- **Validação estrita de JSON-RPC 2.0 (`requireResult: true`):** Exige
  `boundedProbe: true`, `curl` 8.4+ e `jq` dentro do contêiner. Limita o tamanho da resposta
  com `--max-filesize 65536` (64 KiB) e verifica saída `0` do curl, HTTP `200`
  e um único objeto JSON-RPC 2.0 (`jsonrpc == "2.0"`, `id == "health"`, sem
  campo `error`, `has("result")`, `.result != null` — `false` e `0` são válidos —
  e números finitos). A ausência do `jq` faz a sonda falhar; o corpo e os erros de parse são
  descartados para que a saída da sonda não possa vazar.
- **Perfil de streaming estrito (`resultProfile: 'strict-v1'`):** Proteção opcional (opt-in)
  que exige `boundedProbe: true`, `requireResult: true`, `timeout >= 1s` externo do Docker,
  `/bin/sh` POSIX, `curl` 8.4+, `jq` 1.7+ (`--stream`), `timeout` do GNU coreutils
  (sinalização de grupo de processos sem `--foreground`) e um processo init no contêiner
  que recolha descendentes finalizados. O `curl` recebe 70% do timeout do Docker
  (`--max-filesize 65536`), um watchdog independente `LC_ALL=C timeout --signal=KILL`
  em 80% encerra todo o grupo de processos (incluindo um parser `jq` travado) e
  `jq -ne --stream` rejeita campos duplicados de nível superior do envelope (incluindo
  grafias escapadas e valores de objetos disjuntos), profundidade de aninhamento `> 64`
  e números não finitos/NaN antes que o `jq` possa colapsá-los. Omitir `resultProfile`
  preserva byte a byte os comandos gerados existentes.
- **Credenciais de sonda provisionadas pelo cofre (`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):**
  Provisione ou rotacione credenciais com
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  que grava `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` em um diretório
  `0700`). Monte o **diretório pai** como somente leitura (`readonly: true`, nunca um
  bind direto de arquivo, o que fixa o inode antigo entre rotações atômicas) em
  `docker.volumes`, então defina `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, e omita `auth` inline.
  Em grupos de serviços isolados, definir a sobrescrita de stack
  `internalProbeAuth: 'basic' | 'digest'` impõe automaticamente `boundedProbe: true`,
  `requireResult: true`, `resultProfile: 'strict-v1'` e um volume dedicado `probe-netrc`
  somente leitura montado em `/run/probe/health.netrc` (preenchido a partir do inode
  local fixado de `health.netrc` após a criação do contêiner, sem gravar credenciais
  em digests ou recibos; `jsonrpc.auth` inline é proibido). Daemons autenticados por
  cookie exigem um `command` ou `docker.healthCheck` personalizado.

## Integração com API gateway {#api-gateway-integration}

Quando `gateway` está configurado (predefinido ou personalizado), o Omnitron
materializa uma configuração do OpenResty a partir do seu `configDir` mais os
mapas de upstream gerados automaticamente (renderizados por `gateway-render.ts` e
`presets/gateway-openresty.ts`).

```mermaid
flowchart LR
  Apps[Per-app HTTP ports]
  Apps --> Upstream[Generated upstream map]
  ConfigDir[Operator-written nginx config<br/>references upstreams by name]
  Upstream --> Mount[Mount into OpenResty container]
  ConfigDir --> Mount
  Mount --> Gateway[OpenResty / Lua]
  Gateway --> Browser
```

Isso significa que o processo da sua aplicação pode mudar de porta sem que
a configuração nginx escrita pelo operador precise mudar — o mapa de upstream gerado
sempre aponta para a localização atual. Defina `GATEWAY_UPSTREAM_TRANSPORT=unix`
ao rotear para sockets de domínio Unix locais; o Omnitron só abre regras condicionais
de firewall TCP no host quando upstreams TCP exigem isso.

## Ingress público pertencente ao host {#host-owned-public-ingress}

Para hosts Linux de produção multilocatário, o `OmnitronInfra` mantém um único contêiner
OpenResty público de forma independente das stacks de aplicação e das reinicializações do daemon.
Ele carrega rótulos dedicados `omnitron.host-ingress.*` e omite deliberadamente
`omnitron.managed` e os rótulos de projeto e stack, garantindo que desmontagens de stack e
comandos comuns de `infra down` nunca o selecionem. O estado e os snapshots privados e
imutáveis de certificados ficam em `~/.omnitron/host-ingress` (faça backup com permissões
restritivas); a publicação usa `--pull never` contra uma imagem fixada por digest
`@sha256:...`, um bloqueio `flock` do Linux e limites restritos de contêiner (`1` worker,
`1` CPU, `256 MiB` de RAM, `64` PIDs, `64 MiB` de tmpfs).

Configure o host uma única vez (as configurações são imutáveis após definidas; o
listener de controle faz bind apenas em `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

O `host.json` especifica `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` e `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
ou `{ "mode": "direct", "trustedCidrs": [] }`). Hosts HTTP desconhecidos e SNIs
TLS desconhecidos são rejeitados.

As aplicações publicam rotas por meio de gerações compare-and-swap indexadas pela
tupla completa de proprietário `(project, stack, app)` (`expectedGeneration: null` apenas na
primeira publicação; os upstreams são restritos aos literais `127.0.0.1` ou
`::1`; `maxBodyBytes` tem padrão de `16 MiB` com limites de `1–128 MiB`):

| Comando | Efeito |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status somente leitura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Verificação de admissão somente leitura (propriedade, portas reservadas, esquema, correspondência SAN/chave do certificado; reporta `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging imutável + `nginx -t` real sem modificar `current` (`nativeConfigValidated: true`, retorna `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publicação atômica por symlink + confirmação de geração em loopback (suporta `preparedOwnerRevision` e `takeover` legado inicial) |
| `omnitron --json infra ingress remove <manifest>` | Remove um proprietário `(project, stack, app)` mantendo os demais locatários intactos |
| `omnitron --json infra ingress restore <manifest>` | Reverte um proprietário para `fromGeneration` protegido por `expectedGeneration` + `expectedOwnerRevision` sem afetar outros locatários |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Reverte a transferência inicial de origem legada de sequência 1 antes que qualquer segundo locatário ingresse |
| `omnitron --json infra ingress recover` | Conclui ou reverte um journal de publicação ou takeover interrompido após uma falha |

Para colocar um locatário em manutenção durante uma implantação sem perturbar
outros locatários, preserve seus domínios, TLS e `reservedPorts` e substitua seus
locations por `[{ "path": "/", "deny": 503 }]` (retorna `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Para a migração inicial a partir de uma origem em
host-network pertencente à aplicação, forneça um descritor `takeover` (`containerId`,
`containerName`, `expectedLabels` e sondagem de `certificateSha256` DER folha fixada) no primeiro
`validate`/`apply`; `stack start --infrastructure preserve --dry-run` rastreia
o antecessor verificado em `retainedIngress`. Um `stack stop` completo agora pode
concluir a remoção do projeto original depois que suas rotas forem retiradas,
verificando a geração em atendimento posterior, o proxy de host ativo e a identidade
do antecessor aposentado enquanto bloqueia a recriação automática durante uma parada
incompleta. Consulte [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-INGRESS.md).

## Raízes de armazenamento e reservas em lote {#storage-roots-and-batch-reservations}

Jobs de longa duração que expandem volumes locais ou armazenamento de objetos MinIO podem coordenar
capacidade por meio de reservas SQLite mantidas pelo controlador em vez de disputar espaço livre
em disco. Salve as identidades de sistema de arquivos locais à instância (`device` + `inode`)
para imagens de VM, armazenamento de suporte (backing) e diretórios temporários (scratch) com
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(valores iniciais podem ser definidos via `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` e `OMNITRON_STORAGE_SCRATCH_ROOT`, persistidos
em `SavedDaemonConfig.storageRoots` e nunca expostos nas configurações RPC do daemon).
Em um daemon mestre gerenciado com raízes de armazenamento virtual configuradas, essas mesmas
raízes também ativam a [proteção de reserva de métricas do controlador](./observability.md#metric-persistence-and-confirmation).

Três subcaminhos públicos expõem os helpers compartilhados de admissão, orçamento e
anexação de workers confiáveis:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`,
  `storageTopology`, `storageSuccessor`, `storageRecoveryDigest`,
  `StorageJournalFullError`, além dos tipos
  `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`,
  `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`,
  `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`,
  `StorageRecoveryPermit`, `StorageRecoveryReceipt`, `StorageRecoveryGuardRequest`,
  `StorageCommitReceipt`, `StorageCommitReadOptions`,
  `StorageJobKey`, `StorageRecovery`, `StorageObligation`) — reserva o
  crescimento de pico entre dispositivos compartilhados, limites por montagem e raízes
  VM/backing/scratch (contabilizando crescimento de `2x` em `minio-data`), envia cada lote contra
  uma observação recente (`OmnitronInfra.observeStorage`, `storageStatus`,
  `guardStorageDecline`, `guardStorageRecovery`, `readStorageRecovery`,
  `reserveStorage`, `submitStorage`, `settleStorage`,
  `acknowledgeStorageCommit`)
  e mantém tickets pendentes entre reinicializações do controlador. Passe
  `observedSettlement: true` em `StorageBatch` para exigir igualdade profunda exata do
  ticket (`isDeepStrictEqual`) em `submitStorage`/`settleStorage`, reverificação
  completa de **toda** retenção ativa antes do envio (falhando se alguma retenção
  tiver sofrido mutação enquanto a observação recente era executada) e uma nova observação
  pós-gravação (`settleStorage({ ticket, outcome, snapshot })`) correspondente ao proprietário
  e à topologia atuais antes de devolver a capacidade (se um controlador legado omitir
  `observedSettlement: true` na concessão retornada, `runStorageBatch` cancela
  a reserva não enviada e retorna `{ state: 'reconcile', batch }`
  em vez de recorrer a uma gravação desprotegida). Chame
  `readStorageHeadroom(authority, policy, observation)` (opcionalmente passando um
  4º argumento `peak: StoragePeak`) para calcular a margem de linha de base passiva
  verificada pelo proprietário (`StorageHeadroom`) ou a margem combinada de pico planejado
  (`StoragePeakHeadroom`, incluindo `requiredBytes`, `deficitBytes` e
  `fitsPeak`) usando exatamente o mesmo modelo de orçamento de pool da admissão, sem
  atualizar o inventário nem reservar espaço (`storageStatus({ ...scope, headroom: snapshotId })`
  vincula `StorageStatus.headroom` ao snapshot mantido pelo proprietário e à linha de base de
  retenção ativa). Use `storageTopology(snapshot)` e
  `storageSuccessor(previous, successor)` para inspecionar chaves de topologia e validar
  épocas de execução mais recentes entre trocas de instância. Lotes versionados enviam `jobVersion` em
  64 dígitos hexadecimais e `withdrawalDigest` em `reserveStorage` (exigindo
  `snapshot.readyDecline === true` quando `withdrawalDigest` estiver definido) e verificam
  `outstandingVersionDigest`, `withdrawalDigest` e `outstandingTopology` via
  `storageStatus` tanto após `reserveStorage` quanto após `submitStorage` antes de
  reivindicar/executar ou liquidar; quando `withdrawalDigest` estiver definido, recusas
  de capacidade (`paused_capacity` incluindo `insufficient` / `expired`), ausência de
  `observedSettlement: true` na concessão retornada ou expiração do ticket antes do envio
  mantêm a reserva e retornam `{ state: 'reconcile', batch }` até que
  `declineReady` verifique a retirada e avance a revisão.
  Antes da preparação para reinicialização do runtime, retenção de rollback ou transferência de backend,
  o `OmnitronDaemon` chama `StorageAdmission.assertDrained()` e recusa a transferência
  enquanto qualquer retenção de armazenamento, proteção ativa de recusa ou recuperação ou liquidação
  `retainCommit` não confirmada (`commits.pending`) permanecer pendente. Após uma resposta
  perdida, reconcilie via `OmnitronInfra.storageStatus` antes de liquidar ou
  enviar novamente.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — calcula a
  reserva por sistema de arquivos (1/64 da capacidade limitada a 1–8 GiB) e a margem de gravação
  do MinIO (piso de 1% mais 1 GiB para partes de tamanho desconhecido ou `2x` para partes de
  tamanho conhecido), e expõe `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`)
  emitido por `omnitron --json backend install` quando as verificações de reserva recusam antes de
  criar uma cópia. O Console **Containers → Check space** e
  `omnitron doctor --volumes-only` leem essas mesmas margens.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — inicia um
  **novo** `BootstrapProcess` instalado dedicado de instância única dentro do
  processo proprietário confiável e anexa um `StorageExecutor` de reivindicação única à
  instância instalada do Titan sem ingressar em um worker existente nem descobrir
  executores a partir de exportações de worker ou configuração. Valida um objeto estrito de 9 chaves
  de opções (`bootstrapPath` como a entrada ativa original, `processName`,
  `definitionName` opcional quando um alias de release difere de `defineSystem().name`,
  construtor exato de `root`, `InstalledRuntimeContext` verificado ao vivo com
  `entry.mode === 'bootstrap'`, `executor` de reivindicação única, `approval` não nulo/não indefinido,
  `recoveryId` opcional e uma verificação de vivacidade/concessão `current()` invocada em cada
  limite de inicialização). Rejeita standby, `requestOnly`, `activation: 'after-ready'`,
  `portOffset`, `bundledModulePath`, pools multi-instância ou um hook
  `afterCreate` ausente. Executa `executor.prepareAttachment(app, root, approval,
  recoveryId)` antes de `afterCreate(app, ModuleClass)`, sempre invoca `cancel()`
  em `finally` e aguarda `attached` quando `{ staged: true }`, mantém o executor
  aberto apenas mediante `attached === true` confirmado e garante desmontagem idempotente
  com fechamento único em caso de recusa, falha ou `shutdown()`.

### Jobs de armazenamento confiáveis e journal local limitado {#trusted-storage-jobs}

Para agendadores confiáveis que precisam sobreviver a falhas de workers sem executar em duplicidade ou devolver a capacidade reservada prematuramente, combine `openStorageJournal` com `bindStorageJob` (consulte [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/storage-jobs.md)):

- **Fixação de política (`StorageJobPolicy`) e verificação prévia de cobertura (`doctor --storage-job`)**:
  fixa `project`, `stack`, `job`, `expectedOwner`, até `32` destinos únicos `(service, role)` (`role` em `'postgres-data' | 'postgres-wal' | 'minio-data'`, `containerId` hexadecimal de 64 caracteres, `startedAt`, `mount` absoluto, `maxBytes` positivo) e `maxScratchBytes` opcional. Qualquer fixação `'postgres-data'` exige uma fixação `'postgres-wal'` correspondente para o mesmo `service` (e vice-versa). Execute `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, pertencente ao chamador, sem links ou permissão de escrita para grupo/outros; mutuamente exclusivo com `--compare-volumes`) para verificar a cobertura da política em uma única chamada a `OmnitronInfra.observeStorage()`, sem reservar espaço nem enviar gravações (`data.jobCoverage` com ordinais de destino baseados em 1, `'scratch'`, `writeVerified: false` e achado `infra.storage-job` em cobertura incompleta).
- **Invariantes de runtime e sistema de arquivos (`openStorageJournal`)**:
  carrega `node:sqlite` sob demanda e exige **POSIX + `node:sqlite` com `enableDefensive` e `StatementSync.prototype.iterate`** (linha de base testada: **Node.js 24.13.0**). O caminho do journal deve ser um caminho canônico sem symlinks dentro de um diretório `0700` pertencente a `process.getuid()`, com um arquivo de link único `0600` (`umask 077` recomendado) e uma `integrityKey` estável de 32 bytes armazenada fora do SQLite (zerada em `close()`). Passe `create: true` **uma vez** durante o provisionamento e omita essa opção em inicializações comuns. Todos os metadados e registros por slot recebem preenchimento de largura fixa e selagem HMAC-SHA256, de modo que atualizações terminais nunca aumentem o banco de dados na capacidade máxima e nenhum ID de negócio, proprietário, ponto de montagem ou hash em texto simples apareça em disco.
- **Capacidade limitada (`StorageJournalFullError`)**:
  `maxEntries` tem como padrão `1024` IDs ao longo da vida útil (incluindo entradas liquidadas e revertidas). `store.capacity()` informa `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — com `maxEntries = 1024`, `maxDatabaseBytes` é `8.25 MiB` (`(maxEntries + 32) * 8192`), `settlementReserveBytes` é `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) e `quotaBytes` é `25.75 MiB`. Esgotar o orçamento de IDs ou a cota do sistema de arquivos lança `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Execução, retirada e recuperação cercada**:
  chame `store.approve(approval)` apenas para uma operação autorizada ainda não vista, persista a `StorageJobKey` retornada e execute `jobs.run(key.id)`. `run(id)` usa `observedSettlement: true`, verifica o proprietário atual, a versão persistida do job, a prova de retirada e a topologia de armazenamento antes da execução, e retorna `{ state: 'reconcile', batch }` em qualquer resultado incerto. Após uma reinicialização, reabra o journal sem `create: true`, verifique `store.matchesApproval(reconstructed, savedKey)` e chame `jobs.reconcile(savedKey.id)` — `reconcile` nunca reserva, envia ou executa novo trabalho e nunca chama `approve()`.
  - **`StorageApproval.evidence` e consulta somente leitura de obrigação/reivindicação**:
    anexe `evidence: { proofSha256, review }` opcional (ambos SHA-256 hexadecimais de 64 caracteres em minúsculas) para vincular aprovações ao esquema `'storage-job/2'` (`+192` bytes reservados no slot, exigido literalmente em `matchesApproval`; aprovações legadas permanecem em `'storage-job/1'`). Use `store.readObligation(id, authority)` (`authority`: `storageStatus` + `observeStorage`) para inspecionar uma `StorageObligation` evidenciada não resolvida (incluindo reservas expiradas, porém ainda pendentes) sem emitir, reivindicar, enviar ou liquidar, e `store.readClaim(key, approval)` para obter um snapshot local `{ deadlineMs, dispatched }` mesmo após o proprietário fechar o ticket (a expiração nunca apaga uma reivindicação, e nenhum dos valores comprova o commit da aplicação).
  - **Guardas de recusa pré-aprovação (`OmnitronInfra.guardStorageDecline` e `TrustedJournal.declineUnapproved`):**
    ao rejeitar um candidato antes que `approve()` seja confirmado, adquira uma exclusão durável de namespace via `guardStorageDecline` (`StorageDeclineGuard`, vinculado a `attemptId`, `guardId`, `owner`, `revision`, `versionDigest`, `topology` e SHA-256 `guardBinding`), bloqueando `reserve`, `submit`, `declineReady` e a transferência de proprietário até ser encerrado com `result: 'declined-unapproved' | 'approval-won'` e `receiptDigest` (ou reivindicado sob `recovery: { successor, fenceDigest }`). No journal local, `store.unapprovedKey(input)`, `store.declineUnapproved(input)` (gravando o estado terminal `'storage-job/declined-unapproved/1'` no mesmo slot do journal para competir atomicamente com `approve()`) e `store.readUnapprovedDecline(input)` registram e confirmam recusas pré-aprovação mesmo diante de respostas perdidas.
  - **`store.declineReady(options: StorageDeclineOptions)`**:
    faz a transição atômica de uma entrada `'ready'` não reivindicada para `'withdrawn'` (`StorageJobEntry['state']`), verifica `storageStatus({ ...scope, declineId })` (`declineCheck: { id, released, sampledAfterMs }`), exige que o `measuredAt` da observação de retirada seja estritamente maior que `sampledAfterMs` (relógio do proprietário), vincula qualquer guarda `approval-won` anterior via `release?: Readonly<StorageDeclineRelease>`, envia `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` e retorna `true` somente após confirmar que o controlador registrou `declined` em `revision + 1` sem recibo de aplicação (`StorageJobJournal.withdrawalDigest?` fornece o digest da prova). Uma confirmação ausente mantém a obrigação aberta.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)` e atribuição exclusiva de sessão de recuperação (`guardStorageRecovery` / `readStorageRecovery`)**:
    liquidação emergencial de tentativa única para um job versionado, enviado, expirado e comprovadamente confirmado após uma perda inesperada de proprietário sob uma concessão de execução `successor` estritamente mais nova (época maior e digest de política raiz idêntico). Exige que `readFence(key)` retorne um `StorageRecovery` (`outcome: 'committed'`, `successor`, `fenceDigest` hexadecimal de 64 caracteres, além de `permitDigest` quando uma sessão de recuperação tiver sido atribuída), duas observações recentes após a expiração do ticket sob `successor`, topologia de armazenamento inalterada, e registra um piso durável `minimumEpoch` no ledger. Quando a sessão receptora é criada durante a recuperação, persista um novo UUIDv4 e o `StorageRecoveryPermit` completo (incluindo `effectDigest` SHA-256 em minúsculas e `sessionDigest` com precisão total) antes de chamar `OmnitronInfra.guardStorageRecovery({ action: 'acquire', permit })`, confirme `state: 'assigned'` e `storageRecoveryDigest(permit)` via `readStorageRecovery(permit)`, vincule `permitDigest` em `readFence(key)` e passe `permit` para `store.recoverCommitted` (exigindo uma observação estritamente posterior a `recoveryAcquiredMs`), confirme `state: 'settled'`, persista no receptor e então desfaça o bloqueio com `{ action: 'release', permit, recovery, snapshot }` usando uma observação recente pós-liquidação até que `readStorageRecovery(permit)` informe `state: 'released'`. Enquanto uma guarda de recuperação estiver ativa, admissão, guardas de recusa, `declineReady` (`declineCheck` fica retido) e transferência de proprietário permanecem bloqueados, e leitores concorrentes de recuperação permanecem passivos.
  - **Recibos de commit retidos (`retainCommit: true`, `store.readCommitted`, `acknowledgeStorageCommit`)**:
    ative o recurso em um **novo** journal definindo `retainCommit: true` tanto em `StorageJobPolicy` quanto em `openStorageJournal` (altera o selo da política e a versão do job; exige `snapshot.commitReceipts === true` e `StorageApproval.evidence` com `proofSha256` + `review`). O controlador reserva 1 de **256** slots de commit compartilhados entre retenções ativas em andamento e liquidações não confirmadas (`paused_capacity` com `reason: 'busy'`, `resource: 'commit limit'` quando cheio, sem remoção; reversão ou cancelamento desocupa o slot, enquanto um commit comum o substitui atomicamente pelo digest da liquidação e bloqueia `assertDrained()` até a confirmação). Mesmo após o início de um lote posterior ou após uma falha do proprietário (com uma concessão `successor` explícita), `store.readCommitted({ key, approval, authority, successor? })` realiza duas verificações passivas de `storageStatus` por chave exata (sem alterar a amostra de capacidade mais recente) além de duas verificações independentes de `readReceipt`, retornando `{ key, outcome: 'committed', settledRevision, successor?, proofSha256, review }`. Confirme primeiro a transação local da aplicação e depois chame `authority.acknowledgeStorageCommit(receipt)` em série (repetindo apenas o último ACK exato por escopo após uma resposta perdida).

```ts
import { createHash } from 'node:crypto';
import {
  bindStorageJob,
  openStorageJournal,
  StorageJournalFullError,
  type StorageApproval,
  type StorageJobKey,
  type StorageJobPolicy,
  type StorageJobReceipt,
} from '@omnitron-dev/omnitron/storage-batch';
import type { IOmnitronInfraService } from '@omnitron-dev/omnitron/dto/services';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export async function runApprovedStorageJob(
  infra: IOmnitronInfraService,
  policy: StorageJobPolicy,
  integrityKey: Uint8Array,
  executeOnce: (key: Readonly<StorageJobKey>, expiresAt: string) => Promise<void>,
  readReceipt: (key: Readonly<StorageJobKey>) => Promise<StorageJobReceipt | undefined>,
) {
  const store = openStorageJournal({
    file: '/var/lib/scheduler/storage-journal.sqlite',
    integrityKey,
    policy,
    maxEntries: 1024,
    execute: executeOnce,
    readReceipt,
  });

  try {
    const jobs = bindStorageJob(infra, policy, store.journal);
    const approval: StorageApproval = {
      id: 'page-0042',
      revision: 0,
      subjectHash: sha256('svc:catalog-sync'),
      sourceHash: sha256('snapshot-2027-01-01'),
      cursorHash: sha256('cursor-0041'),
      intentHash: sha256('sync-pages:42'),
      scratchBytes: 16 * 1024 * 1024,
      volumes: policy.destinations.map(({ maxBytes, ...pin }) => ({
        ...pin,
        bytes: Math.min(maxBytes, 64 * 1024 * 1024),
      })),
    };

    const key = store.approve(approval);
    const result = await jobs.run(key.id);
    return result.state === 'reconcile'
      ? await jobs.reconcile(key.id)
      : result;
  } catch (error) {
    if (error instanceof StorageJournalFullError) {
      throw new Error(`Storage journal full (${error.reason})`, { cause: error });
    }
    throw error;
  } finally {
    store.close();
  }
}
```

## Vínculos de infraestrutura retidos {#retained-infrastructure-bindings}

Ao migrar uma stack para fora da infraestrutura legada pertencente ao host (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) é executado sobre o socket Unix local como um protocolo explícito de custodiante usando selagem bilateral Ed25519 + X25519 ECDH-ES/A256GCM:

| Comando | Efeito |
| ------- | ------ |
| `omnitron retained-bindings identity` | Imprime a identidade da chave pública do custodiante para selagem bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Aprova um ticket revisado de vínculo legado em relação ao digest exato de sua declaração |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sela ou aplica uma cápsula de vínculo aprovada a um novo arquivo de saída |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoga um ticket de vínculo aprovado anteriormente |

## Superfície da CLI {#cli-surface}

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona toda a infraestrutura |
| `omnitron infra down` | Para e remove contêineres autônomos próprios pelos seus IDs observados do Docker. Seus volumes são retidos. A flag legada `--volumes` retorna um erro. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventário do host local ou os contêineres observados e a configuração da stack selecionada |
| `omnitron infra logs [service] [-f] [-n N]` | Acompanha os logs do contêiner |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL da stack local ou executa SQL uma vez. O comando retorna o status de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis da stack local ou executa um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Revisa, executa ou inspeciona migrações para uma stack registrada (incluindo migrações de release local preparadas com `--release --ledger`) ou executa scripts de migração autônomos do workspace em ordem de dependência. Consulte [Migrações de banco de dados](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recria contêineres autônomos próprios e reutiliza seus volumes existentes. |

Quando várias stacks tiverem o mesmo serviço em um único host, selecione a stack proprietária explicitamente. A CLI faz a correspondência dos rótulos de projeto e stack e abre o contêiner inspecionado por ID. Um banco de dados de aplicação com escopo ausente encerra o comando com um erro. Para uma stack remota, abra um terminal no nó dela e execute o comando lá.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referência completa: [CLI / Infraestrutura](./cli.md#infrastructure).

## Modos de falha {#failure-modes}

| Sintoma | Causa | Solução |
| ------- | ----- | ------- |
| Aplicativo preso em "waiting for infrastructure" | Serviço crítico com falha de integridade ou tempo limite excedido | Use `omnitron infra status` para verificar; aumente `startupTimeout` |
| `omnitron infra up` relata colisão de portas | Duas stacks competindo pela mesma porta | Use `portOffsets` nas configurações da stack |
| O reconciliador continua recriando um contêiner | A imagem mudou, mas o cache está desatualizado | Execute `docker pull` ou `omnitron infra reset` |
| Variáveis de ambiente fantasma no aplicativo | Declaração de serviço antiga não foi limpa | A limpeza de recursos fantasma trata disso automaticamente; execute novamente após a janela de retenção |
| A verificação de integridade passa, mas o aplicativo não consegue conectar | Firewall de rede / incompatibilidade de rede Docker | Verifique se o contêiner está na rede correta; confira `omnitron infra logs <service>` |

## Antipadrões {#anti-patterns}

- **Fixar `DATABASE_URL` diretamente no código do aplicativo.** O objetivo central
  do subsistema é injetá-la. Leia `process.env.DATABASE_URL`.
- **Omitir `critical: true` em serviços essenciais.** Sem isso,
  o aplicativo inicia antes de o banco de dados estar pronto e falha
  abruptamente. O padrão é `true`; mantenha-o assim.
- **Compartilhar uma instância `redis` entre desenvolvimento e homologação sem
  deslocamentos de banco.** Os espaços de chaves colidem. Use `portOffsets` e
  `redisDbOffset`.
- **Usar a redefinição de contêiner para limpar um banco de dados.** A redefinição mantém os volumes nomeados. Use o procedimento de manutenção revisado do próprio banco de dados para alterar seu conteúdo.
- **Incorporar segredos em modelos de variáveis de ambiente como valores literais.** Use o
  modelo `${secret:X}`; o daemon descriptografa no momento da injeção.
- **Ignorar o resolvedor para escrever o Docker Compose manualmente.**
  Divergências em relação ao `omnitron.config.ts` fazem o reconciliador entrar em ciclos repetidos de recriação.

## Prontidão antes do provisionamento {#readiness-before-provisioning}

Use `omnitron stack diagnose <project> <stack>` ou **Stacks → Diagnose** antes de
iniciar um ambiente. Trata-se de uma observação, e não de uma execução simulada (dry-run) dos
hooks do aplicativo. Isso resolve o plano de infraestrutura local usando o mesmo
resolvedor do provisionamento, sem reservar portas nem registrar um novo proprietário.

Os requisitos de banco de dados e buckets inferidos automaticamente sobrevivem a substituições explícitas
de porta ou credenciais. Declarações conflitantes para o mesmo contêiner recusam
o plano em vez de escolher silenciosamente a especificação do primeiro aplicativo.
Uma predefinição de serviço inválida falha na resolução em vez de recorrer a um
plano legado diferente. Consulte os [relatórios de prontidão do Console](./console.md#stacks) para ver a cobertura e os
[códigos de saída da CLI](./cli.md#stack-management) para automação.

## Veja também {#see-also}

- [Configuração](./configuration.md) — onde fica `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referência de serviços](./services-reference.md) — métodos de `OmnitronInfra`
- [Arquitetura](./architecture.md#infrastructure-subsystem) — onde isso se encaixa
