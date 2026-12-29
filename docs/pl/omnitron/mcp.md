---
sidebar_position: 15
id: "pl/omnitron/mcp"
slug: "/pl/docs/omnitron/mcp"
title: "MCP + Baza wiedzy"
description: "Integracja agentów AI przez Model Context Protocol — baza wiedzy i narzędzia zarządzania."
locale: "pl"
canonicalId: "omnitron/mcp"
canonicalSha256: "e4752ccec6822a5d"
---

# MCP + baza wiedzy {#mcp-knowledge-base}

Omnitron dostarcza serwer Model Context Protocol, który udostępnia
**dwie płaszczyzny** agentom AI (Claude, asystentom IDE, botom CI,
agentom code-review):

1. **Baza wiedzy** — wyszukiwanie semantyczne i pełnotekstowe w całej
   bazie kodu oraz ustrukturyzowany dostęp do powierzchni API, modułów,
   wzorców i pułapek.
2. **Płaszczyzna zarządzania** — aplikacje, infrastruktura, monitoring, sekrety,
   kopie zapasowe, wdrożenia i potoki poprzez zaimplementowany katalog narzędzi MCP. Operacje dostępne wyłącznie w CLI pozostają wyłącznie w CLI.

Zweryfikowano względem `apps/omnitron/src/mcp/` oraz
`apps/omnitron/src/commands/kb.ts`.

Obecny serwer zarządzania stdio łączy się przez administracyjne gniazdo Unix właściciela demona. Jest odpowiedni wyłącznie dla zaufanego lokalnego hosta agenta. Filtrowanie widocznych narzędzi po stronie takiego hosta nie stanowi delegacji po stronie serwera. Przed osadzeniem agenta w wieloużytkownikowej konsoli zapoznaj się z dokumentem [Agenci i operacje delegowane](./agents.md).

## Uruchamianie serwera {#starting-the-server}

```bash
omnitron kb mcp
```

To wszystko. Serwer działa na stdio (format przewodowy MCP) i
pozostaje uruchomiony do momentu zamknięcia strumienia przez klienta. Konfiguracja hosta agenta
zazwyczaj spina go następująco:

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

Dokładna konfiguracja różni się w zależności od hosta (Claude Desktop, wtyczki IDE,
własne agenty).

## Co widzi agent {#what-the-agent-sees}

Dwie płaszczyzny rejestrowane warunkowo w zależności od tego, co jest dostępne:

| Grupa narzędzi | Wymaga | Gdy niedostępne |
| -------------- | ------ | --------------- |
| `kb.*` | Zaindeksowana baza wiedzy (`omnitron kb index`) | „Najpierw uruchom `omnitron kb index`” |
| `apps.*` | Działający demon | „Uruchom `omnitron up`, aby wystartować demona” |
| `infra.*` | Działający demon | (tak samo) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Działający demon | (tak samo) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Działający demon | (tak samo) |

Gdy zależność jest niedostępna, odpowiadające jej nazwy narzędzi pozostają widoczne jako zaślepki **UNAVAILABLE**. Wywołanie którejkolwiek z nich zwraca błąd wyjaśniający, jak uruchomić demona lub zaindeksować bazę wiedzy. Brakujące dane nie są prezentowane jako pomyślny pusty wynik.

## Narzędzia bazy wiedzy {#kb-tools}

| Narzędzie | Przeznaczenie |
| --------- | ------------- |
| `kb.query` | Hybrydowe wyszukiwanie semantyczne i pełnotekstowe w wiedzy o kodzie. Pytania otwarte. |
| `kb.get_api` | Powierzchnia API klasy / interfejsu / typu — sygnatury, dekoratory, składowe, dziedziczenie |
| `kb.get_module` | Informacje o module: przegląd, specyfikacje, zależności, moduły zależne, pułapki |
| `kb.repo_map` | Skompresowana mapa architektury (2–5 tys. tokenów). **Zacznij tutaj, aby się zorientować.** |
| `kb.get_pattern` | Jeden nazwany wzorzec deweloperski wraz z kodem |
| `kb.list_patterns` | Wszystkie dostępne wzorce |
| `kb.get_gotchas` | Znane pułapki i krytyczne ostrzeżenia (niezbędne przed modyfikacją nieznanego kodu) |
| `kb.search_symbols` | Wyszukiwanie klas / interfejsów / typów po nazwie lub rodzaju |
| `kb.dependencies` | Graf zależności modułu — od czego zależy i co zależy od niego |
| `kb.index` | Wyzwolenie (przyrostowego lub pełnego) ponownego indeksowania z poziomu agenta |
| `kb.status` | Stan indeksu, liczba wpisów, znacznik czasu ostatniego indeksowania |

