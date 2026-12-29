---
sidebar_position: 8
id: "pt-br/omnitron/infrastructure"
slug: "/pt-br/docs/omnitron/infrastructure"
title: "Infraestrutura"
description: "Provisionamento declarativo de Postgres / Redis / S3 / contêineres personalizados."
locale: "pt-br"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fa36922b8881d3ad"
---

# Infraestrutura {#infrastructure}

O Omnitron trata a infraestrutura como **dependências declarativas dos
seus aplicativos**. Um aplicativo declara o que precisa (um banco de dados Postgres,
uma instância Redis, um daemon de blockchain personalizado, qualquer coisa). A
stack proprietária provisiona os serviços ausentes, resolve os parâmetros de conexão e
os injeta na inicialização do aplicativo. Uma alocação de nó ou uma stack gerenciada externamente usa
configurações de conexão explícitas sem provisionar outra cópia desses serviços.

Use o [workspace de topologia](./topology.md) para inspecionar posicionamentos e vínculos.
A reparação entre nós, o posicionamento ciente de recursos e a recuperação de dados seguem o
[design do plano de controle](./resilient-control-plane.md); provisionar um contêiner por si só
não implementa essas garantias.

Verificado em `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — serviço orquestrador
- `service-resolver.ts` — escolhe o provedor certo para cada stack
- `container-runtime.ts` — provedor Docker
- `stack-infra-manager.ts` — ciclo de vida por stack
- `server-registry.ts` — registro de conexões bare-metal
- `config-normalizer.ts` — validação de esquema
- `host-ingress.service.ts` — ciclo de vida compartilhado do ingress do host
- `host-ingress-config.ts` — configuração do gateway do host
- `infrastructure-gate.ts` — barreira de prontidão (bloqueia a inicialização do aplicativo até que as dependências estejam saudáveis)
- `phantom-endpoint-janitor.ts` — limpeza de resoluções inativas
- `presets/` — predefinições integradas (postgres, redis, minio, openresty, tor)
- `runtime/` — contratos de runtime do provedor
- `types.ts` — tipos públicos
:::

## Duas camadas de declaração {#two-layers-of-declaration}

| Camada | O que você declara | Onde |
| ----- | ---------------- | ----- |
| **Ecossistema** | Quais serviços existem para todo o projeto | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplicativo** | O que este aplicativo específico precisa | `config/default.json` → `omnitron: { ... }` |

A camada do ecossistema diz "executamos o Postgres na porta 5432 com estes
bancos de dados"; a camada do aplicativo diz "preciso de acesso ao banco de dados
`main` com estas variáveis de ambiente". O resolvedor conecta as duas
camadas.

## Propriedade da infraestrutura {#infrastructure-ownership}

A descoberta de dependências responde do que um aplicativo precisa. Ela não concede a todo
nó permissão para provisionar essa dependência ou executar suas migrações. O campo
`infrastructureOwnership` de uma stack declara essa responsabilidade:

| Modo | Responsabilidade |
| --- | --- |
| `stack` (padrão) | A stack mescla os requisitos descobertos com as declarações de infraestrutura, provisiona os serviços e é responsável por suas migrações |
| `controller` | Uma alocação de nó local gerada inicia aplicativos usando configurações de conexão fornecidas pelo controlador; seu `managedOrigin` identifica o projeto/stack de origem |
| `external` | A stack inicia aplicativos em relação a serviços existentes configurados explicitamente; um operador externo é responsável pelo provisionamento e pelas migrações |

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

O controlador permanece responsável pela infraestrutura da stack de origem. Reiniciar
a alocação de nó não deve reinterpretar requisitos de aplicativos como novos
contêineres `sample/deployed`, substituir endpoints padrão de banco de dados/Redis nem reexecutar
migrações. A alocação gerada preserva a configuração resolvida do aplicativo
e seu vínculo de origem explícito. Isso rege os estágios de provisionamento e migração
do Omnitron; hooks de inicialização próprios do aplicativo ainda seguem a configuração
do próprio aplicativo e devem respeitar a mesma política de propriedade.

Modos sem propriedade se aplicam apenas a alocações locais de aplicativos, não à stack
remota/cluster do controlador. Eles rejeitam declarações de infraestrutura no nível da stack e
`serviceOverrides`, além de ignorarem padrões do ecossistema pertencentes a outras stacks;
forneça as conexões do aplicativo explicitamente. Uma stack proprietária
ainda pode usar sobrescritas externas por serviço quando apenas algumas dependências
forem externas. Os diagnósticos de propriedade distinguem esses casos de um daemon
Docker indisponível. A prontidão externa permanece **desconhecida** até que a acessibilidade
do endpoint, as credenciais e o esquema sejam verificados por checagens apropriadas; pular o
provisionamento não é prova de que um banco de dados está pronto.

Uma atualização de propriedade pode liberar monitores em processo obsoletos quando uma stack deixa de
ser proprietária. Ela não para nem remove contêineres, não altera volumes nem executa migrações.
Uma alocação legada com `managedOrigin`, mas sem modo de propriedade explícito, falha de forma
fechada (fail closed) até ser migrada. Uma configuração gerada mais antiga sem vínculo não pode ser identificada
pelo nome; ela precisa de um vínculo de origem auditado e de um runtime compatível. O novo
gerador não corrige retroativamente nós em execução.

Uma parada de manutenção com `--keep-infrastructure` também mantém uma política durável
de preservação. A inicialização com preservação revisada verifica novamente os recursos nativos
existentes sem provisionar nem reexecutar configuração e migrações. Inicializações simples
e inicialização automática não podem contornar essa política. Siga a [revisão de inicialização com preservação](./cli.md#restart-with-preserved-infrastructure)
ao retomar a versão mantida; escolha uma reconciliação revisada separadamente
apenas quando essas alterações forem intencionais.

## A prontidão inclui a configuração obrigatória de serviços {#readiness-includes-required-service-setup}

Um contêiner em execução, uma sonda de saúde nativa bem-sucedida e uma configuração de serviço concluída
são fatos distintos. O Omnitron preserva os três. Uma predefinição com `postProvision` deve
terminar com sucesso antes que a infraestrutura fique pronta. A criação de banco de dados
PostgreSQL e das extensões obrigatórias, bem como a criação de bucket no MinIO com acesso anônimo
desabilitado, são configurações obrigatórias. O sucesso parcial não permite que a stack informe
prontidão; o diagnóstico identifica a declaração que falhou.

Use `omnitron infra status --stack <project>/<stack>` ou `omnitron stack status
<project> <stack>` para ver o estado e o motivo da configuração. O Console exibe as mesmas evidências
em Containers e na infraestrutura da stack. A coluna de saúde do Docker permanece sendo o resultado
da sonda nativa; ela pode mostrar `healthy` ao lado de uma configuração com falha. `pending` significa que a configuração
não foi concluída, `ready` confirma a conclusão para a geração de contêiner observada,
e `failed` inclui o motivo. Uma observação de configuração ausente é **não verificada**;
um daemon mais antigo ou uma listagem apenas nativa não pode provar que a configuração foi bem-sucedida. Quando o
daemon local estiver indisponível, o comando `infra status` sem escopo rotula os dados como apenas nativos.

Sem `--stack`, o inventário cobre esta máquina. Com `--stack example/dev`,
o controlador resolve o projeto e a stack públicos e, em seguida, seleciona os contêineres locais
por seus rótulos de propriedade registrados. Para uma stack remota ou em cluster, a resposta
vem de seus nós. Um nó que relata zero serviços é identificado separadamente
de um que não relatou seu inventário. A cobertura incompleta por nó retorna
um código de saída diferente de zero e preserva as linhas dos nós que responderam. Se o controlador
não conseguir resolver a stack solicitada, o comando informa a falha.

Uma configuração com falha é tentada novamente com backoff limitado enquanto a saúde nativa permitir. Isso
não reinicia um contêiner que de outra forma esteja saudável. Uma nova identidade de contêiner, horário de
reinicialização ou declarações de configuração alteradas invalidam a confirmação anterior. A transferência
do backend preserva as observações; o polling nativo não pode apagar uma configuração com falha. Um
backend mais antigo não aplica esses novos diagnósticos de configuração após uma reversão.

Hooks de predefinições personalizadas devem ser idempotentes e lançar erro em qualquer falha de etapa obrigatória.
As extensões do PostgreSQL devem existir na imagem selecionada. Novas tentativas de configuração do MinIO restauram
`anonymous=none` mesmo para um bucket criado por uma configuração mais antiga. Os erros de configuração
usam diagnósticos do Titan e ocultam credenciais de serviço conhecidas antes de limitar o texto.
Um resultado de prontidão da infraestrutura não atesta migrações de esquema do aplicativo,
serviços externos ou saúde ponta a ponta do aplicativo; esses itens possuem verificações separadas.

A verificação nativa de regressão `node test/runtime/preset-readiness.mjs dist` (em
`apps/omnitron` após a compilação) exige imagens de predefinição PostgreSQL e MinIO em cache.
Ela cria apenas contêineres privados sem rede nem portas publicadas, com
CPU/memória limitadas e dados em memória, removendo exatamente esses contêineres em seguida.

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

Dois formatos são aceitos por entrada:

- **Predefinição abreviada** — `{ preset: 'postgres', config?: {...} }`. O
  registro de predefinições expande para um `IServiceRequirement` completo.
- **Requisito completo** — objeto `IServiceRequirement` direto para
  serviços personalizados.

### Predefinições integradas {#built-in-presets}

| Predefinição | Tipo | Portas padrão | Observações |
| ------ | ---- | ------------- | ----- |
| `postgres` | banco de dados | `5432` | Extensões, bancos de dados e versão configuráveis |
| `redis` | cache | `6379` | Política maxmemory configurável |
| `minio` | armazenamento | `9000` (API), `9001` (console) | Buckets, cota, público/privado |
| `openresty` | gateway | `8080` | Monta `configDir`, Lua com recarga a quente |
| `tor` | daemon | configurável | Suporte a serviço oculto |

As predefinições são versionadas: atualizar a versão do Omnitron pode alterar
os padrões das predefinições, mas cada projeto fixa sua própria configuração de ecossistema.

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
`services: { ... }` é o formato canônico daqui para frente.

## Camada do aplicativo — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

No `config/default.json` de cada aplicativo:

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
e produz a injeção de variáveis de ambiente por aplicativo.

### Booleanos abreviados {#shorthand-booleans}

| Declaração | Efeito |
| ----------- | ------ |
| `"database": true` | Cria automaticamente um banco de dados para este aplicativo no Postgres compartilhado; injeta `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Indicação de dialeto (a arquitetura de predefinições oferece suporte a alternativas; apenas `postgres` é integrado hoje) |
| `"redis": true` | Atribui automaticamente um índice de banco de dados Redis no contêiner Redis compartilhado; injeta `REDIS_URL` |
| `"s3": true` | Bucket padrão no MinIO compartilhado (compilado a partir do Dockerfile do MinIO fornecido, a menos que seja fixado via `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket nomeado com cota |

`database.dedicated` e `redis.dedicated` existem na interface TypeScript para compatibilidade futura, mas **não são lidos** pelo resolvedor — cada aplicativo em uma stack compartilha um contêiner PostgreSQL (bancos de dados separados) e um contêiner Redis (índices de banco de dados separados). Use uma stack separada ou um host `serviceOverrides.external` explícito quando um aplicativo exigir um servidor isolado.

### Infraestrutura personalizada {#custom-infrastructure}

Para aplicativos que precisam de infraestrutura além das predefinições, declare um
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

Os valores de `env` aceitam três marcadores de template:

| Template | Resolve para |
| -------- | ----------- |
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

O aplicativo recebe os valores literais `SEARCH_URL=http://localhost:9200` e
`SEARCH_API_KEY=<decrypted value>` na inicialização.

### Modos de rede {#network-modes}

`networkMode` permite que uma única declaração faça o provisionamento de forma diferente por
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

A **barreira de infraestrutura** (`infrastructure-gate.ts`) bloqueia a inicialização do
aplicativo até que todo serviço com `critical: true` esteja saudável. Serviços não críticos
são de melhor esforço.

## Sobrescritas no nível da stack {#stack-level-overrides}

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
- `disabled: true` — ignora completamente este serviço para esta stack.

As sobrescritas também podem ter escopo por aplicativo usando chaves
`<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provedor Docker {#docker-provider}

O Docker é o padrão para stacks `dev` / `test`. O provedor:

1. Baixa a imagem (caso não esteja disponível localmente).
2. Cria a rede de contêineres se ela não existir.
3. Inicia o contêiner com as portas, os volumes e as variáveis de ambiente declarados.
4. Consulta o healthcheck do Docker até que o serviço fique saudável (ou até atingir `startupTimeout`).
5. Informa `ContainerState` ao resolvedor.

O ciclo de vida dos contêineres é reconciliado — o provedor verifica periodicamente
se os serviços declarados correspondem aos contêineres em execução. Contêineres
com desvio são reiniciados; os órfãos são removidos.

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
e que o ambiente do contêiner é `environment` (e não `env`). Não existe campo
`privileged` / `capabilities`.

### Limites de recursos do contêiner {#container-resource-limits}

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

Os tamanhos de memória usam as unidades binárias do Docker. Um limite ou reserva
positiva de RAM deve ser de pelo menos 6 MiB; uma reserva não pode exceder um
limite rígido diferente de zero. A reserva é uma meta flexível, não um teto
rígido. Memória ou CPU igual a zero remove esse limite; isso não configura swap.
Os valores de CPU devem ser finitos, não negativos e exatamente representáveis
em nano CPUs. Um tamanho de memória compartilhada igual a zero seleciona o padrão
do Docker. Quando presente, `docker.shmSize` no nível superior substitui
`docker.resources.shmSize`.

A validação é executada antes da criação de redes, volumes ou contêineres. Após
a criação, o Omnitron verifica o `HostConfig` real do Docker, incluindo
substituições de cota de CPU; apenas um rótulo com a especificação desejada não
comprova que os limites estão sendo aplicados. A mesma observação participa da
reconciliação de infraestrutura e da adoção em handoff.

**Implantações existentes:** versões anteriores podiam manter declarações de
recursos sem repassá-las ao Docker. A reconciliação agora informa que esses
contêineres precisam ser recriados, inclusive serviços com estado. Inspecione o
plano, os volumes nomeados, as fixações de imagem e os limites reais antes de
uma janela de manutenção. Um handoff de backend deve rejeitar infraestrutura
divergente em vez de aceitá-la silenciosamente; novos IDs de contêiner são
esperados quando a recriação é necessária. Os volumes nomeados existentes são
reutilizados, mas a substituição do contêiner interrompe o serviço.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Volumes nomeados são criados sob demanda e sobrevivem a reinicializações do
contêiner. Bind mounts leem diretamente os caminhos do host, sem alterações.

## Provedor bare-metal {#bare-metal-provider}

Para stacks `prod` (ou onde você não quiser usar Docker), declare dicas de
provisionamento bare-metal. Elas indicam ao Omnitron como instalar, localizar e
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

Para um host externo que você não gerencia, prefira um `serviceOverride` na
stack com `external: { host, ports }` (veja abaixo) — isso desabilita o
provisionamento e apenas configura a conexão.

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

Não há camada de descoberta de serviços aqui (sem provedor `consul` / `k8s`)
— a configuração bare-metal descreve a instalação e o layout em disco. Endpoints
externos ativos são conectados por meio de `serviceOverrides.external`.

### Rastreamento de pacotes do host {#tracking-host-packages}

Declare as dependências do host sob a variante bare-metal que as consome. Por exemplo, um serviço que utiliza um proxy Tor do sistema pode acompanhar a versão estável da distribuição do host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

O repositório HTTPS opcional seleciona o canal binário `<VERSION_CODENAME>/main`. Configure-o no nó com uma chave `Signed-By` com escopo restrito. Sem um repositório, a política APT do host seleciona o candidato. Uma dependência do systemd como `Requires=tor@default.service` ordena os serviços e não impõe restrição de versão de pacote.

`omnitron infra inspect <project>/<stack>` lê os índices locais e informa as versões instaladas e candidatas, retenções de pacote e divergências de origem. Os administradores podem consultar as mesmas evidências em **Stacks → Diagnose → Inspect hosts** no Console. O provisionamento da stack atualiza as listas de pacotes em um diretório de estado APT privado `0700` sem privilégios antes de resolver as versões. A pré-visualização lista quaisquer novas dependências transitivas. O provisionamento verifica a seleção novamente e recusa remoções, downgrades, alterações em outros pacotes instalados ou um conjunto de dependências modificado. Scripts de mantenedores de pacote podem reiniciar serviços; portanto, revise uma atualização em execução durante uma janela de manutenção. As verificações de pacotes ocorrem na inspeção e no provisionamento. Configure a manutenção agendada de patches no host quando precisar de atualizações entre implantações.

Para serviços bare-metal distribuídos como arquivos compactados verificados em vez de pacotes da distribuição, declare `binaryRelease` (`name`, `version`, `executables` e `archives[arch]` por arquitetura com `url`, `sha256` e `directory` opcional). O provisionamento verifica o digest do arquivo e extrai os executáveis em `/opt/omnitron/binaries/<name>/<version>` usando o verificador Python 3.9+ do host.

O preset Docker `tor` possui um ciclo de vida de pacotes separado. Seu entrypoint Alpine 3.24 resolve o Tor a partir da branch stable na inicialização, mesmo quando o contêiner já tem um pacote instalado. Os processos em execução mantêm seus binários atuais até serem reiniciados. Inspecione o proxy do sistema e o gateway onion de forma independente.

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

`omnitron infra status` / `omnitron infra ps` exibem essas informações.

A integridade reflete uma sonda atual do Docker apenas enquanto o contêiner
estiver em `running`. Um contêiner parado, pausado ou reiniciando informa seu
status de ciclo de vida e `health: none`; a sonda salva pelo Docker da
execução anterior não é reutilizada como veredito atual. `startedAt` e
`healthCheck` (`{ completedAt, exitCode }`) são preenchidos em
`IStackInfraStatus['services'][name]` somente quando o contêiner está em
`running`, `exitCode` é um inteiro seguro e a comparação com precisão de
nanossegundos confirma `completedAt >= startedAt` — sondas de uma instância
anterior do contêiner são descartadas mesmo dentro do mesmo milissegundo.
`healthCheck` corresponde aos metadados de diagnóstico da última sonda nativa
concluída (distintos do `health` agregado, podendo se repetir entre consultas
enquanto nenhuma sonda mais recente for concluída). Falhas de saída,
encerramentos por OOM e seus motivos permanecem disponíveis em `error`. A
mesma leitura alimenta a CLI, o Console e a topologia.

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

O reconciliador é executado a cada 30 s e também sob demanda (`omnitron infra up` /
`infra down`).

### Aplicação de declarações alteradas {#applying-changed-declarations}

Após reler a configuração de um projeto, iniciar sua stack parada ou com falha
resolve novamente a declaração de infraestrutura atual. O gerenciador local e o
nó receptor aplicam esse plano pelo mesmo caminho de provisionamento. Um
observador existente é reutilizado; sua primeira declaração não é um cache
permanente. Iniciar uma stack já em execução permanece idempotente e não implanta
alterações de configuração.

Uma imagem, ambiente, montagem, comando ou verificação de integridade nativa
alterados passam pela reconciliação normal de especificação. Somente os
contêineres afetados são recriados; os serviços inalterados mantêm suas
identidades nativas. Os volumes nomeados permanecem no lugar. Alterar a
configuração de banco de dados ou bucket invalida seu resultado anterior de
prontidão mesmo se a especificação do contêiner estiver inalterada, e a
configuração obrigatória deve ser concluída com sucesso novamente. A substituição
de um contêiner pode interromper o serviço afetado: planeje essa interrupção e
verifique a compatibilidade de dados/esquema antes de aplicar uma declaração
alterada.

O candidato completo é resolvido antes de substituir a definição anterior. As
varreduras de integridade anteriores, a reconciliação nativa e a limpeza de
endpoints são drenadas primeiro. Provisionamento, parada, atualização de posse
ou handoff de backend concorrentes não podem confirmar silenciosamente uma
operação conflitante para a mesma stack. Uma nova tentativa que falhe mantém seu
observador e o estado desejado aceito para diagnóstico e nova tentativa. Uma
resolução inválida deixa a definição anterior intacta.

Quando uma declaração é removida, seu observador é liberado; isso **não**
exclui o contêiner nem seus dados. A remoção explícita ainda exige o fluxo
comum de parada revisada para os recursos pertencentes à stack. A atualização de
posse apenas para monitoramento também permanece separada: ela não pode alterar
a especificação de um contêiner mantido.

Execute `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
a partir de `apps/omnitron` após o build para exercitar a reconfiguração
nativa, a nova tentativa idempotente e a parada/inicialização revisada com uma
sentinela de volume mantido. O fixture usa dois contêineres isolados a partir da
imagem em cache `alpine:3.24`, não publica portas e remove apenas os próprios
contêineres e o volume temporário após a verificação.

### Um contêiner que você parou volta a subir {#a-container-you-stopped-comes-back}

Esse é o cenário que os operadores encontram primeiro e é fácil confundi-lo com
outra coisa. **Um serviço declarado que não esteja em execução é iniciado
novamente em um único ciclo** — até 30 segundos após você pará-lo, o
`docker stop` parece ter sido desfeito. O daemon registra
`Service not running — auto-restarting`.

Vale saber disso antes de tentar reproduzir uma indisponibilidade na
infraestrutura: `docker stop sample-dev-redis` dura apenas até o próximo ciclo
de reconciliação, em vez de manter o serviço parado. O próprio `RestartCount`
do contêiner permanece `0` — não foi o Docker que fez isso — enquanto
`StartedAt` avança, que é como você diferencia esse comportamento de uma
política de reinicialização do Docker. Para manter um serviço parado, pare-o
por meio de `omnitron infra down` (o que constitui uma intenção declarada, e
não um desvio que o reconciliador corrige), ou execute um contêiner descartável
que o daemon não gerencie.

### Quando ele para de tentar {#when-it-stops-trying}

Uma reinicialização com falha entra em backoff exponencial: 30 segundos,
dobrando até um teto de 15 minutos. A recuperação de um contêiner em execução
marcado como **unhealthy** usa o mesmo atraso e contabiliza toda tentativa de
recriação, incluindo uma criação bem-sucedida cujo novo contêiner não tenha se
tornado saudável. `starting`, integridade desconhecida e uma chamada de
criação bem-sucedida não caracterizam recuperação. Um contêiner em execução
observado como `healthy` (ou que não declare sonda nativa), sem falha na
configuração obrigatória, limpa o atraso. O backoff permanece visível no log de
diagnóstico do daemon.

A recuperação de um contêiner não saudável exige todas as condições a seguir:

- Sondas do Docker distintas, concluídas e com falha para o mesmo ID completo
  de contêiner e `StartedAt`; reler um único resultado em cache não conta como
  outra falha.
- Pelo menos 60 segundos desde a primeira observação válida dessa instância não
  saudável, com uma nova falha no prazo ou após ele.
- Uma última sonda com no máximo 60 segundos, sem data no futuro nem anterior ao
  início atual do contêiner. Evidências nativas ausentes ou inválidas mantêm o
  contêiner no lugar e registram por que a recuperação está aguardando.
- Um atraso de nova tentativa expirado e uma inspeção nativa recente
  imediatamente antes da remoção. Um contêiner recuperado, reiniciado ou
  substituído cancela essa decisão.

O próprio estado `restarting` do Docker fica a cargo de sua política nativa
de reinicialização. A recuperação automática de integridade e o provisionamento
comum usam o mesmo bloqueio de mutação por contêiner, e ambos são drenados antes
da transferência de posse do monitoramento. Somente o ID nativo exato com
rótulos de alocação do Omnitron correspondentes pode ser removido. A saída do
comando da sonda é excluída de `healthCheck`; os metadados contêm apenas o
horário de conclusão e o código de saída, de modo que a saída do comando não
pode vazar por esse campo de diagnóstico.

O handoff de backend mantém as evidências nativas de falha e os atrasos de nova
tentativa. Importar um snapshot mais antigo inicia uma nova janela de
confirmação: contagens históricas de consultas não conseguem comprovar falhas
distintas. Um rollback para um backend mais antigo restaura a política de
recuperação dessa versão; ele não mantém as garantias de segurança mais
recentes.

Para verificar os carimbos de data/hora reais das sondas do Docker e o período
de carência decorrido, execute `node test/runtime/native-health-recovery.mjs dist`
a partir de `apps/omnitron` após o build. O teste usa uma imagem em cache
`alpine:3.24` em um único contêiner descartável com 0,25 CPU, 32 MiB de memória,
sem rede, portas ou volumes. Ele observa a falha e a recuperação reais por pelo
menos 60 segundos e, em seguida, remove apenas o próprio contêiner.

## Limpeza de endpoints fantasma {#phantom-endpoint-janitor}

Aplicações que falham ou são removidas deixam injeções de variáveis de
ambiente obsoletas no armazenamento de estado. A rotina de limpeza de
endpoints fantasma varre esses registros:

- Endpoints referenciados apenas por aplicações removidas → marcados como fantasma.
- Endpoints fantasma mais antigos que a janela de retenção são descartados
  do armazenamento de estado.
- Os contêineres Docker subjacentes não são removidos, a menos que seja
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

A string antes de `:` é o nome lógico usado nos templates; `{ secret: 'X' }`
refere-se a uma chave no armazenamento criptografado de segredos do daemon
(`omnitron secret set X ...`). Os segredos são resolvidos
**no momento da injeção** — nunca são gravados em disco.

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
  jsonrpc?: {
    port: string;
    method: string;
    path?: string;
    auth?: { user: string; password: string };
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
JSON-RPC 2.0 e nós RPC). O gate de infraestrutura os utiliza para decidir
quando liberar a inicialização das aplicações dependentes.

### Sondas JSON-RPC limitadas e contas privadas de sonda {#bounded-jsonrpc-probes}

As verificações de integridade JSON-RPC mantêm seu comando `CMD-SHELL` e
`containerSpecHash` existentes, a menos que você ative `boundedProbe: true` (um
`docker.healthCheck` explícito sempre tem precedência). Alternar `boundedProbe`
altera a verificação de integridade imutável do Docker e exige substituição
revisada do contêiner em ambas as direções (`--infrastructure preserve` recusa
divergências de especificação):

- **Timeouts orçados e flags seguras do `curl`:** Exige um `timeout >= 2ms`
  externo do Docker (padrão `'10s'`). O Omnitron aloca o tempo total de
  transferência em 80% do timeout do Docker e o timeout de conexão em metade
  desse valor, limitado a `2s` (mín. `1ms`; ex.: `10s` → `2s` de conexão, `8s`
  de `--max-time`), e executa `curl -q -sf --globoff --noproxy '*'`
  (desativando `.curlrc`, proxies e globbing de URL). Sem `requireResult`, ele
  substitui o shell externo por `exec curl ... --output /dev/null`.
- **Validação estrita de JSON-RPC 2.0 (`requireResult: true`):** Exige
  `boundedProbe: true`, `curl` 8.4+ e `jq` dentro do contêiner. Limita o tamanho
  da resposta a `--max-filesize 65536` (64 KiB) e verifica código de saída `0`
  do curl, HTTP `200` e um único objeto JSON-RPC 2.0 (`jsonrpc == "2.0"`,
  `id == "health"`, sem campo `error`, `has("result")`, `.result != null` —
  `false` e `0` são válidos — e números finitos). A ausência de `jq` faz a sonda
  falhar; o corpo e os erros de análise são descartados para que a saída da
  sonda não possa vazar.
- **Credenciais de sonda provisionadas pelo cofre (`probeNetrcFile` / `probeNetrcAuth`):**
  Provisione ou rotacione credenciais com
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  que grava `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` em um
  diretório `0700`). Monte o **diretório pai** como somente leitura
  (`readonly: true`, nunca um bind direto de arquivo, pois isso fixa o inode
  antigo entre rotações atômicas) em `docker.volumes`; em seguida, defina
  `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` e omita `auth`
  inline. Daemons autenticados por cookie exigem um `command` personalizado ou
  `docker.healthCheck`.

