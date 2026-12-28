---
id: "pl/auth/access-policy"
slug: "/pl/docs/auth/access-policy"
title: "Współdzielona polityka dostępu"
description: "Lekkie, przenośne role i uprawnienia współdzielone przez wystawców, serwery i interfejsy."
locale: "pl"
canonicalId: "auth/access-policy"
canonicalSha256: "b823d8583659c913"
---

# Współdzielona polityka dostępu {#shared-access-policy}

`@omnitron-dev/access` to zaimplementowany, pozbawiony zależności rdzeń polityki
dostępu. Działa w przeglądarkach, na serwerach i w workerach. Możesz użyć
własnego słownika ról oraz katalogu uprawnień albo zaimportować opcjonalny
preset platformy. Uwierzytelnianie, persystencja, własność zasobów oraz
infrastruktura pozostają odrębnymi wyborami.

Zainstaluj go z [rejestru pakietów Omnitron](../getting-started/package-registry.md):

```bash
pnpm add @omnitron-dev/access
```

## Wybierz dokładnie to, czego potrzebujesz {#choose-exactly-what-you-need}

| Punkt wejścia | Zawartość |
| --- | --- |
| `@omnitron-dev/access` | Fabryka ról oraz prymitywy uprawnień |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Dopasowywanie, skompilowane sprawdzenia, funkcje pomocnicze katalogu i typy |
| `@omnitron-dev/access/platform` | Opcjonalny preset `user` → `superadmin` |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Fasada zgodności dla rdzenia i presetu platformy |

Pakiet udostępnia moduły ESM oraz deklaracje typów z flagą `sideEffects: false`.
Nie importuje wbudowanych modułów Node, biblioteki JWT, kontenera Titan, Reacta
ani warstwy sieciowej. Zarówno selektywne importy podścieżek, jak i nazwane
importy z głównego punktu wejścia wspierają tree shaking. Zaimportowanie funkcji
pomocniczych dla uprawnień nie konstruuje hierarchii platformy.

## Zdefiniuj politykę ról {#define-a-role-policy}

```ts
import { createRoleHierarchy } from '@omnitron-dev/access/roles';

export const rolePolicy = createRoleHierarchy({
  reader: { level: 0 },
  author: { level: 10, inherits: ['reader'] },
  reviewer: { level: 20, inherits: ['reader'] },
  editor: { level: 30, inherits: ['author', 'reviewer'] },
  owner: { level: 40, inherits: ['editor'], assignable: false },
});

rolePolicy.expandRoles('reviewer'); // ['reader', 'reviewer']
rolePolicy.canSeeRole(['editor'], 'editor'); // true: visible peers
rolePolicy.canModerateRole(['editor'], 'editor'); // false: strictly higher rank required
rolePolicy.assignableRolesFor(['owner'], ['reader', 'editor', 'owner']);
// ['reader', 'editor']; nonassignable roles stay out of selection lists
```

Ranga i dziedziczenie odpowiadają na różne pytania. `level` porządkuje
widoczność, moderację i przypisywanie. `inherits` jawnie dodaje możliwości.
Recenzent ma wyższą rangę niż autor, ale nie dziedziczy autorstwa. Role badawcze
i klienckie o równej randze mogą pozostać niezależne. Dziedziczenie musi być
acykliczne; nieznani rodzice, nieprawidłowe rangi i puste definicje kończą się
błędem podczas konstruowania.

Definicje są kopiowane, a rozwinięcia są obliczane z wyprzedzeniem. Zwracane
tablice nie mogą mutować polityki. Niezależne aplikacje mogą ponownie używać
nazw ról bez globalnej konfiguracji ani współdzielonego stanu.

| Operacja | Kontrakt |
| --- | --- |
| `rolePriority(role)` | Znana ranga; `-1` dla nieznanej wartości, null lub undefined |
| `effectiveLevel(roles)` | Najwyższa rozpoznana ranga; `-1`, gdy żadna nie istnieje |
| `canSeeRole(actorRoles, targetRole)` | Znana rola docelowa na poziomie rangi aktora lub poniżej |
| `canModerateRole(actorRoles, targetRole)` | Znana rola docelowa ściśle poniżej rangi aktora |
| `visibleRolesFor(actorRoles, candidates)` | Filtruje kandydatów według widoczności |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Znani, możliwi do przypisania kandydaci w ramach rangi; wyklucza podaną bieżącą rolę |
| `expandRoles(role)` / `expandRoleSet(roles)` | Stabilne, zdeduplikowane rozwinięcie dziedziczenia |
| `priorities` | Zamrożone wyszukiwanie bez prototypu dla adapterów takich jak generowanie SQL |

