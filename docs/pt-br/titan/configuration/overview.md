---
sidebar_position: 1
id: "pt-br/titan/configuration/overview"
slug: "/pt-br/docs/titan/configuration/overview"
title: "Configuração"
description: "Configuração em camadas, validada e com hot reload para aplicações Titan."
locale: "pt-br"
canonicalId: "titan/configuration/overview"
canonicalSha256: "416d07e754694a65"
---

# Configuração {#configuration}

O `ConfigModule` é um dos serviços principais carregados automaticamente com cada
aplicação Titan (junto com o `LoggerModule` e o singleton `Netron` de `NETRON_TOKEN`).
Desative-o com `disableCoreModules: true` se precisar fornecer o seu próprio.

Este é o ponto de entrada. Veja os detalhes em:

- [Fontes](./sources.md) — arquivos, env, argv, objetos, fontes remotas.
- [Validação](./validation.md) — configuração verificada por schema na inicialização.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` e o callback `onChange`.

## O modelo mental {#the-mental-model}

A configuração é **em camadas**: múltiplas fontes são mescladas em um único
objeto tipado. Fontes posteriores sobrescrevem as anteriores. Opcionalmente,
pode ser validada contra um schema Zod.

```typescript
import { ConfigModule } from '@omnitron-dev/titan/module/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      schema: AppConfigSchema,
      sources: [
        { type: 'file', path: 'config/default.yaml' },
        { type: 'env',  prefix: 'APP_' },
      ],
      validateOnStartup: true,
      watchForChanges:   true,
    }),
  ],
})
class AppModule {}
```

`ConfigModule.forRoot` também aceita `defaults` (atalho para padrões inline),
`cache: { enabled, ttl }`, `global` e `environment`. Para configuração assíncrona, use
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })` e,
para subárvores de funcionalidades tipadas, use `ConfigModule.forFeature(name, schema)`.

> **Três ressalvas sobre o `ConfigModule` na `v0.4.47`:**
> - `defaults` é **ignorado sempre que `sources` também é fornecido** — se você passar
>   `sources`, coloque `{ type: 'object', data: defaults }` primeiro em `sources`.
> - `ConfigModule.forRootAsync({ imports })` **não** anexa `imports` ao
>   `DynamicModule` retornado — importe os módulos necessários para `inject` diretamente no
>   seu módulo raiz ou de funcionalidade.
> - `ConfigModule.forFeature(name, schema)` registra seu provider de factory
>   assíncrono validado sob `createToken(\`Config:${name}\`)` (de
>   `@omnitron-dev/titan/nexus`), portanto injete esse token para receber a fatia tipada.

## Lendo a configuração {#reading-config}

### Por meio do `ConfigService` {#through-configservice}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { ConfigService, CONFIG_SERVICE_TOKEN } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  @Public()
  async findById(id: string) {
    const ttl = this.config.get<number>('cache.ttlMs', 60_000);
    // For schema-validated, default-populated reads, use getTyped():
    const cache = this.config.getTyped(CacheConfigSchema, 'cache');
    // …
  }
}
```

`get<T>(path, default?)` retorna o valor no caminho separado por pontos usando o
genérico `<T>` fornecido pelo chamador (ele **não** é tipado automaticamente a partir do
schema Zod em nível de módulo). Use `getTyped<T>(schema, path?)` (ou
`ConfigModule.forFeature(name, schema)`) quando quiser validação Zod,
tipos de retorno inferidos e valores de `.default()` / `.prefault()` do Zod aplicados.

### Por meio de decoradores {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` de `@omnitron-dev/titan/module/config` é um atalho de decorador
de parâmetro para `@Inject(CONFIG_SERVICE_TOKEN)` — ele injeta a
**instância de `ConfigService`**, não um objeto de configuração bruto. (Observação:
`@omnitron-dev/titan/decorators` exporta um decorador `@InjectConfig(path)` separado,
respaldado pelo armazenamento de configuração interno do Nexus.)

:::warning{title="Decoradores de configuração apenas de metadados na `v0.4.47`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults` e `@ConfigProvider` (um decorador de método) de
`@omnitron-dev/titan/module/config` são stubs apenas de metadados na `v0.4.47` e
**não** estão conectados ao `ConfigModule`, ao `ConfigService` nem à DI do Nexus (`@Config`
lê `this.__configService`, que nada define, então ele sempre é avaliado como
`undefined`). Sempre injete `ConfigService` via `@Inject(CONFIG_SERVICE_TOKEN)`
(ou `@InjectConfig()`) e inscreva-se em alterações com `config.onChange(...)`.
:::

## Por que validar na inicialização {#why-validate-at-boot}

Um schema tipado para a sua configuração significa que:

- **Erros de configuração falham na inicialização**, e não na primeira chamada
  que precisa do valor incorreto.
- **Leituras tipadas de subárvores** — `config.getTyped(CacheConfigSchema, 'cache')`
  e `ConfigModule.forFeature('cache', CacheConfigSchema)` retornam o
  tipo Zod inferido com os padrões aplicados.
- **A documentação vive no schema** — os leitores sabem qual configuração
  a aplicação aceita lendo o schema Zod.

## Quando usar cada abordagem {#when-to-use-what}

| Abordagem | Quando usar |
| --------- | ----------- |
| `ConfigService.get(path, default?)` | Leitura de chaves individuais ou caminhos de chave dinâmicos |
| `ConfigService.getTyped(schema, path?)` | Leituras de subárvores validadas e tipadas com padrões do Zod aplicados |
| `ConfigModule.forFeature(name, schema)` | Fornecimento de uma fatia validada de configuração de funcionalidade para um módulo |
| Constantes em tempo de compilação | Valores em tempo de compilação que não mudam por ambiente |

Para valores que mudam por ambiente, use **sempre** a configuração —
`localhost:5432` fixado no código prende você a uma única implantação.

## Leia mais {#read-on}

- [Fontes](./sources.md) — cada tipo de fonte e o que ele aceita.
- [Validação](./validation.md) — padrões de schema e tratamento de
  erros.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` e o
  callback `ConfigService.onChange()`.
