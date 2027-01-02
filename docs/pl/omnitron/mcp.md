---
sidebar_position: 15
id: "pl/omnitron/mcp"
slug: "/pl/docs/omnitron/mcp"
title: "MCP + baza wiedzy"
description: "Integracja agentów AI przez Model Context Protocol — baza wiedzy (kb) i narzędzia zarządzające."
locale: "pl"
canonicalId: "omnitron/mcp"
canonicalSha256: "5171d08a67d3d47d"
---

# MCP + baza wiedzy {#mcp-knowledge-base}

Omnitron udostępnia serwer Model Context Protocol, który eksponuje
agentom AI (Claude, asystentom IDE, botom CI, agentom do przeglądu
kodu) **dwie warstwy**:

1. **Bazę wiedzy** — wyszukiwanie semantyczne i pełnotekstowe
   w całej bazie kodu oraz ustrukturyzowany dostęp do interfejsów
   API, modułów, wzorców i pułapek.
2. **Warstwę zarządzania** — aplikacje, infrastrukturę, monitoring,
   sekrety, kopie zapasowe, wdrożenia i potoki poprzez
   zaimplementowany katalog narzędzi MCP. Operacje przeznaczone
   wyłącznie dla CLI pozostają dostępne tylko z poziomu CLI.

Zweryfikowano względem `apps/omnitron/src/mcp/` oraz
`apps/omnitron/src/commands/kb.ts`.

Obecny serwer zarządzający działający na stdio łączy się przez administracyjne gniazdo Unix właściciela demona. Nadaje się wyłącznie dla zaufanego lokalnego hosta agenta. Filtrowanie widocznych narzędzi po stronie takiego hosta nie stanowi delegacji po stronie serwera. Przed osadzeniem agenta w wieloużytkownikowej Konsoli zapoznaj się z dokumentem [Agenci i operacje delegowane](./agents.md).

## Uruchamianie serwera {#starting-the-server}

```bash
omnitron kb mcp
```

To wszystko. Serwer działa na stdio (format komunikacji MCP)
i pozostaje uruchomiony do momentu zamknięcia strumienia przez
klienta. Konfiguracja hosta agenta zazwyczaj definiuje go
w następujący sposób:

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

Dwie warstwy, rejestrowane warunkowo w zależności od tego, co jest dostępne:

| Grupa narzędzi | Wymaga | Gdy niedostępne |
| -------------- | ------ | --------------- |
| `kb.*` | Zaindeksowanej bazy wiedzy (`omnitron kb index`) | „Najpierw uruchom `omnitron kb index`” |
| `apps.*` | Działającego demona | „Uruchom `omnitron up`, aby uruchomić demona” |
| `infra.*` | Działającego demona | (tak samo) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Działającego demona | (tak samo) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Działającego demona | (tak samo) |

Gdy zależność jest niedostępna, odpowiadające jej nazwy narzędzi pozostają widoczne jako zaślepki **UNAVAILABLE**. Wywołanie takiego narzędzia zwraca błąd z wyjaśnieniem, jak uruchomić demona lub zaindeksować bazę wiedzy. Brakujące dane nie są prezentowane jako pomyślny, pusty wynik.

## Narzędzia KB {#kb-tools}

| Narzędzie | Przeznaczenie |
| --------- | ------------- |
| `kb.query` | Hybrydowe wyszukiwanie semantyczne i pełnotekstowe w wiedzy o kodzie. Pytania otwarte. |
| `kb.get_api` | Powierzchnia API klasy / interfejsu / typu — sygnatury, dekoratory, składowe, dziedziczenie |
| `kb.get_module` | Informacje o module: przegląd, specyfikacje, zależności, moduły zależne, pułapki |
| `kb.repo_map` | Skompresowana mapa architektury (2–5K tokenów). **Zacznij tutaj, aby zorientować się w projekcie.** |
| `kb.get_pattern` | Jeden nazwany wzorzec programistyczny wraz z kodem |
| `kb.list_patterns` | Wszystkie dostępne wzorce |
| `kb.get_gotchas` | Znane pułapki i krytyczne ostrzeżenia (niezbędne przed modyfikacją nieznanego kodu) |
| `kb.search_symbols` | Wyszukiwanie klas / interfejsów / typów według nazwy lub rodzaju |
| `kb.dependencies` | Graf zależności modułu — zależności wychodzące i przychodzące |
| `kb.index` | Wyzwolenie (przyrostowego lub pełnego) ponownego indeksowania z poziomu agenta |
| `kb.status` | Stan indeksu i liczba wpisów |

