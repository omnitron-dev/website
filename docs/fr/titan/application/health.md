---
sidebar_position: 4
id: "fr/titan/application/health"
slug: "/fr/docs/titan/application/health"
title: "Santé"
description: "Vivacité, disponibilité et agrégation basée sur des indicateurs."
locale: "fr"
canonicalId: "titan/application/health"
canonicalSha256: "9c70ad52ba92683a"
---

# Santé {#health}

Une application Titan rapporte trois signaux indépendants :

| Signal                       | Question à laquelle il répond                                       | Signification d'un échec                                     |
| ---------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------ |
| **Vivacité (Liveness)**      | Le processus est-il en vie et réactif ?                             | Redémarrez-moi                                               |
| **Disponibilité (Readiness)**| Le répartiteur de charge doit-il m'envoyer du trafic maintenant ?   | Retirez-moi de la rotation, laissez-moi en cours d'exécution |
| **Santé (Healthy)**          | Chaque dépendance dont je dépends fonctionne-t-elle actuellement ?  | Investiguer ; service potentiellement dégradé                |

Le noyau expose directement une synthèse agrégée : `app.health()`
retourne un `IHealthStatus` combinant l'état de santé de chaque module enregistré,
et `app.checkHealth(moduleName)` retourne l'état d'un module particulier.
L'enregistrement d'indicateurs plus riches et les sondes HTTP proviennent du
module de l'écosystème [`titan-health`](../modules/health).

## Lire l'état de santé depuis l'intérieur de l'application {#reading-health-from-inside-the-app}

`titan-health` fournit un `HealthService` et enregistre des indicateurs auprès de
l'application. Injectez-le là où vous devez lire l'état de santé agrégé :

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HEALTH_SERVICE_TOKEN, type HealthService }
  from '@omnitron-dev/titan-health';

@Service({ name: 'Admin' })
class AdminService {
  constructor(@Inject(HEALTH_SERVICE_TOKEN) private readonly health: HealthService) {}

  @Public()
  async status() {
    return this.health.check();
  }
}
```

La structure exacte de la valeur de retour et les noms des jetons se trouvent dans le
paquet `titan-health` — consultez son code source pour connaître l'API canonique.

## Indicateurs {#indicators}

Un *indicateur* répond à la question « cette dépendance est-elle saine ? ». L'agrégateur
collecte les indicateurs auprès des sources enregistrées et les combine selon la
règle du pire état l'emportant :

| Composition                               | Résultat    |
| ----------------------------------------- | ----------- |
| Tous `healthy`                            | `healthy`   |
| Au moins un `degraded`, aucun `unhealthy` | `degraded`  |
| Au moins un `unhealthy`                   | `unhealthy` |

`degraded` signale un avertissement ; `unhealthy` signale l'échec d'une vérification. La disponibilité (readiness)
détermine si l'application peut traiter une charge de travail particulière. Une défaillance
opérationnelle ne doit pas devenir un simple avertissement uniquement parce que d'autres vérifications réussissent, et un avertissement
doit rester visible lorsque la disponibilité autorise le trafic.

## Ajouter un indicateur {#adding-an-indicator}

L'interface d'indicateur et l'utilitaire d'enregistrement se trouvent dans
`titan-health`. Typiquement :

```typescript
import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator } from '@omnitron-dev/titan-health';

@Injectable()
export class StripeHealth implements IHealthIndicator {
  // Required. `registerIndicator` throws BadRequest without it —
  // it is also the key the indicator is reported under.
  readonly name = 'stripe';

  constructor(private readonly stripe: Stripe) {}

