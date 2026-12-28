---
sidebar_position: 3
id: "pl/deployment/kubernetes"
slug: "/pl/docs/deployment/kubernetes"
title: "Wdrożenie w Kubernetes"
description: "Produkcyjne wzorce wdrażania w Kubernetes."
locale: "pl"
canonicalId: "deployment/kubernetes"
canonicalSha256: "ffee7765b56b37b4"
---

# Wdrożenie w Kubernetes {#kubernetes}

Do zastosowań produkcyjnych na dużą skalę. Wzorzec: jeden zasób Deployment na każdą aplikację Titan, jeden StatefulSet dla demona (wraz z jego trwałym stanem) oraz zarządzane instancje Postgres + Redis jako osobne klastry.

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

W Kubernetes masz do wyboru dwa poprawne wzorce:

| Wzorzec | Kiedy stosować |
| ------- | -------------- |
| **Demon na poda** (Omnitron nadzoruje aplikacje wewnątrz poda) | Małe klastry; jedna lub dwie usługi na poda |
| **K8s nadzoruje aplikacje** (Omnitron pełni wyłącznie rolę płaszczyzny sterowania) | Duże klastry; jeden Deployment na każdą aplikację Titan; demon Omnitron jako osobny StatefulSet do sterowania i inspekcji |

Na tej stronie omawiamy wzorzec 2 — domyślny wariant produkcyjny.

## Osobny Deployment dla każdej aplikacji {#per-app-deployment}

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

### Jak działają sondy (probes) {#understand-the-probes}

W przykładzie wszystkie trzy sondy korzystają z żądania Netron HTTP `GET /health`. Sprawdza ono, czy warstwa transportowa działa. Jeśli baza danych lub Redis są niezbędne do obsługi ruchu, udostępnij własny handler gotowości aplikacji przez `customRoutes` i skieruj na niego sondę `readinessProbe`. Niech weryfikuje on wymagane zależności i zwraca kod błędu HTTP, dopóki są one niedostępne.

| Sonda | Co należy sprawdzać |
| --- | --- |
| Startup | Zapewnij wystarczająco dużo czasu na zimny start, zanim pozostałe sondy przejmą kontrolę |
| Liveness | Sprawdź, czy sam proces nadal potrafi obsługiwać żądania |
| Readiness | Sprawdź, czy ta replika może już przyjmować zwykły ruch |

Dobierz okres łagodnego zamykania zarówno pod kątem hooka `preStop`, jak i zamykania samej aplikacji. Zmierz rzeczywisty czas wdrożenia przy aktywnych żądaniach w locie.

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

