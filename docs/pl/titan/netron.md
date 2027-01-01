---
sidebar_position: 1
id: "pl/titan/netron"
slug: "/pl/docs/titan/netron"
title: "Warstwa RPC Netron"
description: "Niezależna od transportu warstwa RPC — ten sam interfejs usług dla HTTP, WebSocket, TCP i Unix."
locale: "pl"
canonicalId: "titan/netron"
canonicalSha256: "2c1ba40b81d4213b"
---

# Warstwa RPC Netron {#netron-rpc}

Netron to warstwa RPC dostarczana przez Titan. Robi jedną rzecz: bierze
klasę TypeScript, udostępnia jej metody przez sieć i kieruje przychodzące
wywołania z powrotem do tych metod. Formatem transmisji jest binarny msgpack,
a kontraktem — interfejs TypeScript.

Ta strona jest punktem wyjścia dla Netron. Szczegóły mechanizmów znajdują się w:

| Strona                                            | Temat                                                        |
| ------------------------------------------------- | ------------------------------------------------------------ |
| [Usługi](./netron/services.md)                    | Definiowanie klas `@Service`, deskryptory, peery             |
| [Transporty](./netron/transports.md)              | HTTP / WebSocket / TCP / Unix — kiedy który wybrać           |
| [Middleware](./netron/middleware.md)              | Opakowanie wywołań (uwierzytelnianie, limity zapytań, śledzenie) |
| [Uwierzytelnianie](./netron/authentication.md)    | Tożsamość, oświadczenia (claims), polityki                   |
| [Strumieniowanie](./netron/streaming.md)          | Metody AsyncIterable, mechanizm backpressure                 |
| [Wiele backendów](./netron/multi-backend.md)      | Klient → wiele serwerów, przełączanie awaryjne, równoważenie obciążenia |
| [Serializacja](./netron/serialization.md)         | Format transmisji, msgpack, własne kodeki                    |

## Krótki przegląd {#the-short-tour}

Serwer — zdefiniuj usługę, a następnie powiąż serwer transportu z
działającą instancją `Netron`:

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

Klient — połącz się, aby uzyskać `RemotePeer`, a następnie uzyskaj typowane proxy:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

To jest podstawowa powierzchnia API. Wersjonowanie, trasowanie, serializacja
i mapowanie błędów odbywają się pod spodem (aby propagować rozproszone śledzenie,
podłącz `@omnitron-dev/titan/tracing` jawnie w middleware i po stronie wywołującej).

> Klient przeglądarkowy to osobny pakiet
> (`@omnitron-dev/netron-browser`) z własnym API połączeń; ta
> strona opisuje środowisko uruchomieniowe `@omnitron-dev/titan/netron` po stronie serwera.

## Czym jest Netron {#what-netron-is}

Kilka konkretnych elementów, każdy o ściśle określonym zakresie:

- **System deskryptorów usług.** `@Service` rejestruje typowany
  kontrakt; klienci odnajdują go po nazwie i wersji.
- **Abstrakcja transportu.** Cztery wbudowane transporty współdzielące
  ten sam interfejs usług; z możliwością podpinania własnych.
- **Potok middleware (transport HTTP).** Opakowanie dla każdego wywołania
  obsługujące kwestie przekrojowe — uwierzytelnianie, ograniczanie liczby żądań,
  śledzenie, logowanie. Transporty trwałe (WS/TCP/Unix) egzekwują
  uwierzytelnianie bezpośrednio podczas dyspozycji, zamiast przez potok.
- **Framework polityk uwierzytelniania i autoryzacji.** Uwierzytelnianie i autoryzacja
  to rozdzielone warstwy z komponowalnymi politykami przez `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Klient wielobackendowy.** Jeden klient może kierować ruch do wielu serwerów
  z przełączaniem awaryjnym świadomym stanu zdrowia, wyłącznikiem automatycznym (circuit breaking)
  oraz regułami trasowania dla poszczególnych usług.
- **Prymityw strumieniowania.** `NetronReadableStream` /
  `NetronWritableStream` (strumienie Node w trybie obiektowym przez `readable-stream`)
  przesyłają długotrwałe strumienie danych przez WebSocket / TCP / Unix. Metoda generatora
  `async *` jest automatycznie opakowywana w strumień dla zdalnych wywołujących.

## Czym Netron nie jest {#what-netron-is-not}

- **Nie jest service meshem.** Odkrywanie usług, mTLS i kształtowanie ruchu
  w skali klastra wykraczają poza jego zakres. Użyj do tego właściwego mesha
  (Linkerd, Istio, Consul Connect).
- **Nie jest kolejką.** Wywołania Netron działają w modelu żądanie/odpowiedź;
  odpowiedzią może być strumień. Do zadań asynchronicznych w luźnym powiązaniu użyj
  [`titan-events`](./modules/events) lub
  [`titan-notifications`](./modules/notifications).
- **Nie jest językiem schematów.** Schematem jest sam interfejs TypeScript.
  Brak plików `.proto`, brak OpenAPI YAML.

## Charakterystyka wydajności {#performance-characteristics}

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

Dla stałej wysokiej przepustowości użyj WebSocket (brak kosztu ramkowania HTTP
na każde wywołanie) lub TCP. Dla krótkotrwałych klientów o nieregularnym ruchu
HTTP sprawdza się dobrze i działa przez dowolne reverse proxy.
