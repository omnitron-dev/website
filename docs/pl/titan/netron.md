---
sidebar_position: 1
id: "pl/titan/netron"
slug: "/pl/docs/titan/netron"
title: "Warstwa RPC Netron"
description: "Warstwa RPC niezależna od transportu — ten sam interfejs usług dla HTTP, WebSocket, TCP i Unix."
locale: "pl"
canonicalId: "titan/netron"
canonicalSha256: "c5e69ee0023764c0"
---

# Warstwa RPC Netron {#netron-rpc}

Netron to warstwa RPC dostarczana przez platformę Titan. Robi jedną rzecz: pobiera klasę TypeScript, udostępnia jej metody przez sieć i przekierowuje przychodzące wywołania z powrotem do tych metod. Formatem przesyłowym jest binarny msgpack, a kontraktem — interfejs TypeScript.

Ta strona stanowi punkt wyjścia dla dokumentacji Netron. Szczegóły działania opisano w:

| Strona                                              | Temat                                                                                |
| --------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [Usługi](./netron/services.md)                      | Definiowanie klas `@Service`, deskryptory, peery                                     |
| [Transporty](./netron/transports.md)                | HTTP / WebSocket / TCP / Unix — kiedy wybrać który                                   |
| [Middleware](./netron/middleware.md)                | Opakowanie każdego wywołania (uwierzytelnianie, ograniczanie przepustowości, śledzenie) |
| [Uwierzytelnianie](./netron/authentication.md)      | Tożsamość, oświadczenia (`claims`), polityki                                         |
| [Strumieniowanie](./netron/streaming.md)            | Metody AsyncIterable, przeciwciśnienie (`backpressure`)                              |
| [Wiele backendów](./netron/multi-backend.md)        | Klient → wiele serwerów, przełączanie awaryjne (`failover`), równoważenie obciążenia |
| [Serializacja](./netron/serialization.md)           | Format przesyłowy, msgpack, własne kodeki                                            |

## Krótki przegląd {#the-short-tour}

Serwer — zdefiniuj usługę, a następnie powiąż serwer transportu z uruchomioną instancją `Netron`:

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

To cały podstawowy interfejs API. Wersjonowanie, trasowanie, serializacja, mapowanie błędów oraz propagacja śladów (trace) odbywają się w tle.

> Klient przeglądarkowy to osobny pakiet
> (`@omnitron-dev/netron-browser`) z własnym API połączeń; ta
> strona opisuje środowisko uruchomieniowe po stronie serwera — `@omnitron-dev/titan/netron`.

## Czym jest Netron {#what-netron-is}

Składa się z kilku konkretnych elementów, z których każdy ma ściśle określony zakres:

- **System deskryptorów usług.** Dekorator `@Service` rejestruje typowany
  kontrakt; klienci rozwiązują go po nazwie i wersji.
- **Abstrakcja transportu.** Cztery wbudowane transporty współdzielące
  ten sam interfejs usług oraz możliwość podłączania własnych.
- **Potok middleware (transport HTTP).** Opakowanie każdego wywołania dla
  zagadnień przekrojowych — uwierzytelniania, ograniczania liczby żądań,
  śledzenia i logowania. Transporty trwałe (WS/TCP/Unix) egzekwują
  uwierzytelnianie bezpośrednio w momencie dyspozycji wywołania, a nie przez potok.
- **Framework polityk uwierzytelniania i autoryzacji.** Uwierzytelnianie
  i autoryzacja są rozdzielone i korzystają ze składalnych polityk poprzez `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Klient wielobackendowy.** Jeden klient może kierować ruch do wielu serwerów
  z przełączaniem awaryjnym uwzględniającym stan zdrowia, wyłącznikiem obwodowym
  (circuit breaking) i regułami trasowania dla poszczególnych usług.
- **Prymityw strumieniowania.** `NetronReadableStream` /
  `NetronWritableStream` (strumienie obiektowe Node oparte na `readable-stream`)
  przesyłają długotrwałe strumienie danych przez WebSocket / TCP / Unix. Metoda
  generatora `async *` jest automatycznie opakowywana w strumień dla zdalnych wywołujących.

## Czym Netron nie jest {#what-netron-is-not}

- **Nie jest siatką usług (service mesh).** Wykrywanie usług, mTLS i kształtowanie
  ruchu na poziomie klastra wykraczają poza jego zakres. Do tych zadań użyj
  dedykowanej siatki (Linkerd, Istio, Consul Connect).
- **Nie jest kolejką.** Wywołania Netron działają w modelu żądanie/odpowiedź, przy
  czym odpowiedzią może być strumień. Do zadań rozsprzężonych użyj
  [`titan-events`](./modules/events) lub
  [`titan-notifications`](./modules/notifications).
- **Nie jest językiem schematów.** Schematem jest sam interfejs TypeScript.
  Bez plików `.proto` i bez OpenAPI YAML.

## Charakterystyka wydajnościowa {#performance-characteristics}

Koszt pojedynczego wywołania na rozgrzanym połączeniu (HTTP/1.1, localhost,
bez middleware):

| Operacja                         | Przybliżony koszt |
| -------------------------------- | ----------------- |
| Kodowanie msgpack (mały ładunek) | 5–10 µs           |
| Wyszukanie deskryptora usługi    | <1 µs             |
| Walidacja (typowy schemat)       | 1–5 µs            |
| Wywołanie metody (Twój kod)      | zmienny           |
| Dekodowanie msgpack              | 5–10 µs           |
| Ramkowanie HTTP                  | 50–200 µs         |

Aby uzyskać stałą, wysoką przepustowość, użyj WebSocket (brak kosztu ramkowania HTTP
przy każdym wywołaniu) lub TCP. W przypadku krótkotrwałych klientów o zmiennym
natężeniu ruchu HTTP sprawdza się dobrze i działa przez dowolne odwrotne proxy.
