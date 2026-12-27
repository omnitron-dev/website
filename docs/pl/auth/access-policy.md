---
id: "pl/auth/access-policy"
slug: "/pl/docs/auth/access-policy"
title: "Współdzielona polityka dostępu"
description: "Lekkie, przenośne role i uprawnienia współdzielone przez wystawców tokenów, serwery oraz interfejsy."
locale: "pl"
canonicalId: "auth/access-policy"
canonicalSha256: "0fe572dc00beb837"
---

# Współdzielona polityka dostępu {#shared-access-policy}

`@omnitron-dev/access` to zaimplementowany, pozbawiony zależności rdzeń polityki dostępu. Działa
w przeglądarkach, na serwerach oraz w workerach. Możesz użyć własnego słownika ról i katalogu
uprawnień albo zaimportować opcjonalny preset platformowy. Uwierzytelnianie, persystencja,
własność zasobów oraz infrastruktura pozostają niezależnymi wyborami architektonicznymi.

Ten przewodnik odnosi się do bieżącego obszaru roboczego ze źródłami. W przypadku wydania z rejestru
zawierającego ten pakiet zainstaluj go w standardowy sposób:

```bash
pnpm add @omnitron-dev/access
```

Przed takim wydaniem zbuduj i spakuj pakiet z obszaru roboczego frameworka, a następnie dodaj
powstałe archiwum do swojej aplikacji i zatwierdź plik blokady zależności:

```bash
pnpm --filter @omnitron-dev/access build
pnpm --filter @omnitron-dev/access pack --pack-destination /tmp/access-package
# In the consuming application:
mkdir -p vendor
cp /tmp/access-package/omnitron-dev-access-0.3.1.tgz vendor/
pnpm add ./vendor/omnitron-dev-access-0.3.1.tgz
```

Aby zapewnić powtarzalność kodu po pobraniu z repozytorium, skopiuj archiwum do katalogu `vendor/`
aplikacji i użyj względnej zależności `file:vendor/...tgz`. Obszar roboczy frameworka i wersja
zainstalowana z rejestru mogą się różnić; przed użyciem nowego punktu wejścia zweryfikuj pole
`exports` zainstalowanego pakietu.

## Wybierz dokładnie to, czego potrzebujesz {#choose-exactly-what-you-need}

| Punkt wejścia | Zawartość |
| --- | --- |
| `@omnitron-dev/access` | Fabryka ról oraz prymitywy uprawnień |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Dopasowywanie, skompilowane sprawdzenia, funkcje pomocnicze katalogu oraz typy |
| `@omnitron-dev/access/platform` | Opcjonalny preset `user` → `superadmin` |
| `@omnitron-dev/titan-auth/access` | Fasada kompatybilności dla rdzenia oraz presetu platformowego |

Pakiet dostarcza moduły ESM oraz deklaracje typów z flagą `sideEffects: false`. Nie zawiera
importów wbudowanych modułów Node, biblioteki JWT, kontenera Titan, Reacta ani narzędzi do zapytań
sieciowych. Importy ze szczegółowych podścieżek oraz import nazwany z głównego modułu w pełni
obsługują tree shaking. Zaimportowanie funkcji pomocniczych uprawnień nie konstruuje hierarchii platformowej.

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

Ranga i dziedziczenie odpowiadają na różne pytania. `level` porządkuje widoczność,
moderację oraz przypisywanie ról. `inherits` jawnie dodaje możliwości. Recenzent
ma wyższą rangę niż autor, ale nie dziedziczy uprawnień autora. Role badawcze i klienckie
o równej randze mogą pozostać niezależne. Dziedziczenie musi być acykliczne; nieznani
rodzice, nieprawidłowe rangi oraz puste definicje powodują błąd na etapie konstruowania.

Definicje są kopiowane, a rozwinięcia wyliczane z wyprzedzeniem. Zwracane tablice nie mogą
zmodyfikować polityki. Niezależne aplikacje mogą ponownie wykorzystywać te same nazwy ról
bez globalnej konfiguracji ani współdzielonego stanu.

