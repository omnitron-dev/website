---
sidebar_position: 3
id: "it/deployment/kubernetes"
slug: "/it/docs/deployment/kubernetes"
title: "Distribuzione su Kubernetes"
description: "Pattern di distribuzione su Kubernetes per ambienti di produzione."
locale: "it"
canonicalId: "deployment/kubernetes"
canonicalSha256: "fa9aae4b9f3dd4b7"
---

# Kubernetes {#kubernetes}

Per ambienti di produzione su larga scala. Il pattern prevede: un Deployment per ogni app Titan, uno StatefulSet per il demone (con il relativo stato persistente) e cluster separati gestiti per Postgres e Redis.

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
| **Daemon-per-pod** (Omnitron supervisiona le app nel pod) | Cluster di piccole dimensioni; uno o due servizi per pod |
| **K8s-supervises-apps** (Omnitron funge solo da control plane) | Cluster di grandi dimensioni; un Deployment per ogni app Titan; il demone Omnitron come StatefulSet separato per controllo e ispezione |

Questa pagina illustra il pattern 2, ovvero l'impostazione predefinita per la produzione.

## Deployment per singola app {#per-app-deployment}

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

L'esempio utilizza `GET /health` di Netron HTTP per tutti e tre i probe, verificando che il livello di trasporto sia online. Se un database o Redis è indispensabile per gestire il traffico, esponi un handler applicativo di readiness tramite `customRoutes` e punta `readinessProbe` a quell'handler, facendo in modo che controlli le dipendenze necessarie e restituisca uno stato HTTP di errore finché non sono disponibili.

| Probe | Cosa verificare |
| --- | --- |
| Startup | Concedere tempo sufficiente per un cold start prima che subentrino gli altri probe |
| Liveness | Verificare che il processo stesso sia ancora in grado di servire richieste |
| Readiness | Verificare se questa replica può accettare traffico normale in questo momento |

Dimensiona il periodo di grazia per la terminazione tenendo conto sia dell'hook `preStop` sia dello shutdown dell'applicazione. Misura un rollout reale con richieste attive in corso.

## Il demone Omnitron come StatefulSet {#omnitron-daemon-as-statefulset}

Il demone richiede uno stato persistente (`~/.omnitron/`) e un'identità stabile:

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

Passare `--master --no-infra --foreground` insieme a `OMNITRON_DATABASE_URL` evita l'uscita interattiva al primo avvio e il provisioning locale di Docker su un PVC nuovo. Per impostazione predefinita, il demone effettua il bind delle porte `9700`, `9801` e `9802` su `127.0.0.1`; prima che il traffico cross-pod (come `webapp` o i nodi slave della fleet) possa raggiungere `svc/omnitron`, ruota la password iniziale dell'amministratore e imposta `"host": "0.0.0.0"` in `$OMNITRON_HOME/config.json`. Il demone **non** serve direttamente l'interfaccia Console: tale compito spetta al [Deployment `webapp`](#webapp-deployment) separato (un container nginx che fa da proxy verso le porte `9801`/`9802` del demone). Per raggiungere direttamente l'RPC del demone, gli operatori possono eseguire `kubectl port-forward svc/omnitron 9801`; per aprire la Console, invece, è necessario eseguire il port-forward del servizio `webapp`.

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

