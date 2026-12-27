---
id: "pl/omnitron/flows"
slug: "/pl/docs/omnitron/flows"
title: "Przepływy zdarzeń"
description: "Obserwuj hosta, modeluj decyzje i wysyłaj powiadomienia, zweryfikowane zadania konserwacyjne lub zlecenia dla członka Studio."
locale: "pl"
canonicalId: "omnitron/flows"
canonicalSha256: "92261f111f655c4a"
---

# Przepływy zdarzeń {#event-flows}

Przepływ zamienia obserwację w decyzję na kontrolerze będącym właścicielem przestrzeni roboczej. Administrator może go narysować w sekcji **Przepływy**. Lider zespołu Studio może zaproponować ten sam graf w pokoju zespołowym. Oba otwierają się w tym samym edytorze, z tym samym katalogiem komponentów, walidatorem oraz podglądem przykładowych zdarzeń.

:::info{title="Dostępność"}
Wersja Omnitron 0.4.15 zawiera edytor oraz środowisko uruchomieniowe kontrolera. Przetestuj poniższy monitor dysku za pomocą przykładowego zdarzenia przed jego aktywacją na hoście.
:::

Publiczny punkt wejścia `@omnitron-dev/omnitron/flows` udostępnia typy grafu, walidację, rejestr oraz ewaluator podglądu używane przez edytor. Podgląd oblicza odwiedzone węzły oraz proponowane efekty. Aktywacja upoważnia kontroler do ich dostarczenia. [Indeks API](../reference/api-index.mdx)

## Tworzenie monitora miejsca na dysku {#disk-space}

Zacznij od szablonu monitorowania miejsca na dysku. Wybierz wolumin na kontrolerze, ustaw interwał i wprowadź dolny próg oraz wyższy próg odzyskania. Domyślne wyjścia rejestrują lokalne powiadomienie, gdy kończy się miejsce, oraz kolejne po odzyskaniu przestrzeni.

Poniższy zarejestrowany przykład przechodzi w stan niskiego poziomu poniżej 10 GiB i wraca do normy przy 12 GiB. Przechodź przez kolejne obserwacje, aby zobaczyć, kiedy należy podjąć akcję. Próbki zostały ocenione przez silnik przepływów Omnitron.

<DiskFlowTrace hydrate="visible" locale="pl" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Wybierz źródło, wprowadź przykładowe zdarzenie i sprawdź podświetlone połączenia. Podgląd zawiera listę danych oraz efektów, które dotarłyby do każdego miejsca docelowego. Zapisz szkic, sprawdź docelową przestrzeń roboczą i aktywuj jej zweryfikowaną rewizję. Kontroler zapisuje kolejne obserwacje i dostarczenia w swojej lokalnej historii. Operator projektu może podejrzeć propozycję zespołu i użyć opcji **Prześlij do przeglądu administratora**, aby udostępnić jej definicję administratorom tego kontrolera. Projekt oraz stos określają, gdzie pojawi się szkic i do jakich akcji może się odwoływać. Operator otrzymuje potwierdzenie dla tej rewizji. Prywatny pokój, konwersacje z dostawcami oraz konektory pozostają przy zespole. Administrator otwiera przesłany szkic w docelowej przestrzeni roboczej i weryfikuje go przed aktywacją.

## Wybór akcji {#actions}

| Komponent | Rezultat |
| --- | --- |
| Powiadomienie lokalne | Rejestruje powiadomienie widoczne dla operatora w przestrzeni roboczej przepływu. |
| Przypisz zadanie Studio | Wysyła skonfigurowane zadanie do konkretnego zespołu i jego członka. Dostarczenie identyfikuje wynikową turę. |
| Poproś o przegląd potoku | Przygotowuje wybraną rewizję potoku do inspekcji przez administratora. |
| Uruchom zatwierdzony potok wydania | Uruchamia przypięty potok konserwacyjny projektu za pomocą ograniczonych lokalnych kroków wydania. Odczyty z dysku i przychodzące komunikaty nigdy nie stają się parametrami poleceń. |

Aby zautomatyzować czyszczenie, najpierw opublikuj i zakwalifikuj zadanie konserwacyjne projektu, które wie, jakich danych jest właścicielem. Powiąż jego lokalny potok wydania i rewizję z gałęzią niskiego poziomu. Drugi sygnał w tym samym przedziale małej ilości miejsca utrzymuje incydent jako otwarty. Kolejne czyszczenie staje się kwalifikowane dopiero po odzyskaniu przestrzeni i ponownym spadku. Administrator może wstrzymać przepływ i sprawdzić poszczególne dostarczenia. [Wykonywanie potoków i odzyskiwanie](./automation.md)

## Podłączanie źródła zdarzeń {#sources}

