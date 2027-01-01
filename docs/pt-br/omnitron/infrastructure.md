---
sidebar_position: 8
id: "pt-br/omnitron/infrastructure"
slug: "/pt-br/docs/omnitron/infrastructure"
title: "Infraestrutura"
description: "Provisionamento declarativo de Postgres / Redis / S3 / contêineres personalizados."
locale: "pt-br"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "34ff68b3955845f2"
---

# Infraestrutura {#infrastructure}

O Omnitron trata a infraestrutura como **dependências declarativas dos
seus aplicativos**. Um aplicativo declara o que precisa (um banco de dados Postgres,
uma instância Redis, um daemon de blockchain personalizado, qualquer coisa). A
stack proprietária provisiona os serviços ausentes, resolve os parâmetros de conexão e
os injeta na inicialização do aplicativo. Uma alocação de nó ou uma stack gerenciada externamente usa
configurações de conexão explícitas sem provisionar outra cópia desses serviços.

Use o [espaço de trabalho de topologia](./topology.md) para inspecionar posicionamentos e vinculações.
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
- `config-normalizer.ts` — validação de esquema
- `host-ingress.service.ts` — ciclo de vida de ingresso compartilhado do host
- `host-ingress-config.ts` — configuração do gateway do host
- `infrastructure-gate.ts` — barreira de prontidão (bloqueia o início do aplicativo até que as dependências estejam íntegras)
- `phantom-endpoint-janitor.ts` — limpeza de resoluções mortas
- `presets/` — presets integrados (postgres, redis, minio, openresty, tor)
- `runtime/` — contratos de runtime de provedores
- `types.ts` — tipos públicos
:::

## Duas camadas de declaração {#two-layers-of-declaration}

| Camada | O que você declara | Onde |
| ------ | ------------------ | ---- |
| **Ecossistema** | Quais serviços existem para todo o projeto | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplicativo** | O que este aplicativo específico precisa | `config/default.json` → `omnitron: { ... }` |

A camada de ecossistema diz "executamos o Postgres na porta 5432 com estes
bancos de dados"; a camada de aplicativo diz "preciso de acesso ao banco de dados
`main` com estas variáveis de ambiente". O resolvedor conecta os dois.

## Propriedade da infraestrutura {#infrastructure-ownership}

A descoberta de dependências responde o que um aplicativo precisa. Ela não concede a todo
nó permissão para provisionar essa dependência ou executar suas migrações. O campo
`infrastructureOwnership` de uma stack declara essa responsabilidade:

| Modo | Responsabilidade |
| --- | --- |
| `stack` (padrão) | A stack mescla os requisitos descobertos com as declarações de infraestrutura, provisiona os serviços e é responsável por suas migrações |
| `controller` | Uma alocação de nó local gerada inicia os aplicativos usando configurações de conexão fornecidas pelo controlador; seu `managedOrigin` identifica o projeto/stack de origem |
| `external` | A stack inicia os aplicativos contra serviços existentes configurados explicitamente; um operador externo é responsável pelo provisionamento e pelas migrações |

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
sua alocação de nó não deve reinterpretar os requisitos do aplicativo como novos
contêineres `sample/deployed`, substituir endpoints padrão de banco de dados/Redis nem reexecutar
migrações. A alocação gerada retém a configuração resolvida do aplicativo
e sua vinculação explícita de origem. Isso rege os estágios de provisionamento e migração
do Omnitron; os hooks de inicialização de propriedade do aplicativo ainda seguem a própria
configuração do aplicativo e devem respeitar a mesma política de propriedade.

Os modos sem propriedade aplicam-se apenas a alocações locais de aplicativos, não à stack
remota/de cluster do controlador. Eles rejeitam declarações de infraestrutura em nível de stack e
`serviceOverrides`, e ignoram padrões de ecossistema pertencentes a outras stacks;
forneça as conexões do aplicativo explicitamente. Uma stack proprietária
ainda pode usar substituições externas por serviço quando apenas algumas dependências
forem externas. Os diagnósticos de propriedade distinguem esses casos de um daemon
Docker indisponível. A prontidão externa permanece **desconhecida** até que a acessibilidade do endpoint,
as credenciais e o esquema sejam verificados por checagens apropriadas; ignorar o provisionamento
não é prova de que um banco de dados está pronto.

Uma atualização de propriedade pode liberar monitores em processo obsoletos quando uma stack deixa de
ser proprietária. Ela não interrompe nem remove contêineres, não altera volumes nem executa migrações.
Uma alocação legada com `managedOrigin`, mas sem modo de propriedade explícito, falha
de forma fechada até ser migrada. Uma configuração gerada mais antiga sem vinculação não pode ser identificada
pelo nome; ela precisa de uma vinculação de origem auditada e de um runtime compatível. O novo
gerador não corrige retroativamente nós em execução.

