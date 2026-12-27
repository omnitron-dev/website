---
id: "pl/auth/access-policy"
slug: "/pl/docs/auth/access-policy"
title: "Wspólna polityka dostępu"
description: "Małe, przenośne role i uprawnienia współdzielone przez wystawców, serwery i interfejsy."
locale: "pl"
canonicalId: "auth/access-policy"
canonicalSha256: "d0a2dde153e8d4b2"
---

# Wspólna polityka dostępu {#shared-access-policy}

`@omnitron-dev/access` to zaimplementowany, pozbawiony zależności rdzeń polityki
dostępu. Działa w przeglądarkach, na serwerach i w workerach. Możesz używać
własnego słownika ról i katalogu uprawnień albo zaimportować opcjonalny preset
platformy. Uwierzytelnianie, trwałość danych, własność zasobów oraz
infrastruktura pozostają odrębnymi wyborami.

Zainstaluj go z [rejestru pakietów Omnitron](../getting-started/package-registry.md):

```bash
pnpm add @omnitron-dev/access
```

## Wybierz dokładnie to, czego potrzebujesz {#choose-exactly-what-you-need}

| Punkt wejścia | Zawartość |
| --- | --- |
| `@omnitron-dev/access` | Fabryka ról i prymitywy uprawnień |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Dopasowywanie, skompilowane sprawdzenia, funkcje pomocnicze katalogu i typy |
| `@omnitron-dev/access/platform` | Opcjonalny preset `user` → `superadmin` |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Fasada zgodności dla rdzenia i presetu platformy |

Pakiet dostarcza moduły ESM oraz deklaracje typów z flagą `sideEffects: false`.
Nie importuje wbudowanych modułów Node, bibliotek JWT, kontenera Titan, Reacta
ani żadnego klienta HTTP. Tree shaking działa zarówno w przypadku importów
z określonych ścieżek podrzędnych, jak i importów nazwanych z głównego punktu
wejścia. Importowanie funkcji pomocniczych dla uprawnień nie tworzy hierarchii
platformy.

## Definiowanie polityki ról {#define-a-role-policy}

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
Recenzent ma wyższą rangę niż autor, ale nie dziedziczy autorstwa. Równorzędne
role badawcze i klienckie mogą pozostać niezależne. Dziedziczenie musi być
acykliczne; nieznani rodzice, nieprawidłowe rangi i puste definicje powodują
błąd podczas konstruowania.

Definicje są kopiowane, a rozwinięcia obliczane z góry. Zwracane tablice nie
mogą mutować polityki. Niezależne aplikacje mogą ponownie używać nazw ról bez
globalnej konfiguracji ani współdzielonego stanu.

| Operacja | Kontrakt |
| --- | --- |
| `rolePriority(role)` | Znana ranga; `-1` dla nieznanej roli, null lub undefined |
| `effectiveLevel(roles)` | Najwyższa rozpoznana ranga; `-1`, gdy żadna nie istnieje |
| `canSeeRole(actorRoles, targetRole)` | Znana rola docelowa na poziomie rangi aktora lub poniżej |
| `canModerateRole(actorRoles, targetRole)` | Znana rola docelowa ściśle poniżej rangi aktora |
| `visibleRolesFor(actorRoles, candidates)` | Filtruje kandydatów przy użyciu widoczności |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Znani kandydaci możliwi do przypisania w ramach rangi; wyklucza przekazaną bieżącą rolę |
| `expandRoles(role)` / `expandRoleSet(roles)` | Stabilne, zdeduplikowane rozwijanie dziedziczenia |
| `priorities` | Zamrożona struktura wyszukiwania bez prototypu dla adapterów, takich jak generowanie SQL |

Nieznane role nigdy nie stają się celami widoczności, moderacji ani
przypisywania. Rozwijanie zachowuje nieznane deklaracje dla aplikacji
z niezależnymi rolami; zachowanie ciągu znaków nie ustanawia jego uprawnień.
Uwierzytelnij podmiot przed wywołaniem polityki i zweryfikuj utrwalone
przyznania względem swojego katalogu.

## Współdzielenie katalogu uprawnień {#share-a-permission-catalog}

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

`PermissionDefinition<Scope>` zachowuje słownik zakresów aplikacji. Pola
`domain`, `category`, `label`, `description` i `risk` wspierają interfejsy
administracyjne; nie zmieniają one dopasowywania. Ogranicz katalog do
odpowiedniego zakresu przed walidacją nowego przyznania. Symbol `*` jest
akceptowany przez walidator, więc osobno egzekwuj to, kto może go delegować.

## Jawny wybór semantyki dopasowywania {#select-matching-semantics-explicitly}

| Przyznanie → wymagane | `explicit` | `hierarchical` (domyślny) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, zgodność warstwy transportowej | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → dowolny klucz | true | true |

Kropki definiują hierarchię; dwukropki są dosłownymi znakami. Nie ma tu
ogólnego języka wzorców glob ani wyrażeń regularnych. Jedynie pełny znak `*`
oraz przyrostek `.*` mają znaczenie symbolu wieloznacznego. W katalogu aplikacji
preferuj zwalidowane, niepuste klucze konkretne.

`permissionGrants` porównuje jedno przyznanie. `hasPermission` przeszukuje
listę w poszukiwaniu jednego wymaganego klucza. `createPermissionChecker`
tworzy jednorazową migawkę przyznań, używa dokładnego wyszukiwania w `Set`
oraz sprawdza granice kropek wymaganego klucza. Powtarzane sprawdzenia nie
skanują więc każdego przyznania. Odbuduj mechanizm sprawdzający po zmianie
podmiotu lub przyznań; nie przechowuj globalnego obiektu sprawdzającego pomiędzy
żądaniami.

