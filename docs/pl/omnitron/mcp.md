---
sidebar_position: 15
id: "pl/omnitron/mcp"
slug: "/pl/docs/omnitron/mcp"
title: "MCP + baza wiedzy"
description: "Integracja agentów AI przez Model Context Protocol — baza wiedzy i narzędzia zarządzania."
locale: "pl"
canonicalId: "omnitron/mcp"
canonicalSha256: "7a96ace1f055a34c"
---

# MCP + baza wiedzy {#mcp-knowledge-base}

Omnitron udostępnia serwer Model Context Protocol, który wystawia
**dwie powierzchnie** dla agentów AI (Claude, asystentów IDE, botów CI,
agentów do code review):

1. **Baza wiedzy (Knowledge base)** — wyszukiwanie semantyczne i pełnotekstowe w całej
   bazie kodu, a także ustrukturyzowany dostęp do powierzchni API, modułów,
   wzorców i pułapek.
2. **Płaszczyzna zarządzania (Management plane)** — aplikacje, infrastruktura, monitoring, sekrety,
   kopie zapasowe, wdrożenia i pipeline'y poprzez zaimplementowany katalog narzędzi MCP. Operacje dostępne wyłącznie w CLI pozostają dostępne wyłącznie w CLI.

Zweryfikowano względem `apps/omnitron/src/mcp/` oraz
`apps/omnitron/src/commands/kb.ts`.

Obecny serwer zarządzania stdio łączy się przez administracyjne gniazdo Unix właściciela daemona. Nadaje się wyłącznie dla zaufanego lokalnego hosta agenta. Filtrowanie widocznych narzędzi po stronie tego hosta nie stanowi delegacji po stronie serwera. Zobacz [Agenci i operacje delegowane](./agents.md) przed osadzeniem agenta w wieloużytkownikowej Console.

## Uruchamianie serwera {#starting-the-server}

```bash
omnitron kb mcp
```

To wszystko. Serwer działa na stdio (format przewodowy MCP) i
pozostaje uruchomiony, dopóki klient nie zamknie strumienia. Konfiguracja
hosta agenta zazwyczaj podpina go w następujący sposób:

```jsonc
{
  "mcpServers": {
    "omnitron": {
      "command": "omnitron",
      "args":    ["kb", "mcp"]
    }
  }
}
```

Dokładna konfiguracja zależy od hosta (Claude Desktop, wtyczki IDE,
niestandardowi agenci).

## Co widzi agent {#what-the-agent-sees}

Dwie powierzchnie, rejestrowane warunkowo w zależności od tego, co jest dostępne:

| Grupa narzędzi | Wymaga | Gdy niedostępne |
| ---------- | -------- | ---------------- |
| `kb.*` | Zindeksowanej bazy KB (`omnitron kb index`) | „Najpierw uruchom `omnitron kb index`” |
| `apps.*` | Działającego daemona | „Uruchom `omnitron up`, aby uruchomić daemona” |
| `infra.*` | Działającego daemona | (to samo) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Działającego daemona | (to samo) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Działającego daemona | (to samo) |

Gdy zależność jest niedostępna, odpowiadające jej nazwy narzędzi pozostają widoczne jako zaślepki **UNAVAILABLE**. Wywołanie którejkolwiek z nich zwraca błąd wyjaśniający, jak uruchomić daemona lub zindeksować bazę KB. Brakujące dane nie są prezentowane jako pomyślny pusty wynik.

## Narzędzia KB {#kb-tools}

