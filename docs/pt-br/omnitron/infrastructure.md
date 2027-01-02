---
sidebar_position: 8
id: "pt-br/omnitron/infrastructure"
slug: "/pt-br/docs/omnitron/infrastructure"
title: "Infraestrutura"
description: "Provisionamento declarativo de Postgres / Redis / S3 / contêineres personalizados."
locale: "pt-br"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "57c167dc2c131654"
---

# Infraestrutura {#infrastructure}

O Omnitron trata a infraestrutura como **dependências declarativas das suas aplicações**. Uma aplicação declara o que precisa (um banco de dados Postgres, uma instância do Redis, um daemon de blockchain personalizado, qualquer coisa). A stack proprietária provisiona os serviços ausentes, resolve os parâmetros de conexão e os injeta na inicialização da aplicação. Uma alocação de nó ou uma stack gerenciada externamente usa configurações de conexão explícitas sem provisionar outra cópia desses serviços.

Use o [workspace de topologia](./topology.md) para inspecionar posicionamentos e vinculações. O reparo entre nós, o posicionamento ciente de recursos e a recuperação de dados seguem o [design do plano de controle](./resilient-control-plane.md); provisionar um contêiner por si só não implementa essas garantias.

Verificado em `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — serviço orquestrador
- `service-resolver.ts` — escolhe o provedor correto por stack
- `container-runtime.ts` — provedor Docker
- `stack-infra-manager.ts` — ciclo de vida por stack
- `server-registry.ts` — registro de conexões bare-metal
- `config-normalizer.ts` — validação de schema
- `host-ingress.service.ts` — ciclo de vida de ingresso compartilhado do host
- `host-ingress-config.ts` — configuração do gateway do host
- `infrastructure-gate.ts` — barreira de prontidão (bloqueia a inicialização da aplicação até que as dependências estejam saudáveis)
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

A camada de ecossistema diz "executamos o Postgres na porta 5432 com estes bancos de dados"; a camada de aplicação diz "preciso de acesso ao banco de dados `main` com estas variáveis de ambiente". O resolvedor conecta as duas partes.

## Propriedade da infraestrutura {#infrastructure-ownership}

A descoberta de dependências responde do que uma aplicação precisa. Ela não concede a todos os nós permissão para provisionar essa dependência ou executar suas migrações. O campo `infrastructureOwnership` de uma stack declara essa responsabilidade:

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

O controlador continua responsável pela infraestrutura da stack de origem. Reiniciar sua alocação de nó não deve reinterpretar os requisitos da aplicação como novos contêineres `sample/deployed`, substituir endpoints padrão de banco de dados/Redis nem reexecutar migrações. A alocação gerada retém a configuração resolvida da aplicação e sua vinculação explícita de origem. Isso rege os estágios de provisionamento e migração do Omnitron; os hooks de inicialização pertencentes à aplicação ainda seguem a própria configuração da aplicação e devem respeitar a mesma política de propriedade.

Modos sem propriedade aplicam-se apenas a alocações de aplicações locais, não à stack remota/de cluster do controlador. Eles rejeitam declarações de infraestrutura no nível da stack e `serviceOverrides`, e ignoram padrões de ecossistema pertencentes a outras stacks; forneça as conexões da aplicação explicitamente. Uma stack proprietária ainda pode usar substituições externas por serviço quando apenas algumas dependências são externas. Os diagnósticos de propriedade distinguem esses casos de um daemon Docker indisponível. A prontidão externa permanece **desconhecida** até que a acessibilidade do endpoint, as credenciais e o schema sejam verificados por checagens apropriadas; pular o provisionamento não é prova de que um banco de dados esteja pronto.

Uma atualização de propriedade pode liberar monitores em processo obsoletos quando uma stack deixa de ser proprietária. Ela não interrompe nem remove contêineres, não altera volumes nem executa migrações. Uma alocação legada com `managedOrigin` mas sem modo de propriedade explícito falha de forma fechada até ser migrada. Uma configuração gerada mais antiga sem vinculação não pode ser identificada pelo seu nome; ela precisa de uma vinculação de origem auditada e de um runtime compatível. O novo gerador não corrige retroativamente nós em execução.

Uma parada para manutenção com `--keep-infrastructure` também retém uma política durável de preservação. A inicialização revisada com preservação verifica novamente os recursos nativos existentes sem provisionar nem reexecutar a configuração inicial e as migrações. Inicializações simples e inicialização automática não podem contornar essa política. Siga a [revisão de inicialização com preservação](./cli.md#restart-with-preserved-infrastructure) ao retomar o release retido; escolha a reconciliação revisada separadamente apenas quando essas alterações forem intencionais.

## A prontidão inclui a configuração obrigatória do serviço {#readiness-includes-required-service-setup}

Um contêiner em execução, uma sonda de integridade nativa bem-sucedida e a configuração do serviço concluída são fatos distintos. O Omnitron retém todos os três. Um preset com `postProvision` deve terminar com sucesso antes que a infraestrutura fique pronta. A criação de bancos de dados e extensões obrigatórias do PostgreSQL, bem como a criação de buckets do MinIO com acesso anônimo desabilitado, fazem parte da configuração obrigatória. O sucesso parcial não permite que a stack reporte prontidão; o diagnóstico identifica a declaração que falhou.

Use `omnitron infra status --stack <project>/<stack>` ou `omnitron stack status <project> <stack>` para ver o estado da configuração e o motivo. O Console exibe as mesmas evidências em Containers e na infraestrutura da stack. A coluna de integridade do Docker continua mostrando o resultado da sonda nativa; ela pode indicar `healthy` ao lado de uma configuração que falhou. `pending` significa que a configuração não foi concluída, `ready` confirma a conclusão para a geração de contêiner observada e `failed` inclui o motivo. Uma observação de configuração ausente **não é verificada**; um daemon mais antigo ou uma listagem apenas nativa não pode comprovar que a configuração teve sucesso. Quando o daemon local está indisponível, o `infra status` sem escopo rotula os dados apenas nativos.

Sem `--stack`, o inventário abrange esta máquina. Com `--stack example/dev`, o controlador resolve o projeto público e a stack e, em seguida, seleciona os contêineres locais pelos rótulos de propriedade registrados. Para uma stack remota ou de cluster, a resposta vem de seus nós. Um nó que reporta zero serviços é identificado separadamente de um que não reportou seu inventário. A cobertura incompleta por nó retorna um código de saída diferente de zero e preserva as linhas dos nós que responderam. Se o controlador não conseguir resolver a stack solicitada, o comando reporta a falha.

Uma configuração com falha é repetida com backoff limitado enquanto a integridade nativa permitir. Isso não reinicia um contêiner que está saudável. Uma nova identidade de contêiner, um horário de reinicialização ou declarações de configuração alteradas invalidam a confirmação anterior. A transferência entre backends preserva as observações; a sondagem nativa não pode apagar uma configuração que falhou. Um backend mais antigo não aplica esses novos diagnósticos de configuração após um rollback.

Hooks de presets personalizados devem ser idempotentes e lançar um erro em qualquer falha de etapa obrigatória. As extensões do PostgreSQL devem existir na imagem selecionada. Novas tentativas de configuração do MinIO restauram `anonymous=none` mesmo para um bucket criado por uma configuração mais antiga. Erros de configuração usam diagnósticos do Titan e ocultam credenciais de serviço conhecidas antes de limitar o texto. Um resultado de prontidão da infraestrutura não atesta migrações de schema da aplicação, serviços externos ou integridade ponta a ponta da aplicação; esses itens possuem verificações separadas.

A verificação de regressão nativa `node test/runtime/preset-readiness.mjs dist` (a partir de `apps/omnitron` após o build) requer imagens em cache dos presets PostgreSQL e MinIO. Ela cria apenas contêineres privados sem rede ou portas publicadas, com CPU/memória limitadas e dados em memória, removendo esses mesmos contêineres em seguida.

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

- **Atalho de preset** — `{ preset: 'postgres', config?: {...} }`. O registro de presets expande isso para um `IServiceRequirement` completo.
- **Requisito completo** — objeto `IServiceRequirement` direto para serviços personalizados.

### Presets integrados {#built-in-presets}

| Preset | Tipo | Portas padrão | Observações |
| ------ | ---- | ------------- | ----------- |
| `postgres` | banco de dados | `5432` | Extensões, bancos de dados e versão configuráveis |
| `redis` | cache | `6379` | Política maxmemory configurável |
| `minio` | armazenamento | `9000` (API), `9001` (console) | Buckets, cota, público/privado |
| `openresty` | gateway | `8080` | Monta `configDir`, Lua com hot-reload |
| `tor` | daemon | configurável | Suporte a hidden service |

Os presets são versionados: atualizar a versão do omnitron pode alterar os padrões dos presets, mas cada projeto fixa sua própria configuração de ecossistema.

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

Ainda funciona para compatibilidade retroativa, mas o mapa unificado `services: { ... }` é o formato canônico daqui em diante.

## Camada de aplicação — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

No arquivo `config/default.json` de cada aplicação:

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

O resolvedor mescla isso com a declaração no nível do ecossistema e produz a injeção de variáveis de ambiente por aplicação.

### Booleanos abreviados {#shorthand-booleans}

| Declaração | Efeito |
| ---------- | ------ |
| `"database": true` | Cria automaticamente um banco de dados para esta aplicação no Postgres compartilhado; injeta `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Dica de dialeto (a arquitetura de presets suporta alternativas; hoje apenas `postgres` vem integrado) |
| `"redis": true` | Atribui automaticamente um índice de DB do Redis no contêiner Redis compartilhado; injeta `REDIS_URL` |
| `"s3": true` | Bucket padrão no MinIO compartilhado (construído a partir do Dockerfile do MinIO incluído, a menos que seja fixado via `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket nomeado com cota |

`database.dedicated` e `redis.dedicated` existem na interface TypeScript para compatibilidade futura, mas **não são lidos** pelo resolvedor — toda aplicação em uma stack compartilha um contêiner PostgreSQL (bancos de dados separados) e um contêiner Redis (índices de DB separados). Use uma stack separada ou um host `serviceOverrides.external` explícito quando uma aplicação precisar de um servidor isolado.

### Infraestrutura personalizada {#custom-infrastructure}

Para aplicações que precisam de infraestrutura além dos presets, declare um `IServiceRequirement` completo em `infrastructure: { <name>: {...} }`.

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

A aplicação recebe um valor literal `SEARCH_URL=http://localhost:9200` e `SEARCH_API_KEY=<decrypted value>` na inicialização.

### Modos de rede {#network-modes}

`networkMode` permite que uma declaração faça o provisionamento de forma diferente por ambiente:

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

Defina `networkMode` no nível da stack ou via variável de ambiente; o resolvedor escolhe a variante correspondente.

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

A **barreira de infraestrutura** (`infrastructure-gate.ts`) bloqueia a inicialização da aplicação até que todo serviço com `critical: true` esteja saudável. Serviços não críticos são melhor esforço.

## Substituições no nível da stack {#stack-level-overrides}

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — desabilita o provisionamento e aponta para um servidor existente.
- `docker: { ... }` — substitui a configuração do Docker.
- `bareMetal: { ... }` — substitui a configuração bare-metal.
- `startupTimeout?: number` — substitui o prazo limite de prontidão na inicialização (ms).
- `disabled: true` — ignora este serviço completamente para esta stack.

As substituições também podem ter escopo por aplicação usando chaves `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provedor Docker {#docker-provider}

O Docker é o padrão para stacks `dev` / `test`. O provedor:

1. Baixa a imagem (se não estiver disponível localmente).
2. Cria a rede de contêineres caso ela não exista.
3. Inicia o contêiner com as portas / volumes / variáveis de ambiente declarados.
4. Consulta o healthcheck do Docker até ficar saudável (ou atingir `startupTimeout`).
5. Reporta `ContainerState` ao resolvedor.

O ciclo de vida dos contêineres é reconciliado — o provedor verifica
periodicamente se os serviços declarados correspondem aos contêineres em execução.
Contêineres com desvio são reiniciados; contêineres órfãos são removidos.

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
e as variáveis de ambiente do contêiner ficam em `environment` (e não `env`). Não há
campo `privileged` / `capabilities`.

### Limites de recursos do contêiner {#container-resource-limits}

`docker.resources` aplica-se a contêineres de serviço e aplicações Docker por meio
do mesmo alocador:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Os tamanhos de memória usam as unidades binárias do Docker. Um limite ou reserva
positiva de RAM deve ser de pelo menos 6 MiB; uma reserva não pode exceder um limite
rígido diferente de zero. A reserva é uma meta flexível, não um teto rígido. Memória
ou CPU igual a zero elimina esse limite; isso não configura swap. Os valores de CPU
devem ser finitos, não negativos e exatamente representáveis em nano CPUs. Um tamanho
de memória compartilhada igual a zero seleciona o padrão do Docker. Quando presente,
`docker.shmSize` de nível superior sobrescreve `docker.resources.shmSize`.

A validação é executada antes da criação de redes, volumes ou contêineres. Após a criação,
o Omnitron verifica o `HostConfig` real do Docker, incluindo sobrescritas de cota de CPU;
um rótulo da especificação desejada por si só não comprova que os limites estão sendo aplicados. A mesma
observação participa da reconciliação de infraestrutura e da adoção de handoff.

**Implantações existentes:** versões anteriores podiam reter declarações de recursos
sem repassá-las ao Docker. A reconciliação agora reporta esses contêineres como
exigindo recriação, incluindo serviços com estado. Inspecione o plano, os volumes
nomeados, as fixações de imagem e os limites reais antes de uma janela de manutenção. Um
handoff de backend deve rejeitar infraestrutura incompatível em vez de aceitá-la silenciosamente;
IDs de contêineres substitutos são esperados quando a recriação é necessária. Os volumes
nomeados existentes são reutilizados, mas a substituição do contêiner interrompe o serviço.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Volumes nomeados são criados sob demanda e sobrevivem a reinicializações
do contêiner. Bind mounts leem diretamente dos caminhos do host.

## Provedor bare-metal {#bare-metal-provider}

Para stacks `prod` (ou onde você não quiser usar Docker), declare
dicas de provisionamento bare-metal. Elas informam ao Omnitron como
instalar / localizar / validar o serviço no host de destino:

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

Para um host externo que você não gerencia, prefira um
`serviceOverride` de stack com `external: { host, ports }` (veja abaixo) —
isso desativa o provisionamento e apenas conecta a comunicação.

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

Não há camada de descoberta de serviços aqui (nenhum provedor `consul` / `k8s`) —
a configuração bare-metal descreve a instalação + o layout em disco.
Endpoints externos ativos são conectados via `serviceOverrides.external`.

### Rastreando pacotes do host {#tracking-host-packages}

Declare as dependências do host sob a variante bare-metal que as consome. Por exemplo, um serviço que usa um proxy Tor do sistema pode acompanhar a versão estável da distribuição do host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

O repositório HTTPS opcional seleciona seu canal binário `<VERSION_CODENAME>/main`. Configure-o no nó com uma chave `Signed-By` com escopo definido. Sem um repositório, a política APT do host seleciona o candidato. Uma dependência systemd como `Requires=tor@default.service` ordena os serviços e não impõe restrição de versão de pacote.

`omnitron infra inspect <project>/<stack>` lê os índices locais e reporta versões instaladas e candidatas, bloqueios (holds) de pacotes e divergências de origem. Os administradores podem consultar as mesmas evidências em **Stacks → Diagnose → Inspect hosts** no Console. O provisionamento de stack atualiza as listas de pacotes em um diretório de estado APT privado sem privilégios com permissão `0700` antes de resolver as versões. A pré-visualização lista quaisquer novas dependências transitivas. O provisionamento verifica a seleção novamente e recusa remoções, downgrades, alterações em outros pacotes instalados ou um conjunto de dependências alterado. Scripts de mantenedores de pacotes podem reiniciar serviços, portanto revise uma atualização em produção durante uma janela de manutenção. As verificações de pacotes são executadas na inspeção e no provisionamento. Configure manutenção agendada de patches no host quando precisar de atualizações entre implantações.

Para serviços bare-metal distribuídos como arquivos compactados verificados em vez de pacotes da distribuição, declare `binaryRelease` (`name`, `version`, `executables` e `archives[arch]` por arquitetura com `url`, `sha256` e `directory` opcional). O provisionamento verifica o resumo criptográfico (digest) do arquivo e extrai os executáveis em `/opt/omnitron/binaries/<name>/<version>` usando o verificador Python 3.9+ do host.

O preset `tor` do Docker possui um ciclo de vida de pacote separado. Seu entrypoint Alpine 3.24 resolve o Tor a partir do branch estável na inicialização, inclusive quando o contêiner já possui um pacote instalado. Os processos em execução mantêm seus binários atuais até serem reiniciados. Inspecione o proxy do sistema e o gateway onion de forma independente.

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
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` exibem isso.

A saúde representa uma sonda atual do Docker apenas enquanto o contêiner está `running`. Um contêiner
parado, pausado ou reiniciando reporta seu status de ciclo de vida e `health: none`;
a sonda salva pelo Docker de uma execução anterior não é reutilizada como veredito atual.
`startedAt` e `healthCheck` (`{ completedAt, exitCode }`) são preenchidos em
`IStackInfraStatus['services'][name]` somente quando o contêiner está `running`,
`exitCode` é um inteiro seguro e a comparação com precisão de nanossegundos confirma
`completedAt >= startedAt` — sondas de uma encarnação anterior do contêiner são
descartadas mesmo dentro do mesmo milissegundo. `healthCheck` é metadado de diagnóstico
para a última sonda nativa concluída (distinto do agregado `health`, e pode
se repetir entre consultas enquanto nenhuma sonda mais nova tiver sido concluída). A admissão
de preservação e o `doctor` (`infra.health-probe`) exigem sondas nativas recentes:
a string agregada `healthy` do Docker não é mais suficiente se a última sonda concluída
para o `(containerId, startedAt)` atual estiver ausente, obsoleta (mais antiga que
60 segundos por padrão ou `interval + timeout`) ou com falha (`exitCode !== 0` ou
`failingStreak > 0`); o preflight de preservação bloqueia com `probe-unverified`.
Falhas de saída, OOM kills e seus motivos permanecem disponíveis em `error`. A mesma
leitura alimenta a CLI, o Console (**Not ready**) e a topologia.

Após a reinicialização de um daemon Docker local, contêineres retidos com política `always`/`unless-stopped`
que saíram com código `255` são recuperados automaticamente quando um irmão é reiniciado
em até dois minutos, e um gateway de checkout recarregado verifica suas árvores montadas
e bytes Lua em relação aos workers substitutos (use `omnitron stack revalidate --checkout-restart`
ou `xec update revalidate` para fazer a ponte com backends mais antigos).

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
nó receptor aplicam esse plano pelo mesmo caminho de provisionamento. Um
observador existente é reutilizado; sua primeira declaração não é um cache
permanente. Iniciar uma stack já em execução permanece idempotente e não implanta
alterações de configuração.

Uma imagem, ambiente, montagem, comando ou verificação de integridade nativa
alterados passam pela reconciliação normal de especificação. Apenas os
contêineres afetados são recriados; os serviços inalterados mantêm suas
identidades nativas. Os volumes nomeados permanecem no lugar. Alterar a
configuração de banco de dados ou bucket invalida o resultado de prontidão
anterior mesmo que a especificação do contêiner esteja inalterada, e a
configuração obrigatória deve ter sucesso novamente. A substituição de contêiner
pode interromper o serviço afetado: planeje essa interrupção e verifique a
compatibilidade de dados/esquema antes de aplicar uma declaração alterada.

O candidato completo é resolvido antes de substituir a definição anterior.
Varreduras de integridade anteriores, reconciliação nativa e limpeza de endpoints
drenam primeiro. Provisionamento concorrente, parada, atualização de propriedade
ou transferência de backend não podem confirmar silenciosamente uma operação
conflitante para a mesma stack. Uma nova tentativa com falha retém o observador e
o estado desejado aceito para diagnóstico e nova tentativa. Uma resolução
inválida deixa a definição anterior intacta.

A remoção de uma declaração desvincula seu observador; isso **não** exclui
aquele contêiner nem seus dados. A remoção explícita ainda requer o caminho comum
e revisado de parada para os recursos pertencentes à stack. A atualização de
propriedade apenas para monitoramento também permanece separada: ela não pode
alterar a especificação de um contêiner retido.

Execute `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
em `apps/omnitron` após compilar para exercitar a reconfiguração nativa, a nova
tentativa idempotente e a parada/início revisados com uma sentinela de volume
retido. A fixture usa dois contêineres isolados a partir de `alpine:3.24` em
cache, não publica portas e remove apenas seus próprios contêineres e o volume
temporário após a verificação.

### Um contêiner que você parou volta a rodar {#a-container-you-stopped-comes-back}

Este é o comportamento que os operadores encontram primeiro e que é fácil
confundir com outra coisa. **Um serviço declarado que não esteja em execução é
iniciado novamente dentro de um ciclo** — até 30 segundos após você tê-lo
parado, `docker stop` parece ter sido desfeito. O daemon registra
`Service not running — auto-restarting`.

Vale a pena saber disso antes de tentar reproduzir uma indisponibilidade na
infraestrutura: `docker stop sample-dev-redis` dura apenas até o próximo ciclo de
reconciliação, em vez de manter o serviço parado. O próprio `RestartCount` do
contêiner permanece `0` — não foi o Docker que fez isso — enquanto `StartedAt`
muda, que é como você diferencia isso de uma política de reinício do Docker. Para
manter um serviço parado, pare-o por meio de `omnitron infra down` (que é uma
intenção declarada, não um desvio que o reconciliador corrige), ou execute um
contêiner descartável que o daemon não gerencia.

### Quando ele para de tentar {#when-it-stops-trying}

Uma reinicialização com falha entra em backoff exponencial: 30 segundos,
dobrando até um teto de 15 minutos. A recuperação de um contêiner em execução
**não íntegro** (`unhealthy`) usa o mesmo atraso e conta cada tentativa de
recriação, incluindo uma criação bem-sucedida cujo novo contêiner não se tornou
íntegro. `starting`, integridade desconhecida e uma chamada de criação
bem-sucedida não estabelecem recuperação. Um contêiner em execução observado como
`healthy` (ou que não declare sonda nativa), sem configuração obrigatória com
falha, limpa o atraso. O backoff permanece visível no log de diagnóstico do
daemon.

A recuperação de integridade requer todos os seguintes itens:

- Sondas Docker distintas, concluídas e com falha para o mesmo ID completo de
  contêiner e `StartedAt`; reler um resultado em cache não conta como outra
  falha.
- Pelo menos 60 segundos desde a primeira observação válida daquela encarnação
  não íntegra, com uma nova falha no prazo ou após ele.
- Uma última sonda com no máximo 60 segundos de idade, não datada no futuro nem
  antes do início atual do contêiner. Evidência nativa ausente ou inválida deixa
  o contêiner no lugar e registra por que a recuperação está aguardando.
- Um atraso de nova tentativa expirado e uma inspeção nativa recente
  imediatamente antes da remoção. Um contêiner recuperado, reiniciado ou
  substituído cancela essa decisão.

O próprio estado `restarting` do Docker fica a cargo de sua política nativa de
reinício. A recuperação automática de integridade e o provisionamento comum usam a
mesma trava de mutação por contêiner, e ambos drenam antes que a propriedade de
monitoramento seja transferida. Apenas o ID nativo exato com os rótulos de
alocação do Omnitron correspondentes pode ser removido. A saída do comando da
sonda é excluída de `healthCheck`; os metadados contêm apenas o horário de
conclusão e o código de saída, de modo que a saída do comando não possa vazar
por esse campo de diagnóstico.

A transferência de backend retém evidências nativas de falha e atrasos de nova
tentativa. Importar um snapshot mais antigo inicia uma nova janela de
confirmação: contagens históricas de sondagem não podem provar falhas distintas.
Um rollback para um backend mais antigo restaura a política de recuperação
daquela versão; ele não retém as garantias de segurança mais recentes.

Para verificar os timestamps reais das sondas do Docker e o tempo de carência
decorrido, execute `node test/runtime/native-health-recovery.mjs dist` em
`apps/omnitron` após compilar. Ele usa uma imagem `alpine:3.24` em cache em um
contêiner descartável com 0,25 CPU, 32 MiB de memória, sem rede, portas ou
volumes. Ele observa falha e recuperação reais por pelo menos 60 segundos e, em
seguida, remove apenas seu próprio contêiner.

## Limpeza de endpoints fantasmas {#phantom-endpoint-janitor}

Aplicações que travam ou são removidas deixam para trás injeções de variáveis de
ambiente obsoletas no armazenamento de estado. O coletor de fantasmas varre
esses itens:

- Endpoints referenciados apenas por aplicações removidas → marcados como
  fantasmas.
- Endpoints fantasmas mais antigos que a janela de retenção são descartados do
  armazenamento de estado.
- Os contêineres Docker subjacentes não são removidos a menos que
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

A string antes de `:` é o nome lógico usado nos templates; o
`{ secret: 'X' }` refere-se a uma chave no armazenamento criptografado de
segredos do daemon (`omnitron secret set X ...`). Os segredos são resolvidos
**no momento da injeção** — nunca gravados em disco.

## Verificações de integridade por serviço {#health-checks-per-service}

Uma verificação de integridade é um único par discriminado `{ type, target }`,
não um conjunto de blocos de sonda aninhados:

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
JSON-RPC 2.0 e nós RPC). O portão de infraestrutura usa essas sondas para
decidir quando abrir o portão de inicialização para aplicações dependentes.

### Sondas JSON-RPC limitadas e contas privadas de sonda {#bounded-jsonrpc-probes}

As verificações de integridade JSON-RPC mantêm seu comando `CMD-SHELL` existente
e `containerSpecHash`, a menos que você opte por `boundedProbe: true` (um
`docker.healthCheck` explícito sempre tem precedência). Alternar `boundedProbe`
altera a verificação de integridade imutável do Docker e exige a substituição
revisada do contêiner em ambas as direções (`--infrastructure preserve` recusa
incompatibilidades de especificação):

- **Timeouts orçados e flags seguras de `curl`:** Exige `timeout >= 2ms`
  externo do Docker (padrão `'10s'`). O Omnitron reserva o tempo total de
  transferência em 80% do timeout do Docker e o timeout de conexão em metade
  disso até `2s` (mín. `1ms`; por exemplo, `10s` → `2s` de conexão, `8s` de
  `--max-time`) e executa `curl -q -sf --globoff --noproxy '*'` (desativando
  `.curlrc`, proxies e globbing de URL). Sem `requireResult`, ele substitui o
  shell externo por `exec curl ... --output /dev/null`.
- **Validação estrita de JSON-RPC 2.0 (`requireResult: true`):** Exige
  `boundedProbe: true`, `curl` 8.4+ e `jq` dentro do contêiner. Limita o
  tamanho da resposta em `--max-filesize 65536` (64 KiB) e verifica saída `0`
  do curl, HTTP `200` e um único objeto JSON-RPC 2.0 (`jsonrpc == "2.0"`,
  `id == "health"`, sem campo `error`, `has("result")`, `.result != null` —
  `false` e `0` são válidos — e números finitos). A ausência de `jq` faz a
  sonda falhar; o corpo e os erros de análise são descartados para que a saída
  da sonda não possa vazar.
- **Credenciais de sonda provisionadas por cofre (`probeNetrcFile` / `probeNetrcAuth`):**
  Provisione ou rotacione credenciais com
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  que grava `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` em um
  diretório `0700`). Monte o **diretório pai** como somente leitura
  (`readonly: true`, nunca uma montagem direta de arquivo, que fixa o inode
  antigo entre rotações atômicas) em `docker.volumes`, depois defina
  `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` e omita `auth`
  inline. Daemons autenticados por cookie exigem um `command` ou
  `docker.healthCheck` personalizado.

## Integração com gateway de API {#api-gateway-integration}

Quando `gateway` está configurado (predefinição ou personalizado), o Omnitron
materializa uma configuração do OpenResty a partir do seu `configDir` mais
mapas de upstream gerados automaticamente (renderizados por `gateway-render.ts`
e `presets/gateway-openresty.ts`).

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

Isso significa que o processo da sua aplicação pode mudar de porta e a
configuração do nginx escrita pelo operador não muda — o mapa de upstream gerado
sempre aponta para a localização atual. Defina
`GATEWAY_UPSTREAM_TRANSPORT=unix` ao rotear para sockets de domínio Unix
locais; o Omnitron só abre regras condicionais de firewall TCP no host quando
upstreams TCP exigem isso.

## Ingress público gerenciado pelo host {#host-owned-public-ingress}

Para hosts Linux de produção multilocatário (multi-tenant), o `OmnitronInfra` mantém um único contêiner OpenResty público de forma independente das stacks de aplicação e das reinicializações do daemon. Ele carrega rótulos `omnitron.host-ingress.*` dedicados e omite deliberadamente `omnitron.managed`, além dos rótulos de projeto e stack, para que desmontagens de stack e execuções comuns de `infra down` nunca o selecionem. O estado e os snapshots privados e imutáveis de certificados ficam em `~/.omnitron/host-ingress` (faça backup com permissões restritivas); a publicação usa `--pull never` contra uma imagem fixada pelo digest `@sha256:...`, uma trava `flock` do Linux e limites restritos de contêiner (`1` worker, `1` CPU, `256 MiB` de RAM, `64` PIDs, `64 MiB` de tmpfs).

Configure o host uma única vez (as configurações são imutáveis após a configuração; o listener de controle faz bind apenas em `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` especifica `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` e `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` ou `{ "mode": "direct", "trustedCidrs": [] }`). Hosts HTTP desconhecidos e SNIs TLS desconhecidos são rejeitados.

As aplicações publicam rotas por meio de gerações compare-and-swap indexadas pela tupla completa de proprietário `(project, stack, app)` (`expectedGeneration: null` apenas na primeira publicação; upstreams são restritos aos literais `127.0.0.1` ou `::1`; `maxBodyBytes` tem padrão de `16 MiB`, com limites de `1–128 MiB`):

| Comando | Efeito |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status somente leitura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Verificação de admissão somente leitura (propriedade, portas reservadas, schema, correspondência de SAN/chave do certificado; relata `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging imutável + `nginx -t` real sem modificar `current` (`nativeConfigValidated: true`, retorna `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publicação atômica via symlink + confirmação de geração em loopback (suporta `preparedOwnerRevision` e `takeover` inicial de legado) |
| `omnitron --json infra ingress remove <manifest>` | Remove um proprietário `(project, stack, app)` mantendo os demais locatários intactos |
| `omnitron --json infra ingress restore <manifest>` | Reverte um proprietário para `fromGeneration` protegido por `expectedGeneration` + `expectedOwnerRevision` sem afetar outros locatários |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Reverte a transferência inicial de origem legada de sequência 1 antes que qualquer segundo locatário ingresse |
| `omnitron --json infra ingress recover` | Conclui ou reverte uma publicação interrompida ou um journal de takeover após uma falha |

Para colocar um locatário em manutenção durante uma implantação sem perturbar outros locatários, preserve seus domínios, TLS e `reservedPorts` e substitua seus locations por `[{ "path": "/", "deny": 503 }]` (responde `503`, `Retry-After: 60`, `Cache-Control: no-store`). Para a migração inicial a partir de uma origem em rede do host gerenciada pela aplicação, forneça um descritor `takeover` (`containerId`, `containerName`, `expectedLabels` e sondagem de `certificateSha256` DER folha fixado) no primeiro `validate`/`apply`; `stack start --infrastructure preserve --dry-run` rastreia o predecessor verificado em `retainedIngress`. Um `stack stop` completo agora pode concluir a remoção do projeto original depois que suas rotas forem retiradas, verificando a geração de atendimento posterior, o proxy de host ativo e a identidade do predecessor aposentado, enquanto bloqueia a recriação automática durante uma parada incompleta. Consulte [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-INGRESS.md).

## Raízes de armazenamento e reservas em lote {#storage-roots-and-batch-reservations}

Jobs de longa duração que expandem volumes locais ou armazenamento de objetos MinIO podem coordenar capacidade por meio de reservas SQLite gerenciadas pelo controlador em vez de disputar espaço livre em disco. Salve as identidades do sistema de arquivos locais à instância (`device` + `inode`) para imagens de VM, armazenamento de suporte (backing) e diretórios temporários (scratch) com `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (os valores iniciais podem ser semeados via `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` e `OMNITRON_STORAGE_SCRATCH_ROOT`, persistidos em `SavedDaemonConfig.storageRoots` e nunca expostos nas configurações RPC do daemon). Em um daemon mestre gerenciado com raízes de armazenamento virtual configuradas, essas mesmas raízes também ativam a [proteção de reserva de métricas do controlador](./observability.md#metric-persistence-and-confirmation).

Dois subcaminhos públicos expõem os auxiliares compartilhados de admissão e orçamento:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`, além dos tipos
  `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`,
  `StorageRecovery`) — reserva o
  crescimento de pico entre dispositivos compartilhados, limites por montagem e raízes de
  VM/backing/scratch (considerando crescimento de `2x` em `minio-data`), envia cada lote contra
  uma observação recente (`OmnitronInfra.observeStorage`, `reserveStorage`,
  `submitStorage`, `settleStorage`) e mantém tíquetes pendentes entre
  reinicializações do controlador. Passe `observedSettlement: true` em `StorageBatch` para
  exigir igualdade exata de tíquete em `submitStorage`/`settleStorage` e uma nova
  observação pós-escrita (`settleStorage({ ticket, outcome, snapshot })`)
  compatível com o proprietário e a topologia atuais antes de desbloquear a capacidade (se um controlador legado
  omitir `observedSettlement: true` na concessão retornada,
  `runStorageBatch` cancela a reserva não enviada e retorna
  `{ state: 'reconcile', batch }` em vez de recorrer a uma escrita
  desprotegida). Lotes versionados enviam `jobVersion` de 64 caracteres hexadecimais e `withdrawalDigest` em
  `reserveStorage` (exigindo `snapshot.readyDecline === true` quando
  `withdrawalDigest` está definido) e verificam `outstandingVersionDigest`,
  `withdrawalDigest` e `outstandingTopology` via `storageStatus` tanto após
  `reserveStorage` quanto após `submitStorage` antes de reivindicar/executar ou liquidar.
  Antes da preparação de reinicialização do runtime, retenção de rollback ou transferência de backend,
  o `OmnitronDaemon` chama `StorageAdmission.assertDrained()` e recusa a transferência
  enquanto qualquer retenção de armazenamento permanecer sem liquidação. Após uma resposta perdida, reconcilie via
  `OmnitronInfra.storageStatus` antes de liquidar ou enviar novamente.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — calcula a reserva por sistema de arquivos
  (1/64 da capacidade limitada entre 1 e 8 GiB) e a margem livre de escrita do MinIO (piso de 1% mais
  1 GiB para partes de tamanho desconhecido ou `2x` para partes de tamanho conhecido). No Console, **Containers →
  Check space** e `omnitron doctor --volumes-only` leem essas mesmas margens.

### Jobs de armazenamento confiáveis e journal local limitado {#trusted-storage-jobs}

Para agendadores confiáveis que precisam sobreviver a falhas de workers sem executar em duplicidade
ou liberar capacidade reservada prematuramente, combine `openStorageJournal` com
`bindStorageJob` (consulte
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/docs/storage-jobs.md)):

- **Fixação de política (`StorageJobPolicy`)**: fixa `project`, `stack`, `job`,
  `expectedOwner`, até `32` destinos `(service, role)` exclusivos (`role` em
  `'postgres-data' | 'postgres-wal' | 'minio-data'`, `containerId` de 64 caracteres hexadecimais,
  `startedAt`, `mount` absoluto, `maxBytes` positivo) e `maxScratchBytes`
  opcional. Qualquer fixação `'postgres-data'` exige uma fixação
  `'postgres-wal'` correspondente para o mesmo `service` (e vice-versa).
- **Invariantes de runtime e sistema de arquivos (`openStorageJournal`)**: carrega
  `node:sqlite` sob demanda (lazily) e exige **POSIX + `node:sqlite` com
  `enableDefensive` e `StatementSync.prototype.iterate`** (linha de base testada:
  **Node.js 24.13.0**). O caminho do journal deve ser um caminho canônico livre de symlinks
  dentro de um diretório `0700` pertencente a `process.getuid()`, com um arquivo de link único `0600`
  (`umask 077` recomendado) e uma `integrityKey` estável de 32 bytes
  armazenada fora do SQLite (zerada em `close()`). Passe
  `create: true` **uma única vez** durante o provisionamento e omita-o em inicializações comuns.
  Todos os metadados e registros por slot têm preenchimento de largura fixa e selagem HMAC-SHA256
  para que atualizações terminais nunca façam o banco de dados crescer no limite de capacidade e nenhum
  ID de negócio, proprietário, montagem ou hash em texto simples apareça em disco.
- **Capacidade limitada (`StorageJournalFullError`)**: `maxEntries` tem padrão de
  `1024` IDs durante o ciclo de vida (incluindo entradas liquidadas e revertidas).
  `store.capacity()` relata `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` — em `maxEntries = 1024`,
  `maxDatabaseBytes` é `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` é `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) e
  `quotaBytes` é `25.75 MiB`. Esgotar o orçamento de IDs ou a cota do sistema de arquivos
  lança `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Execução, retirada e recuperação com cerca (fenced)**: chame `store.approve(approval)`
  apenas para uma operação autorizada nunca vista antes, persista o
  `StorageJobKey` retornado e execute `jobs.run(key.id)`. `run(id)` usa
  `observedSettlement: true`, verifica o proprietário atual, a versão persistida do job,
  a prova de retirada e a topologia de armazenamento antes da execução e retorna
  `{ state: 'reconcile', batch }` em qualquer desfecho incerto. Após uma reinicialização,
  reabra o journal sem `create: true`, verifique
  `store.matchesApproval(reconstructed, savedKey)` e chame
  `jobs.reconcile(savedKey.id)` — `reconcile` nunca reserva, envia ou
  executa novo trabalho e nunca chama `approve()`.
  - **`store.declineReady(options: StorageDeclineOptions)`**: transiciona atomicamente
    uma entrada `'ready'` não reivindicada para `'withdrawn'` (`StorageJobEntry['state']`),
    envia `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`
    e retorna `true` somente após confirmar que o controlador registrou `declined`
    em `revision + 1` sem recibo de aplicação (`StorageJobJournal.withdrawalDigest?`
    fornece o resumo da prova). A ausência de confirmação mantém a obrigação em aberto.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: liquidação emergencial
    de tentativa única para um job versionado comprovadamente confirmado (committed), expirado e enviado
    após uma perda inesperada de proprietário sob uma concessão de execução `successor`
    estritamente mais nova (época maior e resumo idêntico da política raiz).
    Exige que `readFence(key)` retorne um `StorageRecovery`
    (`outcome: 'committed'`, `successor`, `fenceDigest` de 64 caracteres hexadecimais), duas observações recentes
    após a expiração do tíquete sob `successor`, topologia de armazenamento inalterada,
    e registra um piso durável de `minimumEpoch` no razão (ledger).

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

Ao migrar uma stack para fora da infraestrutura legada gerenciada pelo host (`postgres`,
`minio`, `nominatim`), o `OmnitronRetainedBindings` (`omnitron retained-bindings`)
é executado pelo soquete Unix local como um protocolo explícito de custódia usando
selagem bilateral Ed25519 + X25519 ECDH-ES/A256GCM:

| Comando | Efeito |
| ------- | ------ |
| `omnitron retained-bindings identity` | Imprime a identidade de chave pública do custodiante para selagem bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Aprova um tíquete de vínculo legado revisado em relação ao resumo exato de sua declaração |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sela ou aplica uma cápsula de vínculo aprovada em um novo arquivo de saída |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoga um tíquete de vínculo aprovado anteriormente |

## Superfície da CLI {#cli-surface}

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona toda a infraestrutura |
| `omnitron infra down` | Para e remove contêineres autônomos gerenciados pelos respectivos IDs do Docker observados. Os volumes são mantidos. A flag legada `--volumes` retorna um erro. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventário do host local ou os contêineres observados e a configuração da stack selecionada |
| `omnitron infra logs [service] [-f] [-n N]` | Acompanha os logs do contêiner |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL da stack local ou executa SQL uma vez. O comando retorna o status de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis da stack local ou executa um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Revisa, executa ou inspeciona migrações para uma stack registrada (incluindo migrações locais preparadas de release com `--release --ledger`) ou executa scripts de migração autônomos do workspace em ordem de dependência. Consulte [Migrações de banco de dados](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recria contêineres autônomos gerenciados e reutiliza seus volumes existentes. |

Quando várias stacks têm o mesmo serviço em um host, selecione explicitamente a stack proprietária. A CLI faz a correspondência das labels de projeto e stack e abre o contêiner inspecionado pelo ID. Um banco de dados ausente com escopo de aplicação encerra o comando com um erro. Para uma stack remota, abra um terminal no respectivo nó e execute o comando lá.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referência completa: [CLI / Infraestrutura](./cli.md#infrastructure).

## Modos de falha {#failure-modes}

| Sintoma | Causa | Solução |
| ------- | ----- | ------- |
| Aplicação travada em "waiting for infrastructure" | Serviço crítico não saudável ou excedendo o tempo limite | `omnitron infra status` para verificar; aumente `startupTimeout` |
| `omnitron infra up` relata colisão de porta | Duas stacks competindo pela mesma porta | Use `portOffsets` nas configurações da stack |
| Reconciliador continua recriando um contêiner | A imagem mudou, mas o cache está desatualizado | `docker pull` ou `omnitron infra reset` |
| Variáveis de ambiente fantasmas na aplicação | Declaração de serviço antiga não limpa | O coletor de fantasmas cuida disso automaticamente; execute novamente após a janela de retenção |
| Verificação de integridade passa, mas a aplicação não consegue conectar | Firewall de rede / incompatibilidade de rede Docker | Verifique se o contêiner está na rede correta; confira `omnitron infra logs <service>` |

## Antipadrões {#anti-patterns}

- **Fixar `DATABASE_URL` diretamente no código da aplicação.** O propósito inteiro do subsistema é injetá-la. Leia `process.env.DATABASE_URL`.
- **Omitir `critical: true` em serviços essenciais.** Sem isso, a aplicação inicia antes que o banco de dados esteja pronto e falha abruptamente. O padrão é `true`; mantenha-o.
- **Compartilhar uma instância `redis` entre dev e staging sem deslocamentos de DB.** Os espaços de chaves colidem. Use `portOffsets` e `redisDbOffset`.
- **Usar a reinicialização de contêiner para limpar um banco de dados.** A reinicialização mantém os volumes nomeados. Use o procedimento de manutenção revisado do próprio banco de dados para alterar seu conteúdo.
- **Incorporar segredos em templates de variáveis de ambiente como literais.** Use o template `${secret:X}`; o daemon descriptografa no momento da injeção.
- **Contornar a resolução automática para redigir configurações Docker Compose à mão.** Desvios em relação a `omnitron.config.ts` causam sobrecarga contínua no reconciliador.

## Prontidão antes do provisionamento {#readiness-before-provisioning}

Use `omnitron stack diagnose <project> <stack>` ou **Stacks → Diagnose** antes de iniciar um ambiente. Trata-se de uma observação, não de uma execução em modo dry-run dos hooks da aplicação. Ele resolve o plano de infraestrutura local usando o mesmo mecanismo de resolução do provisionamento, sem reservar portas nem registrar um novo proprietário.

Requisitos de banco de dados e buckets inferidos automaticamente sobrevivem a substituições explícitas de porta ou credenciais. Declarações conflitantes para o mesmo contêiner recusam o plano em vez de escolher silenciosamente a especificação da primeira aplicação. Um preset de serviço inválido falha na resolução em vez de recorrer a um plano legado diferente. Consulte [Relatórios de prontidão do Console](./console.md#stacks) para detalhes de cobertura e [Códigos de saída da CLI](./cli.md#stack-management) para automação.

## Veja também {#see-also}

- [Configuração](./configuration.md) — onde `infrastructure: { ... }` reside
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referência de serviços](./services-reference.md) — métodos de `OmnitronInfra`
- [Arquitetura](./architecture.md#infrastructure-subsystem) — onde isso se encaixa