Sam demon **nie** serwuje interfejsu Console UI — odpowiada za to osobny [Deployment `webapp`](#webapp-deployment) (kontener nginx działający jako proxy do portów demona `9801`/`9802`). Aby połączyć się bezpośrednio z RPC demona, operatorzy mogą użyć `kubectl port-forward svc/omnitron 9801`; aby otworzyć Console, należy zamiast tego przekierować port usługi `webapp`.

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

Dwa hosty — jeden dla API (aplikacje Titan), drugi dla aplikacji webowej Console (serwowany przez nginx [Deployment `webapp`](#webapp-deployment), **nie** przez samego demona).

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

Opcje produkcyjne:

- **Sealed Secrets** (Bitnami): commitowanie zaszyfrowanych sekretów do repozytorium git.
- **External Secrets Operator**: synchronizacja z AWS Secrets Manager / GCP Secret Manager / Vault.
- **Montowanie menedżera sekretów na poziomie poda** (np. AWS Secrets Store CSI Driver).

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

Wbudowany autoskaler `titan-pm` działa na poziomie puli workerów wewnątrz procesu; HPA działa na poziomie podów. Stosuj oba — HPA do skalowania między podami, a `titan-pm` do skalowania między workerami.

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

Utrzymuje co najmniej 2 działające pody podczas dobrowolnych zakłóceń (opróżnianie węzłów, aktualizacje klastra).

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

Zezwalaj na ruch przychodzący wyłącznie z kontrolera nginx ingress; ogranicz ruch wychodzący do komunikacji wewnątrz przestrzeni nazw (namespace) oraz DNS.

## Aktualizacje kroczące (Rolling updates) {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` utrzymuje 100% przepustowości przez cały czas trwania wdrożenia. `maxSurge: 1` dodaje jeden nowy pod, czeka aż osiągnie stan gotowości, a następnie zamyka stary.

W przypadku aplikacji o dużym natężeniu ruchu ustaw `maxSurge: 25%`, aby przyspieszyć wdrożenia.

## Migracje bazy danych {#database-migrations}

Uruchamiaj je jako initContainer lub zadanie Job przed wdrożeniem:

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

W przypadku skonteneryzowanych zadań Job uruchamianych przed wdrożeniem bez demona użyj samodzielnego polecenia `omnitron migrate up --config <file>` (`omnitron infra migrate` działa na działającym stosie demona z flagami `--stack` i `--review`). Podepnij to jako hook pre-install / pre-upgrade w Helm.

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

Odzwierciedla to działanie `omnitron webapp` na pojedynczym hoście: kontener `nginx:alpine` serwujący zbudowaną aplikację SPA Console z katalogu `/usr/share/nginx/html` i przekierowujący ścieżki `/netron/`, `/ws`, `/api/health`, `/api/metrics` do demona. W klastrze k8s wskaż jako upstream usługę `omnitron` (`9801` HTTP, `9802` WS) zamiast `host.docker.internal`.

## Obserwowalność {#observability}

- **Logi** → stdout → klastrowy agregator logów (Loki / Datadog / ELK).
- **Metryki** → pobieraj z endpointu Prometheus **demona** na porcie `9803` (`/metrics`), który agreguje wskaźniki typu gauge dla poszczególnych aplikacji:
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  Port transportowy HTTP poszczególnych aplikacji (np. `3001`) również udostępnia trasę `/metrics`, jednak zwraca ona **statystyki transportowe w formacie JSON i jest chroniona tokenem bearer** — nie jest to format tekstowy Prometheus, więc nie kieruj na nią konfiguracji scrapowania. Powiąż port metryk demona z adresem `0.0.0.0` i skonfiguruj token bearer, jeśli Prometheus działa poza hostem.
- **Ślady (Traces)** → kolektor OTel jako DaemonSet; aplikacje eksportują do niego dane (przez `titan-telemetry-relay`).
- **Alerty** → `OmnitronAlerts` + reguły PrometheusRules.

## Odtwarzanie po awarii (Disaster recovery) {#disaster-recovery}

Priorytety kopii zapasowych:

1. **Postgres** — zarządzane migawki + archiwizacja WAL.
2. **Stan demona Omnitron** (PVC `omnitron-data`) — wykonuj regularne migawki; zachowanie danych demona jest ważne dla historii paska dostępności (uptime-bar).
3. **Sekrety** — zabezpieczane kopią zapasową w samym menedżerze sekretów.

Dane w bazie Postgres to jedyna **katastrofalna** strata. Wszystko inne można odtworzyć.

## Wskazówki dotyczące optymalizacji kosztów {#cost-savings-tips}

- **Instancje Spot / preemptible** dla pul workerów; instancje on-demand dla demona.
- **Żądania pamięci równe limitom (nigdy większe od limitów), limity CPU powyżej żądań**: pozwala uniknąć niespodziewanych zakończeń OOM-kill, a jednocześnie umożliwia CPU korzystanie z nadwyżek (burst) podczas upakowywania podów (Kubernetes odrzuca pody, których `requests.memory` przekracza `limits.memory`).
- **Jeden demon na klaster**, nie na każdą aplikację.
- **Wyłącznie pamięć podręczna L1 w `titan-cache`** dla aplikacji z przewagą odczytów, aby uniknąć dodatkowych zapytań sieciowych do Redisa.

## Zobacz też {#see-also}

- [Przegląd wdrażania](./index.md)
- [PaaS](./paas.md) — dla mniejszych wdrożeń
- [Klaster + Flota](./../omnitron/cluster.md) — wzorce wieloklastrowe
- [Obserwowalność](./../omnitron/observability.md)
