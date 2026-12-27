---
sidebar_position: 5
id: "pl/auth/audit-trail"
slug: "/pl/docs/auth/audit-trail"
title: "Ścieżka audytu"
description: "Propozycja projektu dotyczącego rejestrowania, kto autoryzował akcję w aplikacji oraz jak powiązać ją z wpisem audytowym."
locale: "pl"
canonicalId: "auth/audit-trail"
canonicalSha256: "cf930197cb3c40dd"
---

# Ścieżka audytu {#audit-trail}

:::caution{title="Projekt RFC"}
Opisana tutaj ustrukturyzowana tabela `audit_logs` oraz dyscyplina pobierania aktora z JWT stanowią część planowanego stosu uwierzytelniania i autoryzacji. Obecnie Omnitron zapisuje aktywność operatorów wyłącznie w logu demona; typowana tabela audytu oraz poniższe funkcje pomocnicze są projektami referencyjnymi.
:::

Każda mutacja istotna z punktu widzenia autoryzacji trafia do platformowej tabeli `audit_logs`. Ścieżka audytu stanowi fundament rozliczalności platformy — bez niej rekonstrukcja zdarzeń po incydencie na zamkniętej, anonimowej platformie jest niemożliwa.

## Struktura {#shape}

```ts
interface NewAuditLog {
  actorId?: string;          // user.id (always from JWT — never from request body)
  actorType: 'user' | 'organization' | 'system' | 'admin';
  action: string;            // dot-separated event name
  targetType?: string;       // 'user' | 'employee' | 'organization' | 'shop' | …
  targetId?: string;
  details?: Record<string, unknown>;
  userAgent?: string;
}
```

Platforma mechanicznie chroni dwa niezmienniki:

1. **`actorId` jest zawsze pobierane ze zweryfikowanego JWT**
   (funkcja pomocnicza `actorId()` w `@yourorg/auth-utils`). NIGDY nie jest
   odczytywane z DTO żądania. Zamyka to całą klasę błędów polegających na
   podszywaniu się pod aktora (sfałszowanie DTO pozwalałoby przypisać
   własną akcję pod cudzym identyfikatorem).
2. **Tabela `audit_logs` należy do warstwy STRICT RLS**
   (`requireContext: true, allowUnfilteredQueries: false`).
   Surowe zapytanie `sql\`SELECT …\`` bez uwierzytelnionego kontekstu
   odmawia zwrócenia wierszy — jedynymi uprawnionymi zapisującymi są
   ścieżki kodu w warstwie serwisowej działające w kontekście prawdziwego JWT
   lub ścieżka awaryjna `'system'` (migracje, workery).

## Co jest rejestrowane {#what-gets-logged}

| Obszar | Prefiks akcji |
|-----------------------------------------------|------------------------------------------|
| Zawieszenie / ban / zmiana roli użytkownika | `admin.user.statusChanged`, `admin.user.roleChanged` |
| CRUD ról (platforma) | `admin.role.created`, `admin.role.updated`, `admin.role.deleted` |
| Nadpisania uprawnień platformowych per użytkownik | `admin.user.permissionGranted`, `admin.user.permissionRevoked`, `admin.user.permissionsReplaced` |
| Nadpisania uprawnień organizacyjnych per pracownik | `org.employee.permissionGranted`, `org.employee.permissionRevoked`, `org.employee.permissionsReplaced` |
| Wymuszone przekazanie własności organizacji (odzyskiwanie przez administratora) | `admin.org.ownership.forceTransferred` |
| Cykl życia organizacji (zatwierdzenie / zawieszenie / ban / weryfikacja) | `org.approved`, `org.suspended`, `org.banned`, `org.verificationUpdated` |
| Moderacja sklepu | `shop.approved`, `shop.suspended`, `shop.banned`, `commerce.shop.*` |
| Spory | `dispute.moderatorAssigned`, `dispute.resolved` |
| Auth (akcje uprzywilejowane na użytkowniku) | `auth.password.reset`, `auth.totp.disabled`, `auth.pgp.disabled`, `auth.sessions.revoked` |

