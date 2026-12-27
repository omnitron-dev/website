---
sidebar_position: 3
id: "ja/deployment/kubernetes"
slug: "/ja/docs/deployment/kubernetes"
title: "Kubernetes デプロイ"
description: "本番環境向けの Kubernetes デプロイパターンです。"
locale: "ja"
canonicalId: "deployment/kubernetes"
canonicalSha256: "f282d5da2d386d6e"
---

# Kubernetes {#kubernetes}

大規模な本番環境向けの構成です。基本パターンとして、Titan アプリごとに 1 つの Deployment を配置し、デーモン（永続状態を含む）用に 1 つの StatefulSet を配置し、マネージドの Postgres と Redis を別クラスターとして運用します。

## トポロジー {#topology}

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

Kubernetes では、有効な構成パターンが 2 つあります。

| パターン | 適用場面 |
| ------- | ---- |
| **Pod ごとにデーモンを配置**（Omnitron が Pod 内のアプリを監視） | 小規模クラスター。Pod あたり 1〜2 個のサービスを実行する場合 |
| **K8s がアプリを監視**（Omnitron はコントロールプレーンのみを担当） | 大規模クラスター。Titan アプリごとに 1 つの Deployment を配置し、制御・検査用の Omnitron デーモンを独立した StatefulSet として運用する場合 |

このページでは、本番環境のデフォルトであるパターン 2 について解説します。

## アプリごとの Deployment {#per-app-deployment}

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

### プローブの仕組み {#understand-the-probes}

この例では、3 種類のプローブすべてに Netron HTTP の `GET /health` を使用しています。これはトランスポートがオンラインかどうかを確認します。トラフィックを処理するためにデータベースや Redis が必須である場合は、`customRoutes` を通じてアプリケーションの Readiness ハンドラーを公開し、`readinessProbe` の宛先をそのハンドラーに設定してください。ハンドラー内で必要な依存関係をチェックし、利用できない間は失敗を示す HTTP ステータスを返すようにします。

| プローブ | 確認すべき内容 |
| --- | --- |
| Startup | 他のプローブが引き継ぐ前に、コールドスタートに十分な時間を確保する |
| Liveness | プロセス自体が引き続きリクエストを処理できる状態かを確認する |
| Readiness | このレプリカが今すぐ通常トラフィックを受け入れられる状態かを確認する |

終了猶予期間（termination grace period）は、`preStop` フックとアプリケーションのシャットダウン処理の両方を考慮したサイズに設定してください。処理中のリクエストがある状態で実際のロールアウトを計測して調整することをおすすめします。

## StatefulSet としての Omnitron デーモン {#omnitron-daemon-as-statefulset}

デーモンには永続状態（`~/.omnitron/`）と安定した識別子が必要です。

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

デーモン自体は Console UI を提供**しません**。Console UI は別の [`webapp` Deployment](#webapp-deployment)（デーモンの `9801`/`9802` にプロキシする nginx コンテナ）が担当します。デーモンの RPC に直接接続するには、運用者が `kubectl port-forward svc/omnitron 9801` を実行します。Console を開く場合は、代わりに `webapp` サービスに対して port-forward を行ってください。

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

ホストは 2 つ用意します。1 つは API（Titan アプリ）用、もう 1 つは Console webapp（デーモン**ではなく**、nginx が配信する [`webapp` Deployment](#webapp-deployment)）用です。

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

本番環境での選択肢：

- **Sealed Secrets**（Bitnami）：暗号化したシークレットを Git にコミットします。
- **External Secrets Operator**：AWS Secrets Manager / GCP Secret Manager / Vault から同期します。
- **Pod レベルのシークレットマネージャーマウント**（例：AWS Secrets Store CSI Driver）。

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

`titan-pm` 独自のオートスケーラーはプロセス内のワーカープールレベルで動作し、HPA は Pod レベルで動作します。Pod 間のスケールには HPA、ワーカー間のスケールには `titan-pm` というように、両方を併用してください。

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

自発的な中断（ノードのドレインやクラスターのアップグレード）の際にも、少なくとも 2 つの Pod を稼働状態に保ちます。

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

Ingress は nginx Ingress コントローラーからのみ許可し、Egress は同一 Namespace 内および DNS のみに制限します。

## ローリングアップデート {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` を指定すると、ロールアウト全体を通じてキャパシティを 100% に維持できます。`maxSurge: 1` により新しい Pod を 1 つ追加し、Ready になるまで待ってから古い Pod を 1 つ終了します。

高スループットなアプリでは、ロールアウトを高速化するために `maxSurge: 25%` を設定してください。

## データベースマイグレーション {#database-migrations}

initContainer またはデプロイ前の Job として実行します。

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

Helm の pre-install / pre-upgrade フックとして組み込みます。

## Webapp デプロイ {#webapp-deployment}

nginx コンテナの背後に静的アセットを配置します。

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

これは単一ホスト上で `omnitron webapp` が行う動作を再現したものです。`nginx:alpine` コンテナが `/usr/share/nginx/html` からビルド済みの Console SPA を配信し、`/netron/`、`/ws`、`/api/health`、`/api/metrics` をデーモンへプロキシします。k8s 上では、アップストリームの向き先を `host.docker.internal` ではなく `omnitron` Service（HTTP は `9801`、WS は `9802`）に設定してください。

## オブザーバビリティ {#observability}

- **Logs** → stdout → クラスターのログ集約基盤（Loki / Datadog / ELK）。
- **Metrics** → ポート `9803`（`/metrics`）にある**デーモンの** Prometheus エンドポイントをスクレイプします。ここにはアプリごとのゲージが集約されています。
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  アプリごとの HTTP トランスポートポート（例：`3001`）にも `/metrics` ルートはありますが、こちらは **JSON 形式のトランスポート統計を返し、Bearer トークンによる認証で保護されています**。Prometheus の公開テキスト形式ではないため、スクレイプ設定の向き先にしないでください。Prometheus がホスト外で動作する場合は、デーモンのメトリクスポートを `0.0.0.0` にバインドし、Bearer トークンを設定してください。
- **Traces** → DaemonSet として動作する OTel コレクター。アプリは（`titan-telemetry-relay` 経由で）そこへエクスポートします。
- **Alerts** → `OmnitronAlerts` + PrometheusRules。

## 障害復旧 {#disaster-recovery}

バックアップの優先順位：

1. **Postgres** — マネージドスナップショットと WAL アーカイブ。
2. **Omnitron デーモン状態**（`omnitron-data` PVC）— 定期的にスナップショットを取得してください。アップタイムバーの履歴を保持するために、デーモンの存続は重要です。
3. **Secrets** — シークレットマネージャー自体を通じてバックアップします。

**致命的**な損失となるのは Postgres のデータのみです。それ以外はすべて再構築できます。

## コスト削減のヒント {#cost-savings-tips}

- ワーカープールには **Spot / プリエンプティブルインスタンス** を使用し、デーモンにはオンデマンドを使用します。
- **Memory requests > limits、CPU limits > requests**：効率的なビンパッキングを行いつつ、バースト時の余裕を確保できます。
- アプリごとではなく、**クラスターごとに 1 つのデーモン**を配置します。
- 読み込み負荷の高いアプリでは、Redis へのホップを避けるため **`titan-cache` L1 のみ**を使用します。

## 関連項目 {#see-also}

- [デプロイの概要](./index.md)
- [PaaS](./paas.md) — 小規模な構成向け
- [クラスターとフリート](./../omnitron/cluster.md) — マルチクラスターのパターン
- [オブザーバビリティ](./../omnitron/observability.md)
