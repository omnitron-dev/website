---
sidebar_position: 3
id: "es/deployment/kubernetes"
slug: "/es/docs/deployment/kubernetes"
title: "Despliegue en Kubernetes"
description: "Patrones de despliegue en Kubernetes aptos para producción."
locale: "es"
canonicalId: "deployment/kubernetes"
canonicalSha256: "e2ee0eae19b1df6f"
---

# Kubernetes {#kubernetes}

Para producción a escala. El patrón: un Deployment por aplicación Titan, un StatefulSet para el daemon (con su estado persistente) y Postgres + Redis administrados como clústeres separados.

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

En Kubernetes existen dos patrones válidos:

| Patrón | Cuándo |
| ------ | ------ |
| **Daemon por pod** (Omnitron supervisa las aplicaciones en el pod) | Clústeres pequeños; uno o dos servicios por pod |
| **K8s supervisa las aplicaciones** (Omnitron es solo el plano de control) | Clústeres grandes; un Deployment por aplicación Titan; daemon de Omnitron como un StatefulSet separado para control e inspección |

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

### Comprender las sondas {#understand-the-probes}

El ejemplo utiliza Netron HTTP `GET /health` para las tres sondas. Esta ruta comprueba si el transporte está en línea. Si una base de datos o Redis es indispensable para atender tráfico, expón un manejador de preparación en la aplicación mediante `customRoutes` y apunta `readinessProbe` a dicho manejador. Haz que verifique las dependencias requeridas y devuelva un código de estado HTTP de error mientras no estén disponibles.

| Sonda | Qué comprobar |
| --- | --- |
| Startup | Concede tiempo suficiente para un arranque en frío antes de que las demás sondas tomen el control |
| Liveness | Comprueba que el propio proceso aún pueda atender solicitudes |
| Readiness | Comprueba si esta réplica puede aceptar tráfico normal en este momento |

Dimensiona el período de gracia de terminación tanto para el hook `preStop` como para el apagado de la aplicación. Mide un despliegue real con solicitudes en curso.

## El daemon de Omnitron como StatefulSet {#omnitron-daemon-as-statefulset}

El daemon necesita estado persistente (`~/.omnitron/`) y una identidad estable:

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

