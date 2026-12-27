---
sidebar_position: 4
id: "fr/titan/application/health"
slug: "/fr/docs/titan/application/health"
title: "Santé"
description: "Vivacité, disponibilité, agrégation basée sur des indicateurs."
locale: "fr"
canonicalId: "titan/application/health"
canonicalSha256: "c5d16fd9d6df0f12"
---

# Santé {#health}

Une application Titan expose trois signaux indépendants :

| Signal | Question à laquelle il répond | Que signifie un échec |
| ------ | ----------------------------- | --------------------- |
| **Vivacité** (*Liveness*) | Le processus est-il en vie et réactif ? | Redémarrez-moi |
| **Disponibilité** (*Readiness*) | L'équilibreur de charge doit-il m'envoyer du trafic dès maintenant ? | Retirez-moi de la rotation, laissez-moi tourner |
| **Santé** (*Healthy*) | Chaque dépendance sur laquelle je m'appuie fonctionne-t-elle actuellement ? | Investiguer ; service potentiellement dégradé |

Le noyau expose directement une synthèse agrégée : `app.health()`
renvoie un `IHealthStatus` combinant l'état de santé de chaque module enregistré,
et `app.checkHealth(moduleName)` renvoie l'état d'un seul module. Un enregistrement
d'indicateurs plus riche ainsi que des sondes HTTP sont fournis par le module
de l'écosystème [`titan-health`](../modules/health).

## Lire l'état de santé depuis l'application {#reading-health-from-inside-the-app}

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

La forme exacte de la valeur de retour et les noms des jetons résident dans le
paquet `titan-health` — consultez son code source pour obtenir l'API canonique.

## Indicateurs {#indicators}

Un *indicateur* répond à la question « cette dépendance est-elle saine ? ». L'agrégateur
collecte les indicateurs depuis les sources enregistrées et les combine selon la règle
du pire statut qui l'emporte :

| Composition | Résultat |
| ----------- | -------- |
| Tous `healthy` | `healthy` |
| Au moins un `degraded`, aucun `unhealthy` | `degraded` |
| Au moins un `unhealthy` | `unhealthy` |

`degraded` signale un avertissement ; `unhealthy` signale l'échec d'une vérification. La
disponibilité décide si l'application peut servir une charge de travail particulière. Une
défaillance opérationnelle ne doit pas devenir un simple avertissement uniquement parce que
d'autres vérifications réussissent, et un avertissement doit rester visible lorsque la
disponibilité autorise le trafic.

## Ajouter un indicateur {#adding-an-indicator}

L'interface d'indicateur et l'utilitaire d'enregistrement résident dans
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

Le tableau `indicators` instancie avec **aucun argument**
(`new IndicatorClass()`), si bien que `StripeHealth` enregistré de cette façon
obtiendrait `stripe === undefined` et échouerait lors de sa première vérification plutôt
qu'à l'enregistrement. Utilisez-le pour les indicateurs qui n'ont besoin de rien ;
résolvez les autres via l'injection de dépendances et transmettez l'instance.

## Vivacité vs disponibilité {#liveness-vs-readiness}

Le noyau sépare ces deux signaux intentionnellement. Deux scénarios rendent cette
distinction importante :

- **Démarrage lent** — votre application est en vie (vivacité ✓), mais chauffe encore ses
  caches et se connecte aux dépendances (disponibilité ✗). L'orchestrateur doit garder le
  processus en cours d'exécution sans lui envoyer de trafic pour l'instant.
- **Défaillance transitoire d'une dépendance** — votre application est en vie (vivacité ✓)
  et pourrait servir des réponses en cache (disponibilité ✓), mais Stripe est indisponible
  (santé ✗). L'orchestrateur doit continuer à acheminer le trafic ; le système de
  surveillance doit déclencher une alerte.

Si vous fusionnez ces signaux en un seul, l'orchestrateur redémarrera votre application
(bonne situation → mauvaise situation) dès qu'une dépendance rencontre un hoquet.

## Origine des données pendant le développement {#data-origin-during-development}

L'exécution depuis l'arbre de travail et une version immuable installée fournissent des
preuves d'origine différentes. Un processus en cours d'exécution ou une sonde de santé
réussie n'établit pas que les données proviennent d'un artefact vérifié. Signalez
l'origine séparément de la disponibilité de la base de données, du transport et des
workers.

Rendez explicite la politique de disponibilité de l'application. Une charge de travail qui
exige des producteurs vérifiés doit rejeter par défaut les preuves d'origine manquantes.
Une pile de développement locale peut explicitement autoriser la disponibilité
opérationnelle tout en conservant un avertissement d'origine. Ce choix ne doit pas modifier
la provenance persistée, réétiqueter d'anciens enregistrements ni admettre des observations
non vérifiées auprès de consommateurs qui exigent des données vérifiées. Ne déduisez pas
cette exception simplement à partir d'un nom de projet ou d'une variable d'environnement
manquante.

Préservez la sévérité des vérifications à travers chaque adaptateur : un avertissement
reste un avertissement dans la santé du processus, la CLI et Console ; toute dépendance
réellement défaillante reste un échec. Documentez ce qu'un opérateur peut utiliser dès
maintenant, quelles preuves manquent et ce qui ferait disparaître l'avertissement. Testez
les deux politiques via le véritable chargeur de configuration et l'adaptateur partagé de
santé du processus.

## Routes de sonde {#probe-routes}

Lorsque `titan-health` est chargé avec sa prise en charge des sondes HTTP, il expose des
routes qui correspondent aux trois signaux (typiquement `/healthz`, `/readyz`, plus une
variante JSON détaillée). Les chemins exacts et les codes d'état sont configurés par
projet — consultez `titan-health`.

Pour Kubernetes (exemple) :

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

## Arrêt programmatique en cas d'état non sain {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` renvoie l'objet agrégé `IHealthStatus`
(`{ status, message?, modules?, details? }`) ; `app.checkHealth(name)`
renvoie l'état d'un seul module. Notez que `HealthCheck`
(`'health:check'`) est un événement réservé que le noyau n'émet pas de lui-même —
déclenchez les vérifications de santé en appelant `app.health()` (par exemple depuis une
sonde de disponibilité ou un intervalle), et non en vous y abonnant. Ce modèle est rare —
en général, vous souhaitez que la sonde de disponibilité gère cela de manière
transparente — mais il est disponible lorsque vous en avez besoin.

## Anti-patrons {#anti-patterns}

- **Traitements lourds dans les indicateurs.** Les indicateurs sont appelés fréquemment
  (toutes les quelques secondes pour les sondes de disponibilité). Ils doivent être des
  pings peu coûteux, pas des tests d'intégration complets.
- **Traiter chaque dépendance comme critique.** La plupart des dépendances devraient
  passer en état dégradé, pas en échec. Un cache indisponible ne signifie pas que vous ne
  pouvez plus servir de requêtes ; cela signifie que vous les servez plus lentement.
- **Ignorer la vivacité.** Un processus bloqué par un interblocage (*deadlock*) mais qui
  continue de répondre à la sonde de vivacité ne sera pas redémarré. La vivacité doit
  exercer suffisamment le chemin de requête pour détecter une boucle d'événements bloquée.
