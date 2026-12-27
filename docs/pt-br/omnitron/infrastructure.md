---
sidebar_position: 8
id: "pt-br/omnitron/infrastructure"
slug: "/pt-br/docs/omnitron/infrastructure"
title: "Infraestrutura"
description: "Provisionamento declarativo de Postgres / Redis / S3 / contêineres personalizados."
locale: "pt-br"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "17cb9103432824e6"
---

# Infraestrutura {#infrastructure}

O Omnitron trata a infraestrutura como **dependências declarativas das
suas aplicações**. Uma aplicação declara o que precisa (um banco de dados Postgres,
uma instância Redis, um daemon de blockchain personalizado, qualquer coisa). A
stack proprietária provisiona os serviços ausentes, resolve os parâmetros de conexão e
os injeta na inicialização da aplicação. Uma alocação de nó ou uma stack gerenciada externamente usa
configurações de conexão explícitas sem provisionar outra cópia desses serviços.

Use o [workspace de topologia](./topology.md) para inspecionar posicionamentos e vínculos.
O reparo entre nós, o posicionamento com reconhecimento de recursos e a recuperação de dados seguem o
[design do plano de controle](./resilient-control-plane.md); provisionar um contêiner por si só
não implementa essas garantias.

Verificado em `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — serviço orquestrador
- `service-resolver.ts` — escolhe o provedor adequado por stack
- `container-runtime.ts` — provedor Docker
- `stack-infra-manager.ts` — ciclo de vida por stack
- `server-registry.ts` — registro de conexões bare-metal
- `config-normalizer.ts` — validação de schema
- `host-ingress.service.ts` — ciclo de vida compartilhado do ingress do host
- `host-ingress-config.ts` — configuração do gateway do host
- `infrastructure-gate.ts` — barreira de prontidão (bloqueia o início da aplicação até que as dependências estejam saudáveis)
- `phantom-endpoint-janitor.ts` — limpa resoluções inativas
- `presets/` — presets integrados (postgres, redis, minio, openresty, tor)
- `runtime/` — contratos de runtime do provedor
- `types.ts` — tipos públicos
:::

## Duas camadas de declaração {#two-layers-of-declaration}

| Camada | O que você declara | Onde |
| ------ | ------------------ | ---- |
| **Ecossistema** | Quais serviços existem para todo o projeto | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplicação** | Do que esta aplicação específica precisa | `config/default.json` → `omnitron: { ... }` |

A camada do ecossistema diz "executamos o Postgres na porta 5432 com estes
bancos de dados"; a camada da aplicação diz "preciso de acesso ao banco de dados
`main` com estas variáveis de ambiente". O resolvedor conecta as duas
partes.

## Propriedade da infraestrutura {#infrastructure-ownership}

A descoberta de dependências responde do que uma aplicação precisa. Ela não concede a todo
nó permissão para provisionar essa dependência ou executar suas migrações. O campo
`infrastructureOwnership` de uma stack declara essa responsabilidade:

| Modo | Responsabilidade |
| ---- | ---------------- |
| `stack` (padrão) | A stack mescla os requisitos descobertos com as declarações de infraestrutura, provisiona os serviços e é responsável por suas migrações |
| `controller` | Uma alocação de nó local gerada inicia as aplicações usando configurações de conexão fornecidas pelo controlador; seu `managedOrigin` identifica o projeto/stack de origem |
| `external` | A stack inicia as aplicações contra serviços existentes configurados explicitamente; um operador externo é responsável pelo provisionamento e pelas migrações |

As alocações geradas incluem ambos os campos juntos:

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

O controlador continua responsável pela infraestrutura da stack de origem. Reiniciar
sua alocação de nó não deve reinterpretar os requisitos da aplicação como novos
contêineres `sample/deployed`, substituir endpoints padrão de banco de dados/Redis nem reexecutar
migrações. A alocação gerada retém a configuração resolvida da aplicação
e seu vínculo explícito de origem. Isso rege os estágios de provisionamento e migração do
Omnitron; os hooks de inicialização pertencentes à aplicação ainda seguem a própria
configuração da aplicação e devem respeitar a mesma política de propriedade.

Os modos sem propriedade aplicam-se apenas a alocações de aplicações locais, não à
stack remota/em cluster do controlador. Eles rejeitam declarações de infraestrutura em nível de stack e
`serviceOverrides`, e ignoram padrões de ecossistema pertencentes a outras stacks;
forneça as conexões da aplicação explicitamente. Uma stack proprietária
ainda pode usar sobrescritas externas por serviço quando apenas algumas dependências
são externas. Os diagnósticos de propriedade distinguem esses casos de um daemon
Docker indisponível. A prontidão externa permanece **desconhecida** até que a acessibilidade do endpoint,
as credenciais e o schema sejam verificados por checagens apropriadas; pular o provisionamento
não é prova de que um banco de dados esteja pronto.

Uma atualização de propriedade pode liberar monitores obsoletos em processo quando uma stack deixa de
ser proprietária. Ela não interrompe nem remove contêineres, não altera volumes e não executa migrações.
Uma alocação legada com `managedOrigin`, mas sem modo de propriedade explícito, falha de forma
segura até ser migrada. Uma configuração gerada mais antiga e sem vínculo não pode ser identificada
pelo nome; ela precisa de um vínculo de origem auditado e de um runtime compatível. O novo
gerador não corrige retroativamente nós em execução.

Uma parada de manutenção com `--keep-infrastructure` também mantém uma política de
preservação durável. A inicialização com preservação revisada verifica novamente os recursos nativos
existentes sem provisionar nem reexecutar a configuração e as migrações. Inicializações simples
e a inicialização automática não podem contornar essa política. Siga a [revisão de inicialização com preservação](./cli.md#restart-with-preserved-infrastructure)
ao retomar o release retido; escolha a reconciliação revisada separadamente
somente quando essas alterações forem intencionais.

## A prontidão inclui a configuração obrigatória do serviço {#readiness-includes-required-service-setup}

Um contêiner em execução, uma sonda de integridade nativa bem-sucedida e a configuração concluída do serviço
são fatos distintos. O Omnitron retém todos os três. Um preset com `postProvision` deve
ser concluído com sucesso antes que a infraestrutura fique pronta. A criação do banco de dados
PostgreSQL e das extensões obrigatórias, bem como a criação de buckets no MinIO com acesso anônimo
desabilitado, são configurações obrigatórias. O sucesso parcial não permite que a stack reporte
prontidão; o diagnóstico identifica a declaração que falhou.

Use `omnitron infra status --stack <project>/<stack>` ou `omnitron stack status
<project> <stack>` para ver o estado da configuração e o motivo. O Console mostra as mesmas evidências
em Containers e na infraestrutura da stack. A coluna de integridade do Docker continua sendo o resultado da
sonda nativa; ela pode indicar `healthy` ao lado de uma configuração que falhou. `pending` significa que a configuração
ainda não foi concluída, `ready` confirma a conclusão para a geração de contêiner observada
e `failed` inclui o motivo. Uma observação de configuração ausente **não é verificada**;
um daemon mais antigo ou uma listagem apenas nativa não pode provar que a configuração foi bem-sucedida. Quando o
daemon local está indisponível, o `infra status` sem escopo rotula os dados como apenas nativos.

Sem `--stack`, o inventário cobre esta máquina. Com `--stack example/dev`,
o controlador resolve o projeto e a stack públicos e, em seguida, seleciona os contêineres locais
por seus rótulos de propriedade registrados. Para uma stack remota ou em cluster, a resposta
vem de seus nós. Um nó que reporta zero serviços é identificado separadamente
de um nó que não reportou seu inventário. A cobertura incompleta por nó retorna
um código de saída diferente de zero e preserva as linhas dos nós que responderam. Se o controlador
não conseguir resolver a stack solicitada, o comando reportará a falha.

A configuração que falhou é tentada novamente com backoff limitado enquanto a integridade nativa permitir. Isso
não reinicia um contêiner que, de outro modo, está saudável. Uma nova identidade de contêiner, horário de
reinicialização ou declarações de configuração alteradas invalidam a confirmação anterior. O handoff de backend
preserva as observações; a sondagem nativa não pode apagar uma configuração com falha. Um
backend mais antigo não aplica esses novos diagnósticos de configuração após um rollback.

Hooks de preset personalizados devem ser idempotentes e lançar uma exceção em qualquer falha de etapa obrigatória.
As extensões do PostgreSQL devem existir na imagem selecionada. As novas tentativas de configuração do MinIO restauram
`anonymous=none` mesmo para um bucket criado por uma configuração mais antiga. Os erros de configuração
usam diagnósticos do Titan e ocultam credenciais de serviço conhecidas antes de limitar o texto.
Um resultado de prontidão da infraestrutura não atesta migrações de schema da aplicação,
serviços externos nem a integridade ponta a ponta da aplicação; estes possuem verificações separadas.

A verificação de regressão nativa `node test/runtime/preset-readiness.mjs dist` (a partir de
`apps/omnitron` após o build) exige imagens de preset do PostgreSQL e do MinIO em cache.
Ela cria apenas contêineres privados sem rede ou portas publicadas, com CPU/memória
limitadas e dados em memória, e remove exatamente esses contêineres em seguida.

## Camada do ecossistema — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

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

Duas formas suportadas por entrada:

- **Atalho de preset** — `{ preset: 'postgres', config?: {...} }`. O
  registro de presets expande isso para um `IServiceRequirement` completo.
- **Requisito completo** — objeto `IServiceRequirement` direto para
  serviços personalizados.

### Presets integrados {#built-in-presets}

| Preset | Tipo | Portas padrão | Observações |
| ------ | ---- | ------------- | ----------- |
| `postgres` | database | `5432` | Extensões, bancos de dados e versão configuráveis |
| `redis` | cache | `6379` | Política de `maxmemory` configurável |
| `minio` | storage | `9000` (API), `9001` (console) | Buckets, cota, público/privado |
| `openresty` | gateway | `8080` | Monta `configDir`, Lua com hot-reload |
| `tor` | daemon | configurável | Suporte a hidden service |

Os presets são versionados: atualizar a versão do omnitron pode alterar os
padrões dos presets, mas cada projeto fixa sua própria configuração de ecossistema.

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
`services: { ... }` é a forma canônica daqui em diante.

## Camada da aplicação — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

No `config/default.json` de cada aplicação:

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

O resolvedor mescla isso com a declaração em nível de ecossistema
e produz a injeção de variáveis de ambiente por aplicação.

### Booleanos abreviados {#shorthand-booleans}

| Declaração | Efeito |
| ---------- | ------ |
| `"database": true` | Cria automaticamente um banco de dados para esta aplicação no Postgres compartilhado; injeta `DATABASE_URL` |
| `"database": { "dedicated": true }` | Provisiona um contêiner Postgres dedicado |
| `"database": { "dialect": "mysql" }` | Dica de dialeto (a arquitetura de presets suporta alternativas; hoje apenas `postgres` vem integrado) |
| `"redis": true` | Atribui automaticamente um índice de DB no Redis; injeta `REDIS_URL` |
| `"redis": { "dedicated": true }` | Contêiner Redis dedicado |
| `"s3": true` | Bucket padrão no MinIO compartilhado |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket nomeado com cota |

### Infraestrutura personalizada {#custom-infrastructure}

Para aplicações que precisam de infraestrutura além dos presets, declare um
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

Os valores de `env` suportam três placeholders de template:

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

A aplicação recebe literalmente `SEARCH_URL=http://localhost:9200` e
`SEARCH_API_KEY=<decrypted value>` na inicialização.

