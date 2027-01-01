---
sidebar_position: 8
id: "pt-br/omnitron/infrastructure"
slug: "/pt-br/docs/omnitron/infrastructure"
title: "Infraestrutura"
description: "Provisionamento declarativo de Postgres / Redis / S3 / contêineres personalizados."
locale: "pt-br"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e0cf3009a85e6383"
---

# Infraestrutura {#infrastructure}

O Omnitron trata a infraestrutura como **dependências declarativas dos
seus aplicativos**. Um aplicativo declara o que precisa (um banco de dados Postgres,
uma instância Redis, um daemon de blockchain personalizado, qualquer coisa). A
stack proprietária provisiona os serviços ausentes, resolve os parâmetros de conexão e
os injeta na inicialização do aplicativo. Uma alocação de nó ou uma stack gerenciada externamente usa
configurações de conexão explícitas sem provisionar outra cópia desses serviços.

Use o [espaço de trabalho de topologia](./topology.md) para inspecionar posicionamentos e vínculos.
O reparo entre nós, o posicionamento com base em recursos e a recuperação de dados seguem o
[design do plano de controle](./resilient-control-plane.md); provisionar um contêiner por si só
não implementa essas garantias.

Verificado em `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — serviço orquestrador
- `service-resolver.ts` — escolhe o provedor certo por stack
- `container-runtime.ts` — provedor Docker
- `stack-infra-manager.ts` — ciclo de vida por stack
- `server-registry.ts` — registro de conexões bare-metal
- `config-normalizer.ts` — validação de esquema
- `host-ingress.service.ts` — ciclo de vida do ingress de host compartilhado
- `host-ingress-config.ts` — configuração do gateway de host
- `infrastructure-gate.ts` — barreira de prontidão (bloqueia a inicialização do aplicativo até que as dependências estejam íntegras)
- `phantom-endpoint-janitor.ts` — limpeza de resoluções inativas
- `presets/` — presets integrados (postgres, redis, minio, openresty, tor)
- `runtime/` — contratos de runtime do provedor
- `types.ts` — tipos públicos
:::

## Duas camadas de declaração {#two-layers-of-declaration}

| Camada | O que você declara | Onde |
| ----- | ---------------- | ----- |
| **Ecossistema** | Quais serviços existem para todo o projeto | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplicativo** | O que este aplicativo específico precisa | `config/default.json` → `omnitron: { ... }` |

A camada de ecossistema diz "executamos o Postgres na porta 5432 com estes
bancos de dados"; a camada de aplicativo diz "preciso de acesso ao banco de dados
`main` com estas variáveis de ambiente". O resolvedor conecta as duas
camadas.

## Propriedade da infraestrutura {#infrastructure-ownership}

A descoberta de dependências responde ao que um aplicativo precisa. Ela não concede a cada
nó permissão para provisionar essa dependência ou executar suas migrações. O campo
`infrastructureOwnership` de uma stack declara essa responsabilidade:

| Modo | Responsabilidade |
| --- | --- |
| `stack` (padrão) | A stack mescla os requisitos descobertos com as declarações de infraestrutura, provisiona os serviços e é responsável pelas suas migrações |
| `controller` | Uma alocação de nó local gerada inicia aplicativos usando configurações de conexão fornecidas pelo controlador; seu `managedOrigin` identifica o projeto/stack de origem |
| `external` | A stack inicia aplicativos usando serviços existentes configurados explicitamente; um operador externo é responsável pelo provisionamento e pelas migrações |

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
contêineres `sample/deployed`, substituir endpoints padrão de banco de dados/Redis nem executar
migrações novamente. A alocação gerada retém a configuração resolvida do aplicativo
e seu vínculo de origem explícito. Isso rege os estágios de provisionamento e migração
do Omnitron; os hooks de inicialização próprios do aplicativo ainda seguem a própria
configuração do aplicativo e devem respeitar a mesma política de propriedade.

Os modos não proprietários se aplicam apenas a alocações locais de aplicativos, não à stack
remota/cluster do controlador. Eles rejeitam declarações de infraestrutura no nível de stack e
`serviceOverrides`, e ignoram padrões de ecossistema pertencentes a outras stacks;
forneça as conexões do aplicativo explicitamente. Uma stack
proprietária ainda pode usar sobrescritas externas por serviço quando apenas algumas dependências
são externas. Os diagnósticos de propriedade distinguem esses casos de um daemon Docker
indisponível. A prontidão externa permanece **desconhecida** até que a acessibilidade do endpoint,
as credenciais e o esquema sejam verificados por checagens apropriadas; ignorar o provisionamento
não é prova de que um banco de dados está pronto.

Uma atualização de propriedade pode liberar monitores obsoletos em processo quando uma stack deixa de ser
proprietária. Ela não para nem remove contêineres, não altera volumes nem executa migrações.
Uma alocação legada com `managedOrigin`, mas sem modo de propriedade explícito, falha de modo
fechado (fail-closed) até ser migrada. Uma configuração gerada mais antiga e sem vínculo não pode ser identificada
pelo seu nome; ela precisa de um vínculo de origem auditado e de um runtime compatível. O novo
gerador não corrige retroativamente nós em execução.

Uma parada de manutenção com `--keep-infrastructure` também retém uma política durável
de preservação. A inicialização com preservação revisada verifica novamente os recursos nativos
existentes sem provisionar nem executar novamente a configuração inicial e as migrações. Inicializações simples
e a inicialização automática não podem contornar essa política. Siga a [revisão de inicialização com preservação](./cli.md#restart-with-preserved-infrastructure)
ao retomar a versão retida; escolha uma reconciliação revisada separadamente
apenas quando essas alterações forem intencionais.

## A prontidão inclui a configuração obrigatória de serviços {#readiness-includes-required-service-setup}

Um contêiner em execução, uma sonda de integridade nativa bem-sucedida e a configuração de serviço concluída
são fatos distintos. O Omnitron retém os três. Um preset com `postProvision` deve
concluir com sucesso antes que a infraestrutura fique pronta. A criação do banco de dados
PostgreSQL e das extensões obrigatórias, bem como a criação de buckets MinIO com acesso anônimo
desabilitado, são configurações obrigatórias. O sucesso parcial não permite que a stack se reporte
como pronta; o diagnóstico identifica a declaração que falhou.

Use `omnitron infra status --stack <project>/<stack>` ou `omnitron stack status
<project> <stack>` para ver o estado e o motivo da configuração. O Console mostra as mesmas evidências
em Contêineres e na infraestrutura da stack. A coluna de integridade do Docker permanece sendo o resultado da
sonda nativa; ela pode exibir `healthy` ao lado de uma configuração com falha. `pending` significa que a configuração
não foi concluída, `ready` confirma a conclusão para a geração de contêiner observada
e `failed` inclui o motivo. Uma observação de configuração ausente é **não verificada**;
um daemon mais antigo ou uma listagem apenas nativa não pode provar que a configuração foi bem-sucedida. Quando o
daemon local está indisponível, o comando `infra status` sem escopo rotula os dados apenas nativos.

Sem `--stack`, o inventário abrange esta máquina. Com `--stack example/dev`,
o controlador resolve o projeto e a stack públicos e, em seguida, seleciona os contêineres locais
pelos seus rótulos de propriedade registrados. Para uma stack remota ou em cluster, a resposta
vem de seus nós. Um nó que reporta zero serviços é identificado separadamente
de um nó que não reportou seu inventário. A cobertura incompleta por nó retorna
um código de saída diferente de zero e preserva as linhas dos nós que responderam. Se o controlador
não conseguir resolver a stack solicitada, o comando reporta a falha.

A configuração que falhou é tentada novamente com backoff limitado enquanto a integridade nativa permitir. Isso
não reinicia um contêiner que de outra forma está íntegro. Nova identidade de contêiner, horário de
reinicialização ou declarações de configuração alteradas invalidam a confirmação anterior. A transferência
de backend preserva as observações; a sondagem nativa não pode apagar uma configuração com falha. Um
backend mais antigo não aplica esses novos diagnósticos de configuração após o rollback.

Os hooks de preset personalizados devem ser idempotentes e lançar uma exceção em caso de falha em qualquer etapa obrigatória.
As extensões do PostgreSQL devem existir na imagem selecionada. As novas tentativas de configuração do MinIO restauram
`anonymous=none` mesmo para um bucket criado por uma configuração mais antiga. Os erros de configuração
usam diagnósticos do Titan e ocultam credenciais de serviço conhecidas antes de limitar o texto.
Um resultado de prontidão da infraestrutura não atesta migrações de esquema do aplicativo,
serviços externos ou integridade de ponta a ponta do aplicativo; esses itens possuem verificações separadas.

A verificação nativa de regressão `node test/runtime/preset-readiness.mjs dist` (a partir de
`apps/omnitron` após o build) requer imagens de preset PostgreSQL e MinIO em cache.
Ela cria apenas contêineres privados sem rede nem portas publicadas, com CPU/memória
limitadas e dados em memória, e remove exatamente esses contêineres depois.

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
  registro de presets expande para um `IServiceRequirement` completo.
- **Requisito completo** — objeto `IServiceRequirement` direto para
  serviços personalizados.

### Presets integrados {#built-in-presets}

| Preset | Tipo | Portas padrão | Observações |
| ------ | ---- | ------------- | ----------- |
| `postgres` | banco de dados | `5432` | Extensões, bancos de dados e versão configuráveis |
| `redis` | cache | `6379` | Política de maxmemory configurável |
| `minio` | armazenamento | `9000` (API), `9001` (console) | Buckets, cota, público/privado |
| `openresty` | gateway | `8080` | Monta `configDir`, Lua com recarregamento a quente |
| `tor` | daemon | configurável | Suporte a serviço oculto |

Os presets são versionados: atualizar a versão do Omnitron pode alterar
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

Ainda funciona para compatibilidade com versões anteriores, mas o mapa unificado
`services: { ... }` é a forma canônica daqui em diante.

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

O resolvedor mescla isso com a declaração no nível de ecossistema
e produz a injeção de variáveis de ambiente por aplicativo.

### Booleanos abreviados {#shorthand-booleans}

| Declaração | Efeito |
| ----------- | ------ |
| `"database": true` | Cria automaticamente um banco de dados para este aplicativo no Postgres compartilhado; injeta `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Dica de dialeto (a arquitetura de presets suporta alternativas; apenas `postgres` vem integrado hoje) |
| `"redis": true` | Atribui automaticamente um índice de DB Redis no contêiner Redis compartilhado; injeta `REDIS_URL` |
| `"s3": true` | Bucket padrão no MinIO compartilhado (compilado a partir do Dockerfile do MinIO incluído, a menos que seja fixado via `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket nomeado com cota |

`database.dedicated` e `redis.dedicated` existem na interface TypeScript para compatibilidade futura, mas **não são lidos** pelo resolvedor — cada aplicativo em uma stack compartilha um contêiner PostgreSQL (bancos de dados separados) e um contêiner Redis (índices de DB separados). Use uma stack separada ou um host `serviceOverrides.external` explícito quando um aplicativo exigir um servidor isolado.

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

O aplicativo recebe um `SEARCH_URL=http://localhost:9200` literal e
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

Defina `networkMode` no nível de stack ou via variável de ambiente; o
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

A **barreira de infraestrutura** (`infrastructure-gate.ts`) bloqueia a inicialização
do aplicativo até que todo serviço com `critical: true` esteja íntegro. Serviços
não críticos seguem uma abordagem de melhor esforço (best-effort).

## Sobrescritas no nível de stack {#stack-level-overrides}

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

As sobrescritas também podem ter escopo de aplicativo usando chaves
`<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provedor Docker {#docker-provider}

O Docker é o padrão para stacks `dev` / `test`. O provedor:

1. Baixa a imagem (se não estiver local).
2. Cria a rede do contêiner se ela não existir.
3. Inicia o contêiner com as portas / volumes / variáveis de ambiente declarados.
4. Consulta o healthcheck do Docker até ficar saudável (ou até atingir `startupTimeout`).
5. Reporta `ContainerState` ao resolvedor.

O ciclo de vida do contêiner é reconciliado — o provedor verifica periodicamente se os serviços declarados correspondem aos contêineres em execução. Contêineres divergentes são reiniciados; os órfãos são removidos.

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

Observe que `volumes` é um **mapa** (`name → path | spec`), não um array, e as variáveis de ambiente do contêiner ficam em `environment` (não em `env`). Não existe um campo `privileged` / `capabilities`.

### Limites de recursos de contêiner {#container-resource-limits}

`docker.resources` aplica-se a contêineres de serviço e a aplicações Docker por meio do mesmo alocador:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Os tamanhos de memória usam as unidades binárias do Docker. Um limite ou reserva de RAM positivo deve ter pelo menos 6 MiB; uma reserva não pode exceder um limite rígido diferente de zero. A reserva é um alvo flexível, não um teto rígido. Memória ou CPU igual a zero remove esse limite; isso não configura swap. Os valores de CPU devem ser finitos, não negativos e exatamente representáveis em nano CPUs. Um tamanho de memória compartilhada igual a zero seleciona o padrão do Docker. Quando presente, `docker.shmSize` no nível superior sobrescreve `docker.resources.shmSize`.

A validação é executada antes da criação de redes, volumes ou contêineres. Após a criação, o Omnitron verifica o `HostConfig` real do Docker, incluindo sobrescritas de cota de CPU; o rótulo com a especificação desejada por si só não comprova que os limites estão sendo aplicados. A mesma observação participa da reconciliação de infraestrutura e da adoção em handoff.

**Implantações existentes:** versões anteriores podiam reter declarações de recursos sem repassá-las ao Docker. A reconciliação agora sinaliza esses contêineres como exigindo recriação, inclusive serviços com estado. Inspecione o plano, os volumes nomeados, os pins de imagem e os limites reais antes de uma janela de manutenção. Um handoff de backend deve rejeitar infraestrutura incompatível em vez de aceitá-la silenciosamente; IDs de contêiner substitutos são esperados quando a recriação é necessária. Os volumes nomeados existentes são reutilizados, mas a substituição do contêiner interrompe o serviço.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Volumes nomeados são criados sob demanda e sobrevivem a reinicializações do contêiner. Bind mounts leem os caminhos do host literalmente.

## Provedor bare-metal {#bare-metal-provider}

Para stacks `prod` (ou onde quer que você não queira usar Docker), declare dicas de provisionamento bare-metal. Elas informam ao Omnitron como instalar / localizar / validar o serviço no host de destino:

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

Para um host externo que você não gerencia, prefira um `serviceOverride` de stack com `external: { host, ports }` (veja abaixo) — isso desativa o provisionamento e apenas configura a conexão.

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

Não há uma camada de descoberta de serviços aqui (nenhum provedor `consul` / `k8s`) — a configuração bare-metal descreve a instalação e o layout em disco. Endpoints externos ativos são conectados via `serviceOverrides.external`.

### Acompanhando pacotes do host {#tracking-host-packages}

Declare dependências do host sob a variante bare-metal que as consome. Por exemplo, um serviço que usa um proxy Tor do sistema pode acompanhar a versão estável da distribuição do host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

O repositório HTTPS opcional seleciona seu canal binário `<VERSION_CODENAME>/main`. Configure-o no nó com uma chave `Signed-By` com escopo definido. Sem um repositório, a política APT do host seleciona o candidato. Uma dependência systemd como `Requires=tor@default.service` ordena os serviços e não carrega nenhuma restrição de versão de pacote.

`omnitron infra inspect <project>/<stack>` lê os índices locais e reporta as versões instaladas e candidatas, retenções de pacotes e incompatibilidades de origem. Administradores podem ler as mesmas evidências em **Stacks → Diagnóstico → Inspecionar hosts** no Console. O provisionamento de stack atualiza as listas de pacotes em um diretório de estado APT privado e sem privilégios com permissão `0700` antes de resolver versões. A prévia lista quaisquer novas dependências transitivas. O provisionamento verifica a seleção novamente e recusa remoções, downgrades, alterações em outros pacotes instalados ou um conjunto de dependências alterado. Scripts de mantenedores de pacotes podem reiniciar serviços, portanto revise uma atualização ativa em uma janela de manutenção. As verificações de pacotes são executadas na inspeção e no provisionamento. Configure a manutenção agendada de patches no host quando precisar de atualizações entre implantações.

Para serviços bare-metal distribuídos como arquivos compactados verificados em vez de pacotes da distribuição, declare `binaryRelease` (`name`, `version`, `executables` e `archives[arch]` por arquitetura com `url`, `sha256` e `directory` opcional). O provisionamento verifica o digest do arquivo compactado e extrai os executáveis em `/opt/omnitron/binaries/<name>/<version>` usando o verificador Python 3.9+ do host.

O preset Docker `tor` tem um ciclo de vida de pacotes separado. Seu entrypoint Alpine 3.24 resolve o Tor a partir da branch estável na inicialização, inclusive quando o contêiner já possui um pacote instalado. Processos em execução mantêm seus binários atuais até serem reiniciados. Inspecione o proxy do sistema e o gateway onion de forma independente.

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

A saúde reflete uma sonda atual do Docker apenas enquanto o contêiner está no estado `running`. Um contêiner parado, pausado ou reiniciando reporta seu status de ciclo de vida e `health: none`; a sonda salva pelo Docker da execução anterior não é reutilizada como veredito atual. `startedAt` e `healthCheck` (`{ completedAt, exitCode }`) são preenchidos em `IStackInfraStatus['services'][name]` apenas quando o contêiner está no estado `running`, `exitCode` é um inteiro seguro e a comparação com precisão de nanossegundos confirma `completedAt >= startedAt` — sondas de uma encarnação anterior do contêiner são descartadas mesmo dentro do mesmo milissegundo. `healthCheck` é um metadado de diagnóstico para a última sonda nativa concluída (distinto do `health` agregado, e pode se repetir entre consultas enquanto nenhuma sonda mais nova for concluída). A admissão de preservação e o `doctor` (`infra.health-probe`) exigem sondas nativas recentes: a string agregada `healthy` do Docker não é mais suficiente se a última sonda concluída para o par `(containerId, startedAt)` atual estiver ausente, obsoleta (com mais de 60 segundos por padrão ou `interval + timeout`) ou com falha (`exitCode !== 0` ou `failingStreak > 0`); o preflight de preservação bloqueia com `probe-unverified`. Falhas de saída, encerramentos por OOM e seus motivos permanecem disponíveis em `error`. A mesma leitura alimenta a CLI, o Console (**Não pronto**) e a topologia.

Após uma reinicialização local do daemon do Docker, contêineres retidos com `always`/`unless-stopped` que saíram com código `255` são recuperados automaticamente quando um contêiner irmão foi reiniciado em até dois minutos, e um gateway de checkout recarregado verifica suas árvores montadas e bytes Lua em relação aos workers substitutos (use `omnitron stack revalidate --checkout-restart` ou `xec update revalidate` para fazer a ponte com backends mais antigos).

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

### Aplicando declarações alteradas {#applying-changed-declarations}

Depois de reler a configuração de um projeto, iniciar sua stack parada ou com falha
resolve novamente a declaração de infraestrutura atual. O gerenciador local e o
nó receptor aplicam esse plano pelo mesmo caminho de provisionamento. Um observador
existente é reutilizado; sua primeira declaração não é um cache permanente. Iniciar
uma stack que já está em execução continua idempotente e não implanta alterações de
configuração.

Uma alteração de imagem, ambiente, montagem, comando ou verificação de integridade
nativa passa pela reconciliação normal de especificações. Apenas os contêineres
afetados são recriados; serviços inalterados mantêm suas identidades nativas. Os
volumes nomeados permanecem intactos. Alterar a configuração de banco de dados ou
bucket invalida seu resultado anterior de prontidão mesmo que a especificação do
contêiner não tenha mudado, e a configuração obrigatória precisa ser concluída com
sucesso novamente. A substituição de um contêiner pode interromper o serviço afetado:
planeje essa interrupção e verifique a compatibilidade de dados e esquema antes de
aplicar uma declaração alterada.

A definição candidata completa é resolvida antes de substituir a definição anterior.
Varreduras de integridade anteriores, reconciliação nativa e limpeza de endpoints
são drenadas primeiro. Operações concorrentes de provisionamento, parada, atualização
de propriedade ou transferência de backend não podem confirmar silenciosamente uma
operação conflitante para a mesma stack. Uma nova tentativa com falha mantém o
observador e o estado desejado aceito para diagnóstico e novas tentativas. Uma
resolução inválida mantém a definição anterior intacta.

Ao excluir uma declaração, o observador correspondente é liberado; isso **não**
exclui o contêiner nem seus dados. A remoção explícita ainda exige o fluxo comum de
parada revisada para os recursos pertencentes à stack. A atualização de propriedade
apenas para monitoramento também permanece separada: ela não pode alterar a
especificação de um contêiner mantido.

Execute `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
a partir de `apps/omnitron` após o build para exercitar a reconfiguração nativa, a
nova tentativa idempotente e a parada/inicialização revisada com uma sentinela de
volume mantido. O fixture usa dois contêineres isolados a partir da imagem `alpine:3.24`
em cache, não publica portas e remove apenas seus próprios contêineres e o volume
temporário após a verificação.

### Um contêiner que você parou volta a subir {#a-container-you-stopped-comes-back}

Este é o comportamento que os operadores encontram primeiro e é fácil confundi-lo
com outra coisa. **Um serviço declarado que não está em execução é iniciado novamente
em um ciclo** — até 30 segundos depois de você pará-lo, o `docker stop` parece ter
sido desfeito. O daemon registra `Service not running — auto-restarting`.

Vale saber disso antes de tentar reproduzir uma indisponibilidade na infraestrutura:
`docker stop sample-dev-redis` dura apenas até o próximo ciclo de reconciliação, em
vez de manter o serviço parado. O próprio `RestartCount` do contêiner permanece `0`
— não foi o Docker que fez isso — enquanto `StartedAt` muda, e é assim que você
diferencia esse comportamento de uma política de reinicialização do Docker. Para
manter um serviço parado, encerre-o com `omnitron infra down` (que representa uma
intenção declarada, e não um descompasso a ser corrigido pelo reconciliador), ou
execute um contêiner descartável que o daemon não gerencie.

### Quando ele para de tentar {#when-it-stops-trying}

Uma reinicialização com falha entra em backoff exponencial: 30 segundos, dobrando
até o teto de 15 minutos. A recuperação de um contêiner em execução **não saudável**
usa o mesmo atraso e contabiliza cada tentativa de recriação, incluindo uma criação
bem-sucedida cujo novo contêiner não ficou saudável. Os estados `starting`, integridade
desconhecida e uma chamada de criação bem-sucedida não comprovam a recuperação. Um
contêiner em execução observado como `healthy` (ou sem sonda nativa declarada), sem
falha na configuração obrigatória, zera o atraso. O backoff permanece visível no log
de diagnóstico do daemon.

A recuperação de contêineres não saudáveis exige todos os critérios a seguir:

- Sondas do Docker concluídas, distintas e com falha para o mesmo ID completo do
  contêiner e `StartedAt`; reler um resultado em cache não conta como outra falha.
- Pelo menos 60 segundos desde a primeira observação válida dessa instância não
  saudável, com uma nova falha no prazo ou após ele.
- Uma última sonda com no máximo 60 segundos, sem data futura nem anterior ao
  início atual do contêiner. Evidências nativas ausentes ou inválidas mantêm o
  contêiner como está e registram no log o motivo pelo qual a recuperação está
  aguardando.
- Um atraso de nova tentativa expirado e uma inspeção nativa recente
  imediatamente antes da remoção. Um contêiner recuperado, reiniciado ou substituído
  cancela essa decisão.

O próprio estado `restarting` do Docker fica a cargo de sua política nativa de
reinicialização. A recuperação automática de integridade e o provisionamento comum
usam o mesmo bloqueio de mutação por contêiner, e ambos são drenados antes que a
propriedade do monitoramento seja transferida. Apenas o ID nativo exato com os
rótulos de alocação correspondentes do Omnitron pode ser removido. A saída do comando
da sonda é excluída de `healthCheck`; os metadados contêm apenas o horário de
conclusão e o código de saída, de modo que a saída do comando não pode vazar por
esse campo de diagnóstico.

A transferência de backend preserva as evidências nativas de falha e os atrasos
de nova tentativa. Importar um snapshot mais antigo inicia uma nova janela de
confirmação: contagens históricas de consultas não podem comprovar falhas distintas.
Um rollback para um backend mais antigo restaura a política de recuperação daquela
versão; ele não mantém as garantias de segurança mais recentes.

Para verificar os timestamps reais das sondas do Docker e o tempo de carência
decorrido, execute `node test/runtime/native-health-recovery.mjs dist` a partir de
`apps/omnitron` após o build. Ele usa uma imagem `alpine:3.24` em cache em um único
contêiner descartável com 0,25 CPU, 32 MiB de memória e sem rede, portas ou volumes.
Ele observa a falha e a recuperação reais por pelo menos 60 segundos e depois remove
apenas seu próprio contêiner.

## Limpeza de endpoints fantasmas {#phantom-endpoint-janitor}

Aplicações que falham ou são removidas deixam injeções de variáveis de ambiente
obsoletas no repositório de estado. A rotina de limpeza de fantasmas faz a varredura
desses registros:

- Endpoints referenciados apenas por aplicações removidas → marcados como fantasmas.
- Endpoints fantasmas mais antigos que a janela de retenção são descartados
  do repositório de estado.
- Os contêineres Docker subjacentes não são removidos, a menos que isso seja
  solicitado explicitamente (o operador pode querer manter os dados).

## Segredos na infraestrutura {#secrets-in-infrastructure}

Declarados por meio de `secrets` em cada serviço:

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
refere-se a uma chave no cofre criptografado de segredos do daemon
(`omnitron secret set X ...`). Os segredos são resolvidos **no momento da injeção**
— nunca gravados em disco.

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

Há quatro tipos de sonda — `http`, `tcp`, `command` e `jsonrpc` (para daemons
JSON-RPC 2.0 e nós RPC). O gate de infraestrutura usa essas sondas para decidir
quando liberar o gate de inicialização das aplicações dependentes.

### Sondas JSON-RPC limitadas e contas privadas de sonda {#bounded-jsonrpc-probes}

As verificações de integridade JSON-RPC mantêm seu comando `CMD-SHELL` e
`containerSpecHash` existentes, a menos que você ative `boundedProbe: true` (um
`docker.healthCheck` explícito sempre tem precedência). Alternar `boundedProbe`
altera a verificação de integridade imutável do Docker e exige a substituição
revisada do contêiner em ambas as direções (`--infrastructure preserve` recusa
incompatibilidades de especificação):

- **Timeouts dimensionados e flags seguras do `curl`:** Exige um `timeout >= 2ms`
  externo do Docker (padrão `'10s'`). O Omnitron reserva 80% do timeout do Docker para
  o tempo total de transferência e metade disso, até `2s`, para o timeout de conexão
  (mínimo de `1ms`; por exemplo, `10s` → `2s` de conexão, `8s` de `--max-time`) e
  executa `curl -q -sf --globoff --noproxy '*'` (desativando `.curlrc`, proxies e
  globbing de URL). Sem `requireResult`, ele substitui o shell externo por
  `exec curl ... --output /dev/null`.
- **Validação estrita de JSON-RPC 2.0 (`requireResult: true`):** Exige
  `boundedProbe: true`, `curl` 8.4+ e `jq` dentro do contêiner. Limita o tamanho da
  resposta a `--max-filesize 65536` (64 KiB) e verifica saída `0` do curl, HTTP `200`
  e um único objeto JSON-RPC 2.0 (`jsonrpc == "2.0"`, `id == "health"`, sem campo
  `error`, `has("result")`, `.result != null` — `false` e `0` são válidos — e números
  finitos). A ausência do `jq` faz a sonda falhar; o corpo da resposta e os erros de
  análise são descartados para que a saída da sonda não possa vazar.
- **Credenciais de sonda provisionadas pelo cofre (`probeNetrcFile` / `probeNetrcAuth`):**
  Provisione ou rotacione credenciais com
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  que grava `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` em um diretório
  `0700`). Monte o **diretório pai** como somente leitura (`readonly: true`, nunca
  como bind direto de arquivo, o que fixa o inode antigo entre rotações atômicas) em
  `docker.volumes` e, em seguida, defina `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` e omita o `auth` inline.
  Daemons autenticados por cookie exigem um `command` ou `docker.healthCheck`
  personalizado.

