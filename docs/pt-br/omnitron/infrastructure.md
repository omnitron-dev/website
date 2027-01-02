---
sidebar_position: 8
id: "pt-br/omnitron/infrastructure"
slug: "/pt-br/docs/omnitron/infrastructure"
title: "Infraestrutura"
description: "Provisionamento declarativo de Postgres / Redis / S3 / contêineres personalizados."
locale: "pt-br"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "541cad14af49de83"
---

# Infraestrutura {#infrastructure}

O Omnitron trata a infraestrutura como **dependências declarativas dos
seus aplicativos**. Um aplicativo declara o que precisa (um banco de dados Postgres,
uma instância Redis, um daemon blockchain personalizado, qualquer coisa). A
stack proprietária provisiona os serviços ausentes, resolve os parâmetros de conexão e
os injeta na inicialização do aplicativo. Uma alocação de nó ou stack gerenciada externamente usa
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
- `config-normalizer.ts` — validação de esquema
- `host-ingress.service.ts` — ciclo de vida compartilhado de ingress do host
- `host-ingress-config.ts` — configuração de gateway do host
- `infrastructure-gate.ts` — barreira de prontidão (bloqueia a inicialização do aplicativo até que as dependências estejam saudáveis)
- `phantom-endpoint-janitor.ts` — limpeza de resoluções inativas
- `presets/` — presets integrados (postgres, redis, minio, openresty, tor)
- `runtime/` — contratos de runtime de provedores
- `types.ts` — tipos públicos
:::

## Duas camadas de declaração {#two-layers-of-declaration}

| Camada | O que você declara | Onde |
| ------ | ------------------ | ---- |
| **Ecossistema** | Quais serviços existem para todo o projeto | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplicativo** | Do que este aplicativo específico precisa | `config/default.json` → `omnitron: { ... }` |

A camada de ecossistema diz "executamos o Postgres na porta 5432 com estes
bancos de dados"; a camada de aplicativo diz "preciso de acesso ao banco de dados `main`
com estas variáveis de ambiente". O resolvedor conecta os dois.

## Propriedade da infraestrutura {#infrastructure-ownership}

A descoberta de dependências responde do que uma aplicação precisa. Ela não concede a todo
nó permissão para provisionar essa dependência ou executar suas migrações. O campo
`infrastructureOwnership` de uma stack declara essa responsabilidade:

| Modo | Responsabilidade |
| --- | --- |
| `stack` (padrão) | A stack mescla os requisitos descobertos com as declarações de infraestrutura, provisiona os serviços e é responsável por suas migrações |
| `controller` | Uma alocação de nó local gerada inicia aplicações usando configurações de conexão fornecidas pelo controlador; seu `managedOrigin` identifica o projeto/stack de origem |
| `external` | A stack inicia aplicações apontando para serviços existentes configurados explicitamente; um operador externo é responsável pelo provisionamento e pelas migrações |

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
contêineres `sample/deployed`, substituir endpoints padrão de banco de dados/Redis ou reexecutar
migrações. A alocação gerada retém a configuração resolvida da aplicação
e seu vínculo explícito de origem. Isso rege os estágios de provisionamento e migração
do Omnitron; os hooks de inicialização pertencentes à aplicação ainda seguem a configuração própria
da aplicação e devem respeitar a mesma política de propriedade.

Modos sem propriedade aplicam-se apenas a alocações locais de aplicação, não à stack
remota/de cluster do controlador. Eles rejeitam declarações de infraestrutura no nível da stack e
`serviceOverrides`, e ignoram padrões de ecossistema pertencentes a outras stacks;
forneça as conexões da aplicação explicitamente. Uma stack proprietária
ainda pode usar sobrescritas externas por serviço quando apenas algumas dependências
são externas. Os diagnósticos de propriedade distinguem esses casos de um daemon Docker
indisponível. A prontidão externa permanece **desconhecida** até que a acessibilidade do endpoint,
as credenciais e o esquema sejam verificados por checagens apropriadas; pular o provisionamento
não é prova de que um banco de dados esteja pronto.

Uma atualização de propriedade pode encerrar monitores em processo obsoletos quando uma stack deixa
de ser proprietária. Ela não para nem remove contêineres, não altera volumes nem executa migrações.
Uma alocação legada com `managedOrigin`, mas sem modo de propriedade explícito, falha
de forma fechada até ser migrada. Uma configuração gerada antiga e sem vínculo não pode ser identificada
pelo nome; ela precisa de um vínculo de origem auditado e de um runtime compatível. O novo
gerador não corrige retroativamente nós em execução.