Źródło ręczne przyjmuje dane testowe. Źródło zdarzeń przychodzących wybiera typ zdarzenia. Uwierzytelnieni klienci Netron przesyłają zdarzenie do konkretnej aktywacji, a kontroler może obserwować na żywo zdarzenia cyklu życia stosu w swojej przestrzeni roboczej. Kontroler w trybie offline pomija lokalne rozgłoszenia. Przeciążenie (backpressure) przed przyjęciem jest raportowane przez kontroler. Źródło dyskowe odczytuje dostępne bajty systemu plików w ramach konta systemu operacyjnego kontrolera.

Zdarzenie identyfikuje swój węzeł źródłowy, typ oraz nazwane wartości. Użyj opcji **Wybierz pola**, aby ograniczyć dane docierające do wyjścia. Gałęzie mogą działać niezależnie. Kontroler zatwierdza przetworzone zdarzenie, warunek oraz identyfikatory dostarczeń jednocześnie. Powtórzenie tego samego przesłanego zdarzenia zwraca pierwotne potwierdzenie. Zmiana jego zawartości pod tą samą tożsamością powoduje konflikt.

## Monitorowanie sieci mesh z jednego kontrolera {#mesh}

Wybierz opcję **Zarejestrowany węzeł** jako źródło dyskowe. Wskaż węzeł z rejestru floty oraz dokładny punkt montowania zgłoszony przez jego demona. Rewizja wiąże identyfikator węzła, punkt końcowy zarządzania oraz zatwierdzony klucz hosta SSH. Świeży, uwierzytelniony odczyt przekazuje do grafu identyfikator węzła, punkt montowania oraz dostępne bajty. Kontroler, który aktywował przepływ, jest właścicielem jego progów, powiadomień i potwierdzeń dostarczenia.

Rozłączony węzeł równorzędny (peer), brakujący punkt montowania lub zmieniony klucz hosta pojawia się jako błąd źródła. Poprzedni stan progu pozostaje bez zmian do czasu nadejścia prawidłowej próbki. Zastąpienie rejestracji lub zmiana jej zaufanej tożsamości wymaga nowego przeglądu. Wiele przepływów na tym samym kontrolerze współdzieli migawkę węzła podczas jednego przebiegu próbkowania.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Otwórz **Ostatnie zdarzenia** w zapisanym przepływie, aby zobaczyć wpisy **Przerwano próbkowanie** i **Wznowiono próbkowanie**. Pierwsza nieudana obserwacja otwiera lukę. Powtarzające się błędy utrzymują tę lukę otwartą. Gdy kontroler uruchamia się ponownie po pominięciu interwału, historia wskazuje również przekroczony termin. Kolejny prawidłowy pomiar steruje decyzją. Wartości historyczne wewnątrz luki są nieznane.

Umieść monitor dysku oraz jego zakwalifikowany potok czyszczenia na własnym kontrolerze woluminu, gdy czyszczenie musi być kontynuowane mimo podziału sieci (network partition). Aby uzyskać centralny nadzór, wybierz zarejestrowany węzeł jako źródło i utrzymuj powiadomienia na kontrolerze operatora. Wdrażanie i odzyskiwanie we flocie mają własne potwierdzenia specyficzne dla celu. Każdy pokój Studio i dziennik przepływu ma jednego kontrolera będącego właścicielem. [Architektura węzłów i floty](./architecture.md)

Aby pozwolić drugiemu kontrolerowi na posiadanie ręcznego przepływu powiadomień, wyślij do niego nieaktywny szkic do lokalnego przeglądu. Administrator docelowy decyduje, czy go aktywować. [Wysyłanie przepływu do innego kontrolera](./studio.md#peer-flow-review)

## Rozszerzanie kontrolera {#components}

Każdy komponent deklaruje swoją wersję, pola oraz porty wyjściowe. Programiści mogą zainstalować ograniczony pakiet komponentów JSON w pliku `$OMNITRON_HOME/flow-components.json` i załadować go przy starcie kontrolera. Łącz wbudowane transformacje pól oraz opcjonalną decyzję końcową. Powstały komponent pojawia się w edytorze dla użytkowników oraz w katalogu MCP lidera. Jego odcisk cyfrowy (fingerprint) wchodzi w skład weryfikowanej rewizji przepływu.

Przykładowo komponent **Rezerwa dyskowa** może wybierać pole `freeBytes` i stosować próg z wartościami dolną oraz odzyskania zdefiniowanymi przez operatora. Udostępnia w każdym projekcie te same porty **low** i **recovered**. Nieprawidłowo sformułowany pakiet generuje komunikat diagnostyczny, podczas gdy wbudowane komponenty pozostają dostępne. Wersjonowany rejestr jest również dostępny dla niestandardowych hostów poprzez `@omnitron-dev/omnitron/flows`. [Praca z zespołem Studio](./studio.md#team-room)
