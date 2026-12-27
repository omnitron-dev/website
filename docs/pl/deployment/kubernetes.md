---
sidebar_position: 3
id: "pl/deployment/kubernetes"
slug: "/pl/docs/deployment/kubernetes"
title: "Wdrażanie w Kubernetes"
description: "Wzorce produkcyjnego wdrażania w Kubernetes."
locale: "pl"
canonicalId: "deployment/kubernetes"
canonicalSha256: "f282d5da2d386d6e"
---

# Wdrażanie w Kubernetes {#kubernetes}

Do wdrożeń produkcyjnych na dużą skalę. Przyjęty wzorzec zakłada: jeden Deployment na każdą aplikację Titan, jeden StatefulSet dla demona (z jego trwałym stanem) oraz zarządzane klastry Postgres i Redis jako osobne usługi.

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

W Kubernetes dostępne są dwa poprawne wzorce:

| Wzorzec | Kiedy stosować |
| ------- | -------------- |
| **Demon na każdy pod** (Omnitron nadzoruje aplikacje wewnątrz poda) | Małe klastry; jedna lub dwie usługi na pod |
| **K8s nadzoruje aplikacje** (Omnitron pełni wyłącznie rolę płaszczyzny sterowania) | Duże klastry; jeden Deployment na każdą aplikację Titan; demon Omnitron jako osobny StatefulSet do sterowania i inspekcji |

Ten dokument opisuje wzorzec 2 — domyślny wariant produkcyjny.

## Deployment dla każdej aplikacji {#per-app-deployment}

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

### Zrozumienie działania sond (probes) {#understand-the-probes}

W powyższym przykładzie wszystkie trzy sondy korzystają z endpointu Netron HTTP `GET /health`. Sprawdza on, czy warstwa transportowa działa. Jeśli do obsługi ruchu niezbędna jest baza danych lub Redis, udostępnij własny handler gotowości aplikacji przez `customRoutes` i skieruj na niego `readinessProbe`. Handler powinien weryfikować wymagane zależności i zwracać kod błędu HTTP, dopóki są one niedostępne.

| Sonda | Co powinna sprawdzać |
| --- | --- |
| Startup | Zapewnia wystarczająco dużo czasu na zimny start, zanim pozostałe sondy przejmą kontrolę |
| Liveness | Sprawdza, czy sam proces nadal jest w stanie obsługiwać żądania |
| Readiness | Sprawdza, czy dana replika może w tym momencie przyjmować normalny ruch |

Dobierz okres łagodnego zakończenia (`terminationGracePeriodSeconds`) tak, aby wystarczył zarówno na wykonanie hooka `preStop`, jak i na bezpieczne zamknięcie aplikacji. Zmierz rzeczywisty przebieg wdrożenia przy aktywnych żądaniach w locie.

## Demon Omnitron jako StatefulSet {#omnitron-daemon-as-statefulset}

Demon wymaga trwałego stanu (`~/.omnitron/`) oraz stabilnej tożsamości:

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

