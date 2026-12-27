---
sidebar_position: 2
id: "pl/community/security"
slug: "/pl/docs/community/security"
title: "Polityka bezpieczeństwa"
description: "Jak zgłaszać podatności, wspierane wersje oraz SLA ujawniania luk."
locale: "pl"
canonicalId: "community/security"
canonicalSha256: "7482d9458ba08f34"
---

# Polityka bezpieczeństwa {#security-policy}

## Wspierane wersje {#supported-versions}

| Wersja | Wspierana |
| ------- | :-------: |
| `0.x.x` (obecna) | ✓ |
| Wersje rozwojowe sprzed `0.1.0` | ✗ |

Po rozpoczęciu wydań stabilnych okna wsparcia będą wyglądać następująco:

- **Bieżąca wersja główna** — pełne poprawki bezpieczeństwa i błędów.
- **Poprzednia wersja główna** — wyłącznie poprawki bezpieczeństwa przez 12 miesięcy od
  wydania kolejnej wersji głównej.

## Zgłaszanie podatności {#reporting-a-vulnerability}

**Nie otwieraj publicznych zgłoszeń (GitHub issues)** w sprawach związanych z bezpieczeństwem.

Zgłoszenia wysyłaj na adres e-mail: **security@omnitron.dev**

W zgłoszeniu zawrzyj:

1. Nazwy i wersje pakietów, których dotyczy problem.
2. Jasny opis podatności.
3. Kroki do odtworzenia problemu lub kod typu proof-of-concept.
4. Ocenę wpływu (wyciek danych, RCE, DoS itp.).
5. Sugerowane środki zaradcze, jeśli są znane.
6. Twoje imię i nazwisko oraz afiliację (opcjonalnie — do umieszczenia w podziękowaniach).

W przypadku wrażliwych materiałów użyj pierwszej wiadomości e-mail do ustalenia prywatnego kanału komunikacji i zweryfikowania klucza szyfrującego odbiorcy przed wysłaniem załączników.

## Co dzieje się dalej {#what-happens-next}

| Harmonogram | Co robimy |
| -------- | ---------- |
| **24 godziny** | Potwierdzenie otrzymania zgłoszenia. |
| **72 godziny** | Wstępna analiza (triage); klasyfikacja poziomu krytyczności. |
| **7 dni** | Potwierdzona podatność → prace nad poprawką; nadanie identyfikatora CVE, jeśli jest to zasadne. |
| **30 dni** | Wydanie poprawki (szybciej w przypadku luk krytycznych lub aktywnie wykorzystywanych). |
| **+30 dni** | Publiczne ujawnienie luki wraz z podziękowaniem dla zgłaszającego (jeśli sobie tego życzysz). |

W przypadku wyjątkowo poważnych problemów (aktywne wykorzystywanie luki, masowy wpływ) harmonogram ulega skróceniu — koordynujemy z Tobą działania w przyspieszonym trybie.

## Klasyfikacja poziomu krytyczności {#severity-classification}

Stosujemy bazową punktację CVSS v3.1:

| Wynik | Krytyczność | Czas reakcji |
| ----- | -------- | -------- |
| 9.0 – 10.0 | **Krytyczny** | Poprawka w ciągu 7 dni; skoordynowane ujawnienie |
| 7.0 – 8.9  | **Wysoki** | Poprawka w ciągu 14 dni |
| 4.0 – 6.9  | **Średni** | Poprawka w kolejnym regularnym wydaniu (≤ 30 dni) |
| 0.1 – 3.9  | **Niski** | Poprawka w kolejnym regularnym wydaniu (≤ 60 dni) |

## Ujawnianie podatności {#disclosure}

Po wydaniu poprawki:

1. Publikujemy **biuletyn bezpieczeństwa (security advisory)** w serwisie GitHub.
2. Informacje o wydaniu (release notes) wyszczególniają poprawkę wraz z numerem CVE (jeśli
   został nadany) oraz podziękowaniem dla zgłaszającego.
3. Użytkownicy są powiadamiani za pośrednictwem:
   - Kanału wydań na stronie dokumentacji.
   - GitHub Security Advisories.
   - Ostrzeżenia bezpieczeństwa pakietu npm `@omnitron-dev/titan`.

## Zakres {#scope}

W zakresie: każdy pakiet npm w przestrzeni nazw `@omnitron-dev/*` dostarczany z
repozytorium [omni](https://github.com/omnitron-dev/omni).

Poza zakresem:

- Strona dokumentacji pod adresem omnitron.dev (zgłaszaj przez GitHub issues; nie
  zawiera wrażliwych elementów bezpieczeństwa).
- Wtyczki firm trzecich i moduły społeczności — zgłaszaj do ich
  opiekunów.
- Błędy w zależnościach upstream — zgłaszaj w pierwszej kolejności do odpowiednich projektów;
  skoordynujemy wdrożenie poprawek po naszej stronie.

## Na co zwracamy uwagę w pierwszej kolejności {#what-we-look-at-first}

Obszary najwyższego ryzyka:

1. **Uwierzytelnianie** — weryfikacja JWT, obsługa sesji, powiązanie tokenów
   (token binding), rotacja tokenów odświeżania.
2. **RPC** — parsowanie formatu binarnego (MessagePack), middleware,
   autoryzacja tras.
3. **Baza danych** — RLS, budowanie zapytań, bindowanie parametrów.
4. **Nadzór nad procesami** — RBAC demona Omnitron, przechowywanie
   sekretów, izolacja procesów potomnych.
5. **Prowizjonowanie infrastruktury** — konfiguracja kontenerów Docker,
   wykonywanie poleceń przez SSH na serwerach bare-metal.

## Galeria sław {#hall-of-fame}

Badacze, którzy odpowiedzialnie ujawnili podatności (za zgodą
na publikację danych):

*Jeszcze brak — platforma jest zbyt młoda na taką listę. Bądź pierwszy.*

## Wskazówki dotyczące zabezpieczania (hardening) {#hardening-guidance}

Listy kontrolne dla wdrożeń produkcyjnych poszczególnych modułów:
[Lista kontrolna bezpieczeństwa](../titan/modules/security-checklist.mdx).

Zabezpieczanie po stronie operatora:
[Uwierzytelnianie i RBAC w Omnitron](../omnitron/auth-rbac.md) oraz
[Dobre praktyki](../omnitron/best-practices.md).

## Poprzednie biuletyny bezpieczeństwa {#past-advisories}

Opublikowane raporty i wersje dotknięte podatnościami znajdziesz w [biuletynach bezpieczeństwa projektu](https://github.com/omnitron-dev/omni/security/advisories).

## Kontakt {#contact}

- **Zgłoszenia podatności**: security@omnitron.dev (PGP opcjonalnie)
- **Ogólne pytania o bezpieczeństwo**: dyskusja w GitHub Discussions

Dziękujemy za pomoc w utrzymaniu bezpieczeństwa platformy.
