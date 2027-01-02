---
sidebar_position: 3
id: "pl/deployment/kubernetes"
slug: "/pl/docs/deployment/kubernetes"
title: "Środowisko Kubernetes"
description: "Produkcyjne wzorce wdrażania w środowisku Kubernetes."
locale: "pl"
canonicalId: "deployment/kubernetes"
canonicalSha256: "e0d6d218c1c5372d"
---

# Środowisko Kubernetes {#kubernetes}

Do wdrożeń produkcyjnych na dużą skalę. Wzorzec: jeden obiekt Deployment na aplikację Titan, jeden obiekt StatefulSet dla demona (z jego trwałym stanem) oraz zarządzane Postgres i Redis jako osobne klastry.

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

W środowisku Kubernetes dostępne są dwa poprawne wzorce:

| Wzorzec | Kiedy stosować |
| ------- | ---- |
| **Demon na każdy Pod** (Omnitron nadzoruje aplikacje wewnątrz Poda) | Małe klastry; jedna lub dwie usługi na Pod |
| **K8s nadzoruje aplikacje** (Omnitron pełni wyłącznie rolę płaszczyzny sterowania) | Duże klastry; jeden Deployment na aplikację Titan; demon Omnitron jako osobny StatefulSet do sterowania i inspekcji |

Niniejsza strona opisuje wzorzec nr 2 — domyślny wybór produkcyjny.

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

### Zrozumienie sond (probes) {#understand-the-probes}

W przykładzie wszystkie trzy sondy korzystają z endpointu Netron HTTP `GET /health`. Sprawdza on, czy warstwa transportowa działa. Jeśli baza danych lub Redis są niezbędne do obsługi ruchu, udostępnij handler gotowości aplikacji poprzez `customRoutes` i skieruj na niego `readinessProbe`. Powinien on sprawdzać wymagane zależności i zwracać kod błędu HTTP, dopóki są one niedostępne.

| Sonda | Co należy sprawdzać |
| --- | --- |
| Startup | Zapewnienie wystarczającego czasu na zimny start, zanim pozostałe sondy przejmą kontrolę |
| Liveness | Sprawdzenie, czy sam proces nadal jest w stanie obsługiwać żądania |
| Readiness | Sprawdzenie, czy dana replika może teraz przyjmować normalny ruch |

Dobierz okres łagodnego zamykania (termination grace period) tak, aby wystarczył zarówno na wykonanie hooka `preStop`, jak i na zamknięcie aplikacji. Zmierz rzeczywisty rollout podczas obsługi aktywnych żądań.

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

