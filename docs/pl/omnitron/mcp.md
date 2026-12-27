---
sidebar_position: 15
id: "pl/omnitron/mcp"
slug: "/pl/docs/omnitron/mcp"
title: "MCP + baza wiedzy"
description: "Integracja agentów AI przez Model Context Protocol — baza wiedzy i narzędzia zarządzania."
locale: "pl"
canonicalId: "omnitron/mcp"
canonicalSha256: "9ae9bdbb8291a087"
---

# MCP + baza wiedzy {#mcp-knowledge-base}

Omnitron dostarcza serwer Model Context Protocol, który udostępnia
**dwie płaszczyzny** agentom AI (Claude, asystentom IDE, botom CI,
agentom code review):

1. **Baza wiedzy** — wyszukiwanie semantyczne i pełnotekstowe w całej
   bazie kodu oraz ustrukturyzowany dostęp do powierzchni API, modułów,
   wzorców i pułapek.
2. **Płaszczyzna zarządzania** — aplikacje, infrastruktura, monitoring, sekrety,
   kopie zapasowe, wdrożenia i potoki poprzez zaimplementowany katalog narzędzi MCP. Operacje dostępne wyłącznie w CLI pozostają operacjami wyłącznie w CLI.

Zweryfikowano względem `apps/omnitron/src/mcp/` oraz
`apps/omnitron/src/commands/kb.ts`.

Obecny serwer zarządzania stdio łączy się przez administracyjne gniazdo Unix właściciela demona. Jest odpowiedni wyłącznie dla zaufanego lokalnego hosta agenta. Filtrowanie widocznych narzędzi po stronie tego hosta nie stanowi delegacji po stronie serwera. Przed osadzeniem agenta w wieloużytkownikowej konsoli zapoznaj się z [Agenci i operacje delegowane](./agents.md).

## Uruchamianie serwera {#starting-the-server}

```bash
omnitron kb mcp
```

To wszystko. Serwer działa na stdio (format komunikacji MCP) i
pozostaje uruchomiony do momentu zamknięcia strumienia przez klienta.
Konfiguracja hosta agenta zazwyczaj definiuje go następująco:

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

Dwie płaszczyzny rejestrowane warunkowo w zależności od dostępności:

| Grupa narzędzi | Wymaga | Gdy niedostępne |
| -------------- | ------ | --------------- |
| `kb.*` | Zaindeksowanej bazy wiedzy (`omnitron kb index`) | „Najpierw uruchom `omnitron kb index`” |
| `apps.*` | Działającego demona | „Uruchom `omnitron up`, aby wystartować demona” |
| `infra.*` | Działającego demona | (tak samo) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Działającego demona | (tak samo) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Działającego demona | (tak samo) |

Gdy zależność jest niedostępna, odpowiadające jej nazwy narzędzi pozostają widoczne jako zaślepki **UNAVAILABLE**. Wywołanie takiego narzędzia zwraca błąd wyjaśniający, jak uruchomić demona lub zaindeksować bazę wiedzy. Brakujące dane nie są prezentowane jako pomyślny pusty wynik.

## Narzędzia bazy wiedzy (KB) {#kb-tools}

| Narzędzie | Przeznaczenie |
| --------- | ------------- |
| `kb.query` | Hybrydowe wyszukiwanie semantyczne i pełnotekstowe w wiedzy o kodzie. Pytania otwarte. |
| `kb.get_api` | Powierzchnia API klasy / interfejsu / typu — sygnatury, dekoratory, składowe, dziedziczenie |
| `kb.get_module` | Informacje o module: przegląd, specyfikacje, zależności, moduły zależne, pułapki |
| `kb.repo_map` | Skompresowana mapa architektury (2–5 tys. tokenów). **Zacznij tutaj, aby zorientować się w projekcie.** |
| `kb.get_pattern` | Jeden nazwany wzorzec programistyczny wraz z kodem |
| `kb.list_patterns` | Wszystkie dostępne wzorce |
| `kb.get_gotchas` | Znane pułapki i krytyczne ostrzeżenia (niezbędne przed modyfikacją nieznanego kodu) |
| `kb.search_symbols` | Wyszukiwanie klas / interfejsów / typów według nazwy lub rodzaju |
| `kb.dependencies` | Graf zależności modułu — od czego zależy i co od niego zależy |
| `kb.index` | Wyzwolenie (przyrostowego lub pełnego) ponownego indeksowania z poziomu agenta |
| `kb.status` | Stan indeksu, liczba wpisów, znacznik czasu ostatniego indeksowania |