| Narzędzie | Przeznaczenie |
| ---- | ------- |
| `kb.query` | Hybrydowe wyszukiwanie semantyczne i pełnotekstowe po wiedzy o kodzie. Pytania otwarte. |
| `kb.get_api` | Powierzchnia API klasy / interfejsu / typu — sygnatury, dekoratory, składowe, dziedziczenie |
| `kb.get_module` | Informacje o module: przegląd, specyfikacje, zależności, moduły zależne, pułapki |
| `kb.repo_map` | Skompresowana mapa architektury (2–5 tys. tokenów). **Zacznij tutaj, aby się zorientować.** |
| `kb.get_pattern` | Jeden nazwany wzorzec programistyczny wraz z kodem |
| `kb.list_patterns` | Wszystkie dostępne wzorce |
| `kb.get_gotchas` | Znane pułapki i krytyczne ostrzeżenia (niezbędne przed modyfikacją nieznanego kodu) |
| `kb.search_symbols` | Wyszukiwanie klas / interfejsów / typów po nazwie lub rodzaju |
| `kb.dependencies` | Graf zależności dla modułu — od czego zależy + co od niego zależy |
| `kb.index` | Wyzwolenie (przyrostowego lub pełnego) ponownego indeksowania z poziomu agenta |
| `kb.status` | Stan indeksu i liczba wpisów |

Agenci zazwyczaj zaczynają od `kb.repo_map` (orientacja), następnie używają
`kb.query` (znalezienie), a potem `kb.get_api` (weryfikacja sygnatury) przed
wprowadzeniem zmian.

## Narzędzia zarządzania — aplikacje {#management-tools--apps}

| Narzędzie | Efekt |
| ---- | ------ |
| `apps.list` | Wykaz zarządzanych aplikacji |
| `apps.start` | Uruchomienie aplikacji po nazwie |
| `apps.stop` | Zatrzymanie aplikacji (łagodne + opcjonalnie wymuszone) |
| `apps.restart` | Zatrzymanie + uruchomienie |
| `apps.status` | Przegląd w skali całego daemona |
| `apps.logs` | Śledzenie końcówki logów (liczba linii + poziom + grep) |
| `apps.scale` | Zmiana rozmiaru jawnej puli `process` w `name` do `count` instancji do czasu restartu |
| `apps.inspect` | Szczegółowa diagnostyka aplikacji |

`apps.scale` wymaga wszystkich trzech pól: `name`, `process` oraz dodatniej liczby całkowitej
`count`. Zmienia wyłącznie istniejącą zadeklarowaną pulę; aplikacje klasyczne i
singletony odrzucają operację. Zwracane `ProcessInfoDto.processes` zawiera zaobserwowany rozmiar wybranej
puli. Konfiguracja pozostaje bez zmian, restart przywraca jej
początkowy rozmiar, a automatyczne skalowanie może go później skorygować. Bieżący
właściciel musi obsługiwać `processPoolResize@1`; aktualizacja samego backendu nie aktualizuje
tego właściciela. Jeśli wynik RPC jest nieznany, zbadaj proces przed ponowieniem próby.

## Narzędzia zarządzania — infrastruktura {#management-tools--infra}

| Narzędzie | Efekt |
| ---- | ------ |
| `infra.status` | Pełny stan infrastruktury: kontenery, obrazy, porty, kondycja |
| `infra.containers` | Wykaz zarządzanych kontenerów |
| `infra.connection` | Rozwiązany host / port / dane uwierzytelniające dla usługi logicznej |
| `infra.start` / `infra.stop` | Uruchamia lub zatrzymuje wskazany kontener zarządzany |
| `infra.logs` | Śledzenie końcówki logów jednego kontenera |
| `infra.log_stats` | Liczniki pozyskiwania logów (zapisane, odrzucone, zbuforowane) |

> Nie ma narzędzi `infra.psql` ani `infra.redis`. Oba były tu wcześniej wymienione
> i oba wywoływały nieistniejące procedury RPC; nie ma usługi, która
> wykonuje dowolne zapytanie SQL ani polecenie Redis, a dodanie
> takiej usługi dostępnej dla każdego, z kim rozmawia agent, to decyzja dla
> operatora, a nie luka do uzupełnienia. Użyj `omnitron infra psql` na
> hoście, gdzie zasięg oddziaływania ogranicza się do osoby wpisującej polecenie.
>
> Aprowizacja (`infra.up` / `infra.down`) jest podobnie dostępna wyłącznie w CLI:
> uruchamia i zatrzymuje kontenery dla całego stosu, co nie jest
> czymś, co należy domyślnie oddawać w ręce agenta.

## Narzędzia zarządzania — monitoring {#management-tools--monitoring}