## Integração com gateway de API {#api-gateway-integration}

Quando `gateway` está configurado (preset ou personalizado), o Omnitron
materializa uma configuração do OpenResty a partir do seu `configDir` somada a
mapas de upstream gerados automaticamente. O arquivo `gateway-generator.ts` faz
isso.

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
configuração nginx escrita pelo operador precise mudar — o mapa de upstream
gerado sempre aponta para o endereço atual. Defina
`GATEWAY_UPSTREAM_TRANSPORT=unix` ao rotear para sockets de domínio Unix locais;
o Omnitron só abre regras condicionais de firewall TCP no host quando upstreams
TCP exigem isso.

## Ingress público gerenciado pelo host {#host-owned-public-ingress}

Para hosts Linux de produção multitenant, `OmnitronInfra` gerencia um contêiner
público do OpenResty de forma independente das stacks de aplicação e das
reinicializações do daemon. Ele carrega labels `omnitron.host-ingress.*`
dedicadas e omite deliberadamente `omnitron.managed`, bem como as labels de
projeto e stack, para que a remoção de stacks e o comando `infra down` comum
nunca o selecionem. O estado e os snapshots imutáveis e privados de certificado
ficam em `~/.omnitron/host-ingress` (faça backup com permissões restritivas); a
publicação usa `--pull never` contra uma imagem fixada por digest `@sha256:...`,
uma trava `flock` do Linux e limites restritos de contêiner (`1` worker, `1` CPU,
`256 MiB` de RAM, `64` PIDs, `64 MiB` de tmpfs).

