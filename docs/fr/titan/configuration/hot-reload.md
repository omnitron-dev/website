---
sidebar_position: 4
id: "fr/titan/configuration/hot-reload"
slug: "/fr/docs/titan/configuration/hot-reload"
title: "Rechargement à chaud de la configuration"
description: "Modifier la configuration sans redémarrer — quand, comment et les pièges à éviter."
locale: "fr"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "4860c704aec8f7c2"
---

# Rechargement à chaud de la configuration {#configuration-hot-reload}

Le service `ConfigWatcherService` surveille les sources de type fichier pour détecter les modifications. Lorsqu'un changement survient, il déclenche `ConfigService.reload()`, qui recharge **toutes** les sources, effectue éventuellement une nouvelle validation par rapport au schéma et notifie les abonnés enregistrés via `ConfigService.onChange()`.

Le modèle est volontairement simple, et il est utile d'en connaître le fonctionnement avant de vous appuyer dessus :

- L'abonnement passe par le callback `onChange(listener)` — les rechargements de `ConfigService` notifient `onChange()` et n'émettent **pas** `ApplicationEvent.ConfigChanged` sur le bus de l'application (`ApplicationEvent.ConfigChanged` est émis uniquement par `app.configure()` / `app.setConfig()`).
- Le système de surveillance utilise `fs.watch` de Node ; il n'existe **aucune** option de polling ni de debounce.
- Une modification de fichier recharge et revalide l'**ensemble** de la configuration et émet **un seul** événement — il n'y a pas de comparaison clé par clé.