Agenci zazwyczaj zaczynają od `kb.repo_map` (orientacja), następnie
używają `kb.query` (wyszukiwanie), a potem `kb.get_api` (weryfikacja sygnatury)
przed wprowadzeniem zmian.

## Narzędzia zarządzania — aplikacje {#management-tools--apps}

| Narzędzie | Efekt |
| --------- | ----- |
| `apps.list` | Inwentarz zarządzanych aplikacji |
| `apps.start` | Uruchomienie aplikacji po nazwie |
| `apps.stop` | Zatrzymanie aplikacji (łagodne + opcjonalne wymuszenie) |
| `apps.restart` | Zatrzymanie + uruchomienie |
| `apps.status` | Przegląd w skali całego demona |
| `apps.logs` | Podgląd końcówki logów (liczba linii + poziom + grep) |
| `apps.scale` | Zmiana rozmiaru jawnej puli `process` w `name` na `count` instancji do czasu restartu |
| `apps.inspect` | Głęboka diagnostyka aplikacji |

`apps.scale` wymaga wszystkich trzech pól: `name`, `process` oraz dodatniej liczby
całkowitej `count`. Zmienia wyłącznie istniejącą zadeklarowaną pulę; klasyczne aplikacje i
singletony są odrzucane. Zwracane `ProcessInfoDto.processes` zawiera zaobserwowany
rozmiar wybranej puli. Konfiguracja pozostaje niezmieniona, restart przywraca
początkowy rozmiar, a automatyczne skalowanie może go później korygować. Bieżący
właściciel musi obsługiwać `processPoolResize@1`; aktualizacja samego backendu nie aktualizuje
tego właściciela. Jeśli wynik RPC jest nieznany, wykonaj inspekcję procesu przed ponowieniem próby.

## Narzędzia zarządzania — infrastruktura {#management-tools--infra}

| Narzędzie | Efekt |
| --------- | ----- |
| `infra.status` | Pełny stan infrastruktury: kontenery, obrazy, porty, kondycja |
| `infra.containers` | Inwentarz zarządzanych kontenerów |
| `infra.connection` | Rozwiązany host / port / dane uwierzytelniające dla usługi logicznej |
| `infra.start` / `infra.stop` | Uruchomienie lub zatrzymanie wskazanego kontenera zarządzanego |
| `infra.logs` | Podgląd końcówki logów jednego kontenera |
| `infra.log_stats` | Liczniki pozyskiwania logów (zapisane, odrzucone, zbuforowane) |

> Nie ma narzędzia `infra.psql` ani `infra.redis`. Oba były tu wcześniej
> wymienione i oba wywoływały nieistniejące RPC; nie ma żadnej usługi
> wykonującej dowolne zapytania SQL lub polecenia Redis, a dodanie
> takiej usługi dostępnej dla każdego, z kim rozmawia agent, jest decyzją
> operatora, a nie luką do uzupełnienia. Użyj `omnitron infra psql`
> na hoście, gdzie zasięg oddziaływania ogranicza się do osoby wpisującej polecenie.
>
> Prowizjonowanie (`infra.up` / `infra.down`) jest również dostępne wyłącznie w CLI:
> uruchamia i zatrzymuje kontenery dla całego stosu, czego domyślnie
> nie należy oddawać w ręce agenta.

