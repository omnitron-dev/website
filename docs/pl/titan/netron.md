---
sidebar_position: 1
id: "pl/titan/netron"
slug: "/pl/docs/titan/netron"
title: "Warstwa RPC Netron"
description: "Warstwa RPC niezależna od transportu — ten sam interfejs usług dla HTTP, WebSocket, TCP i Unix."
locale: "pl"
canonicalId: "titan/netron"
canonicalSha256: "927e8164ab2fcdba"
---

# Warstwa RPC Netron {#netron-rpc}

Netron to warstwa RPC dostarczana przez Titan. Robi jedną rzecz: bierze klasę TypeScript, udostępnia jej metody w sieci i kieruje przychodzące wywołania z powrotem do odpowiednich metod. Formatem przesyłu jest binarny msgpack, a kontraktem — interfejs TypeScript.

Ta strona stanowi punkt wejścia do dokumentacji Netron. Szczegóły mechanizmów opisano w poniższych rozdziałach:

| Strona                                              | Temat                                                                                        |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [Usługi](./netron/services.md)                      | Definiowanie klas `@Service`, deskryptory, węzły (peers)                                     |
| [Transporty](./netron/transports.md)                | HTTP / WebSocket / TCP / Unix — kiedy wybrać dany transport                                  |
| [Middleware](./netron/middleware.md)                | Opakowywanie pojedynczych wywołań (uwierzytelnianie, ograniczanie przepustowości, śledzenie)  |
| [Uwierzytelnianie](./netron/authentication.md)      | Tożsamość, oświadczenia (claims), polityki                                                   |
| [Strumieniowanie](./netron/streaming.md)            | Metody AsyncIterable, kontrola przepływu (backpressure)                                      |
| [Wiele backendów](./netron/multi-backend.md)        | Klient → wiele serwerów, przełączanie awaryjne (failover), równoważenie obciążenia           |
| [Serializacja](./netron/serialization.md)           | Format sieciowy, msgpack, własne kodeki                                                      |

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

Klient — nawiąż połączenie, aby uzyskać obiekt `RemotePeer`, a następnie uzyskaj typowane proxy:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

To jest podstawowy interfejs API. Wersjonowanie, trasowanie, serializacja, mapowanie błędów oraz propagacja śladów (trace propagation) odbywają się w tle.

> Klient przeglądarkowy stanowi osobny pakiet
> (`@omnitron-dev/netron-browser`) z własnym API połączeń; ta
> strona opisuje środowisko uruchomieniowe po stronie serwera: `@omnitron-dev/titan/netron`.

## Czym jest Netron {#what-netron-is}

Kilka konkretnych elementów, z których każdy ma ściśle określony zakres:

- **System deskryptorów usług.** Dekorator `@Service` rejestruje typowany
  kontrakt; klienci odnajdują go według nazwy i wersji.
- **Abstrakcja transportu.** Cztery wbudowane transporty współdzielące
  tę samą powierzchnię usług; możliwość rozszerzenia o własne implementacje.
- **Potok middleware (transport HTTP).** Opakowywanie pojedynczych wywołań na potrzeby
  zadań przekrojowych — uwierzytelniania, ograniczania liczby żądań, śledzenia i logowania.
  Transporty trwałe (WS/TCP/Unix) egzekwują uwierzytelnianie bezpośrednio w momencie dyspozycji,
  zamiast przez potok.
- **Framework polityk autoryzacji.** Uwierzytelnianie i autoryzacja są
  rozdzielone, z możliwością komponowania polityk za pomocą `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Klient wielobackendowy.** Pojedynczy klient może kierować ruch do wielu serwerów
  z przełączaniem awaryjnym świadomym stanu zdrowia (health-aware failover), wyłącznikiem automatycznym (circuit breaking)
  i regułami trasowania dla poszczególnych usług.
- **Prymityw strumieniowania.** `NetronReadableStream` /
  `NetronWritableStream` (Node Web Streams) przesyłają długotrwałe strumienie danych przez
  WebSocket / TCP / Unix. Metoda generatora `async *` jest
  automatycznie opakowywana w strumień dla zdalnych wywołujących.

## Czym Netron nie jest {#what-netron-is-not}

- **Nie jest siatką usług (service mesh).** Wykrywanie usług, mTLS oraz kształtowanie ruchu w
  skali klastra wykraczają poza zakres. W tym celu użyj właściwej siatki usług (Linkerd, Istio,
  Consul Connect).
- **Nie jest kolejką.** Wywołania Netron działają w modelu żądanie/odpowiedź; odpowiedź
  może być strumieniem. Do zadań asynchronicznych i odseparowanych użyj
  [`titan-events`](./modules/events) lub
  [`titan-notifications`](./modules/notifications).
- **Nie jest językiem schematów.** Schematem jest sam interfejs TypeScript.
  Brak plików `.proto`, brak OpenAPI YAML.

## Charakterystyka wydajności {#performance-characteristics}

Koszt pojedynczego wywołania na rozgrzanym połączeniu (HTTP/1.1, localhost,
bez middleware):

| Operacja                         | Szacowany koszt   |
| -------------------------------- | ----------------- |
| Kodowanie msgpack (mały ładunek) | 5–10 µs           |
| Wyszukanie deskryptora usługi    | <1 µs             |
| Walidacja (typowy schemat)       | 1–5 µs            |
| Wywołanie metody (Twój kod)      | zależnie od kodu  |
| Dekodowanie msgpack              | 5–10 µs           |
| Ramkowanie HTTP                  | 50–200 µs         |

Dla stałej, wysokiej przepustowości użyj protokołu WebSocket (brak kosztu ramkowania HTTP
dla każdego wywołania) lub TCP. W przypadku krótkotrwałych klientów o nieregularnym ruchu (bursty) protokół HTTP sprawdza się dobrze i działa
przez dowolne odwrotne proxy.
