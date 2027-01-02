---
sidebar_position: 1
id: "pl/titan/netron"
slug: "/pl/docs/titan/netron"
title: "Warstwa RPC Netron"
description: "Niezależna od transportu warstwa RPC — ten sam interfejs usług dla HTTP, WebSocket, TCP i Unix."
locale: "pl"
canonicalId: "titan/netron"
canonicalSha256: "e7f0a9b5c103a74f"
---

# Warstwa RPC Netron {#netron-rpc}

Netron to warstwa RPC dostarczana przez Titan. Robi jedną rzecz: bierze klasę TypeScript, udostępnia jej metody przez sieć i przekazuje przychodzące wywołania z powrotem do tych metod. Trwałe transporty pakietowe (WebSocket, TCP, Unix) używają binarnego formatu msgpack, podczas gdy HTTP korzysta z JSON; kontraktem jest interfejs TypeScript.

Ta strona jest punktem wejścia do Netron. Szczegóły działania opisują:

| Strona                                              | Temat                                                                            |
| --------------------------------------------------- | -------------------------------------------------------------------------------- |
| [Usługi](./netron/services.md)                      | Definiowanie klas `@Service`, deskryptory, węzły (peers)                         |
| [Transporty](./netron/transports.md)                | HTTP / WebSocket / TCP / Unix — kiedy co wybrać                                  |
| [Middleware](./netron/middleware.md)                | Opakowywanie pojedynczych wywołań (uwierzytelnianie, limity żądań, śledzenie)    |
| [Uwierzytelnianie](./netron/authentication.md)      | Tożsamość, oświadczenia (claims), polityki                                       |
| [Strumieniowanie](./netron/streaming.md)            | Metody AsyncIterable, mechanizm backpressure                                     |
| [Multi-backend](./netron/multi-backend.md)          | Klient → wiele serwerów, failover, równoważenie obciążenia                       |
| [Serializacja](./netron/serialization.md)           | Format przesyłowy, msgpack, własne kodeki                                        |

## Krótki przegląd {#the-short-tour}

Serwer — zdefiniuj usługę, a następnie powiąż serwer transportu z działającą instancją `Netron`:

```typescript
import { Service, Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

@Service('users@1.0.0')
class UsersService {
  @Public() async findById(id: string): Promise<User | null> { /* … */ }
}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', { name: 'api', options: { host: '127.0.0.1', port: 3000 } });
await app.start();
```

Klient — nawiąż połączenie, aby uzyskać obiekt `RemotePeer`, a następnie rozwiąż typowane proxy:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

To jest główna powierzchnia API. Wersjonowanie, trasowanie, serializacja oraz mapowanie błędów odbywają się pod spodem (aby propagować rozproszone ślady, podłącz `@omnitron-dev/titan/tracing` jawnie w middleware oraz w wywołaniach wychodzących).

> Klient przeglądarkowy jest osobnym pakietem
> (`@omnitron-dev/netron-browser`) z własnym API połączeń; ta strona
> opisuje serwerowe środowisko uruchomieniowe `@omnitron-dev/titan/netron`.

## Czym jest Netron {#what-netron-is}

Kilka konkretnych elementów, z których każdy ma ściśle określony zakres:

- **System deskryptorów usług.** `@Service` rejestruje typowany
  kontrakt; klienci rozwiązują go po nazwie i wersji.
- **Abstrakcja transportu.** Cztery wbudowane transporty współdzielące
  ten sam interfejs usług; możliwość podłączania własnych.
- **Potok middleware (transport HTTP).** Opakowywanie pojedynczych
  wywołań dla zagadnień przekrojowych — uwierzytelniania, ograniczania liczby
  żądań, śledzenia i logowania. Trwałe transporty (WS/TCP/Unix) egzekwują
  uwierzytelnianie bezpośrednio w momencie dyspozycji wywołania, zamiast
  przez potok.
- **Framework polityk autoryzacji.** Uwierzytelnianie i autoryzacja są
  rozdzielone, z możliwością komponowania polityk za pomocą `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Klient multi-backend.** Jeden klient może kierować ruch do wielu
  serwerów z przełączaniem awaryjnym (failover) opartym na stanie zdrowia,
  wyłącznikiem obwodu (circuit breaking) i regułami trasowania dla
  poszczególnych usług.
- **Prymityw strumieniowania.** `NetronReadableStream` /
  `NetronWritableStream` (strumienie Node w trybie obiektowym oparte na
  `readable-stream`) przesyłają długotrwałe dane przez WebSocket / TCP / Unix.
  Metoda generatora `async *` jest automatycznie opakowywana w strumień dla
  zdalnych wywołujących.

## Czym Netron nie jest {#what-netron-is-not}

- **Nie jest service meshem.** Wykrywanie usług, mTLS oraz kształtowanie
  ruchu na poziomie klastra wykraczają poza zakres. Do takich zadań użyj
  właściwego mesha (Linkerd, Istio, Consul Connect).
- **Nie jest kolejką.** Wywołania Netron działają w modelu
  żądanie/odpowiedź; odpowiedzią może być strumień. Do rozproszonych zadań
  asynchronicznych użyj [`titan-events`](./modules/events) lub
  [`titan-notifications`](./modules/notifications).
- **Nie jest językiem schematów.** Schematem jest interfejs TypeScript.
  Brak plików `.proto`, brak YAML-a OpenAPI.

## Charakterystyka wydajnościowa {#performance-characteristics}

Koszt pojedynczego wywołania na rozgrzanym połączeniu (HTTP/1.1 z JSON,
localhost, bez middleware — binarne kodowanie/dekodowanie msgpack w
WebSocket/TCP/Unix zajmuje ~5–10 µs):

| Operacja                        | Przybliżony koszt |
| ------------------------------- | ----------------- |
| Kodowanie JSON (mały ładunek)   | 5–15 µs           |
| Wyszukanie deskryptora usługi   | <1 µs             |
| Walidacja (typowy schemat)      | 1–5 µs            |
| Wywołanie metody (Twój kod)     | zależy od kodu    |
| Dekodowanie JSON                | 5–15 µs           |
| Ramkowanie HTTP                 | 50–200 µs         |

Dla stałej, wysokiej przepustowości użyj WebSocket (brak kosztu ramkowania
HTTP przy każdym wywołaniu) lub TCP. Dla krótkotrwałych klientów o zmiennym
natężeniu ruchu HTTP sprawdza się dobrze i działa przez dowolne reverse proxy.
