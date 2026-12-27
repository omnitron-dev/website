---
sidebar_position: 1
id: "pt-br/titan/configuration/overview"
slug: "/pt-br/docs/titan/configuration/overview"
title: "Configuração"
description: "Configuração em camadas, validada e com recarregamento dinâmico (hot reload) para aplicações Titan."
locale: "pt-br"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c0bf5c65f3708429"
---

# Configuração {#configuration}

O `ConfigModule` é um dos dois módulos principais carregados automaticamente com toda
aplicação Titan (o outro é o `LoggerModule`). Desabilite-o com
`disableCoreModules: true` se você precisar fornecer o seu próprio.

Este é o ponto de partida. Mais detalhes em:

- [Fontes](./sources.md) — arquivos, env, argv, objetos, fontes remotas.
- [Validação](./validation.md) — configuração verificada por esquema na inicialização.
- [Recarregamento dinâmico (Hot Reload)](./hot-reload.md) — `ConfigWatcherService` e o callback `onChange`.

## O modelo mental {#the-mental-model}

A configuração é **em camadas**: múltiplas fontes são mescladas em um único
objeto tipado. Fontes posteriores sobrescrevem as anteriores. Opcionalmente, é
validada contra um esquema Zod.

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

## Lendo configurações {#reading-config}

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
    // …
  }
}
```

`get<T>(path, default?)` retorna o valor tipado no caminho pontilhado.
O valor padrão é retornado caso a chave esteja ausente.

### Por meio de decoradores {#through-decorators}

```typescript
import { Config, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  @Config('cache.ttlMs', 60_000)
  private readonly cacheTtl!: number;

  @InjectConfig()
  private readonly fullConfig!: AppConfig;
}
```

`@Config(path, default?)` injeta um valor específico. `@InjectConfig()`
injeta o objeto de configuração completo.

Decoradores de configuração adicionais:

| Decorador                  | Efeito                                                                             |
| -------------------------- | ---------------------------------------------------------------------------------- |
| `@ConfigSchema(schema)`    | Esquema Zod no nível da classe para a subárvore de configuração desta classe       |
| `@Configuration(prefix?)`  | Vincula uma classe a um prefixo de configuração (preenche campos automaticamente)  |
| `@ConfigWatch(path)`       | O método é executado quando o caminho observado muda                               |
| `@ConfigDefaults({...})`   | Fornece valores padrão no nível da classe                                          |
| `@ConfigProvider(name)`    | Marca uma classe como um provedor de configuração personalizado                    |

## Por que validar na inicialização {#why-validate-at-boot}

Um esquema tipado para a sua configuração significa que:

- **Erros de configuração quebram na inicialização**, não na primeira chamada
  que precisar do valor incorreto.
- **Segurança de tipos no código** — `config.get('database.url')` retorna o
  tipo do esquema, não `string | undefined`.
- **A documentação vive no esquema** — quem lê o código sabe qual configuração
  a aplicação aceita ao ler o esquema Zod.

## Quando usar o quê {#when-to-use-what}

| Abordagem                 | Quando usar                                                         |
| ------------------------- | ------------------------------------------------------------------- |
| `ConfigService.get(path)` | Leitura de múltiplas chaves não relacionadas; caminhos dinâmicos    |
| `@Config(path, default?)` | Uma classe precisa de um ou dois valores específicos                |
| `@Configuration(prefix)`  | Uma classe é uma *visão tipada* de uma subárvore de configuração    |
| Constantes de compilação  | Valores em tempo de compilação que não mudam por ambiente           |

Para valores que mudam por ambiente, **sempre** use configuração —
inserir `localhost:5432` diretamente no código prende você a uma única implantação.

## Leia mais {#read-on}

- [Fontes](./sources.md) — cada tipo de fonte e o que ela aceita.
- [Validação](./validation.md) — padrões de esquema e tratamento de
  erros.
- [Recarregamento dinâmico (Hot Reload)](./hot-reload.md) — `ConfigWatcherService` e o
  callback `ConfigService.onChange()`.
