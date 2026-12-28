---
sidebar_position: 3
id: "es/deployment/kubernetes"
slug: "/es/docs/deployment/kubernetes"
title: "Despliegue en Kubernetes"
description: "Patrones de despliegue en Kubernetes para entornos de producción."
locale: "es"
canonicalId: "deployment/kubernetes"
canonicalSha256: "ffee7765b56b37b4"
---

# Kubernetes {#kubernetes}

Para producción a escala. El patrón: un Deployment por cada
aplicación Titan, un StatefulSet para el daemon (con su estado
persistente) y Postgres + Redis gestionados como clústeres independientes.

## Topología {#topology}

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

En Kubernetes dispones de dos patrones válidos:

| Patrón | Cuándo usarlo |
| ------- | ---- |
| **Daemon por pod** (Omnitron supervisa las aplicaciones dentro del pod) | Clústeres pequeños; uno o dos servicios por pod |
| **K8s supervisa las aplicaciones** (Omnitron actúa únicamente como plano de control) | Clústeres grandes; un Deployment por aplicación Titan; daemon de Omnitron como StatefulSet independiente para control e inspección |

Esta página cubre el patrón 2, que es la opción predeterminada para producción.

## Deployment por aplicación {#per-app-deployment}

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

### Comprender las sondas (probes) {#understand-the-probes}

El ejemplo utiliza `GET /health` HTTP de Netron para las tres sondas. Esta comprueba
si el transporte está en línea. Si una base de datos o Redis es imprescindible para atender
tráfico, expón un controlador de disponibilidad de la aplicación mediante `customRoutes` y
apunta `readinessProbe` a ese controlador. Haz que verifique las dependencias necesarias
y devuelva un estado HTTP de error mientras no estén disponibles.

| Sonda | Qué comprobar |
| --- | --- |
| Startup | Dar tiempo suficiente para un arranque en frío antes de que las demás sondas tomen el relevo |
| Liveness | Comprobar que el propio proceso sigue pudiendo atender peticiones |
| Readiness | Comprobar si esta réplica puede aceptar tráfico normal en este momento |

Dimensiona el período de gracia de terminación tanto para el hook `preStop` como para el apagado
de la aplicación. Mide un despliegue gradual real con peticiones en curso.

## El daemon de Omnitron como StatefulSet {#omnitron-daemon-as-statefulset}

El daemon necesita estado persistente (`~/.omnitron/`) y una identidad
estable:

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

El daemon **no** sirve la interfaz de la Consola por sí mismo; de eso se encarga el
[Deployment `webapp`](#webapp-deployment) independiente (un contenedor nginx
que hace de proxy hacia los puertos `9801`/`9802` del daemon). Para acceder
directamente al RPC del daemon, los operadores pueden ejecutar
`kubectl port-forward svc/omnitron 9801`; para abrir la Consola,
haz port-forward al servicio `webapp` en su lugar.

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

Dos hosts: uno para la API (aplicaciones Titan) y otro para la aplicación web de la
Consola (el [Deployment `webapp`](#webapp-deployment) servido por nginx,
**no** el daemon).

## Secretos {#secrets}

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

Opciones para producción:

- **Sealed Secrets** (Bitnami): guarda secretos cifrados en git.
- **External Secrets Operator**: sincroniza desde AWS Secrets Manager /
  GCP Secret Manager / Vault.
- **Montaje de gestor de secretos a nivel de pod** (p. ej., AWS Secrets Store CSI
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

El autoescalador propio de `titan-pm` opera a nivel del pool de workers
dentro de un proceso; HPA opera a nivel de pod. Usa ambos:
HPA para escalar entre pods y `titan-pm` para escalar entre workers.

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

Mantiene al menos 2 pods activos durante interrupciones voluntarias (drenado de
nodos, actualizaciones del clúster).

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

Permite el tráfico entrante únicamente desde el controlador ingress de nginx; restringe
el tráfico saliente al propio namespace y al DNS.

## Actualizaciones graduales (rolling updates) {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` mantiene la capacidad al 100 % durante toda la
actualización. `maxSurge: 1` añade un pod nuevo, espera a que esté
listo y luego termina uno antiguo.

Para aplicaciones de alto rendimiento, establece `maxSurge: 25%` para obtener
actualizaciones más rápidas.

## Migraciones de base de datos {#database-migrations}

Ejecútalas como un initContainer o como un Job previo al despliegue:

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

Utiliza `omnitron migrate up --config <file>` de forma independiente para Jobs
en contenedores previos al despliegue sin daemon (`omnitron infra migrate` apunta a un stack con daemon activo mediante
`--stack` y `--review`). Conéctalo como hook pre-install / pre-upgrade de Helm.

## Despliegue de la aplicación web {#webapp-deployment}

Activos estáticos detrás de un contenedor nginx:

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

Esto refleja lo que hace `omnitron webapp` en un único host: un
contenedor `nginx:alpine` que sirve la SPA compilada de la Consola desde
`/usr/share/nginx/html` y redirige mediante proxy `/netron/`, `/ws`,
`/api/health` y `/api/metrics` hacia el daemon. En k8s, apunta su
upstream al Service `omnitron` (`9801` HTTP, `9802` WS)
en lugar de `host.docker.internal`.

## Observabilidad {#observability}

- **Logs** → stdout → agregador de logs del clúster (Loki / Datadog /
  ELK).
- **Métricas** → recolecta el endpoint Prometheus del **daemon** en el
  puerto `9803` (`/metrics`), que agrega los indicadores por aplicación:
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  El puerto de transporte HTTP por aplicación (p. ej. `3001`) también tiene una
  ruta `/metrics`, pero devuelve **estadísticas de transporte en JSON y está
  protegida con token bearer**; no es texto de exposición Prometheus, así que
  no apuntes una configuración de scraping hacia ella. Enlaza el puerto de métricas del daemon
  a `0.0.0.0` y configura un token bearer si Prometheus se ejecuta fuera del host.
- **Trazas** → colector OTel como DaemonSet; las aplicaciones exportan hacia él (mediante
  `titan-telemetry-relay`).
- **Alertas** → `OmnitronAlerts` + PrometheusRules.

## Recuperación ante desastres {#disaster-recovery}

Prioridades de copia de seguridad:

1. **Postgres** — instantáneas gestionadas + archivado de WAL.
2. **Estado del daemon de Omnitron** (PVC `omnitron-data`) — realiza instantáneas
   con regularidad; la persistencia del daemon es importante para el
   historial de la barra de disponibilidad.
3. **Secretos** — respaldados a través del propio gestor de secretos.

Los datos de Postgres son la única pérdida **catastrófica**.
Todo lo demás se puede reconstruir.

## Consejos de ahorro de costes {#cost-savings-tips}

- **Instancias spot / preemptible** para los pools de workers; bajo demanda para el
  daemon.
- **Solicitudes de memoria iguales a los límites (nunca mayores que los límites) y límites de CPU por encima de las solicitudes**:
  evita sorpresas de OOM-kill y permite ráfagas de CPU durante el empaquetado de pods (bin-packing)
  (Kubernetes rechaza los Pods cuyo `requests.memory` supere a `limits.memory`).
- **Un daemon por clúster**, no por aplicación.
- **Solo L1 de `titan-cache`** para aplicaciones con alta carga de lectura para evitar saltos
  a Redis.

## Véase también {#see-also}

- [Resumen del despliegue](./index.md)
- [PaaS](./paas.md) — para configuraciones más pequeñas
- [Clúster + Flota](./../omnitron/cluster.md) — patrones multiclúster
- [Observabilidad](./../omnitron/observability.md)