## Integração com o gateway de API {#api-gateway-integration}

Quando `gateway` está configurado (preset ou personalizado), o Omnitron
materializa uma configuração do OpenResty a partir do seu `configDir` somada a mapas
de upstream gerados automaticamente. Quem faz isso é o `gateway-generator.ts`.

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
configuração nginx escrita pelo operador precise mudar — o mapa de upstream gerado
sempre aponta para o endereço atual. Defina `GATEWAY_UPSTREAM_TRANSPORT=unix` ao
rotear para sockets de domínio Unix locais; o Omnitron só abre regras condicionais
de firewall TCP no host quando os upstreams TCP exigem isso.

## Ingress público de propriedade do host {#host-owned-public-ingress}

Para hosts Linux de produção multi-tenant, o `OmnitronInfra` mantém um contêiner
OpenResty público de forma independente das stacks de aplicação e das
reinicializações do daemon. Ele carrega rótulos dedicados
`omnitron.host-ingress.*` e omite deliberadamente `omnitron.managed` e os
rótulos de projeto e de stack para que desmontagens de stack e execuções comuns
de `infra down` nunca o selecionem. O estado e os snapshots imutáveis e privados
dos certificados ficam em `~/.omnitron/host-ingress` (faça backup com permissões
restritivas); a publicação usa `--pull never` com uma imagem fixada por digest
`@sha256:...`, uma trava `flock` do Linux e limites restritos de contêiner
(`1` worker, `1` CPU, `256 MiB` de RAM, `64` PIDs e `64 MiB` de tmpfs).

