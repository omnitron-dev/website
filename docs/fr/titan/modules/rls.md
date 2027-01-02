---
id: "fr/titan/modules/rls"
slug: "/fr/docs/titan/modules/rls"
title: "Gardes de contexte RLS"
description: "Les décorateurs de garde de contexte fournis, leur sémantique de contournement et la frontière avec les politiques de base de données."
locale: "fr"
canonicalId: "titan/modules/rls"
canonicalSha256: "52b0a5767a2f1024"
---

# Gardes de contexte RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` est un point d'entrée public pour les décorateurs
de garde. Malgré son chemin, il n'exporte pas de `RlsModule` à enregistrer.
Les décorateurs lisent directement le contexte `@kysera/rls` courant.

```typescript
import { RequireRlsContext } from '@omnitron-dev/titan/module/rls';

class TenantReports {
  @RequireRlsContext({ requireUser: true, requireTenant: true })
  async list() {
    // Query a repository whose row policies are configured separately.
    return [];
  }
}
```

Établissez un contexte de confiance avant d'appeler la méthode. Un contexte fourni
à partir de données de requête non vérifiées ne constitue pas une frontière d'autorisation.

## Gardes et comportement {#guards-and-behaviour}

| Export | Vérification |
| --- | --- |
| `RequireRlsContext(options?)` | Le contexte existe, ainsi que les exigences sélectionnées d'utilisateur, de locataire, de rôle et de permission |
| `RequireUser()` | Le contexte possède un utilisateur |
| `RequireTenant()` | Le contexte possède un locataire |
| `RequireRole(role)` | Le contexte possède un utilisateur et le rôle nommé |
| `RequirePermission(permission)` | Le contexte possède un utilisateur et la permission nommée |
| `RequireAdmin()` | Le contexte est explicitement marqué `auth.isSystem` ; une simple chaîne de rôle `admin` ne suffit pas |
| `RlsProtected(message?)` | Un contexte RLS quelconque est présent |
| `getRlsGuardRequirements(target, key)` | Lit les métadonnées de garde déclarées |
| `RlsGuardError` | Erreur levée lorsqu'une exigence de garde n'est pas satisfaite |
| `RLS_GUARD_METADATA_KEY` | Clé de métadonnées contenant les exigences déclarées |

`RequireRlsContextOptions` accepte `requireUser`, `requireTenant`,
`roles`, `permissions` et `message`. Au sein de `roles` et de `permissions`,
l'implémentation accepte **n'importe quelle** entrée correspondante. Si vous fournissez les deux groupes,
chacun des deux doit réussir. Un contexte de confiance doté de `auth.isSystem`
**contourne ces vérifications**.

L'enveloppe est asynchrone. Attendez les méthodes protégées par un garde et testez aussi bien les appels acceptés
que les appels rejetés.

## Relier l'authentification Netron au contexte RLS {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` exporte les assistants d'exécution qui associent un
`AuthContext` Netron authentifié à une portée d'exécution `@kysera/rls`
(`@omnitron-dev/titan-database/rls` réexporte également `mapAuthToRLSContext`,
`withAuthRLSContext`, `withSystemRLSContext` et `RlsGuardError`, tandis que
`getCurrentRLSAuthContext` et `type AuthContext` sont exportés uniquement depuis
`@omnitron-dev/titan/netron/auth`) :

```typescript
import {
  mapAuthToRLSContext,
  withAuthRLSContext,
  withSystemRLSContext,
  getCurrentRLSAuthContext,
  RlsGuardError,
  type AuthContext,
} from '@omnitron-dev/titan/netron/auth';

export async function runTenantQuery<T>(
  auth: AuthContext,
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await withAuthRLSContext(auth, async () => {
      const current = getCurrentRLSAuthContext();
      if (!current) throw new Error('Missing RLS context');
      return run();
    });
  } catch (error) {
    if (error instanceof RlsGuardError) {
      throw new Error(`RLS guard denied: ${error.message}`);
    }
    throw error;
  }
}

// Explicit system scope for trusted background maintenance (bypasses RLS guards):
export async function runSystemMaintenance<T>(run: () => Promise<T>, tenantId?: string) {
  return withSystemRLSContext(run, tenantId);
}
```

Utilisez `mapAuthToRLSContext(auth, options?)` lorsque vous avez directement besoin de l'objet `RLSContext`
mappé, et réservez `withSystemRLSContext` aux tâches internes auditées.

## Trois frontières distinctes {#three-separate-boundaries}

1. [L'authentification RPC](../netron/authentication.md) établit l'identité.
2. Un garde de contexte contrôle si une méthode peut s'exécuter dans ce contexte.
3. [La RLS de base de données](./database.mdx) restreint les lignes lues ou écrites.

Un décorateur seul n'installe pas de politiques de lignes en base de données, ne démarre pas de
transaction et ne propage pas l'identité lors d'un appel distant. Testez l'isolation
des locataires à la frontière du dépôt, y compris en cas de contexte manquant et de
requête inter-locataires.

La [passerelle RLS](../../auth/rls-bridge.md) plus large est une proposition de conception
pour la composition. Ses extensions de versionnement des permissions et de suivi d'activité
sont distinctes de ces gardes fournis.