Demon **nie** serwuje samodzielnie interfejsu Console — odpowiada za to osobny [Deployment `webapp`](#webapp-deployment) (kontener nginx przekierowujący ruch do portów `9801`/`9802` demona). Aby połączyć się bezpośrednio z RPC demona, operatorzy mogą użyć `kubectl port-forward svc/omnitron 9801`; aby otworzyć Console, należy przekierować port usługi `webapp`.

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

Dwa hosty — jeden dla API (aplikacje Titan), drugi dla aplikacji webowej Console (serwowany przez nginx [Deployment `webapp`](#webapp-deployment), a **nie** bezpośrednio przez demona).

## Sekrety (Secrets) {#secrets}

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

Rozwiązania produkcyjne:

- **Sealed Secrets** (Bitnami): zapisywanie zaszyfrowanych sekretów bezpośrednio w repozytorium Git.
- **External Secrets Operator**: synchronizacja z AWS Secrets Manager / GCP Secret Manager / Vault.
- **Montowanie menedżera sekretów na poziomie poda** (np. AWS Secrets Store CSI Driver).

## Skalowanie poziome (HorizontalPodAutoscaler) {#horizontalpodautoscaler}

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

Wbudowany autoskaler `titan-pm` działa na poziomie puli workerów w obrębie jednego procesu; HPA operuje na poziomie podów. Stosuj oba mechanizmy równocześnie — HPA do skalowania między podami, a `titan-pm` do skalowania między workerami.

## Budżet zakłóceń (PodDisruptionBudget) {#poddisruptionbudget}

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

Utrzymuje co najmniej 2 działające pody podczas zaplanowanych zakłóceń (opróżniania węzłów, aktualizacji klastra).

## Polityki sieciowe (NetworkPolicy) {#networkpolicy}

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

Zezwala na ruch przychodzący wyłącznie z kontrolera nginx Ingress oraz ogranicza ruch wychodzący do bieżącej przestrzeni nazw i zapytań DNS.

## Aktualizacje kroczące (rolling updates) {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` utrzymuje 100% przepustowości przez cały czas trwania wdrożenia. `maxSurge: 1` uruchamia jeden nowy pod, czeka na osiągnięcie przez niego gotowości, a następnie kończy działanie starego poda.

W przypadku aplikacji o dużym natężeniu ruchu ustaw `maxSurge: 25%`, aby przyspieszyć wdrożenia.

## Migracje bazy danych {#database-migrations}

Uruchamiaj jako `initContainer` lub zadanie `Job` przed wdrożeniem:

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

Podepnij jako hook Helm `pre-install` / `pre-upgrade`.

## Wdrożenie aplikacji webowej (webapp) {#webapp-deployment}

Statyczne zasoby za kontenerem nginx:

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

Odzwierciedla to działanie polecenia `omnitron webapp` na pojedynczym hoście: kontener `nginx:alpine` serwuje zbudowaną aplikację SPA Console z katalogu `/usr/share/nginx/html` i przekierowuje ścieżki `/netron/`, `/ws`, `/api/health` oraz `/api/metrics` do demona. W Kubernetes wskaż jako upstream usługę `omnitron` (`9801` HTTP, `9802` WS) zamiast `host.docker.internal`.

## Obserwowalność {#observability}

- **Logi** → stdout → klastrowy agregator logów (Loki / Datadog / ELK).
- **Metryki** → pobieraj metryki z endpointu Prometheus **demona** na porcie `9803` (`/metrics`), który agreguje wskaźniki dla poszczególnych aplikacji:
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  Port transportu HTTP poszczególnych aplikacji (np. `3001`) również udostępnia ścieżkę `/metrics`, ale zwraca ona **statystyki transportu w formacie JSON i jest zabezpieczona tokenem bearer** — nie jest to format tekstowy Prometheusa, więc nie kieruj na nią konfiguracji scrapera. Zbinduj port metryk demona do `0.0.0.0` i skonfiguruj token bearer, jeśli Prometheus działa poza tym samym hostem.
- **Ślady (Traces)** → kolektor OTel jako DaemonSet; aplikacje eksportują do niego dane (przez `titan-telemetry-relay`).
- **Alerty** → `OmnitronAlerts` + PrometheusRules.

## Odtwarzanie po awarii (Disaster Recovery) {#disaster-recovery}

Priorytety kopii zapasowych:

1. **Postgres** — zarządzane migawki (snapshots) + archiwizacja WAL.
2. **Stan demona Omnitron** (`omnitron-data` PVC) — regularne migawki; zachowanie stanu demona jest istotne dla historii wykresu dostępności (uptime-bar).
3. **Sekrety** — zabezpieczane za pośrednictwem samego menedżera sekretów.

Dane w Postgresie są jedynym elementem, którego utrata byłaby **katastrofalna**. Wszystko pozostałe można odtworzyć.

## Wskazówki dotyczące optymalizacji kosztów {#cost-savings-tips}

- **Instancje spot / preemptible** dla pul workerów; on-demand dla demona.
- **Memory requests > limits, CPU limits > requests**: zapewnia zapas mocy przy skokach obciążenia przy jednoczesnym efektywnym upakowaniu (bin-packing).
- **Jeden demon na klaster**, a nie na każdą aplikację.
- **`titan-cache` tylko w trybie L1** dla aplikacji z przewagą odczytów, aby uniknąć dodatkowych zapytań do Redisa.

## Zobacz też {#see-also}

- [Przegląd wdrażania](./index.md)
- [PaaS](./paas.md) — dla mniejszych środowisk
- [Klaster i flota](./../omnitron/cluster.md) — wzorce wieloklastrowe
- [Obserwowalność](./../omnitron/observability.md)
