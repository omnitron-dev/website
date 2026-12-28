---
sidebar_position: 3
id: "fr/deployment/kubernetes"
slug: "/fr/docs/deployment/kubernetes"
title: "Déploiement Kubernetes"
description: "Modèles de déploiement Kubernetes pour la production."
locale: "fr"
canonicalId: "deployment/kubernetes"
canonicalSha256: "ffee7765b56b37b4"
---

# Kubernetes {#kubernetes}

Pour la production à grande échelle. Le modèle : un Deployment par
application Titan, un StatefulSet pour le démon (avec son état
persistant), ainsi que Postgres et Redis managés en tant que clusters distincts.

## Topologie {#topology}

```mermaid
flowchart TB
  Ingress[Ingress / Gateway]
  Ingress --> APIsvc[Service: api]
  Ingress --> WebappSvc[Service: webapp]

  subgraph apps["Apps (one Deployment each)"]
    APIsvc --> ApiDeploy[Deployment: api<br/>replicas: 3]
    WebappSvc --> WebappDeploy[Deployment: webapp]
  end

  subgraph daemon["Omnitron daemon (StatefulSet)"]
    DaemonSts[Daemon Pod<br/>PVC: ~/.omnitron]
  end

  subgraph infra["Managed infrastructure"]
    PG[(Postgres<br/>managed)]
    Redis[(Redis<br/>managed)]
    S3[(S3<br/>managed)]
  end

  ApiDeploy --> PG
  ApiDeploy --> Redis
  ApiDeploy --> S3
  ApiDeploy -. report status .-> DaemonSts
  WebappDeploy --> DaemonSts
```

Dans Kubernetes, vous disposez de deux modèles valides :

| Modèle | Quand l'utiliser |
| ------- | ---- |
| **Démon par pod** (Omnitron supervise les applications dans le pod) | Petits clusters ; un ou deux services par pod |
| **Kubernetes supervise les applications** (Omnitron sert uniquement de plan de contrôle) | Grands clusters ; un Deployment par application Titan ; le démon Omnitron en tant que StatefulSet distinct pour le contrôle et l'inspection |

Cette page couvre le modèle 2 — la configuration par défaut en production.

## Deployment par application {#per-app-deployment}

```yaml
# k8s/api/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
  namespace: platform
spec:
  replicas: 3
  selector:
    matchLabels: { app: api }
  template:
    metadata:
      labels: { app: api }
    spec:
      containers:
        - name: api
          image: registry.example.com/platform-api:v1.4.2
          ports:
            - { name: http, containerPort: 3001 }
          env:
            - { name: NODE_ENV, value: production }
            - name: DATABASE_URL
              valueFrom: { secretKeyRef: { name: api-secrets, key: database-url } }
            - name: REDIS_URL
              valueFrom: { secretKeyRef: { name: api-secrets, key: redis-url } }
            - name: JWT_SECRET
              valueFrom: { secretKeyRef: { name: api-secrets, key: jwt-secret } }
          resources:
            requests: { cpu: '500m', memory: '512Mi' }
            limits:   { cpu: '2000m', memory: '2Gi' }
          livenessProbe:
            httpGet: { path: /health, port: http }
            initialDelaySeconds: 30
            periodSeconds:       10
            timeoutSeconds:      5
            failureThreshold:    3
          readinessProbe:
            httpGet: { path: /health, port: http }
            initialDelaySeconds: 5
            periodSeconds:       3
            timeoutSeconds:      3
            failureThreshold:    2
          startupProbe:
            httpGet: { path: /health, port: http }
            initialDelaySeconds: 0
            periodSeconds:       2
            timeoutSeconds:      2
            failureThreshold:    60      # 2 min grace for cold start
          lifecycle:
            preStop:
              exec:
                command: ['sh', '-c', 'sleep 10']    # let LB drain
      terminationGracePeriodSeconds: 45
---
apiVersion: v1
kind: Service
metadata:
  name: api
  namespace: platform
spec:
  selector: { app: api }
  ports:
    - { name: http, port: 80, targetPort: http }
```

### Comprendre les sondes {#understand-the-probes}

L'exemple utilise la route HTTP Netron `GET /health` pour les trois sondes. Elle vérifie
si le transport est en ligne. Si une base de données ou Redis est indispensable pour servir
le trafic, exposez un gestionnaire de disponibilité applicative via `customRoutes` et
faites pointer `readinessProbe` vers ce gestionnaire. Faites-lui vérifier les dépendances
requises et renvoyer un statut HTTP d'échec tant qu'elles sont indisponibles.

| Sonde | Ce qu'il faut vérifier |
| --- | --- |
| Startup | Laisser suffisamment de temps pour un démarrage à froid avant que les autres sondes ne prennent le relais |
| Liveness | Vérifier que le processus lui-même peut encore servir des requêtes |
| Readiness | Vérifier si ce réplica peut accepter du trafic normal dès maintenant |

Dimensionnez le délai de grâce d'arrêt pour couvrir à la fois le hook `preStop` et l'arrêt de
l'application. Mesurez un déploiement progressif réel avec des requêtes en cours de traitement.