Uma parada de manutenção com `--keep-infrastructure` também retém uma política de
preservação durável. A inicialização com preservação revisada verifica novamente os recursos nativos
existentes sem provisionar nem reexecutar a configuração e as migrações. Inicializações simples
e inicialização automática não podem contornar essa política. Siga a [revisão de inicialização com preservação](./cli.md#restart-with-preserved-infrastructure)
ao retomar o release retido; escolha uma reconciliação revisada separadamente
apenas quando essas alterações forem intencionais.

## A prontidão inclui a configuração obrigatória do serviço {#readiness-includes-required-service-setup}

Um contêiner em execução, uma sonda de integridade nativa bem-sucedida e a configuração concluída do serviço
são fatos distintos. O Omnitron retém os três. Um preset com `postProvision` deve
terminar com sucesso antes que a infraestrutura fique pronta. A criação de banco de dados PostgreSQL
e das extensões necessárias, bem como a criação de buckets MinIO com acesso anônimo
desabilitado, são configurações obrigatórias. O sucesso parcial não permite que a stack relate
prontidão; o diagnóstico identifica a declaração que falhou.

Use `omnitron infra status --stack <project>/<stack>` ou `omnitron stack status
<project> <stack>` para ver o estado da configuração e o motivo. O Console mostra a mesma evidência
em Containers e na infraestrutura da stack. A coluna de integridade do Docker permanece como o resultado
da sonda nativa; ela pode indicar `healthy` ao lado de uma configuração com falha. `pending` significa que a configuração
não foi concluída, `ready` confirma a conclusão para a geração de contêiner observada
e `failed` inclui o motivo. Uma observação de configuração ausente é **não verificada**;
um daemon mais antigo ou uma listagem apenas nativa não pode comprovar que a configuração teve sucesso. Quando o
daemon local está indisponível, o comando `infra status` sem escopo rotula os dados apenas nativos.

Sem `--stack`, o inventário abrange esta máquina. Com `--stack example/dev`,
o controlador resolve o projeto e a stack públicos e, em seguida, seleciona os contêineres locais
pelos seus rótulos de propriedade registrados. Para uma stack remota ou de cluster, a resposta
vem de seus nós. Um nó que relata zero serviços é identificado separadamente
de um que não relatou seu inventário. A cobertura incompleta por nó retorna
um código de saída diferente de zero e preserva as linhas dos nós que responderam. Se o controlador
não conseguir resolver a stack solicitada, o comando relata a falha.

A configuração com falha é repetida com backoff limitado enquanto a integridade nativa permitir. Isso
não reinicia um contêiner que, de outro modo, está íntegro. Uma nova identidade de contêiner, horário de reinicialização
ou declarações de configuração alteradas invalidam a confirmação anterior. A transferência de backend
preserva as observações; a sondagem nativa não pode apagar uma configuração com falha. Um
backend mais antigo não aplica esses novos diagnósticos de configuração após um rollback.

Hooks de preset personalizados devem ser idempotentes e lançar uma exceção em qualquer falha de etapa obrigatória.
As extensões PostgreSQL devem existir na imagem selecionada. As novas tentativas de configuração do MinIO restauram
`anonymous=none` mesmo para um bucket criado por uma configuração mais antiga. Os erros de configuração
usam diagnósticos do Titan e ocultam credenciais de serviço conhecidas antes de limitar o texto.
Um resultado de prontidão de infraestrutura não atesta migrações de esquema de aplicativos,
serviços externos ou integridade de ponta a ponta do aplicativo; estes possuem verificações separadas.

A verificação de regressão nativa `node test/runtime/preset-readiness.mjs dist` (a partir de
`apps/omnitron` após o build) requer imagens de preset do PostgreSQL e MinIO em cache.
Ela cria apenas contêineres privados sem rede ou portas publicadas, com
CPU/memória limitadas e dados em memória, e remove exatamente esses contêineres em seguida.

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

Duas formas suportadas por entrada:

- **Atalho de preset** — `{ preset: 'postgres', config?: {...} }`. O
  registro de presets expande para um `IServiceRequirement` completo.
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

Ainda funciona para compatibilidade com versões anteriores, mas o mapa
unificado `services: { ... }` é a forma canônica daqui em diante.

## Camada de aplicativo — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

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

O resolvedor mescla isso com a declaração em nível de ecossistema
e produz a injeção de variáveis de ambiente por aplicativo.

### Booleanos abreviados {#shorthand-booleans}

| Declaração | Efeito |
| ---------- | ------ |
| `"database": true` | Cria automaticamente um banco de dados para este aplicativo no Postgres compartilhado; injeta `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Dica de dialeto (a arquitetura de presets suporta alternativas; apenas `postgres` vem integrado hoje) |
| `"redis": true` | Atribui automaticamente um índice de banco Redis no contêiner Redis compartilhado; injeta `REDIS_URL` |
| `"s3": true` | Bucket padrão no MinIO compartilhado (compilado a partir do Dockerfile do MinIO incluído, a menos que seja fixado via `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket nomeado com cota |

`database.dedicated` e `redis.dedicated` existem na interface TypeScript para compatibilidade futura, mas **não são lidos** pelo resolvedor — todo aplicativo em uma stack compartilha um contêiner PostgreSQL (bancos de dados separados) e um contêiner Redis (índices de BD separados). Use uma stack separada ou um host `serviceOverrides.external` explícito quando um aplicativo exigir um servidor isolado.

### Infraestrutura personalizada {#custom-infrastructure}

Para aplicativos que precisam de infraestrutura além dos presets, declare um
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

### Modelos de variáveis de ambiente {#env-variable-templating}

Os valores de `env` suportam três marcadores de modelo:

| Modelo | Resolve para |
| ------ | ------------ |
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

O aplicativo recebe literalmente `SEARCH_URL=http://localhost:9200` e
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

O **portão de infraestrutura** (`infrastructure-gate.ts`) bloqueia a inicialização do
aplicativo até que todo serviço `critical: true` esteja íntegro. Serviços não
críticos são melhor esforço.

## Substituições em nível de stack {#stack-level-overrides}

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — desabilita o provisionamento e aponta para um
  servidor existente.
- `docker: { ... }` — substitui a configuração do Docker.
- `bareMetal: { ... }` — substitui a configuração bare-metal.
- `startupTimeout?: number` — substitui o prazo limite de prontidão na inicialização (ms).
- `disabled: true` — ignora completamente este serviço para esta stack.

As substituições também podem ter escopo por aplicativo usando chaves
`<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provedor Docker {#docker-provider}

O Docker é o padrão para stacks `dev` / `test`. O provedor:

1. Faz o pull da imagem (se não estiver local).
2. Cria a rede do contêiner se estiver ausente.
3. Inicia o contêiner com as portas / volumes / variáveis de ambiente declarados.
4. Consulta o healthcheck do Docker até ficar saudável (ou atingir `startupTimeout`).
5. Reporta `ContainerState` ao resolvedor.

O ciclo de vida do contêiner é reconciliado — o provedor verifica periodicamente
se os serviços declarados correspondem aos contêineres em execução. Contêineres
com desvio de configuração são reiniciados; os órfãos são removidos.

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

Observe que `volumes` é um **mapa** (`name → path | spec`), não um array,
e as variáveis de ambiente do contêiner usam `environment` (não `env`). Não há
campo `privileged` / `capabilities`.

### Limites de recursos de contêineres {#container-resource-limits}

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
de RAM positivo deve ser de pelo menos 6 MiB; uma reserva não pode exceder um
limite rígido diferente de zero. A reserva é uma meta flexível, não um teto rígido.
Valor zero para memória ou CPU remove esse limite; isso não configura swap. Os
valores de CPU devem ser finitos, não negativos e exatamente representáveis em
nano CPUs. Um tamanho zero de memória compartilhada seleciona o padrão do Docker.
Quando presente, `docker.shmSize` de nível superior sobrescreve
`docker.resources.shmSize`.

A validação é executada antes da criação de redes, volumes ou contêineres. Após
a criação, o Omnitron verifica o `HostConfig` real do Docker, incluindo
substituições de cota de CPU; apenas um rótulo de especificação desejada não é
prova de que os limites estejam sendo aplicados. A mesma observação participa
da reconciliação de infraestrutura e da adoção de handoff.

**Implantações existentes:** versões anteriores podiam reter declarações de
recursos sem repassá-las ao Docker. A reconciliação agora reporta esses
contêineres como necessitando de recriação, incluindo serviços com estado.
Inspecione o plano, os volumes nomeados, as fixações de imagem e os limites
reais antes de uma janela de manutenção. Um handoff de backend deve rejeitar
infraestrutura incompatível em vez de aceitá-la silenciosamente; IDs de
contêineres substitutos são esperados quando a recriação é necessária. Volumes
nomeados existentes são reutilizados, mas a substituição do contêiner
interrompe o serviço.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Volumes nomeados são criados sob demanda e sobrevivem a reinicializações de
contêineres. Bind mounts leem diretamente dos caminhos do host.

## Provedor bare-metal {#bare-metal-provider}

Para stacks `prod` (ou sempre que você não quiser Docker), declare dicas de
provisionamento bare-metal. Elas informam ao Omnitron como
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

Para um host externo que você não gerencia, prefira um `serviceOverride` da
stack com `external: { host, ports }` (veja abaixo) — isso desativa o
provisionamento e apenas conecta a comunicação.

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
a configuração bare-metal descreve instalação + layout em disco. Endpoints externos
ativos são conectados via `serviceOverrides.external`.

### Rastreamento de pacotes do host {#tracking-host-packages}

Declare as dependências do host sob a variante bare-metal que as consome. Por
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
Configure-o no nó com uma chave `Signed-By` com escopo definido. Sem um repositório,
a política APT do host seleciona o candidato. Uma dependência systemd como
`Requires=tor@default.service` ordena os serviços e não carrega restrição de
versão de pacote.

`omnitron infra inspect <project>/<stack>` lê índices locais e reporta versões
instaladas e candidatas, bloqueios de pacotes e incompatibilidades de origem.
Administradores podem ler as mesmas evidências em **Stacks → Diagnose → Inspect hosts**
no Console. O provisionamento da stack atualiza as listas de pacotes em um
diretório de estado APT privado sem privilégios `0700` antes de resolver as
versões. A pré-visualização lista quaisquer novas dependências transitivas. O
provisionamento verifica a seleção novamente e recusa remoções, downgrades,
alterações em outros pacotes instalados ou um conjunto de dependências alterado.
Scripts de mantenedor do pacote podem reiniciar serviços, portanto revise uma
atualização ao vivo em uma janela de manutenção. As verificações de pacotes são
executadas na inspeção e no provisionamento. Configure manutenção agendada de
patches no host quando precisar de atualizações entre implantações.

Para serviços bare-metal distribuídos como arquivos compactados verificados em
vez de pacotes da distribuição, declare `binaryRelease` (`name`, `version`,
`executables` e `archives[arch]` por arquitetura com `url`, `sha256` e
`directory` opcional). O provisionamento verifica o resumo criptográfico do
arquivo e extrai os executáveis em `/opt/omnitron/binaries/<name>/<version>`
usando o verificador Python 3.9+ do host.

O preset `tor` do Docker tem um ciclo de vida de pacotes separado. Seu
entrypoint Alpine 3.24 resolve o Tor a partir do branch estável na inicialização,
inclusive quando o contêiner já possui um pacote instalado. Processos em execução
mantêm seus binários atuais até serem reiniciados. Inspecione o proxy do sistema
e o gateway onion de forma independente.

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

`omnitron infra status` / `omnitron infra ps` imprimem isso.

A saúde é uma sondagem atual do Docker apenas enquanto o contêiner está `running`.
Um contêiner parado, pausado ou reiniciando reporta seu status de ciclo de vida
e `health: none`; a sondagem salva do Docker da execução anterior não é
reutilizada como veredito atual. `startedAt` e `healthCheck` (`{ completedAt, exitCode }`)
são preenchidos em `IStackInfraStatus['services'][name]` apenas quando o contêiner
está `running`, `exitCode` é um inteiro seguro e a comparação com precisão de
nanossegundos confirma `completedAt >= startedAt` — sondagens de uma encarnação
anterior do contêiner são descartadas mesmo dentro do mesmo milissegundo.
`healthCheck` é metadado diagnóstico da última sondagem nativa concluída
(distinto de `health` agregado, e pode se repetir entre consultas enquanto
nenhuma sondagem mais recente tiver sido concluída). A admissão de preservação
e o `doctor` (`infra.health-probe`) exigem sondagens nativas recentes: a string
agregada `healthy` do Docker não basta mais se a última sondagem concluída para
o `(containerId, startedAt)` atual estiver ausente, obsoleta (mais antiga que
60 segundos por padrão ou `interval + timeout`) ou com falha (`exitCode !== 0`
ou `failingStreak > 0`); a verificação prévia de preservação bloqueia com
`probe-unverified`. Falhas de saída, mortes por OOM e seus motivos permanecem
disponíveis em `error`. A mesma leitura alimenta a CLI, o Console (**Not ready**)
e a topologia.

Após uma reinicialização local do daemon Docker, contêineres `always`/`unless-stopped`
retidos que encerraram com código `255` são recuperados automaticamente quando um
irmão reiniciou em até dois minutos, e um gateway de checkout recarregado
verifica suas árvores montadas e bytes Lua em relação aos workers substitutos
(use `omnitron stack revalidate --checkout-restart` ou `xec update revalidate`
para conectar backends mais antigos).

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
uma stack que já está em execução continua sendo idempotente e não implanta alterações
de configuração.

Uma imagem, variável de ambiente, montagem, comando ou verificação de integridade
nativa alterada passa pela reconciliação normal de especificação. Apenas os contêineres
afetados são recriados; serviços inalterados mantêm suas identidades nativas. Volumes
nomeados permanecem no lugar. Alterar a configuração de banco de dados ou bucket invalida
seu resultado anterior de prontidão, mesmo que a especificação do contêiner não tenha
mudado, e a configuração obrigatória precisa ter sucesso novamente. A substituição de
contêiner pode interromper o serviço afetado: planeje essa interrupção e verifique a
compatibilidade de dados/esquema antes de aplicar uma declaração alterada.

O candidato completo é resolvido antes de substituir a definição anterior. Varreduras
de integridade anteriores, reconciliação nativa e limpeza de endpoints são drenadas
primeiro. Provisionamento concorrente, parada, atualização de propriedade ou transferência
de backend não podem confirmar silenciosamente uma operação conflitante para a mesma
stack. Uma nova tentativa com falha mantém o observador e o estado desejado aceito para
diagnóstico e nova tentativa. Uma resolução inválida deixa a definição anterior intacta.

Excluir uma declaração desvincula o seu observador; isso **não** exclui esse contêiner
nem seus dados. A remoção explícita ainda exige o caminho normal de parada revisada para
os recursos pertencentes à stack. A atualização de propriedade apenas para monitoramento
também permanece separada: ela não pode alterar a especificação de um contêiner retido.

Execute `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
a partir de `apps/omnitron` após o build para exercitar a reconfiguração nativa, a nova
tentativa idempotente e a parada/início revisada com um sentinela de volume retido. O
fixture usa dois contêineres isolados a partir da imagem em cache `alpine:3.24`, não
publica portas e remove apenas seus próprios contêineres e volume temporário após a
verificação.

### Um contêiner que você parou volta a rodar {#a-container-you-stopped-comes-back}

Este é o comportamento que os operadores encontram primeiro e é fácil confundi-lo com
outra coisa. **Um serviço declarado que não está em execução é iniciado novamente em
um tick** — até 30 segundos após você tê-lo parado, o `docker stop` parece ter sido
desfeito. O daemon registra `Service not running — auto-restarting`.

Vale saber disso antes de tentar reproduzir uma indisponibilidade na infraestrutura:
`docker stop sample-dev-redis` dura apenas até o próximo tick de reconciliação, em vez
de manter o serviço parado. O próprio `RestartCount` do contêiner permanece `0` — o
Docker não fez isso — enquanto `StartedAt` avança, que é como você diferencia isso de
uma política de reinicialização do Docker. Para manter um serviço parado, pare-o por
meio de `omnitron infra down` (que é uma intenção declarada, não um desvio que o
reconciliador corrige) ou execute um contêiner descartável que o daemon não gerencia.

### Quando ele para de tentar {#when-it-stops-trying}

Uma reinicialização com falha entra em backoff exponencial: 30 segundos, dobrando até
um teto de 15 minutos. A recuperação de um contêiner em execução marcado como
**unhealthy** usa o mesmo atraso e contabiliza toda tentativa de recriação, incluindo
uma criação bem-sucedida cujo novo contêiner não se tornou saudável. O estado `starting`,
integridade desconhecida e uma chamada de criação bem-sucedida não estabelecem
recuperação. Um contêiner em execução observado como `healthy` (ou que não declara
nenhuma sonda nativa), sem falhas na configuração obrigatória, limpa o atraso. O backoff
permanece visível no log de diagnóstico do daemon.

A recuperação de um estado não saudável exige todos os itens a seguir:

- Sondas Docker distintas, concluídas e com falha para o mesmo ID completo do
  contêiner e `StartedAt`; reler um resultado em cache não conta como outra falha.
- Pelo menos 60 segundos desde a primeira observação válida dessa encarnação não
  saudável, com uma nova falha no prazo ou após ele.
- Uma última sonda com no máximo 60 segundos, não datada no futuro nem antes do início
  atual do contêiner. Evidências nativas ausentes ou inválidas deixam o contêiner no
  lugar e registram por que a recuperação está aguardando.
- Um atraso de nova tentativa expirado e uma inspeção nativa recente imediatamente antes
  da remoção. Um contêiner recuperado, reiniciado ou substituído cancela essa decisão.

O próprio estado `restarting` do Docker é deixado para sua política nativa de
reinicialização. A recuperação automática de integridade e o provisionamento comum usam
a mesma trava de mutação por contêiner, e ambos são drenados antes que a propriedade de
monitoramento seja transferida. Apenas o ID nativo exato com os rótulos de alocação da
Omnitron correspondentes pode ser removido. A saída do comando da sonda é excluída de
`healthCheck`; os metadados contêm apenas o horário de conclusão e o código de saída, de
modo que a saída do comando não possa vazar por meio desse campo de diagnóstico.

A transferência de backend mantém evidências nativas de falha e atrasos de nova
tentativa. Importar um snapshot mais antigo inicia uma nova janela de confirmação:
contagens históricas de sondagens não podem comprovar falhas distintas. Um rollback para
um backend mais antigo restaura a política de recuperação daquela versão; ele não retém
as garantias de segurança mais novas.

Para verificar os timestamps reais de sonda do Docker e o período de tolerância
decorrido, execute `node test/runtime/native-health-recovery.mjs dist` a partir de
`apps/omnitron` após o build. Ele usa uma imagem em cache `alpine:3.24` em um contêiner
descartável com 0,25 CPU, 32 MiB de memória, sem rede, portas ou volumes. Ele observa a
falha real e a recuperação por pelo menos 60 segundos e depois remove apenas o seu próprio
contêiner.

## Limpador de endpoints fantasmas {#phantom-endpoint-janitor}

Aplicações que travam ou são removidas deixam para trás injeções de variáveis de
ambiente obsoletas no armazenamento de estado. O limpador de endpoints fantasmas varre
esses registros:

- Endpoints referenciados apenas por aplicações removidas → marcados como fantasmas.
- Endpoints fantasmas mais antigos que a janela de retenção são descartados do
  armazenamento de estado.
- Os contêineres Docker subjacentes não são removidos, a menos que isso seja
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

A string antes de `:` é o nome lógico usado em templates; o `{ secret: 'X' }` refere-se
a uma chave no armazenamento criptografado de segredos do daemon (`omnitron secret set X ...`).
Os segredos são resolvidos **no momento da injeção** — nunca gravados em disco.

## Verificações de integridade por serviço {#health-checks-per-service}

Uma verificação de integridade é um único par discriminado `{ type, target }`, não um
conjunto de blocos de sonda aninhados:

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

Quatro tipos de sonda — `http`, `tcp`, `command` e `jsonrpc` (para daemons JSON-RPC 2.0
e nós RPC). O portão de infraestrutura usa essas sondas para decidir quando desbloquear o
portão de inicialização para aplicações dependentes.

### Sondas JSON-RPC limitadas e contas privadas de sonda {#bounded-jsonrpc-probes}

Verificações de integridade JSON-RPC mantêm seu comando `CMD-SHELL` existente e o
`containerSpecHash`, a menos que você habilite `boundedProbe: true` (um
`docker.healthCheck` explícito sempre tem precedência). Alternar `boundedProbe` altera
a verificação de integridade imutável do Docker e exige substituição revisada do
contêiner em ambas as direções (`--infrastructure preserve` recusa incompatibilidades de
especificação):

- **Timeouts orçados e flags seguras do `curl`:** Exige `timeout >= 2ms` externo do
  Docker (padrão `'10s'`). A Omnitron orça o tempo total de transferência em 80% do
  timeout do Docker e o timeout de conexão na metade disso até `2s` (mínimo `1ms`; por
  exemplo, `10s` → `2s` de conexão, `8s` em `--max-time`) e executa
  `curl -q -sf --globoff --noproxy '*'` (desabilitando `.curlrc`, proxies e globbing de
  URL). Sem `requireResult`, substitui o shell externo por
  `exec curl ... --output /dev/null`.
- **Validação estrita de JSON-RPC 2.0 (`requireResult: true`):** Exige
  `boundedProbe: true`, `curl` 8.4+ e `jq` dentro do contêiner. Limita o tamanho da
  resposta com `--max-filesize 65536` (64 KiB) e verifica código de saída `0` do curl,
  HTTP `200` e um único objeto JSON-RPC 2.0 (`jsonrpc == "2.0"`, `id == "health"`, sem
  campo `error`, `has("result")`, `.result != null` — `false` e `0` são válidos — e
  números finitos). A ausência de `jq` faz a sonda falhar; o corpo e os erros de análise
  são descartados para que a saída da sonda não possa vazar.
- **Credenciais de sonda provisionadas pelo cofre (`probeNetrcFile` / `probeNetrcAuth`):**
  Provisione ou rotacione credenciais com
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  que grava `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` em um diretório
  `0700`). Monte o **diretório pai** como somente leitura (`readonly: true`, nunca um
  bind direto de arquivo, o que fixa o inode antigo entre rotações atômicas) em
  `docker.volumes`, depois defina `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` e omita `auth` inline.
  Daemons autenticados por cookie exigem um `command` personalizado ou
  `docker.healthCheck`.