Agenci zazwyczaj zaczynają od `kb.repo_map` (orientacja),
następnie używają `kb.query` (wyszukiwanie), a przed wprowadzeniem
zmian sięgają po `kb.get_api` (weryfikacja sygnatury).

## Narzędzia zarządzające — apps {#management-tools--apps}

| Narzędzie | Efekt |
| --------- | ----- |
| `apps.list` | Wykaz zarządzanych aplikacji |
| `apps.start` | Uruchomienie aplikacji po nazwie |
| `apps.stop` | Zatrzymanie aplikacji (łagodne + opcjonalne wymuszenie) |
| `apps.restart` | Zatrzymanie + uruchomienie |
| `apps.status` | Przegląd w skali całego demona |
| `apps.logs` | Śledzenie końcówki logów (liczba linii + poziom + grep) |
| `apps.scale` | Zmiana rozmiaru jawnej puli `process` w `name` na `count` instancji do czasu restartu |
| `apps.inspect` | Szczegółowa diagnostyka aplikacji |

`apps.scale` wymaga wszystkich trzech pól: `name`, `process` oraz dodatniej
liczby całkowitej `count`. Zmienia ono wyłącznie istniejącą zadeklarowaną pulę;
aplikacje klasyczne i singletony odrzucają tę operację. Zwracane pole
`ProcessInfoDto.processes` zawiera zaobserwowany rozmiar wybranej puli.
Konfiguracja pozostaje niezmieniona, restart przywraca jej rozmiar początkowy,
a automatyczne skalowanie może ją następnie skorygować. Bieżący właściciel
musi obsługiwać `processPoolResize@1`; aktualizacja samego backendu nie
aktualizuje tego właściciela. Jeśli wynik wywołania RPC jest nieznany, sprawdź
stan procesu przed ponowieniem próby.

## Narzędzia zarządzające — infra {#management-tools--infra}

| Narzędzie | Efekt |
| --------- | ----- |
| `infra.status` | Pełny stan infrastruktury: kontenery, obrazy, porty, kondycja |
| `infra.containers` | Wykaz zarządzanych kontenerów |
| `infra.connection` | Rozwiązany host / port / dane uwierzytelniające dla usługi logicznej |
| `infra.start` / `infra.stop` | Uruchomienie lub zatrzymanie pojedynczego kontenera zarządzanego |
| `infra.logs` | Śledzenie końcówki logów jednego kontenera |
| `infra.log_stats` | Liczniki pozyskiwania logów (zapisane, odrzucone, zbuforowane) |

> Nie ma narzędzi `infra.psql` ani `infra.redis`. Oba były tu
> wcześniej wymienione i oba wywoływały nieistniejące procedury
> RPC; nie istnieje usługa wykonująca dowolne zapytanie SQL ani
> polecenie Redis, a udostępnienie takiej usługi każdemu, z kim
> komunikuje się agent, to decyzja dla operatora, a nie luka do
> uzupełnienia. Użyj `omnitron infra psql` bezpośrednio na hoście,
> gdzie promień rażenia ogranicza się do osoby wpisującej polecenie.
>
> Prowizjonowanie (`infra.up` / `infra.down`) również jest
> dostępne wyłącznie w CLI: uruchamia i zatrzymuje kontenery dla
> całego stosu, czego nie należy domyślnie oddawać w ręce agenta.

## Narzędzia zarządzające — monitoring {#management-tools--monitoring}

