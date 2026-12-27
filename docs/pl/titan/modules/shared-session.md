---
id: "pl/titan/modules/shared-session"
slug: "/pl/docs/titan/modules/shared-session"
title: "Uwierzytelnianie ze współdzieloną sesją"
description: "Bieżące źródło autoryzacji sesji, unieważnianie i spójne uprawnienia między backendami."
locale: "pl"
canonicalId: "titan/modules/shared-session"
canonicalSha256: "6b51b71515d38799"
---

# Uwierzytelnianie ze współdzieloną sesją {#shared-session-authentication}

`createSharedSessionAuthManager` weryfikuje tokeny JWT za pośrednictwem `IJWTService` i wiąże
poświadczenia użytkownika z aktywną sesją. Aplikacja odpowiada za logowanie, trwałe przechowywanie,
słownik ról oraz tworzenie sesji. Titan odpowiada za walidację deklaracji i egzekwowanie
na warstwie transportowej. [Access](../../auth/access-policy.md) dostarcza czyste reguły polityk.

## Kanoniczne źródło autoryzacji {#canonical-authority}

Użyj tego trybu, gdy kolejne żądanie musi odzwierciedlać zatwierdzone zmiany w sesjach,
kontach lub uprawnieniach ról. Zwracaj sesję i nadane uprawnienia z jednego spójnego
zrzutu; nie odtwarzaj uprawnień z buforowanej tablicy uprawnień z tokenu JWT.

```ts
import { createSharedSessionAuthManager, type SessionAuthorityLookup }
  from '@omnitron-dev/titan-auth/preset/shared-session';

// Application adapter: one database snapshot, including account status,
// current role grants and any session-specific conditions.
declare const lookup: SessionAuthorityLookup;

const auth = createSharedSessionAuthManager({
  logger,
  jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookup,
  roleExpander: applicationRoles.expandRoleSet,
});
app.netron.configureAuth(auth);
```

`sessionAuthority(sessionId, userId)` zwraca `undefined` dla nieobecnego lub
unieważnionego podmiotu albo rekord z polami `userId`, `expiresAt`, `isRevoked`, `roles`
oraz `permissions`. Może również zawierać `activeRefreshTokenId`. Zawieszenie konta,
dowód MFA oraz warunki ról należą do tego wyszukiwania po stronie aplikacji. Preset
waliduje odpowiedź i odrzuca niezgodność między podmiotem a właścicielem.
Bieżące role i uprawnienia zastępują odpowiadające im deklaracje w tokenie JWT.

Błąd bazy danych lub RPC zwraca kod 503; nigdy nie skutkuje uwierzytelnionym żądaniem
ani błędnym sygnałem, że użytkownik się wylogował. Brakujące, wygasłe lub unieważnione
sesje są odrzucane kodem 401. Nie zapisuj tokenów ani materiału kryptograficznego do podpisu w logach.

## Współpracujące backendy {#cooperating-backends}

`SessionAuthorityService` z pakietu
`@omnitron-dev/titan-auth/preset/session-authority` adaptuje to wyszukiwanie dla Netron:

```ts
await app.netron.peer.exposeService(new SessionAuthorityService(lookup));
```

`SessionAuthority.resolve({ sessionId, userId })` wymaga **zarówno**
`service_role`, jak i `sessions.resolve`. Zwraca minimalny zrzut uprawnień,
bez poświadczeń typu bearer. Konsument dostarcza wywołanie zwrotne `sessionAuthority`,
które wywołuje tę usługę przez własnego uwierzytelnionego klienta Netron. Skonfiguruj
ograniczone limity czasu i zwalniaj tego klienta wraz z aplikacją. Nie przełączaj się
awaryjnie na nieaktualne uprawnienia, gdy właściciel sesji jest niedostępny.

Wdróż endpoint właściciela przed konsumentami. W celu zapewnienia wysokiej dostępności zapewnij
nadmiarowe instancje właściciela oraz odpowiednią politykę przełączania awaryjnego bazy danych.
Operacja wyszukiwania jest tylko do odczytu; ponowne próby muszą być ograniczone. Ten kontrakt
eliminuje potrzebę utrzymywania drugiej kopii schematu kont lub silnika uprawnień w każdym backendzie.

## Tryb zgodności z rejestrem {#registry-compatibility-mode}