## Integração com gateway de API {#api-gateway-integration}

Quando `gateway` está configurado (preset ou personalizado), a Omnitron materializa uma
configuração do OpenResty a partir do seu `configDir` mais mapas de upstream gerados
automaticamente (renderizados por `gateway-render.ts` e `presets/gateway-openresty.ts`).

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

Isso significa que o processo da sua aplicação pode mudar de porta e a configuração do
nginx escrita pelo operador não muda — o mapa de upstream gerado sempre aponta para a
localização atual. Defina `GATEWAY_UPSTREAM_TRANSPORT=unix` ao rotear para sockets locais
de domínio Unix; a Omnitron só abre regras condicionais de firewall TCP no host quando
upstreams TCP exigem isso.

## Ingresso público gerenciado pelo host {#host-owned-public-ingress}

Em hosts Linux de produção multilocatário, o `OmnitronInfra` mantém um único contêiner público do OpenResty de forma independente dos stacks de aplicação e das reinicializações do daemon. Ele possui rótulos `omnitron.host-ingress.*` dedicados e omite deliberadamente `omnitron.managed`, além dos rótulos de projeto e stack, para que remoções de stack e comandos `infra down` comuns nunca o selecionem. O estado e os snapshots privados e imutáveis de certificados ficam em `~/.omnitron/host-ingress` (faça backup com permissões restritivas); a publicação usa `--pull never` com uma imagem fixada por digest `@sha256:...`, um bloqueio `flock` do Linux e limites restritos de contêiner (`1` worker, `1` CPU, `256 MiB` de RAM, `64` PIDs, `64 MiB` de tmpfs).

