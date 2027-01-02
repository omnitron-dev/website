---
sidebar_position: 1
id: "pt-br/titan/modules-system/defining-modules"
slug: "/pt-br/docs/titan/modules-system/defining-modules"
title: "Definindo Módulos"
description: "A unidade de composição no Titan — o que é um módulo, como ele se compõe e como projetá-lo bem."
locale: "pt-br"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "b2c522c391b4f57d"
---

# Definindo Módulos {#defining-modules}

Um módulo é a unidade de composição no Titan. Trata-se de uma classe com o
decorador `@Module` que declara três conjuntos:

- **`providers`** — o que este módulo *contribui* para o contêiner.
- **`imports`** — do que este módulo *depende* de outros módulos.
- **`exports`** — o que este módulo *expõe* para quem o importa.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Essa é toda a superfície da maioria dos módulos.

## A regra de visibilidade {#the-visibility-rule}

Um provedor é visível para:

1. **Outros provedores no mesmo módulo** — sempre.
2. **Provedores em módulos que importam este módulo** — somente se o
   provedor estiver listado em `exports`.

Um provedor em `providers` que não esteja em `exports` é **privado ao módulo**.
Ele pode ser injetado por serviços deste módulo, mas outro módulo que
importe este não consegue vê-lo.

```typescript
@Module({
  providers: [
    UsersService,         // exported below — public
    UsersRepository,      // not exported — private to this module
    UsersValidator,       // not exported — private
  ],
  exports: [UsersService],
})
export class UsersModule {}
```

Essa é a mesma regra de encapsulamento que os módulos oferecem em qualquer
sistema modular. Use-a. Um módulo que exporta tudo é mais difícil de
refatorar do que um módulo que exporta apenas sua superfície pública.

## A regra de composição {#the-composition-rule}

`imports` é transitivo em uma direção: se `A` importa `B`, então `A`
pode usar os `exports` de `B`. Ele **não** é transitivo em cadeia — se `A`
importa `B` e `B` importa `C`, então `A` não enxerga automaticamente os
`exports` de `C`, a menos que `B` os reexporte.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Reexporte quando você quiser *empacotar* uma dependência no seu contrato
público. Caso contrário, os módulos importadores devem importar diretamente o que precisam.

## Um exemplo completo {#a-complete-example}

```typescript
import { Module, Service, Injectable, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LoggerModule, type LoggerService } from '@omnitron-dev/titan/module/logger';
import { ConfigModule, type ConfigService } from '@omnitron-dev/titan/module/config';

@Injectable()
class UsersRepository {
  constructor(private readonly config: ConfigService) {}
  async findById(id: string) { /* … */ }
}

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly logger: LoggerService,
  ) {}

  @Public()
  async findById(id: string) {
    this.logger.info({ id }, 'findById');
    return this.repo.findById(id);
  }
}

@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Leia a estrutura de cima para baixo:

- `UsersRepository` é privado ao módulo. Ele mantém um `ConfigService`
  injetado (visível porque importamos `ConfigModule`).
- `UsersService` é exportado. Ele depende de `UsersRepository` (mesmo
  módulo) e de `LoggerService` (importado).
- `UsersModule` exporta `UsersService` para que outros módulos que importam
  `UsersModule` possam injetá-lo.

## O módulo raiz {#the-root-module}

Um módulo é especial: aquele que você passa para `Application.create`. Ele é
a **raiz**. Os `imports` transitivos do módulo raiz formam todo o
contêiner.

Um módulo raiz normalmente não tem provedores próprios — ele apenas compõe
os demais:

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
    DatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

Essa é uma convenção forte. Isso significa que o módulo raiz é o
"manifesto" da sua aplicação — abra `AppModule` e você verá do que
a aplicação é feita.

## Módulos estáticos vs. dinâmicos {#static-vs-dynamic-modules}

O exemplo acima é um **módulo estático** — ele tem uma estrutura fixa
declarada no momento da definição da classe. A maioria dos módulos na sua
base de código será estática.

Um **módulo dinâmico** é criado por um método estático `forRoot()` /
`forFeature()` que retorna um `DynamicModule`. Módulos dinâmicos
recebem configuração:

```typescript
DatabaseModule.forRoot({
  connection: { dialect: 'postgres', connection: env.DATABASE_URL },
})
```

Veja [Módulos Dinâmicos](./dynamic-modules.md) para mais detalhes.

## Identidade do módulo {#module-identity}

Módulos são identificados por **referência de classe**, não por nome. Importar
a mesma classe de módulo duas vezes é uma operação sem efeito; o framework
desduplica. Importar duas classes *diferentes* que exportam a mesma classe
de provedor gera um conflito — o contêiner lançará um erro claro no
momento do registro.

Isso significa que você não pode ter dois `UsersModule` na mesma
aplicação. Se você quiser compor dois serviços não relacionados que
gerenciam "usuários", dê nomes diferentes aos módulos.

## Projetando bem {#designing-well}

Algumas regras práticas que compensam à medida que a base de código cresce:

### Um módulo por contexto delimitado {#one-module-per-bounded-context}

Agrupe os serviços pelo conceito de domínio que eles atendem, não pela
camada técnica. `UsersModule` contém `UsersService`, `UsersRepository` e
`UsersValidator`. Ele **não** contém `EmailService`, mesmo que o
módulo de usuários envie e-mails de boas-vindas — isso vai em `NotificationsModule`,
que `UsersModule` importa.

Um módulo que cresce além de 5–10 provedores geralmente são dois módulos
disfarçados de um. Divida-o.

### Mantenha `exports` mínimo {#keep-exports-minimal}

Se um provedor não precisa ser visível fora do módulo, não o
exporte. Superfícies de exportação menores são mais fáceis de refatorar.

### Evite importações circulares {#avoid-circular-imports}

Se `A` importa `B` e `B` importa `A`, ambos os módulos precisam ser
reestruturados. O framework detectará isso na inicialização e lançará um erro
com o caminho claro do ciclo. Correções comuns:

- Extraia um terceiro módulo do qual tanto `A` quanto `B` dependam.
- Use uma interface compartilhada em um módulo separado que ambos implementam.

Veja [Dependências Circulares](../di/circular-dependencies.md).

### Agrupe módulos de infraestrutura relacionados com `forRoot` {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwtSecret: env.JWT_SECRET })` é melhor do que exigir que
cada chamador conecte `JwtSigner` e `JwtVerifier` por conta própria. Forneça um
ponto de entrada de alto nível que componha os provedores de baixo nível.
