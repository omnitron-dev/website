---
sidebar_position: 3
id: "fr/deployment/kubernetes"
slug: "/fr/docs/deployment/kubernetes"
title: "Déploiement Kubernetes"
description: "Modèles de déploiement Kubernetes prêts pour la production."
locale: "fr"
canonicalId: "deployment/kubernetes"
canonicalSha256: "e2ee0eae19b1df6f"
---

# Kubernetes {#kubernetes}

Pour une mise en production à grande échelle. Le modèle retenu : un Deployment par application Titan, un StatefulSet pour le démon (avec son état persistant), ainsi que Postgres et Redis managés en tant que clusters distincts.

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

Sous Kubernetes, deux modèles sont valides :

| Modèle | Quand l'utiliser |
| ------ | ---------------- |
| **Un démon par pod** (Omnitron supervise les applications dans le pod) | Petits clusters ; un ou deux services par pod |
| **K8s supervise les applications** (Omnitron sert uniquement de plan de contrôle) | Grands clusters ; un Deployment par application Titan ; démon Omnitron en StatefulSet distinct pour le contrôle et l'inspection |

Cette page couvre le modèle 2 — la configuration par défaut en production.

## Déploiement par application {#per-app-deployment}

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

L'exemple utilise `GET /health` via HTTP Netron pour les trois sondes. Cela vérifie que le transport est en ligne. Si une base de données ou Redis est indispensable pour servir le trafic, exposez un gestionnaire de disponibilité applicative via `customRoutes` et faites pointer `readinessProbe` vers ce gestionnaire. Faites-lui vérifier les dépendances requises et renvoyer un statut HTTP d'échec tant qu'elles sont indisponibles.

| Sonde | Ce qu'il convient de vérifier |
| --- | --- |
| Startup | Laisser suffisamment de temps pour un démarrage à froid avant que les autres sondes ne prennent le relais |
| Liveness | Vérifier que le processus lui-même peut toujours traiter des requêtes |
| Readiness | Vérifier si ce réplica peut accepter du trafic normal dès maintenant |

Dimensionnez la période de grâce avant arrêt pour couvrir à la fois le hook `preStop` et l'arrêt de l'application. Mesurez un déploiement progressif réel avec des requêtes en cours.

## Démon Omnitron en StatefulSet {#omnitron-daemon-as-statefulset}

Le démon nécessite un état persistant (`~/.omnitron/`) et une identité stable :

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
          args: ['omnitron', 'up', '--foreground', '--master', '--no-infra']
          ports:
            - { name: tcp,  containerPort: 9700 }      # fleet RPC
            - { name: http, containerPort: 9801 }      # Netron HTTP RPC
            - { name: ws,   containerPort: 9802 }      # Netron WebSocket
          env:
            # Point OMNITRON_HOME at the PVC rather than repurposing login HOME.
            - { name: OMNITRON_HOME, value: /var/lib/omnitron }
            - { name: NODE_ENV, value: production }
            # Master control-plane PostgreSQL (required when not provisioning local Docker pg).
            - name: OMNITRON_DATABASE_URL
              valueFrom:
                secretKeyRef: { name: omnitron-secrets, key: database-url }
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
    - { name: tcp,  port: 9700, targetPort: tcp }
    - { name: http, port: 9801, targetPort: http }
    - { name: ws,   port: 9802, targetPort: ws }
```

Passer `--master --no-infra --foreground` avec `OMNITRON_DATABASE_URL` évite la sortie interactive au premier démarrage et le provisionnement Docker local sur un PVC vierge. Par défaut, le démon écoute sur `9700`, `9801` et `9802` sur `127.0.0.1` ; avant que le trafic inter-pods (comme `webapp` ou les esclaves de flotte) puisse joindre `svc/omnitron`, renouvelez le mot de passe administrateur initialisé et définissez `"host": "0.0.0.0"` dans `$OMNITRON_HOME/config.json`. Le démon ne sert **pas** lui-même l'interface utilisateur Console — c'est le rôle du [Deployment `webapp`](#webapp-deployment) distinct (un conteneur nginx qui agit comme proxy vers les ports `9801`/`9802` du démon). Pour joindre directement le RPC du démon, les opérateurs peuvent exécuter `kubectl port-forward svc/omnitron 9801` ; pour ouvrir la Console, redirigez plutôt le port du service `webapp`.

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

Deux hôtes — un pour l'API (les applications Titan), un pour la webapp Console (le [Deployment `webapp`](#webapp-deployment) servi par nginx, et **non** le démon).

## Gestion des secrets {#secrets}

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
- **External Secrets Operator** : synchronisez depuis AWS Secrets Manager / GCP Secret Manager / Vault.
- **Montage du gestionnaire de secrets au niveau du pod** (par exemple, AWS Secrets Store CSI Driver).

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

L'autoscaler propre à `titan-pm` opère au niveau du pool de workers au sein d'un processus ; HPA opère au niveau des pods. Utilisez les deux — HPA pour la mise à l'échelle inter-pods, `titan-pm` pour celle entre workers.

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

Maintient au moins 2 pods actifs lors des perturbations volontaires (vidages de nœuds, mises à niveau du cluster).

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

N'autorisez le trafic entrant que depuis le contrôleur Ingress nginx ; limitez le trafic sortant à l'espace de noms courant et au DNS.

## Mises à jour progressives {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` maintient la capacité à 100 % tout au long du déploiement. `maxSurge: 1` ajoute un nouveau pod, attend qu'il devienne prêt, puis termine un ancien pod.

