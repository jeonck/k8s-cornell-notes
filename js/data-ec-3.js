/* 쿠버네티스 코넬 노트 데이터 (ec3) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "ec-prometheus",
 "s": "ec",
 "area": "관측·메시·보안",
 "title": "Prometheus와 메트릭 파이프라인",
 "kw": [
  "풀 모델",
  "kubernetes_sd",
  "relabel_configs",
  "카디널리티",
  "TSDB·WAL",
  "rate·histogram_quantile",
  "ServiceMonitor",
  "remote_write"
 ],
 "cues": [
  [
   "Prometheus가 쿠버네티스에서 스크레이프 대상을 찾는 과정을 단계로 설명하면?",
   "① kubernetes_sd_configs(role: pod·endpointslice·service·node 등)가 API 서버를 list+watch ② 객체마다 __meta_kubernetes_* 메타 레이블을 단 후보 대상 생성 ③ relabel_configs로 keep·drop·replace(예: prometheus.io/scrape 주석만 keep, 파드 레이블을 app 레이블로 복사) ④ 남은 대상만 스크레이프 루프가 interval마다 수집하고 up·scrape_* 시계열을 자동으로 만든다."
  ],
  [
   "카디널리티 폭발이 왜 Prometheus 장애로 이어지나?",
   "시계열 = 메트릭 이름 + 레이블 조합이고 헤드 블록은 활성 시계열마다 메모리를 잡는다. user_id·요청 URL 원문·파드 UID처럼 값이 무한한 레이블은 시계열 수를 곱으로 늘려 OOM·질의 지연·WAL 재생 시간 증가를 부른다. 대책은 레이블 설계 리뷰, metric_relabel_configs drop, sample_limit·label_limit, 카디널리티 상위 메트릭 감시."
  ],
  [
   "histogram과 summary의 차이와 histogram_quantile 사용 규칙은?",
   "summary는 클라이언트가 분위수를 계산해 인스턴스 간 합산이 불가하고, histogram은 누적 버킷(_bucket{le})을 노출해 서버에서 sum by (le)로 합친 뒤 분위수를 구할 수 있다. 규칙은 histogram_quantile(φ, sum by (le)(rate(x_bucket[5m]))) — rate 먼저, sum 나중. 값은 버킷 경계 사이 선형 보간이라 버킷 설계가 정확도를 결정한다."
  ],
  [
   "Prometheus 3.0으로 올릴 때 실제로 깨질 수 있는 두 가지는?",
   "① Content-Type이 없거나 인식 불가한 대상은 v2처럼 텍스트로 추정하지 않고 스크레이프 실패(fallback_scrape_protocol로 완화) ② le·quantile 레이블 값이 실수형으로 정규화되어 le=\"1\"이 le=\"1.0\"으로 저장 → le=\"1\"을 쓰던 경보·대시보드가 빈 결과. 업그레이드는 2.55를 거쳐야 한다."
  ],
  [
   "metrics-server, kube-state-metrics, cAdvisor는 각각 무엇을 제공하나?",
   "metrics-server는 kubelet에서 CPU·메모리 순간값을 모아 metrics.k8s.io API로 제공(HPA·kubectl top용, 장기 저장 아님). kube-state-metrics는 API 객체 상태를 메트릭으로 변환(kube_deployment_status_replicas_available 등). cAdvisor는 kubelet에 내장되어 /metrics/cadvisor로 컨테이너 cgroup 사용량 시계열을 노출한다."
  ],
  [
   "단일 Prometheus의 한계와 장기 저장 대안은?",
   "로컬 TSDB는 단일 노드·기본 15일 보존·HA 없음(이중화 시 중복 제거 필요). Thanos(사이드카·오브젝트 스토리지·Querier 중복 제거, CNCF Incubating), Cortex(Incubating)·Grafana Mimir(remote_write 수신형 수평 확장), VictoriaMetrics가 전역 뷰·장기 보존을 제공한다. 선택 기준은 수집 방식(사이드카 vs remote_write), 멀티테넌시, 운영 부담."
  ]
 ],
 "notes": "## 1. 개념\n- Prometheus: 풀(pull) 기반 시계열 수집·저장·질의·경보 시스템(CNCF Graduated). 대상이 /metrics에 노출 형식으로 내놓으면 서버가 주기적으로 스크레이프해 로컬 TSDB에 쌓고, PromQL로 질의하고, 규칙(record·alert)을 평가해 Alertmanager로 보냅니다.\n- 시계열 = 메트릭 이름 + 레이블 집합. **카디널리티** = 고유 레이블 조합 수이고 헤드 블록 메모리는 활성 시계열 수에 비례합니다.\n## 2. 구성과 원리\n~~~text\nAPI 서버 ⇢ list+watch (kubernetes_sd: node·service·pod·endpoints·endpointslice·ingress)\n → __meta_kubernetes_* → relabel_configs(keep·drop·replace) → 스크레이프 루프(up·scrape_*)\n → 헤드 블록(메모리)+WAL → 2시간 블록 → 압축 → 보존(기본 15일) → PromQL ← Grafana\n → 규칙 평가 → Alertmanager(route·group·inhibit·silence)  / remote_write → Thanos·Mimir\n~~~\n- 유형: counter(재시작 시 리셋)·gauge·histogram(누적 _bucket{le}, 서버 집계 가능)·summary(클라이언트 분위수, 합산 불가). 네이티브 히스토그램은 3.0에서 실험, 3.8부터 안정이지만 scrape_native_histograms로 켜는 선택 기능.\n- PromQL: **rate**는 구간 안 증가율(리셋 보정 + 경계 외삽), irate는 마지막 두 샘플. 분위수는 histogram_quantile(φ, sum by (le)(rate(x_bucket[5m]))) — rate 먼저, sum 나중. 버킷 경계 사이 **선형 보간**: 누적 (0.1:5, 0.25:8, 0.5:9, 1:10)에서 p75 순위 7.5는 0.1~0.25 구간 → 0.1 + 0.15 × 2.5/3 = 0.225.\n- 3.0(2024-11-14): 새 UI, UTF-8 이름, OTLP 수신, Remote Write 2.0. 깨지는 변화 ① Content-Type 엄격(fallback_scrape_protocol) ② le·quantile 실수형 정규화 — 아래에서 직접 봅니다.\n\n| 출처 | 내용 | 소비자 | 이 클러스터 |\n|---|---|---|---|\n| metrics-server | CPU·메모리 순간값(metrics.k8s.io) | HPA·kubectl top | 없음 |\n| kubelet /metrics/cadvisor | 컨테이너 cgroup 사용량 | Prometheus | 있음 |\n| kube-state-metrics | 객체 상태(kube_pod_status_phase) | Prometheus | 없음 |\n| Prometheus Operator | ServiceMonitor·PodMonitor·PrometheusRule CRD로 설정 선언 | 플랫폼 팀 | 없음(quay.io) |\n\n## 3. 실행 ① 메트릭 출처\n~~~sh\nkubectl get --raw /metrics | grep '^# TYPE apiserver_request_duration_seconds '   # → # TYPE apiserver_request_duration_seconds histogram\nkubectl get --raw /api/v1/nodes/kc-worker/proxy/metrics/cadvisor | grep -c '^# TYPE container_cpu_usage_seconds_total counter'   # → 1\nkubectl get --raw /apis/metrics.k8s.io >/dev/null 2>&1 || echo \"metrics.k8s.io 없음\"   # → metrics.k8s.io 없음\n~~~\n## 4. 실행 ② 자기 네임스페이스 Prometheus: SD·relabel·PromQL·경보\ndemo는 Content-Type을 보내고 legacy는 보내지 않습니다(같은 코드). 스크레이프마다 /b가 /a의 2배, 버킷은 위 보간 예와 같은 비율로 늘어납니다.\n~~~python\n# file: app.py\nimport os\nfrom http.server import BaseHTTPRequestHandler as B, HTTPServer\nn = 0\nclass H(B):\n    def do_GET(self):\n        global n; n += 1\n        L = ['# TYPE demo_requests_total counter'] + [f'demo_requests_total{{path=\"{p}\"}} {n*k}' for p, k in (('/a', 1), ('/b', 2))]\n        L += ['# TYPE demo_latency_seconds histogram'] + [f'demo_latency_seconds_bucket{{le=\"{le}\"}} {n*c}' for le, c in (('0.1', 5), ('0.25', 8), ('0.5', 9), ('1', 10), ('+Inf', 10))]\n        L += [f'demo_latency_seconds_sum {n*2}', f'demo_latency_seconds_count {n*10}']\n        self.send_response(200)\n        if os.environ.get('CT'): self.send_header('Content-Type', os.environ['CT'])\n        self.end_headers(); self.wfile.write(('\\n'.join(L) + '\\n').encode())\n    def log_message(self, *a): pass\nHTTPServer(('', 8000), H).serve_forever()\n~~~\n~~~yaml\n# file: prometheus.yml\nglobal: {scrape_interval: 5s, evaluation_interval: 5s}\nrule_files: [/etc/prom/rules.yml]\nscrape_configs:\n- job_name: pods\n  kubernetes_sd_configs: [{role: pod, namespaces: {names: [ec-prometheus]}}]\n  relabel_configs:\n  - {source_labels: [__meta_kubernetes_pod_annotation_prometheus_io_scrape], regex: \"true\", action: keep}\n  - {source_labels: [__meta_kubernetes_pod_label_app], target_label: app}\n~~~\n~~~yaml\n# file: rules.yml\ngroups:\n- name: demo\n  rules:\n  - {record: \"app:demo_requests:rate1m\", expr: \"sum by (app) (rate(demo_requests_total[1m]))\"}\n  - {alert: TargetDown, expr: \"up == 0\", for: 10s}\n~~~\n~~~yaml\n# file: prom.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: prom}\nspec:\n  serviceAccountName: prom\n  terminationGracePeriodSeconds: 0\n  containers:\n  - name: prometheus\n    image: prom/prometheus:v3.17.0\n    imagePullPolicy: IfNotPresent\n    args: [--config.file=/etc/prom/prometheus.yml, --storage.tsdb.path=/prometheus]\n    ports: [{containerPort: 9090}]\n    resources: {requests: {cpu: 50m, memory: 128Mi}, limits: {memory: 256Mi}}\n    volumeMounts: [{name: cfg, mountPath: /etc/prom}, {name: data, mountPath: /prometheus}]\n  volumes: [{name: cfg, configMap: {name: prom-cfg}}, {name: data, emptyDir: {}}]\n~~~\n~~~sh\nkload prom/prometheus:v3.17.0\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nk() { kubectl -n $TID \"$@\" >/dev/null; }\nk create sa prom; k create role prom-sd --verb=get,list,watch --resource=pods      # SD에 필요한 최소 권한\nk create rolebinding prom-sd --role=prom-sd --serviceaccount=$TID:prom\nk create configmap prom-cfg --from-file=prometheus.yml --from-file=rules.yml\nk apply -f prom.yaml\nfor a in demo legacy; do\n  ct=\"\"; [ $a = demo ] && ct=\"text/plain; version=0.0.4\"\n  k run $a --image=python:3.13-slim --image-pull-policy=IfNotPresent --port=8000 --labels=app=$a --env=\"CT=$ct\" \\\n    --annotations=prometheus.io/scrape=true --overrides='{\"spec\":{\"terminationGracePeriodSeconds\":0}}' -- python3 -c \"$(cat app.py)\"\ndone\nk wait --for=condition=Ready pod/prom pod/demo pod/legacy --timeout=180s\napi() { kubectl get --raw \"/api/v1/namespaces/$TID/pods/prom:9090/proxy/api/v1/$1\" 2>/dev/null; }\nq() { api \"query?query=$(jq -rn --arg s \"$1\" '$s|@uri')\" | jq -r '.data.result[0].value[1] // \"없음\"'; }\nfor i in $(seq 60); do [ \"$(q 'count(rate(demo_requests_total[1m]))' || true)\" = 2 ] && break; sleep 2; done\napi targets | jq -r '.data.activeTargets[] | \"\\(.labels.app) \\(.health)\"' | sort   # → demo up\n                                                                          # → legacy down\napi targets | jq -r '.data.activeTargets[].lastError | select(. != \"\")'\n# → non-compliant scrape target sending blank Content-Type and no fallback_scrape_protocol specified for target\napi 'targets?state=dropped' | jq '.data.droppedTargets | length'      # → 1   (prom 파드: 주석 없음 → keep 탈락)\nq 'scrape_samples_scraped{app=\"demo\"}'                                # → 9   (시리즈 9개 = 카디널리티)\nq 'sum(rate(demo_requests_total{path=\"/b\"}[1m])) / sum(rate(demo_requests_total{path=\"/a\"}[1m]))'   # → 2\nprintf '%.3f\\n' \"$(q 'histogram_quantile(0.75, sum by (le) (rate(demo_latency_seconds_bucket[1m])))')\"   # → 0.225\necho \"le=1: $(q 'count(demo_latency_seconds_bucket{le=\"1\"})'), le=1.0: $(q 'count(demo_latency_seconds_bucket{le=\"1.0\"})')\"   # → le=1: 없음, le=1.0: 1\nfor i in $(seq 30); do api alerts | jq -e '.data.alerts[] | select(.state==\"firing\")' >/dev/null && break; sleep 2; done\napi alerts | jq -r '.data.alerts[] | \"\\(.labels.alertname) \\(.labels.app) \\(.state)\"'   # → TargetDown legacy firing\nq 'app:demo_requests:rate1m{app=\"demo\"} > bool 0'                     # → 1\n~~~\n- 관찰: pending(for 10s) → firing 전이, 레코딩 규칙이 새 시계열을 만드는 것, Role 하나로 네임스페이스 한정 SD가 되는 것.\n## 5. 실무 연결·최신 동향\n- 장애 사례: 파드 UID·경로 원문 레이블로 시계열 폭증 → 헤드 OOM → 재시작 시 WAL 재생으로 수 분 공백. 대책: sample_limit, metric_relabel_configs drop, prometheus_tsdb_head_series 경보.\n- 플랫폼 팀: Operator의 ServiceMonitor로 수집을 팀 셀프서비스로, 경보는 SLO 번 레이트(다중 창) 방식, 장기 저장은 remote_write(Mimir·Cortex·VictoriaMetrics) 또는 Thanos 사이드카(CNCF Incubating: Thanos·Cortex).\n- 동향: OTLP 수신으로 OpenTelemetry SDK가 직접 push, Remote Write 2.0, 네이티브 히스토그램 안정화.\n> 기술사 포인트: \"풀 모델 + 서비스 디스커버리 + relabel\" 흐름도를 그리고, 카디널리티·단일 노드 한계를 장기 저장 아키텍처 비교표로 해결하는 구조로 답하세요. histogram_quantile 보간 계산 한 줄을 넣으면 깊이가 드러납니다.",
 "sum": "Prometheus는 kubernetes_sd로 API 서버를 워치해 대상을 찾고 relabel로 걸러 풀 방식으로 수집하며, 헤드 블록·WAL·2시간 블록 TSDB에 저장해 PromQL과 규칙으로 질의·경보한다. 카디널리티와 단일 노드 한계가 핵심 리스크이고 Thanos·Mimir 등 장기 저장으로 보완한다. 3.0에서는 Content-Type 엄격화와 le 정규화가 실제로 깨지는 변화다.",
 "essay": {
  "q": "쿠버네티스 환경의 메트릭 모니터링 체계에 대하여 다음을 설명하시오. 가. Prometheus의 서비스 디스커버리·스크레이프·TSDB 동작 원리 나. 카디널리티 문제와 histogram 기반 지연 분위수 산출 방법 다. 대규모·장기 보존을 위한 아키텍처 대안 비교와 운영 전략",
  "intro": "클라우드 네이티브 관측성의 사실상 표준인 Prometheus의 풀 모델과 쿠버네티스 연동 구조를 제시한다.",
  "body": [
   "kubernetes_sd(list+watch) → 메타 레이블 → relabel keep/replace → 스크레이프 루프(up·scrape_*) → 헤드 블록·WAL·2h 블록·압축",
   "메트릭 출처 비교: metrics-server(HPA) vs kube-state-metrics(객체 상태) vs cAdvisor(cgroup) vs 컴포넌트 /metrics",
   "카디널리티 = 레이블 조합 수, 무한 레이블 금지·sample_limit·metric_relabel drop, histogram_quantile(sum by (le)(rate())) 선형 보간과 버킷 설계",
   "Thanos(사이드카·오브젝트 스토리지) vs Cortex·Mimir(remote_write) vs VictoriaMetrics 비교, Operator(ServiceMonitor·PrometheusRule)와 SLO 번 레이트 경보"
  ],
  "concl": "메트릭 플랫폼은 도구 설치가 아니라 레이블 거버넌스·SLO 경보·장기 저장 계층을 함께 설계해야 하며, OTLP 수신으로 OpenTelemetry와 수렴하는 방향을 따라야 한다.",
  "kw": [
   "kubernetes_sd",
   "relabel",
   "카디널리티",
   "WAL",
   "histogram_quantile",
   "rate",
   "ServiceMonitor",
   "Thanos",
   "remote_write"
  ]
 },
 "rel": [
  "ec-otel",
  "ec-cncf-landscape",
  "ec-service-mesh"
 ]
},
{
 "id": "ec-otel",
 "s": "ec",
 "area": "관측·메시·보안",
 "title": "OpenTelemetry·로그·트레이싱",
 "kw": [
  "OTLP",
  "Collector 파이프라인",
  "W3C traceparent",
  "시맨틱 컨벤션",
  "/var/log/pods",
  "CRI 로그 형식",
  "테일 샘플링",
  "eBPF 자동 계측"
 ],
 "cues": [
  [
   "관측 신호(메트릭·로그·트레이스)를 하나의 장애 조사로 엮는 상관 키는 무엇이고 어떻게 전파되나?",
   "트레이스는 trace_id(128비트)·span_id(64비트)로 묶이고 W3C traceparent 헤더(버전-trace_id-parent_id-flags)로 서비스 간 전파된다. 로그 레코드에 같은 trace_id·span_id를 넣고, 메트릭에는 exemplar로 trace_id를 단다. 리소스 속성(service.name, k8s.namespace.name, k8s.pod.name)이 세 신호의 공통 차원이 된다."
  ],
  [
   "OpenTelemetry Collector 파이프라인 구성 요소와 에이전트·게이트웨이 배포의 차이는?",
   "receiver(otlp·prometheus·file_log) → processor(memory_limiter·filter·transform·k8sattributes·tail_sampling) → exporter(otlp_grpc·otlp_http·debug), connector로 파이프라인 연결. 에이전트는 DaemonSet으로 노드 로그 수집·쿠버네티스 메타데이터 부착을 하고, 게이트웨이는 Deployment로 테일 샘플링·집중 전송·자격 증명 관리를 맡는다."
  ],
  [
   "컨테이너 stdout이 kubectl logs로 보이기까지의 경로는?",
   "① 컨테이너 stdout/stderr 파이프를 containerd shim이 읽어 ② /var/log/pods/<ns>_<파드>_<uid>/<컨테이너>/0.log에 CRI 형식(타임스탬프 스트림 P/F 메시지)으로 기록 ③ kubelet이 containerLogMaxSize(기본 10Mi)·containerLogMaxFiles(5)로 로테이션 ④ kubectl logs는 API 서버 → kubelet(10250) → 파일 읽기. 노드 에이전트(Fluent Bit·Collector file_log)는 같은 파일을 tail한다."
  ],
  [
   "CRI 로그의 P/F 플래그는 무엇이고 로그 수집기가 왜 신경 써야 하나?",
   "한 줄이 16KiB를 넘으면 런타임이 여러 레코드로 쪼개 앞부분은 P(partial), 마지막은 F(full)로 기록한다. kubectl logs는 이를 다시 합쳐 보여 주지만, 수집기가 P를 합치지 않으면 긴 JSON 로그가 깨져 파싱 실패·인덱스 오염이 생긴다. Fluent Bit의 cri 파서·Collector의 container 파서가 재조립을 한다."
  ],
  [
   "헤드 샘플링과 테일 샘플링의 차이와 테일 샘플링의 배포 제약은?",
   "헤드 샘플링은 루트에서 trace_id로 결정(ParentBased + TraceIdRatioBased, 하위 56비트 ≥ 임계값이면 유지)해 비용이 낮지만 오류 트레이스를 놓칠 수 있다. 테일 샘플링은 트레이스가 끝난 뒤 오류·지연 기준으로 고르므로 정확하지만 한 트레이스의 모든 스팬이 같은 Collector에 모여야 해 trace_id 기반 로드밸런싱 계층과 메모리 버퍼가 필요하다."
  ],
  [
   "쿠버네티스 컴포넌트 자체의 트레이싱은 어떻게 켜며 상태는?",
   "kube-apiserver는 --tracing-config-file로 TracingConfiguration(apiserver.config.k8s.io/v1)을, kubelet은 KubeletConfiguration의 tracing 필드를 준다. 둘 다 OTLP gRPC로 내보내며 기본 엔드포인트는 localhost:4317, samplingRatePerMillion으로 비율을 정한다. kubelet 트레이싱은 v1.34에 Stable(KubeletTracing 게이트 고정)이 되었다."
  ]
 ],
 "notes": "## 1. 개념\n- 관측 신호: 메트릭(무엇이 얼마나)·로그(무슨 일)·트레이스(어디서 느린가) + 프로파일(어느 코드가, 2026년 공개 알파). 셋을 잇는 키는 **trace_id·span_id**와 리소스 속성(service.name, k8s.pod.name).\n- OpenTelemetry(OTel): 벤더 중립 API·SDK·**Collector**·전송 규약 **OTLP**(gRPC 4317·HTTP 4318)·**시맨틱 컨벤션**(http.request.method 같은 속성 이름 표준). CNCF Graduated(2026-05-21).\n## 2. 구성과 원리\n~~~text\n앱(SDK: Sampler→SpanProcessor→Exporter, traceparent 전파)\n  ─OTLP→ 에이전트 Collector(DaemonSet: file_log로 /var/log/pods tail, k8sattributes)\n  ─OTLP→ 게이트웨이 Collector(Deployment: tail_sampling, 자격 증명) → Jaeger·Tempo / Prometheus / Loki\nreceiver → processor(memory_limiter → filter → transform …) → exporter   (+ connector)\n~~~\n| 항목 | 에이전트(DaemonSet) | 게이트웨이(Deployment) |\n|---|---|---|\n| 주 역할 | 노드 로그·호스트 메트릭, 메타데이터 부착 | 테일 샘플링·집중 전송 |\n| 확장 | 노드 수에 비례 | HPA + trace_id 로드밸런싱 |\n| 위험 | 노드 자원 경합 | 병목·메모리 |\n\n- 로그 경로: stdout → containerd shim → /var/log/pods/<ns>_<파드>_<uid>/<컨테이너>/N.log(CRI 형식: 타임스탬프 stdout/stderr **P/F** 메시지, 16KiB 초과 줄은 P로 분할) → kubelet 로테이션 → /var/log/containers 심볼릭 링크를 노드 에이전트(Fluent Bit·Collector)가 tail.\n- 샘플링: 헤드(ParentBased + TraceIdRatioBased: trace_id 하위 56비트 R ≥ 임계값 T면 유지, T를 tracestate ot=th:로 전파 → 하위 서비스도 같은 결정)와 테일(Collector tail_sampling, 같은 트레이스를 한 인스턴스로 모으는 로드밸런싱 필요).\n- 컴포넌트 트레이스: kube-apiserver는 TracingConfiguration(apiserver.config.k8s.io/v1), kubelet은 tracing 필드로 OTLP gRPC(기본 localhost:4317) 전송, kubelet 트레이싱은 v1.34 Stable.\n## 3. 실행 ① 노드의 로그 파일과 CRI 형식\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID run logger --image=python:3.13-slim --image-pull-policy=IfNotPresent --restart=Never -- python3 -c \\\n  'import sys; print(\"hello stdout\"); print(\"oops stderr\", file=sys.stderr); print(\"x\" * 40000)' >/dev/null\nkubectl -n $TID wait --for=jsonpath='{.status.phase}'=Succeeded pod/logger --timeout=180s >/dev/null\nnode=$(kubectl -n $TID get pod logger -o jsonpath='{.spec.nodeName}')\ndir=/var/log/pods/${TID}_logger_$(kubectl -n $TID get pod logger -o jsonpath='{.metadata.uid}')/logger\ndocker exec $node ls $dir                     # → 0.log\ndocker exec $node cat $dir/0.log | awk '{m=$0; sub(/^[^ ]+ [^ ]+ [^ ]+ /, \"\", m); print $2, $3, length(m)}' | sort\n# → stderr F 11\n# → stdout F 12\n# → stdout F 7232\n# → stdout P 16384\n# → stdout P 16384\ndocker exec $node sh -c \"readlink /var/log/containers/logger_${TID}_logger-*.log\" | grep -qx \"$dir/0.log\" && echo \"containers/ 링크 → pods/ 파일\"   # → containers/ 링크 → pods/ 파일\nkubectl -n $TID logs logger | awk '{print length($0)}' | sort -n | paste -sd' '   # → 11 12 40000\nkubectl get --raw /api/v1/nodes/$node/proxy/configz | jq -c '.kubeletconfig | {containerLogMaxSize, containerLogMaxFiles}'   # → {\"containerLogMaxSize\":\"10Mi\",\"containerLogMaxFiles\":5}\n~~~\n- 40000자 한 줄이 P·P·F로 저장되고 kubectl logs가 다시 합칩니다.\n## 4. 실행 ② W3C traceparent와 확률 샘플링\n~~~python\nimport re, random\nTP = re.compile(r'^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$')\ndef parse(h):\n    m = TP.match(h)\n    if not m or m[1] == 'ff' or set(m[2]) == {'0'} or set(m[3]) == {'0'}:\n        return None                                   # 무효 → 수신 측은 새 트레이스 시작\n    return m[2], m[3], int(m[4], 16) & 1\ninbound = '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01'   # W3C 명세 예시\ntrace, parent, sampled = parse(inbound)\nrng = random.Random(7)\nout = f'00-{trace}-{rng.getrandbits(64):016x}-{sampled:02x}'          # 다음 홉: trace_id 유지, span_id만 새로\nprint(parse(out)[0] == trace, parse(out)[1] != parent, sampled)   # → True True 1\nprint(parse('00-' + '0' * 32 + '-00f067aa0ba902b7-01'), parse(inbound.upper()))   # → None None\nT = lambda p: round((1 - p) * 2**56)                                  # 거부 임계값\nprint('ot=th:' + f'{T(0.01):014x}'[:3], 'ot=th:' + (f'{T(1.0):014x}'.rstrip('0') or '0'))   # → ot=th:fd7 ot=th:0\nids = [f'{rng.getrandbits(128):032x}' for _ in range(20000)]\nprint(round(sum(int(t[-14:], 16) >= T(0.1) for t in ids) / len(ids), 2))   # → 0.1\n~~~\n## 5. 실행 ③ Collector 파이프라인(자기 네임스페이스)\n~~~yaml\n# file: config.yaml\nreceivers: {otlp: {protocols: {http: {endpoint: 0.0.0.0:4318}}}}\nprocessors:\n  memory_limiter: {check_interval: 1s, limit_mib: 100}\n  filter: {traces: {span: ['name == \"GET /healthz\"']}}\n  transform:\n    trace_statements: ['set(span.attributes[\"k8s.namespace.name\"], \"ec-otel\")']\nexporters: {debug: {verbosity: detailed}}\nservice:\n  pipelines:\n    traces: {receivers: [otlp], processors: [memory_limiter, filter, transform], exporters: [debug]}\n    logs: {receivers: [otlp], processors: [memory_limiter], exporters: [debug]}\n~~~\n~~~json\n// file: trace.json\n{\"resourceSpans\":[{\"resource\":{\"attributes\":[{\"key\":\"service.name\",\"value\":{\"stringValue\":\"checkout\"}}]},\"scopeSpans\":[{\"spans\":[\n{\"traceId\":\"4bf92f3577b34da6a3ce929d0e0e4736\",\"spanId\":\"00f067aa0ba902b7\",\"name\":\"POST /orders\",\"kind\":2},\n{\"traceId\":\"4bf92f3577b34da6a3ce929d0e0e4736\",\"spanId\":\"b7ad6b7169203331\",\"parentSpanId\":\"00f067aa0ba902b7\",\"name\":\"SELECT orders\",\"kind\":3},\n{\"traceId\":\"0af7651916cd43dd8448eb211c80319c\",\"spanId\":\"a2fb4a1d1a96d312\",\"name\":\"GET /healthz\",\"kind\":2}]}]}]}\n~~~\n~~~json\n// file: log.json\n{\"resourceLogs\":[{\"scopeLogs\":[{\"logRecords\":[{\"severityText\":\"ERROR\",\"body\":{\"stringValue\":\"payment declined\"},\n\"traceId\":\"4bf92f3577b34da6a3ce929d0e0e4736\",\"spanId\":\"00f067aa0ba902b7\"}]}]}]}\n~~~\n~~~sh\nkload otel/opentelemetry-collector:0.167.0\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID run otelcol --image=otel/opentelemetry-collector:0.167.0 --image-pull-policy=IfNotPresent --port=4318 \\\n  --overrides='{\"spec\":{\"terminationGracePeriodSeconds\":0}}' -- \"--config=yaml:$(cat config.yaml)\" >/dev/null\nkubectl -n $TID expose pod otelcol --port=4318 >/dev/null\nkubectl -n $TID run app --image=curlimages/curl:8.17.0 --overrides='{\"spec\":{\"terminationGracePeriodSeconds\":0}}' --command -- sleep 600 >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/otelcol pod/app --timeout=180s >/dev/null\nsend() { kubectl -n $TID exec -i app -- curl -sf -w ' %{http_code}\\n' -H 'Content-Type: application/json' --data-binary @- http://otelcol:4318/v1/$1 < $2; }\nfor i in $(seq 30); do send traces trace.json >/dev/null 2>&1 && break; sleep 1; done\nsend logs log.json                                             # → {\"partialSuccess\":{}} 200\nsleep 2; kubectl -n $TID logs otelcol > out.txt\ngrep -o '\"spans\": [0-9]*' out.txt                              # → \"spans\": 2   (healthz는 filter가 버림)\nawk -F' : ' '/^ +Name /{print $2}' out.txt                     # → POST /orders\n                                                               # → SELECT orders\ngrep -c 'k8s.namespace.name: Str(ec-otel)' out.txt             # → 2   (transform이 속성 추가)\ngrep -E '^(Body|Trace ID):' out.txt                            # → Body: Str(payment declined)\n                                                               # → Trace ID: 4bf92f3577b34da6a3ce929d0e0e4736\n~~~\n- 로그가 스팬과 같은 trace_id를 가져 \"이 오류 로그의 트레이스\"로 바로 이동합니다. 이 이미지(0.167.0)의 components 출력에서 이름은 otlp_grpc·file_log 형식, batch 프로세서는 Deprecated로 표시됩니다(실행으로 확인).\n## 6. 실무 연결·최신 동향\n- 장애 사례: P 분할 미처리로 긴 JSON 로그 파싱 실패, 테일 샘플링 게이트웨이 OOM(memory_limiter를 맨 앞에), DNS 지연이 트레이스에서야 보이는 경우.\n- 플랫폼 팀: OTel Operator의 Instrumentation CR·주석으로 언어별 자동 계측 주입, eBPF 계측 OBI(Grafana Beyla 기증, 2026-10 v1.0.0)로 코드 수정 없는 HTTP·gRPC 스팬. 백엔드는 Jaeger(Graduated, v2는 Collector 기반)·Tempo·Loki.\n> 기술사 포인트: \"SDK → 에이전트 → 게이트웨이 → 백엔드\" 계층도와 trace_id 상관 구조를 그리고, 로그 경로(/var/log/pods·CRI P/F·로테이션)와 헤드·테일 샘플링 트레이드오프를 비교표로 쓰면 고득점입니다.",
 "sum": "OpenTelemetry는 API·SDK·Collector·OTLP·시맨틱 컨벤션으로 메트릭·로그·트레이스를 벤더 중립으로 수집하며, trace_id·span_id와 리소스 속성이 신호를 잇는다. 쿠버네티스 로그는 containerd가 /var/log/pods에 CRI 형식(P/F 분할)으로 쓰고 kubelet이 로테이션하며 노드 에이전트가 tail한다. Collector는 에이전트·게이트웨이 계층으로 배치하고 헤드·테일 샘플링을 비용과 정확도에 맞춰 고른다.",
 "essay": {
  "q": "클라우드 네이티브 환경의 분산 추적과 로그 수집 체계에 대하여 다음을 설명하시오. 가. OpenTelemetry 구성(API·SDK·Collector·OTLP)과 trace context 전파 원리 나. 쿠버네티스 컨테이너 로그 경로와 수집 아키텍처 다. 샘플링 전략과 대규모 운영 시 고려사항",
  "intro": "관측성은 메트릭·로그·트레이스를 trace_id로 엮어 원인까지 추적하는 능력이며 OpenTelemetry가 그 표준 계층이다.",
  "body": [
   "API·SDK·Collector(receiver·processor·exporter·connector)·OTLP 4317/4318·시맨틱 컨벤션, CNCF Graduated",
   "W3C traceparent(버전-trace_id-parent_id-flags)·tracestate 전파, 로그 레코드에 trace_id 부착, exemplar",
   "로그 경로: stdout → containerd → /var/log/pods CRI 형식(P/F 16KiB 분할) → kubelet 로테이션(10Mi×5) → DaemonSet 에이전트(Fluent Bit·file_log)",
   "헤드(TraceIdRatioBased, ot=th 임계값) vs 테일(trace_id 로드밸런싱, 메모리) 샘플링, memory_limiter, 에이전트·게이트웨이 계층, eBPF 자동 계측(OBI)"
  ],
  "concl": "계측을 표준(OTel)으로 고정하고 백엔드는 교체 가능하게 두는 것이 종속을 피하는 길이며, 샘플링·로그 파싱·Collector 용량을 플랫폼 팀이 기본값으로 제공해야 한다.",
  "kw": [
   "OTLP",
   "Collector",
   "traceparent",
   "trace_id",
   "/var/log/pods",
   "CRI",
   "테일 샘플링",
   "시맨틱 컨벤션",
   "Fluent Bit"
  ]
 },
 "rel": [
  "ec-prometheus",
  "ec-service-mesh",
  "ar-kubelet"
 ]
},
{
 "id": "ec-service-mesh",
 "s": "ec",
 "area": "관측·메시·보안",
 "title": "서비스 메시: Istio·Linkerd·앰비언트",
 "kw": [
  "데이터 플레인·컨트롤 플레인",
  "Envoy·xDS",
  "투명 가로채기(iptables REDIRECT)",
  "mTLS·SPIFFE",
  "앰비언트(ztunnel·waypoint·HBONE)",
  "네이티브 사이드카",
  "GAMMA",
  "Linkerd"
 ],
 "cues": [
  [
   "서비스 메시가 애플리케이션 대신 제공하는 기능 세 범주와, 그래도 앱이 해야 하는 일은?",
   "① 보안: 워크로드 아이덴티티(SPIFFE ID)·자동 mTLS·인가 정책 ② 트래픽 제어: 재시도·타임아웃·서킷 브레이커·가중치 분할·미러링 ③ 관측: 요청 수·오류·지연 골든 시그널과 접근 로그. 다만 분산 트레이스가 이어지려면 앱이 들어온 traceparent 등 헤더를 나가는 요청에 전달해야 하고, 재시도는 멱등성을 앱이 보장해야 한다."
  ],
  [
   "사이드카 메시는 앱 수정 없이 트래픽을 어떻게 가로채나?",
   "초기화 컨테이너(istio-init, NET_ADMIN) 또는 노드의 istio-cni 플러그인이 파드 네트워크 네임스페이스에 iptables nat 규칙을 넣는다. 인바운드는 PREROUTING에서 15006으로, 아웃바운드는 OUTPUT에서 15001로 REDIRECT하고 프록시 자신의 UID 트래픽은 제외해 루프를 막는다. 파드 netns 안의 규칙이라 노드 iptables는 건드리지 않는다."
  ],
  [
   "Istio 앰비언트 모드의 ztunnel과 waypoint의 역할 분담은?",
   "ztunnel은 노드당 하나의 공유 L4 프록시로 mTLS·L4 인가·텔레메트리를 맡고, istio-cni가 파드 netns에 넣은 규칙으로 아웃바운드 15001, 인바운드 평문 15006, HBONE 15008 리스너로 트래픽을 받는다. HBONE은 mTLS 위 HTTP/2 CONNECT 터널이다. L7 기능(라우팅·L7 인가·재시도)은 네임스페이스·서비스 단위 Envoy인 waypoint를 필요한 곳에만 둔다. 1.24(2024-11)에 GA."
  ],
  [
   "네이티브 사이드카(restartPolicy: Always init 컨테이너)가 메시 운영의 어떤 문제를 풀었나?",
   "① 앱보다 프록시가 먼저 시작되어 기동 직후 연결 실패가 사라지고(holdApplicationUntilProxyStarts 우회 불필요) ② Job 본 컨테이너가 끝나면 사이드카도 종료되어 Job이 완료되며 ③ 종료 시 앱이 먼저 내려가고 사이드카가 나중에 내려가 드레인이 깔끔하다. 쿠버네티스 v1.33에 Stable, Istio 1.27은 해당 파드에 기본 적용."
  ],
  [
   "메시 mTLS에서 인증과 인가는 어떻게 다르며 각각 무엇으로 결정되나?",
   "인증은 상대 인증서가 메시 CA로 서명되었는지(신뢰 체인)와 그 안의 SPIFFE ID(spiffe://<트러스트 도메인>/ns/<ns>/sa/<SA>)를 확인하는 것이고(Istio PeerAuthentication STRICT), 인가는 확인된 ID가 이 서비스·경로를 호출해도 되는지 정책으로 판단하는 것이다(AuthorizationPolicy). 같은 CA의 정상 인증서라도 인가에서 403으로 거부될 수 있다."
  ],
  [
   "사이드카·앰비언트·사이드카리스(eBPF)·Linkerd를 선택하는 기준은?",
   "필요한 계층(L4 mTLS만인지 L7 정책까지인지), 자원·지연 비용(파드마다 프록시 vs 노드 공유), 업그레이드 방식(파드 재시작 필요 여부), 장애 반경(노드 공유 프록시 장애 시 노드 전체 영향), 운영 역량과 지원 모델(Linkerd는 2024-02부터 안정 릴리스를 벤더가 제공, 오픈소스는 edge 릴리스), Gateway API GAMMA 지원 여부."
  ]
 ],
 "notes": "## 1. 개념\n- 서비스 메시: 서비스 간 통신 기능(mTLS·재시도·관측)을 앱 밖 **데이터 플레인 프록시**로 빼고 **컨트롤 플레인**이 정책·인증서·엔드포인트를 배포하는 계층. Istio·Linkerd·Envoy 모두 CNCF Graduated.\n- 앱이 여전히 할 일: 트레이스 헤더 전달(프록시는 들어온 요청과 나가는 요청을 짝짓지 못함), 재시도 대상의 멱등성.\n## 2. 구성과 원리\n~~~text\nistiod(xDS 서버 + CA) ─ADS(gRPC)→ Envoy: LDS 리스너·RDS 라우트·CDS 클러스터·EDS 엔드포인트·SDS 인증서\n사이드카: [파드 netns] iptables PREROUTING→15006(인바운드), OUTPUT→15001(아웃바운드) → Envoy → 앱\n앰비언트: [파드 netns 규칙(istio-cni)] → ztunnel(노드당, L4 mTLS) ═HBONE 15008(mTLS+HTTP/2 CONNECT)═ ztunnel\n                                      └ L7 필요 시 waypoint(Envoy, 네임스페이스·서비스 단위)\n~~~\n| 항목 | 사이드카(Istio·Linkerd) | 앰비언트(ztunnel+waypoint) | 사이드카리스 eBPF(Cilium 등) |\n|---|---|---|---|\n| 프록시 위치 | 파드마다 | 노드당 L4 + 선택적 L7 | 커널 + 노드 프록시 |\n| 비용 | 파드 수에 비례, 홉당 프록시 2개 | L4는 공유, L7만 추가 | 낮음, L7은 제한적 |\n| 장애 반경 | 파드 | 노드(ztunnel) | 노드 |\n\n- 네이티브 사이드카(restartPolicy: Always init 컨테이너, v1.33 Stable): 앱보다 먼저 뜨고 늦게 내려가며 Job 완료를 막지 않음. Istio 1.27부터 기본 적용, Linkerd 2.15부터 지원.\n- Linkerd: Rust 프록시(linkerd2-proxy), 경량 지향. 2024-02부터 안정 릴리스는 벤더(Buoyant)가 내고 오픈소스는 edge 릴리스.\n- GAMMA: Gateway API v1.1(2024-05)에서 메시 지원 Standard — HTTPRoute parentRefs에 Service를 지정해 동서 트래픽을 선언.\n## 3. 실행 ① 투명 가로채기 + 네이티브 사이드카 (istio-init 원리 재현)\n앱은 0.0.0.0:8080에서 그대로 듣고, 초기화 컨테이너가 **파드 netns 안**에 REDIRECT 규칙을 넣습니다.\n~~~nginx\n# file: proxy.conf\nserver {\n  listen 15006;\n  location / {\n    proxy_pass http://127.0.0.1:8080;            # 루프백은 OUTPUT 체인 → 다시 포착 안 됨\n    proxy_set_header x-request-id $request_id;\n    proxy_set_header via \"1.1 mesh-sidecar\";\n    add_header x-served-by sidecar always;\n  }\n}\n~~~\n~~~python\n# file: app.py\nfrom http.server import BaseHTTPRequestHandler as B, HTTPServer\nclass H(B):\n    def do_GET(self):\n        rid = 'yes' if self.headers.get('x-request-id') else 'no'\n        self.send_response(200); self.end_headers()\n        self.wfile.write(f\"app: x-request-id={rid} via={self.headers.get('via', '-')}\\n\".encode())\nHTTPServer(('0.0.0.0', 8080), H).serve_forever()\n~~~\n~~~yaml\n# file: web.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: web}\nspec:\n  terminationGracePeriodSeconds: 0\n  initContainers:\n  - name: mesh-init                    # istio-init 역할(iptables가 든 이미지)\n    image: calico/node:v3.31.3\n    imagePullPolicy: IfNotPresent\n    command: [sh, -c, 'iptables -t nat -A PREROUTING -p tcp --dport 8080 -j REDIRECT --to-ports 15006 && iptables -t nat -S PREROUTING']\n    securityContext: {capabilities: {add: [NET_ADMIN, NET_RAW], drop: [ALL]}}\n  - name: proxy                        # 네이티브 사이드카\n    image: nginx:1.29-alpine\n    imagePullPolicy: IfNotPresent\n    restartPolicy: Always\n    volumeMounts: [{name: cfg, mountPath: /etc/nginx/conf.d}]\n  containers:\n  - name: app\n    image: python:3.13-slim\n    imagePullPolicy: IfNotPresent\n    command: [python3, /etc/mesh/app.py]\n    volumeMounts: [{name: cfg, mountPath: /etc/mesh}]\n  volumes: [{name: cfg, configMap: {name: mesh}}]\n~~~\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID create configmap mesh --from-file=proxy.conf --from-file=app.py >/dev/null\nkubectl -n $TID apply -f web.yaml >/dev/null\nkubectl -n $TID run client --image=curlimages/curl:8.17.0 --overrides='{\"spec\":{\"terminationGracePeriodSeconds\":0}}' --command -- sleep 600 >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/web pod/client --timeout=180s >/dev/null\nkubectl -n $TID logs web -c mesh-init                 # → -P PREROUTING ACCEPT\n                                                      # → -A PREROUTING -p tcp -m tcp --dport 8080 -j REDIRECT --to-ports 15006\nkubectl -n $TID get pod web -o jsonpath='{.status.initContainerStatuses[*].started}'; echo   # → false true  (init 끝남, 사이드카 실행 중)\nip=$(kubectl -n $TID get pod web -o jsonpath='{.status.podIP}')\nkubectl -n $TID exec client -- curl -s http://$ip:8080/          # → app: x-request-id=yes via=1.1 mesh-sidecar\nkubectl -n $TID exec client -- curl -s -o /dev/null -D - http://$ip:8080/ | grep -i '^x-served-by' | tr -d '\\r'   # → x-served-by: sidecar\nkubectl -n $TID exec web -c proxy -- wget -qO- http://127.0.0.1:8080/   # → app: x-request-id=no via=-\nkubectl -n $TID logs web -c proxy | grep -c '\"GET / HTTP/1.1\" 200'   # → 2\n~~~\n- 8080으로 보낸 요청이 사이드카(15006)를 거쳤고 파드 안 루프백 호출은 가로채지 않았습니다.\n## 4. 실행 ② mTLS: 인증(CA·SPIFFE ID)과 인가(호출자 허용 목록)\n~~~nginx\n# file: mtls.conf\nmap $ssl_client_s_dn $allowed { \"CN=client\" 1; default 0; }\nserver {\n  listen 8443 ssl;\n  ssl_certificate /tls/server.crt;  ssl_certificate_key /tls/server.key;\n  ssl_client_certificate /tls/mesh-ca.crt;  ssl_verify_client on;\n  location / {\n    if ($allowed = 0) { return 403 \"denied $ssl_client_s_dn\\n\"; }\n    return 200 \"ok $ssl_client_s_dn\\n\";\n  }\n}\n~~~\n~~~yaml\n# file: mtls.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: mtls}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers:\n  - {name: server, image: nginx:1.29-alpine, imagePullPolicy: IfNotPresent,\n     volumeMounts: [{name: cfg, mountPath: /etc/nginx/conf.d}, {name: tls, mountPath: /tls}]}\n  - {name: client, image: curlimages/curl:8.17.0, imagePullPolicy: IfNotPresent, command: [sleep, \"600\"],\n     volumeMounts: [{name: tls, mountPath: /tls}]}\n  volumes: [{name: cfg, configMap: {name: mtls}}, {name: tls, secret: {secretName: tls}}]\n~~~\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\no() { openssl \"$@\" 2>/dev/null; }\nca() { o req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 1 -subj \"/CN=$1\" -keyout $1.key -out $1.crt; }\nleaf() {   # 파일 CN CA SAN\n  o req -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -subj \"/CN=$2\" -keyout $1.key -out $1.csr\n  o x509 -req -in $1.csr -CA $3.crt -CAkey $3.key -days 1 -out $1.crt -extfile <(printf \"subjectAltName=%s\" \"$4\")\n}\nsp=spiffe://cluster.local/ns/$TID/sa\nca mesh-ca; ca rogue-ca\nleaf server web mesh-ca \"DNS:web,URI:$sp/web\"\nleaf client client mesh-ca \"URI:$sp/client\"; leaf intruder intruder mesh-ca \"URI:$sp/intruder\"\nleaf fake client rogue-ca \"URI:$sp/client\"                     # 같은 이름, 다른 CA\nopenssl x509 -in client.crt -noout -ext subjectAltName | tail -1 | tr -d ' '   # → URI:spiffe://cluster.local/ns/ec-service-mesh/sa/client\nkubectl -n $TID create secret generic tls --from-file=. >/dev/null\nkubectl -n $TID create configmap mtls --from-file=mtls.conf >/dev/null\nkubectl -n $TID apply -f mtls.yaml >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/mtls --timeout=180s >/dev/null\nc() { kubectl -n $TID exec mtls -c client -- curl -s --cacert /tls/mesh-ca.crt --resolve web:8443:127.0.0.1 \"$@\" https://web:8443/; }\nfor i in $(seq 30); do c >/dev/null 2>&1 && break; sleep 1; done\nc | grep -om1 'No required SSL certificate was sent'                # → No required SSL certificate was sent\nc --cert /tls/client.crt --key /tls/client.key                     # → ok CN=client\nc --cert /tls/intruder.crt --key /tls/intruder.key                 # → denied CN=intruder\nc --cert /tls/fake.crt --key /tls/fake.key | grep -om1 'The SSL certificate error'   # → The SSL certificate error\n~~~\n- 인증서 없음·다른 CA는 **인증**(TLS)에서, 같은 CA의 intruder는 **인가**에서 403 — Istio의 PeerAuthentication(STRICT)과 AuthorizationPolicy(principals)의 분담입니다.\n## 5. 실무 연결·최신 동향\n- 장애 사례: 앱이 사이드카보다 먼저 떠 연결 실패, 끝나지 않는 Job(둘 다 네이티브 사이드카로 해소), 주입 웹훅 장애로 파드 생성 중단, 메시 × 앱 재시도 폭풍, 루트 CA 만료.\n- 플랫폼 팀: \"mTLS만이면 L4(ztunnel·eBPF)로 충분한가\"부터 묻고 L7은 필요한 곳만. 비용 주장(Istio 블로그: 일부 사례 90% 이상 절감)은 직접 측정해 검증.\n> 기술사 포인트: 구조도(xDS)와 가로채기 경로를 그리고, 사이드카·앰비언트·eBPF 비교표(비용·장애 반경) 뒤에 mTLS 인증과 인가를 분리해 쓰세요.",
 "sum": "서비스 메시는 mTLS·트래픽 제어·관측을 프록시 데이터 플레인으로 빼고 컨트롤 플레인이 xDS로 정책·인증서를 배포하는 계층이다. 사이드카는 파드 netns의 iptables REDIRECT로 투명하게 가로채고, 앰비언트는 노드당 ztunnel(L4, HBONE)과 선택적 waypoint(L7)로 비용을 줄인다. 네이티브 사이드카(v1.33 Stable)가 기동·종료 순서 문제를 풀었고, 인증(CA·SPIFFE ID)과 인가(정책)는 분리해 설계한다.",
 "essay": {
  "q": "마이크로서비스 운영을 위한 서비스 메시에 대하여 다음을 설명하시오. 가. 데이터 플레인과 컨트롤 플레인 구조 및 트래픽 가로채기 원리 나. 사이드카 방식과 앰비언트(사이드카리스) 방식 비교 다. 메시 기반 제로 트러스트(mTLS·인가) 구현과 도입 시 고려사항",
  "intro": "MSA의 서비스 간 통신 문제(보안·신뢰성·관측)를 애플리케이션 밖 인프라 계층으로 표준화하는 것이 서비스 메시다.",
  "body": [
   "컨트롤 플레인(istiod: xDS LDS·RDS·CDS·EDS·SDS, CA) → Envoy 데이터 플레인, 파드 netns iptables REDIRECT(15006·15001)·istio-cni",
   "사이드카 vs 앰비언트(ztunnel L4·HBONE 15008·waypoint L7) vs eBPF 사이드카리스: 비용·장애 반경·업그레이드 비교표",
   "네이티브 사이드카(v1.33 Stable)로 기동·종료·Job 문제 해소, Linkerd(Rust 프록시)·GAMMA(HTTPRoute→Service)",
   "SPIFFE ID 기반 mTLS 인증(PeerAuthentication)과 인가(AuthorizationPolicy) 분리, 재시도 폭풍·웹훅·CA 만료 위험"
  ],
  "concl": "메시는 필요한 계층만 점진 도입(L4 먼저, L7은 선택)해야 하며, 비용과 운영 복잡도를 측정 기반으로 판단하는 것이 핵심이다.",
  "kw": [
   "데이터 플레인",
   "xDS",
   "iptables",
   "mTLS",
   "SPIFFE",
   "ztunnel",
   "waypoint",
   "네이티브 사이드카",
   "AuthorizationPolicy"
  ]
 },
 "rel": [
  "ec-otel",
  "ec-workload-identity",
  "op-ingress-gateway"
 ]
}
);