Configure o host uma única vez (as configurações são imutáveis após a
definição; o listener de controle faz bind apenas em `127.0.0.1`):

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
(`expectedGeneration: null` apenas na primeira publicação; upstreams são
restritos aos valores literais `127.0.0.1` ou `::1`; `maxBodyBytes` tem padrão
de `16 MiB`, limitado ao intervalo de `1–128 MiB`):

| Comando | Efeito |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status somente leitura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Verificação de admissão somente leitura (propriedade, portas reservadas, esquema, correspondência de SAN/chave do certificado; reporta `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging imutável + execução real de `nginx -t` sem alterar `current` (`nativeConfigValidated: true`, retorna `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publicação atômica via symlink + confirmação de geração por loopback (aceita `preparedOwnerRevision` e `takeover` legado inicial) |
| `omnitron --json infra ingress remove <manifest>` | Exclui um proprietário `(project, stack, app)` mantendo os outros tenants intactos |
| `omnitron --json infra ingress restore <manifest>` | Reverte um proprietário para `fromGeneration`, protegido por `expectedGeneration` + `expectedOwnerRevision`, sem afetar os outros tenants |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Reverte a transferência inicial de sequência 1 da origem legada antes que qualquer segundo tenant ingresse |
| `omnitron --json infra ingress recover` | Conclui ou reverte um journal de publicação ou takeover interrompido após uma falha |

Para colocar um tenant em manutenção durante um deploy sem interferir nos
outros tenants, preserve seus domínios, TLS e `reservedPorts`, e substitua suas
locations por `[{ "path": "/", "deny": 503 }]` (responde com `503`,
`Retry-After: 60` e `Cache-Control: no-store`). Na migração inicial a partir de
uma origem em rede do host de propriedade da aplicação, forneça um descritor
`takeover` (`containerId`, `containerName`, `expectedLabels` e sonda fixada de
`certificateSha256` do certificado folha em DER) na primeira execução de
`validate`/`apply`; `stack start --infrastructure preserve --dry-run` rastreia o
predecessor verificado em `retainedIngress`. Um `stack stop` completo agora pode
concluir a remoção do projeto original depois que suas rotas forem retiradas,
verificando a geração posterior em atendimento, o proxy ativo no host e a
identidade do predecessor aposentado, além de bloquear a recriação automática
durante uma parada incompleta. Consulte
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-INGRESS.md).