Le reste de cette page détaille chacun de ces points, avec des références au code source dans
[`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.46/packages/titan/src/modules/config).

## Quand utiliser le rechargement à chaud {#when-hot-reload-is-the-right-tool}

Il évite un cycle de redémarrage. Il est utile pour :

- **Les feature flags.** Activer ou désactiver une fonctionnalité sans redéployer.
- **Les seuils de limitation de débit.** Durcir ou assouplir les limites pendant un incident.
- **Les niveaux de journalisation.** Passer à `debug` pour diagnostiquer un problème en production.
- **Les TTL de cache.** Ajuster les durées sans invalider le cache.

C'est le **mauvais** outil pour :

- **Les chaînes de connexion aux bases de données.** Un pool de connexions actif ne peut pas être remplacé sans interrompre les appels en cours.
- **Les identités de service.** Renommer `users@1.0.0` à la volée casse tous les clients connectés.
- **Les modifications de schéma.** Le framework s'attend à ce que le schéma reste stable entre le démarrage et l'arrêt.

Dans ces cas où l'outil n'est pas adapté, redémarrez le processus.

## Activation {#enabling}

La surveillance de fichiers est **activée uniquement sur demande** (opt-in). Activez-la avec `watchForChanges` :

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

Omettez cette option (ou définissez-la à `false`) pour désactiver la surveillance. Lors de `onInit`,
`ConfigService` n'attache le watcher que si `watchForChanges`
est évalué à vrai et qu'un service de surveillance est présent ; c'est le gestionnaire de changement du watcher qui appelle `reload()` (le câblage du watcher dans `ConfigService.onInit`, et
`ConfigService.handleConfigChange`). Seules les sources `file` sont surveillées — `ConfigWatcherService`
filtre la liste des sources sur `type === 'file'` et ignore les autres
(`ConfigWatcherService.watch`).

## S'abonner aux changements {#subscribing-to-changes}

Enregistrez un écouteur avec `ConfigService.onChange()`. Cette méthode ajoute
l'écouteur à un `Set` interne et retourne une fonction de désabonnement qui
le retire (`ConfigService.onChange`) — appelez-la dans `onDestroy` pour
éviter les fuites mémoire. `ConfigService` n'émet pas `ApplicationEvent.ConfigChanged`,
donc `onChange()` constitue le mécanisme d'abonnement pour les rechargements de fichiers et les mises à jour via `config.set()`.

```typescript
import { Inject } from '@omnitron-dev/titan';
import { CONFIG_SERVICE_TOKEN, type ConfigService } from '@omnitron-dev/titan/module/config';

@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  // ConfigModule registers ConfigService under CONFIG_SERVICE_TOKEN (not by class token)
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  async onInit() {
    this.applyTtl(this.config.get<number>('cache.ttlMs'));

    this.unsubscribe = this.config.onChange((event) => {
      // A file reload emits a single whole-config event
      // (event.path === ''); re-read the key you care about.
      this.applyTtl(this.config.get<number>('cache.ttlMs'));
    });
  }

  async onDestroy() {
    this.unsubscribe?.();
  }

  private applyTtl(ms: number) {
    this.cache.setDefaultTtl(ms);
  }
}
```

L'écouteur reçoit un `IConfigChangeEvent` :

```typescript
interface IConfigChangeEvent {
  path:      string;   // dotted path; '' for a whole-config reload
  oldValue:  any;
  newValue:  any;
  source:    string;   // e.g. 'reload' or 'runtime'
  timestamp: Date;     // a Date, not epoch ms
}
```

## Ce qui est émis {#what-gets-emitted}

Une modification de fichier déclenche un `reload()` complet, qui émet **un seul** événement
avec `path: ''`, `source: 'reload'`, et `oldValue` / `newValue`
contenant l'intégralité de l'ancien et du nouvel objet de configuration — il n'effectue **pas**
de comparaison ni d'émission par clé feuille (dans `ConfigService.reload`). Un
appel programmatique à `config.set(path, value)` constitue l'autre voie d'émission : il
déclenche un événement ciblé pour ce `path` avec `source: 'runtime'`,
transportant l'ancienne et la nouvelle valeur à ce chemin (`ConfigService.set`).

Ainsi, dans un gestionnaire `onChange`, testez `event.source` (ou
`event.path === ''`) et relisez les clés spécifiques qui vous intéressent depuis
`ConfigService` plutôt que de compter sur une charge utile par clé lors d'un rechargement de fichier.

## Validation lors du rechargement {#validation-on-reload}

`reload()` ne revalide que lorsque `validateOnStartup` est activé et qu'un
schéma est présent (`validateOnStartup` dans `ConfigService`). Dans ce cas, un rechargement
qui échoue à la validation est **rejeté** — `reload()` restaure la
configuration précédente et lève une exception, afin que l'application en cours d'exécution conserve ses
dernières valeurs valides connues (la branche de validation de `ConfigService.reload`). Le rechargement est
déclenché depuis le gestionnaire de changement du watcher (`handleConfigChange`),
qui appelle `reload()` avec `await` dans un bloc `try/catch` et journalise l'échec
au lieu de le propager (`ConfigService.handleConfigChange`).

Cela signifie qu'une faute de frappe dans un fichier de configuration ne fait pas planter l'application en cours d'exécution.
Vous voyez l'erreur dans les logs, corrigez le fichier, et la modification suivante
s'applique.

> Note : si `validateOnStartup` n'est **pas** activé, un rechargement remplace
> la configuration sans condition. Activez `validateOnStartup` si vous
> souhaitez que les rechargements invalides soient rejetés.

## Atomicité {#atomicity}

`reload()` recharge et fusionne *l'ensemble de la configuration*, exécute la validation,
puis remplace le résultat de manière atomique. Il n'existe aucun état intermédiaire
où la moitié des clés serait mise à jour et l'autre non. Un unique
événement `onChange` portant sur toute la configuration est émis après le remplacement.

## Mécanisme de surveillance {#watch-mechanism}

Le watcher résout le chemin de chaque source de fichier et ouvre un `fs.watch`
Node dessus, en dédupliquant les chemins déjà surveillés
(`ConfigWatcherService.watch`). Il réagit aux événements `fs.watch`
dont le `eventType` vaut `'change'`, en rappelant `ConfigService` pour
recharger. Il n'y a aucune option d'intervalle de polling ni de debounce — l'événement
de modification déclenche directement un rechargement, si bien qu'une rafale d'écritures rapides peut provoquer
plusieurs rechargements. `unwatch()` ferme chaque `FSWatcher` et vide
l'ensemble suivi (`ConfigWatcherService.unwatch`) ; `ConfigService`
l'appelle à la fois dans `onStop` et dans `onDestroy`. Sur les systèmes de fichiers où
`fs.watch` n'est pas fiable (certains montages NFS), privilégiez un déploiement avec redémarrage sur changement
ou une source `remote`.

## Considérations multi-pods {#multi-pod-considerations}

Le rechargement à chaud modifie la configuration **uniquement sur le pod où le fichier a été
modifié**. Pour les déploiements multi-pods :

- Utilisez un outil de configuration qui pousse les changements vers tous les pods (par exemple un ConfigMap K8s +
  redémarrage de pod), ou associez une source `remote` à un appel explicite à `config.reload()`
  planifié ou déclenché par webhook.
- Ou redémarrez les pods lors d'un changement de configuration — vous perdez l'avantage du rechargement à chaud,
  mais vous gagnez en cohérence entre les pods.

Notez que le type de source `remote` récupère les données une fois par `load()` / `reload()` (il
n'effectue **pas** de polling automatique, et `ConfigWatcherService` ignore les sources
qui ne sont pas de type `file`).

## Anti-modèles {#anti-patterns}

- **Traiter le callback `onChange` comme transactionnel.** Si votre
  gestionnaire échoue en cours d'exécution, votre état devient incohérent. Rendez vos gestionnaires
  idempotents.
- **Redémarrer un pool à chaque événement de rechargement.** Un rechargement de fichier émet un
  événement global même lorsque la clé qui vous intéresse n'a pas changé.
  Comparez la valeur lue à la valeur actuelle avant d'agir.
- **Des singletons mutables lisant la configuration dans les chemins critiques.** Lisez-la une fois dans
  `onInit` et mettez-la à jour dans `onChange`. Relire à chaque appel fait payer
  le coût de recherche indéfiniment.
- **Oublier de se désabonner.** `onChange` retourne une fonction de nettoyage ; appelez-la
  dans `onDestroy`.

→ Retour à la [Vue d'ensemble de la configuration](./overview.md).