Nieznane role nigdy nie stają się celami widoczności, moderacji ani
przypisywania. Rozwijanie zachowuje nieznane oświadczenia dla aplikacji z
niezależnymi rolami; zachowanie ciągu znaków nie ustanawia jego uprawnień.
Uwierzytelnij podmiot przed wywołaniem polityki i zweryfikuj utrwalone nadania
względem swojego katalogu.

## Współdziel katalog uprawnień {#share-a-permission-catalog}

```ts
import {
  definePermission, isValidPermissionKey, createPermissionChecker, resolvePermissions,
} from '@omnitron-dev/access/permissions';

export const catalog = [
  definePermission('workspace.documents.read', 'workspace', 'documents', 'content',
    'Read documents', 'Read documents in the current workspace'),
  definePermission('workspace.documents.edit', 'workspace', 'documents', 'content',
    'Edit documents', 'Change documents in the current workspace', 'high'),
];

isValidPermissionKey('workspace.documents.*', catalog); // true
const allows = createPermissionChecker(['workspace.documents.*'], 'explicit');
allows('workspace.documents.edit'); // true
resolvePermissions(['workspace.documents.*'], catalog, 'explicit');
// ['workspace.documents.read', 'workspace.documents.edit']
```

`PermissionDefinition<Scope>` zachowuje słownik zakresów aplikacji.
`domain`, `category`, `label`, `description` i `risk` wspierają interfejsy
administracyjne; nie zmieniają dopasowywania. Ogranicz katalog do odpowiedniego
zakresu przed walidacją nowego nadania. `*` jest akceptowane przez walidator,
dlatego osobno egzekwuj to, kto może je delegować.

## Jawnie wybierz semantykę dopasowywania {#select-matching-semantics-explicitly}

| Nadanie → wymagane | `explicit` | `hierarchical` (domyślnie) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, zgodność transportowa | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → dowolny klucz | true | true |

Kropki definiują hierarchię; dwukropki są znakami dosłownymi. Nie ma ogólnego
języka globów ani wyrażeń regularnych. Jedynie pełne `*` oraz sufiks `.*` mają
znaczenie wieloznaczne. W katalogu aplikacji preferuj zwalidowane, niepuste,
konkretne klucze.

`permissionGrants` porównuje pojedyncze nadanie. `hasPermission` skanuje listę
w poszukiwaniu jednego wymaganego klucza. `createPermissionChecker` wykonuje
jednorazowy zrzut nadań, korzysta z dokładnego wyszukiwania w Set i sprawdza
granice kropek wymaganego klucza. Dzięki temu powtarzane sprawdzenia nie
skanują każdego nadania. Przebuduj obiekt sprawdzający po zmianie podmiotu lub
nadań; nie przechowuj globalnego obiektu sprawdzającego między żądaniami.

`hasAllPermissions` i `hasAnyPermission` kompilują się raz na wywołanie. Puste
wymagania spełniają warunek all-of i nie spełniają warunku any-of.
`resolvePermissions` zwraca rozpoznane efektywne klucze w kolejności katalogu.
`expandWildcards` to funkcja pomocnicza zgodności: rozwija znaki wieloznaczne,
ale zachowuje konkretne nadania dosłownie, w tym te niezarejestrowane.

## Połącz uwierzytelnianie i egzekwowanie {#compose-authentication-and-enforcement}

- W przypadku nieprzezroczystych sesji wczytaj konto i nadania z adaptera sesji,
  a następnie dokonaj ewaluacji czystej polityki. JWT i Titan Auth nie są
  potrzebne.
- W przypadku [presetu shared-session](../titan/modules/shared-session.md)
  przekaż `roleExpander: rolePolicy.expandRoleSet`. Używaj tej samej definicji
  podczas wydawania i weryfikacji tokenów. Wystawcę, przestrzeń nazw sesji i
  politykę unieważniania utrzymuj w adapterze uwierzytelniania.
- W przypadku bramki `@Auth` z Netron dopasowywanie uprawnień pozostaje
  **jawne**. Jej istniejące funkcje pomocnicze delegują teraz do tego rdzenia
  bez zmiany tego kontraktu transportowego.
- W interfejsie użytkownika używaj tego samego katalogu i mechanizmu
  dopasowywania, aby zdecydować, które akcje wyświetlać. Każda mutacja nadal
  wymaga decyzji serwera względem bieżących uprawnień.

Przed przypisaniem roli sprawdź, czy aktor może moderować bieżącą rolę celu,
zweryfikuj żądaną rolę względem dozwolonych wyborów oraz egzekwuj reguły
samodzielnej edycji i dzierżawcy. Same opcje listy rozwijanej nie stanowią
bramki dostępu. Na potrzeby filtrowania SQL odrzucaj nieznane rangi docelowe
przed porównaniem poziomów: samo `-1 <= 3` niepoprawnie ujawniłoby nieznane
role. W razie niepowodzenia wyszukiwania polityki odmów dostępu; pusta lista
wykluczeń oznacza nieograniczone nadanie.

