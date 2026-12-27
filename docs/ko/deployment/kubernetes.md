---
sidebar_position: 3
id: "ko/deployment/kubernetes"
slug: "/ko/docs/deployment/kubernetes"
title: "쿠버네티스"
description: "프로덕션 수준의 쿠버네티스 배포 패턴입니다."
locale: "ko"
canonicalId: "deployment/kubernetes"
canonicalSha256: "f282d5da2d386d6e"
---

# 쿠버네티스 {#kubernetes}

대규모 프로덕션 환경을 위한 구성입니다. 기본 패턴은 Titan 앱마다 하나의 Deployment를 두고, (영구 상태를 유지하는) 데몬용 StatefulSet 하나를 별도로 운영하며, 관리형 Postgres와 Redis를 독립된 클러스터로 구성하는 것입니다.

## 토폴로지 {#topology}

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

쿠버네티스에서는 두 가지 유효한 패턴을 사용할 수 있습니다.

| 패턴 | 적합한 상황 |
| --- | --- |
| **파드당 데몬(Daemon-per-pod)** (Omnitron이 파드 내 앱들을 감독) | 소규모 클러스터, 파드당 서비스가 한두 개인 경우 |
| **K8s가 앱 감독(K8s-supervises-apps)** (Omnitron은 제어 평면 역할만 수행) | 대규모 클러스터, Titan 앱당 하나의 Deployment, 제어 및 검사를 위한 별도의 StatefulSet으로 Omnitron 데몬 구성 |

이 문서에서는 프로덕션 기본 패턴인 2번 패턴을 다룹니다.

## 앱별 Deployment {#per-app-deployment}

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

### 프로브 이해하기 {#understand-the-probes}

이 예제에서는 세 가지 프로브 모두에 Netron HTTP `GET /health`를 사용합니다. 이는 트랜스포트가 온라인 상태인지 확인합니다. 트래픽을 처리하는 데 데이터베이스나 Redis가 필수적이라면, `customRoutes`를 통해 애플리케이션 준비 상태(readiness) 핸들러를 노출하고 `readinessProbe`가 해당 핸들러를 가리키도록 설정하세요. 핸들러가 필수 의존성을 확인하고 이를 사용할 수 없는 동안에는 실패 HTTP 상태를 반환하도록 구현해야 합니다.

| 프로브 | 점검할 대상 결정 기준 |
| --- | --- |
| Startup | 다른 프로브가 동작하기 전에 콜드 스타트에 충분한 시간을 허용합니다 |
| Liveness | 프로세스 자체가 여전히 요청을 처리할 수 있는지 확인합니다 |
| Readiness | 이 레플리카가 지금 정상 트래픽을 수락할 수 있는지 확인합니다 |

`preStop` 훅과 애플리케이션 종료 모두를 고려하여 종료 유예 기간(termination grace period)을 산정하세요. 처리 중인(in-flight) 요청이 있는 상태에서 실제 롤아웃을 측정해 검증하는 것이 좋습니다.

## StatefulSet으로 Omnitron 데몬 배포 {#omnitron-daemon-as-statefulset}

데몬에는 영구 상태(`~/.omnitron/`)와 안정적인 식별자(identity)가 필요합니다.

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
            # Daemon state lives under $HOME/.omnitron — point HOME at the PVC.
            - { name: HOME,     value: /var/lib/omnitron }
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