| Operacja | Kontrakt |
| --- | --- |
| `rolePriority(role)` | Znana ranga; `-1` dla nieznanej roli, wartości null lub undefined |
| `effectiveLevel(roles)` | Najwyższa rozpoznana ranga; `-1`, gdy żadna nie istnieje |
| `canSeeRole(actorRoles, targetRole)` | Znana rola docelowa na poziomie rangi aktora lub poniżej |
| `canModerateRole(actorRoles, targetRole)` | Znana rola docelowa ściśle poniżej rangi aktora |
| `visibleRolesFor(actorRoles, candidates)` | Filtruje kandydatów według widoczności |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Znani kandydaci możliwi do przypisania w ramach rangi; wyklucza podaną bieżącą rolę |
| `expandRoles(role)` / `expandRoleSet(roles)` | Stabilne, zdeduplikowane rozwinięcie dziedziczenia |
| `priorities` | Zamrożona mapa bez prototypu dla adapterów, takich jak generowanie SQL |

Nieznane role nigdy nie stają się celami widoczności, moderacji ani przypisywania.
Rozwijanie zachowuje nieznane deklaracje dla aplikacji z niezależnymi rolami;
zachowanie samego ciągu znaków nie nadaje mu żadnych uprawnień. Uwierzytelnij podmiot
przed wywołaniem polityki i zweryfikuj utrwalone nadania względem swojego katalogu.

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

`PermissionDefinition<Scope>` zachowuje słownik zakresów aplikacji. Pola
`domain`, `category`, `label`, `description` oraz `risk` wspierają interfejsy
administracyjne i nie wpływają na dopasowywanie. Ogranicz katalog do odpowiedniego
zakresu przed walidacją nowego nadania. Walidator akceptuje znak `*`, dlatego osobno
egzekwuj, kto ma prawo go delegować.

## Wybierz jawnie semantykę dopasowywania {#select-matching-semantics-explicitly}

| Nadanie → wymagane | `explicit` | `hierarchical` (domyślny) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, zgodność warstwy transportu | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → dowolny klucz | true | true |

Kropki wyznaczają hierarchię; dwukropki są zwykłymi znakami dosłownymi. Nie ma ogólnego
języka wzorców glob ani wyrażeń regularnych. Znaczenie symbolu wieloznacznego mają wyłącznie
pełne `*` oraz sufiks `.*`. W katalogu aplikacji preferuj zwalidowane, niepuste konkretne klucze.

`permissionGrants` porównuje pojedyncze nadanie. `hasPermission` przeszukuje listę w poszukiwaniu
jednego wymaganego klucza. `createPermissionChecker` tworzy jednorazową migawkę nadań, wykorzystuje
dokładne wyszukiwanie w strukturze Set i sprawdza granice wyznaczone przez kropki w wymaganym kluczu.
Dzięki temu powtarzane sprawdzenia nie skanują za każdym razem wszystkich nadań. Po zmianie podmiotu
lub nadań utwórz obiekt sprawdzający na nowo; nie przechowuj globalnego obiektu sprawdzającego między żądaniami.

`hasAllPermissions` i `hasAnyPermission` kompilują uprawnienia raz na wywołanie. Puste wymagania
spełniają warunek „wszystkie z” (all-of) i nie spełniają warunku „którykolwiek z” (any-of).
`resolvePermissions` zwraca rozpoznane efektywne klucze w kolejności z katalogu. `expandWildcards`
to funkcja pomocnicza zapewniająca zgodność: rozwija symbole wieloznaczne, ale zachowuje
konkretne nadania w oryginalnej postaci, w tym te niezarejestrowane.

## Zestaw uwierzytelnianie i egzekwowanie uprawnień {#compose-authentication-and-enforcement}

- W przypadku sesji nieprzezroczystych (opaque sessions) wczytaj konto i nadania z adaptera
  sesji, a następnie oceń czystą politykę. JWT oraz Titan Auth nie są potrzebne.
- W przypadku [predefiniowanego ustawienia shared-session](../titan/modules/shared-session.md) przekaż
  `roleExpander: rolePolicy.expandRoleSet`. Używaj tej samej definicji podczas wystawiania
  oraz weryfikacji tokenu. Wystawcę, przestrzeń nazw sesji oraz politykę unieważniania
  pozostaw w adapterze uwierzytelniania.
