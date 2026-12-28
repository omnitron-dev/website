---
sidebar_position: 5
id: "pt-br/titan/di/multi-injection"
slug: "/pt-br/docs/titan/di/multi-injection"
title: "Multi-injeção"
description: "Um token, vários provedores — o padrão canônico para plugins, validadores e cadeias de middleware."
locale: "pt-br"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "073a9fcea4bd091b"
---

# Multi-injeção {#multi-injection}

Multi-injeção consiste em um token com vários provedores. Resolver o token
retorna um array com todos eles. Esse é o fundamento de todo padrão de
plugin ou registro no Titan.

## O padrão básico {#the-basic-pattern}

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';
import { Injectable, Module, Service } from '@omnitron-dev/titan';
import { InjectAll, Public } from '@omnitron-dev/titan/decorators';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createMultiToken<IValidator>('Validators');

@Injectable()
class EmailValidator implements IValidator {
  name = 'email';
  validate(input: unknown) { return typeof input === 'string' && input.includes('@'); }
}

@Injectable()
class PasswordValidator implements IValidator {
  name = 'password';
  validate(input: unknown) { return typeof input === 'string' && input.length >= 8; }
}

@Module({
  providers: [
    EmailValidator,
    PasswordValidator,
    { provide: VALIDATORS, useToken: EmailValidator,    multi: true },
    { provide: VALIDATORS, useToken: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

(`useExisting` também é aceito em tempo de execução via `defineExisting` / `@Module`,
enquanto `ProviderWithToken` tipa a propriedade de alias como `useToken`.)

Um consumidor injeta o array com `@InjectAll` (ou `@InjectMany`) de
`@omnitron-dev/titan/decorators` — e **não** com `@Inject`, que resolve apenas o
primeiro provedor:

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

O array contém todos os provedores registrados para `VALIDATORS`,
na ordem em que foram registrados. Novos validadores em novos módulos
se encaixam sem exigir alterações no consumidor.

> **Use `@InjectAll` / `resolveAll` — e não `@Inject` / `resolve`:**
> `@InjectAll(token)` e `@InjectMany(token)` são exportados de
> `@omnitron-dev/titan/decorators` (não da raiz `@omnitron-dev/titan`).
> Programaticamente, chame `container.resolveAll(VALIDATORS)` — o método
> `container.resolve(VALIDATORS)` simples resolve **apenas o primeiro** provedor
> registrado. Ao registrar programaticamente em um token que não é multi, passe
> `{ multi: true }` como terceiro argumento para `container.register(token, provider, { multi: true })`
> (ou crie o token com `createMultiToken<T>(name)`).

## Por que isso importa {#why-this-matters}

A alternativa — um registro mantido pelo consumidor — acopla consumidor
e contribuidor. Adicionar um novo validador significa editar o consumidor.
Com multi-injeção, o consumidor depende de um token; os contribuidores
dependem do token. Os dois nunca se encontram.

Esse é o núcleo de todo ponto de extensibilidade no Titan:

- **Indicadores de saúde** — módulos contribuem, o agregador
  consome.
- **Middleware de DI** — módulos contribuem, o contêiner consome.
- **Middleware RPC do Netron** — módulos contribuem, o Netron consome.
- **Tarefas de fase do ciclo de vida** — módulos contribuem, o coordenador
  consome.
- **Manipuladores de eventos personalizados** — módulos contribuem, o barramento consome.

Todos eles usam multi-injeção por baixo dos panos.

## Multi-tokens entre módulos {#cross-module-multi-tokens}

Multi-tokens são compostos entre módulos. Se o módulo A registra dois
provedores e o módulo B registra um, um consumidor que importa ambos
recebe todos os três:

```typescript
@Module({
  providers: [
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class CoreValidatorsModule {}

@Module({
  providers: [
    { provide: VALIDATORS, useExisting: PhoneNumberValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ExtraValidatorsModule {}

@Module({
  imports: [CoreValidatorsModule, ExtraValidatorsModule],
  providers: [SignupService],
})
class AppModule {}

// SignupService gets [EmailValidator, PasswordValidator, PhoneNumberValidator]
```

O acúmulo é a composição em tempo de execução de `imports`. Remova
`ExtraValidatorsModule` da raiz e `SignupService` verá apenas
os validadores principais — sem necessidade de nenhuma outra alteração no código.

## Ordem {#order}

Os provedores são registrados na ordem em que seus módulos são descobertos,
seguindo o grafo de `imports`. Dentro de um módulo, o registro segue
a ordem em `providers`. O resultado é determinístico, mas atrelado à
ordem de importação; portanto, se a ordem importar (em cadeias de middleware,
por exemplo), torne-a explícita:

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@InjectAll(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## Arrays vazios opcionais {#optional-empty-arrays}

Quando nenhum provedor está registrado para `VALIDATORS`, `container.resolveAll(VALIDATORS)`
retorna um array vazio `[]` (enquanto `container.resolve(VALIDATORS)` lança
`DependencyNotFoundError`). Sempre use `resolveAll` / `@InjectAll` para que o
caso sem contribuidores funcione de forma limpa:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Misturando multi e único {#mixing-multi-and-single}

Registrar um provedor `multi: true` em um token que já possui um registro único
converte o registro desse token em uma lista de múltiplos provedores
contendo tanto o provedor original quanto o novo (sem lançar erro).
Registrar um *segundo* provedor único sem `multi: true` (e sem
`{ override: true }`) lança `DuplicateRegistrationError`. Mantenha cada token
consistentemente como único ou multi (`createMultiToken<T>`) para evitar ambiguidades.

## Um exemplo real — indicadores de saúde {#a-real-example--health-indicators}

O módulo do ecossistema `titan-health` usa multi-injeção para que qualquer
módulo possa contribuir com um indicador sem alterar o consumidor:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createMultiToken<IHealthIndicator>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useToken: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

Adicionar `PaymentsModule` ao módulo raiz adiciona o indicador ao
agregador de saúde. Remover o módulo remove o indicador.
Nenhuma outra alteração de código é necessária.

O nome e o formato exatos do token pertencem ao `titan-health`; o
padrão mostrado acima é a receita geral de multi-injeção.

## Antipadrões {#anti-patterns}

- **Esquecer `multi: true`.** Sem `multi: true` (ou `createMultiToken`
  com `{ multi: true }` explícito em `container.register`), um segundo
  registro lança `DuplicateRegistrationError`, a menos que `{ override: true }`
  seja passado.
- **Usar `@Inject` / `container.resolve` em um multi-token.** Ambos retornam apenas
  o primeiro provedor (e `resolve` lança um erro quando vazio); sempre use
  `@InjectAll` (de `@omnitron-dev/titan/decorators`) e `container.resolveAll`.
- **Comportamento dependente de ordem sem ordenação explícita.** `resolveAll` retorna
  um novo array a cada chamada, ordenado por registro. Se o seu consumidor pressupõe
  uma ordem específica, codifique essa ordem nos próprios provedores (campo `priority`,
  etapa de ordenação) — não dependa da coincidência na ordem de importação.
