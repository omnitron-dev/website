---
sidebar_position: 1
id: "it/titan/best-practices/structuring-services"
slug: "/it/docs/titan/best-practices/structuring-services"
title: "Strutturare i servizi"
description: "Come dimensionare, organizzare e comporre i servizi man mano che la codebase cresce."
locale: "it"
canonicalId: "titan/best-practices/structuring-services"
canonicalSha256: "c179097a238554be"
---

# Strutturare i servizi {#structuring-services}

Un servizio è l'unità di comportamento. Un modulo è l'unità di
composizione. Scegli le dimensioni giuste e la codebase scala; sbagliale
e non lo farà.

## Dimensionare un servizio in base al suo bounded context {#size-a-service-by-its-bounded-context}

Un servizio dovrebbe corrispondere a un *bounded context* — un'area coesa di
significato di business. Non a una tabella del database, non a un endpoint HTTP, non
a una schermata. A un bounded context.

| Dimensionamento errato                      | Migliore                                  |
| ------------------------------------------- | ----------------------------------------- |
| `UsersTableService` (una tabella)           | `UsersService` (il concetto di utente)    |
| `LoginEndpointService` (una rotta)          | `AuthService` (autenticazione in generale)|
| `OrderListPageService` (una schermata)      | `OrdersService` (ordini in generale)      |

Un servizio troppo piccolo sommerge la codebase di boilerplate di
coordinamento. Un servizio troppo grande diventa scomodo da testare
e rifattorizzare.

Regola empirica: 5–15 metodi `@Public` è una misura sana. Oltre i 20, inizia
a suddividere.

## Chiamate tra applicazioni {#calls-across-applications}

All'interno di un singolo processo, inietta il servizio. Tra applicazioni Titan diverse, esponi un servizio Netron versionato e chiama la sua interfaccia tipizzata tramite il client Netron. Assegna una sola volta al metodo del servizio la sua policy di autorizzazione. Il servizio valuta la stessa policy per client browser, CLI e chiamanti di altri servizi. Concedi l'accesso in base all'identità autenticata di ciascun chiamante.

Usa un trasporto Netron adatto alla connessione. Ad esempio, un browser può usare HTTP per una richiesta e WebSocket per una sottoscrizione. Netron gestisce l'handshake, l'invocazione dei metodi e il framing degli eventi su tali connessioni. Quando integri un provider con il proprio protocollo di rete, mantieni quel client nell'adattatore del provider ed esponi l'operazione applicativa tramite Netron. [Trasporti Netron](../netron/transports.md)

## Raggruppare i servizi in moduli per dominio, non per livello {#group-services-into-modules-by-domain-not-by-layer}

**Sbagliato** — per livello:

```
@Module({ providers: [UsersController, OrdersController, BillingController] })
class ControllersModule {}

@Module({ providers: [UsersRepository, OrdersRepository, BillingRepository] })
class RepositoriesModule {}
```

Il "modulo dei controller" non ha nulla di coeso — raggruppa funzionalità
non correlate solo perché condividono il nome di un livello.

**Corretto** — per dominio:

```
@Module({ providers: [UsersService, UsersRepository] })
class UsersModule {}

@Module({ providers: [OrdersService, OrdersRepository] })
class OrdersModule {}
```

Ora `UsersModule` è autonomo. Rifattorizzarlo non tocca
codice non correlato.

## Mantenere piccoli i metodi `@Public` {#keep-public-methods-small}

Un metodo `@Public` è un contratto di rete. Dovrebbe:

- Ricevere input tipizzati (validati al confine).
- Delegare il lavoro a helper privati.
- Restituire un output tipizzato.

La maggior parte della logica dovrebbe trovarsi in metodi privati o in helper iniettati
(repository, validatori, calcolatori). Il metodo `@Public` è un
involucro.

```typescript
@Public()
@Validate({ input: CreateOrderSchema })
async create(input: CreateOrder): Promise<Order> {
  await this.validateOwnership(input.userId, input.cartId);
  const order = await this.repo.create(input);
  await this.events.emit('order.created', { orderId: order.id });
  return order;
}

private async validateOwnership(userId: string, cartId: string) { /* … */ }
```

Leggendo il metodo `@Public` si comprendono il contratto di rete e
il flusso ad alto livello. Gli helper completano i dettagli.

## Evitare quando possibile le chiamate da servizio a servizio nello stesso processo {#avoid-service-to-service-calls-in-the-same-process-when-you-can}

Due servizi nello stesso processo possono chiamarsi direttamente tramite
DI. Questo funziona — ma può mascherare l'accoppiamento. Due pattern da preferire:

- **Repository condiviso.** Se sia `UsersService` che `OrdersService`
  devono cercare utenti, entrambi iniettano `UsersRepository`. Non hanno
  bisogno di `UsersService` stesso.
- **Eventi di dominio.** Se `OrdersService` deve reagire a una modifica
  dell'utente, sottoscriviti a `user.updated` invece di chiamare
  direttamente `UsersService`.

Questi approcci riducono le dipendenze dirette tra servizi e rendono
più semplice (in seguito) la separazione in processi distinti.

## Usare liberamente i provider privati del modulo {#use-module-private-providers-liberally}

Un provider presente in `providers` ma non in `exports` è invisibile agli altri
moduli. Usalo per:

- Repository interni (`UsersRepository`).
- Validatori (`UsersValidator`).
- Mapper (`UsersDtoMapper`).
- Helper usati dall'API pubblica di cui nessun altro ha bisogno.

Superfici di esportazione più piccole significano minore accoppiamento.

## Evitare il pattern "servizio che eredita da un servizio" {#avoid-the-service-sub-classes-service-pattern}

```typescript
class BaseService { /* shared methods */ }

@Service('users@1.0.0')
class UsersService extends BaseService { /* … */ }

@Service('orders@1.0.0')
class OrdersService extends BaseService { /* … */ }
```

Due problemi:

- **Accoppiamento nascosto.** Una modifica in `BaseService` influisce su ogni
  sottoclasse.
- **Confusione nella DI.** Cosa viene iniettato in `BaseService`? Le
  stesse dipendenze o dipendenze diverse per ogni sottoclasse?

Preferisci la composizione: estrai la logica condivisa in un servizio helper
e iniettalo.

```typescript
@Injectable()
class CommonHelper { /* shared methods */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly common: CommonHelper) {}
}
```

## Anti-pattern {#anti-patterns}

- **Servizi "God".** Un unico `AppService` con 30 metodi che coprono ogni
  dominio. È sempre suddivisibile.
- **Servizi anemici.** Un servizio formato da un solo metodo che delega a
  una singola chiamata al repository. Mettilo inline; il servizio non aggiunge valore.
- **Accesso diretto al database nei metodi `@Public`.** Accoppia il contratto di
  rete allo schema. Usa un repository (anche sottile).
- **Stato nei servizi singleton.** Lo stato dell'istanza è condiviso tra
  tutte le chiamate. Spostalo in un servizio con scope `Request` oppure salvalo
  nel database.