Due host: uno per le API (le app Titan) e uno per la webapp Console (il [Deployment `webapp`](#webapp-deployment) servito da nginx, **non** il demone).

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

- **Sealed Secrets** (Bitnami): effettua il commit su git di secret cifrati.
- **External Secrets Operator**: sincronizza da AWS Secrets Manager / GCP Secret Manager / Vault.
- **Mount di secret manager a livello di pod** (ad es. AWS Secrets Store CSI Driver).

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

L'autoscaler integrato di `titan-pm` opera a livello di worker pool all'interno di un processo; HPA opera invece a livello di pod. Usali entrambi: HPA per scalare tra pod, `titan-pm` per scalare tra worker.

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

Mantiene attivi almeno 2 pod durante le interruzioni volontarie (drain dei nodi, aggiornamenti del cluster).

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

Consente il traffico in ingresso esclusivamente dal controller ingress nginx; limita il traffico in uscita al solo namespace corrente più il DNS.

## Aggiornamenti rolling {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` mantiene la capacità al 100% durante l'intero rollout. `maxSurge: 1` aggiunge un nuovo pod, attende che diventi pronto e quindi termina uno dei vecchi pod.

Per applicazioni ad alto throughput, imposta `maxSurge: 25%` per ottenere rollout più rapidi.

## Migrazioni del database {#database-migrations}

Eseguile come initContainer o come Job pre-deploy:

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

Usa il comando standalone `omnitron migrate up --config <file>` per Job pre-deploy containerizzati privi di demone (`omnitron infra migrate` si rivolge a uno stack con demone attivo tramite `--stack` e `--review`). Collegalo come hook Helm pre-install / pre-upgrade.

## Deployment della webapp {#webapp-deployment}

Asset statici serviti da un container nginx:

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

Questo riproduce ciò che `omnitron webapp` fa su un singolo host: un container `nginx:alpine` che serve la SPA compilata della Console da `/usr/share/nginx/html` e inoltra tramite proxy `/netron/`, `/ws`, `/api/health` e `/api/metrics` al demone. In k8s, punta il suo upstream al Service `omnitron` (`9801` HTTP, `9802` WS) anziché a `host.docker.internal` (una volta configurato `"host": "0.0.0.0"` in `$OMNITRON_HOME/config.json` dopo aver ruotato la password amministrativa iniziale).

## Osservabilità {#observability}

- **Log** → stdout → aggregatore di log del cluster (Loki / Datadog / ELK).
- **Metriche** → l'endpoint Prometheus del **demone** sulla porta `9803` (`/metrics`) aggrega le metriche gauge per singola app, ma nella versione `v0.4.48` è cablato sull'indirizzo di loopback (`127.0.0.1`) senza alcuna opzione per configurare l'host di bind o il bearer token. Per eseguirne lo scraping dal Prometheus del cluster, avvia un container sidecar di scrape/proxy nello stesso pod (oppure interroga `OmnitronMetrics` tramite Netron RPC autenticato). Anche la porta HTTP di trasporto della singola app (ad es. `3001`) espone una route `/metrics`, ma restituisce **statistiche di trasporto in formato JSON ed è protetta da bearer token**: non si tratta di testo nel formato Prometheus exposition, quindi non puntarvi una configurazione di scrape.
- **Tracce** → collector OTel distribuito come DaemonSet; le app esportano gli span tramite un SDK/exporter OpenTelemetry (per log, metriche, eventi, stato di salute e avvisi, usa `titan-telemetry-relay`).
- **Avvisi** → `OmnitronAlerts` + PrometheusRules.

## Disaster recovery {#disaster-recovery}

Priorità di backup:

1. **Postgres** — snapshot gestiti + archiviazione dei WAL.
2. **Stato del demone Omnitron** (PVC `omnitron-data`) — esegui snapshot regolarmente; la persistenza del demone è fondamentale per conservare lo storico delle barre di uptime.
3. **Secret** — sottoposti a backup tramite il secret manager stesso.

I dati di Postgres rappresentano l'unica perdita realmente **catastrofica**. Tutto il resto può essere ricostruito.

## Consigli per ridurre i costi {#cost-savings-tips}

- **Istanze spot / preemptible** per i worker pool; on-demand per il demone.
- **Richieste di memoria uguali ai limiti (mai superiori ai limiti), limiti di CPU superiori alle richieste**: evita sorprese dovute a OOM-kill consentendo comunque burst di CPU durante il bin-packing (Kubernetes rifiuta i Pod in cui `requests.memory` supera `limits.memory`).
- **Un solo demone per cluster**, non uno per ogni app.
- **Solo L1 di `titan-cache`** per le app a prevalenza di lettura, così da evitare hop verso Redis.

## Vedi anche {#see-also}

- [Panoramica del deployment](./index.md)
- [PaaS](./paas.md) — per configurazioni più ridotte
- [Cluster + Fleet](./../omnitron/cluster.md) — pattern multi-cluster
- [Osservabilità](./../omnitron/observability.md)