## Démon Omnitron en StatefulSet {#omnitron-daemon-as-statefulset}

Le démon nécessite un état persistant (`~/.omnitron/`) et une identité
stable :

```yaml
# k8s/daemon/statefulset.yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: omnitron
  namespace: platform
spec:
  serviceName: omnitron
  replicas: 1
  selector:
    matchLabels: { app: omnitron }
  template:
    metadata:
      labels: { app: omnitron }
    spec:
      containers:
        - name: omnitron
          image: registry.example.com/platform-omnitron:v1.4.2
          ports:
            - { name: tcp,     containerPort: 9700 }   # fleet RPC
            - { name: http,    containerPort: 9801 }   # Netron HTTP RPC
            - { name: ws,      containerPort: 9802 }   # Netron WebSocket
            - { name: metrics, containerPort: 9803 }   # /metrics + /healthz
          env:
            # Point OMNITRON_HOME at the PVC rather than repurposing login HOME.
            - { name: OMNITRON_HOME, value: /var/lib/omnitron }
            - { name: NODE_ENV, value: production }
          volumeMounts:
            - { name: state, mountPath: /var/lib/omnitron }
          resources:
            requests: { cpu: '200m', memory: '256Mi' }
            limits:   { cpu: '1000m', memory: '1Gi' }
  volumeClaimTemplates:
    - metadata: { name: state }
      spec:
        accessModes: ['ReadWriteOnce']
        resources: { requests: { storage: 5Gi } }
        storageClassName: 'fast-ssd'
---
apiVersion: v1
kind: Service
metadata:
  name: omnitron
  namespace: platform
spec:
  selector: { app: omnitron }
  ports:
    - { name: tcp,     port: 9700, targetPort: tcp }
    - { name: http,    port: 9801, targetPort: http }
    - { name: ws,      port: 9802, targetPort: ws }
    - { name: metrics, port: 9803, targetPort: metrics }
```

Le démon ne sert **pas** lui-même l'interface utilisateur de la Console — c'est le rôle
du [Deployment `webapp`](#webapp-deployment) distinct (un conteneur
nginx qui fait office de proxy vers les ports `9801`/`9802` du démon). Pour joindre
directement le RPC du démon, les opérateurs peuvent exécuter
`kubectl port-forward svc/omnitron 9801` ; pour ouvrir la Console,
effectuez plutôt un `port-forward` vers le service `webapp`.

## Ingress {#ingress}

```yaml
# k8s/ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: platform
  namespace: platform
  annotations:
    cert-manager.io/cluster-issuer: letsencrypt
    nginx.ingress.kubernetes.io/proxy-body-size: '50m'
spec:
  ingressClassName: nginx
  tls:
    - hosts: [api.example.com, app.example.com]
      secretName: platform-tls
  rules:
    - host: api.example.com
      http:
        paths:
          - { path: /, pathType: Prefix, backend: { service: { name: api, port: { number: 80 } } } }
    - host: app.example.com
      http:
        paths:
          - { path: /, pathType: Prefix, backend: { service: { name: webapp, port: { number: 80 } } } }
```

Deux hôtes — un pour l'API (applications Titan), un pour l'application web Console
(le [Deployment `webapp`](#webapp-deployment) servi par nginx,
et **non** le démon).

## Secrets {#secrets}

```yaml
# k8s/secrets.yaml — do NOT commit. Use sealed-secrets or external-secrets in real life.
apiVersion: v1
kind: Secret
metadata:
  name: api-secrets
  namespace: platform
type: Opaque
stringData:
  database-url: postgres://platform@platform-pg.svc.cluster.local:5432/platform
  redis-url:    redis://platform-redis.svc.cluster.local:6379
  jwt-secret:   '<set via secret manager>'
```

Options pour la production :

- **Sealed Secrets** (Bitnami) : commitez des secrets chiffrés dans Git.
- **External Secrets Operator** : synchronisez depuis AWS Secrets Manager /
  GCP Secret Manager / Vault.
- **Montage du gestionnaire de secrets au niveau du pod** (par exemple, AWS Secrets Store CSI
  Driver).

## HorizontalPodAutoscaler {#horizontalpodautoscaler}

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api
  namespace: platform
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind:       Deployment
    name:       api
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource: { name: cpu,    target: { type: Utilization, averageUtilization: 70 } }
    - type: Resource
      resource: { name: memory, target: { type: Utilization, averageUtilization: 80 } }
```

L'autoscaler propre à `titan-pm` opère au niveau du pool de workers
au sein d'un processus ; HPA opère au niveau des pods. Utilisez les deux —
HPA pour la mise à l'échelle entre pods, `titan-pm` pour celle entre workers.

## PodDisruptionBudget {#poddisruptionbudget}

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: api
  namespace: platform
spec:
  minAvailable: 2
  selector:
    matchLabels: { app: api }
```

Maintient au moins 2 pods actifs lors des perturbations volontaires (drainage
de nœuds, mises à niveau du cluster).

## NetworkPolicy {#networkpolicy}

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-ingress
  namespace: platform
spec:
  podSelector:
    matchLabels: { app: api }
  policyTypes: [Ingress, Egress]
  ingress:
    - from:
        - namespaceSelector: { matchLabels: { name: ingress-nginx } }
      ports:
        - { protocol: TCP, port: 3001 }
  egress:
    - to:
        - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: platform } }
    - to:
        - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: kube-system } }
      ports:
        - { protocol: UDP, port: 53 }