## Narzędzia zarządzania — monitoring {#management-tools--monitoring}

| Narzędzie | Efekt |
| --------- | ----- |
| `monitoring.snapshot` | Ograniczone metryki, podsumowanie alertów i dowody utraty podczas pozyskiwania; częściowe źródła są jawne |
| `metrics.series` | Jawne nazwy aplikacji/metryk oraz ograniczony przedział historyczny |
| `alerts.active` | Odczyt maksymalnie 100 aktywnych alertów bez ich potwierdzania |
| `health.check` | Aktywne sondy dla jednej aplikacji lub całej platformy, gdy `app` zostanie pominięte |
| `metrics.get` | Zagregowana migawka metryk |
| `metrics.app` | Metryki dla konkretnej aplikacji |
| `logs.query` | Zapisane logi. Filtr pełnotekstowy to `search`; stronicowanie przez `limit` / `offset` |
| `logs.tail` | Najnowsze wpisy od najstarszych — odpytuj cyklicznie dla trybu zbliżonego do czasu rzeczywistego |
| `logs.stats` | Dokładna liczba zapisanych rekordów; może skanować duże archiwum, więc unikaj częstego odpytywania |

## Narzędzia zarządzania — płaszczyzna sterowania {#management-tools--control-plane}

| Narzędzie | Efekt |
| --------- | ----- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Cykl życia stosu |
| `project.list` / `project.scan` / `project.apps` | Rejestr projektów |
| `secret.list` / `secret.get` / `secret.set` | Zarządzanie sekretami |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Kopie zapasowe bazy danych |
| `deploy.history` | Zachowane starsze rekordy operacji aplikacji; wdrażaj przez `stack.start` z jawnym `release` |
| `fleet.status` / `fleet.summary` | Węzły floty i podsumowania liczbowe |
| `k8s.pods` / `k8s.scale` | Pody Kubernetes + skalowanie |
| `pipeline.list` / `pipeline.run` / `pipeline.status` | Automatyzacja Xec administratora; uruchomienie wymaga `expectedRevision` ze sprawdzonej definicji |

Celowo nie są udostępniane: `stack.create` (tworzenie stosu odbywa się
przez `omnitron stack create`, a błąd w tym miejscu może unieruchomić
infrastrukturę), `deploy.build`, `cluster.status`,
`fleet.health` oraz dwa narzędzia `webapp.*` — konsolą zarządza
polecenie CLI uruchamiające Dockera lokalnie, bez żadnej
usługi po stronie serwera.

Użyj zarejestrowanej odpowiedzi `tools/list` jako aktualnego katalogu. Zależy on od usług demona i bazy wiedzy dostępnych dla tego procesu. Typowane handlery wywołują istniejące metody RPC, zamiast zakładać, że każde polecenie CLI ma punkt końcowy usługi.

