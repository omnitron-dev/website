---
sidebar_position: 4
id: "fr/titan/configuration/hot-reload"
slug: "/fr/docs/titan/configuration/hot-reload"
title: "Rechargement à chaud de la configuration"
description: "Modifier la configuration sans redémarrer — quand l'utiliser, comment faire et les pièges à éviter."
locale: "fr"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "46185e8ef954d897"
---

# Rechargement à chaud de la configuration {#configuration-hot-reload}

Le service `ConfigWatcherService` surveille les modifications des sources de fichiers. Lorsqu'un changement est détecté, il déclenche `ConfigService.reload()`, qui recharge **toutes** les sources, les revalide éventuellement par rapport au schéma et notifie les abonnés enregistrés via `ConfigService.onChange()`.

Le modèle est délibérément simple, et il est utile d'en connaître la structure avant de vous appuyer dessus :

- L'abonnement passe par le callback `onChange(listener)` — il n'y a **aucun** événement `config:changed` sur le bus de l'application.
- L'observateur utilise `fs.watch` de Node ; il n'y a **aucune** option d'interrogation périodique (polling) ni de temporisation (debounce).
- Une modification de fichier recharge et revalide **l'ensemble** de la configuration et émet **un seul** événement — il n'y a pas de comparaison clé par clé.

