---
sidebar_position: 15
id: "pl/omnitron/mcp"
slug: "/pl/docs/omnitron/mcp"
title: "MCP + Baza wiedzy"
description: "Integracja agentów AI przez Model Context Protocol — baza wiedzy i narzędzia zarządzania."
locale: "pl"
canonicalId: "omnitron/mcp"
canonicalSha256: "b52a8eb557c65cff"
---

# MCP + baza wiedzy {#mcp-knowledge-base}

Omnitron dostarcza serwer Model Context Protocol, który udostępnia
**dwie powierzchnie** agentom AI (Claude, asystentom IDE, botom CI,
agentom code-review):

1. **Baza wiedzy** — wyszukiwanie semantyczne i pełnotekstowe w całej
   bazie kodu oraz ustrukturyzowany dostęp do powierzchni API, modułów,
   wzorców i pułapek.
2. **Płaszczyzna zarządzania** — aplikacje, infrastruktura, monitoring, sekrety,
   kopie zapasowe, wdrożenia i potoki poprzez zaimplementowany katalog narzędzi MCP. Operacje dostępne wyłącznie w CLI pozostają operacjami CLI.

Zweryfikowano względem `apps/omnitron/src/mcp/` oraz
`apps/omnitron/src/commands/kb.ts`.

Obecny serwer zarządzania stdio łączy się przez administracyjne gniazdo Unix właściciela demona. Jest odpowiedni wyłącznie dla zaufanego lokalnego hosta agenta. Filtrowanie widocznych narzędzi po stronie tego hosta nie stanowi delegacji po stronie serwera. Przed osadzeniem agenta w wieloużytkownikowym Console zapoznaj się z dokumentem [Agenci i operacje delegowane](./agents.md).

## Uruchamianie serwera {#starting-the-server}

```bash
omnitron kb mcp
```

To wszystko. Serwer działa na stdio (format przewodowy MCP) i
pozostaje aktywny, dopóki klient nie zamknie strumienia. Konfiguracja hosta agenta
zazwyczaj podłącza go w następujący sposób:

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
| -------------- | ------ | --------------- |
| `kb.*` | Zindeksowana baza wiedzy (`omnitron kb index`) | „Najpierw uruchom `omnitron kb index`” |
| `apps.*` | Działający demon | „Uruchom `omnitron up`, aby uruchomić demona” |
| `infra.*` | Działający demon | (to samo) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Działający demon | (to samo) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Działający demon | (to samo) |

Gdy zależność jest niedostępna, odpowiadające jej nazwy narzędzi pozostają widoczne jako zaślepki **UNAVAILABLE**. Wywołanie którejkolwiek z nich zwraca błąd wyjaśniający, jak uruchomić demona lub zindeksować bazę wiedzy. Brakujące dane nie są prezentowane jako pomyślny, pusty wynik.

## Narzędzia KB {#kb-tools}

| Narzędzie | Przeznaczenie |
| --------- | ------------- |
| `kb.query` | Hybrydowe wyszukiwanie semantyczne i pełnotekstowe w wiedzy o kodzie. Pytania otwarte. |
| `kb.get_api` | Powierzchnia API klasy / interfejsu / typu — sygnatury, dekoratory, składowe, dziedziczenie |
| `kb.get_module` | Informacje o module: przegląd, specyfikacje, zależności, moduły zależne, pułapki |
| `kb.repo_map` | Skompresowana mapa architektury (2–5 tys. tokenów). **Zacznij tutaj, aby się zorientować.** |
| `kb.get_pattern` | Jeden nazwany wzorzec programistyczny wraz z kodem |
| `kb.list_patterns` | Wszystkie dostępne wzorce |
| `kb.get_gotchas` | Znane pułapki i krytyczne ostrzeżenia (niezbędne przed modyfikacją nieznanego kodu) |
| `kb.search_symbols` | Wyszukiwanie klas / interfejsów / typów według nazwy lub rodzaju |
| `kb.dependencies` | Graf zależności dla modułu — zależności wychodzące i przychodzące |
| `kb.index` | Wywołanie (przyrostowej lub pełnej) reindeksacji z poziomu agenta |
| `kb.status` | Stan indeksu, liczba wpisów, znacznik czasu ostatniego indeksowania |

Przed wprowadzeniem zmian agenci zazwyczaj zaczynają od `kb.repo_map` (orientacja), następnie używają
`kb.query` (wyszukanie), a potem `kb.get_api` (weryfikacja sygnatury).

## Narzędzia zarządzania — aplikacje {#management-tools--apps}