Tożsamości usługowe są oddzielone od rangi roli ludzkiej. Oświadczenie o nazwie
`service_role` samo w sobie nie uwierzytelnia maszyny ani nie omija polityki
zasobów. Jedynie zaufana granica uwierzytelniania może ustanowić taką
tożsamość.

## Ewaluuj ograniczenia polityki sesji {#evaluate-session-policy}

Użyj `@omnitron-dev/access/session-policy`, aby egzekwować niezależne od
transportu i pamięci masowej ograniczenia na już uwierzytelnionej sesji:

```typescript
import {
  evaluateSessionPolicy,
  type SessionPolicy,
  type SessionFacts,
} from '@omnitron-dev/access/session-policy';

const policy: SessionPolicy = {
  requireMfa: true,
  maxSessionDuration: 480, // absolute age in minutes; token refresh does not reset it
  timeWindows: [
    { days: [1, 2, 3, 4, 5], startHour: 8, endHour: 20, timezone: 'UTC' },
  ],
};

const facts: SessionFacts = {
  hasMfa: true,
  createdAt: Date.now() - 60_000,
};

const decision = evaluateSessionPolicy(policy, facts);
// { allowed: true } or { allowed: false, reason: 'invalid_policy' | 'mfa_required' | 'session_expired' | 'outside_time_window' }
```

`evaluateSessionPolicy` zamyka dostęp (fail closed) w przypadku nieznanych
kluczy, nieprawidłowych czasów trwania, źle sformułowanych okien czasowych (do
64 okien, prawidłowe nazwy stref czasowych IANA) lub przyszłych znaczników
czasu `createdAt` (sprawdzanych zawsze, gdy ustawiono `maxSessionDuration`).
Okna nocne (`startHour > endHour`) rozciągają się od `startHour` w każdym
wymienionym dniu do `endHour` dnia następnego w strefie czasowej danego okna.
Przekazanie `null` jawnie zezwala na sesję bez dodatkowych ograniczeń.

## Opcjonalny preset platformy i migracja {#optional-platform-preset-and-migration}

Preset eksportuje `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`,
`rolePriority`, `effectiveLevel`, `canSeeUserWithRole`,
`canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`,
`expandRoles` i `expandRoleSet`.

Jego rangi to `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`,
`superadmin: 4`. Rola security dziedziczy wyłącznie po user; admin łączy
moderację i bezpieczeństwo. Wycofane oświadczenie `boss` rozwija się do `user`
dla zachowania zgodności, ale nie ma niezależnej rangi ani możliwości
przypisania. Nieznane oświadczenia przechodzą przez rozwinięcie bez stawania się
przypisywalnymi rolami platformy.

Dotychczasowe importy `titan-auth/access` pozostają obsługiwane. Nowa
współdzielona polityka UI/serwera powinna importować bezpośrednio
`access/permissions` oraz `access/roles` lub `access/platform`. Istotnym
zaostrzeniem jest to, że nieznane role docelowe są odrzucane. Istniejące
prawidłowe role platformy i wzorce uprawnień zachowują swoje działanie. Podczas
migracji zachowaj świadome rozróżnienie między trybem jawnym Netron a trybem
hierarchicznym aplikacji.

## Weryfikacja i budżet kompilacji {#verification-and-build-budget}

Uruchom `pnpm --filter @omnitron-dev/access test` oraz
`pnpm --filter @omnitron-dev/access check:bundle` w przestrzeni roboczej źródeł.
Sprawdzenie paczki kompiluje przeglądarkowy kod ESM, odrzuca zewnętrzne moduły
uruchieniowe i niechciane presety ról oraz egzekwuje budżet 8 KiB po
minifikacji na każdy testowany punkt wejścia. W przypadku esbuild 0.28.2 fikstura
sprawdzająca uprawnienia ma 328 bajtów po minifikacji / 242 bajty po kompresji
gzip, a fikstura fabryki ról ma 1 651 / 797 bajtów. Są to odizolowane fikstury,
a nie rozmiary pakietu aplikacji ani pomiary opóźnień.

Zestaw testów regresyjnych obejmuje niezależne hierarchie, cykle, nazwy w
kształcie właściwości prototypu, nieznane role, niemutowalne zrzuty oraz
wyczerpującą zgodność między dopasowywaniem skompilowanym a pojedynczego nadania
w obu trybach. Testy po stronie konsumenta muszą także obejmować własność
dzierżawcy, unieważnianie tokenów/sesji oraz egzekwowanie na poziomie bazy
danych.