| Narzędzie | Efekt |
| --------- | ----- |
| `monitoring.snapshot` | Ograniczone metryki, podsumowanie alertów oraz dowody utraty danych przy pozyskiwaniu; źródła częściowe są jawnie oznaczane |
| `metrics.series` | Jawne nazwy aplikacji/metryk oraz ograniczone okno historyczne |
| `alerts.active` | Odczyt do 100 aktywnych alertów bez ich potwierdzania |
| `health.check` | Aktywne sondy dla jednej aplikacji lub dla całej platformy przy pominięciu `app` |
| `metrics.get` | Zagregowana migawka metryk |
| `metrics.app` | Metryki dla konkretnej aplikacji |
| `logs.query` | Zapisane logi. Filtrem pełnotekstowym jest `search`; stronicowanie przez `limit` / `offset` |
| `logs.tail` | Najnowsze wpisy w kolejności od najstarszego — odpytuj cyklicznie, aby uzyskać widok zbliżony do czasu rzeczywistego |
| `logs.stats` | Dokładne liczby zapisanych rekordów; może skanować duże archiwum, więc unikaj częstego odpytywania |

## Narzędzia zarządzające — warstwa sterowania {#management-tools--control-plane}

| Narzędzie | Efekt |
| --------- | ----- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Cykl życia stosu |
| `project.list` / `project.scan` / `project.apps` | Rejestr projektów |
| `secret.list` / `secret.get` / `secret.set` | Zarządzanie sekretami |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Kopie zapasowe baz danych |
| `deploy.history` | Zachowane starsze rekordy operacji na aplikacjach; wdrażaj przez `stack.start` z jawnym `release` |
| `fleet.status` / `fleet.summary` | Węzły floty i podsumowania liczbowe |
| `k8s.pods` / `k8s.scale` | Pody Kubernetes + skalowanie |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Automatyzacja Xec dla administratora; `pipeline.run` i `pipeline.prepare` wymagają `expectedRevision` z przejrzanej definicji |

Celowo nieudostępniane narzędzia: `stack.create` (tworzenie stosu
odbywa się przez `omnitron stack create`, a błąd w tym miejscu
osieroca infrastrukturę), `deploy.build`, `cluster.status`,
`fleet.health` oraz dwa narzędzia `webapp.*` — konsolą zarządza
polecenie CLI uruchamiające Docker lokalnie, bez żadnej usługi
po drugiej stronie.

Jako aktualnego katalogu używaj odpowiedzi zarejestrowanej metody `tools/list`. Zależy ona od usług demona i KB dostępnych dla tego procesu. Typowane procedury obsługi wywołują istniejące metody RPC, zamiast zakładać, że każde polecenie CLI ma odpowiedni punkt końcowy usługi.

Limity, uprawnienia oraz zachowanie anulowania opisano w dokumentach [ograniczone dowody monitoringu](./observability.md#bounded-queries-and-agent-evidence) oraz [automatyzacja Xec](./automation.md).

## Cykl życia indeksu KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

Indeks znajduje się w `~/.omnitron/kb.db` (SurrealKV). Schemat:

- **Symbols** — klasy, interfejsy, typy, funkcje, wyliczenia
- **Modules** — pakiety z przeglądem, zależnościami i pułapkami
- **Patterns** — kanoniczne receptury programistyczne
- **Gotchas** — znane pułapki dla poszczególnych modułów
- **Docs** — rozbudowana dokumentacja Markdown indeksowana obok symboli

Wyszukiwanie hybrydowe łączy:
- Pełnotekstowy indeks BM25 na nazwach i dokumentacji
- Embeddingi semantyczne (gdy są dostępne) na potrzeby zapytań
  w stylu „pytań otwartych”

Oba indeksy aktualizują się podczas wykonania `omnitron kb index`.

## Strategia indeksowania dla monorepo {#indexing-strategy-for-a-monorepo}

Ponowne indeksowanie jest domyślnie przyrostowe (buforowane przez
manifest), więc zwykłe `omnitron kb index` po serii zmian jest
tanie — podepnij je pod hook pre-commit lub uruchamiaj ręcznie po
zmianie publicznych powierzchni API. Dla odczytów w CI / produkcji:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Pełne ponowne indeksowanie jest idempotentne i ograniczone
czasowo — nawet w dużych bazach kodu trwa zazwyczaj kilka minut.

Zmienna środowiskowa `OMNITRON_ROOT` wybiera indeksowany katalog
główny (domyślnie `cwd`). Przydaje się to przy uruchamianiu
serwera MCP spoza katalogu projektu.

## Tworzenie narzędzi (rozszerzanie MCP) {#tool-authoring-extend-mcp}

Narzędzia znajdują się w `apps/omnitron/src/mcp/tool-groups/`.
Każda grupa eksportuje fabrykę:

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { DaemonClient } from '../../daemon/daemon-client.js';
import type { IMcpToolDef } from '../types.js';

interface IMyService {
  someMethod(input: { target: string }): Promise<unknown>;
}

export function createMyTools(client: DaemonClient): IMcpToolDef[] {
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
      const svc = await client.service<IMyService>('OmnitronMyService');
      return svc.someMethod({ target: String(target) });
    },
  }];
}
```

Zarejestruj ją w poleceniu `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