| Narzędzie | Efekt |
| --------- | ----- |
| `apps.list` | Inwentarz zarządzanych aplikacji |
| `apps.start` | Uruchomienie aplikacji po nazwie |
| `apps.stop` | Zatrzymanie aplikacji (łagodne + opcjonalnie wymuszone) |
| `apps.restart` | Zatrzymanie + uruchomienie |
| `apps.status` | Przegląd w skali całego demona |
| `apps.logs` | Śledzenie końcówki logów (liczba linii + poziom + grep) |
| `apps.scale` | Zmiana rozmiaru jawnej puli `process` w `name` do `count` instancji do czasu restartu |
| `apps.inspect` | Głęboka diagnostyka aplikacji |

`apps.scale` wymaga wszystkich trzech pól: `name`, `process` oraz dodatniej liczby całkowitej
`count`. Zmienia wyłącznie istniejącą zadeklarowaną pulę; klasyczne aplikacje oraz
singletony odmawiają wykonania operacji. Zwrócone `ProcessInfoDto.processes` zawiera obserwowany rozmiar
wybranej puli. Konfiguracja pozostaje bez zmian, restart przywraca jej
początkowy rozmiar, a automatyczne skalowanie może go następnie skorygować. Bieżący
właściciel musi obsługiwać `processPoolResize@1`; aktualizacja samego backendu nie aktualizuje
tego właściciela. Jeśli wynik wywołania RPC jest nieznany, sprawdź proces przed ponowieniem próby.

## Narzędzia zarządzania — infrastruktura {#management-tools--infra}

| Narzędzie | Efekt |
| --------- | ----- |
| `infra.status` | Pełny stan infrastruktury: kontenery, obrazy, porty, kondycja |
| `infra.containers` | Inwentarz zarządzanych kontenerów |
| `infra.connection` | Rozwiązany host / port / dane uwierzytelniające dla usługi logicznej |
| `infra.start` / `infra.stop` | Start lub zatrzymanie wybranego kontenera |
| `infra.logs` | Śledzenie końcówki logów pojedynczego kontenera |
| `infra.log_stats` | Liczniki przyjmowania logów (zapisane, odrzucone, zbuforowane) |

> Nie ma narzędzi `infra.psql` ani `infra.redis`. Oba były tu wymienione
> i oba wywoływały nieistniejące RPC; nie istnieje usługa, która
> wykonuje dowolne zapytanie SQL lub polecenie Redis, a dodanie
> takiej usługi dostępnej dla kogokolwiek, z kim rozmawia agent, to decyzja dla
> operatora, a nie luka do uzupełnienia. Użyj `omnitron infra psql` na
> hoście, gdzie promień rażenia ogranicza się do osoby wpisującej polecenie.
>
> Prowizjonowanie (`infra.up` / `infra.down`) jest również dostępne wyłącznie w CLI:
> uruchamia i zatrzymuje kontenery dla całego stosu, czego domyślnie
> nie należy przekazywać agentowi.

## Narzędzia zarządzania — monitoring {#management-tools--monitoring}

| Narzędzie | Efekt |
| --------- | ----- |
| `monitoring.snapshot` | Ograniczone metryki, podsumowanie alertów i dowody utraty danych podczas przyjmowania; częściowe źródła są jawnie oznaczone |
| `metrics.series` | Jawne nazwy aplikacji/metryk oraz ograniczony przedział historyczny |
| `alerts.active` | Odczyt do 100 aktywnych alertów bez ich potwierdzania |
| `health.check` | Aktywne sondy dla jednej aplikacji lub całej platformy, gdy pominięto `app` |
| `metrics.get` | Zagregowana migawka metryk |
| `metrics.app` | Metryki dla pojedynczej aplikacji |
| `logs.query` | Zapisane logi. Filtr pełnotekstowy to `search`; stronicowanie za pomocą `limit` / `offset` |
| `logs.tail` | Najnowsze wpisy, od najstarszego — odpytuj okresowo dla trybu zbliżonego do czasu rzeczywistego |
| `logs.stats` | Dokładna liczba zapisanych rekordów; może skanować duże archiwum, więc unikaj częstego odpytywania |

## Narzędzia zarządzania — płaszczyzna sterowania {#management-tools--control-plane}

| Narzędzie | Efekt |
| --------- | ----- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Cykl życia stosu |
| `project.list` / `project.scan` / `project.apps` | Rejestr projektów |
| `secret.list` / `secret.get` / `secret.set` | Zarządzanie sekretami |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Kopie zapasowe bazy danych |
| `deploy.history` | Zachowane starsze rekordy operacji aplikacji; wdrażaj przez `stack.start` z jawnym `release` |
| `fleet.status` / `fleet.summary` | Węzły floty i ich liczby |
| `k8s.pods` / `k8s.scale` | Pody Kubernetes + skalowanie |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Automatyzacja Xec dla administratora; `pipeline.run` oraz `pipeline.prepare` wymagają `expectedRevision` z przejrzanej definicji |

