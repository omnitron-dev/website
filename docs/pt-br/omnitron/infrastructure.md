---
sidebar_position: 8
id: "pt-br/omnitron/infrastructure"
slug: "/pt-br/docs/omnitron/infrastructure"
title: "Infraestrutura"
description: "Provisionamento declarativo de Postgres / Redis / S3 / contêineres personalizados."
locale: "pt-br"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "bbe9d29340ced1b6"
---

# Infraestrutura {#infrastructure}

O Omnitron trata a infraestrutura como **dependências declarativas dos
seus aplicativos**. Um aplicativo declara o que precisa (um banco de dados Postgres,
uma instância Redis, um daemon de blockchain personalizado, qualquer coisa). A
stack proprietária provisiona os serviços ausentes, resolve os parâmetros de conexão e
os injeta na inicialização do aplicativo. Uma alocação de nó ou uma stack gerenciada externamente usa
configurações de conexão explícitas sem provisionar outra cópia desses serviços.

Use o [espaço de trabalho de topologia](./topology.md) para inspecionar posicionamentos e vínculos.
O reparo entre nós, o posicionamento com reconhecimento de recursos e a recuperação de dados seguem a
[arquitetura do plano de controle](./resilient-control-plane.md); provisionar um contêiner por si só
não implementa essas garantias.