Agenci zazwyczaj zaczynają od `kb.repo_map` (orientacja), następnie używają
`kb.query` (wyszukanie), a potem `kb.get_api` (weryfikacja sygnatury) przed
wprowadzeniem zmian.

## Narzędzia zarządzania — aplikacje {#management-tools--apps}

| Narzędzie | Efekt |
| --------- | ----- |
| `apps.list` | Spis zarządzanych aplikacji |
| `apps.start` | Uruchomienie aplikacji po nazwie |
| `apps.stop` | Zatrzymanie aplikacji (łagodne + opcjonalne wymuszenie) |
| `apps.restart` | Zatrzymanie + uruchomienie |
| `apps.status` | Przegląd całego demona |
| `apps.logs` | Śledzenie końcówki logów (liczba linii + poziom + grep) |
| `apps.scale` | Zmiana rozmiaru jawnej puli `process` w `name` do `count` instancji do czasu restartu |
| `apps.inspect` | Głęboka diagnostyka aplikacji |

`apps.scale` wymaga wszystkich trzech pól: `name`, `process` oraz dodatniej liczby całkowitej
`count`. Zmienia ono wyłącznie istniejącą zadeklarowaną pulę; klasyczne aplikacje oraz
singletony odrzucają tę operację. Zwrócone pole `ProcessInfoDto.processes` zawiera zaobserwowany rozmiar wybranej
puli. Konfiguracja pozostaje bez zmian, restart przywraca jej
początkowy rozmiar, a automatyczne skalowanie może go później skorygować. Bieżący
właściciel musi obsługiwać `processPoolResize@1`; aktualizacja samego backendu nie aktualizuje
tego właściciela. Jeśli wynik RPC jest nieznany, sprawdź proces przed ponowieniem próby.

## Narzędzia zarządzania — infrastruktura {#management-tools--infra}

| Narzędzie | Efekt |
| --------- | ----- |
| `infra.status` | Pełny stan infrastruktury: kontenery, obrazy, porty, kondycja |
| `infra.containers` | Spis zarządzanych kontenerów |
| `infra.connection` | Rozwiązany host / port / poświadczenia dla usługi logicznej |
| `infra.start` / `infra.stop` | Uruchomienie lub zatrzymanie wybranego kontenera z puli zarządzanej |
| `infra.logs` | Śledzenie końcówki logów jednego kontenera |
| `infra.log_stats` | Liczniki pozyskiwania logów (zapisane, odrzucone, zbuforowane) |

> Nie ma narzędzi `infra.psql` ani `infra.redis`. Oba były tu wymienione
> i oba wywoływały nieistniejące RPC; nie istnieje usługa, która
> wykonuje dowolne zapytanie SQL ani polecenie Redis, a dodanie
> takiej usługi dostępnej dla każdego, z kim rozmawia agent, to decyzja
> operatora, a nie luka do załatania. Użyj `omnitron infra psql` na
> hoście, gdzie promień rażenia ogranicza się do osoby wpisującej polecenie.
>
> Prowizjonowanie (`infra.up` / `infra.down`) również działa wyłącznie w CLI:
> uruchamia i zatrzymuje kontenery dla całego stosu, czego nie należy
> domyślnie oddawać w ręce agenta.

## Narzędzia zarządzania — monitoring {#management-tools--monitoring}

| Narzędzie | Efekt |
| --------- | ----- |
| `monitoring.snapshot` | Ograniczone metryki, podsumowanie alertów i dowody utraty danych przy pozyskiwaniu; częściowe źródła są jawne |
| `metrics.series` | Jawne nazwy aplikacji/metryk oraz ograniczony przedział historyczny |
| `alerts.active` | Odczyt do 100 aktywnych alertów bez ich potwierdzania |
| `health.check` | Aktywne sondy dla jednej aplikacji lub całej platformy, gdy `app` zostanie pominięte |
| `metrics.get` | Zagregowana migawka metryk |
| `metrics.app` | Metryki dla pojedynczej aplikacji |
| `logs.query` | Zapisane logi. Filtr pełnotekstowy to `search`; stronicowanie za pomocą `limit` / `offset` |
| `logs.tail` | Najnowsze wpisy od najstarszego — odpytuj okresowo dla trybu niemal rzeczywistego |
| `logs.stats` | Dokładne liczby zapisanych rekordów; może skanować duże archiwum, więc unikaj częstego odpytywania |

## Narzędzia zarządzania — płaszczyzna sterowania {#management-tools--control-plane}