Pasar `--master --no-infra --foreground` junto con `OMNITRON_DATABASE_URL` evita la salida interactiva de la primera ejecución y el aprovisionamiento local de Docker sobre un PVC nuevo. De forma predeterminada, el daemon enlaza `9700`, `9801` y `9802` a `127.0.0.1`; antes de que el tráfico entre pods (como `webapp` o los esclavos de la flota) pueda alcanzar `svc/omnitron`, rota la contraseña inicial de administrador y establece `"host": "0.0.0.0"` en `$OMNITRON_HOME/config.json`. El daemon **no** sirve la interfaz de usuario de Console por sí mismo: de eso se encarga el [Deployment `webapp`](#webapp-deployment) independiente (un contenedor nginx que actúa como proxy hacia `9801`/`9802` del daemon). Para acceder directamente al RPC del daemon, los operadores pueden ejecutar `kubectl port-forward svc/omnitron 9801`; para abrir Console, haz port-forward al servicio `webapp` en su lugar.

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

Dos hosts: uno para la API (aplicaciones Titan) y otro para la webapp de Console (el [Deployment `webapp`](#webapp-deployment) servido con nginx, **no** el daemon).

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
- **External Secrets Operator**: sincroniza desde AWS Secrets Manager / GCP Secret Manager / Vault.
- **Montaje de gestor de secretos a nivel de pod** (p. ej., AWS Secrets Store CSI Driver).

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

El escalador automático propio de `titan-pm` opera a nivel del pool de workers dentro de un proceso; HPA opera a nivel de pod. Usa ambos: HPA para escalar entre pods y `titan-pm` para escalar entre workers.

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

Mantiene al menos 2 pods activos durante interrupciones voluntarias (drenado de nodos, actualizaciones del clúster).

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

Permite tráfico entrante solo desde el controlador ingress de nginx; restringe el tráfico saliente al mismo namespace más DNS.

## Actualizaciones progresivas {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` mantiene la capacidad al 100 % durante todo el despliegue. `maxSurge: 1` agrega un pod nuevo, espera a que esté listo y luego termina uno antiguo.

Para aplicaciones de alto rendimiento, configura `maxSurge: 25%` para obtener despliegues más rápidos.

## Migraciones de base de datos {#database-migrations}

Ejecútalas como un initContainer o un Job previo al despliegue:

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

Usa `omnitron migrate up --config <file>` de forma independiente para Jobs contenerizados previos al despliegue sin un daemon (`omnitron infra migrate` apunta a un stack con daemon activo mediante `--stack` y `--review`). Conéctalo como un hook pre-install / pre-upgrade de Helm.

## Despliegue de la webapp {#webapp-deployment}

Recursos estáticos detrás de un contenedor nginx:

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

Esto replica lo que hace `omnitron webapp` en un único host: un contenedor `nginx:alpine` que sirve la SPA compilada de Console desde `/usr/share/nginx/html` y redirige como proxy `/netron/`, `/ws`, `/api/health`, `/api/metrics` hacia el daemon. En k8s, apunta su upstream al Service `omnitron` (`9801` HTTP, `9802` WS) en lugar de `host.docker.internal` (una vez configurado `"host": "0.0.0.0"` en `$OMNITRON_HOME/config.json` tras rotar la contraseña inicial de administrador).

## Observabilidad {#observability}

- **Logs** → stdout → agregador de logs del clúster (Loki / Datadog / ELK).
- **Métricas** → el endpoint de Prometheus del **daemon** en el puerto `9803` (`/metrics`) agrega indicadores por aplicación, pero en `v0.4.51` está fijado a loopback (`127.0.0.1`) sin opción de host de enlace ni token bearer. Para recolectarlo desde el Prometheus del clúster, ejecuta un sidecar de recolección/proxy en el mismo pod (o consulta `OmnitronMetrics` a través de Netron RPC autenticado). El puerto de transporte HTTP por aplicación (p. ej., `3001`) también tiene una ruta `/metrics`, pero devuelve **estadísticas de transporte en JSON y requiere token bearer** — no es texto de exposición de Prometheus, así que no apuntes una configuración de recolección hacia ella.
- **Trazas** → colector OTel como DaemonSet; las aplicaciones exportan spans mediante un SDK/exportador de OpenTelemetry (para logs, métricas, eventos, estado de salud y alertas, usa `titan-telemetry-relay`).
- **Alertas** → `OmnitronAlerts` + PrometheusRules.

## Recuperación ante desastres {#disaster-recovery}

Prioridades de respaldo:

1. **Postgres** — instantáneas administradas + archivado de WAL.
2. **Estado del daemon de Omnitron** (PVC `omnitron-data`) — crea instantáneas con regularidad; la supervivencia del daemon es importante para el historial de la barra de disponibilidad.
3. **Secretos** — respaldados a través del propio gestor de secretos.

Los datos de Postgres son la única pérdida **catastrófica**. Todo lo demás se puede reconstruir.

## Consejos para ahorrar costos {#cost-savings-tips}

- **Instancias spot / interrumpibles** para los pools de workers; bajo demanda para el daemon.
- **Solicitudes de memoria iguales a los límites (nunca mayores que los límites) y límites de CPU por encima de las solicitudes**: evita sorpresas por OOM-kill y permite ráfagas de CPU durante el bin-packing (Kubernetes rechaza los Pods cuyo `requests.memory` supera `limits.memory`).
- **Un daemon por clúster**, no por aplicación.
- **Solo L1 en `titan-cache`** para aplicaciones con alta carga de lectura y así evitar saltos a Redis.

## Véase también {#see-also}

- [Resumen de despliegue](./index.md)
- [PaaS](./paas.md) — para configuraciones más pequeñas
- [Clúster + Flota](./../omnitron/cluster.md) — patrones multiclúster
- [Observabilidad](./../omnitron/observability.md)
