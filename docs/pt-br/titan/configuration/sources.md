---
sidebar_position: 2
id: "pt-br/titan/configuration/sources"
slug: "/pt-br/docs/titan/configuration/sources"
title: "Fontes de Configuração"
description: "Arquivos, variáveis de ambiente, argv, objetos, remoto — todas as formas de carregar configuração."
locale: "pt-br"
canonicalId: "titan/configuration/sources"
canonicalSha256: "3d8f8abe5159fac7"
---

# Fontes de Configuração {#configuration-sources}

Uma fonte produz um objeto de configuração parcial. Múltiplas fontes são mescladas;
a união é o que sua aplicação enxerga.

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

Lê um arquivo na inicialização. O formato é detectado automaticamente pela extensão se
`format` não for especificado.

> O tipo `format` aceita `'toml' | 'ini'`, mas o `ConfigLoaderService`
> atual faz o parse apenas de `json`, `yaml`, `env` e
> `properties` — passar `toml`/`ini` lança uma exceção no momento do carregamento. Use um
> dos formatos suportados até que o suporte no loader seja adicionado.

#### O que `optional` tolera {#what-optional-forgives}

`optional: true` significa que o arquivo pode estar AUSENTE. Não significa que o arquivo possa
estar ERRADO.

Um caminho ausente retorna `{}` e a inicialização continua, que é justamente o propósito da
opção — um `config/local.yaml` ignorado pelo git que a maioria das máquinas não tem. Mas
um arquivo que EXISTE e não pode ser usado — conteúdo que não pode ser analisado, um
`format` não suportado, um caminho que não pode ser lido — lança uma exceção, seja `optional` ou não.

O limite é traçado onde o loader já o traça: a verificação de existência. Um
erro de digitação em um arquivo YAML opcional costumava ser ignorado com a mesma facilidade que um arquivo ausente,
fazendo com que a aplicação inicializasse com os valores padrão sem nada que indicasse que o arquivo
instruído para leitura havia sido ignorado. Essa é a falha que `optional` menos pode
se dar ao luxo de cometer, porque quem escreveu o arquivo acredita que ele está em vigor.

Os dois casos são diferenciados no código — o loader marca o erro como `malformed`
— em vez de comparar o texto da mensagem, portanto isso não muda mesmo se a
redação for alterada.

### Variáveis de ambiente {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Variáveis de ambiente que correspondem ao `prefix` tornam-se chaves de configuração. `APP_DATABASE__URL`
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

Observe `data` (e não `value`). Um objeto literal; útil para valores padrão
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

Busca a configuração a partir de uma URL. A rebusca periódica é definida pela
implementação; consulte o código-fonte do `ConfigLoaderService` para verificar o
comportamento atual.

## Ordenação de fontes {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Frozen[(frozen config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

As fontes são mescladas na ordem listada (mesclagem profunda — a posterior prevalece por
chave folha):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Você também pode atribuir uma `priority` explícita na base `IConfigSource`
quando a ordem natural for inconveniente.

## Organização convencional de fontes {#conventional-source-layout}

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

- `default.yaml` — versionado no git, valores padrão sensatos.
- `local.yaml` — ignorado pelo git, sobrescritas locais do desenvolvedor.
- variáveis de ambiente `APP_*` — segredos de produção, parâmetros dinâmicos de infraestrutura.

Arquivos específicos de ambiente (`production.yaml`, etc.) podem ser carregados
adicionando uma fonte extra cujo `path` é calculado na inicialização a partir
da detecção de ambiente da sua aplicação.

## Fontes personalizadas {#custom-sources}

Forneça seu próprio loader estendendo `ConfigLoaderService` ou
implementando `IConfigSource` junto com um adaptador de registro. A interface da fonte
e o loader ficam em
`@omnitron-dev/titan/module/config/config-loader.service.ts`.

## Antipadrões {#anti-patterns}

- **Segredos em arquivos commitados no git.** `config/default.yaml`
  não deve conter segredos de produção. Use variáveis de ambiente ou um
  gerenciador de segredos.
- **Caminhos de configuração dinâmicos vindos de entrada do usuário.** Uma
  vulnerabilidade de injeção de configuração. Use apenas caminhos estáticos ou valores de
  fontes confiáveis.
- **Configuração monolítica grande.** Um `default.yaml` de 500 linhas é difícil de
  compreender. Divida em arquivos por domínio e carregue-os
  individualmente.