| Narzędzie | Efekt |
| --------- | ----- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Cykl życia stosu |
| `project.list` / `project.scan` / `project.apps` | Rejestr projektów |
| `secret.list` / `secret.get` / `secret.set` | Zarządzanie sekretami |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Kopie zapasowe baz danych |
| `deploy.history` | Zachowane starsze rekordy operacji aplikacji; wdrażaj poprzez `stack.start` z jawnym `release` |
| `fleet.status` / `fleet.summary` | Węzły floty i ich liczebność |
| `k8s.pods` / `k8s.scale` | Pody Kubernetes + skalowanie |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Automatyzacja Xec dla administratora; `pipeline.run` i `pipeline.prepare` wymagają `expectedRevision` z przejrzanej definicji |

Celowo nie są udostępniane: `stack.create` (tworzenie stosu odbywa się przez
`omnitron stack create`, a błąd w tym miejscu pozostawia niespójną
infrastrukturę), `deploy.build`, `cluster.status`,
`fleet.health` oraz oba narzędzia `webapp.*` — konsola jest
zarządzana przez polecenie CLI uruchamiające Docker lokalnie, bez żadnej
usługi pod spodem.

Jako bieżącego katalogu używaj odpowiedzi zarejestrowanej metody `tools/list`. Zależy ona od usług demona i bazy wiedzy dostępnych dla tego procesu. Typowane procedury obsługi wywołują istniejące metody RPC, zamiast zakładać, że każde polecenie CLI ma punkt końcowy usługi.