| Narzędzie | Efekt |
| ---- | ------ |
| `monitoring.snapshot` | Ograniczone metryki, podsumowanie alertów i dowody utraty pozyskiwanych danych; częściowe źródła są oznaczone jawnie |
| `metrics.series` | Jawne nazwy aplikacji/metryk i ograniczone okno historyczne |
| `alerts.active` | Odczyt do 100 aktywnych alertów bez ich potwierdzania |
| `health.check` | Aktywne sondy dla jednej aplikacji lub całej platformy, gdy pominięto `app` |
| `metrics.get` | Zagregowana migawka metryk |
| `metrics.app` | Metryki dla konkretnej aplikacji |
| `logs.query` | Zapisane logi. Filtr pełnotekstowy to `search`; stronicowanie za pomocą `limit` / `offset` |
| `logs.tail` | Najnowsze wpisy, od najstarszego do najnowszego — odpytuj dla trybu zbliżonego do czasu rzeczywistego |
| `logs.stats` | Dokładne liczby zapisanych rekordów; może skanować duże archiwum, więc unikaj częstego odpytywania |

## Narzędzia zarządzania — płaszczyzna sterowania {#management-tools--control-plane}

| Narzędzie | Efekt |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Cykl życia stosu |
| `project.list` / `project.scan` / `project.apps` | Rejestr projektów |
| `secret.list` / `secret.get` / `secret.set` | Zarządzanie sekretami |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Kopie zapasowe bazy danych |
| `deploy.history` | Zachowane starsze rekordy operacji na aplikacjach; wdrażaj przez `stack.start` z jawnym `release` |
| `fleet.status` / `fleet.summary` | Węzły floty i podsumowania liczbowe |
| `k8s.pods` / `k8s.scale` | Pody Kubernetes + skalowanie |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Automatyzacja Xec dla administratora; `pipeline.run` oraz `pipeline.prepare` wymagają `expectedRevision` ze sprawdzonej definicji |

Celowo nie są udostępniane: `stack.create` (tworzenie stosu odbywa się przez
`omnitron stack create`, a błąd w tym miejscu osieroca
infrastrukturę), `deploy.build`, `cluster.status`,
`fleet.health` oraz oba narzędzia `webapp.*` — konsola jest
zarządzana przez polecenie CLI uruchamiające Dockera lokalnie, bez
żadnej usługi działającej w tle.

Jako aktualnego katalogu używaj zarejestrowanej odpowiedzi `tools/list`. Zależy ona od usług daemona i KB dostępnych dla tego procesu. Typowane procedury obsługi wywołują istniejące metody RPC, zamiast zakładać, że każde polecenie CLI ma punkt końcowy usługi.

Zobacz [ograniczone dowody z monitoringu](./observability.md#bounded-queries-and-agent-evidence) oraz [automatyzacja Xec](./automation.md), aby poznać limity, uprawnienia i zachowanie przy anulowaniu.

## Cykl życia indeksu KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

Indeks znajduje się w `~/.omnitron/kb.db` (SurrealKV). Schemat:

- **Symbole** — klasy, interfejsy, typy, funkcje, enumy
- **Moduły** — pakiety wraz z przeglądem, zależnościami i pułapkami
- **Wzorce** — kanoniczne receptury programistyczne
- **Pułapki** — znane problemy i pułapki dla poszczególnych modułów
- **Dokumenty** — dłuższe dokumenty markdown indeksowane obok symboli

Wyszukiwanie hybrydowe łączy:
- Pełnotekstowy algorytm BM25 na nazwach i dokumentach
- Osadzenia semantyczne (gdy są dostępne) dla zapytań w stylu
  „pytań otwartych”

Oba indeksy aktualizują się podczas wykonywania `omnitron kb index`.

## Strategia indeksowania dla monorepo {#indexing-strategy-for-a-monorepo}

Ponowne indeksowanie jest domyślnie przyrostowe (buforowane w manifeście), więc
zwykłe `omnitron kb index` po serii zmian jest tanie — podepnij
je pod hook pre-commit lub uruchamiaj ręcznie po zmianie
powierzchni publicznych. Dla odczytów w CI / produkcji:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Pełne ponowne indeksowanie jest idempotentne i ograniczone czasowo — zazwyczaj trwa minuty
nawet w dużych bazach kodu.

Zmienna środowiskowa `OMNITRON_ROOT` wybiera indeksowany katalog główny (domyślnie `cwd`).
Przydaje się przy uruchamianiu serwera MCP spoza katalogu
projektu.

## Tworzenie narzędzi (rozszerzanie MCP) {#tool-authoring-extend-mcp}

Narzędzia znajdują się w `apps/omnitron/src/mcp/tool-groups/`. Każda
grupa eksportuje fabrykę:

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { IMcpToolDef } from '../types.js';

export function createMyTools(daemonClient: any): IMcpToolDef[] {
  return [{
    name: 'mything.do',
    description: 'Do the thing. Use when X.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'What to target' },
      },
      required: ['target'],
    },
    // Return a raw value — the bridge wraps it into the
    // MCP { content: [{ type: 'text', text }] } envelope for you.
    handler: async ({ target }) => {
      return daemonClient.someService.someMethod({ target });
    },
  }];
}
```

Zarejestruj ją w poleceniu `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