### Modos de rede {#network-modes}

`networkMode` permite que uma declaração provisione de maneira diferente por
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
resolvedor escolhe a variante correspondente.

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

A **barreira de infraestrutura** (`infrastructure-gate.ts`) bloqueia a inicialização da
aplicação até que todos os serviços com `critical: true` estejam saudáveis. Serviços não críticos
são tratados em regime de melhor esforço.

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

- `external: { host, ports }` — desabilita o provisionamento e aponta para um
  servidor existente.
- `docker: { ... }` — sobrescreve a configuração do Docker.
- `bareMetal: { ... }` — sobrescreve a configuração bare-metal.
- `disabled: true` — ignora este serviço inteiramente para esta stack.

As sobrescritas também podem ter escopo por aplicação usando chaves `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provedor Docker {#docker-provider}

O Docker é o padrão para stacks `dev` / `test`. O provedor:

1. Faz o pull da imagem (se ainda não estiver local).
2. Cria a rede de contêineres se estiver ausente.
3. Inicia o contêiner com as portas / volumes / variáveis de ambiente declarados.
4. Consulta o healthcheck do Docker até ficar saudável (ou atingir `startupTimeout`).
5. Informa o `ContainerState` ao resolvedor.

O ciclo de vida dos contêineres é reconciliado — o provedor verifica
periodicamente se os serviços declarados correspondem aos contêineres em execução.
Contêineres com desvio são reiniciados; os órfãos são removidos.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped'
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway'
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Observe que `volumes` é um **mapa** (`name → path | spec`), e não um array,
e as variáveis de ambiente do contêiner ficam em `environment` (não em `env`).
Não há campo `privileged` / `capabilities`.

### Limites de recursos de contêiner {#container-resource-limits}

`docker.resources` aplica-se a contêineres de serviço e aplicações Docker por
meio do mesmo alocador:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Os tamanhos de memória usam unidades binárias do Docker. Um limite ou reserva
positiva de RAM deve ser de pelo menos 6 MiB; uma reserva não pode exceder um
limite rígido diferente de zero. A reserva é uma meta flexível, e não um teto
rígido. Memória ou CPU zero remove esse limite; isso não configura swap. Os
valores de CPU devem ser finitos, não negativos e exatamente representáveis em
nano CPUs. Um tamanho de memória compartilhada zero seleciona o padrão do
Docker. `docker.shmSize` no nível superior, quando presente, substitui
`docker.resources.shmSize`.

A validação é executada antes da criação de redes, volumes ou contêineres. Após
a criação, o Omnitron verifica o `HostConfig` real do Docker, incluindo
substituições de cota de CPU; um rótulo de especificação desejada por si só não
comprova que os limites estão sendo aplicados. A mesma observação participa da
reconciliação de infraestrutura e da adoção em handoff.

**Implantações existentes:** versões anteriores podiam reter declarações de
recursos sem repassá-las ao Docker. A reconciliação agora informa esses
contêineres como exigindo recriação, incluindo serviços com estado. Inspecione
o plano, os volumes nomeados, as fixações de imagem e os limites reais antes de
uma janela de manutenção. Um handoff de backend deve rejeitar infraestrutura
incompatível em vez de aceitá-la silenciosamente; novos IDs de contêiner de
substituição são esperados quando a recriação é necessária. Os volumes nomeados
existentes são reutilizados, mas a substituição do contêiner interrompe o serviço.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Volumes nomeados são criados sob demanda e sobrevivem a reinicializações de
contêiner. Bind mounts leem os caminhos do host literalmente.

## Provedor bare-metal {#bare-metal-provider}

Para stacks `prod` (ou onde você não quiser Docker), declare dicas de
provisionamento bare-metal. Elas informam ao Omnitron como instalar / localizar /
validar o serviço no host de destino:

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

Para um host externo que você não gerencia, prefira um `serviceOverride` de
stack com `external: { host, ports }` (veja abaixo) — isso desativa o
provisionamento e apenas conecta o endpoint.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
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

Não há camada de descoberta de serviços aqui (nenhum provedor `consul` / `k8s`)
— a configuração bare-metal descreve instalação + layout em disco. Endpoints
externos ativos são conectados por meio de `serviceOverrides.external`.

### Rastreamento de pacotes do host {#tracking-host-packages}

Declare dependências de host sob a variante bare-metal que as consome. Por
exemplo, um serviço que usa um proxy Tor do sistema pode acompanhar a versão
estável da distribuição do host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

O repositório HTTPS opcional seleciona seu canal binário `<VERSION_CODENAME>/main`.
Configure-o no nó com uma chave `Signed-By` com escopo definido. Sem um
repositório, a política do APT do host seleciona o candidato. Uma dependência
systemd como `Requires=tor@default.service` ordena os serviços e não impõe
restrição de versão de pacote.

`omnitron infra inspect <project>/<stack>` lê os índices locais e informa as
versões instaladas e candidatas, bloqueios de pacotes (holds) e divergências
de origem. Os administradores podem ler as mesmas evidências no Console em
**Stacks → Diagnose → Inspect hosts**. O provisionamento da stack atualiza os
índices antes de resolver as versões. A pré-visualização lista quaisquer novas
dependências transitivas. O provisionamento verifica a seleção novamente e
recusa remoções, downgrades, alterações em outros pacotes instalados ou um
conjunto de dependências alterado. Scripts de mantenedor de pacote podem reiniciar
serviços, portanto revise uma atualização em produção durante uma janela de
manutenção. As verificações de pacote são executadas na inspeção e no
provisionamento. Configure manutenção programada de patches no host quando
precisar de atualizações entre implantações.

O preset `tor` do Docker tem um ciclo de vida de pacote separado. Seu entrypoint
Alpine 3.24 resolve o Tor a partir do branch estável na inicialização, inclusive
quando o contêiner já possui um pacote instalado. Processos em execução mantêm
seus binários atuais até serem reiniciados. Inspecione o proxy do sistema e o
gateway onion de forma independente.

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
  healthCheck?: { completedAt: string; exitCode: number };
  startedAt?:  string;
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` imprimem isso.