데몬은 Console UI를 직접 서빙하지 **않습니다**. 이는 별도의 [`webapp` Deployment](#webapp-deployment)(데몬의 `9801`/`9802`로 프록시하는 nginx 컨테이너)가 담당합니다. 데몬의 RPC에 직접 연결하려면 운영자가 `kubectl port-forward svc/omnitron 9801`을 실행하면 되며, Console을 열려면 대신 `webapp` 서비스를 포트 포워딩하세요.

## Ingress 구성 {#ingress}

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

호스트는 두 개를 사용합니다. 하나는 API(Titan 앱)용이고, 다른 하나는 Console 웹앱(데몬이 **아닌** nginx가 서빙하는 [`webapp` Deployment](#webapp-deployment))용입니다.

## Secrets 관리 {#secrets}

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

프로덕션 환경에서의 선택지는 다음과 같습니다.

- **Sealed Secrets** (Bitnami): 암호화된 시크릿을 Git에 커밋합니다.
- **External Secrets Operator**: AWS Secrets Manager, GCP Secret Manager 또는 Vault와 동기화합니다.
- **파드 수준 시크릿 매니저 마운트**: 예를 들어 AWS Secrets Store CSI Driver를 사용합니다.

## HorizontalPodAutoscaler 구성 {#horizontalpodautoscaler}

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

`titan-pm` 자체의 오토스케일러는 프로세스 내부의 워커 풀 수준에서 동작하며, HPA는 파드 수준에서 동작합니다. 파드 간 확장을 위해 HPA를, 워커 간 확장을 위해 `titan-pm`을 함께 사용하세요.

## PodDisruptionBudget 구성 {#poddisruptionbudget}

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

자발적 중단(노드 드레인, 클러스터 업그레이드 등) 중에도 최소 2개의 파드가 실행 상태를 유지하도록 보장합니다.

## NetworkPolicy 구성 {#networkpolicy}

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

nginx 인그레스 컨트롤러로부터의 인그레스(ingress)만 허용하고, 이그레스(egress)는 동일 네임스페이스 내부와 DNS로 제한합니다.

## 롤링 업데이트 {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0`은 롤아웃 전체 과정 동안 처리 용량을 100%로 유지합니다. `maxSurge: 1`은 새 파드 하나를 추가하고 준비 상태(ready)가 될 때까지 기다린 뒤 기존 파드 하나를 종료합니다.

처리량이 높은 앱의 경우 더 빠른 롤아웃을 위해 `maxSurge: 25%`로 설정하세요.

## 데이터베이스 마이그레이션 {#database-migrations}

`initContainer` 또는 배포 전 Job으로 실행합니다.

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
          command: ['pnpm', 'omnitron', 'infra', 'migrate']
          env:
            - { name: DATABASE_URL, valueFrom: { secretKeyRef: { name: api-secrets, key: database-url } } }
```

Helm pre-install / pre-upgrade 훅으로 연결하세요.

## 웹앱 Deployment {#webapp-deployment}

nginx 컨테이너 뒤에서 정적 에셋을 서빙합니다.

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

이는 단일 호스트에서 `omnitron webapp`이 수행하는 동작을 그대로 반영한 것입니다. 즉, `nginx:alpine` 컨테이너가 `/usr/share/nginx/html`에서 빌드된 Console SPA를 서빙하고 `/netron/`, `/ws`, `/api/health`, `/api/metrics`를 데몬으로 프록시합니다. 쿠버네티스에서는 업스트림 대상을 `host.docker.internal` 대신 `omnitron` Service(`9801` HTTP, `9802` WS)로 지정하세요.

## 옵저버빌리티 {#observability}

- **로그** → stdout → 클러스터 로그 수집기(Loki / Datadog / ELK).
- **메트릭** → 포트 `9803`(`/metrics`)에 있는 **데몬의** Prometheus 엔드포인트를 스크래핑하세요. 이 엔드포인트는 앱별 게이지를 집계합니다.
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  앱별 HTTP 트랜스포트 포트(예: `3001`)에도 `/metrics` 라우트가 있지만, 이는 **JSON 형식의 트랜스포트 통계를 반환하며 베어러 토큰(bearer token) 인증이 필요**합니다. Prometheus 노출 형식의 텍스트가 아니므로 여기에 스크래핑 설정을 연결하지 마세요. Prometheus가 호스트 외부에서 실행되는 경우 데몬 메트릭 포트를 `0.0.0.0`에 바인딩하고 베어러 토큰을 설정하세요.
- **트레이스** → DaemonSet으로 배포한 OTel 컬렉터로 앱이 (`titan-telemetry-relay`를 통해) 내보냅니다.
- **알림** → `OmnitronAlerts` + PrometheusRules.

## 재해 복구 {#disaster-recovery}

백업 우선순위는 다음과 같습니다.

1. **Postgres** — 관리형 스냅샷 및 WAL 아카이빙.
2. **Omnitron 데몬 상태** (`omnitron-data` PVC) — 정기적으로 스냅샷을 생성합니다. 가동 시간 바(uptime-bar) 이력을 유지하려면 데몬 상태의 보존이 중요합니다.
3. **Secrets** — 시크릿 매니저 자체를 통해 백업합니다.

**치명적인** 데이터 손실에 해당하는 것은 Postgres 데이터뿐입니다. 나머지 모든 요소는 재구성할 수 있습니다.

## 비용 절감 팁 {#cost-savings-tips}

- 워커 풀에는 **스팟(Spot) / 선점형(preemptible)** 인스턴스를, 데몬에는 온디맨드(on-demand) 인스턴스를 사용하세요.
- **Memory requests > limits, CPU limits > requests**: 효율적으로 빈 패킹(bin-packing)하면서도 버스트 상황에서 여유 공간을 확보할 수 있습니다.
- 앱마다가 아니라 **클러스터당 하나의 데몬**만 실행하세요.
- 읽기 부하가 높은 앱에서는 Redis 홉을 피하기 위해 **`titan-cache` L1 전용** 구성을 사용하세요.

## 참고 자료 {#see-also}

- [배포 개요](./index.md)
- [PaaS](./paas.md) — 더 작은 규모의 구성을 위한 안내
- [클러스터 + 플릿](./../omnitron/cluster.md) — 멀티 클러스터 패턴
- [옵저버빌리티](./../omnitron/observability.md)
