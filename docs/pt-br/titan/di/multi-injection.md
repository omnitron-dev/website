---
sidebar_position: 5
id: "pt-br/titan/di/multi-injection"
slug: "/pt-br/docs/titan/di/multi-injection"
title: "Multi-injeção"
description: "Um token, vários provedores — o padrão canônico para plugins, validadores e cadeias de middleware."
locale: "pt-br"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "61da007f1ccde30f"
---

# Multi-injeção {#multi-injection}

Multi-injeção é um único token com vários provedores. Resolver o token
retorna um array com todos eles. É a base para todo padrão de plugin
ou registro no Titan.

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
`@omnitron-dev/titan/decorators` — **não** `@Inject`, que resolve apenas o
primeiro provedor:

```typescript
// Import `Errors` from '@omnitron-dev/titan/errors'
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) {
        throw Errors.validation([{ field: v.name, message: `${v.name} failed` }]);
      }
    }
    // …
  }
}
```

O array contém todos os provedores registrados para `VALIDATORS`,
na ordem em que foram registrados. Registros de múltiplos provedores não transientes
recebem chaves de cache `Symbol` privadas para que vários provedores no mesmo token
(ou entre contêineres ancestrais) nunca colidam em `instances` ou
`scopedInstances`; `resolveAll` e `resolveMany` dão aos contêineres filhos
a propriedade dos recursos com escopo/requisição herdados, mantendo os singletons no
contêiner onde foram registrados. Novos validadores em novos módulos
se encaixam sem alterar o consumidor.

> **Use `@InjectAll` / `resolveAll` — não `@Inject` / `resolve`:**
> `@InjectAll(token)` e `@InjectMany(token)` são exportados de
> `@omnitron-dev/titan/decorators` (não da raiz `@omnitron-dev/titan`).
> Programaticamente, chame `container.resolveAll(VALIDATORS)` —
> `container.resolve(VALIDATORS)` simples resolve **apenas o primeiro** provedor
> registrado. Ao registrar programaticamente em um token que não é multi, passe
> `{ multi: true }` como terceiro argumento para `container.register(token, provider, { multi: true })`
> (ou crie o token com `createMultiToken<T>(name)`).

## Por que isso importa {#why-this-matters}

A alternativa — um registro mantido pelo consumidor — acopla consumidor
e contribuidor. Adicionar um novo validador significa editar o consumidor.
Com a multi-injeção, o consumidor depende de um token; os contribuidores
dependem do token. Os dois nunca se encontram diretamente.

Esse padrão se encaixa em pontos de extensibilidade da aplicação onde
vários módulos de funcionalidade contribuem com implementações sem editar
o serviço consumidor:

- **Validadores de entrada/domínio** — módulos de funcionalidade registram regras, o
  serviço da aplicação executa todas elas.
- **Hooks de plugin ou coletores de auditoria** — módulos contribuem com observadores,
  um despachante distribui para cada manipulador registrado.
- **Formatadores de relatório/exportação** — módulos contribuem com formatadores
  indexados por formato de saída, um exportador os coleta via `@InjectAll`.

(Subsistemas integrados do Titan, como `titan-health`, middleware RPC do Netron
e manipuladores de eventos, usam opções explícitas de módulo ou APIs de
decorador/registro em vez de tokens de multi-injeção de DI.)

## Multi-tokens entre módulos {#cross-module-multi-tokens}

Multi-tokens se compõem entre módulos. Se o módulo A registra dois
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

A acumulação é a composição em tempo de execução de `imports`. Remova
`ExtraValidatorsModule` da raiz, e `SignupService` verá apenas
os validadores principais — nenhuma outra alteração de código necessária.

## Ordem {#order}

Os provedores são registrados na ordem em que seus módulos são descobertos, o que
segue o grafo de `imports`. Dentro de um módulo, o registro segue a
ordem em `providers`. O resultado é determinístico, mas ligado à
ordem de importação; portanto, se a ordem importar (cadeias de middleware, por exemplo),
torne-a explícita:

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

Registrar um provedor `multi: true` em um token que já possui um registro
único converte o registro desse token em uma lista de múltiplos provedores
contendo tanto o provedor original quanto o novo (não lança erro).
Registrar um *segundo* provedor único sem `multi: true` (e sem
`{ override: true }`) lança `DuplicateRegistrationError`. Mantenha cada token
consistentemente como único ou múltiplo (`createMultiToken<T>`) para evitar ambiguidade.

## Um exemplo real — plugin de aplicação / registro de auditoria {#a-real-example--health-indicators}

Suponha que sua aplicação permita que módulos de domínio independentes contribuam
com plugins de coleta de auditoria ou exportação sem modificar o serviço central
(observação: `titan-health` registra indicadores explicitamente via
`HealthModule.forRoot({ indicators })`, `HealthModule.forFeature([...])`
ou `healthService.registerIndicator(...)` em vez de um multi-token de DI):

```typescript
import { Injectable, Module } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

interface IAuditSink {
  write(event: { action: string; actorId: string }): Promise<void>;
}

const AUDIT_SINKS = createMultiToken<IAuditSink>('AuditSink');

@Injectable()
class BillingAuditSink implements IAuditSink {
  async write(_event: { action: string; actorId: string }) { /* … */ }
}

@Module({
  providers: [
    BillingAuditSink,
    { provide: AUDIT_SINKS, useToken: BillingAuditSink, multi: true },
  ],
  exports: [AUDIT_SINKS],
})
class BillingAuditModule {}
```

Adicionar `BillingAuditModule` ao módulo raiz contribui com
`BillingAuditSink` para qualquer serviço que injete `@InjectAll(AUDIT_SINKS)`.
Remover o módulo remove o coletor sem alterações no consumidor.

## Antipadrões {#anti-patterns}

- **Esquecer `multi: true`.** Sem `multi: true` (ou `createMultiToken`
  com `{ multi: true }` explícito em `container.register`), um segundo
  registro lança `DuplicateRegistrationError`, a menos que `{ override: true }`
  seja passado.
- **Usar `@Inject` / `container.resolve` em um multi-token.** Ambos retornam apenas
  o primeiro provedor (e `resolve` lança erro quando vazio); sempre use
  `@InjectAll` (de `@omnitron-dev/titan/decorators`) e `container.resolveAll`.
- **Comportamento dependente de ordem sem ordenação explícita.** `resolveAll` retorna
  um novo array a cada chamada, ordenado por registro. Se o seu consumidor assume
  uma ordem específica, codifique essa ordem nos próprios provedores (campo `priority`,
  etapa de ordenação) — não dependa da coincidência da ordem de importação.