Pour les applications à fort débit, définissez `maxSurge: 25%` afin d'accélérer les déploiements.

## Migrations de base de données {#database-migrations}

Exécutez-les en tant qu'initContainer ou Job de pré-déploiement :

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

Utilisez la commande autonome `omnitron migrate up --config <file>` pour les Jobs de pré-déploiement conteneurisés sans démon (`omnitron infra migrate` cible une pile de démon active avec `--stack` et `--review`). Branchez-la comme hook Helm pre-install / pre-upgrade.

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

Cela reproduit ce que fait `omnitron webapp` sur un hôte unique : un conteneur `nginx:alpine` servant la SPA Console compilée depuis `/usr/share/nginx/html` et redirigeant `/netron/`, `/ws`, `/api/health` et `/api/metrics` vers le démon. Dans k8s, faites pointer son upstream vers le Service `omnitron` (`9801` HTTP, `9802` WS) au lieu de `host.docker.internal` (une fois `"host": "0.0.0.0"` configuré dans `$OMNITRON_HOME/config.json` après avoir renouvelé le mot de passe administrateur initialisé).

## Observabilité {#observability}

- **Journaux** → stdout → agrégateur de journaux du cluster (Loki / Datadog / ELK).
- **Métriques** → le point de terminaison Prometheus du **démon** sur le port `9803` (`/metrics`) agrège les jauges par application, mais en `v0.4.51`, il est codé en dur sur la boucle locale (`127.0.0.1`) sans option d'adresse d'écoute ni de jeton bearer. Pour le collecter depuis le Prometheus du cluster, exécutez un sidecar de collecte/proxy dans le même pod (ou interrogez `OmnitronMetrics` via RPC Netron authentifié). Le port de transport HTTP de chaque application (par ex. `3001`) possède également une route `/metrics`, mais elle renvoie des **statistiques de transport JSON et est protégée par jeton bearer** — ce n'est pas du texte d'exposition Prometheus, n'y pointez donc pas votre configuration de collecte.
- **Traces** → collecteur OTel en DaemonSet ; les applications exportent des spans via un SDK/exportateur OpenTelemetry (pour les journaux, métriques, événements, l'état de santé et les alertes, utilisez `titan-telemetry-relay`).
- **Alertes** → `OmnitronAlerts` + PrometheusRules.

## Reprise après sinistre {#disaster-recovery}

Priorités de sauvegarde :

1. **Postgres** — instantanés managés + archivage WAL.
2. **État du démon Omnitron** (PVC `omnitron-data`) — effectuez des instantanés régulièrement ; la persistance du démon est importante pour l'historique de disponibilité.
3. **Secrets** — sauvegardés via le gestionnaire de secrets lui-même.

Les données Postgres constituent la seule perte **catastrophique**. Tout le reste peut être reconstruit.

## Conseils d'optimisation des coûts {#cost-savings-tips}

- **Instances Spot / préemptibles** pour les pools de workers ; instances à la demande pour le démon.
- **Requêtes mémoire égales aux limites (jamais supérieures aux limites), limites CPU supérieures aux requêtes** : évite les arrêts OOM inattendus tout en permettant des pics CPU lors du bin-packing (Kubernetes rejette les Pods dont `requests.memory` dépasse `limits.memory`).
- **Un démon par cluster**, et non par application.
- **`titan-cache` L1 uniquement** pour les applications intensives en lecture afin d'éviter les sauts réseau vers Redis.

## Voir aussi {#see-also}

- [Aperçu du déploiement](./index.md)
- [PaaS](./paas.md) — pour les configurations plus modestes
- [Cluster et flotte](./../omnitron/cluster.md) — modèles multi-clusters
- [Observabilité](./../omnitron/observability.md)
