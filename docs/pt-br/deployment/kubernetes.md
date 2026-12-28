---
sidebar_position: 3
id: "pt-br/deployment/kubernetes"
slug: "/pt-br/docs/deployment/kubernetes"
title: "Implantação no Kubernetes"
description: "Padrões de implantação no Kubernetes prontos para produção."
locale: "pt-br"
canonicalId: "deployment/kubernetes"
canonicalSha256: "ffee7765b56b37b4"
---

# Kubernetes {#kubernetes}

Para produção em escala. O padrão consiste em: um Deployment por
aplicação Titan, um StatefulSet para o daemon (com seu estado
persistente) e Postgres + Redis gerenciados como clusters separados.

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

No Kubernetes, você tem dois padrões válidos:

| Padrão | Quando usar |
| ------- | ---- |
| **Daemon por pod** (o Omnitron supervisiona as aplicações no pod) | Clusters pequenos; um ou dois serviços por pod |
| **K8s supervisiona as aplicações** (o Omnitron atua apenas como plano de controle) | Clusters grandes; um Deployment por aplicação Titan; daemon do Omnitron como um StatefulSet separado para controle e inspeção |

Esta página aborda o padrão 2 — o padrão recomendado para produção.

## Deployment por aplicação {#per-app-deployment}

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

### Compreendendo as sondas {#understand-the-probes}

O exemplo utiliza `GET /health` via HTTP do Netron para todas as três sondas. Isso verifica
se o transporte está online. Se um banco de dados ou Redis for essencial para atender ao
tráfego, exponha um manipulador de prontidão da aplicação por meio de `customRoutes` e
aponte `readinessProbe` para esse manipulador. Faça com que ele verifique as dependências necessárias
e retorne um status HTTP de falha enquanto estiverem indisponíveis.

| Sonda | Decida o que verificar |
| --- | --- |
| Startup | Conceda tempo suficiente para uma inicialização a frio antes que as outras sondas assumam |
| Liveness | Verifique se o próprio processo ainda consegue atender requisições |
| Readiness | Verifique se esta réplica pode aceitar tráfego normal agora |

Dimensione o período de carência de encerramento considerando tanto o hook `preStop` quanto o
encerramento da aplicação. Meça um rollout real com requisições em andamento.

## Daemon do Omnitron como StatefulSet {#omnitron-daemon-as-statefulset}

O daemon precisa de estado persistente (`~/.omnitron/`) e de uma identidade
estável:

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

O daemon **não** serve a interface da Console diretamente — essa é a função do
[Deployment `webapp`](#webapp-deployment) separado (um contêiner nginx
que atua como proxy para as portas `9801`/`9802` do daemon). Para acessar
o RPC do daemon diretamente, operadores podem executar
`kubectl port-forward svc/omnitron 9801`; para abrir a Console,
faça o port-forward para o serviço `webapp`.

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

Dois hosts — um para a API (aplicações Titan) e outro para a aplicação web da
Console (o [Deployment `webapp`](#webapp-deployment) servido pelo nginx,
e **não** o daemon).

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

Opções para produção:

- **Sealed Secrets** (Bitnami): faça commit de segredos criptografados no git.
- **External Secrets Operator**: sincronize a partir do AWS Secrets Manager /
  GCP Secret Manager / Vault.
- **Montagem de gerenciador de segredos no nível do pod** (por exemplo, AWS Secrets Store CSI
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

O próprio autoscaler do `titan-pm` opera no nível do pool de workers
dentro de um processo; o HPA opera no nível de pods. Use ambos —
HPA para escalabilidade entre pods e `titan-pm` para escalabilidade entre workers.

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

Mantém pelo menos 2 pods ativos durante interrupções voluntárias (drenagem de
nós, atualizações de cluster).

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

Permita tráfego de entrada apenas a partir do controlador Ingress do nginx; restrinja
o tráfego de saída para dentro do namespace + DNS.

## Atualizações contínuas (Rolling updates) {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` mantém a capacidade em 100% durante todo o
rollout. `maxSurge: 1` adiciona um novo pod, aguarda até que ele fique
pronto e então encerra um pod antigo.

Para aplicações de alta vazão, defina `maxSurge: 25%` para
rollouts mais rápidos.

## Migrações de banco de dados {#database-migrations}

Execute como um initContainer ou um Job pré-implantação:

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

Use o comando autônomo `omnitron migrate up --config <file>` para Jobs
pré-implantação em contêineres sem um daemon (`omnitron infra migrate` atua sobre uma stack com daemon ativo usando
`--stack` e `--review`). Configure como um hook pre-install / pre-upgrade do Helm.

## Deployment do webapp {#webapp-deployment}

Ativos estáticos atrás de um contêiner nginx:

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

Isso espelha o que `omnitron webapp` faz em um único host: um
contêiner `nginx:alpine` servindo a SPA compilada da Console a partir de
`/usr/share/nginx/html` e fazendo proxy de `/netron/`, `/ws`,
`/api/health` e `/api/metrics` para o daemon. No k8s, aponte o
upstream para o Service `omnitron` (`9801` HTTP, `9802` WS)
em vez de `host.docker.internal`.

## Observabilidade {#observability}

- **Logs** → stdout → agregador de logs do cluster (Loki / Datadog /
  ELK).
- **Métricas** → faça o scrape do endpoint Prometheus do **daemon** na
  porta `9803` (`/metrics`), que agrega os gauges por aplicação:
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  A porta de transporte HTTP por aplicação (por exemplo, `3001`) também possui uma
  rota `/metrics`, mas ela retorna **estatísticas de transporte em JSON e é
  protegida por token bearer** — não é texto no formato de exposição do Prometheus, portanto
  não aponte uma configuração de scrape para ela. Vincule a porta de métricas do daemon
  a `0.0.0.0` e defina um token bearer se o Prometheus for executado fora do host.
- **Traces** → coletor OTel como DaemonSet; as aplicações exportam para ele (via
  `titan-telemetry-relay`).
- **Alertas** → `OmnitronAlerts` + PrometheusRules.

## Recuperação de desastres {#disaster-recovery}

Prioridades de backup:

1. **Postgres** — snapshots gerenciados + arquivamento de WAL.
2. **Estado do daemon Omnitron** (PVC `omnitron-data`) — faça snapshots
   regularmente; a preservação do daemon é importante para o
   histórico da barra de uptime.
3. **Secrets** — com backup feito pelo próprio gerenciador de segredos.

Os dados do Postgres são a única perda **catastrófica**.
Todo o restante pode ser reconstruído.

## Dicas para redução de custos {#cost-savings-tips}

- **Instâncias Spot / preemptíveis** para pools de workers; sob demanda para o
  daemon.
- **Requests de memória iguais aos limits (nunca maiores que os limits) e limits de CPU acima dos requests**:
  evita surpresas com OOM-kill enquanto ainda permite rajadas de CPU durante o bin-packing
  (o Kubernetes rejeita Pods cujo `requests.memory` exceda `limits.memory`).
- **Um daemon por cluster**, e não por aplicação.
- **`titan-cache` apenas em L1** para aplicações com leitura intensiva para evitar saltos ao
  Redis.

## Veja também {#see-also}

- [Visão geral de implantação](./index.md)
- [PaaS](./paas.md) — para configurações menores
- [Cluster + Fleet](./../omnitron/cluster.md) — padrões multi-cluster
- [Observabilidade](./../omnitron/observability.md)
