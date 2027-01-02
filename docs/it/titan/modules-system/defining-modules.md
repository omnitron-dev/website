---
sidebar_position: 1
id: "it/titan/modules-system/defining-modules"
slug: "/it/docs/titan/modules-system/defining-modules"
title: "Definire i moduli"
description: "L'unità di composizione in Titan — cos'è un modulo, come si compone e come progettare al meglio."
locale: "it"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "b2c522c391b4f57d"
---

# Definire i moduli {#defining-modules}

Un modulo è l'unità di composizione in Titan. È una classe con un
decoratore `@Module` che dichiara tre insiemi:

- **`providers`** — ciò che questo modulo *fornisce* al container.
- **`imports`** — ciò di cui questo modulo *ha bisogno* da altri moduli.
- **`exports`** — ciò che questo modulo *espone* ai moduli che lo importano.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Questa è l'intera superficie della maggior parte dei moduli.

## La regola di visibilità {#the-visibility-rule}

Un provider è visibile a:

1. **Altri provider nello stesso modulo** — sempre.
2. **Provider nei moduli che importano questo modulo** — solo se il
   provider è elencato in `exports`.

Un provider presente in `providers` ma non in `exports` è **privato del modulo**.
Può essere iniettato dai servizi di questo modulo, ma un altro
modulo che importa questo non può vederlo.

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

Questa è la stessa regola di incapsulamento offerta dai moduli in qualsiasi
sistema modulare. Usala. Un modulo che esporta tutto è più difficile da
rifattorizzare rispetto a un modulo che esporta solo la propria interfaccia pubblica.

## La regola di composizione {#the-composition-rule}

`imports` è transitivo in una sola direzione: se `A` importa `B`, allora `A`
può usare gli export di `B`. **Non** è transitivo oltre — se `A`
importa `B` e `B` importa `C`, allora `A` non vede automaticamente
gli export di `C`, a meno che `B` non li riesporti.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Riesporta quando vuoi *includere* una dipendenza nel tuo contratto
pubblico. Altrimenti, i moduli importatori dovrebbero importare direttamente ciò di cui hanno bisogno.

## Un esempio completo {#a-complete-example}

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

Leggi la struttura dall'alto verso il basso:

- `UsersRepository` è privato del modulo. Contiene un
  `ConfigService` iniettato (visibile perché abbiamo importato `ConfigModule`).
- `UsersService` è esportato. Dipende da `UsersRepository` (stesso
  modulo) e da `LoggerService` (importato).
- `UsersModule` esporta `UsersService` in modo che altri moduli che importano
  `UsersModule` possano iniettarlo.

## Il modulo radice {#the-root-module}

Un modulo è speciale: quello che passi ad `Application.create`. È la
**radice**. Gli `imports` transitivi del modulo radice formano l'intero
container.

Un modulo radice in genere non ha provider propri — si limita a comporre
gli altri:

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

Questa è una convenzione consolidata. Significa che il modulo radice è il
"manifesto" della tua applicazione — apri `AppModule` e vedi subito di cosa
è fatta l'app.

## Moduli statici e dinamici {#static-vs-dynamic-modules}

L'esempio precedente è un **modulo statico** — ha una struttura fissa
dichiarata al momento della definizione della classe. La maggior parte dei moduli nella tua codebase sarà
statica.

Un **modulo dinamico** viene creato da un metodo statico `forRoot()` /
`forFeature()` che restituisce un `DynamicModule`. I moduli dinamici
accettano una configurazione:

```typescript
DatabaseModule.forRoot({
  connection: { dialect: 'postgres', connection: env.DATABASE_URL },
})
```

Consulta [Moduli dinamici](./dynamic-modules.md) per i dettagli.

## Identità dei moduli {#module-identity}

I moduli sono identificati tramite **riferimento alla classe**, non per nome. Importare
due volte la stessa classe di modulo è un'operazione nulla; il framework esegue la deduplicazione.
Importare due classi *diverse* che esportano entrambe la stessa classe
di provider genera un conflitto — il container solleverà un errore chiaro in fase di registrazione.

Questo significa che non puoi avere due `UsersModule` nella stessa
applicazione. Se vuoi comporre due servizi non correlati che gestiscono entrambi
gli "utenti", assegna nomi diversi ai moduli.

## Progettare bene {#designing-well}

Alcune regole pratiche che ripagano man mano che la codebase cresce:

### Un modulo per bounded context {#one-module-per-bounded-context}

Raggruppa i servizi in base al concetto di dominio che servono, non al livello
tecnico. `UsersModule` contiene `UsersService`, `UsersRepository` e
`UsersValidator`. **Non** contiene `EmailService`, anche se il
modulo utenti invia email di benvenuto — quello va in `NotificationsModule`,
che `UsersModule` importa.

Un modulo che supera i 5–10 provider è di solito composto da due moduli
mascherati da uno solo. Dividilo.

### Mantieni `exports` minimale {#keep-exports-minimal}

Se un provider non ha bisogno di essere visibile al di fuori del modulo, non
esportarlo. Superfici di esportazione più ridotte sono più facili da rifattorizzare.

### Evita gli import circolari {#avoid-circular-imports}

Se `A` importa `B` e `B` importa `A`, entrambi i moduli devono essere
ristrutturati. Il framework rileverà questa situazione all'avvio e solleverà un errore con un
percorso del ciclo chiaro. Soluzioni comuni:

- Estrai un terzo modulo da cui dipendono sia `A` che `B`.
- Usa un'interfaccia condivisa in un modulo separato che entrambi implementano.

Consulta [Dipendenze circolari](../di/circular-dependencies.md).

### Raggruppa i moduli infrastrutturali correlati con `forRoot` {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwtSecret: env.JWT_SECRET })` è preferibile rispetto a chiedere a ogni
chiamante di collegare manualmente `JwtSigner` e `JwtVerifier`. Fornisci un
punto di ingresso di alto livello che componga i provider di basso livello.