Interfejs definicji narzędzia to `IMcpToolDef` (w
`apps/omnitron/src/mcp/types.ts`). Fabryki grup narzędzi demona
(`createAppsTools`, `createInfraTools`, `createMonitoringTools`,
`createManagementTools`) przyjmują typowanego klienta `DaemonClient`
i rozwiązują docelowe usługi RPC przez `await client.service<T>(serviceName)`
(jedynie `createKbTools` przyjmuje luźno typowany obiekt `kbService: any`).
Procedury obsługi zwracają surowy obiekt lub ciąg znaków —
`McpBridge` serializuje go przez `JSON.stringify` i opakowuje
w kopertę `{ content: [...] }`; nie buduj tej koperty
samodzielnie, bo doprowadzisz do podwójnego zakodowania.

Pole `description` to **tekst, który agent czyta, aby zdecydować,
czy wywołać narzędzie**. Zadbaj o jego precyzję.

## Dobre praktyki dla narzędzi wywoływanych przez agenta {#best-practices-for-agent-callable-tools}

- **Operacje atomowe.** Jedno narzędzie, jeden rezultat — nie łącz
  operacji typu „wdróż + przeskaluj + zrestartuj” w jednym narzędziu.
- **Idempotentność tam, gdzie to możliwe.** Agenci ponawiają próby
  przy przejściowych błędach; nieidempotentne narzędzia powodują
  błędy wielokrotnego wykonania.
- **Ścisłe schematy wejściowe.** Schemat JSON z ograniczeniami
  `required` i `enum` — zawęża możliwe tryby błędów agenta.
- **Opisowe komunikaty błędów.** Gdy narzędzie zawiedzie, zwróć
  jasny komunikat pozwalający agentowi naprawić błąd (np. „Nie
  znaleziono aplikacji. Dostępne: api, worker, scheduler.”).
- **Wzorzec odczyt-przed-zapisem.** Udostępniaj `list` / `status`
  dla każdej operacji modyfikującej — agenci sprawdzają stan przed
  działaniem.
- **Ograniczanie groźnych skutków ubocznych.** Narzędzia
  modyfikujące lub nadpisujące trwałe dane (`backup.restore`,
  `stack.stop`) powinny wymagać jawnych flag potwierdzenia lub
  zweryfikowanych skrótów (digest).

## Model uwierzytelniania {#auth-model}

Serwer MCP **dziedziczy zaufanie lokalnego gniazda Unix**.
Polecenie `kb mcp` nie przyjmuje żadnych flag połączeniowych —
zawsze tworzy lokalnego klienta demona (`createDaemonClient()`),
który komunikuje się z `~/.omnitron/daemon.sock`. Jeśli proces
agenta ma dostęp do tego gniazda, działa z uprawnieniami
administratora (taki sam model jak w CLI). Inny proces uruchomiony
jako inny użytkownik systemu OS → inny demon → inny zakres
uprawnień.

> **Obecnie nie istnieje zdalny transport MCP po TCP.**
> `kb mcp` nie ma opcji `--daemon-url` ani `--token`; serwer nie
> może wskazywać na zdalnego demona. Aby sterować zdalnym hostem,
> uruchom serwer MCP **bezpośrednio na tym hoście** (przez sesję
> SSH lub wewnątrz jego kontenera), tak aby łączył się tam
> z lokalnym gniazdem, i odpowiednio ogranicz uprawnienia agenta
> na poziomie systemu operacyjnego.

