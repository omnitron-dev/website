---
sidebar_position: 3
id: "it/deployment/kubernetes"
slug: "/it/docs/deployment/kubernetes"
title: "Kubernetes in produzione"
description: "Pattern di deployment Kubernetes di livello produttivo."
locale: "it"
canonicalId: "deployment/kubernetes"
canonicalSha256: "ffee7765b56b37b4"
---

# Kubernetes {#kubernetes}

Per la produzione su larga scala. Il pattern prevede: un Deployment per ogni
app Titan, uno StatefulSet per il demone (con il relativo stato persistente)
e cluster gestiti separati per Postgres e Redis.

## Topologia {#topology}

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

In Kubernetes esistono due pattern validi:

| Pattern | Quando usarlo |
| ------- | ------------- |
| **Daemon-per-pod** (Omnitron supervisiona le app nel pod) | Cluster piccoli; uno o due servizi per pod |
| **K8s-supervises-apps** (Omnitron funge solo da control plane) | Cluster grandi; un Deployment per ogni app Titan; demone Omnitron come StatefulSet separato per controllo e ispezione |

Questa pagina descrive il pattern 2 — l'impostazione predefinita per la produzione.

## Deployment per applicazione {#per-app-deployment}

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

### Comprendere i probe {#understand-the-probes}

L'esempio utilizza `GET /health` HTTP di Netron per tutti e tre i probe. Verifica
se il trasporto è online. Se un database o Redis è essenziale per servire
il traffico, esponi un handler di readiness applicativo tramite `customRoutes` e
punta `readinessProbe` su quell'handler. Fagli verificare le dipendenze richieste
e restituire uno stato HTTP di errore finché non sono disponibili.

| Probe | Cosa verificare |
| --- | --- |
| Startup | Concedi tempo sufficiente per un avvio a freddo prima che subentrino gli altri probe |
| Liveness | Verifica che il processo stesso possa ancora servire le richieste |
| Readiness | Verifica se questa replica può accettare traffico normale in questo momento |

Dimensiona il periodo di grazia per la terminazione sia per l'hook `preStop` sia per lo
shutdown dell'applicazione. Misura un rollout reale con richieste in corso.

## Il demone Omnitron come StatefulSet {#omnitron-daemon-as-statefulset}

Il demone necessita di stato persistente (`~/.omnitron/`) e di un'identità
stabile:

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

Il demone **non** serve direttamente la Console UI — questa è gestita dal
[Deployment `webapp`](#webapp-deployment) separato (un container nginx
che fa da proxy verso le porte `9801`/`9802` del demone). Per raggiungere
direttamente l'RPC del demone, gli operatori possono eseguire
`kubectl port-forward svc/omnitron 9801`; per aprire la Console, invece,
effettua il port-forward del servizio `webapp`.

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

Due host — uno per l'API (app Titan) e uno per la webapp della Console
(il [Deployment `webapp`](#webapp-deployment) servito da nginx, **non**
il demone).

## Gestione dei Secret {#secrets}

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

Opzioni per la produzione:

- **Sealed Secrets** (Bitnami): esegui il commit dei secret cifrati su git.
- **External Secrets Operator**: sincronizza da AWS Secrets Manager /
  GCP Secret Manager / Vault.
- **Mount di secret manager a livello di Pod** (ad es., AWS Secrets Store CSI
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

L'autoscaler integrato di `titan-pm` opera a livello di worker pool
all'interno di un processo; l'HPA opera a livello di pod. Usali entrambi —
l'HPA per scalare tra pod diversi, `titan-pm` per scalare tra worker.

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

Mantiene attivi almeno 2 pod durante le interruzioni volontarie (drain
dei nodi, aggiornamenti del cluster).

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

Consenti l'ingress solo dal controller nginx ingress; limita l'egress al
traffico interno al namespace e al DNS.

## Aggiornamenti rolling {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` mantiene la capacità al 100% durante tutto il
rollout. `maxSurge: 1` aggiunge un nuovo pod, attende che diventi
ready e poi termina uno vecchio.

Per le app ad alto throughput, imposta `maxSurge: 25%` per rollout
più rapidi.

## Migrazioni del database {#database-migrations}

Esegui come initContainer o come Job pre-deploy:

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

Usa il comando autonomo `omnitron migrate up --config <file>` per Job pre-deploy
containerizzati senza un demone (`omnitron infra migrate` opera su uno stack con
demone attivo tramite `--stack` e `--review`). Collegalo come hook pre-install / pre-upgrade di Helm.

## Deployment della webapp {#webapp-deployment}

Asset statici dietro un container nginx:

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

Questo rispecchia ciò che `omnitron webapp` fa su un singolo host: un
container `nginx:alpine` che serve la SPA della Console compilata da
`/usr/share/nginx/html` e inoltra via proxy `/netron/`, `/ws`,
`/api/health`, `/api/metrics` al demone. In k8s, punta il suo
upstream al Service `omnitron` (`9801` HTTP, `9802` WS)
anziché a `host.docker.internal`.

## Osservabilità {#observability}

- **Log** → stdout → aggregatore di log del cluster (Loki / Datadog /
  ELK).
- **Metriche** → esegui lo scrape dell'endpoint Prometheus del **demone** sulla
  porta `9803` (`/metrics`), che aggrega i gauge per app:
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  Anche la porta di trasporto HTTP per singola app (ad es. `3001`) dispone di una
  rotta `/metrics`, ma restituisce **statistiche di trasporto JSON ed è
  protetta da bearer token** — non è testo in formato Prometheus exposition, quindi
  non puntarvi alcuna configurazione di scrape. Associa la porta delle metriche del demone
  a `0.0.0.0` e imposta un bearer token se Prometheus viene eseguito fuori dall'host.
- **Tracce** → OTel collector come DaemonSet; le app esportano verso di esso (tramite
  `titan-telemetry-relay`).
- **Avvisi** → `OmnitronAlerts` + PrometheusRules.

## Disaster recovery {#disaster-recovery}

Priorità di backup:

1. **Postgres** — snapshot gestiti + archiviazione WAL.
2. **Stato del demone Omnitron** (PVC `omnitron-data`) — esegui snapshot
   regolarmente; la sopravvivenza del demone è importante per la
   cronologia della barra di uptime.
3. **Secret** — sottoposti a backup tramite il secret manager stesso.

I dati di Postgres rappresentano l'unica perdita **catastrofica**.
Tutto il resto può essere ricostruito.

## Suggerimenti per il risparmio sui costi {#cost-savings-tips}

- **Spot / preemptible** per i worker pool; on-demand per il
  demone.
- **Richieste di memoria uguali ai limiti (mai superiori ai limiti), limiti CPU superiori alle richieste**:
  evita sorprese di OOM-kill consentendo comunque il burst della CPU durante il bin-packing
  (Kubernetes rifiuta i Pod il cui `requests.memory` supera `limits.memory`).
- **Un demone per cluster**, non per singola app.
- **`titan-cache` solo L1** per app con carico prevalente in lettura, per evitare hop
  verso Redis.

## Vedi anche {#see-also}

- [Panoramica sul deployment](./index.md)
- [PaaS](./paas.md) — per configurazioni più piccole
- [Cluster + Fleet](./../omnitron/cluster.md) — pattern multi-cluster
- [Osservabilità](./../omnitron/observability.md)
