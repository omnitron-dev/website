---
id: "pl/foundations/privacy"
slug: "/pl/docs/foundations/privacy"
title: "Prywatność i własność"
description: "Platforma full-stack uruchamiana we własnej infrastrukturze: gdzie znajduje się Twój kod, dane operacyjne, poświadczenia i płaszczyzna sterowania oraz jakie połączenia wybierasz."
locale: "pl"
canonicalId: "foundations/privacy"
canonicalSha256: "6e225549c3965cca"
---

# Twój system. Twoja granica. {#your-system-your-boundary}

Omnitron powstał z myślą o osobach, które chcą budować i utrzymywać kompletny system
bez przekazywania jego płaszczyzny sterowania ani danych operacyjnych dostawcy oprogramowania.
To Ty wybierasz maszyny, pamięć masową, sieć oraz osoby uprawnione do administracji.
Płaszczyzna sterowania działa w Twojej infrastrukturze. Podczas instalacji SDK menedżer pakietów wysyła żądania pakietów do [rejestru Omnitron](../getting-started/package-registry.md). Pobieranie jest publiczne. Poświadczenia do publikacji przechowuj oddzielnie od środowisk instalacyjnych i uruchomieniowych.

Właśnie dlatego powstał pełny stos technologiczny. **Titan** uruchamia logikę aplikacji,
**Netron** ją łączy, **Prism** buduje jej interfejs, **Lumen** publikuje jej
bazę wiedzy, a **supervisor Omnitron** zarządza jej procesami i
infrastrukturą. Ten sam system może działać na maszynie deweloperskiej, serwerach
prywatnych lub maszynach w chmurze, którymi administrujesz. Wybór hostingu należy do Ciebie.

## Prywatność to granica architektoniczna {#privacy-is-an-architectural-boundary}

```mermaid
flowchart TB
  Engineer["Engineer or authorised agent"]
  Visitor["Application user"]
  subgraph Boundary["Infrastructure and access policies you control"]
    Control["Omnitron CLI, Console and backend"]
    Runtime["Titan applications and Netron services"]
    Data[("Application data")]
    Operations[("Operational logs, metrics and history")]
    Artifacts[("Releases and backups")]
    Docs["Lumen documentation and local search"]
    Control -->|Manage| Runtime
    Runtime -->|Read and write| Data
    Runtime -->|Operational signals| Operations
    Control --> Artifacts
  end
  Engineer -->|Authenticated management| Control
  Visitor -->|Your application interface| Runtime
  Visitor -->|Read and search| Docs
```

Wbudowana telemetria operacyjna jest przeznaczona dla **Twoich operatorów**: obejmuje logi
aplikacji, metryki procesów i historię wdrożeń. Lokalny przekaźnik zapisuje dane do
skonfigurowanego kolektora logów Omnitron. Replikacja floty wysyła rekordy do
skonfigurowanego kontrolera. Ścieżki te nie wymagają konta analityki produktowej
ani punktu końcowego gromadzenia danych obsługiwanego przez Omnitron.

Uruchamianie we własnej infrastrukturze czyni tę granicę możliwą do zweryfikowania; nie sprawia
jednak automatycznie, że każda aplikacja pozostaje prywatna. Kod aplikacji, integracje, dostawca
hostingu oraz polityka sieciowa decydują o pozostałych przepływach danych.

## Wiedz, dokąd trafia każdy rodzaj danych {#know-where-each-kind-of-data-goes}

| Dane | Właściciel i miejsce docelowe | O czym decydujesz |
| --- | --- | --- |
| Rekordy aplikacji i multimedia | Baza danych oraz obiektowa pamięć masowa Twojej aplikacji | Dostęp, retencja, szyfrowanie i kopie zapasowe |
| Strumienie stdout, stderr i zdarzenia cyklu życia aplikacji | Lokalny dziennik dostarczania, skonfigurowana pamięć logów oraz opcjonalna replikacja floty | Co emituje aplikacja, kto może to odczytać i jak długo jest przechowywane |
| Metryki procesów i historia sterowania | Pamięć masowa węzła i skonfigurowana baza danych kontrolera | Przynależność do floty, dostęp i retencja |
| Kod źródłowy i artefakty wydań | Drzewa robocze, zainstalowane katalogi środowiska uruchomieniowego i skonfigurowana pamięć wydań | Rejestr, maszyny budujące, dostęp do artefaktów i wybór wydania |
| Kopie zapasowe | Miejsce docelowe wybrane w konfiguracji kopii zapasowych | Harmonogram, retencja, dostęp do odzyskiwania i usuwanie |
| Poświadczenia | Skonfigurowany dostawca sekretów oraz poświadczenia wymagane przez autoryzowane procesy | Dostawca, klucze, rotacja i dostęp procesów |
| Wyszukiwanie w dokumentacji | Statyczny indeks wyszukiwania w przeglądarce czytelnika | Które treści są publikowane; treści prywatne muszą zostać wykluczone przed publikacją |