Uma parada de manutenção com `--keep-infrastructure` também retém uma política durável
de preservação. A inicialização de preservação revisada reverifica os recursos nativos
existentes sem provisionar ou reexecutar a configuração e as migrações. Inicializações simples
e inicialização automática não podem contornar essa política. Siga a [revisão de inicialização com preservação](./cli.md#restart-with-preserved-infrastructure)
ao retomar a release retida; escolha a reconciliação revisada separadamente
apenas quando essas alterações forem intencionais.

## A prontidão inclui a configuração obrigatória do serviço {#readiness-includes-required-service-setup}

Um contêiner em execução, uma sonda de integridade nativa bem-sucedida e a configuração concluída do serviço
são fatos distintos. O Omnitron retém todos os três. Um preset com `postProvision` deve
terminar com sucesso antes que a infraestrutura fique pronta. A criação de banco de dados PostgreSQL
e das extensões obrigatórias, bem como a criação de buckets MinIO com acesso anônimo
desabilitado, fazem parte da configuração obrigatória. O sucesso parcial não permite que a stack relate
prontidão; o diagnóstico identifica a declaração que falhou.

Use `omnitron infra status --stack <project>/<stack>` ou `omnitron stack status
<project> <stack>` para ver o estado e o motivo da configuração. O Console mostra a mesma evidência
em Containers e na infraestrutura da stack. A coluna de integridade do Docker permanece como o resultado
da sonda nativa; ela pode exibir `healthy` ao lado de uma configuração com falha. `pending` significa que a configuração não
foi concluída, `ready` confirma a conclusão para a geração observada do contêiner
e `failed` inclui o motivo. Uma observação de configuração ausente é considerada **não verificada**;
um daemon mais antigo ou uma listagem apenas nativa não pode comprovar que a configuração foi bem-sucedida. Quando o
daemon local está indisponível, `infra status` sem escopo rotula os dados como apenas nativos.

Sem `--stack`, o inventário cobre esta máquina. Com `--stack example/dev`,
o controlador resolve o projeto público e a stack e, em seguida, seleciona os contêineres locais
pelos seus rótulos de propriedade registrados. Para uma stack remota ou de cluster, a resposta
vem de seus nós. Um nó que relata zero serviços é identificado separadamente
de um que não relatou seu inventário. A cobertura incompleta por nó retorna
um código de saída diferente de zero e preserva as linhas dos nós que responderam. Se o controlador
não conseguir resolver a stack solicitada, o comando relata a falha.

A configuração com falha é repetida com backoff limitado enquanto a integridade nativa permitir. Isso
não reinicia um contêiner saudável. Uma nova identidade de contêiner, horário de
reinicialização ou declarações de configuração alteradas invalidam a confirmação anterior. A transferência de backend (handoff)
preserva as observações; a sondagem nativa não pode apagar uma configuração com falha. Um
backend mais antigo não impõe esses novos diagnósticos de configuração após um rollback.

Hooks de preset personalizados devem ser idempotentes e lançar um erro em qualquer falha de etapa obrigatória.
As extensões do PostgreSQL devem existir na imagem selecionada. As novas tentativas de configuração do MinIO restauram
`anonymous=none` mesmo para um bucket criado por uma configuração mais antiga. Os erros de configuração
usam diagnósticos do Titan e ocultam credenciais de serviço conhecidas antes de limitar o texto.
Um resultado de prontidão da infraestrutura não atesta migrações de esquema da aplicação,
serviços externos ou integridade de ponta a ponta da aplicação; esses itens possuem verificações separadas.

A verificação nativa de regressão `node test/runtime/preset-readiness.mjs dist` (a partir de
`apps/omnitron` após o build) requer imagens em cache dos presets PostgreSQL e MinIO.
Ela cria apenas contêineres privados sem rede ou portas publicadas, com
CPU/memória limitadas e dados em memória, removendo exatamente esses contêineres em seguida.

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
  registro de presets expande isso para um `IServiceRequirement` completo.
- **Requisito completo** — objeto `IServiceRequirement` direto para
  serviços personalizados.

### Presets integrados {#built-in-presets}

| Preset | Tipo | Portas padrão | Observações |
| ------ | ---- | ------------- | ----------- |
| `postgres` | banco de dados | `5432` | Extensões, bancos de dados e versão configuráveis |
| `redis` | cache | `6379` | Política `maxmemory` configurável |
| `minio` | armazenamento | `9000` (API), `9001` (console) | Buckets, cota, público/privado |
| `openresty` | gateway | `8080` | Monta `configDir`, Lua com recarregamento a quente (hot-reload) |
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

O resolvedor mescla isso com a declaração no nível do ecossistema
e produz a injeção de variáveis de ambiente por aplicativo.

### Booleanos abreviados {#shorthand-booleans}

| Declaração | Efeito |
| ---------- | ------ |
| `"database": true` | Cria automaticamente um banco de dados para este aplicativo no Postgres compartilhado; injeta `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Dica de dialeto (a arquitetura de presets suporta alternativas; hoje apenas `postgres` vem integrado) |
| `"redis": true` | Atribui automaticamente um índice de DB do Redis no contêiner Redis compartilhado; injeta `REDIS_URL` |
| `"s3": true` | Bucket padrão no MinIO compartilhado (construído a partir do Dockerfile do MinIO incluído, a menos que fixado via `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket nomeado com cota |

`database.dedicated` e `redis.dedicated` existem na interface TypeScript para compatibilidade futura, mas **não são lidos** pelo resolvedor — todo aplicativo em uma stack compartilha um contêiner PostgreSQL (bancos de dados separados) e um contêiner Redis (índices de DB separados). Use uma stack separada ou um host `serviceOverrides.external` explícito quando um aplicativo exigir um servidor isolado.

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

O aplicativo recebe literalmente `SEARCH_URL=http://localhost:9200` e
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

Defina `networkMode` no nível da stack ou por variável de ambiente; o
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
do aplicativo até que todo serviço `critical: true` esteja saudável. Serviços não críticos
funcionam com base no melhor esforço.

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — desabilita o provisionamento e aponta para um
  servidor existente.
- `docker: { ... }` — sobrescreve a configuração do Docker.
- `bareMetal: { ... }` — sobrescreve a configuração bare-metal.
- `startupTimeout?: number` — sobrescreve o prazo limite de prontidão na inicialização (ms).
- `disabled: true` — ignora totalmente este serviço para esta stack.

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

1. Faz o pull da imagem (se não estiver disponível localmente).
2. Cria a rede de contêineres, se estiver ausente.
3. Inicia o contêiner com as portas, volumes e variáveis de ambiente declarados (`ports` / `volumes` / `env`).
4. Consulta o healthcheck do Docker até ficar saudável (ou atingir `startupTimeout`).
5. Reporta `ContainerState` ao resolvedor.

O ciclo de vida do contêiner é reconciliado — o provedor verifica periodicamente
se os serviços declarados correspondem aos contêineres em execução. Contêineres
com desvio de estado são reiniciados; os órfãos são removidos.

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
e as variáveis de ambiente do contêiner ficam em `environment` (não `env`). Não há
campo `privileged` / `capabilities`.

### Limites de recursos do contêiner {#container-resource-limits}

`docker.resources` se aplica a contêineres de serviço e aplicações Docker por meio
do mesmo alocador:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Os tamanhos de memória usam as unidades binárias do Docker. Um limite ou reserva positiva
de RAM deve ser de pelo menos 6 MiB; uma reserva não pode exceder um limite rígido diferente de zero. A
reserva é uma meta flexível, não um teto rígido. Memória ou CPU igual a zero desativa esse
limite; isso não configura swap. Os valores de CPU devem ser finitos, não negativos e
exatamente representáveis em nano CPUs. Um tamanho de memória compartilhada igual a zero seleciona o
padrão do Docker. `docker.shmSize` no nível superior, quando presente, sobrescreve
`docker.resources.shmSize`.

A validação é executada antes da criação de redes, volumes ou contêineres. Após a criação,
o Omnitron verifica o `HostConfig` real do Docker, incluindo substituições de cota de CPU;
apenas um rótulo de especificação desejada não é prova de que os limites estão sendo aplicados. A mesma
observação participa da reconciliação de infraestrutura e da adoção de handoff.

**Implantações existentes:** versões anteriores podiam reter declarações de recursos
sem passá-las ao Docker. A reconciliação agora reporta esses contêineres como
exigindo recriação, incluindo serviços com estado. Inspecione o plano, os volumes nomeados,
as fixações de imagem e os limites reais antes de uma janela de manutenção. Um handoff
de backend deve rejeitar infraestrutura incompatível em vez de aceitá-la silenciosamente;
novos IDs de contêineres de substituição são esperados quando a recriação é necessária. Volumes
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
de contêiner. Bind mounts leem diretamente dos caminhos do host.

## Provedor bare-metal {#bare-metal-provider}

Para stacks `prod` (ou onde quer que você não queira usar Docker), declare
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

Para um host externo que você não gerencia, prefira um `serviceOverride` da stack
com `external: { host, ports }` (veja abaixo) —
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
a configuração bare-metal descreve a instalação e o layout em disco.
Endpoints externos ativos são conectados via `serviceOverrides.external`.

### Rastreamento de pacotes do host {#tracking-host-packages}

Declare dependências do host sob a variante bare-metal que as consome. Por exemplo, um serviço que usa um proxy Tor do sistema pode acompanhar o lançamento estável da distribuição do host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

O repositório HTTPS opcional seleciona seu canal de binários `<VERSION_CODENAME>/main`. Configure-o no nó com uma chave `Signed-By` com escopo definido. Sem um repositório, a política APT do host seleciona o candidato. Uma dependência systemd como `Requires=tor@default.service` ordena os serviços e não impõe restrição de versão de pacote.

`omnitron infra inspect <project>/<stack>` lê os índices locais e reporta versões instaladas e candidatas, retenções de pacotes e incompatibilidades de origem. Administradores podem consultar as mesmas evidências em **Stacks → Diagnosticar → Inspecionar hosts** no Console. O provisionamento da stack atualiza as listas de pacotes em um diretório de estado APT privado sem privilégios `0700` antes de resolver as versões. A pré-visualização lista quaisquer novas dependências transitivas. O provisionamento verifica a seleção novamente e recusa remoções, downgrades, alterações em outros pacotes instalados ou mudanças no conjunto de dependências. Scripts de mantenedores de pacotes podem reiniciar serviços, portanto revise uma atualização em produção durante uma janela de manutenção. As verificações de pacotes são executadas na inspeção e no provisionamento. Configure manutenção programada de patches no host quando precisar de atualizações entre implantações.

Para serviços bare-metal distribuídos como arquivos verificados em vez de pacotes da distribuição, declare `binaryRelease` (`name`, `version`, `executables` e `archives[arch]` por arquitetura com `url`, `sha256` e `directory` opcional). O provisionamento verifica o resumo criptográfico do arquivo e extrai os executáveis em `/opt/omnitron/binaries/<name>/<version>` usando o verificador Python 3.9+ do host.

O preset `tor` do Docker tem um ciclo de vida de pacotes separado. Seu entrypoint no Alpine 3.24 resolve o Tor a partir da branch estável na inicialização, inclusive quando o contêiner já possui um pacote instalado. Processos em execução mantêm seus binários atuais até serem reiniciados. Inspecione o proxy do sistema e o gateway onion de forma independente.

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

`omnitron infra status` / `omnitron infra ps` exibem essas informações.

A integridade (`health`) é uma sonda atual do Docker apenas enquanto o contêiner está `running`. Um contêiner parado,
pausado ou reiniciando reporta seu status de ciclo de vida e `health: none`;
a sonda salva pelo Docker de sua execução anterior não é reutilizada como veredito atual.
`startedAt` e `healthCheck` (`{ completedAt, exitCode }`) são preenchidos em
`IStackInfraStatus['services'][name]` apenas quando o contêiner está `running`,
`exitCode` é um inteiro seguro e a comparação com precisão de nanossegundos confirma
`completedAt >= startedAt` — sondas de uma encarnação anterior do contêiner são
descartadas mesmo dentro do mesmo milissegundo. `healthCheck` é metadado de diagnóstico
para a última sonda nativa concluída (distinta do `health` agregado, e pode
se repetir entre consultas enquanto nenhuma sonda mais recente for concluída). A admissão
de preservação e o `doctor` (`infra.health-probe`) exigem sondas nativas recentes:
a string agregada `healthy` do Docker não é mais suficiente se a última sonda concluída
para o par `(containerId, startedAt)` atual estiver ausente, obsoleta (mais antiga que
60 segundos por padrão ou `interval + timeout`) ou com falha (`exitCode !== 0` ou
`failingStreak > 0`); a verificação prévia de preservação reporta `probe-pending` quando uma sonda
obsoleta ou com falha está em uma geração de contêiner inalterada e de resto saudável
(permitindo que a aceitação pós-inicialização aguarde dentro do seu prazo de observação) e
bloqueia com `probe-unverified` quando a evidência da sonda não pode ser estabelecida.
Falhas de saída, encerramentos por OOM e seus motivos permanecem disponíveis em `error`. A mesma
leitura alimenta a CLI, o Console (**Não pronto**) e a topologia.

Após uma reinicialização local do daemon do Docker, contêineres retidos com `always`/`unless-stopped`
que saíram com código `255` são recuperados automaticamente quando um contêiner irmão reiniciou
dentro de dois minutos, e um gateway de checkout recarregado verifica suas árvores montadas
e bytes Lua em relação aos workers substitutos (use `omnitron stack revalidate --checkout-restart`
ou `xec update revalidate` para integrar backends mais antigos).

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

Uma imagem, ambiente, montagem, comando ou verificação de integridade nativa alterada passa pela
reconciliação normal de especificação. Apenas os contêineres afetados são recriados;
os serviços inalterados mantêm suas identidades nativas. Os volumes nomeados permanecem no lugar.
Alterar a configuração de banco de dados ou bucket invalida o resultado de prontidão anterior, mesmo
que a especificação do contêiner não tenha mudado, e a configuração obrigatória precisa ter êxito novamente.
A substituição de contêineres pode interromper o serviço afetado: planeje essa interrupção
e verifique a compatibilidade de dados/esquemas antes de aplicar uma declaração alterada.

O candidato completo é resolvido antes de substituir a definição anterior.
Varreduras de integridade anteriores, reconciliação nativa e limpeza de endpoints são drenadas primeiro.
Provisionamento concorrente, parada, atualização de propriedade ou transferência de backend não podem confirmar
silenciosamente uma operação conflitante para a mesma stack. Uma nova tentativa com falha mantém o
observador e o estado desejado aceito para diagnóstico e nova tentativa. Uma resolução inválida
mantém a definição anterior intacta.

A remoção de uma declaração desvincula seu observador; isso **não** exclui o
contêiner nem seus dados. A remoção explícita ainda exige o fluxo comum de parada
revisada para os recursos pertencentes à stack. A atualização de propriedade apenas para monitoramento
também permanece separada: ela não pode alterar a especificação de um contêiner retido.

Execute `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
a partir de `apps/omnitron` após o build para exercitar a reconfiguração nativa, a nova tentativa
idempotente e a parada/inicialização revisada com uma sentinela de volume retido. A fixture usa
dois contêineres isolados a partir de `alpine:3.24` em cache, não publica portas e remove
apenas seus próprios contêineres e o volume temporário após a verificação.

### Um contêiner que você parou volta a rodar {#a-container-you-stopped-comes-back}

Este é o cenário que os operadores encontram primeiro e é fácil confundi-lo com
outra coisa. **Um serviço declarado que não está em execução é iniciado novamente
em um tick** — até 30 segundos após você tê-lo parado, o `docker stop`
parece ter sido desfeito. O daemon registra `Service not running — auto-restarting`.

Vale saber disso antes de tentar reproduzir uma indisponibilidade na
infraestrutura: `docker stop sample-dev-redis` dura apenas até o próximo
tick de reconciliação, em vez de manter o serviço parado. O próprio `RestartCount` do contêiner
permanece `0` — o Docker não fez isso — enquanto `StartedAt` avança, que é como você
diferencia isso de uma política de reinicialização do Docker. Para manter um serviço parado, pare-o
via `omnitron infra down` (que é uma intenção declarada, não um desvio que o
reconciliador corrige), ou execute um contêiner descartável que o daemon não gerencie.

### Quando ele para de tentar {#when-it-stops-trying}

Uma reinicialização com falha entra em backoff exponencial: 30 segundos, dobrando até um teto
de 15 minutos. A recuperação de um contêiner em execução com estado **unhealthy** usa o mesmo atraso
e contabiliza cada tentativa de recriação, incluindo uma criação bem-sucedida cujo novo
contêiner não tenha ficado saudável. `starting`, integridade desconhecida e uma chamada de
criação bem-sucedida não caracterizam recuperação. Um contêiner em execução observado como `healthy`
(ou que não declara nenhuma sonda nativa), sem falhas na configuração obrigatória, zera o atraso.
O backoff permanece visível no log de diagnóstico do daemon.

A recuperação de contêineres não saudáveis exige todos os critérios a seguir:

- Sondas Docker distintas, concluídas e com falha para o mesmo ID completo de contêiner e
  `StartedAt`; reler um resultado em cache não conta como outra falha.
- Pelo menos 60 segundos desde a primeira observação válida dessa encarnação
  não saudável, com uma nova falha no prazo ou após ele.
- Uma última sonda com no máximo 60 segundos de idade, sem data no futuro nem anterior ao
  início atual do contêiner. Evidências nativas ausentes ou inválidas mantêm o
  contêiner no lugar e registram o motivo pelo qual a recuperação está aguardando.
- Um atraso de nova tentativa expirado e uma inspeção nativa recente imediatamente antes da
  remoção. Um contêiner recuperado, reiniciado ou substituído cancela essa decisão.

O próprio estado `restarting` do Docker fica a cargo de sua política de reinicialização nativa. A recuperação
automática de integridade e o provisionamento comum usam o mesmo bloqueio de mutação por contêiner,
e ambos são drenados antes que a propriedade de monitoramento seja transferida. Apenas o ID
nativo exato com os rótulos de alocação do Omnitron correspondentes pode ser removido. A saída do comando
da sonda é excluída de `healthCheck`; os metadados contêm apenas o horário de conclusão
e o código de saída, de modo que a saída do comando não possa vazar por meio desse campo de diagnóstico.

A transferência de backend preserva as evidências nativas de falha e os atrasos de nova tentativa. Importar um
snapshot mais antigo inicia uma nova janela de confirmação: contagens históricas de sondagens não podem
comprovar falhas distintas. Um rollback para um backend mais antigo restaura a política de recuperação
daquela versão; ele não mantém as garantias de segurança mais recentes.

Para verificar os timestamps reais das sondas do Docker e o período de carência decorrido, execute
`node test/runtime/native-health-recovery.mjs dist` a partir de `apps/omnitron` após
o build. Ele usa uma imagem `alpine:3.24` em cache em um contêiner descartável com
0,25 CPU, 32 MiB de memória, sem rede, portas ou volumes. Ele observa a falha real
e a recuperação por pelo menos 60 segundos e, em seguida, remove apenas seu próprio contêiner.

## Limpeza de endpoints fantasmas {#phantom-endpoint-janitor}

Aplicações que travam ou são removidas deixam injeções de variáveis de ambiente obsoletas
no armazenamento de estado. O coletor de fantasmas faz a varredura disso:

- Endpoints referenciados apenas por aplicações removidas → marcados como fantasma.
- Endpoints fantasma mais antigos que a janela de retenção são descartados
  do armazenamento de estado.
- Os contêineres Docker subjacentes não são removidos, a menos que seja explicitamente
  solicitado (o operador pode querer manter os dados).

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
`{ secret: 'X' }` refere-se a uma chave no armazenamento criptografado
de segredos do daemon (`omnitron secret set X ...`). Os segredos são resolvidos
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

Quatro tipos de sonda — `http`, `tcp`, `command` e `jsonrpc` (para daemons JSON-RPC 2.0
e nós RPC). O gate de infraestrutura usa essas sondas para decidir quando
desbloquear a inicialização de aplicações dependentes.

### Sondas JSON-RPC limitadas e contas privadas de sonda {#bounded-jsonrpc-probes}

As verificações de integridade JSON-RPC mantêm seu comando `CMD-SHELL` existente e o
`containerSpecHash`, a menos que você habilite `boundedProbe: true` (um
`docker.healthCheck` explícito sempre tem precedência). Alternar `boundedProbe` altera
a verificação de integridade imutável do Docker e exige substituição revisada do contêiner em
ambas as direções (`--infrastructure preserve` recusa incompatibilidades de especificação):

- **Timeouts orçados e flags seguras do `curl`:** Exige `timeout >= 2ms` externo do Docker
  (padrão `'10s'`). O Omnitron aloca o tempo total de transferência em 80% do timeout
  do Docker e o timeout de conexão na metade disso até `2s` (mín. `1ms`; por exemplo, `10s`
  → `2s` de conexão, `8s` de `--max-time`) e executa `curl -q -sf --globoff --noproxy '*'`
  (desativando `.curlrc`, proxies e globbing de URL). Sem `requireResult`, ele
  substitui o shell externo por `exec curl ... --output /dev/null`.
- **Validação estrita de JSON-RPC 2.0 (`requireResult: true`):** Exige
  `boundedProbe: true`, `curl` 8.4+ e `jq` dentro do contêiner. Limita o tamanho
  da resposta em `--max-filesize 65536` (64 KiB) e verifica saída `0` do curl, HTTP `200`
  e um único objeto JSON-RPC 2.0 (`jsonrpc == "2.0"`, `id == "health"`, sem campo
  `error`, `has("result")`, `.result != null` — `false` e `0` são válidos —
  e números finitos). A ausência de `jq` faz a sonda falhar; o corpo e os erros de parse são
  descartados para que a saída da sonda não vaze.
- **Perfil estrito de streaming (`resultProfile: 'strict-v1'`):** Endurecimento opcional
  que exige `boundedProbe: true`, `requireResult: true`, `timeout >= 1s` externo do Docker,
  `/bin/sh` POSIX, `curl` 8.4+, `jq` 1.7+ (`--stream`), `timeout` do GNU
  coreutils (sinalização de grupo de processos sem `--foreground`) e um
  init de contêiner que recolha descendentes encerrados. `curl` recebe 70% do
  timeout do Docker (`--max-filesize 65536`), um watchdog independente `LC_ALL=C timeout
  --signal=KILL` em 80% encerra todo o grupo de processos (incluindo
  um parser `jq` travado), e `jq -ne --stream` rejeita campos de envelope
  duplicados no nível superior (incluindo grafias com escape e valores de objeto disjuntos),
  profundidade de aninhamento `> 64` e números não finitos/NaN antes que o `jq` possa
  colapsá-los. Omitir `resultProfile` preserva os comandos gerados existentes
  byte a byte.
- **Credenciais de sonda provisionadas pelo cofre (`probeNetrcFile` / `probeNetrcAuth`):**
  Provisione ou rotacione credenciais com
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  que grava `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` em um
  diretório `0700`). Monte o **diretório pai** como somente leitura (`readonly: true`,
  nunca um bind direto de arquivo, que fixa o inode antigo entre rotações atômicas) em
  `docker.volumes`, depois defina `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` e omita
  `auth` inline. Daemons autenticados por cookie exigem um `command` ou `docker.healthCheck` personalizado.

## Integração com gateway de API {#api-gateway-integration}

Quando `gateway` está configurado (predefinido ou personalizado), o Omnitron
materializa uma configuração do OpenResty a partir do seu `configDir` mais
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

Isso significa que o processo da sua aplicação pode mudar de porta e a configuração
do nginx escrita pelo operador não muda — o mapa de upstream gerado
sempre aponta para o endereço atual. Defina `GATEWAY_UPSTREAM_TRANSPORT=unix`
ao rotear para sockets de domínio Unix locais; o Omnitron só abre regras condicionais
de firewall TCP no host quando upstreams TCP exigem isso.

## Ingress público gerenciado pelo host {#host-owned-public-ingress}

Para hosts Linux de produção multi-tenant, o `OmnitronInfra` gerencia um único
contêiner público do OpenResty de forma independente das stacks de aplicação e
das reinicializações do daemon. Ele possui rótulos dedicados
`omnitron.host-ingress.*` e omite deliberadamente `omnitron.managed`, além dos
rótulos de projeto e stack, para que a desmontagem de stacks e um `infra down`
comum nunca o selecionem. O estado e os snapshots privados imutáveis de
certificados ficam em `~/.omnitron/host-ingress` (faça backup com permissões
restritivas); a publicação usa `--pull never` em uma imagem fixada por digest
`@sha256:...`, uma trava `flock` do Linux e limites restritos de contêiner
(`1` worker, `1` CPU, `256 MiB` de RAM, `64` PIDs, `64 MiB` de tmpfs).

Configure o host uma única vez (as configurações são imutáveis após a
configuração; o listener de controle faz bind apenas em `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` especifica `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` e `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
ou `{ "mode": "direct", "trustedCidrs": [] }`). Hosts HTTP desconhecidos e SNI
TLS desconhecido são rejeitados.

