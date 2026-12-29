---
sidebar_position: 2
id: "pt-br/titan/configuration/sources"
slug: "/pt-br/docs/titan/configuration/sources"
title: "Fontes de configuração"
description: "Arquivos, variáveis de ambiente, argv, objetos, remoto — todas as formas de carregar configurações."
locale: "pt-br"
canonicalId: "titan/configuration/sources"
canonicalSha256: "660e7aa43c8e084f"
---

# Fontes de configuração {#configuration-sources}

Uma fonte produz um objeto de configuração parcial. Múltiplas fontes são mescladas;
a união resultante é o que sua aplicação enxerga.

Os formatos abaixo correspondem à união `ConfigSource` real de
`@omnitron-dev/titan/module/config`:

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## Cinco tipos de fonte integrados {#five-built-in-source-types}

### Arquivo — JSON / YAML / TOML / INI / .env {#file--json--yaml--toml--ini--env}

```typescript
{
  type:     'file',
  path:     'config/default.yaml',
  format?:  'json' | 'yaml' | 'toml' | 'ini' | 'env',  // auto-detected if omitted
  encoding?: 'utf8',
  transform?: (data) => data,
  optional?: false,
}
```

Lê um arquivo na inicialização. O formato é detectado automaticamente pela extensão caso
`format` não seja especificado.

> O tipo `format` aceita `'toml' | 'ini'`, mas o
> `ConfigLoaderService` atual analisa apenas `json`, `yaml`, `env` e
> `properties` — passar `toml`/`ini` lança um erro no momento do carregamento. Use um
> dos formatos suportados até que o suporte no carregador seja implementado.

#### O que `optional` perdoa {#what-optional-forgives}

`optional: true` significa que o arquivo pode estar AUSENTE. Não significa que o arquivo pode
estar ERRADO.

Um caminho ausente retorna `{}` e a inicialização continua, que é justamente o objetivo da
opção — um `config/local.yaml` ignorado pelo git que a maioria das máquinas não possui. Mas
um arquivo que EXISTE e não pode ser usado — conteúdo impossível de analisar, um `format`
não suportado, um caminho que não pode ser lido — lança uma exceção, seja `optional` ou não.

O limite é traçado onde o carregador já o traça: a verificação de existência. Um
erro de digitação em um arquivo YAML opcional costumava ser ignorado tão facilmente quanto um arquivo ausente,
fazendo a aplicação inicializar com os valores padrão sem nada que indicasse que o arquivo que ela
recebeu instrução para ler havia sido ignorado. Essa é a falha que `optional` menos pode
se dar ao luxo de cometer, pois o operador que escreveu o arquivo acredita que ele está em vigor.

Os dois casos são diferenciados no código — o carregador marca o erro como `malformed`
— em vez de corresponder ao texto de uma mensagem, portanto isso não muda caso a
redação mude.

### Variáveis de ambiente {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Variáveis de ambiente que correspondem a `prefix` tornam-se chaves de configuração. `APP_DATABASE__URL`
torna-se `database.url` quando `separator: '__'`.

### Argv {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

Lê flags de linha de comando.

### Objeto inline {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

Note que é `data` (não `value`). Um objeto literal; útil para padrões
que não justificam um arquivo.

### HTTP remoto {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

Busca a configuração uma vez por `load()` / `reload()` (ela **não** faz polling
periódico). `ConfigLoaderService.loadRemote()` usa por padrão `timeout: 5_000`
ms e `retry: 3` tentativas com backoff exponencial de 200 ms–2 s + jitter em
`5xx`, `408`, `429`, `AbortError` e erros de rede transitórios.

## Ordenação de fontes {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Ready[(loaded config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

As fontes são mescladas na ordem listada (mesclagem profunda — a última vence por
chave-folha):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Você também pode atribuir uma `priority` explícita na interface base `IConfigSource`
quando a ordem natural for inconveniente.

## Layout convencional de fontes {#conventional-source-layout}

Um padrão comum:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [
    { type: 'file', path: 'config/default.yaml' },
    { type: 'file', path: 'config/local.yaml', optional: true },
    { type: 'env',  prefix: 'APP_' },
  ],
})
```

- `default.yaml` — versionado no git, padrões sensatos.
- `local.yaml` — ignorado pelo git, sobrescritas do desenvolvedor.
- variáveis de ambiente `APP_*` — segredos de produção, parâmetros dinâmicos de infraestrutura.

Arquivos específicos de ambiente (`production.yaml`, etc.) podem ser carregados
adicionando uma fonte extra cujo `path` é calculado na inicialização a partir
da detecção de ambiente da sua aplicação.

## Fontes personalizadas {#custom-sources}

Forneça seu próprio carregador estendendo `ConfigLoaderService` ou
implementando `IConfigSource` junto com um shim de registro. Ambos são exportados de
`@omnitron-dev/titan/module/config`.

## Antipadrões {#anti-patterns}

- **Segredos em arquivos commitados no git.** `config/default.yaml`
  não deve conter segredos de produção. Use variáveis de ambiente ou um gerenciador de
  segredos.
- **Caminhos de configuração dinâmicos vindos de entrada do usuário.** Uma vulnerabilidade de
  injeção de configuração. Use apenas caminhos estáticos ou valores de fontes
  confiáveis.
- **Configuração monolítica grande.** Um `default.yaml` de 500 linhas é difícil de
  compreender. Divida em arquivos por domínio e carregue-os
  individualmente.