Każda metoda RPC po stronie administratora, która mutuje zasób uprzywilejowany, albo zapisuje wpis bezpośrednio przez `AuditLogRepository.log()`, albo deleguje to do serwisu, który to robi (kanonicznym wzorcem są serwisy uprawnień per użytkownik w dokumencie [Nadpisania per użytkownik](./overrides.md)).

## Niezmiennik odzyskiwania i rejestrowania aktora {#recovery--actor-capture-invariant}

Interfejs odzyskiwania po stronie administratora
(`OrganizationsService.forceTransferOwnership`) wymaga od operatora
podania powodu `reason` (minimum 8 znaków) i zapisuje go w dzienniku
audytu wraz z identyfikatorem administratora wykonującego odzyskiwanie:

```ts
{
  actorId,                  // recovering admin (from JWT)
  actorType: 'admin',
  action: 'admin.org.ownership.forceTransferred',
  targetType: 'organization',
  targetId: orgId,
  details: { fromUserId, toUserId, reason },
}
```

Ten sam wzorzec obowiązuje w innych akcjach typu odzyskiwania; podanie
powodu jest wymuszane na poziomie schematu RPC-zod, dzięki czemu nigdy
nie staje się opcjonalne z przyzwyczajenia.

## Interfejs odczytu {#read-surface}

Interfejs administratora odczytuje dane za pośrednictwem serwisu RPC `Audit`:

- `/admin/audit` — globalny strumień zdarzeń, z możliwością filtrowania po
  `action`, `targetType`, `targetId` oraz zakresie dat.
- Zakładki audytu per użytkownik / per organizacja — to samo zapytanie,
  zawężone do konkretnej encji.

Sama ścieżka odczytu jest chroniona uprawnieniem `admin.audit.view` oraz
podwójnie zabezpieczona polityką STRICT RLS na tabeli `audit_logs`:

```ts
audit_logs: {
  policies: [
    allow('read', (ctx) => hasPermission(ctx.auth.permissions ?? [], 'admin.audit.view'), { name: 'adminAuditRead' }),
    deny(['create', 'update', 'delete'], undefined, { name: 'systemOnlyWrite' }),
  ],
  skipFor: ['system'],
  defaultDeny: true,
}
```

Wywołanie `deny(op, condition)` z `@kysera/rls` blokuje operację, gdy warunek
jest spełniony; wywołane bez warunku blokuje **zawsze**. W połączeniu z
`skipFor: ['system']` operacje zapisu są odrzucane dla każdej roli poza
`'system'`, dzięki czemu wpisy audytowe mogą być tworzone wyłącznie przez
autoryzowaną ścieżkę w warstwie serwisowej — nigdy przez surową instrukcję
INSERT wysłaną przez klienta.

## Redakcja danych {#redaction}

Dowolne obiekty `details` są zapisywane w niezmienionej postaci. Obowiązują dwie zasady:

1. **Nigdy nie umieszczaj haseł, sekretów ani tokenów.** Przyjęty format
   to `{ field: 'password', changed: true }` — rejestruj fakt zmiany pola,
   a nie jego wartość.
2. **W przypadku pól tekstowych o dowolnej treści** (np. `reason`) wartość
   pozostaje dokładnie taka, jaką wpisał operator. Dziennik audytu jest
   wewnętrzny i dostępny wyłącznie dla administratorów platformy.

Przebieg redakcji historycznych wpisów stanowi osobne zadanie wsadowe —
procedura została opisana w liście kontrolnej bezpieczeństwa.

## Zobacz też {#see-also}

- [Uprawnienia](./permissions.md) — `admin.audit.view` oraz rejestr, w
  którym się znajduje.
- [Most RLS](./rls-bridge.md) — gwarancje warstwy STRICT dla tabeli
  `audit_logs`.
- [Model mentalny](./mental-model.md) — jak audyt spina wszystkie cztery
  warstwy.
