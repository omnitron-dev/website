---
sidebar_position: 3
id: "de/deployment/kubernetes"
slug: "/de/docs/deployment/kubernetes"
title: "Kubernetes-Deployment"
description: "Produktionsreife Deployment-Muster für Kubernetes."
locale: "de"
canonicalId: "deployment/kubernetes"
canonicalSha256: "ffee7765b56b37b4"
---

# Kubernetes {#kubernetes}

Für skalierte Produktionsumgebungen. Das Muster: ein Deployment pro Titan-App, ein StatefulSet für den Daemon (mit seinem persistenten Zustand) sowie verwaltetes Postgres + Redis als separate Cluster.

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

In Kubernetes stehen Ihnen zwei valide Muster zur Verfügung:

| Muster | Wann einsetzen |
| ------- | ---- |
| **Daemon pro Pod** (Omnitron überwacht die Apps im Pod) | Kleine Cluster; ein oder zwei Services pro Pod |
| **K8s überwacht Apps** (Omnitron dient nur als Control Plane) | Große Cluster; ein Deployment pro Titan-App; Omnitron-Daemon als separates StatefulSet für Steuerung/Inspektion |

Diese Seite behandelt Muster 2 — den Standard für die Produktion.

## Deployment pro App {#per-app-deployment}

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

### Die Probes verstehen {#understand-the-probes}

Das Beispiel verwendet Netron HTTP `GET /health` für alle drei Probes. Damit wird geprüft, ob der Transport online ist. Wenn eine Datenbank oder Redis für die Verarbeitung von Traffic unerlässlich ist, stellen Sie einen Readiness-Handler der Anwendung über `customRoutes` bereit und verweisen Sie `readinessProbe` auf diesen Handler. Lassen Sie ihn die erforderlichen Abhängigkeiten prüfen und einen fehlerhaften HTTP-Status zurückgeben, solange diese nicht verfügbar sind.

| Probe | Was geprüft werden sollte |
| --- | --- |
| Startup | Genügend Zeit für einen Kaltstart einräumen, bevor die anderen Probes übernehmen |
| Liveness | Prüfen, ob der Prozess selbst weiterhin Anfragen bedienen kann |
| Readiness | Prüfen, ob dieses Replica jetzt regulären Traffic annehmen kann |

Dimensionieren Sie die Termination Grace Period sowohl für den `preStop`-Hook als auch für das Herunterfahren der Anwendung. Messen Sie ein reales Rollout mit laufenden Anfragen (In-Flight-Requests).

## Omnitron-Daemon als StatefulSet {#omnitron-daemon-as-statefulset}

Der Daemon benötigt einen persistenten Zustand (`~/.omnitron/`) sowie eine stabile Identität:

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