As aplicações publicam rotas por meio de gerações compare-and-swap indexadas
pela tupla completa de proprietário `(project, stack, app)` (`expectedGeneration: null`
apenas na primeira publicação; os upstreams são restritos aos endereços literais
`127.0.0.1` ou `::1`; `maxBodyBytes` tem padrão de `16 MiB` com limites de
`1–128 MiB`):

| Comando | Efeito |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status somente leitura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Verificação de admissão somente leitura (propriedade, portas reservadas, esquema, correspondência de SAN/chave do certificado; reporta `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging imutável + `nginx -t` real sem modificar `current` (`nativeConfigValidated: true`, retorna `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publicação atômica via symlink + confirmação de geração em loopback (suporta `preparedOwnerRevision` e `takeover` inicial legado) |
| `omnitron --json infra ingress remove <manifest>` | Remove um proprietário `(project, stack, app)` mantendo os outros tenants intactos |
| `omnitron --json infra ingress restore <manifest>` | Reverte um proprietário para `fromGeneration` protegido por `expectedGeneration` + `expectedOwnerRevision` sem afetar outros tenants |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Reverte a transferência inicial de origem legada de sequência 1 antes que um segundo tenant ingresse |
| `omnitron --json infra ingress recover` | Conclui ou reverte uma publicação interrompida ou um diário de takeover após uma falha |

Para colocar um tenant em manutenção durante um deploy sem perturbar os demais
tenants, preserve seus domínios, TLS e `reservedPorts` e substitua suas
locations por `[{ "path": "/", "deny": 503 }]` (serve `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Para a migração inicial a partir de uma origem em
host-network gerenciada pela própria aplicação, forneça um descritor `takeover`
(`containerId`, `containerName`, `expectedLabels` e sonda DER folha fixada
`certificateSha256`) no primeiro `validate`/`apply`; `stack start --infrastructure preserve --dry-run`
rastreia o predecessor verificado em `retainedIngress`. Agora, um `stack stop`
completo pode concluir a remoção do projeto original depois que suas rotas tiverem
sido retiradas, verificando a geração posterior em atendimento, o proxy de host
ativo e a identidade do predecessor aposentado, ao mesmo tempo em que bloqueia a
recriação automática durante uma parada incompleta. Consulte [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-INGRESS.md).

## Raízes de armazenamento e reservas em lote {#storage-roots-and-batch-reservations}

Trabalhos de longa duração que expandem volumes locais ou o armazenamento de objetos MinIO podem coordenar
capacidade por meio de reservas SQLite pertencentes ao controlador em vez de disputar espaço livre
em disco. Salve as identidades locais à instância do sistema de arquivos (`device` + `inode`)
para imagens de VM, armazenamento de suporte e diretórios temporários (scratch) com
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(os valores iniciais podem ser definidos via `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` e `OMNITRON_STORAGE_SCRATCH_ROOT`, persistidos
em `SavedDaemonConfig.storageRoots` e nunca expostos nas configurações RPC do daemon).
Em um daemon mestre gerenciado com raízes de armazenamento virtuais configuradas, essas mesmas
raízes também ativam a [proteção de reserva de métricas do controlador](./observability.md#metric-persistence-and-confirmation).

Três subcaminhos públicos expõem os auxiliares compartilhados de admissão, orçamento e anexação
de workers confiáveis:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`, além dos tipos
  `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`,
  `StorageRecovery`, `StorageObligation`) — reserva
  o crescimento de pico entre dispositivos compartilhados, limites por ponto de montagem e raízes
  de VM/suporte/scratch (contabilizando crescimento de `2x` em `minio-data`), envia cada lote com base em
  uma observação recente (`OmnitronInfra.observeStorage`, `reserveStorage`,
  `submitStorage`, `settleStorage`) e mantém tíquetes pendentes entre
  reinicializações do controlador. Passe `observedSettlement: true` em `StorageBatch` para
  exigir igualdade exata do tíquete em `submitStorage`/`settleStorage` e uma nova
  observação pós-gravação (`settleStorage({ ticket, outcome, snapshot })`)
  correspondente ao proprietário e à topologia atuais antes de liberar a capacidade (se um controlador
  legado omitir `observedSettlement: true` na concessão retornada,
  `runStorageBatch` cancela a reserva não enviada e retorna
  `{ state: 'reconcile', batch }` em vez de recorrer a uma gravação
  desprotegida). Lotes versionados enviam `jobVersion` e `withdrawalDigest` de 64 caracteres hexadecimais em
  `reserveStorage` (exigindo `snapshot.readyDecline === true` quando
  `withdrawalDigest` estiver definido) e verificam `outstandingVersionDigest`,
  `withdrawalDigest` e `outstandingTopology` via `storageStatus` tanto após
  `reserveStorage` quanto após `submitStorage` antes de reivindicar/executar ou liquidar;
  quando `withdrawalDigest` está definido, recusas de capacidade (`paused_capacity` incluindo
  `insufficient` / `expired`), ausência de `observedSettlement: true` na
  concessão retornada ou expiração de tíquete antes do despacho retêm a reserva e
  retornam `{ state: 'reconcile', batch }` até que `declineReady` verifique
  a desistência e avance a revisão.
  Antes da preparação para reinicialização do runtime, retenção de reversão ou transferência do backend,
  `OmnitronDaemon` chama `StorageAdmission.assertDrained()` e recusa a transferência
  enquanto qualquer retenção de armazenamento permanecer não liquidada. Após uma resposta perdida, reconcilie via
  `OmnitronInfra.storageStatus` antes de liquidar ou enviar novamente.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — calcula a
  reserva por sistema de arquivos (1/64 da capacidade limitada entre 1 e 8 GiB) e a margem de gravação
  do MinIO (piso de 1% mais 1 GiB para partes de tamanho desconhecido ou `2x` para partes de tamanho
  conhecido), e expõe `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`)
  emitido por `omnitron --json backend install` quando as verificações de reserva recusam antes de
  criar uma cópia. No Console, **Contêineres → Verificar espaço** e
  `omnitron doctor --volumes-only` leem essas mesmas margens.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — inicia um
  **novo** `BootstrapProcess` instalado dedicado de instância única dentro do
  processo proprietário confiável e anexa um único `StorageExecutor` de reivindicação única à
  instância instalada do Titan sem ingressar em um worker existente nem descobrir
  executores a partir de exportações de worker ou configuração. Valida um objeto estrito de opções com 9 chaves
  (`bootstrapPath` como a entrada ativa original, `processName`,
  `definitionName` opcional quando um alias de release diferir de `defineSystem().name`,
  construtor `root` exato, `InstalledRuntimeContext` verificado em tempo real com
  `entry.mode === 'bootstrap'`, `executor` de reivindicação única, `approval` não nulo,
  `recoveryId` opcional e uma verificação de atividade/concessão `current()` invocada em cada
  limite de inicialização). Rejeita standby, `requestOnly`, `activation: 'after-ready'`,
  `portOffset`, `bundledModulePath`, pools multi-instância ou um gancho
  `afterCreate` ausente. Executa `executor.prepareAttachment(app, root, approval,
  recoveryId)` antes de `afterCreate(app, ModuleClass)`, sempre invoca `cancel()`
  em `finally` e aguarda `attached` quando `{ staged: true }`, mantém o executor
  aberto apenas quando `attached === true` é confirmado e garante desmontagem idempotente
  com fechamento único em caso de recusa, falha ou `shutdown()`.