Configure o host uma única vez (as configurações são imutáveis após definidas; o listener de controle faz bind apenas em `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` especifica `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` e `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` ou `{ "mode": "direct", "trustedCidrs": [] }`). Hosts HTTP desconhecidos e SNIs TLS desconhecidos são rejeitados.

As aplicações publicam rotas por meio de gerações compare-and-swap indexadas pela tupla completa de proprietário `(project, stack, app)` (`expectedGeneration: null` apenas na primeira publicação; os upstreams são restritos aos endereços literais `127.0.0.1` ou `::1`; `maxBodyBytes` tem padrão de `16 MiB`, com limites entre `1` e `128 MiB`):

| Comando | Efeito |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status somente leitura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Verificação de admissão somente leitura (propriedade, portas reservadas, esquema, correspondência de SAN/chave do certificado; informa `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging imutável + `nginx -t` real sem modificar `current` (`nativeConfigValidated: true`, retorna `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publicação atômica de symlink + confirmação de geração em loopback (suporta `preparedOwnerRevision` e `takeover` legado inicial) |
| `omnitron --json infra ingress remove <manifest>` | Remove um proprietário `(project, stack, app)` mantendo os demais locatários intactos |
| `omnitron --json infra ingress restore <manifest>` | Reverte um proprietário para `fromGeneration` protegido por `expectedGeneration` + `expectedOwnerRevision` sem afetar outros locatários |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Reverte a transferência inicial de origem legada de sequência 1 antes que um segundo locatário ingresse |
| `omnitron --json infra ingress recover` | Conclui ou reverte um diário de publicação ou takeover interrompido após uma falha |

Para colocar um locatário em manutenção durante uma implantação sem perturbar os outros locatários, preserve seus domínios, TLS e `reservedPorts` e substitua seus locations por `[{ "path": "/", "deny": 503 }]` (retorna `503`, `Retry-After: 60`, `Cache-Control: no-store`). Para a migração inicial a partir de uma origem em rede de host pertencente à aplicação, forneça um descritor `takeover` (`containerId`, `containerName`, `expectedLabels` e sondagem de `certificateSha256` DER folha fixada) no primeiro `validate`/`apply`; `stack start --infrastructure preserve --dry-run` rastreia o predecessor verificado em `retainedIngress`. Agora, um `stack stop` completo pode concluir a remoção do projeto original depois que suas rotas forem retiradas, verificando a geração de atendimento posterior, o proxy de host ativo e a identidade do predecessor aposentado, enquanto bloqueia a recriação automática durante uma parada incompleta. Consulte [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md).

## Raízes de armazenamento e reservas em lote {#storage-roots-and-batch-reservations}

Jobs de longa duração que expandem volumes locais ou armazenamento de objetos MinIO podem coordenar capacidade por meio de reservas SQLite gerenciadas pelo controlador, em vez de disputar espaço livre em disco. Salve as identidades locais de sistema de arquivos da instância (`device` + `inode`) para imagens de VM, armazenamento de apoio e diretórios temporários com `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (valores iniciais podem ser definidos via `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` e `OMNITRON_STORAGE_SCRATCH_ROOT`, persistidos em `SavedDaemonConfig.storageRoots` e nunca expostos nas configurações RPC do daemon). Em um daemon mestre gerenciado com raízes de armazenamento virtuais configuradas, essas mesmas raízes também ativam a [proteção de reserva de métricas do controlador](./observability.md#metric-persistence-and-confirmation).

Dois subcaminhos públicos expõem os utilitários compartilhados de admissão e orçamento:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`) — reserva o pico de crescimento entre dispositivos compartilhados, limites por ponto de montagem e raízes de VM/apoio/temporário (considerando crescimento de `2x` em `minio-data`), envia cada lote com base em uma observação recente (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`, `settleStorage`) e preserva tíquetes pendentes entre reinicializações do controlador. Passe `observedSettlement: true` em `StorageBatch` para exigir igualdade exata do tíquete em `submitStorage`/`settleStorage` e uma nova observação pós-gravação (`settleStorage({ ticket, outcome, snapshot })`) correspondente ao proprietário e à topologia atuais antes de devolver a capacidade (se um controlador legado omitir `observedSettlement: true` na concessão retornada, `runStorageBatch` cancela a reserva não enviada e retorna `{ state: 'reconcile', batch }` em vez de recorrer a uma gravação desprotegida). Após uma resposta perdida, reconcilie via `OmnitronInfra.storageStatus` antes de liquidar ou enviar novamente.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — calcula a reserva por sistema de arquivos (1/64 da capacidade limitada entre 1 e 8 GiB) e a margem de gravação do MinIO (piso de 1% mais 1 GiB para partes de tamanho desconhecido ou `2x` para partes de tamanho conhecido). A opção **Containers → Check space** da Console e `omnitron doctor --volumes-only` leem essas mesmas margens.

### Jobs de armazenamento confiáveis e diário local limitado {#trusted-storage-jobs}

Para agendadores confiáveis que precisam sobreviver a falhas de workers sem executar em duplicidade nem devolver capacidade reservada prematuramente, combine `openStorageJournal` com `bindStorageJob` (consulte [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)):

- **Fixação de política (`StorageJobPolicy`)**: fixa `project`, `stack`, `job`, `expectedOwner`, até `32` destinos únicos `(service, role)` (`role` em `'postgres-data' | 'postgres-wal' | 'minio-data'`, `containerId` hexadecimal de 64 caracteres, `startedAt`, `mount` absoluto, `maxBytes` positivo) e `maxScratchBytes` opcional. Qualquer fixação de `'postgres-data'` exige uma fixação correspondente de `'postgres-wal'` para o mesmo `service` (e vice-versa).
- **Invariantes de runtime e sistema de arquivos (`openStorageJournal`)**: carrega `node:sqlite` sob demanda e exige **POSIX + `node:sqlite` com `enableDefensive` e `StatementSync.prototype.iterate`** (linha de base testada: **Node.js 24.13.0**). O caminho do diário deve ser um caminho canônico sem symlinks dentro de um diretório `0700` pertencente a `process.getuid()`, com um arquivo de link único `0600` (`umask 077` recomendado) e uma `integrityKey` estável de 32 bytes armazenada fora do SQLite (zerada em `close()`). Passe `create: true` **uma única vez** durante o provisionamento e omita-o em inicializações comuns. Todos os metadados e registros por slot têm preenchimento de largura fixa e são selados com HMAC-SHA256 para que atualizações terminais nunca aumentem o banco de dados no limite de capacidade e nenhum ID de negócio, proprietário, ponto de montagem ou hash em texto simples apareça no disco.
- **Capacidade limitada (`StorageJournalFullError`)**: `maxEntries` tem padrão de `1024` IDs ao longo do ciclo de vida (incluindo entradas liquidadas e revertidas). `store.capacity()` informa `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — com `maxEntries = 1024`, `maxDatabaseBytes` é `8.25 MiB` (`(maxEntries + 32) * 8192`), `settlementReserveBytes` é `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) e `quotaBytes` é `25.75 MiB`. Esgotar o orçamento de IDs ou a cota do sistema de arquivos lança `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Execução versus recuperação**: chame `store.approve(approval)` apenas para uma operação autorizada ainda não vista, persista a `StorageJobKey` retornada e execute `jobs.run(key.id)`. `run(id)` usa `observedSettlement: true`, verifica o proprietário atual e o recibo antes de consumir a única reivindicação durável de liquidação (preservando a elegibilidade de liquidação caso o acesso expire durante a leitura final do recibo) e retorna `{ state: 'reconcile', batch }` em qualquer resultado incerto. Após uma reinicialização, reabra o diário sem `create: true`, verifique `store.matchesApproval(reconstructed, savedKey)` e chame `jobs.reconcile(savedKey.id)` — `reconcile` nunca reserva, envia nem executa novo trabalho e nunca chama `approve()`.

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

Ao migrar um stack para fora de infraestrutura legada gerenciada pelo host (`postgres`, `minio`, `nominatim`), o `OmnitronRetainedBindings` (`omnitron retained-bindings`) é executado pelo socket Unix local como um protocolo explícito de custodiante usando selagem bilateral Ed25519 + X25519 ECDH-ES/A256GCM:

| Comando | Efeito |
| ------- | ------ |
| `omnitron retained-bindings identity` | Exibe a identidade de chave pública do custodiante para selagem bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Aprova um tíquete revisado de vínculo legado em relação ao digest exato da sua declaração |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sela ou aplica uma cápsula de vínculo aprovada a um novo arquivo de saída |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoga um tíquete de vínculo aprovado anteriormente |

## Superfície da CLI {#cli-surface}

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona toda a infraestrutura |
| `omnitron infra down` | Para e remove contêineres autônomos próprios pelos seus IDs Docker observados. Seus volumes são mantidos. A flag legada `--volumes` retorna um erro. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventário do host local ou contêineres observados e configuração do stack selecionado |
| `omnitron infra logs [service] [-f] [-n N]` | Acompanha os logs dos contêineres |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL do stack local ou executa SQL uma vez. O comando retorna o status de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis do stack local ou executa um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Revisa, executa ou inspeciona migrações para um stack registrado (incluindo migrações locais preparadas de release com `--release --ledger`) ou executa scripts de migração autônomos do workspace em ordem de dependência. Consulte [Migrações de banco de dados](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recria contêineres autônomos próprios e reutiliza seus volumes existentes. |

Quando vários stacks tiverem o mesmo serviço em um host, selecione explicitamente o stack proprietário. A CLI faz a correspondência dos rótulos de projeto e stack e abre o contêiner inspecionado por ID. Um banco de dados de aplicação com escopo ausente encerra o comando com erro. Para um stack remoto, abra um terminal em seu nó e execute o comando lá.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referência completa: [CLI / Infraestrutura](./cli.md#infrastructure).

## Modos de falha {#failure-modes}

| Sintoma | Causa | Solução |
| ------- | ----- | ------- |
| Aplicação travada em "waiting for infrastructure" | Serviço crítico não saudável ou excedendo o tempo limite | Execute `omnitron infra status` para verificar; aumente `startupTimeout` |
| `omnitron infra up` relata colisão de portas | Duas stacks competindo pela mesma porta | Use `portOffsets` nas configurações da stack |
| O reconciliador continua recriando um contêiner | A imagem mudou, mas o cache está desatualizado | Execute `docker pull` ou `omnitron infra reset` |
| Variáveis de ambiente fantasma na aplicação | Declaração de serviço antiga não limpa | O coletor de fantasmas trata isso automaticamente; execute novamente após a janela de retenção |
| O health check passa, mas a aplicação não consegue conectar | Firewall de rede / incompatibilidade na rede Docker | Verifique se o contêiner está na rede correta; confira `omnitron infra logs <service>` |

## Antipadrões {#anti-patterns}

- **Definir `DATABASE_URL` diretamente no código da aplicação.** Todo o propósito
  do subsistema é injetá-la. Leia `process.env.DATABASE_URL`.
- **Omitir `critical: true` em serviços essenciais.** Sem isso,
  a aplicação inicia antes que o banco de dados esteja pronto e falha
  bruscamente. O padrão é `true`; mantenha-o.
- **Compartilhar uma instância `redis` entre dev e staging sem offsets de
  banco de dados.** Os espaços de chaves colidem. Use `portOffsets` e
  `redisDbOffset`.
- **Usar a reinicialização de contêiner para limpar um banco de dados.** O reset preserva volumes nomeados. Use o procedimento de manutenção revisado do próprio banco de dados para alterar seu conteúdo.
- **Incorporar segredos em templates de ambiente como literais.** Use o
  template `${secret:X}`; o daemon descriptografa no momento da injeção.
- **Ignorar o resolvedor para escrever Docker compose manualmente.**
  Divergências em relação ao `omnitron.config.ts` causam instabilidade contínua no reconciliador.

## Prontidão antes do provisionamento {#readiness-before-provisioning}

Use `omnitron stack diagnose <project> <stack>` ou **Stacks → Diagnose** antes
de iniciar um ambiente. Trata-se de uma observação, não de uma execução simulada (dry-run)
dos hooks da aplicação. Ele resolve o plano de infraestrutura local usando o mesmo
resolvedor do provisionamento, sem reservar portas nem registrar um novo proprietário.

Requisitos de banco de dados e bucket inferidos automaticamente preservam substituições
explícitas de porta ou credenciais. Declarações conflitantes para o mesmo contêiner recusam
o plano em vez de escolher silenciosamente a especificação da primeira aplicação.
Um preset de serviço inválido falha na resolução em vez de recorrer a um plano
legado diferente. Consulte os [relatórios de prontidão do Console](./console.md#stacks) para cobertura e
os [códigos de saída da CLI](./cli.md#stack-management) para automação.

## Veja também {#see-also}

- [Configuração](./configuration.md) — onde `infrastructure: { ... }` fica definido
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referência de serviços](./services-reference.md) — métodos de `OmnitronInfra`
- [Arquitetura](./architecture.md#infrastructure-subsystem) — onde isso se encaixa