```

N'autorisez le trafic entrant que depuis le contrôleur Ingress nginx ; restreignez
le trafic sortant à l'espace de noms local et au DNS.

## Mises à jour progressives {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` maintient la capacité à 100 % tout au long du
déploiement. `maxSurge: 1` ajoute un nouveau pod, attend qu'il devienne
prêt, puis termine un ancien pod.

Pour les applications à fort débit, définissez `maxSurge: 25%` pour des
déploiements plus rapides.

## Migrations de base de données {#database-migrations}

Exécutez-les en tant qu'initContainer ou en tant que Job de pré-déploiement :

```yaml
# Pre-deploy Job, runs to completion before pods rotate
apiVersion: batch/v1
kind: Job
metadata:
  name: migrate-{{ .Values.deployVersion }}
  namespace: platform
spec:
  backoffLimit: 1
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: registry.example.com/platform-api:v1.4.2
          command: ['pnpm', 'omnitron', 'migrate', 'up', '--config', 'omnitron.migrations.js']
          env:
            - { name: DATABASE_URL, valueFrom: { secretKeyRef: { name: api-secrets, key: database-url } } }
```

Utilisez la commande autonome `omnitron migrate up --config <file>` pour les Jobs de pré-déploiement
conteneurisés sans démon (`omnitron infra migrate` cible une pile gérée par un démon actif avec
`--stack` et `--review`). Configurez-le comme hook Helm `pre-install` / `pre-upgrade`.

## Déploiement de la webapp {#webapp-deployment}

Ressources statiques derrière un conteneur nginx :

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: webapp
spec:
  replicas: 2
  template:
    spec:
      containers:
        - name: webapp
          image: registry.example.com/platform-webapp:v1.4.2
          ports: [{ name: http, containerPort: 80 }]
          # Built static; nginx serves it
```

Cela reproduit ce que fait `omnitron webapp` sur un hôte unique : un
conteneur `nginx:alpine` servant la SPA Console compilée depuis
`/usr/share/nginx/html` et redirigeant `/netron/`, `/ws`,
`/api/health`, `/api/metrics` vers le démon. Dans k8s, faites pointer son
upstream vers le Service `omnitron` (`9801` HTTP, `9802` WS)
au lieu de `host.docker.internal`.

## Observabilité {#observability}

- **Journaux** → stdout → agrégateur de journaux du cluster (Loki / Datadog /
  ELK).
- **Métriques** → collectez le point de terminaison Prometheus du **démon** sur le
  port `9803` (`/metrics`), qui agrège les jauges par application :
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  Le port de transport HTTP par application (par ex. `3001`) dispose également d'une
  route `/metrics`, mais celle-ci renvoie des **statistiques de transport JSON et est
  protégée par jeton Bearer** — il ne s'agit pas du format texte Prometheus, ne
  dirigez donc pas votre configuration de collecte vers cette route. Liez le port de métriques du démon
  à `0.0.0.0` et configurez un jeton Bearer si Prometheus s'exécute hors de l'hôte.
- **Traces** → collecteur OTel en tant que DaemonSet ; les applications y exportent leurs traces (via
  `titan-telemetry-relay`).
- **Alertes** → `OmnitronAlerts` + PrometheusRules.

## Reprise après sinistre {#disaster-recovery}

Priorités de sauvegarde :

1. **Postgres** — instantanés managés + archivage WAL.
2. **État du démon Omnitron** (PVC `omnitron-data`) — créez des instantanés
   régulièrement ; la préservation du démon est importante pour
   l'historique de la barre de disponibilité.
3. **Secrets** — sauvegardés via le gestionnaire de secrets lui-même.

Les données Postgres constituent la seule perte **catastrophique**.
Tout le reste peut être reconstruit.

## Conseils d'optimisation des coûts {#cost-savings-tips}

- **Instances Spot / préemptibles** pour les pools de workers ; instances à la demande pour le
  démon.
- **Requêtes mémoire égales aux limites (jamais supérieures aux limites), limites CPU supérieures aux requêtes** :
  évite les arrêts OOM-kill imprévus tout en laissant le CPU effectuer des pics lors du bin-packing
  (Kubernetes rejette les Pods dont `requests.memory` dépasse `limits.memory`).
- **Un seul démon par cluster**, et non un par application.
- **`titan-cache` L1 uniquement** pour les applications à forte dominante de lecture afin d'éviter les
  sauts réseau vers Redis.

## Voir aussi {#see-also}

- [Vue d'ensemble du déploiement](./index.md)
- [PaaS](./paas.md) — pour les déploiements plus modestes
- [Cluster et flotte](./../omnitron/cluster.md) — modèles multi-clusters
- [Observabilité](./../omnitron/observability.md)