Interfejs definicji narzędzia to `IMcpToolDef` (w
`apps/omnitron/src/mcp/types.ts`); istniejące fabryki grup
(`createKbTools`, `createAppsTools`, …) przyjmują odpowiedniego
klienta/usługę jako luźno typowane `any`. Procedury obsługi zwracają surowy
obiekt lub ciąg znaków — `McpBridge` serializuje go przez `JSON.stringify` i opakowuje
w kopertę `{ content: [...] }`; nie buduj tej koperty
samodzielnie, bo doprowadzisz do podwójnego kodowania.

Pole `description` jest **tym, co agent czyta, aby zdecydować,
czy wywołać narzędzie**. Zadbaj o to, by było konkretne.

## Dobre praktyki dla narzędzi wywoływanych przez agentów {#best-practices-for-agent-callable-tools}

- **Operacje atomowe.** Jedno narzędzie, jeden rezultat — nie łącz
  „deploy + scale + restart” w jednym narzędziu.
- **Idempotentność tam, gdzie to możliwe.** Agenci ponawiają próby przy przejściowych
  błędach; nieidempotentne narzędzia prowadzą do błędów podwójnego wykonania.
- **Ścisłe schematy wejściowe.** Schemat JSON z ograniczeniami `required` i
  `enum` — zawęża możliwe tryby awarii agenta.
- **Opisowe błędy.** Gdy narzędzie zawiedzie, zwróć czytelny
  komunikat, aby agent mógł naprawić sytuację (np. „Nie znaleziono aplikacji.
  Dostępne: api, worker, scheduler.”).
- **Wzorzec read-then-write.** Wystawiaj `list` / `status` dla
  każdego `do` — agenci sprawdzają stan przed podjęciem działania.
- **Ograniczaj groźne efekty uboczne.** Narzędzia mutujące lub nadpisujące
  trwałe dane (`backup.restore`, `stack.stop`) powinny wymagać
  jawnych flag potwierdzenia lub zweryfikowanych skrótów (digest).

## Model uwierzytelniania {#auth-model}

Serwer MCP **dziedziczy zaufanie lokalnego gniazda Unix**. Polecenie
`kb mcp` nie przyjmuje żadnych flag połączeniowych — zawsze buduje
lokalnego klienta daemona (`createDaemonClient()`), który komunikuje się z
`~/.omnitron/daemon.sock`. Jeśli proces agenta ma dostęp do tego
gniazda, działa jako administrator (ten sam model co CLI). Inny
proces działający jako inny użytkownik systemu operacyjnego → inny daemon →
inny zakres uprawnień.

> **Obecnie nie ma zdalnego transportu MCP ani transportu po TCP.** `kb mcp` nie ma
> opcji `--daemon-url` ani `--token`; serwer nie może wskazywać na
> zdalnego daemona. Aby sterować zdalnym hostem, uruchom serwer MCP **na
> tym hoście** (przez sesję SSH lub wewnątrz jego kontenera), tak aby
> docierał tam do lokalnego gniazda, i odpowiednio ogranicz dostęp agenta na poziomie
> systemu operacyjnego.

