---
id: "deployment/kubernetes"
slug: "/docs/deployment/kubernetes"
sidebar_position: 3
title: Kubernetes
description: Production-grade Kubernetes deployment patterns.
---

# Kubernetes

For production at scale. The pattern: one Deployment per
Titan app, one Statefulset for the daemon (with its persistent
state), managed Postgres + Redis as separate clusters.

## Topology {#topology}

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

In Kubernetes you have two valid patterns:

| Pattern | When |
| ------- | ---- |
| **Daemon-per-pod** (Omnitron supervises the apps in the pod) | Small clusters; one or two services per pod |
| **K8s-supervises-apps** (Omnitron is the control plane only) | Large clusters; one Deployment per Titan app; Omnitron daemon as a separate StatefulSet for control/inspection |

This page covers pattern 2 — the production default.

## Per-app Deployment {#per-app-deployment}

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

### Understand the probes

The example uses Netron HTTP `GET /health` for all three probes. It checks
whether the transport is online. If a database or Redis is essential to serve
traffic, expose an application readiness handler through `customRoutes` and
point `readinessProbe` at that handler. Have it check the required dependencies
and return a failing HTTP status while they are unavailable.

| Probe | Decide what to check |
| --- | --- |
| Startup | Allow enough time for a cold start before the other probes take over |
| Liveness | Check that the process itself can still serve requests |
| Readiness | Check whether this replica can accept normal traffic now |

Size the termination grace period for both the `preStop` hook and application
shutdown. Measure an actual rollout with in-flight requests.

## Omnitron daemon as StatefulSet {#omnitron-daemon-as-statefulset}

The daemon needs persistent state (`~/.omnitron/`) and a stable
identity:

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

Passing `--master --no-infra --foreground` with `OMNITRON_DATABASE_URL` avoids
interactive first-run exit and local Docker provisioning on a fresh PVC. By
default, the daemon binds `9700`, `9801`, and `9802` to `127.0.0.1`; before
cross-pod traffic (such as `webapp` or fleet slaves) can reach `svc/omnitron`,
rotate the seeded administrator password and set `"host": "0.0.0.0"` in
`$OMNITRON_HOME/config.json`. The daemon does **not** serve the Console UI itself — that's the
separate [`webapp` Deployment](#webapp-deployment) (an nginx
container that proxies to the daemon's `9801`/`9802`). To reach
the daemon's RPC directly, operators can
`kubectl port-forward svc/omnitron 9801`; to open the Console,
port-forward the `webapp` service instead.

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

Two hosts — one for the API (Titan apps), one for the Console
webapp (the nginx-served [`webapp` Deployment](#webapp-deployment),
**not** the daemon).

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

Production options:

- **Sealed Secrets** (Bitnami): commit encrypted secrets to git.
- **External Secrets Operator**: sync from AWS Secrets Manager /
  GCP Secret Manager / Vault.
- **Pod-level secret manager mount** (e.g., AWS Secrets Store CSI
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

`titan-pm`'s own autoscaler operates at the worker-pool level
within a process; HPA operates at the pod level. Use both —
HPA for cross-pod scale, `titan-pm` for cross-worker.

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

Keeps at least 2 pods up during voluntary disruptions (node
drains, cluster upgrades).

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

Allow ingress only from the nginx ingress controller; restrict
egress to in-namespace + DNS.

## Rolling updates {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` keeps capacity at 100% throughout the
rollout. `maxSurge: 1` adds one new pod, waits for it to become
ready, then terminates an old one.

For high-throughput apps, set `maxSurge: 25%` for faster
rollouts.

## Database migrations {#database-migrations}

Run as an initContainer or pre-deploy Job:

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

Use standalone `omnitron migrate up --config <file>` for containerized pre-deploy
Jobs without a daemon (`omnitron infra migrate` targets a live daemon stack with
`--stack` and `--review`). Wire as a Helm pre-install / pre-upgrade hook.

## Webapp deployment {#webapp-deployment}

Static assets behind an nginx container:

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

This mirrors what `omnitron webapp` does on a single host: an
`nginx:alpine` container serving the built Console SPA from
`/usr/share/nginx/html` and proxying `/netron/`, `/ws`,
`/api/health`, `/api/metrics` to the daemon. In k8s, point its
upstream at the `omnitron` Service (`9801` HTTP, `9802` WS)
instead of `host.docker.internal` (once `"host": "0.0.0.0"` is
configured in `$OMNITRON_HOME/config.json` after rotating the
seeded admin password).

## Observability {#observability}

- **Logs** → stdout → cluster log aggregator (Loki / Datadog /
  ELK).
- **Metrics** → the **daemon's** Prometheus endpoint on port `9803`
  (`/metrics`) aggregates per-app gauges, but in `v0.4.48` it is
  hardcoded to loopback (`127.0.0.1`) with no bind-host or
  bearer-token option. To scrape it from cluster Prometheus, run a
  same-pod scrape/proxy sidecar (or query `OmnitronMetrics` over
  authenticated Netron RPC). The per-app HTTP transport port (e.g.
  `3001`) also has a `/metrics` route, but it returns **JSON
  transport stats and is bearer-token gated** — it is not
  Prometheus exposition text, so don't point a scrape config at it.
- **Traces** → OTel collector as DaemonSet; apps export spans via
  an OpenTelemetry SDK/exporter (for logs, metrics, events, health
  and alerts, use `titan-telemetry-relay`).
- **Alerts** → `OmnitronAlerts` + PrometheusRules.

## Disaster recovery {#disaster-recovery}

Backup priorities:

1. **Postgres** — managed snapshots + WAL archiving.
2. **Omnitron daemon state** (`omnitron-data` PVC) — snapshot
   regularly; survival of the daemon is important for the
   uptime-bar history.
3. **Secrets** — backed up via the secret manager itself.

The Postgres data is the only **catastrophic** loss.
Everything else can be reconstructed.

## Cost-savings tips {#cost-savings-tips}

- **Spot / preemptible** for worker pools; on-demand for the
  daemon.
- **Memory requests equal to limits (never greater than limits), CPU limits above requests**:
  avoids OOM-kill surprises while still letting CPU burst during bin-packing
  (Kubernetes rejects Pods whose `requests.memory` exceeds `limits.memory`).
- **One daemon per cluster**, not per app.
- **`titan-cache` L1 only** for read-heavy apps to avoid Redis
  hops.

## See also {#see-also}

- [Deployment overview](./index.md)
- [PaaS](./paas.md) — for smaller setups
- [Cluster + Fleet](./../omnitron/cluster.md) — multi-cluster patterns
- [Observability](./../omnitron/observability.md)