Nie są udostępniane, i to celowo: `stack.create` (tworzenie stosu to
`omnitron stack create`, a błąd w tym miejscu pozostawia porzuconą
infrastrukturę), `deploy.build`, `cluster.status`,
`fleet.health` oraz dwa narzędzia `webapp.*` — konsola jest
zarządzana poleceniem CLI uruchamiającym Dockera lokalnie, bez żadnej
usługi działającej w tle.

Jako katalogu na żywo używaj odpowiedzi z zarejestrowanego wywołania `tools/list`. Zależy ona od usług demona i KB dostępnych dla tego procesu. Typowane procedury obsługi wywołują istniejące metody RPC, zamiast zakładać, że każde polecenie CLI ma punkt końcowy usługi.

Informacje o limitach, uprawnieniach i zachowaniu podczas anulowania znajdziesz w sekcjach [ograniczone dowody monitoringu](./observability.md#bounded-queries-and-agent-evidence) oraz [automatyzacja Xec](./automation.md).

## Cykl życia indeksu KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

Indeks znajduje się w `~/.omnitron/kb.db` (SurrealKV). Schemat:

- **Symbole** — klasy, interfejsy, typy, funkcje, wyliczenia
- **Moduły** — pakiety z przeglądem, zależnościami i pułapkami
- **Wzorce** — kanoniczne receptury programistyczne
- **Pułapki** — znane problemy i zastrzeżenia dla każdego modułu
- **Dokumenty** — obszerne dokumenty markdown indeksowane obok symboli

Wyszukiwanie hybrydowe łączy:
- Pełnotekstowe BM25 na nazwach + dokumentach
- Embeddingi semantyczne (gdy dostępne) dla zapytań w stylu
  „otwartych pytań”

Oba indeksy aktualizują się podczas `omnitron kb index`.

## Strategia indeksowania dla monorepo {#indexing-strategy-for-a-monorepo}

Reindeksacja jest domyślnie przyrostowa (buforowana przez manifest), więc
zwykłe `omnitron kb index` po serii zmian jest tanie — podepnij
je pod hook pre-commit lub uruchamiaj ręcznie po zmianie
publicznych powierzchni. Do odczytów w CI / produkcji:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Pełna reindeksacja jest idempotentna i ograniczona czasowo — zazwyczaj trwa kilka minut
nawet przy dużych bazach kodu.

Zmienna środowiskowa `OMNITRON_ROOT` wskazuje indeksowany katalog główny (domyślnie `cwd`).
Jest przydatna przy uruchamianiu serwera MCP spoza katalogu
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
obiekt lub ciąg znaków — `McpBridge` wykonuje na nich `JSON.stringify` i opakowuje wynik
w kopertę `{ content: [...] }`; nie twórz tej koperty
samodzielnie, bo doprowadzisz do podwójnego kodowania.

Pole `description` jest **tym, co czyta agent, aby zdecydować,
czy wywołać narzędzie**. Sformułuj je precyzyjnie.

## Dobre praktyki dla narzędzi wywoływanych przez agenty {#best-practices-for-agent-callable-tools}

- **Operacje atomowe.** Jedno narzędzie, jeden rezultat — nie łącz
  „deploy + scale + restart” w jednym narzędziu.
- **Idempotentność tam, gdzie to możliwe.** Agenci ponawiają próby przy przejściowych
  błędach; nieidempotentne narzędzia powodują błędy podwójnego wykonania.
- **Ścisłe schematy wejścia.** JSON Schema z ograniczeniami `required` oraz
  `enum` — zawęża tryby awarii agenta.
- **Opisowe błędy.** Gdy narzędzie zawiedzie, zwróć jasny
  komunikat, aby agent mógł się odtworzyć (np. „App not found.
  Available: api, worker, scheduler.”).
- **Wzorzec odczyt-przed-zapisem.** Udostępnij `list` / `status` dla
  każdego `do` — agenci sprawdzają stan przed działaniem.
- **Ograniczanie groźnych skutków ubocznych.** Narzędzia mutujące lub nadpisujące
  trwałe dane (`backup.restore`, `stack.stop`) powinny wymagać
  jawnych flag potwierdzenia lub przejrzanych skrótów (digest).

## Model uwierzytelniania {#auth-model}

Serwer MCP **dziedziczy zaufanie lokalnego gniazda Unix**. Polecenie
`kb mcp` nie przyjmuje żadnych flag połączenia — zawsze tworzy
lokalnego klienta demona (`createDaemonClient()`), który komunikuje się z
`~/.omnitron/daemon.sock`. Jeśli proces agenta ma dostęp do tego
gniazda, działa z uprawnieniami administratora (ten sam model co CLI). Inny
proces działający jako inny użytkownik systemu operacyjnego → inny demon →
inny zakres uprawnień.

> **Obecnie nie ma zdalnego transportu MCP ani transportu TCP.** `kb mcp` nie ma
> opcji `--daemon-url` ani `--token`; serwer nie może wskazywać na
> zdalnego demona. Aby sterować zdalnym hostem, uruchom serwer MCP **na
> tym hoście** (przez sesję SSH lub wewnątrz jego kontenera), aby
> łączył się tam z lokalnym gniazdem, i odpowiednio ogranicz dostęp agenta na poziomie systemu operacyjnego.

Dopasuj uprawnienia agenta do oczekiwanego zakresu. Ponieważ dostęp do lokalnego gniazda
jest w praktyce uprawnieniem administratora, najsilniejszą kontrolą jest to, *gdzie*
uruchamiasz serwer MCP i do demona *którego* hosta ma on dostęp.

## Typowe przepływy pracy agenta {#common-agent-workflows}

### „Co robi X?” {#what-does-x-do}

1. `kb.repo_map` → orientacja w kodzie
2. `kb.query "X"` → wyszukanie powiązanych wpisów
3. `kb.get_api "X"` lub `kb.get_module "X"` → szczegóły
4. Agent odpowiada na podstawie wyników

### „Czy platforma działa prawidłowo?” {#is-the-platform-healthy}

1. `apps.status` → przegląd demona
2. `health.check` → złożony stan zdrowia
3. `metrics.get` → zagregowane metryki CPU i pamięci
4. `apps.logs` → filtrowanie ostatnich błędów
5. Agent podsumowuje wyniki

### „Napraw to nieudane wdrożenie” {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (oraz `stack.status` dla bieżącego stanu stosu) → co zawiodło
2. `apps.logs <appName> --level error --grep deploy` → kontekst
3. `kb.get_gotchas <appName>` → znane problemy
4. `apps.inspect <appName>` → stan na żywo
5. Agent proponuje poprawkę; operator ją zatwierdza

### „Utwórz szkielet nowej aplikacji” {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → kanoniczny szkielet
2. `kb.get_module "<related-app>"` → podobny przykład
3. Agent generuje pliki; operator dokonuje przeglądu

## Koszt i opóźnienia {#cost-and-latency}

- **Wywołania narzędzi** kierowane do demona są praktycznie bezkosztowe (RPC przez gniazdo Unix).
- **Zapytania do KB** z wyszukiwaniem semantycznym ładują modele osadzeń — zimny start dodaje 1–2 s, a kolejne zapytania trwają poniżej sekundy.
- **Sam serwer MCP** jest lekki (~50–100 MB pamięci rezydentnej).

Uruchamiaj go jako długotrwały proces towarzyszący sesji agenta; ponowne uruchamianie przy każdym prompcie wprowadza zauważalne opóźnienia.

## Antywzorce {#anti-patterns}

- **Uruchamianie serwera MCP obok produkcyjnego gniazda demona** bez głębszego namysłu. Dostęp przez lokalne gniazdo daje uprawnienia administracyjne — utrzymuj serwer na hostach deweloperskich lub stagingowych albo zabezpiecz narzędzia destrukcyjne potwierdzeniem operatora, ponieważ obecnie powierzchnia MCP nie obsługuje ograniczania ról na poziomie tokena.
- **Pomijanie `kb index`** w CI przed przeglądem kodu opartym na MCP. Nieaktualna baza wiedzy sprawia, że agenty mylą się z pełnym przekonaniem.
- **Narzędzia wykonujące wiele akcji atomowo.** Agent nie może ponowić częściowo udanych operacji, przez co demon kończy z połowicznie zastosowanym stanem.
- **Narzędzia modyfikujące stan bez uprzedniego listowania.** Agenty działają lepiej, gdy przed podjęciem akcji widzą bieżący stan.
- **Ogólne narzędzia typu „wykonaj SQL” / „uruchom polecenie”.** Mają szeroki zasięg rażenia, są trudne do audytu i trudne do poprawnego użycia przez agenta. Lepiej sprawdzają się wąskie narzędzia domenowe.

## Zobacz też {#see-also}

- [CLI / Baza wiedzy](./cli.md#knowledge-base-mcp)
- [Konfiguracja](./configuration.md) — konfiguracja demona
- [Demon / Przepływ uwierzytelniania](./daemon.md#auth-flow) — lokalny model zaufania gniazda Unix
- [Najlepsze praktyki](./best-practices.md)