### Trabalhos de armazenamento confiáveis e diário local limitado {#trusted-storage-jobs}

Para agendadores confiáveis que precisam sobreviver a falhas de workers sem executar em duplicidade
nem liberar a capacidade reservada prematuramente, combine `openStorageJournal` com
`bindStorageJob` (consulte
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/storage-jobs.md)):

- **Fixação de política (`StorageJobPolicy`) e pré-verificação de cobertura (`doctor --storage-job`)**:
  fixa `project`, `stack`, `job`, `expectedOwner`, até `32` destinos
  `(service, role)` únicos (`role` em `'postgres-data' | 'postgres-wal' |
  'minio-data'`, `containerId` de 64 caracteres hexadecimais, `startedAt`, `mount` absoluto,
  `maxBytes` positivo) e `maxScratchBytes` opcional. Qualquer fixação `'postgres-data'` exige
  uma fixação `'postgres-wal'` correspondente para o mesmo `service` (e vice-versa). Execute
  `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, pertencente ao
  chamador, sem links nem permissões de gravação para grupo/outros; mutuamente exclusivo com
  `--compare-volumes`) para verificar a cobertura da política em relação a uma chamada
  `OmnitronInfra.observeStorage()` sem reservar espaço nem enviar gravações
  (`data.jobCoverage` com ordinais de destino baseados em 1, `'scratch'`,
  `writeVerified: false` e achado `infra.storage-job` em caso de cobertura incompleta).
- **Invariantes de runtime e sistema de arquivos (`openStorageJournal`)**: carrega
  `node:sqlite` sob demanda (lazily) e exige **POSIX + `node:sqlite` com
  `enableDefensive` e `StatementSync.prototype.iterate`** (linha de base testada:
  **Node.js 24.13.0**). O caminho do diário deve ser um caminho canônico sem links simbólicos
  dentro de um diretório `0700` pertencente a `process.getuid()`, com um arquivo `0600`
  de link único (`umask 077` recomendado) e uma `integrityKey` estável de 32 bytes
  armazenada fora do SQLite (zerada em `close()`). Passe
  `create: true` **uma única vez** durante o provisionamento e omita-o em inicializações comuns.
  Todos os metadados e registros por slot têm preenchimento de largura fixa e são selados com HMAC-SHA256
  para que atualizações terminais nunca aumentem o banco de dados no limite de capacidade e nenhum
  ID de negócio, proprietário, ponto de montagem ou hash em texto simples apareça em disco.
- **Capacidade limitada (`StorageJournalFullError`)**: `maxEntries` tem padrão
  `1024` IDs vitalícios (incluindo entradas liquidadas e revertidas).
  `store.capacity()` reporta `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` — com `maxEntries = 1024`,
  `maxDatabaseBytes` é `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` é `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) e
  `quotaBytes` é `25.75 MiB`. Esgotar o orçamento de IDs ou a cota do sistema de arquivos
  lança `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Execução, desistência e recuperação isolada (fenced recovery)**: chame `store.approve(approval)`
  apenas para uma operação autorizada nunca vista antes, persista o
  `StorageJobKey` retornado e execute `jobs.run(key.id)`. `run(id)` usa
  `observedSettlement: true`, verifica o proprietário atual, a versão persistida do trabalho,
  a prova de desistência e a topologia de armazenamento antes da execução, e retorna
  `{ state: 'reconcile', batch }` em qualquer resultado incerto. Após uma reinicialização,
  reabra o diário sem `create: true`, verifique
  `store.matchesApproval(reconstructed, savedKey)` e chame
  `jobs.reconcile(savedKey.id)` — `reconcile` nunca reserva, envia nem
  executa novos trabalhos e nunca chama `approve()`.
  - **`StorageApproval.evidence` e consulta somente leitura de obrigação/reivindicação**: anexe
    `evidence: { proofSha256, review }` opcional (ambos SHA-256 de 64 caracteres hexadecimais em minúsculas)
    para vincular aprovações ao esquema `'storage-job/2'` (`+192` bytes reservados no slot,
    exigido literalmente em `matchesApproval`; aprovações legadas permanecem
    `'storage-job/1'`). Use `store.readObligation(id, authority)` (`authority`:
    `storageStatus` + `observeStorage`) para inspecionar uma `StorageObligation`
    evidenciada não resolvida (incluindo reservas expiradas, porém pendentes) sem
    emitir, reivindicar, enviar ou liquidar, e `store.readClaim(key,
    approval)` para um snapshot local `{ deadlineMs, dispatched }` mesmo após o
    proprietário fechar o tíquete (a expiração nunca apaga uma reivindicação, e nenhum dos valores
    comprova a efetivação pela aplicação).
  - **`store.declineReady(options: StorageDeclineOptions)`**: faz a transição
    atômica de uma entrada `'ready'` não reivindicada para `'withdrawn'` (`StorageJobEntry['state']`),
    envia `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`
    e retorna `true` somente após confirmar que o controlador registrou `declined`
    em `revision + 1` sem recibo de aplicação (`StorageJobJournal.withdrawalDigest?`
    fornece o resumo da prova). Uma confirmação ausente mantém a obrigação em aberto.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: liquidação emergencial
    em tentativa única para um trabalho versionado, enviado, expirado e comprovadamente efetivado
    após uma perda inesperada do proprietário sob uma concessão de execução `successor` estritamente mais nova
    (época maior e resumo de política raiz idêntico).
    Exige que `readFence(key)` retorne um `StorageRecovery`
    (`outcome: 'committed'`, `successor`, `fenceDigest` de 64 caracteres hexadecimais), duas observações
    recentes após a expiração do tíquete sob `successor`, topologia de armazenamento
    inalterada e registra um piso durável `minimumEpoch` no livro-razão.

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

## Vínculos de infraestrutura retida {#retained-infrastructure-bindings}

Ao migrar uma stack de infraestrutura legada pertencente ao host (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
é executado pelo soquete Unix local como um protocolo explícito de custódia usando
selagem bilateral Ed25519 + X25519 ECDH-ES/A256GCM:

| Comando | Efeito |
| ------- | ------ |
| `omnitron retained-bindings identity` | Imprime a identidade da chave pública do custodiante para selagem bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Aprova um tíquete de vínculo legado revisado com base no resumo exato da declaração |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sela ou aplica uma cápsula de vínculo aprovada em um novo arquivo de saída |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoga um tíquete de vínculo aprovado anteriormente |

## Superfície de CLI {#cli-surface}

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona toda a infraestrutura |
| `omnitron infra down` | Para e remove contêineres autônomos próprios pelos seus IDs Docker observados. Seus volumes são mantidos. A flag legada `--volumes` retorna um erro. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventário do host local ou os contêineres observados e a configuração da stack selecionada |
| `omnitron infra logs [service] [-f] [-n N]` | Acompanha os logs dos contêineres |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL da stack local ou executa SQL uma única vez. O comando retorna o status de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis da stack local ou executa um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Revisa, executa ou inspeciona migrações de uma stack registrada (incluindo migrações de release locais preparadas com `--release --ledger`) ou executa scripts autônomos de migração do workspace em ordem de dependência. Consulte [Migrações de banco de dados](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recria os contêineres autônomos próprios e reutiliza seus volumes existentes. |

Quando várias stacks têm o mesmo serviço em um host, selecione explicitamente a stack proprietária. A CLI corresponde os rótulos de projeto e stack e abre o contêiner inspecionado por ID. Um banco de dados de aplicação com escopo ausente encerra o comando com um erro. Para uma stack remota, abra um terminal em seu nó e execute o comando lá.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referência completa: [CLI / Infraestrutura](./cli.md#infrastructure).

## Modos de falha {#failure-modes}

| Sintoma | Causa | Correção |
| ------- | ----- | -------- |
| Aplicação presa em "waiting for infrastructure" | Serviço crítico não saudável ou excedendo o tempo limite | `omnitron infra status` para verificar; aumente `startupTimeout` |
| `omnitron infra up` relata colisão de porta | Duas stacks competindo pela mesma porta | Use `portOffsets` nas configurações da stack |
| Reconciler continua recriando um contêiner | A imagem mudou, mas o cache está obsoleto | `docker pull` ou `omnitron infra reset` |
| Variáveis de ambiente fantasmas na aplicação | Declaração de serviço antiga não limpa | O janitor de fantasmas trata disso automaticamente; execute novamente após a janela de retenção |
| Health check passa, mas a aplicação não consegue conectar | Firewall de rede / incompatibilidade de rede Docker | Verifique se o contêiner está na rede certa; confira `omnitron infra logs <service>` |

## Antipadrões {#anti-patterns}

- **Fixar `DATABASE_URL` diretamente no código da aplicação.** O objetivo principal do
  subsistema é injetá-la. Leia `process.env.DATABASE_URL`.
- **Omitir `critical: true` em serviços essenciais.** Sem isso,
  a aplicação inicia antes de o banco de dados estar pronto e falha
  abruptamente. O padrão é `true`; mantenha-o.
- **Compartilhar uma instância `redis` entre dev e staging sem offsets
  de DB.** Os espaços de chaves colidem. Use `portOffsets` e
  `redisDbOffset`.
- **Usar a redefinição de contêiner para limpar um banco de dados.** A redefinição mantém os volumes nomeados. Use o procedimento de manutenção revisado do próprio banco de dados para alterar seu conteúdo.
- **Incorporar segredos em templates de ambiente como literais.** Use o
  template `${secret:X}`; o daemon descriptografa no momento da injeção.
- **Ignorar o resolvedor para escrever o Docker Compose manualmente.**
  Desvios em relação a `omnitron.config.ts` causam recriações excessivas no reconciler.

## Prontidão antes do provisionamento {#readiness-before-provisioning}

Use `omnitron stack diagnose <project> <stack>` ou **Stacks → Diagnose** antes de
iniciar um ambiente. Isso é uma observação, não uma execução em dry-run dos
hooks da aplicação. Ele resolve o plano de infraestrutura local usando o mesmo
resolvedor do provisionamento, sem reservar portas nem registrar um novo proprietário.

Requisitos de banco de dados e bucket inferidos automaticamente sobrevivem a substituições explícitas
de porta ou credencial. Declarações conflitantes para o mesmo contêiner recusam
o plano em vez de escolher silenciosamente a especificação da primeira aplicação.
Uma predefinição de serviço inválida falha na resolução em vez de recorrer a um plano
legado diferente. Consulte [Relatórios de prontidão do Console](./console.md#stacks) para cobertura e
[Códigos de saída da CLI](./cli.md#stack-management) para automação.

## Veja também {#see-also}

- [Configuração](./configuration.md) — onde `infrastructure: { ... }` fica
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referência de serviços](./services-reference.md) — métodos de `OmnitronInfra`
- [Arquitetura](./architecture.md#infrastructure-subsystem) — onde isso se encaixa