  async check() {
    try {
      await this.stripe.balance.retrieve();
      return { status: 'healthy' as const };
    } catch (e) {
      return {
        status:  'degraded' as const,
        details: { error: String(e) },
      };
    }
  }
}
```

Enregistrez-le ensuite. Il existe deux voies, et elles ne sont pas équivalentes :

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

Le tableau `indicators` instancie les classes **sans arguments**
(`new IndicatorClass()`), de sorte que `StripeHealth` enregistré de cette manière
obtiendrait `stripe === undefined` et échouerait lors de sa première vérification plutôt qu'à
l'enregistrement. Utilisez-le pour les indicateurs qui n'ont besoin de rien ; résolvez les
autres via l'injection de dépendances (DI) et transmettez l'instance.

## Vivacité (liveness) vs disponibilité (readiness) {#liveness-vs-readiness}

Le noyau les sépare intentionnellement. Deux scénarios rendent cette
distinction importante :

- **Démarrage lent** — votre application est en vie (vivacité ✓), mais elle est encore en train de préchauffer
  ses caches et de se connecter aux dépendances (disponibilité ✗). L'orchestrateur
  doit maintenir le processus en cours d'exécution, mais ne pas encore lui envoyer
  de trafic.
- **Défaillance transitoire d'une dépendance** — votre application est en vie (vivacité ✓)
  et pourrait servir des réponses en cache (disponibilité ✓), mais Stripe est hors service
  (santé ✗). L'orchestrateur doit maintenir le flux de trafic ; le
  système de supervision doit déclencher une alerte.

Si vous fusionnez ces signaux en un seul, l'orchestrateur
redémarrera votre application (ce qui transforme une situation gérable en problème) au moindre incident d'une dépendance.

## Origine des données pendant le développement {#data-origin-during-development}

L'exécution depuis l'arbre de travail et une version immuable installée fournissent des
preuves d'origine différentes. Un processus actif ou une sonde de santé réussie n'établit pas
que les données proviennent d'un artefact vérifié. Signalez l'origine séparément de la disponibilité
de la base de données, du transport et des workers.

Rendez explicite la politique de disponibilité (readiness) de l'application. Une charge de travail qui exige
des producteurs vérifiés doit rejeter par défaut l'absence de preuve d'origine. Une pile de
développement locale peut explicitement autoriser la disponibilité opérationnelle tout en conservant un
avertissement sur l'origine. Ce choix ne doit pas modifier la provenance persistée, réétiqueter d'anciens
enregistrements ni admettre des observations non vérifiées auprès de consommateurs qui exigent des données vérifiées.
Ne déduisez pas cette exception simplement à partir d'un nom de projet ou d'une variable d'environnement
manquante.

Préservez la gravité des vérifications à travers chaque adaptateur : un avertissement reste un avertissement dans
l'état de santé du processus, la CLI et la Console ; toute dépendance réellement défaillante reste un échec.
Documentez ce qu'un opérateur peut utiliser dès maintenant, quelles preuves font défaut et ce qui
permettrait de lever l'avertissement. Testez les deux politiques via le chargeur de configuration réel
et l'adaptateur partagé d'état de santé du processus.

## Routes de sondes {#probe-routes}

`@omnitron-dev/titan-health` ne monte **pas** lui-même les routes HTTP `/healthz` ou `/readyz`
— il expose le service RPC Netron `Health@1.0.0` (`live()`,
`ready()`, `check()`, etc.). Le transport HTTP de Netron expose séparément un
point de terminaison intégré `GET /health`. Pour exposer des sondes HTTP Kubernetes sur `/healthz`
et `/readyz`, montez des routes HTTP gérées par l'hôte qui délèguent à `HealthService`
(`healthService.live()` et `healthService.ready()`) et associent le statut au code HTTP
`200` / `503`.

Pour Kubernetes (exemple une fois que votre hôte expose ces routes) :

```yaml
livenessProbe:
  httpGet: { path: /healthz, port: 3000 }
  initialDelaySeconds: 5
  periodSeconds: 10

readinessProbe:
  httpGet: { path: /readyz, port: 3000 }
  initialDelaySeconds: 0
  periodSeconds: 3
```

## Arrêt programmatique en cas d'état défaillant {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` retourne le statut agrégé `IHealthStatus`
(`{ status, message?, modules?, details? }`) ; `app.checkHealth(name)`
retourne le statut d'un seul module. Notez que `HealthCheck`
(`'health:check'`) est un événement réservé que le noyau n'émet pas de lui-même
— déclenchez les vérifications de santé en appelant `app.health()` (par exemple depuis une
sonde de disponibilité ou à intervalle régulier), et non en vous y abonnant. Ce schéma
est rare — la plupart du temps, vous souhaiterez que la sonde de disponibilité gère cela
de manière transparente — mais il reste disponible lorsque vous en avez besoin.

## Anti-patrons {#anti-patterns}

- **Traitements lourds dans les indicateurs.** Les indicateurs sont appelés fréquemment
  (toutes les quelques secondes pour les sondes de disponibilité). Il doit s'agir de
  vérifications légères, et non de tests d'intégration complets.
- **Traiter chaque dépendance comme critique.** La plupart des dépendances
  devraient entraîner un état dégradé, pas un échec total. Un cache hors service ne signifie pas que vous
  ne pouvez pas servir de requêtes ; cela signifie simplement que vous les servez plus lentement.
- **Ignorer la vivacité (liveness).** Un processus bloqué par un interblocage (deadlock) mais qui continue
  à répondre à la sonde de vivacité ne sera pas redémarré. La vérification de vivacité doit
  solliciter suffisamment le chemin d'exécution des requêtes pour détecter une boucle d'événements
  bloquée.
