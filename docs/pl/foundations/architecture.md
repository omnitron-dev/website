---
sidebar_position: 2
id: "pl/foundations/architecture"
slug: "/pl/docs/foundations/architecture"
title: "Architektura full-stack"
description: "Jak Omnitron łączy backend, komunikację, interfejsy, dokumentację i operacje w ramach kontrolowanej przez Ciebie infrastruktury."
locale: "pl"
canonicalId: "foundations/architecture"
canonicalSha256: "431b7ae774e42bad"
---

# Jedna platforma, od aplikacji po operacje {#one-platform-from-application-to-operation}

Omnitron to kompletny stos technologiczny z jasno wyznaczonymi granicami. Możesz tworzyć aplikację, łączyć jej klientów, dokumentować jej kontrakty i zarządzać jej procesami w ramach jednej platformy. Sam decydujesz, gdzie aplikacja działa i gdzie przechowywane są dane. Sekcja [Prywatność i własność](./privacy.md) wyjaśnia, dlaczego stanowi to punkt wyjścia całej architektury.

## Warstwy {#the-layers}

```mermaid
flowchart TB
  subgraph Product["The application you create"]
    UI["Prism: React interface"]
    Client["Netron browser client and React bindings"]
    Service["Titan: application lifecycle, modules and services"]
    Data[("Your database and storage")]
    UI --> Client
    Client -->|Typed RPC over HTTP or WebSocket| Service
    Service --> Data
  end
  subgraph Knowledge["The knowledge you publish"]
    Source["Documentation, examples and API references"]
    Lumen["Lumen: static pages, local search and tool-readable sources"]
    Source --> Lumen
  end
  subgraph Operations["The infrastructure you operate"]
    Operator["CLI, Console or authorised agent"]
    Backend["Omnitron backend"]
    Owner["Application owner"]
    Operator --> Backend
    Backend --> Owner
  end
  Owner -->|Supervise execution| Service
  Backend -.->|Provision declared resources| Data
```

**Titan działa wewnątrz aplikacji. Omnitron nadzoruje aplikacje.** Netron to rdzeń komunikacyjny używany na obu poziomach, z różnymi usługami i uprawnieniami. Sesja użytkownika w aplikacji nie daje dostępu do API zarządzającego. Lumen publikuje wiedzę niezależnie; przeglądanie statycznego podręcznika nie wymaga uruchomionego nadzorcy.

Diagram operacyjny przedstawia wykonanie rezydentne. Szczegółowa [architektura węzła i floty](../omnitron/architecture.md) wyjaśnia działanie backendu, właściciela (owner), strażnika (guardian), nadzoru systemu operacyjnego oraz granice aktualizacji.

## Przebieg żądania od początku do końca {#a-request-end-to-end}

1. Interfejs Prism korzysta z klienta przeglądarkowego Netron bezpośrednio lub poprzez powiązania dla Reacta.
2. Klient wysyła wywołanie usługi na skonfigurowany punkt końcowy HTTP lub WebSocket aplikacji.
3. Granica usługi uwierzytelnia wywołującego, autoryzuje operację i waliduje dane wejściowe zgodnie z zarejestrowanym kontraktem aplikacji.
4. Titan rozwiązuje usługę i jej zależności; kod aplikacji wykonuje właściwe zadanie.
5. Netron zwraca wynik lub ustrukturyzowany błąd. Powiązania Reacta aktualizują interfejs.

Współdzielony interfejs usługi w TypeScript zapewnia wywołującemu typy na etapie kompilacji. Walidacja i autoryzacja w czasie wykonania nadal wymagają skonfigurowanych schematów i polityk. Same typy nie walidują dowolnego komunikatu sieciowego. [Szybki start](../getting-started/quickstart.md) zawiera gotową do uruchomienia konfigurację rejestracji i transportu.

Żądanie zarządzające podąża osobną ścieżką: operator → backend → właściciel lub dostawca infrastruktury. Rozdzielenie tych ścieżek pozwala na niezależny rozwój uprawnień aplikacyjnych oraz uprawnień infrastrukturalnych.

## Odpowiedzialności pakietów {#where-each-package-lives-in-this-picture}

| Warstwa | Pakiet | Zakres odpowiedzialności |
| --- | --- | --- |
| Środowisko uruchomieniowe aplikacji | `@omnitron-dev/titan` | Moduły, wstrzykiwanie zależności, cykl życia i serwerowa część Netron |
| Komunikacja w przeglądarce | `@omnitron-dev/netron-browser` | Transporty RPC w przeglądarce i kontrakty klienckie |
| Integracja z Reactem | `@omnitron-dev/netron-react` | Powiązania zapytań, mutacji i subskrypcji |
| Interfejs | `@omnitron-dev/prism` | Współdzielone komponenty, motywy, układy i wzorce interakcji |
| Wiedza | `@omnitron-dev/lumen` i pakiety towarzyszące | Kompilacja dokumentów, nawigacja, lokalne wyszukiwanie, interaktywne wyspy i eksporty |
| Operacje | `@omnitron-dev/omnitron` | Projekty, stosy, procesy, wydania, infrastruktura, CLI, Console i MCP |
| Możliwości | `@omnitron-dev/titan-*` | Opcjonalne moduły baz danych, uwierzytelniania, harmonogramowania, metryk i inne |
| Współdzielone prymitywy | Pakiety common, CUID, zdarzeń, MessagePack i testowe | Wielokrotnego użytku elementy konstrukcyjne stosowane w całej platformie |

[Xec](https://xec.sh/) dostarcza warstwę wykonawczą i automatyzacji wykorzystywaną przez przepływy pracy Omnitron. Integracja bazodanowa Titan korzysta z [Kysera](https://kysera.dev/) w zakresie abstrakcji baz danych. Te powiązane projekty mają własne API oraz granice wydań i nie wymagają hostowanej płaszczyzny sterowania Omnitron.

## Kontrakty przekrojowe {#cross-cutting-concerns}

- **Prywatność:** skonfigurowane miejsca docelowe decydują o tym, dokąd trafiają dane; uruchomienie płaszczyzny sterowania nie wymaga analityki dostawcy ani konta w chmurze.
- **Bezpieczeństwo:** typowane API, walidacja danych wejściowych, uwierzytelnianie oraz uprawnienia do operacji działają wspólnie. Sama sieć prywatna nie stanowi autoryzacji.
- **Niezawodność:** własność cyklu życia, gotowość (readiness), trwały stan i obserwowane wyniki odzyskiwania mają osobne kontrakty. Uruchomienie procesu nie jest równoznaczne z zaakceptowaniem sprawnego wdrożenia.
- **Wielokrotne użycie:** interfejsy klienckie, moduły serwerowe, powierzchnie operatorskie i dokumentacja współdzielą te same komponenty platformy zamiast utrzymywać niezależne implementacje swoich kontraktów.

Skorzystaj z [mapy monorepo](./monorepo.md), aby zlokalizować implementacje, oraz z porównania [Titan vs Omnitron](./titan-vs-omnitron.md), aby wybrać granicę nadzoru.