Alternatywnie możesz dostarczyć `sessionRedis` z metodą `get(key)` oraz opcjonalną
funkcją `sessionLookup(sessionId)` na wypadek braku wpisu w rejestrze lub jego awarii.
Wyszukiwanie zwraca `userId`, `expiresAt`, `isRevoked` oraz opcjonalnie `activeRefreshTokenId`.
Pomyślne trafienie w sprawnym rejestrze nie odpytuje ścieżki zapasowej.

Preset **nigdy nie zapisuje do Redis**. Bezwarunkowy zapis do pamięci podręcznej po wyszukiwaniu
mógłby przywrócić równolegle unieważnioną sesję. Przywracaj wpisy wyłącznie przez
adapter zserializowany z unieważnianiem. Tryb rejestru jest tak aktualny, jak ten
protokół aktualizacji; używaj trybu kanonicznego do natychmiastowego egzekwowania zatwierdzonego stanu.

## Poświadczenia i wygasanie {#credentials-and-expiry}

Tokeny użytkowników wymagają deklaracji `sub` i `sid` będących ograniczonymi ciągami znaków
oraz skończonej, niewygasłej liczby całkowitej `exp`. Sesja użytkownika deklarująca `service_role`
jest odrzucana. Tokeny usług pomijają `sid` i muszą być wydawane w ramach oddzielnie
kontrolowanego przepływu poświadczeń usługowych. Dziedziczenie ról nie może awansować użytkownika do tego poziomu.

Netron ponownie waliduje trwałych partnerów uwierzytelnianych tokenem przed wywołaniami,
dostępem do właściwości i zadaniami rdzenia. Sprawdzony kontekst jest powiązany z wywołaniem, w tym
z getterami i setterami właściwości. Czas wygaśnięcia tokenu ogranicza czas życia wpisów w pamięci podręcznej
uwierzytelniania. Już dopuszczone wywołanie zachowuje swój zrzut; wrażliwe operacje zapisu powinny
dodatkowo egzekwować własność i bieżące uprawnienia w ramach blokad swojej transakcji.

| Opcja | Znaczenie |
| --- | --- |
| `expectedIssuer` | Domyślnie `omnitron`; `null` jawnie wyłącza sprawdzanie wystawcy |
| `sessionAuthority` | Bieżąca sesja i uprawnienia przy każdej walidacji; pomija tryb rejestru |
| `sessionKeyPrefix` | Przestrzeń nazw w rejestrze; domyślnie `omni:session:` |
| `cacheTtl` | Przestarzałe; ten preset nigdy nie buforuje wyników uwierzytelniania |
| `cnfHmacSecret` | Sprawdza potwierdzenie tokenu dostępu względem identyfikatora aktywnego tokenu odświeżania |
| `roleExpander` | Opcjonalna hierarchia ról w aplikacji |

Weryfikacja podpisu może być buforowana przez `IJWTService`; bieżąca weryfikacja autoryzacji jest
odrębną decyzją. Gdy `cnf.fp` jest obecne w trybie kanonicznym ze skonfigurowanym
sekretem, brakujący lub zmieniony identyfikator aktywnego tokenu odświeżania odrzuca poświadczenie.
Starsze wartości w rejestrze bez identyfikatorów tokenów odświeżania nie zapewniają tej gwarancji.
Wystawca i weryfikator muszą być zgodni co do sekretu wiążącego oraz protokołu rotacji.

## Warunki sesji {#session-conditions}

`evaluateSessionPolicy` z pakietu `@omnitron-dev/access/session-policy` udostępnia
czysty ewaluator dla `requireMfa`, bezwzględnego `maxSessionDuration` w minutach oraz
`timeWindows` ze strefami czasowymi IANA. Przekaż pierwotny czas utworzenia sesji oraz
trwale zapisany dowód ukończenia MFA. Sama rejestracja metody nie wystarcza. Ewaluację przeprowadzaj
przy każdym chronionym żądaniu i odnowieniu; odnowienie tokenu nie może resetować wieku sesji.
Nieznane lub niepoprawnie sformułowane warunki powodują odrzucenie dostępu.

Zobacz [konfigurację JWT](./auth.mdx), [uwierzytelnianie RPC](../netron/authentication.md)
oraz [wydawanie tokenów](../../auth/token-issuance.md), aby poznać powiązany cykl życia.