Dopasuj możliwości agenta do oczekiwanego zakresu działania.
Ponieważ dostęp do lokalnego gniazda oznacza w praktyce uprawnienia
administratora, najsilniejszą kontrolą jest to, *gdzie* uruchamiasz
serwer MCP i do demona *którego* hosta może on dotrzeć.

## Typowe przepływy pracy agentów {#common-agent-workflows}

### „Co robi X?” {#what-does-x-do}

1. `kb.repo_map` → orientacja w strukturze
2. `kb.query "X"` → wyszukanie powiązanych wpisów
3. `kb.get_api "X"` lub `kb.get_module "X"` → szczegóły
4. Agent odpowiada na podstawie wyników

### „Czy platforma działa poprawnie?” {#is-the-platform-healthy}

1. `apps.status` → przegląd stanu demona
2. `health.check` → złożona kontrola stanu zdrowia
3. `metrics.get` → zagregowane metryki CPU i pamięci
4. `apps.logs` → filtrowanie ostatnich błędów
5. Agent przygotowuje podsumowanie

### „Napraw to nieudane wdrożenie” {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (oraz `stack.status` dla bieżącego stanu stosu) → co zawiodło
2. `apps.logs <appName> --level error --grep deploy` → kontekst
3. `kb.get_gotchas <appName>` → znane problemy
4. `apps.inspect <appName>` → aktualny stan działania
5. Agent proponuje poprawkę; operator zatwierdza

### „Utwórz szkielet nowej aplikacji” {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → kanoniczny szkielet
2. `kb.get_module "<related-app>"` → podobny przykład
3. Agent generuje pliki; operator przeprowadza przegląd

## Koszt i opóźnienia {#cost-and-latency}

- **Wywołania narzędzi** kierowane do demona są praktycznie bezkosztowe (RPC
  przez gniazdo Unix).
- **Zapytania do bazy wiedzy** z wyszukiwaniem semantycznym ładują modele
  embeddingów — zimny start dodaje 1–2 s; kolejne zapytania trwają poniżej sekundy.
- **Sam serwer MCP** jest lekki (~50–100 MB pamięci rezydentnej).

Uruchamiaj go jako długotrwały proces towarzyszący sesji agenta;
ponowne uruchamianie przy każdym prompcie wprowadza zauważalne opóźnienia.

## Antywzorce {#anti-patterns}

- **Bezrefleksyjne uruchamianie serwera MCP obok gniazda demona produkcyjnego.**
  Dostęp przez lokalne gniazdo ma uprawnienia administracyjne — utrzymuj
  serwer na hostach deweloperskich lub stagingowych albo zabezpiecz destrukcyjne
  narzędzia wymogiem potwierdzenia przez operatora, ponieważ obecnie powierzchnia
  MCP nie obsługuje ograniczania ról na poziomie tokena.
- **Pomijanie `kb index`** w CI przed przeglądem kodu opartym na MCP.
  Nieaktualna baza wiedzy sprawia, że agenci mylą się z pełnym przekonaniem.
- **Narzędzia wykonujące wiele operacji atomowo.** Agent nie może
  ponowić częściowo udanych kroków; demon zostaje w stanie połowicznie
  zastosowanych zmian.
- **Narzędzia modyfikujące stan bez uprzedniego wylistowania zasobów.** Agenci
  działają lepiej, gdy przed podjęciem akcji widzą bieżący stan.
- **Ogólne narzędzia typu „wykonaj SQL” / „uruchom polecenie”.** Duży zasięg
  skutków ubocznych, trudny audyt i kłopotliwe poprawne użycie przez agenta.
  Wąskie narzędzia domenowe sprawdzają się znacznie lepiej.

## Zobacz także {#see-also}

- [CLI / Baza wiedzy](./cli.md#knowledge-base-mcp)
- [Konfiguracja](./configuration.md) — konfiguracja demona
- [Demon / Przepływ uwierzytelniania](./daemon.md#auth-flow) — lokalny model zaufania oparty na gnieździe Unix
- [Dobre praktyki](./best-practices.md)