Zobacz [ograniczone dowody monitoringu](./observability.md#bounded-queries-and-agent-evidence) oraz [automatyzację Xec](./automation.md), aby poznać limity, uprawnienia i zachowanie przy anulowaniu.

## Cykl życia indeksu bazy wiedzy {#kb-index-lifecycle}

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
- **Pułapki** — znane problemy i haczyki dla poszczególnych modułów
- **Dokumentacja** — rozbudowane dokumenty Markdown indeksowane obok symboli

Wyszukiwanie hybrydowe łączy:
- Pełnotekstowe BM25 na nazwach i dokumentach
- Osadzenia semantyczne (gdy są dostępne) dla zapytań w stylu „pytań otwartych”

Oba indeksy aktualizują się podczas wykonania `omnitron kb index`.

## Strategia indeksowania dla monorepo {#indexing-strategy-for-a-monorepo}

Ponowne indeksowanie jest domyślnie przyrostowe (buforowane przez manifest), więc
zwykłe `omnitron kb index` po serii zmian jest tanie — podepnij
je do hooka pre-commit albo uruchamiaj ręcznie po zmianie
powierzchni publicznych. Dla odczytów w CI / na produkcji:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Pełne ponowne indeksowanie jest idempotentne i ograniczone czasowo — zazwyczaj trwa kilka minut
nawet w dużych bazach kodu.

Zmienna środowiskowa `OMNITRON_ROOT` wskazuje indeksowany katalog główny (domyślnie `cwd`).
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
obiekt lub łańcuch znaków — `McpBridge` serializuje go przez `JSON.stringify` i opakowuje
w kopertę `{ content: [...] }`; nie buduj tej koperty
samodzielnie, bo zduplikujesz kodowanie.

Pole `description` jest tym, **co agent czyta, aby zdecydować,
czy wywołać narzędzie**. Zadbaj o to, aby było konkretne.

## Dobre praktyki dla narzędzi wywoływanych przez agenta {#best-practices-for-agent-callable-tools}

- **Operacje atomowe.** Jedno narzędzie, jeden rezultat — nie łącz
  „deploy + scale + restart” w jednym narzędziu.
- **Idempotentność tam, gdzie to możliwe.** Agenci ponawiają próby przy przejściowych
  błędach; nieidempotentne narzędzia powodują błędy podwójnego wykonania.
- **Ścisłe schematy wejściowe.** Schemat JSON z ograniczeniami `required` oraz
  `enum` — zawęża możliwe tryby awarii agenta.
- **Opisowe błędy.** Gdy narzędzie zawiedzie, zwróć czytelny
  komunikat, aby agent mógł naprawić błąd (np. „App not found.
  Available: api, worker, scheduler.”).
- **Wzorzec odczyt-przed-zapisem.** Udostępniaj `list` / `status` dla
  każdej akcji mutującej — agenci najpierw sprawdzają stan, zanim zadziałają.
- **Ograniczaj groźne skutki uboczne.** Narzędzia, które modyfikują lub nadpisują
  trwałe dane (`backup.restore`, `stack.stop`), powinny wymagać
  jawnych flag potwierdzenia albo zweryfikowanych skrótów.

## Model uwierzytelniania {#auth-model}

Serwer MCP **dziedziczy zaufanie lokalnego gniazda Unix**. Polecenie
`kb mcp` nie przyjmuje flag połączenia — zawsze buduje
klienta lokalnego demona (`createDaemonClient()`), który komunikuje się z
`~/.omnitron/daemon.sock`. Jeśli proces agenta ma dostęp do tego
gniazda, działa z uprawnieniami administratora (ten sam model co CLI). Inny
proces uruchomiony jako inny użytkownik systemu operacyjnego → inny demon →
inny zakres uprawnień.

> **Obecnie nie ma zdalnego transportu MCP ani transportu po TCP.** `kb mcp` nie ma
> opcji `--daemon-url` ani `--token`; serwer nie może wskazywać na
> zdalnego demona. Aby sterować zdalnym hostem, uruchom serwer MCP **na
> tym hoście** (przez sesję SSH lub wewnątrz jego kontenera), tak aby
> docierał tam do lokalnego gniazda, i odpowiednio ogranicz uprawnienia agenta na poziomie
> systemu operacyjnego.

Dopasuj uprawnienia agenta do jego oczekiwanego zakresu działania. Ponieważ dostęp do lokalnego gniazda
oznacza w praktyce pełne uprawnienia administratora, najsilniejszą kontrolą jest to, *gdzie*
uruchamiasz serwer MCP i do demona *którego* hosta może on dotrzeć.

## Typowe przepływy pracy agentów {#common-agent-workflows}

### „Co robi X?” {#what-does-x-do}

1. `kb.repo_map` → orientacja
2. `kb.query "X"` → wyszukanie powiązanych wpisów
3. `kb.get_api "X"` lub `kb.get_module "X"` → szczegóły
4. Agent odpowiada na podstawie wyników

### „Czy platforma działa prawidłowo?” {#is-the-platform-healthy}

1. `apps.status` → przegląd demona
2. `health.check` → zbiorczy stan zdrowia
3. `metrics.get` → agregat zużycia CPU i pamięci
4. `apps.logs` → filtrowanie ostatnich błędów
5. Agent przygotowuje podsumowanie

### „Napraw to nieudane wdrożenie” {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (oraz `stack.status` dla bieżącego stanu stosu) → co zawiodło
2. `apps.logs <appName> --level error --grep deploy` → kontekst
3. `kb.get_gotchas <appName>` → znane problemy
4. `apps.inspect <appName>` → bieżący stan
5. Agent proponuje poprawkę; operator zatwierdza

### „Utwórz szkielet nowej aplikacji” {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → kanoniczny szkielet
2. `kb.get_module "<related-app>"` → podobny przykład
3. Agent generuje pliki; operator dokonuje przeglądu

## Koszt i opóźnienia {#cost-and-latency}

- **Wywołania narzędzi** do demona są praktycznie bezkosztowe (RPC
  przez gniazdo Unix).
- **Zapytania do KB** z wyszukiwaniem semantycznym ładują modele osadzeń —
  zimny start dodaje 1–2 s; kolejne zapytania trwają poniżej sekundy.
- **Sam serwer MCP** jest lekki (~50–100 MB pamięci rezydentnej).

Uruchamiaj go jako długotrwały proces towarzyszący sesji agenta;
restartowanie przy każdym prompcie wprowadza zauważalne opóźnienie.

## Antywzorce {#anti-patterns}

- **Bezwiedne uruchamianie serwera MCP obok gniazda demona produkcyjnego.**
  Dostęp przez gniazdo lokalne ma uprawnienia administratora — utrzymuj
  serwer na hostach deweloperskich lub stagingowych albo zabezpieczaj narzędzia
  destrukcyjne potwierdzeniem operatora, ponieważ powierzchnia MCP nie obsługuje
  obecnie ograniczania ról na poziomie tokenu.
- **Pomijanie `kb index`** w CI przed przeglądem kodu opartym na MCP.
  Nieaktualna baza wiedzy sprawia, że agenci mylą się z pełnym przekonaniem.
- **Narzędzia wykonujące wiele akcji atomowo.** Agent nie może
  ponowić częściowo udanych operacji; demon kończy z
  częściowo zastosowanym stanem.
- **Narzędzia wprowadzające zmiany bez uprzedniego wyświetlenia listy.** Agenci działają
  lepiej, gdy mogą zobaczyć bieżący stan przed podjęciem działania.
- **Ogólne narzędzia typu „execute SQL” / „run command”.** Szeroki zasięg
  oddziaływania, trudny audyt, trudne poprawne użycie przez agenta.
  Wygrywają wąskie narzędzia dziedzinowe.

## Zobacz też {#see-also}

- [CLI / Baza wiedzy](./cli.md#knowledge-base-mcp)
- [Konfiguracja](./configuration.md) — konfiguracja demona
- [Demon / Przepływ uwierzytelniania](./daemon.md#auth-flow) — lokalny model zaufania oparty na gnieździe Unix
- [Dobre praktyki](./best-practices.md)