Dopasuj uprawnienia agenta do jego oczekiwanego zakresu działania. Ponieważ dostęp przez lokalne gniazdo
oznacza w praktyce uprawnienia administratora, najsilniejszą kontrolą jest to, *gdzie*
uruchamiasz serwer MCP i do daemona *którego* hosta ma on dostęp.

## Typowe przepływy pracy agentów {#common-agent-workflows}

### „Co robi X?” {#what-does-x-do}

1. `kb.repo_map` → orientacja w strukturze
2. `kb.query "X"` → wyszukanie powiązanych wpisów
3. `kb.get_api "X"` lub `kb.get_module "X"` → szczegóły
4. Agent odpowiada na podstawie wyników

### „Czy platforma działa prawidłowo?” {#is-the-platform-healthy}

1. `apps.status` → przegląd demona
2. `health.check` → złożona kontrola kondycji
3. `metrics.get` → zagregowane metryki CPU/pamięci
4. `apps.logs` → filtrowanie ostatnich błędów
5. Agent podsumowuje stan

### „Napraw to nieudane wdrożenie” {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (oraz `stack.status` dla bieżącego stanu stosu) → co zawiodło
2. `apps.logs <appName> --level error --grep deploy` → kontekst
3. `kb.get_gotchas <appName>` → znane pułapki i problemy
4. `apps.inspect <appName>` → bieżący stan
5. Agent proponuje poprawkę; operator potwierdza

### „Wygeneruj szkielet nowej aplikacji” {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → kanoniczny szkielet
2. `kb.get_module "<related-app>"` → podobny przykład
3. Agent generuje pliki; operator dokonuje przeglądu

## Koszt i opóźnienia {#cost-and-latency}

- **Wywołania narzędzi** do demona są praktycznie bezkosztowe (RPC przez
  gniazdo Unixa).
- **Zapytania KB** z wyszukiwaniem semantycznym ładują modele embeddingów —
  zimny start dodaje 1–2 s; kolejne zapytania trwają poniżej sekundy.
- **Sam serwer MCP** jest lekki (~50–100 MB pamięci rezydentnej).

Uruchamiaj go jako długotrwały proces towarzyszący sesji agenta;
restartowanie przy każdym prompcie wprowadza zauważalne opóźnienia.

## Antywzorce {#anti-patterns}

- **Bezrefleksyjne uruchamianie serwera MCP obok gniazda produkcyjnego demona**.
  Dostęp przez lokalne gniazdo oznacza uprawnienia administratora — trzymaj
  serwer na hostach dev/staging lub wymagaj potwierdzenia operatora dla
  narzędzi destrukcyjnych, ponieważ powierzchnia MCP nie obsługuje obecnie
  przypisywania ról na poziomie tokenu.
- **Pomijanie `kb index`** w CI przed przeglądem kodu opartym na MCP.
  Nieaktualna baza wiedzy sprawia, że agenci mylą się z pełnym przekonaniem.
- **Narzędzia wykonujące wiele akcji atomowo.** Agent nie może ponowić
  częściowo udanych operacji; demon zostaje w stanie wdrożonym do połowy.
- **Narzędzia mutujące bez wcześniejszego wylistowania.** Agenci działają lepiej,
  gdy przed podjęciem działania widzą aktualny stan.
- **Ogólne narzędzia typu „wykonaj SQL” / „uruchom polecenie”.** Szeroki zasięg
  rażenia, trudne do audytu i trudne do poprawnego użycia przez agenta.
  Wąskie narzędzia domenowe sprawdzają się lepiej.

## Zobacz także {#see-also}

- [CLI / Baza wiedzy](./cli.md#knowledge-base-mcp)
- [Konfiguracja](./configuration.md) — konfiguracja demona
- [Demon / Przepływ uwierzytelniania](./daemon.md#auth-flow) — model zaufania lokalnego gniazda Unixa
- [Dobre praktyki](./best-practices.md)