Przekazanie flag `--master --no-infra --foreground` wraz ze zmienną `OMNITRON_DATABASE_URL` pozwala uniknąć interaktywnego zakończenia pracy przy pierwszym uruchomieniu oraz lokalnego uruchamiania kontenerów Docker na świeżym wolumenie PVC. Domyślnie demon nasłuchuje na portach `9700`, `9801` i `9802` pod adresem `127.0.0.1`; zanim ruch między Podami (taki jak `webapp` lub węzły podrzędne floty) będzie mógł dotrzeć do `svc/omnitron`, zmień domyślne hasło administratora i ustaw `"host": "0.0.0.0"` w pliku `$OMNITRON_HOME/config.json`. Demon **nie** serwuje interfejsu Console UI bezpośrednio — odpowiada za to osobny [Deployment `webapp`](#webapp-deployment) (kontener nginx działający jako proxy do portów `9801`/`9802` demona). Aby uzyskać bezpośredni dostęp do RPC demona, operatorzy mogą użyć `kubectl port-forward svc/omnitron 9801`; aby otworzyć Console, należy zamiast tego przekierować port usługi `webapp`.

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

Dwa hosty — jeden dla API (aplikacje Titan), drugi dla aplikacji webowej Console (serwowany przez nginx [Deployment `webapp`](#webapp-deployment), **nie** bezpośrednio przez demona).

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

- **Sealed Secrets** (Bitnami): zapisywanie zaszyfrowanych sekretów bezpośrednio w repozytorium Git.
- **External Secrets Operator**: synchronizacja z AWS Secrets Manager / GCP Secret Manager / Vault.
- **Montowanie menedżera sekretów na poziomie Poda** (np. AWS Secrets Store CSI Driver).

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

Własny autoscaler narzędzia `titan-pm` działa na poziomie puli workerów wewnątrz procesu; HPA działa na poziomie Podów. Stosuj oba rozwiązania — HPA do skalowania między Podami, a `titan-pm` do skalowania między workerami.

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

Utrzymuje co najmniej 2 działające Pody podczas planowanych zakłóceń (opróżnianie węzłów, aktualizacje klastra).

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

Zezwalaj na ruch przychodzący (ingress) wyłącznie z kontrolera nginx ingress; ogranicz ruch wychodzący (egress) do komunikacji wewnątrz przestrzeni nazw (namespace) oraz DNS.

## Aktualizacje kroczące (rolling updates) {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

Parametr `maxUnavailable: 0` utrzymuje 100% wydajności przez cały czas trwania wdrożenia. Parametr `maxSurge: 1` uruchamia jeden nowy Pod, czeka aż osiągnie stan gotowości (ready), a następnie zamyka jeden ze starych Podów.

W przypadku aplikacji o dużym natężeniu ruchu ustaw `maxSurge: 25%`, aby przyspieszyć wdrażanie.

## Migracje bazy danych {#database-migrations}

Uruchamiaj jako initContainer lub pre-deploy Job:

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

Użyj samodzielnego polecenia `omnitron migrate up --config <file>` dla skonteneryzowanych zadań przed wdrożeniem (pre-deploy Jobs) bez demona (polecenie `omnitron infra migrate` jest przeznaczone dla działającego stosu z demonem i wymaga flag `--stack` oraz `--review`). Podłącz je jako hook Helm pre-install / pre-upgrade.

## Wdrożenie aplikacji webowej (webapp) {#webapp-deployment}

Zasoby statyczne za kontenerem nginx:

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

Odzwierciedla to działanie polecenia `omnitron webapp` na pojedynczym hoście: kontener `nginx:alpine` serwujący zbudowaną aplikację SPA Console z katalogu `/usr/share/nginx/html` i przekierowujący ścieżki `/netron/`, `/ws`, `/api/health`, `/api/metrics` do demona. W środowisku k8s wskaż jako upstream usługę `omnitron` (`9801` HTTP, `9802` WS) zamiast `host.docker.internal` (po skonfigurowaniu `"host": "0.0.0.0"` w pliku `$OMNITRON_HOME/config.json` i zmianie domyślnego hasła administratora).

## Obserwowalność {#observability}

- **Logi** → stdout → klastrowy agregator logów (Loki / Datadog / ELK).
- **Metryki** → endpoint Prometheusa **demona** na porcie `9803` (`/metrics`) agreguje wskaźniki (gauges) dla poszczególnych aplikacji, jednak w wersji `v0.4.49` jest on na stałe powiązany z interfejsem loopback (`127.0.0.1`) bez opcji konfiguracji adresu nasłuchiwania ani uwierzytelniania bearer tokenem. Aby zbierać z niego metryki za pomocą klastrowego Prometheusa, uruchom kontener pomocniczy (sidecar) typu scrape/proxy w tym samym Podzie (lub odpytuj `OmnitronMetrics` przez uwierzytelnione połączenie Netron RPC). Port transportowy HTTP poszczególnych aplikacji (np. `3001`) również udostępnia trasę `/metrics`, lecz zwraca ona **statystyki transportowe w formacie JSON i wymaga uwierzytelnienia bearer tokenem** — nie jest to format tekstowy Prometheusa, dlatego nie kieruj na nią konfiguracji scrapera.
- **Ślady (Traces)** → kolektor OTel jako DaemonSet; aplikacje eksportują spany za pomocą SDK/eksportera OpenTelemetry (dla logów, metryk, zdarzeń, statusów zdrowia i alertów użyj `titan-telemetry-relay`).
- **Alerty** → `OmnitronAlerts` + reguły PrometheusRules.

## Odtwarzanie po awarii (Disaster Recovery) {#disaster-recovery}

Priorytety tworzenia kopii zapasowych:

1. **Postgres** — zarządzane migawki (snapshots) + archiwizacja WAL.
2. **Stan demona Omnitron** (PVC `omnitron-data`) — regularnie wykonuj migawki; zachowanie stanu demona jest istotne dla historii paska dostępności (uptime-bar).
3. **Sekrety** — zabezpieczane kopiami zapasowymi przez sam menedżer sekretów.

Dane w bazie Postgres są jedyną **katastrofalną** utratą. Wszystko inne można odtworzyć.

## Wskazówki dotyczące oszczędności kosztów {#cost-savings-tips}

- **Instancje Spot / preemptible** dla pul workerów; instancje on-demand dla demona.
- **Żądania pamięci (requests) równe limitom (nigdy większe niż limity), limity CPU powyżej żądań**: pozwala uniknąć niespodziewanego ubicia procesów przez OOM-kill, a jednocześnie umożliwia CPU korzystanie z nadwyżek (burst) podczas upakowywania Podów (Kubernetes odrzuca Pody, których `requests.memory` przekracza `limits.memory`).
- **Jeden demon na klaster**, a nie na każdą aplikację.
- **Wyłącznie warstwa L1 w `titan-cache`** dla aplikacji o przewadze odczytów, aby uniknąć dodatkowych przeskoków sieciowych do Redisa.

## Zobacz też {#see-also}

- [Przegląd wdrożeń](./index.md)
- [PaaS](./paas.md) — dla mniejszych konfiguracji
- [Klaster + Flota](./../omnitron/cluster.md) — wzorce wieloklastrowe
- [Obserwowalność](./../omnitron/observability.md)