`hasAllPermissions` i `hasAnyPermission` kompilują się raz na wywołanie. Puste
wymagania spełniają warunek all-of i nie spełniają warunku any-of.
`resolvePermissions` zwraca rozpoznane efektywne klucze w kolejności katalogu.
`expandWildcards` to funkcja pomocnicza zapewniająca zgodność: rozwija symbole
wieloznaczne, ale zachowuje konkretne przyznania dosłownie, w tym te
niezarejestrowane.

## Łączenie uwierzytelniania i egzekwowania zasad {#compose-authentication-and-enforcement}

- Przy sesjach nieprzezroczystych wczytaj konto i przyznania z adaptera sesji,
  a następnie zewaluuj czystą politykę. JWT i Titan Auth są zbędne.
- W przypadku [presetu shared-session](../titan/modules/shared-session.md)
  przekaż `roleExpander: rolePolicy.expandRoleSet`. Używaj tej samej definicji
  podczas wystawiania i weryfikacji tokenów. Wystawcę, przestrzeń nazw sesji
  oraz politykę unieważniania pozostaw w adapterze uwierzytelniania.
- Przy bramce `@Auth` z Netron dopasowywanie uprawnień pozostaje **jawne**.
  Jego istniejące funkcje pomocnicze delegują teraz do tego rdzenia bez zmiany
  tego kontraktu transportowego.
- W interfejsie użytkownika używaj tego samego katalogu i mechanizmu
  dopasowywania, aby decydować, które akcje wyświetlać. Każda mutacja nadal
  wymaga decyzji serwera względem bieżących uprawnień.

Przed przypisaniem roli sprawdź, czy aktor może moderować bieżącą rolę celu,
zweryfikuj żądaną rolę względem dozwolonych opcji oraz wyegzekwuj reguły
samodzielnej edycji i najemcy. Same opcje na liście rozwijanej nie stanowią
bramki dostępu. Na potrzeby filtrowania SQL odrzucaj nieznane rangi docelowe
przed porównaniem poziomów: samo `-1 <= 3` błędnie ujawniłoby nieznane role.
W razie błędu odczytu polityki odmów dostępu; pusta lista wykluczeń oznacza
nieograniczone przyznanie.

Tożsamości usługowe są oddzielone od rangi ról ludzkich. Deklaracja o nazwie
`service_role` sama w sobie nie uwierzytelnia maszyny ani nie omija polityki
zasobów. Jedynie zaufana granica uwierzytelniania może ustanowić tę tożsamość.

## Ewaluacja ograniczeń polityki sesji {#evaluate-session-policy}

Użyj `@omnitron-dev/access/session-policy`, aby egzekwować niezależne od
transportu i warstwy zapisu ograniczenia na już uwierzytelnionej sesji:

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

`evaluateSessionPolicy` zawodzi bezpiecznie w przypadku nieznanych kluczy,
nieprawidłowych czasów trwania, źle sformatowanych okien czasowych (do 64
okien, prawidłowe nazwy stref czasowych IANA) lub przyszłych znaczników czasu
`createdAt`. Okna nocne (`startHour > endHour`) rozciągają się od `startHour`
w każdym wymienionym dniu do `endHour` dnia następnego w strefie czasowej tego
okna. Przekazanie `null` jawnie zezwala na sesję bez dodatkowych ograniczeń.

## Opcjonalny preset platformy i migracja {#optional-platform-preset-and-migration}

Preset eksportuje `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`,
`rolePriority`, `effectiveLevel`, `canSeeUserWithRole`,
`canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`,
`expandRoles` oraz `expandRoleSet`.

Jego rangi to `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`,
`superadmin: 4`. Security dziedziczy wyłącznie po user; admin łączy moderację
i bezpieczeństwo. Wycofana deklaracja `boss` rozwija się do `user` dla
zachowania zgodności, ale nie ma niezależnej rangi ani możliwości przypisania.
Nieznane deklaracje przechodzą przez rozwijanie, nie stając się rolami platformy
możliwymi do przypisania.

Dotychczasowe importy `titan-auth/access` pozostają obsługiwane. Nowa wspólna
polityka interfejsu użytkownika i serwera powinna importować bezpośrednio
`access/permissions` oraz `access/roles` lub `access/platform`. Istotnym
zaostrzeniem jest to, że nieznane role docelowe są odrzucane. Dotychczasowe
prawidłowe role platformy i wzorce uprawnień zachowują swoje działanie. Podczas
migracji świadomie utrzymuj tryb jawny Netron oraz tryb hierarchiczny aplikacji.

## Weryfikacja i budżet paczki {#verification-and-build-budget}

Uruchom `pnpm --filter @omnitron-dev/access test` oraz
`pnpm --filter @omnitron-dev/access check:bundle` w przestrzeni roboczej
źródeł. Sprawdzenie paczki kompiluje przeglądarkowy kod ESM, odrzuca
zewnętrzne moduły uruchomieniowe i niechciane presety ról oraz egzekwuje budżet
8 KiB po minifikacji na każdy testowany punkt wejścia. Przy użyciu esbuild 0.28.2
próbka permission-checker ma 328 bajtów po minifikacji / 242 bajty po
kompresji gzip; próbka role-factory ma 1 651 / 797 bajtów. Są to odizolowane
próbki, a nie rozmiary paczek aplikacji ani pomiary opóźnień.

Zestaw testów regresyjnych obejmuje niezależne hierarchie, cykle, nazwy
w kształcie prototypu, nieznane role, niemutowalne migawki oraz wyczerpującą
zgodność między dopasowywaniem skompilowanym a dopasowywaniem pojedynczego
przyznania w obu trybach. Testy po stronie konsumenta muszą również obejmować
własność najemcy, unieważnianie tokenów/sesji oraz egzekwowanie na poziomie bazy
danych.