A integridade é uma verificação atual do Docker apenas enquanto o contêiner
está `running`. Um contêiner parado, pausado ou em reinicialização informa seu
status de ciclo de vida e `health: none`; a verificação salva pelo Docker da
execução anterior não é reutilizada como veredito atual. Falhas de saída, OOM
kills e seus motivos permanecem disponíveis em `error`. A mesma leitura alimenta
a CLI, o Console e a topologia.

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

O reconciliador é executado a cada 30 s, além de execuções sob demanda
(`omnitron infra up` / `infra down`).

### Aplicando declarações alteradas {#applying-changed-declarations}

Após reler a configuração de um projeto, iniciar sua stack parada ou com falha
resolve novamente a declaração de infraestrutura atual. O gerenciador local e o
nó receptor aplicam esse plano pelo mesmo caminho de provisionamento. Um
observador existente é reutilizado; sua primeira declaração não é um cache
permanente. Iniciar uma stack que já está em execução permanece idempotente e
não implanta alterações de configuração.

Uma imagem, variável de ambiente, montagem, comando ou verificação de
integridade nativa alterada passa pela reconciliação normal de especificação.
Apenas os contêineres afetados são recriados; serviços inalterados mantêm suas
identidades nativas. Volumes nomeados permanecem no lugar. Alterar a
configuração de banco de dados ou bucket invalida o resultado de prontidão
anterior mesmo que a especificação do contêiner esteja inalterada, e a
configuração obrigatória deve ser concluída com êxito novamente. A substituição
de contêiner pode interromper o serviço afetado: planeje essa interrupção e
verifique a compatibilidade de dados/esquema antes de aplicar uma declaração
alterada.

