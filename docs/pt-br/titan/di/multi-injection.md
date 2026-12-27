---
sidebar_position: 5
id: "pt-br/titan/di/multi-injection"
slug: "/pt-br/docs/titan/di/multi-injection"
title: "Multi-injeção"
description: "Um token, vários provedores — o padrão canônico para plugins, validadores e cadeias de middleware."
locale: "pt-br"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "d7ac8bb991f35e76"
---

# Multi-injeção {#multi-injection}

Multi-injeção significa um único token com vários provedores. Resolver o
token retorna um array com todos eles. Esse é o alicerce de todo padrão
de plugin ou registro no Titan.

## O padrão básico {#the-basic-pattern}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createToken<IValidator[]>('Validators');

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
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

Um consumidor injeta o array:

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@Inject(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

O array contém todos os provedores registrados para `VALIDATORS`, na
ordem em que foram registrados. Novos validadores em novos módulos se
encaixam sem alterar o consumidor.

> O Titan também disponibiliza um decorador dedicado `@InjectAll(token)`
> (`@omnitron-dev/titan`) que resolve explicitamente *todos* os
> provedores vinculados a um token em um array — use-o quando quiser que
> a intenção fique inequívoca no ponto de injeção.

## Por que isso importa {#why-this-matters}

A alternativa — um registro mantido pelo próprio consumidor — acopla
consumidor e contribuidor. Adicionar um novo validador exige editar o
consumidor. Com a multi-injeção, o consumidor depende de um token; os
contribuidores dependem do token. Os dois nunca se encontram.

Essa é a base de todo ponto de extensibilidade no Titan:

- **Indicadores de saúde** — módulos contribuem, o agregador consome.
- **Middleware de DI** — módulos contribuem, o container consome.
- **Middleware RPC do Netron** — módulos contribuem, o Netron consome.
- **Tarefas de fase de ciclo de vida** — módulos contribuem, o
  coordenador consome.
- **Manipuladores de eventos personalizados** — módulos contribuem, o
  barramento consome.

Todos eles utilizam multi-injeção por baixo dos panos.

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

O acúmulo é a composição em tempo de execução de `imports`. Remova
`ExtraValidatorsModule` do módulo raiz e `SignupService` passa a ver
apenas os validadores principais — sem nenhuma outra alteração no
código.

## Ordem {#order}

Os provedores são registrados na ordem em que seus módulos são
descobertos, o que segue o grafo de `imports`. Dentro de um módulo, o
registro segue a ordem em `providers`. O resultado é determinístico, mas
atrelado à ordem de importação; portanto, se a ordem importar (como em
cadeias de middleware, por exemplo), torne-a explícita:

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@Inject(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## Arrays vazios opcionais {#optional-empty-arrays}

Quando nenhum provedor está registrado, a resolução de um multi-token
devolve um array vazio — não `undefined`, e sem lançar exceções. Isso
significa que consumidores podem escrever código que lida naturalmente
com o cenário sem contribuidores:

```typescript
const validators = container.resolve(VALIDATORS);   // [] if nothing registered
for (const v of validators) v.validate(input);       // loop is a no-op
```

## Misturando multi e único {#mixing-multi-and-single}

Um token é multi ou único. Você não pode registrar um provedor sem
`multi: true` e outro com `multi: true` para o mesmo token — o
framework lançará um erro no momento do registro.

Se você precisar do padrão "o primeiro vence", use um token único comum
combinado com `useExisting` para criar um alias para a implementação
escolhida. Se precisar do padrão "todos eles", use multi.

## Um exemplo real — indicadores de saúde {#a-real-example--health-indicators}

O módulo de ecossistema `titan-health` usa multi-injeção para que
qualquer módulo possa contribuir com um indicador sem alterar o
consumidor:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createToken<IHealthIndicator[]>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useExisting: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

Adicionar `PaymentsModule` ao módulo raiz inclui o indicador no
agregador de saúde. Remover o módulo retira o indicador. Nenhuma outra
alteração de código é necessária.

O nome e o formato exatos do token pertencem ao `titan-health`; o
padrão mostrado acima é a receita geral de multi-injeção.

## Antipadrões {#anti-patterns}

- **Esquecer `multi: true`.** Sem ele, o segundo registro sobrescreve o
  primeiro. Sintoma: apenas um provedor aparece no array.
- **Mutar o array resolvido.** O container não faz cópia defensiva.
  Mutar o array muta a resolução em cache. Trate arrays resolvidos como
  somente leitura.
- **Comportamento dependente de ordem sem ordenação explícita.** Se o
  seu consumidor pressupõe uma ordem específica, codifique essa ordem
  nos próprios provedores (campo `priority`, etapa de ordenação) — não
  confie na coincidência da ordem de importação.