- W bramce `@Auth` w Netron dopasowywanie uprawnień pozostaje w trybie **explicit**. Jej istniejące
  funkcje pomocnicze delegują teraz wywołania do tego rdzenia bez zmiany kontraktu transportowego.
- W interfejsie użytkownika używaj tego samego katalogu i mechanizmu dopasowywania do decydowania,
  które akcje wyświetlić. Każda mutacja nadal wymaga decyzji po stronie serwera względem aktualnych
  uprawnień.

Przed przypisaniem roli sprawdź, czy aktor może moderować bieżącą rolę celu, zweryfikuj
żądaną rolę względem dozwolonych opcji oraz wyegzekwuj reguły dotyczące samoedycji i dzierżawcy (tenanta).
Same opcje listy rozwijanej nie stanowią zabezpieczenia dostępu. W filtrowaniu SQL odrzucaj
nieznane rangi docelowe przed porównaniem poziomów: samo `-1 <= 3` błędnie ujawniłoby
nieznane role. W razie niepowodzenia odczytu polityki odmów dostępu; pusta lista wykluczeń
oznacza nieograniczone nadanie.

Tożsamości usługowe są oddzielone od hierarchii ról użytkowników. Deklaracja o nazwie
`service_role` sama w sobie nie uwierzytelnia maszyny ani nie omija polityki zasobów.
Jedynie zaufana granica uwierzytelniania może ustanowić taką tożsamość.

## Opcjonalny preset platformowy i migracja {#optional-platform-preset-and-migration}

Preset eksportuje `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`,
`rolePriority`, `effectiveLevel`, `canSeeUserWithRole`,
`canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`,
`expandRoles` oraz `expandRoleSet`.

Jego rangi to `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`,
`superadmin: 4`. Rola security dziedziczy wyłącznie po user; admin łączy moderację oraz
security. Wycofana deklaracja `boss` rozwija się do `user` dla zachowania zgodności, ale
nie ma niezależnej rangi ani możliwości przypisania. Nieznane deklaracje przechodzą przez
rozwinięcie, nie stając się przypisywalnymi rolami platformowymi.

Dotychczasowe importy `titan-auth/access` pozostają wspierane. Nowa współdzielona polityka
UI/serwera powinna importować bezpośrednio `access/permissions` oraz `access/roles` albo
`access/platform`. Istotnym zaostrzeniem jest odrzucanie nieznanych ról docelowych. Istniejące
prawidłowe role platformowe i wzorce uprawnień zachowują swoje działanie. Podczas migracji
świadomie utrzymuj rozdział między trybem explicit w Netron a trybem hierarchical w aplikacji.

## Weryfikacja i budżet budowania {#verification-and-build-budget}

Uruchom `pnpm --filter @omnitron-dev/access test` oraz
`pnpm --filter @omnitron-dev/access check:bundle` w obszarze roboczym ze źródłami.
Sprawdzenie bundla kompiluje przeglądarkowy kod ESM, odrzuca zewnętrzne moduły uruchomieniowe
oraz niepożądane presety ról i egzekwuje limit 8 KiB po minifikacji na każdy testowany punkt wejścia.
Przy użyciu esbuild 0.28.2 zestaw testowy (fixture) mechanizmu sprawdzania uprawnień zajmuje
328 bajtów po minifikacji / 242 bajty po kompresji gzip; zestaw testowy fabryki ról zajmuje
1 651 / 797 bajtów. Są to odizolowane zestawy testowe, a nie rozmiary bundli całych aplikacji
ani pomiary opóźnień.

Zestaw testów regresyjnych obejmuje niezależne hierarchie, cykle, nazwy odpowiadające
właściwościom prototypu, nieznane role, niemodyfikowalne migawki oraz pełną zgodność między
dopasowywaniem skompilowanym a pojedynczym nadaniem w obu trybach. Testy aplikacji klienckich
muszą również obejmować własność dzierżawcy (tenanta), unieważnianie tokenów/sesji oraz
egzekwowanie uprawnień na poziomie bazy danych.