## Raízes de armazenamento e reservas em lote {#storage-roots-and-batch-reservations}

Tarefas de longa duração que aumentam volumes locais ou armazenamento de objetos
no MinIO podem coordenar a capacidade por meio de reservas em SQLite de
propriedade do controlador, em vez de disputarem espaço livre em disco. Salve as
identidades de sistema de arquivos locais à instância (`device` + `inode`) para
imagens de VM, armazenamento de suporte (backing) e diretórios temporários
(scratch) com
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(os valores iniciais podem ser definidos via `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` e `OMNITRON_STORAGE_SCRATCH_ROOT`, persistidos
em `SavedDaemonConfig.storageRoots` e nunca expostos nas configurações de daemon
via RPC).

Dois subcaminhos públicos expõem os auxiliares compartilhados de admissão e
orçamento:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`) — reserva o
  crescimento de pico em dispositivos compartilhados, limites por ponto de
  montagem e raízes VM/backing/scratch (contabilizando crescimento de `2x` em
  `minio-data`), envia cada lote com base em uma observação recente
  (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`,
  `settleStorage`) e mantém os tickets pendentes entre reinicializações do
  controlador. Após uma resposta perdida, faça a reconciliação via
  `OmnitronInfra.storageStatus` antes de liquidar ou enviar novamente.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — calcula a reserva por sistema de arquivos
  (1/64 da capacidade limitada ao intervalo de 1–8 GiB) e a folga de gravação do
  MinIO (piso de 1% mais 1 GiB para partes de tamanho desconhecido ou `2x` para
  partes de tamanho conhecido). A opção **Contêineres → Verificar espaço** no
  Console e `omnitron doctor --volumes-only` leem essas mesmas margens.