Der Daemon stellt die Console-UI **nicht** selbst bereit — dafür ist das separate [`webapp`-Deployment](#webapp-deployment) zuständig (ein nginx-Container, der Anfragen an Port `9801`/`9802` des Daemons weiterleitet). Um das RPC des Daemons direkt zu erreichen, können Sie `kubectl port-forward svc/omnitron 9801` ausführen; um die Console zu öffnen, leiten Sie stattdessen den Port des `webapp`-Service weiter.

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

Zwei Hosts — einer für die API (Titan-Apps), einer für die Console-Webapp (das über nginx bereitgestellte [`webapp`-Deployment](#webapp-deployment), **nicht** der Daemon).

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

Optionen für die Produktion:

- **Sealed Secrets** (Bitnami): Verschlüsselte Secrets in Git einchecken.
- **External Secrets Operator**: Synchronisierung aus AWS Secrets Manager / GCP Secret Manager / Vault.
- **Secret-Manager-Mount auf Pod-Ebene** (z. B. AWS Secrets Store CSI Driver).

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

Der eigene Autoscaler von `titan-pm` arbeitet auf Worker-Pool-Ebene innerhalb eines Prozesses; HPA arbeitet auf Pod-Ebene. Verwenden Sie beide — HPA für die Skalierung über Pods hinweg und `titan-pm` für die Skalierung über Worker hinweg.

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

Hält bei geplanten Unterbrechungen (Node-Drains, Cluster-Upgrades) mindestens 2 Pods aktiv.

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

Erlauben Sie Ingress nur vom nginx-Ingress-Controller; beschränken Sie Egress auf denselben Namespace sowie DNS.

## Rolling Updates {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` hält die Kapazität während des gesamten Rollouts bei 100 %. `maxSurge: 1` fügt einen neuen Pod hinzu, wartet, bis dieser bereit ist, und beendet dann einen alten Pod.

Setzen Sie bei Apps mit hohem Durchsatz `maxSurge: 25%` für schnellere Rollouts.

## Datenbankmigrationen {#database-migrations}

Als initContainer oder Pre-Deploy-Job ausführen:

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

Verwenden Sie das eigenständige `omnitron migrate up --config <file>` für containerisierte Pre-Deploy-Jobs ohne Daemon (`omnitron infra migrate` richtet sich mit `--stack` und `--review` an einen laufenden Daemon-Stack). Binden Sie dies als Helm-Pre-Install- bzw. Pre-Upgrade-Hook ein.

## Webapp-Deployment {#webapp-deployment}

Statische Assets hinter einem nginx-Container:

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

Dies spiegelt das Verhalten von `omnitron webapp` auf einem einzelnen Host wider: Ein `nginx:alpine`-Container stellt die gebaute Console-SPA aus `/usr/share/nginx/html` bereit und leitet `/netron/`, `/ws`, `/api/health` sowie `/api/metrics` an den Daemon weiter. Verweisen Sie in Kubernetes mit seinem Upstream auf den `omnitron`-Service (`9801` HTTP, `9802` WS) statt auf `host.docker.internal`.

## Observability {#observability}

- **Logs** → stdout → Cluster-Log-Aggregator (Loki / Datadog / ELK).
- **Metriken** → Scrapen Sie den Prometheus-Endpunkt des **Daemons** auf Port `9803` (`/metrics`), der die Gauges pro App aggregiert:
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  Der HTTP-Transport-Port pro App (z. B. `3001`) besitzt ebenfalls eine `/metrics`-Route, liefert jedoch **JSON-Transportstatistiken und ist durch ein Bearer-Token geschützt** — es handelt sich dabei nicht um Prometheus-Exposition-Text, richten Sie also keine Scrape-Konfiguration darauf. Binden Sie den Metrik-Port des Daemons an `0.0.0.0` und setzen Sie ein Bearer-Token, falls Prometheus außerhalb des Hosts läuft.
- **Traces** → OTel Collector als DaemonSet; Apps exportieren dorthin (über `titan-telemetry-relay`).
- **Alerts** → `OmnitronAlerts` + PrometheusRules.

## Disaster Recovery {#disaster-recovery}

Backup-Prioritäten:

1. **Postgres** — Verwaltete Snapshots + WAL-Archivierung.
2. **Omnitron-Daemon-Zustand** (`omnitron-data`-PVC) — Regelmäßig Snapshots erstellen; der Erhalt des Daemons ist wichtig für die Historie der Uptime-Leiste.
3. **Secrets** — Werden über den Secret Manager selbst gesichert.

Die Postgres-Daten sind der einzige **katastrophale** Verlust. Alles andere lässt sich rekonstruieren.

## Tipps zur Kosteneinsparung {#cost-savings-tips}

- **Spot- / Preemptible-Instanzen** für Worker-Pools; On-Demand für den Daemon.
- **Memory-Requests gleich Limits (niemals größer als Limits), CPU-Limits über Requests**: Vermeidet unerwartete OOM-Kills und erlaubt dennoch CPU-Bursts beim Bin-Packing (Kubernetes lehnt Pods ab, deren `requests.memory` größer als `limits.memory` ist).
- **Ein Daemon pro Cluster**, nicht pro App.
- **Nur `titan-cache` L1** für leselastige Apps, um Redis-Hops zu vermeiden.

## Siehe auch {#see-also}

- [Deployment-Übersicht](./index.md)
- [PaaS](./paas.md) — für kleinere Setups
- [Cluster + Fleet](./../omnitron/cluster.md) — Multi-Cluster-Muster
- [Observability](./../omnitron/observability.md)
