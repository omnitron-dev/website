---
sidebar_position: 1
id: "pl/intro"
slug: "/pl/docs/intro"
title: "Wprowadzenie"
description: "Wybierz samouczek, sprawdź działający węzeł, prześledź wdrożenie lub znajdź publiczne API."
locale: "pl"
canonicalId: "intro"
canonicalSha256: "d2e2f69bd6d8d16b"
---

# Pierwsze kroki z Omnitron {#get-started-with-omnitron}

Zbuduj usługę w TypeScript, podłącz klienta lub uruchom usługi na własnych maszynach.
Zacznij od [szybkiego startu](./getting-started/quickstart.md), aby zobaczyć, jak klient wywołuje
`signals.read()` przez HTTP. Uruchom przykład na własnej maszynie za pomocą Node.js
i npm. Nie jest wymagane konto, baza danych, Docker ani demon.

## Wybierz punkt startowy {#choose-a-starting-point}

| Chcę… | Zacznij tutaj | Sprawdź wynik |
| --- | --- | --- |
| Zainstalować pakiet | [Rejestr pakietów](./getting-started/package-registry.md) | Odczytaj konkretną wersję Titan bez logowania |
| Nauczyć się przez budowanie | [Samouczek aplikacji](./tutorial/index.md) | Wywołaj usługę z klienta React |
| Sprawdzić działający węzeł | [Status CLI](./omnitron/cli.md#check-a-running-node) | Dopasuj właściciela, kompilację i procesy potomne |
| Zbadać pojedynczy stos | [Zbuduj polecenie tylko do odczytu](./omnitron/cli.md#inspect-one-stack) | Porównaj kondycję aplikacji z gotowością infrastruktury |
| Śledzić wydanie | [Kontrole wdrożenia](./omnitron/cli.md#trace-a-deployment) | Zweryfikuj wybrane wydanie i każdą działającą generację |
| Znaleźć pakiet lub symbol | [Indeks API](./reference/api-index.mdx) | Porównaj ścieżkę importu i źródło ze swoją kompilacją |
| Zdecydować, gdzie uruchomić system | [Prywatność i własność](./foundations/privacy.md) | Zidentyfikuj każdy magazyn danych i połączenie zewnętrzne |

## Stos technologiczny {#the-stack}

[Titan](./titan/overview.md) uruchamia Twoją usługę. [Netron](./titan/netron.md) łączy ją
z klientem w przeglądarce przez HTTP lub WebSocket.
[Prism](./frontend/prism/index.md) dostarcza komponenty React.
[Lumen](./lumen/overview.md) publikuje dokumentację.

[Nadzorca Omnitron](./omnitron/overview.md) jest opcjonalny. Zarządza procesami
i infrastrukturą za pośrednictwem CLI oraz Console.
[Poznaj budowę węzła](./omnitron/architecture.md), aby prześledzić polecenie przez backend,
właściciela (owner) i strażnika (guardian).

## Kontrakty w komunikacji sieciowej {#contracts-across-the-wire}

Współdzielenie typu TypeScript wyłapuje błędy, gdy obie strony kompilują się względem
tego samego kontraktu. W czasie wykonania [waliduj dane wejściowe](./titan/validation/overview.md),
[uwierzytelniaj wywołujących](./titan/netron/authentication.md) oraz
[wersjonuj usługi](./titan/netron/services.md), które są wdrażane niezależnie.

## Dodawaj możliwości świadomie {#add-capabilities-deliberately}

Wybierz kolejne zadanie z [mapy programisty](./getting-started/developer-map.md).
Łączy ona każdy przewodnik z konkretną weryfikacją. Aby poznać wymagania cyklu życia i konfigurację
poszczególnych pakietów, skorzystaj z [mapy modułów Titan](./titan/modules/module-map.mdx).

## Sprawdź status implementacji przed przyjęciem projektu {#read-implementation-status-before-adopting-a-design}

**Design RFC** opisuje propozycję projektową. Na przykład
[projekt autoryzacji](./auth/index.md) obejmuje więcej niż
[role operatorów](./omnitron/auth-rbac.md) nadzorcy. Sprawdź [zgodność](./reference/compatibility.md)
oraz [informacje o wydaniu](./community/changelog.md) dla używanej wersji.

## Praca ze źródłami {#work-from-source}

[Platforma](https://github.com/omnitron-dev/omni) i
[dokumentacja](https://github.com/omnitron-dev/website) mają osobne repozytoria.
[Przewodnik współtworzenia](./community/contributing.md) wyjaśnia, jak zweryfikować oba.