Zapoznaj się z [ograniczonymi dowodami monitoringu](./observability.md#bounded-queries-and-agent-evidence) oraz [automatyzacją Xec](./automation.md), aby poznać limity, uprawnienia i obsługę anulowania.

## Cykl życia indeksu KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

Indeks znajduje się w `~/.omnitron/kb.db` (SurrealKV). Schemat:

- **Symbole** — klasy, interfejsy, typy, funkcje, wyliczenia (enum)
- **Moduły** — pakiety z przeglądem, zależnościami i pułapkami
- **Wzorce** — kanoniczne przepisy programistyczne
- **Pułapki** — znane problemy dla każdego modułu
- **Dokumentacja** — długie dokumenty markdown indeksowane razem z symbolami

Wyszukiwanie hybrydowe łączy:
- Pełnotekstowe BM25 na nazwach + dokumentacji
- Osadzenia semantyczne (gdy są dostępne) dla zapytań w stylu „pytań otwartych”

Oba indeksy aktualizują się podczas `omnitron kb index`.

## Strategia indeksowania dla monorepo {#indexing-strategy-for-a-monorepo}

Ponowne indeksowanie jest domyślnie przyrostowe (buforowane przez manifest),
więc zwykłe `omnitron kb index` po serii zmian jest tanie — podepnij
je pod hook pre-commit lub uruchamiaj ręcznie po zmianie publicznych
powierzchni. Dla odczytów w CI / produkcji:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Pełne ponowne indeksowanie jest idempotentne i ograniczone czasowo — zazwyczaj
trwa kilka minut nawet w dużych bazach kodu.

Zmienna środowiskowa `OMNITRON_ROOT` wskazuje indeksowany katalog główny (domyślnie `cwd`).
Przydaje się, gdy uruchamiasz serwer MCP spoza katalogu projektu.

## Tworzenie narzędzi (rozszerzanie MCP) {#tool-authoring-extend-mcp}

Narzędzia znajdują się w katalogu `apps/omnitron/src/mcp/tool-groups/`. Każda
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

Zarejestruj w poleceniu `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

Interfejs definicji narzędzia to `IMcpToolDef` (w
`apps/omnitron/src/mcp/types.ts`); istniejące fabryki grup
(`createKbTools`, `createAppsTools`, …) przyjmują odpowiedniego
klienta/usługę jako luźno typowane `any`. Handlery zwracają surowy
obiekt lub ciąg znaków — `McpBridge` serializuje go przez `JSON.stringify` i opakowuje
w kopertę `{ content: [...] }`; nie buduj tej koperty
samodzielnie, bo spowodujesz podwójne kodowanie.

Pole `description` to **tekst, który agent czyta, aby zdecydować,
czy wywołać narzędzie**. Zadbaj o jego precyzję.

## Dobre praktyki dla narzędzi wywoływanych przez agenta {#best-practices-for-agent-callable-tools}

- **Operacje atomowe.** Jedno narzędzie, jeden rezultat — nie łącz
  operacji „deploy + scale + restart” w jedno narzędzie.
- **Idempotentność tam, gdzie to możliwe.** Agenci ponawiają próby przy
  przejściowych awariach; nieidempotentne narzędzia powodują błędy podwójnego wykonania.
- **Ścisłe schematy wejściowe.** Schemat JSON z ograniczeniami `required` i
  `enum` — zawęża możliwe błędy po stronie agenta.
- **Opisowe błędy.** Gdy narzędzie zawiedzie, zwróć jasny
  komunikat, aby agent mógł się z tego podnieść (np. „App not found.
  Available: api, worker, scheduler.”).
- **Wzorzec odczyt-przed-zapisem.** Udostępnij `list` / `status` dla
  każdej operacji `do` — agenci sprawdzają stan przed podjęciem działania.
- **Ograniczanie groźnych efektów ubocznych.** Narzędzia niszczące dane
  (`infra.down --volumes`, `backup.restore`) powinny wymagać
  jawnych flag potwierdzających.

## Model uwierzytelniania {#auth-model}

Serwer MCP **dziedziczy zaufanie lokalnego gniazda Unix**. Polecenie
`kb mcp` nie przyjmuje flag połączeniowych — zawsze buduje
lokalnego klienta demona (`createDaemonClient()`), który komunikuje się z
`~/.omnitron/daemon.sock`. Jeśli proces agenta ma dostęp do tego
gniazda, działa jako administrator (ten sam model co CLI). Inny
proces uruchomiony jako inny użytkownik OS → inny demon →
inny zakres uprawnień.

> **Obecnie nie istnieje zdalny/TCP transport MCP.** `kb mcp` nie ma
> opcji `--daemon-url` ani `--token`; serwer nie może wskazywać na
> zdalnego demona. Aby sterować zdalnym hostem, uruchom serwer MCP **na
> tym hoście** (przez sesję SSH lub wewnątrz jego kontenera), tak aby
> docierał tam do lokalnego gniazda, i odpowiednio ogranicz dostęp
> agenta na poziomie OS.

Dopasuj uprawnienia agenta do jego oczekiwanego zakresu. Ponieważ dostęp
do lokalnego gniazda jest w praktyce równoznaczny z uprawnieniami administratora,
najsilniejszą kontrolą jest to, *gdzie* uruchamiasz serwer MCP i do demona
*którego* hosta ma on dostęp.

## Typowe przepływy pracy agentów {#common-agent-workflows}

### „Co robi X?” {#what-does-x-do}

1. `kb.repo_map` → orientacja
2. `kb.query "X"` → znalezienie odpowiednich wpisów
3. `kb.get_api "X"` lub `kb.get_module "X"` → szczegóły
4. Agent odpowiada na podstawie wyników

### „Czy platforma jest zdrowa?” {#is-the-platform-healthy}

1. `apps.status` → przegląd demona
2. `health.check` → zbiorczy stan kondycji
3. `metrics.get` → agregat CPU/pamięci
4. `apps.logs` → filtr ostatnich błędów
5. Agent podsumowuje

### „Napraw to nieudane wdrożenie” {#fix-this-failing-deploy}

1. `deploy.status <runId>` → co zawiodło
2. `apps.logs <appName> --level error --grep deploy` → kontekst
3. `kb.get_gotchas <appName>` → znane problemy
4. `apps.inspect <appName>` → bieżący stan
5. Agent proponuje poprawkę; operator potwierdza

### „Wygeneruj szkielet nowej aplikacji” {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → kanoniczny szkielet
2. `kb.get_module "<related-app>"` → podobny przykład
3. Agent generuje pliki; operator weryfikuje

## Koszt i opóźnienia {#cost-and-latency}

- **Wywołania narzędzi** kierowane do demona są praktycznie bezkosztowe (RPC
  przez gniazdo uniksowe).
- **Zapytania do bazy wiedzy (KB)** z wyszukiwaniem semantycznym ładują
  modele embeddingów — zimny start dodaje 1–2 s, a kolejne zapytania trwają
  poniżej sekundy.
- **Sam serwer MCP** jest lekki (~50–100 MB pamięci rezydentnej).

Uruchamiaj go jako długotrwały proces towarzyszący sesji agenta;
ponowne uruchamianie przy każdym prompcie wprowadza odczuwalne opóźnienie.

## Antywzorce {#anti-patterns}

- **Bezmyślne uruchamianie serwera MCP obok produkcyjnego gniazda demona.**
  Dostęp przez lokalne gniazdo daje uprawnienia administratora — utrzymuj
  serwer na hostach deweloperskich lub stagingowych albo zabezpiecz narzędzia
  destrukcyjne potwierdzeniem operatora, ponieważ interfejs MCP nie obsługuje
  obecnie ograniczania ról na poziomie tokenów.
- **Pomijanie `kb index`** w CI przed przeglądem kodu opartym na MCP.
  Nieaktualna baza wiedzy sprawia, że agenci mylą się z pełnym przekonaniem.
- **Narzędzia wykonujące wiele akcji atomowo.** Agent nie może ponowić
  częściowo udanych operacji, przez co demon pozostaje w połowicznie
  zmienionym stanie.
- **Narzędzia modyfikujące stan bez uprzedniego wylistowania.** Agenci
  działają lepiej, gdy przed podjęciem działania mogą zobaczyć bieżący stan.
- **Ogólne narzędzia typu „wykonaj SQL” / „uruchom polecenie”.** Szeroki
  zasięg rażenia, trudne do audytu i trudne do poprawnego użycia przez
  agenta. Wygrywają wąskie narzędzia domenowe.

## Zobacz także {#see-also}

- [CLI / Baza wiedzy](./cli.md#knowledge-base-mcp)
- [Konfiguracja](./configuration.md) — konfiguracja demona
- [Demon / Przepływ uwierzytelniania](./daemon.md#auth-flow) — lokalny model zaufania oparty na gnieździe uniksowym
- [Dobre praktyki](./best-practices.md)
