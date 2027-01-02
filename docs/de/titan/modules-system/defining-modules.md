---
sidebar_position: 1
id: "de/titan/modules-system/defining-modules"
slug: "/de/docs/titan/modules-system/defining-modules"
title: "Module definieren"
description: "Die Kompositionseinheit in Titan – was ein Modul ist, wie es zusammengesetzt wird und wie Sie es gut gestalten."
locale: "de"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "b2c522c391b4f57d"
---

# Module definieren {#defining-modules}

Ein Modul ist die Kompositionseinheit in Titan. Es ist eine Klasse mit einem
`@Module`-Decorator, der drei Mengen deklariert:

- **`providers`** – was dieses Modul zum Container *beiträgt*.
- **`imports`** – wovon dieses Modul aus anderen Modulen *abhängt*.
- **`exports`** – was dieses Modul für importierende Module *bereitstellt*.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Das ist für die meisten Module die gesamte Schnittstelle.

## Die Sichtbarkeitsregel {#the-visibility-rule}

Ein Provider ist sichtbar für:

1. **Andere Provider im selben Modul** – immer.
2. **Provider in Modulen, die dieses Modul importieren** – nur dann, wenn der
   Provider in `exports` aufgeführt ist.

Ein Provider in `providers`, der nicht in `exports` steht, ist **modulprivat**.
Er kann von Services in diesem Modul injiziert werden, aber ein anderes
Modul, das dieses Modul importiert, kann ihn nicht sehen.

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

Dies ist dieselbe Kapselungsregel, die Ihnen Module in jedem modularen System
bieten. Nutzen Sie sie. Ein Modul, das alles exportiert, lässt sich schwerer
refaktorisieren als ein Modul, das nur seine öffentliche Schnittstelle exportiert.

## Die Kompositionsregel {#the-composition-rule}

`imports` ist in einer Richtung transitiv: Wenn `A` das Modul `B` importiert,
kann `A` die Exporte von `B` verwenden. Es ist **nicht** darüber hinaus
transitiv – wenn `A` das Modul `B` importiert und `B` das Modul `C` importiert,
sieht `A` die Exporte von `C` nicht automatisch, es sei denn, `B` re-exportiert sie.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Re-exportieren Sie, wenn Sie eine Abhängigkeit in Ihren öffentlichen
Vertrag *bündeln* möchten. Andernfalls sollten importierende Module direkt
das importieren, was sie benötigen.

## Ein vollständiges Beispiel {#a-complete-example}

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

Lesen Sie die Struktur von oben nach unten:

- `UsersRepository` ist modulprivat. Es hält einen injizierten
  `ConfigService` (sichtbar, da wir `ConfigModule` importiert haben).
- `UsersService` wird exportiert. Er hängt von `UsersRepository` (selbes
  Modul) und `LoggerService` (importiert) ab.
- `UsersModule` exportiert `UsersService`, sodass andere Module, die
  `UsersModule` importieren, ihn injizieren können.

## Das Root-Modul {#the-root-module}

Ein Modul ist besonders: dasjenige, das Sie an `Application.create` übergeben.
Es ist das **Root-Modul**. Die transitiven `imports` des Root-Moduls bilden
den gesamten Container.

Ein Root-Modul hat typischerweise keine eigenen Provider – es setzt lediglich
die anderen Module zusammen:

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

Dies ist eine starke Konvention. Sie bedeutet, dass das Root-Modul das
„Manifest“ Ihrer Anwendung ist – öffnen Sie `AppModule`, und Sie sehen,
woraus die App besteht.

## Statische vs. dynamische Module {#static-vs-dynamic-modules}

Das obige Beispiel ist ein **statisches Modul** – es besitzt eine feste Struktur,
die zum Zeitpunkt der Klassendefinition deklariert wird. Die meisten Module in
Ihrer Codebasis werden statisch sein.

Ein **dynamisches Modul** wird durch eine statische `forRoot()`- oder
`forFeature()`-Methode erstellt, die ein `DynamicModule` zurückgibt. Dynamische
Module nehmen Konfigurationen entgegen:

```typescript
DatabaseModule.forRoot({
  connection: { dialect: 'postgres', connection: env.DATABASE_URL },
})
```

Weitere Informationen finden Sie unter [Dynamische Module](./dynamic-modules.md).

## Modulidentität {#module-identity}

Module werden über ihre **Klassenreferenz** identifiziert, nicht über ihren Namen.
Das zweimalige Importieren derselben Modulklasse ist ein No-op; das Framework
dedupliziert sie. Das Importieren zweier *unterschiedlicher* Klassen, die beide
dieselbe Provider-Klasse exportieren, führt zu einem Konflikt – der Container
wirft zur Registrierungszeit eine eindeutige Fehlermeldung.

Das bedeutet, dass Sie nicht zwei `UsersModule`-Klassen in derselben Anwendung
haben können. Wenn Sie zwei unabhängige Services zusammenstellen möchten, die
beide „Users“ verwalten, geben Sie den Modulen unterschiedliche Namen.

## Gutes Design {#designing-well}

Einige Faustregeln, die sich mit wachsender Codebasis auszahlen:

### Ein Modul pro Bounded Context {#one-module-per-bounded-context}

Gruppieren Sie Services nach dem fachlichen Konzept, dem sie dienen, nicht
nach der technischen Schicht. `UsersModule` enthält `UsersService`,
`UsersRepository` und `UsersValidator`. Es enthält **nicht** `EmailService`,
selbst wenn das Users-Modul Willkommens-E-Mails versendet – das gehört in
`NotificationsModule`, das `UsersModule` importiert.

Ein Modul, das auf mehr als 5–10 Provider anwächst, besteht in der Regel aus
zwei Modulen, die als eines getarnt sind. Teilen Sie es auf.

### `exports` minimal halten {#keep-exports-minimal}

Wenn ein Provider außerhalb des Moduls nicht sichtbar sein muss, exportieren
Sie ihn nicht. Kleinere Exportflächen lassen sich leichter refaktorisieren.

### Zirkuläre Importe vermeiden {#avoid-circular-imports}

Wenn `A` das Modul `B` importiert und `B` das Modul `A` importiert, müssen beide
Module umstrukturiert werden. Das Framework erkennt dies beim Start und wirft
einen Fehler mit dem genauen Zykluspfad. Gängige Lösungen:

- Extrahieren Sie ein drittes Modul, von dem sowohl `A` als auch `B` abhängen.
- Verwenden Sie ein gemeinsames Interface in einem separaten Modul, das beide implementieren.

Siehe [Zirkuläre Abhängigkeiten](../di/circular-dependencies.md).

### Zusammengehörige Infrastruktur-Module mit `forRoot` bündeln {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwtSecret: env.JWT_SECRET })` ist besser, als von jedem
Aufrufer zu verlangen, `JwtSigner` und `JwtVerifier` selbst zu verdrahten.
Bieten Sie einen High-Level-Einstiegspunkt an, der die Low-Level-Provider
zusammensetzt.