Verificado em `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — serviço orquestrador
- `service-resolver.ts` — escolhe o provedor correto por stack
- `container-runtime.ts` — provedor Docker
- `stack-infra-manager.ts` — ciclo de vida por stack
- `server-registry.ts` — registro de conexões bare-metal
- `config-normalizer.ts` — validação de esquema
- `host-ingress.service.ts` — ciclo de vida de ingresso compartilhado do host
- `host-ingress-config.ts` — configuração do gateway do host
- `infrastructure-gate.ts` — barreira de prontidão (bloqueia a inicialização do aplicativo até que as dependências estejam íntegras)
- `phantom-endpoint-janitor.ts` — limpa resoluções inativas
- `presets/` — predefinições integradas (postgres, redis, minio, openresty, tor)
- `runtime/` — contratos de runtime de provedores
- `types.ts` — tipos públicos
:::

## Duas camadas de declaração {#two-layers-of-declaration}

| Camada | O que você declara | Onde |
| ----- | ---------------- | ----- |
| **Ecossistema** | Quais serviços existem para todo o projeto | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplicativo** | O que este aplicativo específico precisa | `config/default.json` → `omnitron: { ... }` |

A camada de ecossistema diz "executamos o Postgres na porta 5432 com estes
bancos de dados"; a camada de aplicativo diz "preciso de acesso ao banco de dados
`main` com estas variáveis de ambiente". O resolvedor conecta as duas camadas.

## Propriedade da infraestrutura {#infrastructure-ownership}

A descoberta de dependências responde ao que um aplicativo precisa. Ela não concede a cada
nó permissão para provisionar essa dependência ou executar suas migrações. O campo
`infrastructureOwnership` de uma stack declara essa responsabilidade:

| Modo | Responsabilidade |
| --- | --- |
| `stack` (padrão) | A stack mescla os requisitos descobertos com as declarações de infraestrutura, provisiona os serviços e detém a propriedade de suas migrações |
| `controller` | Uma alocação de nó local gerada inicia os aplicativos usando configurações de conexão fornecidas pelo controlador; seu `managedOrigin` identifica o projeto/stack de origem |
| `external` | A stack inicia os aplicativos usando serviços existentes configurados explicitamente; um operador externo é responsável pelo provisionamento e pelas migrações |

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
sua alocação de nó não deve reinterpretar os requisitos do aplicativo como novos
contêineres `sample/deployed`, substituir endpoints padrão de banco de dados/Redis nem reexecutar
migrações. A alocação gerada retém a configuração resolvida do aplicativo
e seu vínculo explícito de origem. Isso rege os estágios de provisionamento e migração
do Omnitron; os hooks de inicialização pertencentes ao aplicativo ainda seguem a própria
configuração do aplicativo e devem respeitar a mesma política de propriedade.

Os modos sem propriedade aplicam-se apenas a alocações locais de aplicativos, não à stack
remota/de cluster do controlador. Eles rejeitam declarações de infraestrutura em nível de stack e
`serviceOverrides`, e ignoram os padrões de ecossistema pertencentes a outras stacks;
forneça as conexões do aplicativo explicitamente. Uma stack proprietária
ainda pode usar sobrescritas externas por serviço quando apenas algumas dependências
são externas. Os diagnósticos de propriedade distinguem esses casos de um daemon Docker
indisponível. A prontidão externa permanece **desconhecida** até que a acessibilidade do endpoint,
as credenciais e o esquema sejam verificados por checagens apropriadas; pular o provisionamento
não é prova de que um banco de dados esteja pronto.

Uma atualização de propriedade pode liberar monitores em processo obsoletos quando uma stack deixa de
ser proprietária. Ela não interrompe nem remove contêineres, não altera volumes e não executa migrações.
Uma alocação legada com `managedOrigin` mas sem modo de propriedade explícito falha de forma
restritiva (fail closed) até ser migrada. Uma configuração gerada mais antiga sem vínculo não pode ser identificada
pelo seu nome; ela precisa de um vínculo de origem auditado e de um runtime compatível. O novo
gerador não corrige retroativamente os nós em execução.

Uma parada de manutenção com `--keep-infrastructure` também retém uma política durável
de preservação. A inicialização com preservação revisada verifica novamente os recursos nativos
existentes sem provisionar nem reexecutar a configuração inicial e as migrações. Inicializações comuns
e a inicialização automática (autostart) não podem contornar essa política. Siga a [revisão de inicialização com preservação](./cli.md#restart-with-preserved-infrastructure)
ao retomar a versão retida; escolha a reconciliação revisada separadamente
apenas quando essas alterações forem intencionais.

## A prontidão inclui a configuração obrigatória dos serviços {#readiness-includes-required-service-setup}

Um contêiner em execução, uma sonda de integridade nativa bem-sucedida e a configuração concluída do serviço
são fatos distintos. O Omnitron retém todos os três. Uma predefinição com `postProvision` deve
ser concluída com sucesso antes que a infraestrutura fique pronta. A criação de banco de dados PostgreSQL
e extensões obrigatórias, bem como a criação de buckets MinIO com acesso anônimo
desabilitado, são etapas de configuração obrigatórias. O sucesso parcial não permite que a stack relate
prontidão; o diagnóstico identifica a declaração que falhou.

Use `omnitron infra status --stack <project>/<stack>` ou `omnitron stack status
<project> <stack>` para ver o estado da configuração e o motivo. O Console mostra a mesma evidência
em Containers e na infraestrutura da stack. A coluna de saúde do Docker permanece sendo o resultado da sonda
nativa; ela pode exibir `healthy` ao lado de uma configuração que falhou. `pending` significa que a configuração
não foi concluída, `ready` confirma a conclusão para a geração observada do contêiner
e `failed` inclui o motivo. Uma observação de configuração ausente é considerada **não verificada**;
um daemon mais antigo ou uma listagem apenas nativa não pode provar que a configuração foi bem-sucedida. Quando o
daemon local está indisponível, `infra status` sem escopo rotula os dados apenas nativos.

Sem `--stack`, o inventário abrange esta máquina. Com `--stack example/dev`,
o controlador resolve o projeto e a stack públicos e, em seguida, seleciona os contêineres locais
por seus rótulos de propriedade registrados. Para uma stack remota ou de cluster, a resposta
vem de seus nós. Um nó que relata zero serviços é identificado separadamente
daquele que não relatou seu inventário. Uma cobertura incompleta por nó retorna
um código de saída diferente de zero e preserva as linhas dos nós que responderam. Se o controlador
não conseguir resolver a stack solicitada, o comando relata a falha.

Uma configuração que falhou é tentada novamente com backoff limitado enquanto a integridade nativa permitir. Isso
não reinicia um contêiner que de outra forma está íntegro. Nova identidade de contêiner, horário de reinicialização
ou declarações de configuração alteradas invalidam a confirmação anterior. A transferência de backend (handoff)
preserva as observações; a sondagem nativa não pode apagar uma falha de configuração. Um
backend mais antigo não aplica esses novos diagnósticos de configuração após um rollback.

Os hooks de predefinições personalizadas devem ser idempotentes e lançar uma exceção em qualquer falha de etapa obrigatória.
As extensões do PostgreSQL devem existir na imagem selecionada. As novas tentativas de configuração do MinIO restauram
`anonymous=none` mesmo para um bucket criado por uma configuração mais antiga. Os erros de configuração
usam diagnósticos do Titan e ocultam credenciais de serviço conhecidas antes de limitar o texto.
Um resultado de prontidão de infraestrutura não atesta migrações de esquema de aplicativos,
serviços externos ou integridade de ponta a ponta do aplicativo; estes possuem verificações separadas.

A verificação de regressão nativa `node test/runtime/preset-readiness.mjs dist` (a partir de
`apps/omnitron` após compilar) requer imagens em cache das predefinições PostgreSQL e MinIO.
Ela cria apenas contêineres privados sem rede ou portas publicadas, com CPU/memória
limitadas e dados respaldados em memória, removendo esses mesmos contêineres em seguida.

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

Dois formatos suportados por entrada:

- **Abreviação de predefinição** — `{ preset: 'postgres', config?: {...} }`. O
  registro de predefinições se expande para um `IServiceRequirement` completo.
- **Requisito completo** — objeto `IServiceRequirement` direto para
  serviços personalizados.

### Predefinições integradas {#built-in-presets}

| Predefinição | Tipo | Portas padrão | Notas |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | Extensões, bancos de dados e versão configuráveis |
| `redis` | cache | `6379` | Política de maxmemory configurável |
| `minio` | storage | `9000` (API), `9001` (console) | Buckets, cota, público/privado |
| `openresty` | gateway | `8080` | Monta `configDir`, Lua com hot-reload |
| `tor` | daemon | configurável | Suporte a hidden services |

As predefinições são versionadas: atualizar a versão do omnitron pode alterar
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

Ainda funciona para retrocompatibilidade, mas o mapa unificado
`services: { ... }` é o formato canônico daqui para frente.

## Camada de aplicativo — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

No arquivo `config/default.json` de cada aplicativo:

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
| ----------- | ------ |
| `"database": true` | Cria automaticamente um banco de dados para este aplicativo no Postgres compartilhado; injeta `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Dica de dialeto (a arquitetura de predefinições suporta alternativas; apenas `postgres` é incluído nativamente hoje) |
| `"redis": true` | Atribui automaticamente um índice de DB Redis no contêiner Redis compartilhado; injeta `REDIS_URL` |
| `"s3": true` | Bucket padrão no MinIO compartilhado (construído a partir do Dockerfile do MinIO fornecido, a menos que fixado via `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket nomeado com cota |

`database.dedicated` e `redis.dedicated` existem na interface TypeScript para compatibilidade futura, mas **não são lidos** pelo resolvedor — todo aplicativo em uma stack compartilha um único contêiner PostgreSQL (bancos de dados separados) e um único contêiner Redis (índices de DB separados). Use uma stack separada ou um host `serviceOverrides.external` explícito quando um aplicativo exigir um servidor isolado.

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

### Modelos de variáveis de ambiente {#env-variable-templating}

Os valores de `env` suportam três marcadores de modelo:

| Modelo | Resolve para |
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

O aplicativo recebe um literal `SEARCH_URL=http://localhost:9200` e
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

A **barreira de infraestrutura** (`infrastructure-gate.ts`) bloqueia a inicialização
do aplicativo até que todos os serviços `critical: true` estejam íntegros. Serviços não críticos
são tratados por melhor esforço (best-effort).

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

- `external: { host, ports }` — desabilita o provisionamento, aponta para um
  servidor existente.
- `docker: { ... }` — sobrescreve a configuração Docker.
- `bareMetal: { ... }` — sobrescreve a configuração bare-metal.
- `disabled: true` — ignora completamente este serviço para esta stack.

As sobrescritas também podem ter escopo de aplicativo usando chaves `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provedor Docker {#docker-provider}

O Docker é o padrão para stacks de `dev` / `test`. O provedor:

1. Faz o pull da imagem (se ela não estiver local).
2. Cria a rede de contêineres caso ela não exista.
3. Inicia o contêiner com as portas, os volumes e as variáveis de ambiente declarados.
4. Consulta o healthcheck do Docker até que fique saudável (ou até atingir `startupTimeout`).
5. Reporta `ContainerState` ao resolvedor.

O ciclo de vida do contêiner é reconciliado — o provedor verifica
periodicamente se os serviços declarados correspondem aos contêineres
em execução. Contêineres com desvio de configuração são reiniciados;
os órfãos são removidos.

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
e as variáveis de ambiente do contêiner ficam em `environment` (e não em `env`).
Não há campo `privileged` nem `capabilities`.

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

Os tamanhos de memória usam as unidades binárias do Docker. Um limite ou uma
reserva positiva de RAM deve ser de pelo menos 6 MiB; uma reserva não pode
exceder um limite rígido diferente de zero. A reserva é um alvo flexível, não
um teto rígido. Definir memória ou CPU como zero remove esse limite; isso não
configura swap. Os valores de CPU devem ser finitos, não negativos e exatamente
representáveis em nano CPUs. Um tamanho de memória compartilhada igual a zero
seleciona o padrão do Docker. Quando presente, `docker.shmSize` no nível
superior sobrescreve `docker.resources.shmSize`.

A validação é executada antes da criação de redes, volumes ou contêineres. Após
a criação, o Omnitron verifica o `HostConfig` real do Docker, incluindo
substituições de cota de CPU; apenas um rótulo da especificação desejada não
comprova que os limites estão sendo aplicados. A mesma observação participa da
reconciliação de infraestrutura e da adoção em handoff.

**Implantações existentes:** versões anteriores podiam reter declarações de
recursos sem repassá-las ao Docker. A reconciliação agora reporta esses
contêineres como necessitando de recriação, incluindo serviços com estado.
Inspecione o plano, os volumes nomeados, as fixações de imagem e os limites
reais antes de uma janela de manutenção. Um handoff de backend deve rejeitar
infraestrutura incompatível em vez de aceitá-la silenciosamente; novos IDs de
contêiner de substituição são esperados quando a recriação é necessária. Os
volumes nomeados existentes são reutilizados, mas a substituição do contêiner
interrompe o serviço.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Volumes nomeados são criados sob demanda e sobrevivem a reinicializações
de contêiner. Bind mounts leem diretamente dos caminhos do host.

## Provedor bare-metal {#bare-metal-provider}

Para stacks de `prod` (ou sempre que você não quiser usar Docker), declare
dicas de provisionamento bare-metal. Elas informam ao Omnitron como
instalar, localizar e validar o serviço no host de destino:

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

Para um host externo que você não gerencia, prefira usar um `serviceOverride`
de stack com `external: { host, ports }` (veja abaixo) — isso desativa o
provisionamento e apenas conecta o endpoint.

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
— a configuração bare-metal descreve a instalação e o layout em disco.
Endpoints externos ativos são conectados via `serviceOverrides.external`.

### Rastreamento de pacotes do host {#tracking-host-packages}

Declare dependências do host sob a variante bare-metal que as consome. Por exemplo, um serviço que usa um proxy Tor do sistema pode acompanhar a versão estável da distribuição do host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

O repositório HTTPS opcional seleciona seu canal binário `<VERSION_CODENAME>/main`. Configure-o no nó com uma chave `Signed-By` com escopo definido. Sem um repositório, a política APT do host seleciona o candidato. Uma dependência do systemd como `Requires=tor@default.service` ordena os serviços e não impõe restrição de versão de pacote.

`omnitron infra inspect <project>/<stack>` lê os índices locais e reporta as versões instaladas e candidatas, bloqueios de pacotes e incompatibilidades de origem. Os administradores podem ler as mesmas evidências em **Stacks → Diagnose → Inspect hosts** no Console. O provisionamento da stack atualiza as listas de pacotes em um diretório de estado APT privado `0700` sem privilégios antes de resolver as versões. A pré-visualização lista quaisquer novas dependências transitivas. O provisionamento verifica a seleção novamente e recusa remoções, downgrades, alterações em outros pacotes instalados ou um conjunto de dependências alterado. Os scripts dos mantenedores de pacotes podem reiniciar serviços, portanto revise uma atualização em produção durante uma janela de manutenção. As verificações de pacotes são executadas na inspeção e no provisionamento. Configure manutenção programada de patches no host quando precisar de atualizações entre implantações.

Para serviços bare-metal distribuídos como arquivos compactados verificados em vez de pacotes da distribuição, declare `binaryRelease` (`name`, `version`, `executables` e `archives[arch]` por arquitetura com `url`, `sha256` e `directory` opcional). O provisionamento verifica o digest do arquivo e extrai os executáveis em `/opt/omnitron/binaries/<name>/<version>` usando o verificador Python 3.9+ do host.

O preset `tor` do Docker tem um ciclo de vida de pacote separado. Sua entrada do Alpine 3.24 resolve o Tor a partir da branch estável na inicialização, inclusive quando o contêiner já possui um pacote instalado. Os processos em execução mantêm seus binários atuais até serem reiniciados. Inspecione o proxy do sistema e o gateway onion de forma independente.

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

`omnitron infra status` / `omnitron infra ps` imprimem essas informações.

A integridade é uma sonda atual do Docker apenas enquanto o contêiner está
`running`. Um contêiner parado, pausado ou reiniciando reporta seu status de
ciclo de vida e `health: none`; a sonda salva pelo Docker da execução anterior
não é reutilizada como veredito atual. Falhas de saída, encerramentos por OOM e
seus motivos permanecem disponíveis em `error`. A mesma leitura alimenta a CLI,
o Console e a topologia.

## Ciclo de reconciliação {#reconcile-loop}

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
permanente. Iniciar uma stack já em execução continua sendo idempotente e não
implanta alterações de configuração.

Uma alteração de imagem, ambiente, montagem, comando ou verificação de
integridade nativa passa pela reconciliação normal de especificação. Apenas os
contêineres afetados são recriados; os serviços não afetados mantêm suas
identidades nativas. Os volumes nomeados permanecem no lugar. Alterar a
configuração de banco de dados ou bucket invalida seu resultado de prontidão
anterior mesmo que a especificação do contêiner permaneça inalterada, e a
configuração obrigatória precisa ter sucesso novamente. A substituição de
contêineres pode interromper o serviço afetado: planeje essa interrupção e
verifique a compatibilidade de dados e esquema antes de aplicar uma declaração
alterada.

O candidato completo é resolvido antes de substituir a definição anterior.
Varreduras de integridade anteriores, reconciliação nativa e limpeza de endpoints
são drenadas primeiro. Provisionamento concorrente, parada, atualização de
propriedade ou handoff de backend não podem confirmar silenciosamente uma
operação conflitante para a mesma stack. Uma nova tentativa com falha mantém o
observador e o estado desejado aceito para diagnóstico e nova tentativa. Uma
resolução inválida deixa a definição anterior intacta.

A exclusão de uma declaração desvincula seu observador; isso **não** exclui
aquele contêiner nem os seus dados. A remoção explícita ainda exige o caminho
normal de parada revisada para os recursos pertencentes à stack. A atualização
de propriedade apenas para monitoramento também permanece separada: ela não
pode alterar a especificação de um contêiner retido.

Execute `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
a partir de `apps/omnitron` após o build para exercitar a reconfiguração nativa,
a nova tentativa idempotente e a parada/inicialização revisada com uma sentinela
de volume retido. A fixture usa dois contêineres isolados da imagem em cache
`alpine:3.24`, não publica portas e remove apenas os próprios contêineres e o
volume temporário após a verificação.

### Um contêiner que você parou volta a rodar {#a-container-you-stopped-comes-back}

Esta é a situação que os operadores encontram primeiro e é fácil confundi-la
com outra coisa. **Um serviço declarado que não está em execução é iniciado
novamente em até um ciclo** — até 30 segundos após você tê-lo parado, o
`docker stop` parece ter sido desfeito. O daemon registra
`Service not running — auto-restarting`.

Vale a pena saber disso antes de tentar reproduzir uma indisponibilidade na
infraestrutura: `docker stop sample-dev-redis` dura apenas até o próximo ciclo
de reconciliação, em vez de manter o serviço parado. O `RestartCount` do próprio
contêiner permanece `0` — não foi o Docker que fez isso — enquanto `StartedAt`
muda, que é como você diferencia isso de uma política de reinicialização do
Docker. Para manter um serviço parado, pare-o por meio de `omnitron infra down`
(que é uma intenção declarada, não um desvio que o reconciliador corrige), ou
execute um contêiner descartável que o daemon não gerencia.

### Quando ele para de tentar {#when-it-stops-trying}

Uma reinicialização com falha entra em backoff exponencial: 30 segundos,
dobrando até um teto de 15 minutos. A recuperação de um contêiner em execução
**não saudável** usa o mesmo atraso e contabiliza cada tentativa de recriação,
incluindo uma criação bem-sucedida cujo novo contêiner não tenha ficado
saudável. `starting`, integridade desconhecida e uma chamada de criação
bem-sucedida não comprovam recuperação. Um contêiner em execução observado como
`healthy` (ou que não declare sonda nativa), sem falha de configuração
obrigatória, limpa o atraso. O backoff permanece visível no log de diagnóstico
do daemon.

A recuperação de um contêiner não saudável exige tudo o que segue:

- Sondas Docker distintas, concluídas e com falha para o mesmo ID completo de
  contêiner e `StartedAt`; reler um resultado em cache não conta como outra
  falha.
- Pelo menos 60 segundos desde a primeira observação válida daquela encarnação
  não saudável, com uma nova falha no prazo ou após ele.
- Uma última sonda com no máximo 60 segundos de idade, não datada no futuro nem
  antes do início atual do contêiner. Evidências nativas ausentes ou inválidas
  mantêm o contêiner no lugar e registram por que a recuperação está
  aguardando.
- Um atraso de nova tentativa expirado e uma inspeção nativa recente
  imediatamente antes da remoção. Um contêiner recuperado, reiniciado ou
  substituído cancela essa decisão.

O próprio estado `restarting` do Docker é deixado para sua política nativa de
reinicialização. A recuperação automática de integridade e o provisionamento
comum usam o mesmo bloqueio de mutação por contêiner, e ambos drenam antes que
a propriedade do monitoramento seja transferida. Apenas o ID nativo exato com
os rótulos de alocação do Omnitron correspondentes pode ser removido. A saída do
comando da sonda é excluída de `healthCheck`; os metadados contêm apenas o
horário de conclusão e o código de saída, de modo que a saída do comando não
possa vazar por esse campo de diagnóstico.

O handoff de backend retém evidências nativas de falha e atrasos de nova
tentativa. Importar um snapshot mais antigo inicia uma nova janela de
confirmação: contagens históricas de sondagens não podem comprovar falhas
distintas. Um rollback para um backend mais antigo restaura a política de
recuperação daquela versão; ele não retém as garantias de segurança mais
recentes.

Para verificar os carimbos de data/hora reais das sondas do Docker e o período
de tolerância decorrido, execute `node test/runtime/native-health-recovery.mjs dist`
a partir de `apps/omnitron` após o build. Ele usa uma imagem em cache
`alpine:3.24` em um contêiner descartável com 0,25 CPU, 32 MiB de memória e sem
rede, portas ou volumes. Ele observa a falha e a recuperação reais por pelo menos
60 segundos e depois remove apenas o próprio contêiner.

## Limpeza de endpoints fantasmas {#phantom-endpoint-janitor}

Aplicações que travam ou são removidas deixam injeções de ambiente obsoletas
no armazenamento de estado. O processo de limpeza de fantasmas varre esses itens:

- Endpoints referenciados apenas por aplicações removidas → marcados como fantasmas.
- Endpoints fantasmas mais antigos que a janela de retenção são descartados
  do armazenamento de estado.
- Os contêineres Docker subjacentes não são removidos a menos que isso seja
  explicitamente solicitado (o operador pode querer manter os dados).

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

A string antes de `:` é o nome lógico usado nos templates;
`{ secret: 'X' }` refere-se a uma chave no armazenamento criptografado de
segredos do daemon (`omnitron secret set X ...`). Os segredos são resolvidos
**no momento da injeção** — nunca são gravados em disco.

## Verificações de integridade por serviço {#health-checks-per-service}

Uma verificação de integridade é um único par discriminado `{ type, target }`, e não um conjunto de blocos de sonda aninhados:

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

Quatro tipos de sonda — `http`, `tcp`, `command` e `jsonrpc` (o último para daemons de blockchain). A barreira de infraestrutura utiliza essas sondas para decidir quando desbloquear a inicialização para os aplicativos dependentes.

## Integração com o gateway de API {#api-gateway-integration}

Quando `gateway` está configurado (predefinido ou personalizado), o Omnitron materializa uma configuração do OpenResty a partir do seu `configDir` somada a mapas de upstream gerados automaticamente. O arquivo `gateway-generator.ts` faz isso.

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

Isso significa que o processo do seu aplicativo pode mudar de porta sem que a configuração nginx escrita pelo operador seja alterada — o mapa de upstream gerado sempre aponta para a localização atual. Defina `GATEWAY_UPSTREAM_TRANSPORT=unix` ao rotear para sockets de domínio Unix locais; o Omnitron só abre regras condicionais de firewall TCP no host quando upstreams TCP exigem.

## Ingress público de propriedade do host {#host-owned-public-ingress}

Para hosts Linux de produção multilocatário, o `OmnitronInfra` mantém um contêiner público do OpenResty de forma independente das stacks de aplicativos e das reinicializações do daemon. Ele carrega rótulos dedicados `omnitron.host-ingress.*` e omite deliberadamente os rótulos `omnitron.managed`, de projeto e de stack, para que desmontagens de stack e execuções comuns de `infra down` nunca o selecionem. O estado e os snapshots privados imutáveis de certificados residem em `~/.omnitron/host-ingress` (faça backup com permissões restritivas); a publicação usa `--pull never` contra uma imagem fixada pelo digest `@sha256:...`, uma trava `flock` do Linux e limites restritos de contêiner (`1` worker, `1` CPU, `256 MiB` de RAM, `64` PIDs, `64 MiB` de tmpfs).

Configure o host uma única vez (as configurações são imutáveis após a definição; o listener de controle vincula-se apenas a `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` especifica `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` e `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` ou `{ "mode": "direct", "trustedCidrs": [] }`). Hosts HTTP desconhecidos e SNI TLS desconhecidos são rejeitados.

Os aplicativos publicam rotas por meio de gerações compare-and-swap indexadas pela tupla completa de proprietário `(project, stack, app)` (`expectedGeneration: null` apenas na primeira publicação; os upstreams são restritos aos endereços literais `127.0.0.1` ou `::1`; `maxBodyBytes` tem padrão de `16 MiB` com limites de `1–128 MiB`):

| Comando | Efeito |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status somente leitura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Verificação de admissão somente leitura (propriedade, portas reservadas, esquema, correspondência de SAN/chave do certificado; relata `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging imutável + `nginx -t` real sem modificar `current` (`nativeConfigValidated: true`, retorna `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publicação atômica via symlink + confirmação de geração em loopback (suporta `preparedOwnerRevision` e `takeover` legado inicial) |
| `omnitron --json infra ingress remove <manifest>` | Remove um proprietário `(project, stack, app)` mantendo os demais locatários intactos |
| `omnitron --json infra ingress restore <manifest>` | Reverte um proprietário para `fromGeneration` protegido por `expectedGeneration` + `expectedOwnerRevision` sem afetar outros locatários |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Reverte a transferência inicial de origem legada de sequência 1 antes que qualquer segundo locatário ingresse |
| `omnitron --json infra ingress recover` | Conclui ou reverte uma publicação interrompida ou um journal de takeover após uma falha |

Para colocar um locatário em manutenção durante uma implantação sem perturbar outros locatários, preserve seus domínios, TLS e `reservedPorts` e substitua suas localizações por `[{ "path": "/", "deny": 503 }]` (responde `503`, `Retry-After: 60`, `Cache-Control: no-store`). Para a migração inicial a partir de uma origem em rede do host pertencente ao aplicativo, forneça um descritor `takeover` (`containerId`, `containerName`, `expectedLabels` e sonda de certificado folha DER fixado `certificateSha256`) no primeiro `validate`/`apply`; `stack start --infrastructure preserve --dry-run` rastreia o antecessor verificado em `retainedIngress`. Consulte [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/HOST-INGRESS.md).

## Vínculos de infraestrutura retidos {#retained-infrastructure-bindings}

Ao migrar uma stack para fora de infraestrutura legada pertencente ao host (`postgres`, `minio`, `nominatim`), o `OmnitronRetainedBindings` (`omnitron retained-bindings`) é executado pelo socket Unix local como um protocolo explícito de custódia usando selagem bilateral Ed25519 + X25519 ECDH-ES/A256GCM:

| Comando | Efeito |
| ------- | ------ |
| `omnitron retained-bindings identity` | Imprime a identidade de chave pública do custodiante para selagem bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Aprova um tíquete de vínculo legado revisado em relação ao digest exato da sua declaração |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sela ou aplica uma cápsula de vínculo aprovada em um novo arquivo de saída |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoga um tíquete de vínculo aprovado anteriormente |

## Superfície da CLI {#cli-surface}

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona toda a infraestrutura |
| `omnitron infra down` | Para e remove contêineres autônomos próprios pelos seus IDs Docker observados. Seus volumes são mantidos. A flag legada `--volumes` retorna um erro. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventário local do host ou contêineres observados e configuração da stack selecionada |
| `omnitron infra logs [service] [-f] [-n N]` | Acompanha os logs do contêiner |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL da stack local ou executa SQL uma única vez. O comando retorna o status de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis da stack local ou executa um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--dry-run]` | Resolve e executa scripts de migração de pacotes do workspace em ordem de dependência. Use `--dry-run` para inspecionar os pacotes. |
| `omnitron infra reset --yes` | Recria contêineres autônomos próprios e reutiliza seus volumes existentes. |

Quando várias stacks tiverem o mesmo serviço em um host, selecione explicitamente a stack proprietária. A CLI faz a correspondência dos rótulos de projeto e stack e abre o contêiner inspecionado pelo ID. Um banco de dados de aplicativo com escopo ausente encerra o comando com um erro. Para uma stack remota, abra um terminal no nó correspondente e execute o comando lá.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referência completa: [CLI / Infraestrutura](./cli.md#infrastructure).

## Modos de falha {#failure-modes}

| Sintoma | Causa | Correção |
| ------- | ----- | -------- |
| Aplicativo travado em "waiting for infrastructure" | Serviço crítico não íntegro ou excedendo o tempo limite | `omnitron infra status` para verificar; aumente `startupTimeout` |
| `omnitron infra up` relata colisão de porta | Duas stacks competindo pela mesma porta | Use `portOffsets` nas configurações da stack |
| O reconciliador recria um contêiner continuamente | A imagem mudou, mas o cache está desatualizado | `docker pull` ou `omnitron infra reset` |
| Variáveis de ambiente fantasma no aplicativo | Declaração de serviço antiga não foi removida | O coletor de fantasmas cuida disso automaticamente; execute novamente após a janela de retenção |
| A verificação de integridade passa, mas o aplicativo não consegue conectar | Firewall de rede / incompatibilidade de rede Docker | Verifique se o contêiner está na rede correta; confira `omnitron infra logs <service>` |

## Antipadrões {#anti-patterns}

- **Fixar `DATABASE_URL` diretamente no código do aplicativo.** O propósito do subsistema é justamente injetá-la. Leia `process.env.DATABASE_URL`.
- **Omitir `critical: true` em serviços essenciais.** Sem isso, o aplicativo inicia antes que o banco de dados esteja pronto e falha abruptamente. O padrão é `true`; mantenha-o.
- **Compartilhar uma instância `redis` entre desenvolvimento e staging sem deslocamentos de banco de dados.** Os espaços de chaves colidem. Use `portOffsets` e `redisDbOffset`.
- **Usar a redefinição de contêiner para limpar um banco de dados.** A redefinição mantém os volumes nomeados. Use o procedimento de manutenção revisado do próprio banco de dados para alterar seu conteúdo.
- **Incorporar segredos em modelos de ambiente como literais.** Use o modelo `${secret:X}`; o daemon descriptografa no momento da injeção.
- **Contornar o resolvedor para escrever Docker Compose manualmente.** Divergências em relação a `omnitron.config.ts` causam instabilidade contínua no reconciliador.

## Prontidão antes do provisionamento {#readiness-before-provisioning}

Use `omnitron stack diagnose <project> <stack>` ou **Stacks → Diagnose** antes de iniciar um ambiente. Trata-se de uma observação, não de uma execução em modo dry-run dos hooks do aplicativo. Ela resolve o plano de infraestrutura local usando o mesmo resolvedor do provisionamento, sem reservar portas nem registrar um novo proprietário.

Requisitos de banco de dados e de bucket inferidos automaticamente sobrevivem a substituições explícitas de porta ou credenciais. Declarações conflitantes para o mesmo contêiner recusam o plano em vez de escolher silenciosamente a especificação do primeiro aplicativo. Uma predefinição de serviço inválida falha na resolução em vez de recorrer a um plano legado diferente. Consulte [Relatórios de prontidão do Console](./console.md#stacks) para cobertura e [Códigos de saída da CLI](./cli.md#stack-management) para automação.

## Veja também {#see-also}

- [Configuração](./configuration.md) — onde `infrastructure: { ... }` reside
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referência de serviços](./services-reference.md) — métodos de `OmnitronInfra`
- [Arquitetura](./architecture.md#infrastructure-subsystem) — onde isso se encaixa