Configure o host uma única vez (as configurações são imutáveis após a
configuração; o listener de controle faz bind apenas em `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` especifica `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` e `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
ou `{ "mode": "direct", "trustedCidrs": [] }`). Hosts HTTP desconhecidos e SNI
TLS desconhecidos são rejeitados.

As aplicações publicam rotas por meio de gerações compare-and-swap indexadas
pela tupla completa de propriedade `(project, stack, app)`
(`expectedGeneration: null` apenas na primeira publicação; upstreams ficam
restritos aos literais `127.0.0.1` ou `::1`; `maxBodyBytes` tem padrão de
`16 MiB` com limites entre `1–128 MiB`):

| Comando | Efeito |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status somente leitura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Verificação de admissão somente leitura (propriedade, portas reservadas, esquema, correspondência SAN/chave do certificado; informa `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging imutável + `nginx -t` real sem alterar `current` (`nativeConfigValidated: true`, retorna `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publicação atômica por symlink + confirmação de geração via loopback (suporta `preparedOwnerRevision` e `takeover` legado inicial) |
| `omnitron --json infra ingress remove <manifest>` | Remove um proprietário `(project, stack, app)` mantendo os outros tenants intactos |
| `omnitron --json infra ingress restore <manifest>` | Reverte um proprietário para `fromGeneration`, protegido por `expectedGeneration` + `expectedOwnerRevision`, sem afetar os outros tenants |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Reverte a transferência inicial de origem legada de sequência 1 antes que um segundo tenant entre |
| `omnitron --json infra ingress recover` | Conclui ou reverte um journal de publicação ou takeover interrompido após uma falha |

Para colocar um tenant em manutenção durante um deploy sem afetar os demais,
preserve seus domínios, TLS e `reservedPorts` e substitua suas locations por
`[{ "path": "/", "deny": 503 }]` (retorna `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Para a migração inicial a partir de uma origem em
rede de host pertencente a uma aplicação, forneça um descritor `takeover`
(`containerId`, `containerName`, `expectedLabels` e sonda de certificado folha
DER fixada em `certificateSha256`) no primeiro `validate`/`apply`;
`stack start --infrastructure preserve --dry-run` rastreia o predecessor
verificado em `retainedIngress`. Consulte
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-INGRESS.md).

## Vínculos de infraestrutura retidos {#retained-infrastructure-bindings}

Ao migrar uma stack para fora da infraestrutura legada gerenciada pelo host
(`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings`
(`omnitron retained-bindings`) é executado pelo socket Unix local como um
protocolo explícito de custódia usando selagem bilateral
Ed25519 + X25519 ECDH-ES/A256GCM:

| Comando | Efeito |
| ------- | ------ |
| `omnitron retained-bindings identity` | Exibe a identidade da chave pública do custodiante para selagem bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Aprova um ticket revisado de vínculo legado em relação ao digest exato da sua declaração |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sela ou aplica uma cápsula de vínculo aprovada em um novo arquivo de saída |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoga um ticket de vínculo aprovado anteriormente |

## Superfície da CLI {#cli-surface}

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona toda a infraestrutura |
| `omnitron infra down` | Para e remove contêineres autônomos próprios pelos seus IDs Docker observados. Seus volumes são mantidos. A flag legada `--volumes` retorna erro. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventário local do host ou contêineres observados e configuração da stack selecionada |
| `omnitron infra logs [service] [-f] [-n N]` | Acompanha os logs do contêiner |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL da stack local ou executa SQL uma vez. O comando retorna o código de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis da stack local ou executa um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--dry-run]` | Resolve e executa scripts de migração dos pacotes do workspace em ordem de dependência. Use `--dry-run` para inspecionar os pacotes. |
| `omnitron infra reset --yes` | Recria contêineres autônomos próprios e reutiliza seus volumes existentes. |

Quando várias stacks têm o mesmo serviço em um host, selecione explicitamente a stack proprietária. A CLI faz a correspondência com as labels de projeto e stack e abre o contêiner inspecionado pelo ID. Se o banco de dados da aplicação nesse escopo estiver ausente, o comando é encerrado com erro. Para uma stack remota, abra um terminal no seu nó e execute o comando lá.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referência completa: [CLI / Infraestrutura](./cli.md#infrastructure).

## Modos de falha {#failure-modes}

| Sintoma | Causa | Solução |
| ------- | ----- | ------- |
| Aplicação travada em "waiting for infrastructure" | Serviço crítico não saudável ou com timeout | Execute `omnitron infra status` para verificar; aumente `startupTimeout` |
| `omnitron infra up` relata colisão de porta | Duas stacks disputando a mesma porta | Use `portOffsets` nas configurações da stack |
| Reconciliador continua recriando um contêiner | A imagem mudou, mas o cache está desatualizado | Execute `docker pull` ou `omnitron infra reset` |
| Variáveis de ambiente fantasma na aplicação | Declaração antiga de serviço não foi limpa | A rotina de limpeza de fantasmas trata isso automaticamente; execute novamente após a janela de retenção |
| A verificação de integridade passa, mas a aplicação não consegue se conectar | Firewall de rede / incompatibilidade de rede Docker | Verifique se o contêiner está na rede correta; confira `omnitron infra logs <service>` |

## Antipadrões {#anti-patterns}

- **Fixar `DATABASE_URL` diretamente no código da aplicação.** A finalidade
  principal do subsistema é injetá-la. Leia `process.env.DATABASE_URL`.
- **Omitir `critical: true` em serviços essenciais.** Sem isso, a aplicação
  inicia antes de o banco de dados estar pronto e falha imediatamente. O padrão
  é `true`; mantenha-o.
- **Compartilhar uma instância `redis` entre dev e staging sem offsets de banco
  de dados.** Os espaços de chaves colidem. Use `portOffsets` e
  `redisDbOffset`.
- **Usar o reset de contêiner para limpar um banco de dados.** O reset mantém os
  volumes nomeados. Use o procedimento de manutenção revisado do próprio banco
  de dados para alterar seu conteúdo.
- **Embutir segredos como literais nos templates de variáveis de ambiente.** Use
  o template `${secret:X}`; o daemon descriptografa no momento da injeção.
- **Ignorar o resolver para escrever Docker Compose manualmente.** Divergências
  em relação a `omnitron.config.ts` fazem o reconciliador recriar recursos
  continuamente.

## Prontidão antes do provisionamento {#readiness-before-provisioning}

Use `omnitron stack diagnose <project> <stack>` ou **Stacks → Diagnosticar** antes
de iniciar um ambiente. Trata-se de uma observação, não de uma execução simulada
(dry-run) dos hooks da aplicação. Essa operação resolve o plano de infraestrutura
local usando o mesmo resolvedor do provisionamento, sem reservar portas nem
registrar um novo proprietário.

Os requisitos de banco de dados e bucket inferidos automaticamente são preservados
mesmo com sobrescritas explícitas de porta ou credenciais. Declarações conflitantes
para o mesmo contêiner recusam o plano em vez de escolher silenciosamente a
especificação da primeira aplicação. Um preset de serviço inválido faz a resolução
falhar em vez de recorrer a um plano legado diferente. Consulte
[Relatórios de prontidão do Console](./console.md#stacks) para ver a cobertura e
[Códigos de saída da CLI](./cli.md#stack-management) para automação.

## Veja também {#see-also}

- [Configuração](./configuration.md) — onde fica `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referência de serviços](./services-reference.md) — métodos de `OmnitronInfra`
- [Arquitetura](./architecture.md#infrastructure-subsystem) — onde isso se encaixa