O candidato completo é resolvido antes de substituir a definição anterior.
Varreduras de integridade anteriores, reconciliação nativa e limpeza de
endpoints são drenadas primeiro. Provisionamento concorrente, parada,
atualização de propriedade ou handoff de backend não podem confirmar
silenciosamente uma operação conflitante para a mesma stack. Uma nova tentativa
com falha retém o observador e o estado desejado aceito para diagnóstico e nova
tentativa. Uma resolução inválida deixa a definição anterior intacta.

A remoção de uma declaração desvincula seu observador; ela **não** exclui esse
contêiner nem seus dados. A remoção explícita ainda exige o caminho normal e
revisado de parada para os recursos pertencentes à stack. A atualização de
propriedade apenas para monitoramento também permanece separada: ela não pode
alterar a especificação de um contêiner retido.

Execute `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
em `apps/omnitron` após a compilação para exercitar a reconfiguração nativa, a
nova tentativa idempotente e a parada/inicialização revisada com um marcador de
volume retido. O fixture usa dois contêineres isolados a partir da imagem em
cache `alpine:3.24`, não publica portas e remove apenas seus próprios contêineres
e volume temporário após a verificação.

### Um contêiner que você parou volta a iniciar {#a-container-you-stopped-comes-back}

Esta é a ramificação que os operadores encontram primeiro e é fácil confundi-la
com outra coisa. **Um serviço declarado que não está em execução é iniciado
novamente dentro de um ciclo** — até 30 segundos depois de você tê-lo parado,
`docker stop` parece ter sido desfeito. O daemon registra
`Service not running — auto-restarting`.

Vale saber disso antes de tentar reproduzir uma indisponibilidade na
infraestrutura: `docker stop sample-dev-redis` dura apenas até o próximo ciclo de
reconciliação, em vez de manter o serviço parado. O `RestartCount` do próprio
contêiner permanece `0` — não foi o Docker que fez isso — enquanto `StartedAt`
avança, que é como você diferencia isso de uma política de reinicialização do
Docker. Para manter um serviço parado, pare-o por meio de `omnitron infra down`
(que é uma intenção declarada, não um desvio que o reconciliador corrige), ou
execute um contêiner descartável que o daemon não gerencia.

### Quando ele para de tentar {#when-it-stops-trying}

Uma reinicialização com falha entra em backoff exponencial: 30 segundos,
dobrando até um teto de 15 minutos. A recuperação de um contêiner em execução
**unhealthy** usa o mesmo atraso e contabiliza cada tentativa de recriação,
incluindo uma criação bem-sucedida cujo novo contêiner não se tornou saudável.
`starting`, integridade desconhecida e uma chamada de criação bem-sucedida não
estabelecem recuperação. Um contêiner em execução observado como `healthy` (ou
que não declara sonda nativa), sem falha na configuração obrigatória, zera o
atraso. O backoff permanece visível no log de diagnóstico do daemon.

A recuperação de contêineres não saudáveis exige tudo o que segue:

- Sondas Docker distintas, concluídas e com falha para o mesmo ID completo de
  contêiner e `StartedAt`; reler um mesmo resultado em cache não conta como
  outra falha.
- Pelo menos 60 segundos desde a primeira observação válida dessa encarnação
  não saudável, com uma nova falha no prazo ou após ele.
- Uma última sonda com no máximo 60 segundos de idade, não datada no futuro nem
  antes do início atual do contêiner. Evidência nativa ausente ou inválida
  mantém o contêiner no lugar e registra por que a recuperação está aguardando.
- Um atraso de nova tentativa expirado e uma inspeção nativa recente
  imediatamente antes da remoção. Um contêiner recuperado, reiniciado ou
  substituído cancela essa decisão.

O estado `restarting` do próprio Docker fica a cargo de sua política nativa de
reinicialização. A recuperação automática de integridade e o provisionamento
normal usam o mesmo bloqueio de mutação por contêiner, e ambos são drenados
antes que a propriedade de monitoramento seja transferida. Apenas o ID nativo
exato com rótulos de alocação do Omnitron correspondentes pode ser removido. A
saída do comando da sonda é excluída de `healthCheck`; os metadados contêm
apenas o horário de conclusão e o código de saída, de modo que a saída do
comando não pode vazar por meio desse campo de diagnóstico.

O handoff de backend retém evidências de falha nativa e atrasos de nova
tentativa. Importar um snapshot mais antigo inicia uma nova janela de
confirmação: contagens históricas de consultas não podem comprovar falhas
distintas. Um rollback para um backend mais antigo restaura a política de
recuperação daquela versão; ele não retém as garantias de segurança mais novas.

Para verificar os carimbos de data/hora reais das sondas do Docker e o tempo de
tolerância decorrido, execute `node test/runtime/native-health-recovery.mjs dist`
em `apps/omnitron` após a compilação. Ele usa uma imagem `alpine:3.24` em cache
em um contêiner descartável com 0,25 CPU, 32 MiB de memória, sem rede, portas ou
volumes. Ele observa falhas e recuperações reais por pelo menos 60 segundos e,
em seguida, remove apenas seu próprio contêiner.

## Limpeza de endpoints fantasmas {#phantom-endpoint-janitor}

Aplicações que travam ou são removidas deixam injeções de ambiente obsoletas
no armazenamento de estado. O processo de limpeza de fantasmas faz a varredura
delas:

- Endpoints referenciados apenas por aplicações removidas → marcados como
  fantasmas.
- Endpoints fantasmas mais antigos que a janela de retenção são descartados do
  armazenamento de estado.
- Os contêineres Docker subjacentes não são removidos a menos que isso seja
  solicitado explicitamente (o operador pode querer manter os dados).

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

A string antes de `:` é o nome lógico usado nos templates; o `{ secret: 'X' }`
refere-se a uma chave no armazenamento criptografado de segredos do daemon
(`omnitron secret set X ...`). Os segredos são resolvidos **no momento da
injeção** — nunca gravados em disco.

## Verificações de integridade por serviço {#health-checks-per-service}

Uma verificação de integridade é um único par discriminado `{ type, target }`,
e não um conjunto de blocos de sonda aninhados:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: { port: string; method: string; path?: string; auth?: {...} };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Quatro tipos de sonda — `http`, `tcp`, `command` e `jsonrpc` (o último para
daemons de blockchain). A barreira de infraestrutura usa esses tipos para decidir
quando liberar a barreira de inicialização para aplicações dependentes.

## Integração com gateway de API {#api-gateway-integration}

Quando `gateway` está configurado (predefinido ou personalizado), o Omnitron
materializa uma configuração do OpenResty a partir do seu `configDir` somada a
mapas de upstream gerados automaticamente. O `gateway-generator.ts` faz isso.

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

Isso significa que o processo da sua aplicação pode mudar de porta sem que a
configuração nginx escrita pelo operador precise ser alterada — o mapa de upstream
gerado sempre aponta para a localização atual.

## Superfície da CLI {#cli-surface}

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona toda a infraestrutura |
| `omnitron infra down` | Para e remove contêineres autônomos próprios pelos seus IDs Docker observados. Seus volumes são mantidos. A flag legada `--volumes` retorna um erro. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventário do host local ou os contêineres observados e a configuração da stack selecionada |
| `omnitron infra logs [service] [-f] [-n N]` | Acompanha os logs do contêiner |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL da stack local ou executa SQL uma única vez. O comando retorna o código de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis da stack local ou executa um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--dry-run]` | Resolve e executa scripts de migração de pacotes do workspace em ordem de dependência. Use `--dry-run` para inspecionar os pacotes. |
| `omnitron infra reset --yes` | Recria contêineres autônomos próprios e reutiliza seus volumes existentes. |

