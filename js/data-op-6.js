/* 쿠버네티스 코넬 노트 데이터 (op6) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "op-autoscaling",
 "s": "op",
 "area": "운영·신뢰성",
 "title": "오토스케일링과 비용 최적화",
 "kw": [
  "HPA",
  "desiredReplicas",
  "tolerance",
  "stabilizationWindowSeconds",
  "scale 서브리소스",
  "VPA InPlaceOrRecreate",
  "Karpenter",
  "KEDA"
 ],
 "cues": [
  [
   "HPA가 원하는 레플리카 수를 계산하는 공식과 허용 오차는?",
   "desiredReplicas = ⌈currentReplicas × currentMetric ÷ targetMetric⌉. 비율이 1.0에서 허용 오차(기본 0.1, 컨트롤러 플래그) 안이면 아무것도 하지 않습니다. 지표가 여러 개면 각각 계산한 값 중 최댓값을 쓰고, 결과는 minReplicas~maxReplicas로 자릅니다. v1.33에 알파로 들어온 spec.behavior.scaleUp/scaleDown.tolerance로 방향별 허용 오차를 HPA마다 줄 수 있고, 이 클러스터(v1.37.0)에서는 HPAConfigurableTolerance 게이트가 GA로 표시됩니다."
  ],
  [
   "HPA의 안정화 창과 behavior 정책은 플래핑을 어떻게 막나?",
   "① 안정화 창: 창 안에 쌓인 권고값 중 가장 안전한 값을 고릅니다(축소는 최댓값). 기본은 축소 300초, 확장 0초. ② 정책: periodSeconds 동안 바꿀 수 있는 양을 Pods(개수)나 Percent(비율)로 제한합니다. 기본 확장은 15초마다 4개 또는 100% 중 큰 쪽(selectPolicy Max), 기본 축소는 15초마다 100%. ③ 그래서 부하가 잠깐 줄어도 5분 동안은 줄이지 않고, 급증에는 최대 2배씩 올라갑니다."
  ],
  [
   "HPA가 쓰는 메트릭 API 3종과 제공자는?",
   "① metrics.k8s.io(Resource·ContainerResource: CPU·메모리) — 보통 metrics-server가 API 애그리게이션으로 제공. ② custom.metrics.k8s.io(Pods·Object 지표) — Prometheus Adapter 같은 어댑터. ③ external.metrics.k8s.io(External: 큐 길이 등 클러스터 밖 값) — KEDA 메트릭 서버 등. 제공자가 없으면 HPA는 ScalingActive=False(FailedGetResourceMetric)로 계산을 멈추지만 min/max 범위 밖 레플리카는 그대로 바로잡습니다."
  ],
  [
   "VPA의 구성요소와 갱신 모드, HPA와 함께 쓸 때의 함정은?",
   "구성은 recommender(사용량 분석·권고), updater(권고와 다르면 축출 또는 제자리 변경), admission controller(새 파드에 권고 주입)이며 CRD로 따로 설치합니다. 모드는 Off·Initial·Recreate·InPlaceOrRecreate·InPlace(VPA 1.7.0 알파)이고 Auto는 VPA 1.4.0부터 사용 중단(Recreate 별칭). 같은 CPU·메모리 지표로 HPA와 VPA를 동시에 걸면 VPA가 requests를 올릴수록 사용률이 떨어져 HPA가 축소하는 되먹임 충돌이 납니다 — HPA는 사용자 지표, VPA는 자원으로 나누세요."
  ],
  [
   "Cluster Autoscaler와 Karpenter의 차이는?",
   "Cluster Autoscaler는 미리 정의한 노드 그룹(ASG·MIG)의 크기를 바꿉니다. Pending 파드를 스케줄러 시뮬레이션으로 넣어 보고 맞는 그룹을 늘리며, 저활용 노드는 일정 시간 뒤 비웁니다. Karpenter는 그룹 없이 NodePool 제약 안에서 Pending 파드에 맞는 인스턴스 유형을 직접 골라 NodeClaim으로 띄우고, 통합(consolidation)으로 더 싸고 적은 노드로 재배치합니다. 스팟 중단 처리와 disruption budget을 갖추었고 1.0은 2024년 8월에 나왔습니다(kubernetes-sigs/karpenter, SIG Autoscaling)."
  ],
  [
   "워크로드를 0으로 줄이는 방법 두 가지와 조건은?",
   "① 코어 HPA: v1.37에서 HPAScaleToZero가 베타·기본 켜짐이 되어 minReplicas: 0이 허용되지만 Object나 External 지표가 하나 이상 있어야 합니다(Resource 지표만이면 API가 거부 — 0개 파드에서는 사용률을 잴 수 없음). ② KEDA(CNCF 졸업): ScaledObject가 HPA를 만들고 0↔1 활성화는 KEDA 오퍼레이터, 1↔N은 HPA가 맡습니다. 둘 다 첫 요청 지연(콜드 스타트)과 요청 버퍼링이 설계 과제입니다."
  ]
 ],
 "notes": "## 1. 개념\n- 오토스케일링은 세 축의 조정 루프입니다: ① 수평(HPA: 파드 수) ② 수직(VPA: 파드 requests·limits) ③ 노드(Cluster Autoscaler·Karpenter: 노드 수·유형). 여기에 ④ 이벤트 구동(KEDA)이 0↔N을 맡습니다.\n- 셋은 서로를 입력으로 씁니다: HPA가 파드를 늘림 → Pending → 노드 오토스케일러가 노드 추가. 그래서 **requests가 정확해야** 셋 다 맞게 동작합니다(사용률 분모·스케줄링·노드 선택 모두 requests 기준).\n\n## 2. HPA 동작 원리\n~~~text\nkube-controller-manager(HPA 컨트롤러, 15초 주기)\n  → GET /apis/apps/v1/.../deployments/web/scale   (spec.replicas, status.selector)\n  → metrics.k8s.io / custom.metrics.k8s.io / external.metrics.k8s.io\n  → 지표별 ⌈현재 × 실측/목표⌉ → 최댓값 → 허용 오차 → 안정화 창 → 정책 → min/max\n  → PATCH .../scale  (Deployment 컨트롤러가 ReplicaSet 조정)\n~~~\n- 파드별 지표가 없거나 준비 안 된 파드는 따로 두었다가 보정합니다: 축소 판단 때는 목표의 100%, 확장 판단 때는 0%를 쓴다고 가정해 **불확실할 때 덜 움직이게** 합니다. 준비 판단 지연은 --horizontal-pod-autoscaler-initial-readiness-delay(기본 30초).\n- requests가 없는 컨테이너가 있으면 사용률이 정의되지 않아 그 지표로는 아무것도 하지 않습니다.\n\n| 항목 | 기본값 | 비고 |\n|---|---|---|\n| 동기화 주기 | 15초 | --horizontal-pod-autoscaler-sync-period |\n| 허용 오차 | 0.1 | behavior.scaleUp/scaleDown.tolerance로 HPA별·방향별 |\n| 확장 안정화 / 정책 | 0초 / 15초마다 max(4개, 100%) | selectPolicy 기본 Max |\n| 축소 안정화 / 정책 | 300초 / 15초마다 100% | 축소는 창 안 권고값의 최댓값 |\n| 0으로 축소 | v1.37 베타·기본 켜짐 | Object·External 지표 필요 |\n\n### 실행 1 — metrics-server가 없는 HPA 읽기\n~~~yaml\n# file: hpa.yaml\napiVersion: apps/v1\nkind: Deployment\nmetadata: {name: web}\nspec:\n  replicas: 1\n  selector: {matchLabels: {app: web}}\n  template:\n    metadata: {labels: {app: web}}\n    spec:\n      terminationGracePeriodSeconds: 0\n      containers: [{name: web, image: nginx:1.29-alpine, imagePullPolicy: IfNotPresent, resources: {requests: {cpu: 10m, memory: 16Mi}}}]\n---\napiVersion: autoscaling/v2\nkind: HorizontalPodAutoscaler\nmetadata: {name: web}\nspec:\n  scaleTargetRef: {apiVersion: apps/v1, kind: Deployment, name: web}\n  minReplicas: 2\n  maxReplicas: 4\n  metrics: [{type: Resource, resource: {name: cpu, target: {type: Utilization, averageUtilization: 50}}}]\n~~~\n\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f hpa.yaml >/dev/null\ncond() { kubectl -n $TID get hpa web -o json | jq -r --arg t \"$1\" '.status.conditions[]? | select(.type==$t) | .reason'; }\nfor i in $(seq 90); do [ \"$(cond ScalingActive)\" = FailedGetResourceMetric ] && break; sleep 1; done\nkubectl -n $TID get deploy web -o jsonpath='{.spec.replicas}'; echo   # → 2\nkubectl -n $TID get events --field-selector reason=SuccessfulRescale -o jsonpath='{.items[0].message}'; echo\n# → New size: 2; reason: Current number of replicas below Spec.MinReplicas\ncond ScalingActive                                                     # → FailedGetResourceMetric\nkubectl -n $TID get hpa web -o json | jq -r '.status.conditions[]|select(.type==\"ScalingActive\").message' | grep -o 'get pods.metrics.k8s.io'\n# → get pods.metrics.k8s.io\nkubectl -n $TID get hpa web | grep -o '<unknown>/50%'                  # → <unknown>/50%\nkubectl get --raw /apis/metrics.k8s.io/v1beta1 >/dev/null 2>&1 || echo \"metrics.k8s.io 없음\"   # → metrics.k8s.io 없음\n~~~\n- 지표가 없어도 **min/max 범위 밖은 바로잡는다**는 점이 핵심입니다(범위 검사가 지표 계산보다 먼저).\n\n### 실행 2 — scale 서브리소스를 직접 건드리기\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f hpa.yaml >/dev/null\nkubectl -n $TID get --raw /apis/apps/v1/namespaces/$TID/deployments/web/scale | jq -c '{kind, sel: .status.selector}'\n# → {\"kind\":\"Scale\",\"sel\":\"app=web\"}\nkubectl -n $TID patch deploy web --subresource=scale --type=merge -p '{\"spec\":{\"replicas\":6}}' >/dev/null\nfor i in $(seq 90); do [ \"$(kubectl -n $TID get deploy web -o jsonpath='{.spec.replicas}')\" = 4 ] && break; sleep 1; done\necho \"6 → $(kubectl -n $TID get deploy web -o jsonpath='{.spec.replicas}')\"   # → 6 → 4\nkubectl -n $TID scale deploy web --replicas=0 >/dev/null\nfor i in $(seq 90); do r=$(kubectl -n $TID get hpa web -o json | jq -r '.status.conditions[]?|select(.type==\"ScalingActive\").reason'); [ \"$r\" = ScalingDisabled ] && break; sleep 1; done\necho \"$r\"                                                              # → ScalingDisabled\nsed 's/minReplicas: 2/minReplicas: 0/' hpa.yaml > zero.yaml\nkubectl -n $TID apply -f zero.yaml --dry-run=server >/dev/null 2>err.txt || grep -o 'must specify at least one Object or External metric' err.txt\n# → must specify at least one Object or External metric\n~~~\n\n### 실행 3 — 안정화 창·속도 제한 시뮬레이션\n~~~python\nimport math\n\ndef raw_desired(cur, util, target=50, tol=0.1):\n    ratio = util / target\n    if abs(ratio - 1.0) <= tol:            # 허용 오차 안이면 그대로\n        return cur\n    return math.ceil(cur * ratio)\n\nfor cur, util in [(4, 60), (4, 54), (4, 20)]:\n    print(f\"cur={cur} util={util}% → {raw_desired(cur, util)}\")\n# 요청 100m 파드, 목표 50%, 수요가 800m → 300m. 축소 창 60초(기본 300초 축소판)\ncur, recs, window = 2, [], 60\nfor k, demand in enumerate([800] * 4 + [300] * 5):\n    t = k * 15\n    util = demand / (cur * 100) * 100\n    rec = min(20, max(2, raw_desired(cur, util)))\n    recs.append((t, rec))\n    if rec < cur:\n        new = max(r for s, r in recs if t - s < window)   # 창 안 최댓값\n    else:\n        new = min(rec, max(cur + 4, cur * 2))            # 15초마다 max(+4, ×2)\n    print(f\"t={t:>3}s util={util:5.1f}% 권고={rec:>2} replicas {cur:>2}→{new:>2}\")\n    cur = new\n# → cur=4 util=60% → 5 / util=54% → 4 / util=20% → 2\n# → 2→6→12→16(확장은 속도 제한), t=60~90s 권고 6이어도 16 유지, t=105s에 16→6\n~~~\n\n## 3. VPA와 제자리 자원 변경\n- In-place Pod Resize는 v1.35에 GA(공식 블로그). 파드의 **resize 서브리소스**로 requests·limits를 바꾸고, 컨테이너별 resizePolicy(NotRequired·RestartContainer)로 재시작 여부를 정합니다. QoS 등급을 바꾸는 변경은 거부됩니다(이 클러스터에서 확인).\n- VPA는 CRD로 별도 설치합니다. InPlaceOrRecreate는 제자리 변경을 먼저 시도하고 안 되면 축출로 되돌아갑니다. 권고만 받는 Off 모드가 rightsizing의 출발점입니다.\n\n## 4. 노드 오토스케일링 비교\n| 구분 | Cluster Autoscaler | Karpenter |\n|---|---|---|\n| 단위 | 노드 그룹(ASG·MIG) 크기 | 그룹 없음, NodePool 제약 안에서 인스턴스 직접 선택 |\n| 확장 판단 | Pending 파드를 그룹 템플릿에 스케줄 시뮬레이션 | Pending 파드 묶음에 맞는 유형·가격 계산 → NodeClaim |\n| 축소 | 저활용 노드를 일정 시간 뒤 비움 | 통합(WhenEmpty·WhenEmptyOrUnderutilized), 드리프트 교체 |\n| 강점 | 클라우드 중립, 성숙 | 빠른 기동, 다양한 유형·스팟 혼합, 빈 패킹 |\n| 함정 | 그룹 폭발, 템플릿 불일치 | 잦은 통합 재배치 → PDB·disruption budget 필수 |\n\n## 5. 이벤트 구동과 FinOps\n- KEDA(CNCF 졸업): ScaledObject → HPA 생성 + external 지표 제공, 0↔1은 KEDA가 직접. 큐 길이·Kafka 지연·Cron 등 수십 가지 스케일러.\n- FinOps: 비용의 분모는 requests입니다. ① 과대 requests가 가장 흔한 낭비(노드는 requests 합으로 찬다) ② VPA Off 권고·OpenCost(CNCF 인큐베이팅)로 네임스페이스·레이블별 비용 할당 ③ 스팟+온디맨드 혼합과 PDB ④ 비업무 시간 0으로 축소.\n\n## 6. 실무 연결·최신 동향\n- 장애 사례: metrics-server 장애 → 모든 HPA가 FailedGetResourceMetric으로 **동결**(늘리지도 줄이지도 않음). 경보는 ScalingActive=False 조건으로 거세요.\n- GitOps 충돌: 매니페스트에 replicas를 두면 동기화 때마다 HPA 값을 덮습니다 → HPA 대상 Deployment는 replicas 필드를 빼고 필드 소유권을 HPA에 넘기세요.\n- 동향: 코어 HPA의 0으로 축소(v1.37 베타), HPA별 허용 오차, 제자리 변경 기반 VPA, AI 추론에서 GPU·큐 지표 기반 스케일링.\n\n> 기술사 포인트: 공식·허용 오차·안정화 창을 수식과 시간축 표로 쓰고, \"HPA–VPA–노드 오토스케일러의 연쇄와 requests의 역할\"을 한 그림으로 엮은 뒤 비용(FinOps) 관점의 견해로 닫으세요.",
 "sum": "HPA는 15초마다 scale 서브리소스와 메트릭 API를 읽어 ⌈현재 × 실측/목표⌉를 계산하고 허용 오차·안정화 창·속도 정책·min/max로 다듬습니다. VPA는 requests를 조정(제자리 변경 v1.35 GA)하고, Cluster Autoscaler·Karpenter는 Pending 파드에 맞춰 노드를 늘리고 통합하며, KEDA와 v1.37 HPA 베타는 0으로 축소를 제공합니다. 세 축 모두 requests 정확도가 비용과 안정성을 좌우합니다.",
 "essay": {
  "q": "쿠버네티스 오토스케일링에 대하여 다음을 설명하시오. 가. HPA의 레플리카 산정 알고리즘과 플래핑 방지 기법 나. HPA·VPA·노드 오토스케일러(Cluster Autoscaler, Karpenter)의 연계와 충돌 다. 이벤트 구동 0 축소와 비용 최적화(FinOps) 방안",
  "intro": "오토스케일링은 파드 수·파드 크기·노드 수를 각각 조정하는 조정 루프의 연쇄이며, 공통 기준은 requests입니다.",
  "body": [
   "HPA: desiredReplicas = ⌈현재 × 실측/목표⌉, 허용 오차 0.1, 다중 지표 최댓값, 미준비·결측 파드 보정, metrics.k8s.io·custom·external API",
   "플래핑 방지: 축소 안정화 창 300초(창 안 최댓값), 확장 정책 15초마다 max(4개, 100%), behavior·방향별 tolerance",
   "연계와 충돌: HPA 확장 → Pending → CA(노드 그룹)·Karpenter(NodePool·통합); 같은 지표의 HPA+VPA 되먹임 충돌, GitOps replicas 덮어쓰기",
   "0 축소와 FinOps: KEDA ScaledObject(0↔1 활성화), v1.37 HPAScaleToZero 베타(Object·External 지표), VPA Off 권고·OpenCost·스팟·PDB"
  ],
  "concl": "지표 신뢰성(ScalingActive 감시)과 requests rightsizing을 먼저 갖춘 뒤 노드 오토스케일링과 0 축소를 단계적으로 도입하는 것이 안정성과 비용을 함께 잡는 길이라고 봅니다.",
  "kw": [
   "desiredReplicas",
   "허용 오차",
   "안정화 창",
   "behavior",
   "metrics API",
   "VPA",
   "Karpenter",
   "KEDA",
   "requests"
  ]
 },
 "rel": [
  "ar-resources-qos",
  "ec-serverless-knative",
  "ec-prometheus"
 ]
},
{
 "id": "op-troubleshooting",
 "s": "op",
 "area": "운영·신뢰성",
 "title": "클러스터 관측과 트러블슈팅",
 "kw": [
  "kubectl describe",
  "events.k8s.io",
  "CrashLoopBackOff",
  "ImagePullBackOff",
  "CreateContainerConfigError",
  "임시 컨테이너",
  "kubectl debug",
  "/readyz"
 ],
 "cues": [
  [
   "파드 장애를 진단하는 체계적 순서는?",
   "① kubectl get pods로 STATUS·READY·RESTARTS 확인 ② describe로 조건(PodScheduled·Initialized·ContainersReady·Ready)·컨테이너 state/lastState·이벤트 확인 ③ logs(--previous로 직전 종료 컨테이너) ④ exec 또는 kubectl debug 임시 컨테이너로 안에서 확인 ⑤ 노드(조건·kubelet·런타임) ⑥ 컨트롤 플레인(/readyz, 컴포넌트 로그·메트릭). 위층에서 원인이 보이면 아래로 내려가지 않습니다."
  ],
  [
   "Pending, ImagePullBackOff, CrashLoopBackOff, CreateContainerConfigError는 각각 어느 단계의 실패인가?",
   "Pending(PodScheduled=False, Unschedulable)은 스케줄러 단계 — FailedScheduling 이벤트에 노드별 탈락 사유. ImagePullBackOff는 kubelet의 이미지 풀 단계(태그 오타·권한·레지스트리 접근). CreateContainerConfigError는 컨테이너 생성 전 설정 조립 단계(없는 ConfigMap·Secret 키 참조). CrashLoopBackOff는 시작 후 반복 종료 — lastState.terminated의 exitCode·reason과 logs --previous가 단서입니다."
  ],
  [
   "CrashLoopBackOff의 재시작 지연은 어떻게 늘어나나?",
   "kubelet은 컨테이너가 다시 종료될 때마다 재시작 대기를 10초부터 두 배씩(20·40·80…) 늘려 최대 300초에서 멈추고, 충분히 오래(10분) 정상 실행되면 초기화합니다. 대기 중 상태가 waiting.reason=CrashLoopBackOff입니다. 이 클러스터는 노드별 최대값을 조정하는 KubeletCrashLoopBackOffMax가 BETA·켜짐, 기본 감쇠를 줄이는 ReduceDefaultCrashLoopBackOffDecay는 ALPHA·꺼짐으로 표시됩니다."
  ],
  [
   "kubectl debug의 세 가지 방식과 차이는?",
   "① 임시 컨테이너(ephemeral container): 실행 중 파드의 ephemeralcontainers 서브리소스에 디버그 컨테이너를 추가, --target으로 대상 컨테이너의 PID 네임스페이스를 공유해 distroless 이미지도 들여다봄. 추가 후 제거 불가, 포트·프로브·자원 없음. ② --copy-to: 파드 사본을 만들어 명령·이미지를 바꿔 실행(원본 무변경). ③ node/<이름>: 노드에 hostPID·hostNetwork 파드를 만들고 호스트 루트를 /host로 마운트. 프로파일은 general(기본)·baseline·restricted·netadmin·sysadmin(kubectl v1.37 기준)."
  ],
  [
   "이벤트를 진단에 쓸 때의 한계는?",
   "이벤트는 etcd에 저장되는 일반 객체(events.k8s.io/v1)라 TTL(API 서버 --event-ttl 기본 1시간)이 지나면 사라지고, 같은 이벤트는 count·series로 합쳐지며, 최선 노력(best-effort)이라 유실될 수 있습니다. 그래서 장기 분석에는 이벤트 익스포터로 로그 시스템에 보내고, kubectl events --for로 객체별·유형별로 좁혀 읽습니다."
  ],
  [
   "컨트롤 플레인 건강을 확인하는 엔드포인트와 쓰임은?",
   "API 서버의 /livez(재시작이 필요한가)와 /readyz(트래픽을 받아도 되나)를 ?verbose로 보면 etcd·informer-sync·poststarthook별 [+]/[-]가 나옵니다. 개별 검사는 /readyz/etcd, 제외는 ?exclude=. controller-manager(10257)·scheduler(10259)도 /healthz·/livez를 HTTPS로 제공하고, kubelet은 10248 /healthz. componentstatuses는 v1.19부터 사용 중단입니다."
  ]
 ],
 "notes": "## 1. 개념 — 층별 진단 모델\n~~~text\n[사용자 증상] → 파드 STATUS/RESTARTS → describe(조건·state·이벤트) → logs(--previous)\n   → exec / kubectl debug → 노드(조건·kubelet·CRI) → 컨트롤 플레인(/readyz, 로그·메트릭)\n스케줄러 실패: Pending   kubelet 실패: ImagePull·ConfigError   앱 실패: CrashLoop·OOMKilled·Readiness\n~~~\n- 핵심은 **\"어느 컴포넌트의 조정 루프가 멈췄나\"**를 찾는 것입니다. 파드 상태 문자열은 그 컴포넌트가 남긴 마지막 기록입니다.\n\n## 2. 흔한 실패 표\n| 상태/이유 | 멈춘 단계 | 대표 원인 | 첫 확인 |\n|---|---|---|---|\n| Pending (Unschedulable) | 스케줄러 | 자원 부족, 테인트, 어피니티, PVC 미바인딩 | FailedScheduling 이벤트 |\n| ImagePullBackOff / ErrImagePull | kubelet 이미지 풀 | 태그 오타, 비공개 레지스트리 인증, 네트워크 | 이벤트 Failed 메시지 |\n| CreateContainerConfigError | kubelet 설정 조립 | 없는 ConfigMap·Secret·키 | describe의 Error 메시지 |\n| CrashLoopBackOff | 앱 시작 후 | 설정 오류, 의존성 미기동, 잘못된 명령 | lastState exitCode, logs --previous |\n| OOMKilled (exitCode 137) | 커널 cgroup | 메모리 limit 초과 | lastState.reason, limits |\n| Running인데 READY 0/1 | readiness 프로브 | 의존성·포트·경로 | 이벤트 Unhealthy |\n\n### 실행 1 — 일부러 실패 4종 만들고 읽기\n~~~yaml\n# file: broken.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: bad-image}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers: [{name: c, image: \"docker.io/library/op-troubleshooting-none:0.1\", imagePullPolicy: IfNotPresent}]\n---\napiVersion: v1\nkind: Pod\nmetadata: {name: crash}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers: [{name: c, image: nginx:1.29-alpine, imagePullPolicy: IfNotPresent, command: [\"sh\", \"-c\", \"echo 'config not found' >&2; exit 3\"]}]\n---\napiVersion: v1\nkind: Pod\nmetadata: {name: too-big}\nspec:\n  containers: [{name: c, image: nginx:1.29-alpine, imagePullPolicy: IfNotPresent, resources: {requests: {cpu: \"1000\"}}}]\n---\napiVersion: v1\nkind: Pod\nmetadata: {name: no-config}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers:\n  - name: c\n    image: nginx:1.29-alpine\n    imagePullPolicy: IfNotPresent\n    env: [{name: MODE, valueFrom: {configMapKeyRef: {name: app-config, key: mode}}}]\n~~~\n\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f broken.yaml >/dev/null\nseen() { for i in $(seq 90); do r=$(kubectl -n $TID get pod $1 -o jsonpath='{.status.containerStatuses[0].state.waiting.reason}'); [ \"$r\" = \"$2\" ] && { echo \"$1: $r\"; return; }; sleep 1; done; echo \"$1: 시간 초과($r)\"; }\nseen bad-image ImagePullBackOff        # → bad-image: ImagePullBackOff\nseen crash CrashLoopBackOff            # → crash: CrashLoopBackOff\nseen no-config CreateContainerConfigError   # → no-config: CreateContainerConfigError\nkubectl -n $TID get pod too-big -o jsonpath='{.status.phase} {.status.conditions[0].reason}'; echo   # → Pending Unschedulable\nkubectl -n $TID get events --field-selector involvedObject.name=too-big,reason=FailedScheduling -o jsonpath='{.items[0].message}' | grep -o '2 Insufficient cpu'   # → 2 Insufficient cpu\nkubectl -n $TID get pod crash -o json | jq -r '.status.containerStatuses[0].lastState.terminated | \"\\(.reason) exitCode=\\(.exitCode)\"'   # → Error exitCode=3\nkubectl -n $TID logs crash --previous  # → config not found\nkubectl -n $TID get events --field-selector involvedObject.name=no-config,type=Warning -o jsonpath='{.items[0].message}'; echo\n# → Error: configmap \"app-config\" not found\nkubectl -n $TID events --for pod/crash --types=Warning -o json | jq -r '.items[].reason' | sort -u   # → BackOff\n~~~\n\n### 실행 2 — kubectl debug: 임시 컨테이너·사본·노드\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID run web --image=nginx:1.29-alpine --image-pull-policy=IfNotPresent --overrides='{\"spec\":{\"terminationGracePeriodSeconds\":0}}' >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/web --timeout=180s >/dev/null\nkubectl -n $TID debug pod/web --image=nginx:1.29-alpine --target=web -c dbg --profile=general -- sleep 300 >/dev/null 2>&1\nfor i in $(seq 90); do [ -n \"$(kubectl -n $TID get pod web -o jsonpath='{.status.ephemeralContainerStatuses[0].state.running.startedAt}')\" ] && break; sleep 1; done\nkubectl -n $TID get pod web -o json | jq -c '[.spec.ephemeralContainers[]|{name,targetContainerName}], .status.containerStatuses[0].restartCount'\n# → [{\"name\":\"dbg\",\"targetContainerName\":\"web\"}]\n# → 0\nkubectl -n $TID exec web -c dbg -- sh -c 'tr \"\\0\" \" \" </proc/1/cmdline; echo'   # → nginx: master process nginx -g daemon off;\nkubectl -n $TID debug pod/web --copy-to=web-copy --container=web -- sh -c 'sleep 300' >/dev/null 2>&1\nkubectl -n $TID get pods -o name       # → pod/web  pod/web-copy (두 줄)\nkubectl -n $TID debug node/kc-worker --image=nginx:1.29-alpine --profile=general -- sh -c 'grep PRETTY_NAME /host/etc/os-release' >/dev/null 2>&1\np=$(kubectl -n $TID get pods -o name | grep node-debugger)\nkubectl -n $TID wait --for=jsonpath='{.status.phase}'=Succeeded $p --timeout=180s >/dev/null\nkubectl -n $TID logs $p                # → PRETTY_NAME=\"Debian GNU/Linux 13 (trixie)\"\nkubectl -n $TID get $p -o json | jq -c '{hostPID: .spec.hostPID, hostNetwork: .spec.hostNetwork, root: .spec.volumes[0].hostPath.path}'\n# → {\"hostPID\":true,\"hostNetwork\":true,\"root\":\"/\"}\n~~~\n- 임시 컨테이너는 파드 재시작 없이(restartCount 0) 붙고, --target 덕분에 PID 1이 대상의 nginx입니다. 노드 디버그 파드는 권한이 크니 PSA·RBAC(pods/ephemeralcontainers, nodes 접근)로 통제하세요.\n\n### 실행 3 — 컨트롤 플레인 건강 확인\n~~~sh\nkubectl get --raw '/readyz?verbose' | grep -E '^\\[\\+\\](etcd|informer-sync|shutdown) ok$'\n# → [+]etcd ok / [+]informer-sync ok / [+]shutdown ok\nkubectl get --raw '/readyz?verbose' | tail -1             # → readyz check passed\nkubectl get --raw '/readyz/etcd'; echo                    # → ok\nkubectl get --raw '/livez?exclude=etcd' ; echo            # → ok\ndocker exec kc-control-plane curl -sk https://127.0.0.1:10257/healthz; echo   # → ok (controller-manager)\ndocker exec kc-control-plane curl -sk https://127.0.0.1:10259/livez; echo     # → ok (scheduler)\nkubectl get --raw /metrics | grep -c '^apiserver_request_total' | awk '$1>0{print \"apiserver_request_total 있음\"}'   # → apiserver_request_total 있음\n~~~\n\n## 3. 관측 신호 정리\n- 메트릭: API 서버 apiserver_request_duration_seconds·apiserver_flowcontrol_*(APF 거부), etcd etcd_disk_wal_fsync_duration_seconds, 스케줄러 scheduler_pending_pods, kubelet kubelet_pleg_relist_duration_seconds. 상세는 Prometheus 노트.\n- 로그: 컴포넌트는 구조화 로그(JSON) 지원, kubelet은 노드 journald. 감사 로그는 \"누가 바꿨나\"의 답.\n- 노드: describe node의 Conditions(MemoryPressure·DiskPressure·PIDPressure·Ready)와 Allocated resources.\n\n## 4. 실무 연결·최신 동향\n- 대규모 장애의 전형: ① 웹훅 장애(failurePolicy: Fail) → 모든 생성 실패 ② etcd 디스크 지연 → API 지연·리더 교체 ③ CoreDNS 과부하 → 앱은 CrashLoop로 보임. 증상 층과 원인 층이 다르니 아래 층 지표를 함께 보세요.\n- 플랫폼 팀 관점: 런북을 \"상태 이유 → 확인 명령 → 조치\" 표로 표준화하고, 이벤트를 로그 시스템으로 내보내며, 디버그 이미지·노드 디버그 권한을 사전 승인 목록으로 관리합니다.\n- 동향: kubectl debug 사용자 정의 프로파일(--custom), legacy 프로파일 제거(v1.37 kubectl 선택지에 없음), 이벤트·트레이스 상관(OpenTelemetry).\n\n> 기술사 포인트: 진단 순서를 층별 구조도로 그리고 실패 유형표(멈춘 컴포넌트·원인·첫 확인)를 붙이면 채점자가 체계성을 바로 봅니다. 임시 컨테이너의 제약(제거 불가·포트 없음)과 권한 통제를 견해로 덧붙이세요.",
 "sum": "트러블슈팅은 파드 상태 → describe(조건·이벤트) → logs --previous → exec·kubectl debug → 노드 → 컨트롤 플레인 순으로 \"어느 컴포넌트의 루프가 멈췄나\"를 좁히는 과정입니다. Pending은 스케줄러, ImagePull·ConfigError는 kubelet, CrashLoop·OOMKilled는 앱·cgroup 단계 실패이며, 임시 컨테이너·노드 디버그와 /readyz?verbose가 안쪽을 보는 도구입니다.",
 "essay": {
  "q": "쿠버네티스 운영 장애 진단에 대하여 다음을 설명하시오. 가. 계층별 진단 절차와 파드 실패 유형(Pending, ImagePullBackOff, CreateContainerConfigError, CrashLoopBackOff, OOMKilled)의 원인 나. kubectl debug(임시 컨테이너, 파드 사본, 노드 디버그)의 원리와 보안 통제 다. 컨트롤 플레인 관측(헬스 엔드포인트, 메트릭, 이벤트)의 한계와 개선 방안",
  "intro": "쿠버네티스 장애는 선언 상태와 현재 상태의 차이를 조정하던 어느 컴포넌트의 루프가 멈춘 것이며, 진단은 그 컴포넌트를 층별로 좁히는 일입니다.",
  "body": [
   "계층 절차: get → describe(조건·state·이벤트) → logs --previous → exec/debug → 노드 → 컨트롤 플레인",
   "실패 유형: Pending(FailedScheduling), ImagePullBackOff(풀 실패·백오프), CreateContainerConfigError(참조 누락), CrashLoopBackOff(10초→300초 백오프, exitCode), OOMKilled(137)",
   "kubectl debug: ephemeralcontainers 서브리소스·--target PID 공유, --copy-to, node 디버그(hostPID·/host), 프로파일과 RBAC·PSA 통제",
   "관측: /livez·/readyz?verbose, 컴포넌트 메트릭, 이벤트 TTL 1시간·best-effort → 이벤트 익스포터, 감사 로그, 런북 표준화"
  ],
  "concl": "상태 이유별 런북과 이벤트·메트릭의 장기 보존, 디버그 권한의 사전 통제를 갖추면 평균 복구 시간을 구조적으로 줄일 수 있다고 봅니다.",
  "kw": [
   "describe",
   "이벤트",
   "logs --previous",
   "CrashLoopBackOff",
   "FailedScheduling",
   "임시 컨테이너",
   "kubectl debug",
   "/readyz",
   "런북"
  ]
 },
 "rel": [
  "ar-pod-model",
  "ar-kubelet",
  "ec-prometheus"
 ]
},
{
 "id": "op-reliability",
 "s": "op",
 "area": "운영·신뢰성",
 "title": "가용성·업그레이드·재해 복구",
 "kw": [
  "etcd 쿼럼",
  "PodDisruptionBudget",
  "unhealthyPodEvictionPolicy",
  "topologySpreadConstraints",
  "preStop",
  "etcdctl snapshot save",
  "블루그린 클러스터",
  "SLO 오류 예산"
 ],
 "cues": [
  [
   "컨트롤 플레인 HA에서 etcd 멤버 수를 홀수로 하는 이유는?",
   "Raft는 과반(⌊n/2⌋+1) 쿼럼이 있어야 쓰기를 커밋합니다. 3대는 1대, 5대는 2대 장애를 견디고, 4대는 3대와 같은 1대만 견디면서 쿼럼만 커져 비용·지연이 늘어납니다. 그래서 3 또는 5대를 장애 도메인(존)에 나눠 둡니다. API 서버는 무상태라 LB 뒤에 여러 대, scheduler·controller-manager는 Lease 리더 선출로 하나만 활성입니다."
  ],
  [
   "PDB는 무엇을 막고 무엇을 막지 못하나?",
   "PDB(minAvailable 또는 maxUnavailable)는 Eviction API를 거치는 자발적 중단(kubectl drain, 노드 오토스케일러 축소, 클러스터 업그레이드)만 막습니다. Deployment 롤링 업데이트(컨트롤러가 파드를 직접 삭제), 직접 delete, 노드 장애·OOM 같은 비자발적 중단은 막지 못합니다. 허용 불가면 축출 요청이 429 TooManyRequests로 거부됩니다."
  ],
  [
   "unhealthyPodEvictionPolicy의 두 값과 권장은?",
   "IfHealthyBudget(미지정 시 동작): Running이지만 Ready가 아닌 파드도 앱이 이미 예산 안(currentHealthy ≥ desiredHealthy)일 때만 축출 허용 → 망가진 앱이 drain을 영원히 막을 수 있음. AlwaysAllow: 준비 안 된 파드는 예산과 무관하게 축출 허용 → 노드 유지보수가 막히지 않음. v1.26에 도입되어 현재 GA이며, 대부분 AlwaysAllow가 운영상 안전합니다."
  ],
  [
   "무중단 배포가 되려면 어떤 조건이 갖춰져야 하나?",
   "① readinessProbe로 준비된 파드만 엔드포인트에 넣기 ② maxUnavailable 0·maxSurge 1 이상으로 가용 수 유지 ③ 종료 때 preStop 지연(sleep 액션)으로 엔드포인트 제거·LB 반영 시간을 벌고 그 사이 SIGTERM 처리로 연결 드레이닝 ④ terminationGracePeriodSeconds가 preStop+드레이닝보다 길게 ⑤ minReadySeconds로 바로 죽는 파드 걸러내기 ⑥ 여러 노드·존에 분산(topologySpreadConstraints)."
  ],
  [
   "etcd 백업과 복구 절차의 핵심은?",
   "백업은 etcdctl snapshot save(Maintenance API의 스냅숏 스트림, 읽기)로 한 멤버에서 받고 etcdutl snapshot status로 해시·revision을 검증해 외부에 보관합니다. 복구는 모든 API 서버를 멈춘 뒤 etcdutl snapshot restore로 새 데이터 디렉터리를 만들고 멤버 구성을 새로 해 띄웁니다. revision이 과거로 돌아가 informer 캐시가 어긋날 수 있어 --bump-revision·--mark-compacted로 revision을 앞으로 밀고 컴팩션 표시를 하는 방법이 있습니다. 암호화 키(EncryptionConfiguration)도 함께 보관해야 Secret을 읽습니다."
  ],
  [
   "클러스터 업그레이드 전략 두 가지를 비교하면?",
   "인플레이스: 컨트롤 플레인을 한 마이너씩 먼저 올리고 노드는 drain → 업그레이드(또는 교체) 순서. 비용이 적지만 되돌리기 어렵고 사용 중단 API 제거에 바로 노출됩니다. 블루그린 클러스터: 새 버전 클러스터를 따로 만들고 GitOps로 같은 상태를 배포한 뒤 트래픽(DNS·GSLB)을 옮깁니다. 되돌리기 쉽고 여러 마이너를 건너뛸 수 있지만 상태 데이터 이전과 비용이 과제입니다."
  ]
 ],
 "notes": "## 1. 개념 — 가용성의 층\n- 가용성은 ① 컨트롤 플레인(API 서버 다중화·etcd 쿼럼) ② 장애 도메인(존 분산) ③ 워크로드(레플리카·PDB·무중단 배포) ④ 데이터(백업·복구) ⑤ 변경(업그레이드·카오스)의 곱입니다. 직렬은 곱해져 낮아지고 병렬(쿼럼)은 높아집니다.\n- 컨트롤 플레인이 멈춰도 **실행 중인 파드는 계속 돕니다**(kubelet·kube-proxy 규칙 유지). 잃는 것은 변경·자가 치유입니다.\n\n| 구성요소 | HA 방식 | 장애 시 영향 |\n|---|---|---|\n| kube-apiserver | 무상태 다중 + LB | 모든 변경·워치 중단 |\n| etcd | Raft 3·5대, 과반 쿼럼 | 쿼럼 상실 시 쓰기 불가 |\n| scheduler·controller-manager | 다중 + Lease 리더 선출 | 새 스케줄·조정 중단 |\n| 워크로드 | 레플리카·분산·PDB | 축출·업그레이드 중 용량 저하 |\n\n### 실행 1 — etcd 스냅숏 백업과 검증(읽기 전용)\n~~~sh\nE=\"kubectl -n kube-system exec etcd-kc-control-plane --\"\nC=\"--cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key\"\n$E etcdctl $C member list -w json | jq '.members | length' | sed 's/^/멤버 수 /'   # → 멤버 수 1\nrev0=$($E etcdctl $C endpoint status -w json | jq '.[0].Status.header.revision')\nF=/var/lib/etcd/$TID-snap.db           # etcd 파드의 hostPath 마운트(쓰기 가능한지 실행으로 확인)\nif $E etcdctl $C snapshot save $F >/dev/null 2>&1; then\n  $E etcdutl snapshot status $F -w json > st.json\n  jq -r '.version' st.json             # → 3.7.0\n  [ \"$(jq '.revision' st.json)\" -ge \"$rev0\" ] && echo \"스냅숏 revision ≥ 저장 전 revision\"   # → 스냅숏 revision ≥ 저장 전 revision\n  docker exec kc-control-plane rm -f $F $F.part\n  docker exec kc-control-plane test ! -e $F && echo \"임시 스냅숏 삭제됨\"   # → 임시 스냅숏 삭제됨\nelse\n  echo \"쓰기 불가 — 원리만: Maintenance.Snapshot 스트림을 파일로\"\nfi\n~~~\n- 이 실습 클러스터는 멤버 1개라 쿼럼 1, 장애 허용 0입니다.\n\n(이 환경에서는 실행하지 않음: etcd 복구는 공유 클러스터의 상태를 되돌리는 쓰기 작업)\n~~~sh-norun\n# kube-apiserver를 모두 내린 뒤, 멤버마다 새 데이터 디렉터리로 복원\netcdutl snapshot restore snap.db --data-dir /var/lib/etcd-restore --name kc-control-plane \\\n  --initial-cluster kc-control-plane=https://<IP>:2380 --initial-advertise-peer-urls https://<IP>:2380 \\\n  --bump-revision 1000000000 --mark-compacted   # revision을 앞으로 밀어 워치 캐시 역행 방지\n# etcd 매니페스트 hostPath를 바꾸고 etcd → API 서버 순으로 기동\n~~~\n\n### 실행 2 — PDB와 준비 안 된 파드 축출 정책\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\ncat > sick.yaml <<'Y'\napiVersion: apps/v1\nkind: Deployment\nmetadata: {name: sick}\nspec:\n  replicas: 2\n  selector: {matchLabels: {app: sick}}\n  template:\n    metadata: {labels: {app: sick}}\n    spec:\n      terminationGracePeriodSeconds: 0\n      containers: [{name: c, image: nginx:1.29-alpine, imagePullPolicy: IfNotPresent, readinessProbe: {exec: {command: [\"false\"]}, periodSeconds: 2}, resources: {requests: {cpu: 10m, memory: 16Mi}}}]\n---\napiVersion: policy/v1\nkind: PodDisruptionBudget\nmetadata: {name: sick}\nspec: {minAvailable: 1, selector: {matchLabels: {app: sick}}}\nY\nkubectl -n $TID apply -f sick.yaml >/dev/null\nkubectl -n $TID wait --for=jsonpath='{.status.phase}'=Running pod -l app=sick --timeout=180s >/dev/null\nfor i in $(seq 60); do [ \"$(kubectl -n $TID get pdb sick -o jsonpath='{.status.expectedPods}')\" = 2 ] && break; sleep 1; done\nkubectl -n $TID get pdb sick -o json | jq -c '.status | {currentHealthy, desiredHealthy, disruptionsAllowed}'\n# → {\"currentHealthy\":0,\"desiredHealthy\":1,\"disruptionsAllowed\":0}\np=$(kubectl -n $TID get pod -l app=sick -o jsonpath='{.items[0].metadata.name}')\nevict() { printf '{\"apiVersion\":\"policy/v1\",\"kind\":\"Eviction\",\"metadata\":{\"name\":\"%s\"}}' \"$p\" > ev.json\n  if kubectl create --raw /api/v1/namespaces/$TID/pods/$p/eviction -f ev.json >/dev/null 2>err.txt; then echo \"축출 허용\"; else grep -o \"Cannot evict pod as it would violate the pod's disruption budget\" err.txt; fi; }\nevict      # → Cannot evict pod as it would violate the pod's disruption budget\nkubectl -n $TID patch pdb sick --type=merge -p '{\"spec\":{\"unhealthyPodEvictionPolicy\":\"AlwaysAllow\"}}' >/dev/null\nevict      # → 축출 허용\n~~~\n- 미지정(IfHealthyBudget 동작)이면 **망가진 앱이 drain을 막고**, AlwaysAllow면 준비 안 된 파드는 바로 축출됩니다.\n\n### 실행 3 — PDB는 롤링 업데이트를 막지 않는다\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\ncat > web.yaml <<'Y'\napiVersion: apps/v1\nkind: Deployment\nmetadata: {name: web}\nspec:\n  replicas: 3\n  minReadySeconds: 2\n  strategy: {rollingUpdate: {maxSurge: 0, maxUnavailable: 1}}\n  selector: {matchLabels: {app: web}}\n  template:\n    metadata: {labels: {app: web}}\n    spec:\n      terminationGracePeriodSeconds: 5\n      containers:\n      - {name: web, image: nginx:1.29-alpine, imagePullPolicy: IfNotPresent, env: [{name: VER, value: \"1\"}], readinessProbe: {httpGet: {path: /, port: 80}, initialDelaySeconds: 3, periodSeconds: 1}, lifecycle: {preStop: {sleep: {seconds: 2}}}, resources: {requests: {cpu: 10m, memory: 16Mi}}}\n---\napiVersion: policy/v1\nkind: PodDisruptionBudget\nmetadata: {name: web}\nspec: {minAvailable: 3, selector: {matchLabels: {app: web}}}\nY\nkubectl -n $TID apply -f web.yaml >/dev/null && kubectl -n $TID rollout status deploy/web --timeout=180s >/dev/null\nfor i in $(seq 60); do [ \"$(kubectl -n $TID get pdb web -o jsonpath='{.status.currentHealthy}')\" = 3 ] && break; sleep 1; done\necho \"disruptionsAllowed=$(kubectl -n $TID get pdb web -o jsonpath='{.status.disruptionsAllowed}')\"   # → disruptionsAllowed=0\nroll() { kubectl -n $TID set env deploy/web VER=$1 >/dev/null; min=3\n  while true; do j=$(kubectl -n $TID get deploy web -o json); a=$(jq '.status.availableReplicas // 0' <<<\"$j\"); [ \"$a\" -lt \"$min\" ] && min=$a\n    jq -e '.status as $s | $s.updatedReplicas==3 and $s.availableReplicas==3 and $s.replicas==3 and $s.observedGeneration==.metadata.generation' <<<\"$j\" >/dev/null && break; sleep 0.2; done\n  echo \"$2: 최소 가용 $min\"; }\nroll 2 \"maxUnavailable=1\"              # → maxUnavailable=1: 최소 가용 2\nkubectl -n $TID patch deploy web --type=merge -p '{\"spec\":{\"strategy\":{\"rollingUpdate\":{\"maxSurge\":1,\"maxUnavailable\":0}}}}' >/dev/null\nroll 3 \"maxSurge=1,maxUnavailable=0\"   # → maxSurge=1,maxUnavailable=0: 최소 가용 3\n~~~\n\n### 실행 4 — 쿼럼 가용성과 오류 예산 계산\n~~~python\nfrom math import comb\ndef k_of_n(p, n, k):                   # n대 중 k대 이상 생존 확률\n    return sum(comb(n, i) * p**i * (1 - p)**(n - i) for i in range(k, n + 1))\np = 0.99                                # 멤버 가용성(가상의 값)\nfor n in (1, 3, 4, 5):\n    q = n // 2 + 1\n    print(f\"etcd {n}대: 쿼럼 {q}, 장애 허용 {n - q}, 가용성 {k_of_n(p, n, q):.6f}\")\nslo, days = 0.999, 30\nbudget = (1 - slo) * days * 24 * 60\nprint(f\"SLO {slo:.1%} → 30일 오류 예산 {budget:.1f}분\")\nburn = 14.4                             # 예산 소진 속도 배수\nprint(f\"소진 속도 {burn} → {days / burn:.1f}일이면 예산 소진\")\n# → etcd 1대 0.990000 / 3대 0.999702 / 4대 0.999408 / 5대 0.999990, 43.2분, 2.1일\n~~~\n\n## 2. 장애 도메인과 분산\n- topologySpreadConstraints(zone, maxSkew 1)·안티어피니티로 존·노드에 흩고 PDB로 동시 축출 수를 제한합니다(상세는 스케줄링 제약 노트).\n- 종료 순서: 파드 삭제 → 엔드포인트 제거 전파 ∥ preStop → SIGTERM → 유예 시간 → SIGKILL. preStop sleep 액션은 셸 없는 이미지에도 됩니다.\n\n## 3. 업그레이드·카오스·SLO\n| 전략 | 장점 | 한계 |\n|---|---|---|\n| 인플레이스(컨트롤 플레인 → 노드 drain) | 비용 적음, 상태 그대로 | 되돌리기 어려움, 한 마이너씩 |\n| 노드 교체(새 노드 그룹으로 이동) | 노드 OS·설정까지 갱신 | PDB·용량 계획 필요 |\n| 블루그린 클러스터 | 즉시 되돌림, 여러 마이너 건너뜀 | 상태 데이터 이전, 이중 비용 |\n- 카오스: Chaos Mesh·LitmusChaos(CNCF 인큐베이팅)로 파드 삭제·지연·노드 장애를 주입해 PDB·재시도·타임아웃을 검증합니다.\n- SLO: SLI(성공률·지연) → SLO(99.9%) → 오류 예산(30일 43.2분) → 소진 속도 경보. 예산이 바닥나면 변경을 멈춥니다.\n\n## 4. 실무 연결·최신 동향\n- 장애 사례: ① etcd 3대 중 2대가 한 존 → 존 장애로 쿼럼 상실 ② 암호화 키 없이 백업만 있어 Secret 복구 불가 ③ PDB minAvailable = replicas로 drain 영구 차단 ④ preStop 없는 롤링 → 502 급증.\n- 플랫폼 팀 관점: 복구 리허설로 검증된 것만 백업입니다. Velero류 리소스·볼륨 백업과 etcd 스냅숏을 구분해 RPO·RTO를 정하세요.\n- 동향: Eviction Request API(이 클러스터 ALPHA·꺼짐), etcd v3.7·RangeStream(공식 블로그)의 대형 목록 읽기 최적화, 관리형 자동 업그레이드 채널.\n\n> 기술사 포인트: 가용성을 층별 표로 나누고 쿼럼 수식(⌊n/2⌋+1)·오류 예산 계산을 숫자로 보이며, \"PDB는 자발적 중단만 막는다\"와 \"복구 리허설로 검증된 백업\"을 견해의 축으로 쓰세요.",
 "sum": "가용성은 API 서버 다중화와 etcd 과반 쿼럼(3·5대), 존 분산, 레플리카·PDB·무중단 배포 조건(readiness·preStop·maxUnavailable 0), etcd 스냅숏 백업·복구, 업그레이드 전략의 곱입니다. PDB는 Eviction API를 쓰는 자발적 중단만 막고 롤링 업데이트는 막지 못하며, unhealthyPodEvictionPolicy: AlwaysAllow로 망가진 앱이 drain을 막는 문제를 피합니다. SLO와 오류 예산이 변경 속도의 기준입니다.",
 "essay": {
  "q": "쿠버네티스 기반 서비스의 가용성 확보에 대하여 다음을 설명하시오. 가. 컨트롤 플레인 HA와 etcd 쿼럼 설계 나. PodDisruptionBudget과 무중단 배포 조건, 그 한계 다. etcd 백업·복구와 클러스터 업그레이드 전략(인플레이스, 블루그린 클러스터) 및 카오스 엔지니어링·SLO를 통한 검증",
  "intro": "쿠버네티스 가용성은 컨트롤 플레인·노드·워크로드·데이터·변경 관리의 여러 층이 곱해져 결정되므로 층별로 단일 장애점을 제거해야 합니다.",
  "body": [
   "컨트롤 플레인 HA: 무상태 API 서버 다중화+LB, etcd Raft 쿼럼 ⌊n/2⌋+1(3대 1장애, 5대 2장애), 존 분산, Lease 리더 선출",
   "PDB: minAvailable·maxUnavailable, Eviction API 429, unhealthyPodEvictionPolicy(IfHealthyBudget·AlwaysAllow), 롤링 업데이트·비자발적 중단은 못 막음",
   "무중단 배포: readinessProbe, maxSurge·maxUnavailable 0, preStop sleep, 유예 시간, minReadySeconds, topologySpreadConstraints",
   "백업·업그레이드: etcdctl snapshot save·etcdutl status/restore(--bump-revision), 암호화 키 보관, 인플레이스 vs 블루그린 클러스터, Chaos Mesh·LitmusChaos, SLO·오류 예산"
  ],
  "concl": "가용성은 설정이 아니라 검증된 절차이므로, 복구 리허설과 카오스 실험, 오류 예산 기반 변경 통제를 정례화해야 한다고 봅니다.",
  "kw": [
   "etcd 쿼럼",
   "Raft",
   "PDB",
   "Eviction API",
   "unhealthyPodEvictionPolicy",
   "preStop",
   "snapshot",
   "블루그린 클러스터",
   "오류 예산"
  ]
 },
 "rel": [
  "ar-etcd",
  "ar-cluster-lifecycle",
  "ar-node-pressure"
 ]
}
);