La suite de cette page détaille chacun de ces points, avec des références vers le code source dans
[`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.40/packages/titan/src/modules/config).

## Quand utiliser le rechargement à chaud {#when-hot-reload-is-the-right-tool}

Il évite un cycle de redémarrage. C'est utile pour :

- **Les indicateurs de fonctionnalités (feature flags).** Activer ou désactiver une fonctionnalité sans redéployer.
- **Les seuils de limitation de débit.** Durcir ou assouplir les limites pendant un incident.
- **Les niveaux de journalisation.** Passer à `debug` pour diagnostiquer un problème en production.
- **Les durées de vie (TTL) du cache.** Les ajuster sans invalider le cache.

C'est en revanche le **mauvais** outil pour :

- **Les chaînes de connexion aux bases de données.** Un pool de connexions actif ne peut pas être remplacé sans interrompre les requêtes en cours.
- **Les identités de service.** Renommer `users@1.0.0` à la volée casse tous les clients connectés.
- **Les modifications de schéma.** Le framework s'attend à ce que le schéma reste stable entre le démarrage et l'arrêt.

Dans ces derniers cas, redémarrez le processus.

## Activation {#enabling}

La surveillance de fichiers est **optionnelle** (opt-in). Activez-la avec `watchForChanges` :

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

Omettez cette option (ou définissez-la à `false`) pour désactiver la surveillance. Lors de `onInit`, `ConfigService` n'attache l'observateur que si `watchForChanges` est évalué à vrai (truthy) et qu'un service d'observation est présent ; c'est le gestionnaire de changement de l'observateur qui appelle `reload()` (câblage de l'observateur dans `ConfigService.initialize` et `ConfigService.handleConfigChange`). Seules les sources de type `file` sont surveillées — `ConfigWatcherService` filtre la liste des sources sur `type === 'file'` et ignore les autres (`ConfigWatcherService.watch`).

## S'abonner aux modifications {#subscribing-to-changes}

Enregistrez un écouteur avec `ConfigService.onChange()`. Cette méthode ajoute l'écouteur à un `Set` interne et retourne une fonction de désabonnement qui le retire (`ConfigService.onChange`) — appelez-la dans `onDestroy` pour éviter les fuites mémoire. Il n'y a **aucun** événement `config:changed` sur le bus de l'application ; le callback est l'unique mécanisme d'abonnement.

```typescript
@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  constructor(private readonly config: ConfigService) {}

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

Une modification de fichier déclenche un `reload()` complet, qui émet **un seul** événement avec `path: ''`, `source: 'reload'`, et `oldValue` / `newValue` contenant l'intégralité de l'ancien et du nouvel objet de configuration — il n'y a **pas** de comparaison ni d'émission clé par clé (dans `ConfigService.reload`). L'appel programmatique `config.set(path, value)` constitue l'autre voie d'émission : il déclenche un événement ciblé pour ce `path` avec `source: 'runtime'`, transportant l'ancienne et la nouvelle valeur à ce chemin (`ConfigService.set`).

Par conséquent, dans un gestionnaire `onChange`, effectuez votre branchement selon `event.source` (ou selon `event.path === ''`) et relisez les clés spécifiques qui vous intéressent depuis `ConfigService`, plutôt que de compter sur une charge utile clé par clé lors d'un rechargement de fichier.

## Validation lors du rechargement {#validation-on-reload}

`reload()` ne revalide que lorsque `validateOnStartup` est défini et qu'un schéma est présent (`validateOnStartup` dans `ConfigService`). Dans ce cas, un rechargement qui échoue à la validation est **rejeté** — `reload()` restaure la configuration précédente et lève une erreur, de sorte que l'application en cours d'exécution conserve ses dernières valeurs valides connues (la branche de validation de `ConfigService.reload`). Le rechargement est déclenché depuis le gestionnaire de changement de l'observateur (`handleConfigChange`), qui exécute `await` sur `reload()` à l'intérieur d'un bloc `try/catch` et journalise l'échec au lieu de le propager (`ConfigService.handleConfigChange`).

Cela signifie qu'une faute de frappe dans un fichier de configuration ne fait pas planter l'application en cours d'exécution. Vous voyez l'erreur dans les journaux, vous corrigez le fichier et la modification suivante s'applique.

> Remarque : si `validateOnStartup` n'est **pas** activé, un rechargement remplace la configuration de manière inconditionnelle. Activez `validateOnStartup` si vous souhaitez que les rechargements invalides soient rejetés.

## Atomicité {#atomicity}

`reload()` recharge et fusionne *l'ensemble de la configuration*, exécute la validation, puis remplace le résultat de manière atomique. Il n'existe aucun état intermédiaire où la moitié des clés serait mise à jour et l'autre non. Un unique événement `onChange` portant sur toute la configuration est émis après le basculement.

## Mécanisme de surveillance {#watch-mechanism}

L'observateur résout le chemin de chaque source de fichier et ouvre un `fs.watch` Node dessus, en dédupliquant les chemins déjà surveillés (`ConfigWatcherService.watch`). Il réagit aux événements `fs.watch` dont le `eventType` est `'change'`, en rappelant `ConfigService` pour effectuer le rechargement. Il n'y a aucune option d'intervalle d'interrogation ou de temporisation — l'événement de modification déclenche directement un rechargement, si bien qu'une rafale d'écritures rapides peut provoquer plusieurs rechargements. `unwatch()` ferme chaque `FSWatcher` et vide l'ensemble suivi (`ConfigWatcherService.unwatch`) ; `ConfigService` l'appelle à la fois dans `onStop` et `onDestroy`. Sur les systèmes de fichiers où `fs.watch` n'est pas fiable (certains montages NFS), privilégiez plutôt un déploiement avec redémarrage sur modification ou une source `remote`.

## Considérations multi-pods {#multi-pod-considerations}

Le rechargement à chaud modifie la configuration **uniquement sur le pod où le fichier a été modifié**. Pour les déploiements multi-pods :

- Utilisez un outil de configuration qui pousse les changements vers tous les pods (par exemple un ConfigMap Kubernetes avec redémarrage des pods, ou une source `remote` qui effectue une interrogation périodique).
- Ou redémarrez les pods lors des modifications de configuration — vous perdez le bénéfice du rechargement à chaud, mais vous gagnez en cohérence entre les pods.

Le type de source `remote` (expérimental) est conçu pour le cas de diffusion vers tous les pods ; il interroge périodiquement un serveur central.

## Anti-modèles {#anti-patterns}

- **Traiter le callback `onChange` comme transactionnel.** Si votre gestionnaire échoue en cours d'exécution, vous vous retrouvez dans un état incohérent. Rendez vos gestionnaires idempotents.
- **Redémarrer un pool à chaque événement de rechargement.** Un rechargement de fichier émet un événement sur toute la configuration même lorsque la clé qui vous intéresse n'a pas changé. Comparez la valeur lue avec la valeur actuelle avant d'agir.
- **Des singletons mutables lisant la configuration dans les chemins critiques.** Lisez la configuration une seule fois dans `onInit` et mettez-la à jour dans `onChange`. Lire à chaque appel paie en permanence le coût de la recherche.
- **Oublier de se désabonner.** `onChange` retourne une fonction de nettoyage ; appelez-la dans `onDestroy`.

→ Retour à la [Vue d'ensemble de la configuration](./overview.md).