## Vínculos de infraestrutura retidos {#retained-infrastructure-bindings}

Ao migrar uma stack para fora da infraestrutura legada de propriedade do host
(`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings`
(`omnitron retained-bindings`) é executado pelo socket Unix local como um
protocolo explícito de custodiante com selagem bilateral Ed25519 + X25519
ECDH-ES/A256GCM:

| Comando | Efeito |
| ------- | ------ |
| `omnitron retained-bindings identity` | Exibe a identidade da chave pública do custodiante para selagem bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Aprova um ticket revisado de vínculo legado em relação ao digest exato da declaração correspondente |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sela ou aplica uma cápsula de vínculo aprovada em um novo arquivo de saída |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoga um ticket de vínculo aprovado anteriormente |

## Superfície da CLI {#cli-surface}

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona toda a infraestrutura |
| `omnitron infra down` | Para e exclui os contêineres autônomos próprios usando seus IDs observados no Docker. Seus volumes são mantidos. A flag legada `--volumes` retorna um erro. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventário local do host ou os contêineres e a configuração observados da stack selecionada |
| `omnitron infra logs [service] [-f] [-n N]` | Acompanha os logs do contêiner |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL da stack local ou executa SQL uma única vez. O comando retorna o código de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis da stack local ou executa um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--dry-run]` | Resolve e executa scripts de migração dos pacotes do workspace em ordem de dependência. Use `--dry-run` para inspecionar os pacotes. |
| `omnitron infra reset --yes` | Recria os contêineres autônomos próprios e reutiliza seus volumes existentes. |

Quando várias stacks tiverem o mesmo serviço em um host, selecione explicitamente
a stack proprietária. A CLI faz a correspondência com os rótulos de projeto e
stack e abre o contêiner inspecionado por ID. A ausência de um banco de dados de
aplicação no escopo encerra o comando com erro. Para uma stack remota, abra um
terminal no nó correspondente e execute o comando lá.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referência completa: [CLI / Infraestrutura](./cli.md#infrastructure).

## Modos de falha {#failure-modes}

| Sintoma | Causa | Correção |
| ------- | ----- | -------- |
| Aplicação travada em "waiting for infrastructure" | Serviço crítico sem integridade (unhealthy) ou excedendo o tempo limite | Execute `omnitron infra status` para verificar; aumente `startupTimeout` |
| `omnitron infra up` reporta colisão de porta | Duas stacks disputando a mesma porta | Use `portOffsets` nas configurações da stack |
| O reconciliador continua recriando um contêiner | A imagem mudou, mas o cache está obsoleto | Execute `docker pull` ou `omnitron infra reset` |
| Variáveis de ambiente fantasmas na aplicação | Declaração obsoleta do serviço não foi limpa | O phantom janitor resolve isso automaticamente; execute novamente após a janela de retenção |
| A verificação de saúde passa, mas a aplicação não consegue conectar | Firewall de rede ou incompatibilidade de rede Docker | Verifique se o contêiner está na rede correta; confira `omnitron infra logs <service>` |

## Antipadrões {#anti-patterns}

- **Fixar `DATABASE_URL` diretamente no código da aplicação.** O objetivo central
  do subsistema é injetar essa variável. Leia `process.env.DATABASE_URL`.
- **Deixar de usar `critical: true` em serviços essenciais.** Sem isso, a
  aplicação inicia antes de o banco de dados ficar pronto e falha abruptamente.
  O padrão é `true`; mantenha assim.
- **Compartilhar uma instância de `redis` entre desenvolvimento e staging sem
  deslocamentos de banco (DB offsets).** Os espaços de chaves colidem. Use
  `portOffsets` e `redisDbOffset`.
- **Usar a redefinição de contêiner para limpar um banco de dados.** A
  redefinição preserva os volumes nomeados. Use o procedimento de manutenção
  revisado do próprio banco de dados para alterar seu conteúdo.
- **Incorporar segredos como literais nos templates de variáveis de ambiente.**
  Use o template `${secret:X}`; o daemon descriptografa o valor no momento da
  injeção.
- **Contornar o resolvedor para escrever Docker Compose manualmente.**
  Divergências em relação a `omnitron.config.ts` provocam recriações constantes
  pelo reconciliador (thrashing).

## Prontidão antes do provisionamento {#readiness-before-provisioning}

Use `omnitron stack diagnose <project> <stack>` ou **Stacks → Diagnosticar**
antes de iniciar um ambiente. Trata-se de uma observação, não de uma execução
simulada (dry-run) dos hooks da aplicação. O comando resolve o plano de
infraestrutura local usando o mesmo resolvedor do provisionamento, sem reservar
portas nem registrar um novo proprietário.

Requisitos de banco de dados e de bucket inferidos automaticamente são
preservados mesmo com substituições explícitas de porta ou de credenciais.
Declarações conflitantes para o mesmo contêiner rejeitam o plano em vez de
escolher silenciosamente a especificação da primeira aplicação. Um preset de
serviço inválido falha na resolução em vez de recorrer a um plano legado
diferente. Consulte
[Relatórios de prontidão do Console](./console.md#stacks) para ver a cobertura
e [Códigos de saída da CLI](./cli.md#stack-management) para automação.

## Veja também {#see-also}

- [Configuração](./configuration.md) — onde `infrastructure: { ... }` fica
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referência de serviços](./services-reference.md) — métodos de `OmnitronInfra`
- [Arquitetura](./architecture.md#infrastructure-subsystem) — onde isso se encaixa