Rekordy operacyjne mogą zawierać dane wrażliwe. Prywatne miejsce docelowe nie
sprawia, że logowanie haseł staje się bezpieczne. Ograniczaj zbieranie danych u źródła i przydzielaj
dostęp diagnostyczny w sposób świadomy. Zobacz [obserwowalność](../omnitron/observability.md),
[sekrety](../omnitron/cli.md#secrets-encrypted-at-rest) oraz [kopie zapasowe](../omnitron/cli.md#backups).

## Połączenia są częścią projektu {#connections-are-part-of-the-design}

Uruchomienie płaszczyzny sterowania nie wymaga kontaktu z chmurą Omnitron.
Inne połączenia mają określone cele:

- **Instalacja i provisioning** mogą pobierać pakiety, Node.js, kod źródłowy lub
  obrazy kontenerów ze skonfigurowanych rejestrów i nadrzędnych usług
  dystrybucyjnych. Środowisko uruchomieniowe hostowane samodzielnie to nie to samo co instalator offline.
- **Zdalna administracja** łączy się z zarejestrowanymi przez Ciebie węzłami. Tożsamość
  hosta SSH oraz uprawnienia RPC są weryfikowane niezależnie. Samo udane logowanie SSH nie
  autoryzuje każdej operacji w Console.
- **Obserwowalność floty** łączy węzły z kontrolerem i pamięcią masową, które
  konfigurujesz. Kontrolerem może być stacja robocza lub serwer w sieci
  zarządzającej; jego lokalizacja nie jest narzucona przez dostawcę oprogramowania.
- **Opcjonalne integracje** mogą łączyć się z zewnętrznymi usługami poczty, pamięci masowej,
  monitoringu lub aplikacji, jeśli zostaną skonfigurowane. Zweryfikuj ich adresy docelowe w ramach
  własnego wdrożenia.

Ten podręcznik udostępnia swoje czcionki i indeks wyszukiwania razem ze stroną. Wyszukiwanie działa
lokalnie. Kliknięcie zewnętrznego linku do źródeł powoduje opuszczenie strony, a otwarcie
przykładu z mapą może nawiązać połączenie z dostawcą kafelków wybranym przez ten przykład. Hosting
statyczny również posiada własną politykę logów dostępu.

## Kontrola musi pozostać rozliczalna {#control-must-remain-accountable}

Prywatność, bezpieczeństwo i niezawodność odpowiadają na różne pytania:

| Pytanie | Mechanizm |
| --- | --- |
| Kto otrzymuje dane? | Jawnie wskazana pamięć masowa i sieciowe miejsca docelowe pod Twoją kontrolą |
| Kto może modyfikować system? | Uwierzytelnione RPC, role operatorów, prywatne gniazda lokalne i zaufane tożsamości węzłów |
| Co dokładnie zmieniła operacja? | Plany o określonym zakresie, zarejestrowane rewizje, identyfikatory wydań i potwierdzenia operacji |
| Co przetrwa przerwę w działaniu płaszczyzny sterowania? | W trybie rezydentnym: niezależna własność aplikacji, trwałe dzienniki i nadzorowane odzyskiwanie backendu |
| Jak przywrócić stan po aktualizacji? | Zachowane artefakty, zweryfikowane wycofanie zmian (rollback) i obserwowana gotowość; migracje danych aplikacji wymagają własnego planu odzyskiwania |

CLI, Console i integracje agentów korzystają z tych samych usług backendowych. Agent
musi otrzymać uprawnienia odpowiednie do swojego zadania. Podłączenie agenta lub
użycie typowanego RPC nie czyni jego instrukcji godnymi zaufania ani jego działań
nieomylnymi. [Model dostępu](../omnitron/auth-rbac.md) oraz
[zakresy operacji](../omnitron/projects.md) definiują konkretne granice.

## Pełny stos bez obowiązku wdrażania każdej warstwy {#full-stack-without-mandatory-adoption-of-every-layer}

Korzystaj z kompletnej platformy, gdy potrzebujesz jednej spójnej ścieżki od kodu
aplikacji po jej utrzymanie. Używaj poszczególnych pakietów, gdy rozwiązują węższy problem:
usługa Titan może działać bezpośrednio w środowisku Node.js, a podręcznik Lumen można serwować
jako pliki statyczne. W takich zastosowaniach supervisor jest opcjonalny.

Platforma korzysta z zależności open-source oraz mechanizmów systemowych; nie
twierdzi, że eliminuje łańcuch dostaw oprogramowania ani potrzebę zabezpieczenia hosta.
Jej zadaniem jest uczynienie własnych granic jawnymi i możliwymi do weryfikacji.
[Mapa pełnego stosu](./architecture.md) pokazuje, jak poszczególne pakiety współpracują ze sobą;
[wnętrze węzła](../omnitron/architecture.md) pokazuje, gdzie znajdują się sterowanie i wykonywanie.