Quando várias stacks têm o mesmo serviço em um host, selecione explicitamente a stack proprietária. A CLI faz a correspondência dos rótulos de projeto e stack e abre o contêiner inspecionado pelo ID. Um banco de dados de aplicação com escopo ausente encerra o comando com um erro. Para uma stack remota, abra um terminal no respectivo nó e execute o comando lá.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referência completa: [CLI / Infraestrutura](./cli.md#infrastructure).

## Modos de falha {#failure-modes}

| Sintoma | Causa | Solução |
| ------- | ----- | ------- |
| Aplicação travada em "waiting for infrastructure" | Serviço crítico não saudável ou com tempo limite excedido | Use `omnitron infra status` para verificar; aumente `startupTimeout` |
| `omnitron infra up` relata colisão de porta | Duas stacks competindo pela mesma porta | Use `portOffsets` nas configurações da stack |
| O reconciliador continua recriando um contêiner | A imagem mudou, mas o cache está obsoleto | Execute `docker pull` ou `omnitron infra reset` |
| Variáveis de ambiente fantasma na aplicação | Declaração de serviço antiga não limpa | O coletor de fantasmas cuida disso automaticamente; execute novamente após a janela de retenção |
| A verificação de saúde passa, mas a aplicação não consegue se conectar | Firewall de rede ou incompatibilidade de rede Docker | Verifique se o contêiner está na rede correta; confira `omnitron infra logs <service>` |

## Antipadrões {#anti-patterns}

- **Codificar `DATABASE_URL` diretamente no código da aplicação.** O objetivo principal do
  subsistema é injetá-la. Leia `process.env.DATABASE_URL`.
- **Omitir `critical: true` em serviços essenciais.** Sem isso,
  a aplicação inicia antes de o banco de dados estar pronto e falha
  abruptamente. O padrão é `true`; mantenha-o.
- **Compartilhar uma instância `redis` entre dev e staging sem deslocamentos de banco (DB offsets).** Os espaços de chaves colidem. Use `portOffsets` e
  `redisDbOffset`.
- **Usar a redefinição de contêiner para limpar um banco de dados.** A redefinição mantém volumes nomeados. Use o procedimento de manutenção revisado do próprio banco de dados para alterar seu conteúdo.
- **Incorporar segredos como literais em templates de variáveis de ambiente.** Use o
  template `${secret:X}`; o daemon descriptografa no momento da injeção.
- **Escrever Docker Compose à mão sem usar o resolvedor.**
  Divergências em relação a `omnitron.config.ts` causam ciclos repetitivos de recriação no reconciliador.

## Prontidão antes do provisionamento {#readiness-before-provisioning}

Use `omnitron stack diagnose <project> <stack>` ou **Stacks → Diagnose** antes de
iniciar um ambiente. Trata-se de uma observação, não de uma execução em modo dry-run de
hooks da aplicação. O comando resolve o plano de infraestrutura local usando o mesmo
resolvedor do provisionamento, sem reservar portas nem registrar um novo proprietário.

Requisitos de banco de dados e buckets inferidos automaticamente sobrevivem a substituições explícitas de portas
ou credenciais. Declarações conflitantes para o mesmo contêiner recusam
o plano em vez de escolher silenciosamente a especificação da primeira aplicação.
Uma predefinição de serviço inválida falha na resolução em vez de recorrer a um plano
legado diferente. Veja [Relatórios de prontidão no Console](./console.md#stacks) para cobertura e
[Códigos de saída da CLI](./cli.md#stack-management) para automação.

## Veja também {#see-also}

- [Configuração](./configuration.md) — onde `infrastructure: { ... }` reside
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referência de serviços](./services-reference.md) — métodos de `OmnitronInfra`
- [Arquitetura](./architecture.md#infrastructure-subsystem) — onde isso se encaixa
