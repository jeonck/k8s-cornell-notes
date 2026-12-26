/* 쿠버네티스 코넬 노트 데이터 (ar4) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "ar-scheduling-constraints",
 "s": "ar",
 "area": "워크로드·스케줄링",
 "title": "스케줄링 제약: 어피니티·테인트·분산·선점",
 "kw": [
  "nodeSelector",
  "노드 어피니티",
  "파드 안티어피니티",
  "테인트·톨러레이션",
  "NoExecute",
  "topologySpreadConstraints",
  "PriorityClass",
  "선점(preemption)"
 ],
 "cues": [
  [
   "nodeSelector와 노드 어피니티(required·preferred)는 어떻게 다르고, IgnoredDuringExecution은 무슨 뜻인가?",
   "① nodeSelector는 레이블 등치 AND만 되는 필수 조건, nodeAffinity는 In·NotIn·Exists·DoesNotExist·Gt·Lt 연산자와 nodeSelectorTerms 간 OR를 지원한다. ② required는 Filter(못 맞추면 Pending), preferred는 weight(1~100)를 곱해 Score에 더하는 선호다. ③ IgnoredDuringExecution은 스케줄 시점에만 평가하고, 이미 실행 중인 파드는 노드 레이블이 바뀌어도 쫓아내지 않는다는 뜻이다."
  ],
  [
   "테인트 effect 3종(NoSchedule·PreferNoSchedule·NoExecute)의 차이와 tolerationSeconds의 역할은?",
   "NoSchedule은 새 파드 배치만 막고(Filter), PreferNoSchedule은 감점만 하며(Score), NoExecute는 배치를 막을 뿐 아니라 톨러레이션 없는 실행 중 파드를 축출한다. NoExecute 톨러레이션에 tolerationSeconds를 주면 그 시간 뒤 축출된다. DefaultTolerationSeconds 어드미션이 모든 파드에 not-ready·unreachable NoExecute 300초 톨러레이션을 넣어, 노드 장애 후 약 5분 뒤 재배치가 시작된다."
  ],
  [
   "required 파드 안티어피니티(topologyKey: kubernetes.io/hostname)의 한계와 대안은?",
   "① 레플리카 수가 적격 노드 수를 넘으면 초과분이 영원히 Pending이 된다(FailedScheduling: didn't match pod anti-affinity rules). ② 모든 기존 파드와 노드 쌍을 검사하므로 대규모 클러스터에서 스케줄링 비용이 크다. ③ 대안은 topologySpreadConstraints(maxSkew로 균등 분산, ScheduleAnyway로 완화)이며, 강한 격리가 필요할 때만 required를 쓴다."
  ],
  [
   "topologySpreadConstraints에서 skew는 어떻게 계산하며 주요 필드의 기본값은?",
   "skew = 해당 도메인의 일치 파드 수 − 전체 적격 도메인 중 최솟값이고, 배치 후 skew ≤ maxSkew여야 한다. whenUnsatisfiable 기본은 DoNotSchedule(필터), ScheduleAnyway는 점수만 반영한다. minDomains를 생략하면 1로 동작하고, nodeAffinityPolicy 기본 Honor(노드 어피니티 밖 노드는 도메인 계산 제외), nodeTaintsPolicy 기본 Ignore(테인트 노드도 계산 포함)다."
  ],
  [
   "선점(preemption)은 어떤 순서로 동작하며 PDB는 지켜지는가?",
   "① 높은 우선순위 파드가 Filter에서 실패하면 PostFilter의 DefaultPreemption이 노드별로 낮은 우선순위 파드를 제거했을 때 들어갈 수 있는지 시뮬레이션한다. ② PDB 위반이 적고, 희생자 최고 우선순위가 낮고, 희생자 수가 적은 노드를 고른 뒤 희생자를 삭제(그레이스풀 종료)하고 nominatedNodeName을 기록한다. ③ PDB는 최선 노력일 뿐 위반될 수 있고, preemptionPolicy: Never 클래스는 큐에서 앞설 뿐 남을 선점하지 않는다."
  ],
  [
   "GPU 전용 노드 풀을 만들 때 테인트와 노드 어피니티를 함께 써야 하는 이유는?",
   "테인트는 노드가 파드를 밀어내는 장치라 톨러레이션 없는 일반 파드를 막지만, 톨러레이션은 허가일 뿐 GPU 파드를 그 노드로 끌어당기지 않는다. 노드 어피니티(또는 nodeSelector)는 파드가 노드를 고르는 장치라 GPU 파드를 그 풀에 묶지만 다른 파드를 막지 못한다. 그래서 테인트(배제) + 어피니티(유인)를 쌍으로 걸어야 전용 풀이 완성된다."
  ]
 ],
 "notes": "## 1. 개념\n- 스케줄링 제약은 파드 명세로 스케줄러의 Filter(필수)·Score(선호)·PostFilter(선점)에 조건을 넣는 선언이다. 방향이 넷: **파드가 노드를 고름**(nodeSelector·노드 어피니티), **노드가 파드를 밀어냄**(테인트), **파드끼리의 관계**(파드 (안티)어피니티·토폴로지 분산), **순서**(PriorityClass·선점).\n- 평가는 스케줄 시점만(IgnoredDuringExecution), 예외는 NoExecute 테인트(taint-eviction-controller가 축출).\n\n## 2. 구성과 원리 — 제약 → 스케줄러 플러그인\n| 제약 | 플러그인 | 확장 지점 | FailedScheduling 문구 |\n|---|---|---|---|\n| nodeSelector·nodeAffinity | NodeAffinity | PreFilter·Filter·Score | didn't match Pod's node affinity/selector |\n| 테인트·톨러레이션 | TaintToleration | Filter·PreScore·Score | had untolerated taint(s) |\n| 파드 (안티)어피니티 | InterPodAffinity | PreFilter·Filter·PreScore·Score | didn't match pod anti-affinity rules |\n| 토폴로지 분산 | PodTopologySpread | PreFilter·Filter·PreScore·Score | didn't match pod topology spread constraints |\n| 우선순위 | PrioritySort·DefaultPreemption | QueueSort·PostFilter | preemption: ... victims |\n\n~~~text\nactiveQ(우선순위 순) → PreFilter → Filter ─┬ 적격 有 → Score → Bind\n                                           └ 0개 → PostFilter(선점) → 희생자 삭제·nominatedNodeName\n~~~\n- 분산: skew = 도메인 일치 파드 수 − 적격 도메인 최솟값 ≤ maxSkew. 제약이 없으면 시스템 기본(hostname 3·zone 5, ScheduleAnyway).\n- v1.37 메트릭: nodeAffinityPolicy·nodeTaintsPolicy GA(기본 Honor·Ignore), 분산 matchLabelKeys BETA, 테인트 Gt·Lt 연산자 ALPHA·꺼짐.\n\n## 3. 비교표\n| 수단 | 방향 | 강제성 | 실행 중 재평가 | 대표 용도 |\n|---|---|---|---|---|\n| nodeSelector | 파드→노드 | 필수(등치 AND) | 없음 | OS·아키텍처 |\n| nodeAffinity | 파드→노드 | 필수/선호 weight, 연산자 | 없음 | 존·인스턴스 유형 |\n| 테인트 | 노드→파드 | 3 effect | NoExecute만 | 전용·장애 노드 |\n| (안티)어피니티 | 파드↔파드 | 필수/선호 | 없음 | 동거·소수 분리 |\n| 토폴로지 분산 | 파드↔도메인 | maxSkew | 없음(descheduler) | 존 균등 분산 |\n| PriorityClass | 순서 | 선점 | 선점 시 축출 | 핵심 워크로드 |\n\n## 4. 실행 — 테인트·분산·선점 관찰\n~~~sh\nkload alpine:3.21\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl get node kc-control-plane -o jsonpath='{.spec.taints[0].key}:{.spec.taints[0].effect}{\"\\n\"}'  # → node-role.kubernetes.io/control-plane:NoSchedule\npod(){ kubectl -n $TID run $1 --image=alpine:3.21 --restart=Never --overrides='{\"spec\":{\"terminationGracePeriodSeconds\":0,\n \"nodeSelector\":{\"node-role.kubernetes.io/control-plane\":\"\"},\"tolerations\":'\"$2\"'}}' -- sleep 3600 >/dev/null; }\npod no-tol '[]'\npod tol '[{\"key\":\"node-role.kubernetes.io/control-plane\",\"operator\":\"Exists\",\"effect\":\"NoSchedule\"}]'\nkubectl -n $TID wait --for=condition=Ready pod/tol --timeout=180s >/dev/null\nkubectl -n $TID get pod tol -o jsonpath='{.spec.nodeName}{\"\\n\"}'            # → kc-control-plane\nfor i in $(seq 30); do m=$(kubectl -n $TID get events --field-selector involvedObject.name=no-tol,reason=FailedScheduling -o jsonpath='{.items[0].message}'); [ -n \"$m\" ] && break; sleep 1; done\necho \"$m\" | grep -o '^0/3 nodes are available: 1 node(s) had untolerated taint(s)'  # → 0/3 nodes are available: 1 node(s) had untolerated taint(s)\nkubectl -n $TID get pod tol -o json | jq -r '.spec.tolerations[]|select(.effect==\"NoExecute\")|\"\\(.key) \\(.tolerationSeconds)s\"'\n# → node.kubernetes.io/not-ready 300s\n# → node.kubernetes.io/unreachable 300s\n~~~\n\n~~~sh\nkload alpine:3.21\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nK=$TID/zone; kubectl label node kc-worker $K=a >/dev/null; kubectl label node kc-worker2 $K=b >/dev/null\ndep(){ cat <<Y | kubectl -n $TID apply -f - >/dev/null\napiVersion: apps/v1\nkind: Deployment\nmetadata: {name: $1}\nspec:\n  replicas: $2\n  selector: {matchLabels: {app: $1}}\n  template:\n    metadata: {labels: {app: $1}}\n    spec:\n      terminationGracePeriodSeconds: 0\n      $3\n      containers: [{name: c, image: alpine:3.21, command: [sleep, \"3600\"], resources: {requests: {cpu: 10m, memory: 16Mi}}}]\nY\n}\ndep anti 3 'affinity: {podAntiAffinity: {requiredDuringSchedulingIgnoredDuringExecution: [{labelSelector: {matchLabels: {app: anti}}, topologyKey: kubernetes.io/hostname}]}}'\ndep spread 4 \"topologySpreadConstraints: [{maxSkew: 1, topologyKey: $K, whenUnsatisfiable: DoNotSchedule, labelSelector: {matchLabels: {app: spread}}}]\"\nkubectl -n $TID rollout status deploy/spread --timeout=180s >/dev/null\nfor i in $(seq 90); do [ \"$(kubectl -n $TID get deploy anti -o jsonpath='{.status.readyReplicas}')\" = 2 ] && break; sleep 2; done\nkubectl -n $TID get pods -l app=anti --field-selector=status.phase=Running -o jsonpath='{.items[*].spec.nodeName}' | tr ' ' '\\n' | sort | xargs  # → kc-worker kc-worker2\nP=$(kubectl -n $TID get pods -l app=anti --field-selector=status.phase=Pending -o jsonpath='{.items[0].metadata.name}')\nfor i in $(seq 30); do m=$(kubectl -n $TID get events --field-selector involvedObject.name=$P,reason=FailedScheduling -o jsonpath='{.items[0].message}'); [ -n \"$m\" ] && break; sleep 1; done\necho \"$m\" | grep -o \"2 node(s) didn't match pod anti-affinity rules\"   # → 2 node(s) didn't match pod anti-affinity rules\nfor z in a b; do n=$(kubectl get node -l $K=$z -o jsonpath='{.items[0].metadata.name}')\n  echo \"zone=$z spread=$(kubectl -n $TID get pods -l app=spread --field-selector spec.nodeName=$n --no-headers | wc -l)\"; done\n# → zone=a spread=2\n# → zone=b spread=2\nkubectl label node kc-worker kc-worker2 $K- >/dev/null\n~~~\n\n~~~sh\nkload alpine:3.21\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nR=$TID.example.com/slot; E=${R/\\//~1}     # kc-worker에만 확장 자원 1개 광고(끝나면 제거)\nkubectl patch node kc-worker --subresource=status --type=json -p '[{\"op\":\"add\",\"path\":\"/status/capacity/'$E'\",\"value\":\"1\"}]' >/dev/null\nfor i in $(seq 30); do [ \"$(kubectl get node kc-worker -o json | jq -r --arg r $R '.status.allocatable[$r]//\"\"')\" = 1 ] && break; sleep 1; done\nkubectl create priorityclass $TID-low --value=1000 --preemption-policy=Never >/dev/null\nkubectl create priorityclass $TID-high --value=100000 >/dev/null\nmk(){ kubectl -n $TID run $1 --image=alpine:3.21 --restart=Never --overrides='{\"spec\":{\"priorityClassName\":\"'$TID-$1'\",\"terminationGracePeriodSeconds\":0,\n \"containers\":[{\"name\":\"c\",\"image\":\"alpine:3.21\",\"command\":[\"sleep\",\"3600\"],\"resources\":{\"requests\":{\"cpu\":\"10m\",\"'$R'\":\"1\"},\"limits\":{\"'$R'\":\"1\"}}}]}}' >/dev/null\n kubectl -n $TID wait --for=condition=Ready pod/$1 --timeout=180s >/dev/null; }\nmk low; mk high\nkubectl -n $TID get pod high -o jsonpath='high: priority={.spec.priority} node={.spec.nodeName}{\"\\n\"}'  # → high: priority=100000 node=kc-worker\nkubectl -n $TID get events --field-selector involvedObject.name=high,reason=FailedScheduling -o jsonpath='{.items[0].message}' | grep -o 'preempting 1 victims'  # → preempting 1 victims\nkubectl -n $TID get events --field-selector involvedObject.name=low,reason=Preempted -o jsonpath='{.items[0].reason}{\"\\n\"}'  # → Preempted\nkubectl -n $TID get pod low >/dev/null 2>&1 || echo \"low 파드 삭제됨\"     # → low 파드 삭제됨\nkubectl patch node kc-worker --subresource=status --type=json -p '[{\"op\":\"remove\",\"path\":\"/status/capacity/'$E'\"}]' >/dev/null\n~~~\n- 톨러레이션은 **허가**일 뿐이라 nodeSelector로 끌어당겨야 한다.\n\n## 5. 실무 연결·최신 동향\n- 존 장애 대비 표준은 **zone 분산 + PDB**. 롤링 중 리비전이 섞여 skew가 왜곡되면 matchLabelKeys: [pod-template-hash], 증설 후 쏠림은 descheduler.\n- 선점 남용은 연쇄 축출을 부른다. system-*-critical(20억대)은 예약, 비핵심은 preemptionPolicy: Never. v1.37은 SchedulerAsyncPreemption BETA·켜짐(희생자 삭제 비동기화).\n- InterPodAffinity는 비용이 커 대규모에선 percentageOfNodesToScore 튜닝 대상. 재배치 속도는 tolerationSeconds로 조정.\n\n> 기술사 포인트: \"밀어내기(테인트)·끌어당기기(어피니티)·관계(분산)·순서(선점)\" 4축 표 + 플러그인·확장 지점 매핑 + FailedScheduling 문구로 진단하는 절차를 쓰면 구현 수준 답안이 된다.",
 "sum": "스케줄링 제약은 스케줄러 플러그인(NodeAffinity·TaintToleration·InterPodAffinity·PodTopologySpread)의 Filter·Score 조건과 DefaultPreemption(PostFilter)으로 구현된다. 테인트는 밀어내고 어피니티는 끌어당기므로 전용 노드는 둘을 함께 쓰며, 복제본 분산은 required 안티어피니티보다 maxSkew 기반 토폴로지 분산 + PDB가 확장성이 좋다. 우선순위·선점은 핵심 워크로드를 보장하지만 PDB는 최선 노력이라 남용하면 연쇄 축출을 부른다.",
 "essay": {
  "q": "멀티 존 쿠버네티스 클러스터에서 고가용성 웹 서비스와 GPU 학습 작업을 함께 운영하려 한다. 가. 노드 어피니티·테인트/톨러레이션·파드 안티어피니티·토폴로지 분산의 동작 원리를 스케줄러 프레임워크 확장 지점과 연계해 설명하고 비교하시오. 나. 존 장애 대비 배치 설계와 GPU 전용 노드 풀 설계를 제시하시오. 다. PriorityClass와 선점의 동작 및 운영상 위험과 완화책을 논하시오.",
  "intro": "스케줄링 제약은 파드 명세로 스케줄러의 Filter·Score·PostFilter에 조건을 주입하는 선언적 배치 정책이며, 방향(유인·배제·관계·순서)이 다르다.",
  "body": [
   "NodeAffinity·TaintToleration·InterPodAffinity·PodTopologySpread 플러그인의 PreFilter·Filter·Score 동작, required/preferred, IgnoredDuringExecution, NoExecute 예외 비교표",
   "존 장애 대비: zone topologySpreadConstraints(maxSkew 1, matchLabelKeys pod-template-hash) + PDB + 시스템 기본 분산, 안티어피니티 required의 Pending·비용 한계",
   "GPU 풀: 테인트(배제)+노드 어피니티(유인)+확장 자원 requests, tolerationSeconds로 장애 축출 시간 조정",
   "우선순위·선점: PrioritySort, DefaultPreemption 희생자 선택(PDB 최선 노력·nominatedNodeName), preemptionPolicy Never, 선점 폭풍 위험과 쿼터·클래스 거버넌스"
  ],
  "concl": "배치 정책은 \"필수는 최소, 선호는 가중치\"로 설계하고 분산·PDB·우선순위를 플랫폼 표준 템플릿으로 강제해야 장애 도메인과 비용을 함께 통제할 수 있다.",
  "kw": [
   "NodeAffinity",
   "TaintToleration",
   "NoExecute",
   "tolerationSeconds",
   "maxSkew",
   "PodTopologySpread",
   "PostFilter",
   "PriorityClass",
   "PDB"
  ]
 },
 "rel": [
  "ar-scheduler",
  "ar-node-pressure",
  "op-reliability"
 ]
},
{
 "id": "ar-kubelet",
 "s": "ar",
 "area": "노드·런타임",
 "title": "kubelet과 노드 에이전트",
 "kw": [
  "syncLoop",
  "PLEG",
  "노드 Lease",
  "정적 파드",
  "KubeletConfiguration",
  "cgroup 계층(kubepods)",
  "kubelet API(10250)",
  "프로브"
 ],
 "cues": [
  [
   "kubelet의 파드 동기화 루프는 어떤 입력을 받아 어떤 순서로 파드를 실제 상태로 맞추는가?",
   "① 입력원은 API 서버 watch(spec.nodeName이 자기인 파드), staticPodPath의 매니페스트 파일, (선택) HTTP URL이며 podConfig가 병합한다. ② syncLoop가 설정 변경·PLEG 이벤트·1초 sync 틱·2초 housekeeping·프로브 결과를 받아 파드별 podWorker에 SyncPod를 맡긴다. ③ SyncPod는 노드 어드미션 → cgroup 생성 → 볼륨 마운트 대기 → CRI RunPodSandbox(CNI) → 이미지 pull → 컨테이너 생성·시작 → status 매니저로 API 보고 순으로 진행한다."
  ],
  [
   "PLEG는 무엇이며 \"PLEG is not healthy\"는 어떤 상황에서 나오는가?",
   "PLEG(Pod Lifecycle Event Generator)는 런타임의 컨테이너 상태를 주기적으로(기본 1초) relist해 이전 상태와 비교, 시작·종료 같은 이벤트를 syncLoop에 넣는 구성요소다. relist가 3분 넘게 끝나지 않으면 PLEG 비정상으로 노드 Ready가 False가 되며, 주원인은 런타임 응답 지연(컨테이너 과다·디스크 I/O·shim 행)이다. Evented PLEG는 CRI 이벤트 스트림으로 폴링을 줄이는 기능인데 이 클러스터(v1.37)에서 ALPHA·꺼짐이다."
  ],
  [
   "노드 하트비트 두 가지와 노드 장애가 파드 축출로 이어지는 타임라인은?",
   "① 노드 Lease(kube-node-lease)는 기본 10초마다 renewTime을 갱신(leaseDurationSeconds 40)하는 가벼운 생존 신호, ② Node .status는 변화가 있거나 5분(nodeStatusReportFrequency)마다 올린다. ③ node-lifecycle 컨트롤러가 node-monitor-grace-period(문서 기본 50초) 동안 신호가 없으면 Ready를 Unknown으로 바꾸고 not-ready·unreachable NoExecute 테인트를 붙이며, 파드의 기본 톨러레이션 300초가 지나면 축출된다."
  ],
  [
   "정적 파드와 미러 파드의 관계와 운영상 주의점은?",
   "kubelet이 staticPodPath(kubeadm은 /etc/kubernetes/manifests)의 파일로 직접 띄우는 파드가 정적 파드이고, API 서버에는 읽기 전용 거울인 미러 파드가 생긴다(어노테이션 kubernetes.io/config.source=file·config.mirror, ownerReference는 Node). kubectl로 지워도 kubelet이 다시 만들고 수정은 반영되지 않으므로 파일을 고쳐야 한다. 컨트롤 플레인 부트스트랩(API 서버 없이 API 서버를 띄움)에 쓰인다."
  ],
  [
   "kubelet의 cgroup 계층은 QoS 등급별로 어떻게 구성되며 노드 할당 가능량과 어떻게 연결되는가?",
   "최상위 kubepods 아래에 burstable·besteffort 하위 그룹이 있고 Guaranteed 파드는 kubepods 바로 아래에 pod<uid> 그룹이 생긴다(systemd 드라이버면 kubepods-burstable-pod<uid>.slice 형식). enforceNodeAllocatable: pods이면 kubepods 메모리 한도가 노드 allocatable로 설정되어 파드 전체가 시스템 예약분을 침범하지 못한다. cgroupDriver는 런타임과 같아야 하며(이 클러스터는 KubeletCgroupDriverFromCRI GA로 CRI에서 받음), v1.35부터 failCgroupV1 기본 true라 cgroup v1 호스트에서는 kubelet이 시작을 거부한다."
  ],
  [
   "kubelet API(10250)의 인증·인가 구조와 위험 권한은?",
   "10250은 HTTPS로 exec·attach·logs·configz·pods 등을 제공하며, anonymous는 꺼야 하고(이 클러스터 false → 401), webhook 인증은 TokenReview, webhook 인가는 SubjectAccessReview로 nodes/proxy 등 서브리소스 권한을 API 서버에 묻는다. nodes/proxy 권한은 사실상 그 노드 모든 파드 exec가 가능한 위험 권한이다. KubeletFineGrainedAuthz(이 클러스터 GA)는 nodes/configz·nodes/healthz·nodes/pods 같은 세분 서브리소스를 먼저 확인해 모니터링 도구에 nodes/proxy를 주지 않아도 되게 한다."
  ]
 ],
 "notes": "## 1. 개념\n- kubelet은 노드마다 도는 조정 루프로, **자기 노드에 바인딩된 PodSpec**을 CRI(런타임)·CNI(네트워크)·CSI(볼륨) 호출로 실제 상태로 만들고 결과를 Pod status·Node status·Lease로 보고한다. Deployment 같은 상위 객체는 모르고 파드만 안다.\n\n## 2. 구성과 원리\n~~~text\n[API watch: spec.nodeName=나] [staticPodPath 파일] → podConfig 병합\n  → syncLoop ← configCh · PLEG 이벤트(relist 1s) · syncCh(1s) · housekeeping(2s) · 프로브 결과\n  → podWorkers(파드별) → SyncPod: 어드미션 → cgroup → 볼륨 대기 → CRI RunPodSandbox(+CNI)\n                         → PullImage → Create/StartContainer → status 매니저 → API patch\n~~~\n| 하위 관리자 | 역할 | 장애 지점 |\n|---|---|---|\n| PLEG | 런타임 상태 relist → 이벤트 | relist 3분 초과 → PLEG not healthy → NotReady |\n| 프로브 매니저 | startup·liveness·readiness 실행(exec는 CRI ExecSync) | 무거운 exec 프로브 → 런타임 부하 |\n| 상태 매니저 | Pod status patch | API 서버 지연 시 상태 늦음 |\n| 볼륨 매니저 | attach 대기·마운트·projected 갱신 | CSI 행 → ContainerCreating |\n| 축출 매니저 | memory·nodefs·imagefs·pid 신호 | 상세는 노드 압박 노트 |\n| 이미지 매니저 | pull·GC(High/Low 임계) | 디스크 고갈 |\n| Lease 컨트롤러 | 10초마다 renewTime | 갱신 실패 시 지수 백오프(200ms~7s) |\n\n| KubeletConfiguration | 이 클러스터 값 | 의미·기본 |\n|---|---|---|\n| cgroupDriver | systemd | 런타임과 일치 필수(KubeletCgroupDriverFromCRI GA) |\n| maxPods | 110 | 노드당 파드 상한(IP 블록 크기와 함께 설계) |\n| evictionHard | 0%(kind가 끔) | 기본 memory.available<100Mi, nodefs<10%, imagefs<15% |\n| failCgroupV1 | false | v1.35부터 기본 true → cgroup v1 호스트 시작 거부 |\n| nodeStatusReportFrequency | 5m0s | 변화 없을 때 status 보고 주기 |\n\n## 3. 실행 — 설정·하트비트·cgroup·프로브\n~~~sh\nkubectl get --raw /api/v1/nodes/kc-worker/proxy/configz | jq -r '.kubeletconfig|\"cgroupDriver=\\(.cgroupDriver) maxPods=\\(.maxPods) failCgroupV1=\\(.failCgroupV1)\",\n  \"lease=\\(.nodeLeaseDurationSeconds)s statusUpdate=\\(.nodeStatusUpdateFrequency) statusReport=\\(.nodeStatusReportFrequency)\",\n  \"staticPodPath=\\(.staticPodPath) anonymous=\\(.authentication.anonymous.enabled) authz=\\(.authorization.mode)\"'\n# → cgroupDriver=systemd maxPods=110 failCgroupV1=false\n# → lease=40s statusUpdate=10s statusReport=5m0s\n# → staticPodPath=/etc/kubernetes/manifests anonymous=false authz=Webhook\nL(){ kubectl -n kube-node-lease get lease kc-worker -o jsonpath='{.spec.renewTime}'; }\nr1=$(L); for i in $(seq 25); do sleep 1; [ \"$(L)\" != \"$r1\" ] && break; done\n[ \"$(L)\" != \"$r1\" ] && echo \"Lease renewTime 갱신됨\"                   # → Lease renewTime 갱신됨\ndocker exec kc-control-plane ls /etc/kubernetes/manifests | xargs     # → etcd.yaml kube-apiserver.yaml kube-controller-manager.yaml kube-scheduler.yaml\nkubectl -n kube-system get pod kube-apiserver-kc-control-plane -o json | jq -r '\"source=\\(.metadata.annotations[\"kubernetes.io/config.source\"]) owner=\\(.metadata.ownerReferences[0].kind)\"'  # → source=file owner=Node\nIP=$(kubectl get node kc-worker -o jsonpath='{.status.addresses[?(@.type==\"InternalIP\")].address}')\ncurl -sk -o /dev/null -w 'anonymous :10250/pods → %{http_code}\\n' https://$IP:10250/pods   # → anonymous :10250/pods → 401\n~~~\n\n~~~sh\nkload alpine:3.21\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nrun(){ kubectl -n $TID run $1 --image=alpine:3.21 --restart=Never --overrides='{\"spec\":{\"terminationGracePeriodSeconds\":0,\"nodeSelector\":{\"kubernetes.io/hostname\":\"kc-worker\"},\n \"containers\":[{\"name\":\"c\",\"image\":\"alpine:3.21\",\"command\":[\"sleep\",\"3600\"],\"resources\":'\"$2\"'}]}}' >/dev/null; }\nrun g '{\"requests\":{\"cpu\":\"50m\",\"memory\":\"32Mi\"},\"limits\":{\"cpu\":\"50m\",\"memory\":\"32Mi\"}}'\nrun b '{\"requests\":{\"cpu\":\"20m\",\"memory\":\"16Mi\"},\"limits\":{\"memory\":\"64Mi\"}}'\nrun be '{}'\nkubectl -n $TID wait --for=condition=Ready pod/g pod/b pod/be --timeout=180s >/dev/null\nM=/sys/fs/cgroup/memory/kubelet.slice/kubelet-kubepods.slice      # cgroup v1(하이브리드) 호스트, systemd 드라이버\nfor p in g b be; do u=$(kubectl -n $TID get pod $p -o jsonpath='{.metadata.uid}' | tr - _); q=$(kubectl -n $TID get pod $p -o jsonpath='{.status.qosClass}')\n  d=$(docker exec kc-worker sh -c \"cd $M && ls -d kubelet-kubepods-pod$u.slice */*pod$u.slice 2>/dev/null; true\")\n  echo \"$q $(echo $d | sed \"s/$u/<uid>/\") limit=$(docker exec kc-worker cat $M/$d/memory.limit_in_bytes)\"; done\n# → Guaranteed kubelet-kubepods-pod<uid>.slice limit=33554432\n# → Burstable kubelet-kubepods-burstable.slice/kubelet-kubepods-burstable-pod<uid>.slice limit=67108864\n# → BestEffort kubelet-kubepods-besteffort.slice/kubelet-kubepods-besteffort-pod<uid>.slice limit=9223372036854771712\nu=$(kubectl -n $TID get pod g -o jsonpath='{.metadata.uid}' | tr - _); C=/sys/fs/cgroup/cpu/kubelet.slice/kubelet-kubepods.slice/kubelet-kubepods-pod$u.slice\necho \"Guaranteed cpu.shares=$(docker exec kc-worker cat $C/cpu.shares) cfs_quota=$(docker exec kc-worker cat $C/cpu.cfs_quota_us)\"  # → Guaranteed cpu.shares=51 cfs_quota=5000\nalloc=$(kubectl get node kc-worker -o jsonpath='{.status.allocatable.memory}'); lim=$(docker exec kc-worker cat $M/memory.limit_in_bytes)\n[ \"$lim\" = \"$(( ${alloc%Ki} * 1024 ))\" ] && echo \"kubepods 메모리 한도 = 노드 allocatable\"   # → kubepods 메모리 한도 = 노드 allocatable\n~~~\n\n~~~sh\nkload alpine:3.21\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\ncat <<Y | kubectl -n $TID apply -f - >/dev/null\napiVersion: v1\nkind: Pod\nmetadata: {name: live}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers:\n  - name: app\n    image: alpine:3.21\n    command: [sh, -c, \"touch /tmp/ok; sleep 4; rm /tmp/ok; sleep 3600\"]\n    resources: {requests: {cpu: 10m, memory: 16Mi}}\n    livenessProbe: {exec: {command: [cat, /tmp/ok]}, initialDelaySeconds: 1, periodSeconds: 2, failureThreshold: 2}\nY\nfor i in $(seq 60); do rc=$(kubectl -n $TID get pod live -o jsonpath='{.status.containerStatuses[0].restartCount}'); [ \"${rc:-0}\" -ge 1 ] && break; sleep 2; done\n[ \"${rc:-0}\" -ge 1 ] && echo \"restartCount ≥ 1\"                       # → restartCount ≥ 1\nkubectl -n $TID get pod live -o jsonpath='{.status.containerStatuses[0].lastState.terminated.exitCode}{\"\\n\"}'  # → 137\nkubectl -n $TID get events --field-selector involvedObject.name=live -o json | jq -r '.items[]|select(.reason==\"Unhealthy\" or .reason==\"Killing\")|.reason+\": \"+(.message|rtrimstr(\"\\n\"))' | sort -u\n# → Killing: Container app failed liveness probe, will be restarted\n# → Unhealthy: Liveness probe failed: cat: can't open '/tmp/ok': No such file or directory\n~~~\n- Guaranteed는 kubepods 직속, cpu 50m → shares 51(50×1024÷1000)·quota 5000µs/100ms. liveness 실패 → kubelet이 컨테이너를 죽이고(SIGKILL 137) restartPolicy에 따라 재시작, 반복되면 CrashLoopBackOff.\n\n## 4. 실무 연결·최신 동향\n- 노드 NotReady 진단 순서: Lease 갱신 여부 → kubelet 로그(PLEG·런타임 타임아웃) → crictl로 런타임 응답 → 디스크·inode. 대규모 클러스터에서 Lease 분리(v1.17 GA)가 etcd 쓰기 부하를 크게 줄였다.\n- 이 실습 호스트는 cgroup v1이라 failCgroupV1: false로 띄웠고, containerd도 상태 경고로 \"cgroup v1 지원은 v2.2부터 사용 중단, 늦어도 2029년 5월 제거\"를 낸다(crictl info). 플랫폼 팀은 노드 OS를 cgroup v2로 옮기는 것이 선결 과제다.\n- 보안: 10250 익명 접근·read-only 포트(10255) 차단, nodes/proxy는 사실상 노드 장악 권한이라 모니터링 계정에서 빼고 세분 서브리소스(KubeletFineGrainedAuthz) 사용. kubelet 설정 드리프트는 configz로 점검.\n\n> 기술사 포인트: \"입력원 → syncLoop → podWorker → SyncPod → CRI\" 흐름도와 하트비트 타임라인(10s 갱신 → 50s Unknown → 테인트 → 300s 축출) 표를 그리면 kubelet 문항의 뼈대가 된다.",
 "sum": "kubelet은 자기 노드에 바인딩된 PodSpec을 syncLoop·podWorker·SyncPod로 조정해 CRI·CNI·CSI를 호출하고, PLEG로 런타임 상태 변화를 감지하며 Lease(10초)와 status로 생존을 보고한다. QoS별 kubepods cgroup 계층과 enforceNodeAllocatable로 파드 자원을 격리하고, 정적 파드로 컨트롤 플레인을 부트스트랩한다. 10250 API는 webhook 인증·인가로 보호해야 하며 nodes/proxy는 위험 권한이다.",
 "essay": {
  "q": "kubelet은 쿠버네티스 노드의 핵심 에이전트이다. 가. kubelet의 파드 동기화 루프(입력원·syncLoop·PLEG·SyncPod)와 CRI 호출 순서를 구조도로 설명하시오. 나. 노드 하트비트(Lease·status)와 노드 장애 시 파드 축출까지의 타임라인을 설명하시오. 다. QoS cgroup 계층과 kubelet API 보안 관점의 운영 점검 항목을 제시하시오.",
  "intro": "kubelet은 API 서버의 원하는 상태(PodSpec)를 노드의 실제 상태로 맞추는 노드 단위 조정 루프이자 노드 상태 보고자다.",
  "body": [
   "입력원(watch·staticPodPath) → podConfig → syncLoop(configCh·PLEG·syncCh·housekeeping·프로브) → podWorker → SyncPod → RunPodSandbox·PullImage·Create/StartContainer",
   "PLEG relist와 not healthy, Evented PLEG(알파), 정적 파드·미러 파드",
   "하트비트: Lease 10s/40s, status 5m, node-monitor-grace-period 50s → Unknown → not-ready·unreachable NoExecute 테인트 → 톨러레이션 300s 후 축출",
   "kubepods·burstable·besteffort 계층, enforceNodeAllocatable, cgroupDriver·failCgroupV1, 10250 webhook 인증·인가·nodes/proxy 위험·KubeletFineGrainedAuthz"
  ],
  "concl": "kubelet은 노드 신뢰성과 보안의 경계이므로 cgroup v2 전환, 설정 표준화(configz 점검), 하트비트 지표 관측, 10250 최소 권한을 플랫폼 기본값으로 삼아야 한다.",
  "kw": [
   "syncLoop",
   "PLEG",
   "SyncPod",
   "Lease",
   "node-monitor-grace-period",
   "정적 파드",
   "kubepods",
   "enforceNodeAllocatable",
   "nodes/proxy"
  ]
 },
 "rel": [
  "ar-cri-runtime",
  "ar-node-pressure",
  "ar-resources-qos"
 ]
},
{
 "id": "ar-cri-runtime",
 "s": "ar",
 "area": "노드·런타임",
 "title": "CRI와 컨테이너 런타임·RuntimeClass",
 "kw": [
  "CRI(gRPC)",
  "RuntimeService·ImageService",
  "containerd CRI 플러그인",
  "shim",
  "pause 샌드박스",
  "crictl",
  "RuntimeClass",
  "imagePullPolicy"
 ],
 "cues": [
  [
   "CRI는 무엇이며 두 gRPC 서비스는 각각 어떤 호출을 제공하는가?",
   "CRI(Container Runtime Interface)는 kubelet(gRPC 클라이언트)과 컨테이너 런타임(유닉스 소켓의 gRPC 서버) 사이의 표준 API(v1)다. RuntimeService는 RunPodSandbox·StopPodSandbox·CreateContainer·StartContainer·ExecSync·ContainerStatus·Status 등 샌드박스·컨테이너 생명주기를, ImageService는 PullImage·ListImages·RemoveImage·ImageFsInfo 등 이미지를 다룬다. kubelet은 런타임 종류를 몰라도 되고, 런타임은 CRI만 구현하면 쿠버네티스 노드가 된다."
  ],
  [
   "파드 하나가 뜰 때 kubelet → containerd로 가는 CRI 호출 순서와 각 단계의 실패 증상은?",
   "① RunPodSandbox: shim 기동, pause 컨테이너로 네임스페이스 생성, CNI ADD로 IP 할당(실패 시 FailedCreatePodSandBox, ContainerCreating에 머묾). ② PullImage(정책에 따라, 실패 시 ErrImagePull → ImagePullBackOff). ③ CreateContainer → StartContainer(실패 시 CreateContainerError·RunContainerError). 이후 상태는 PLEG relist와 ContainerStatus로 수집된다."
  ],
  [
   "pause 컨테이너와 shim은 각각 왜 필요한가?",
   "pause(registry.k8s.io/pause)는 파드의 네트워크·IPC(옵션에 따라 PID) 네임스페이스를 붙잡고 있는 최소 프로세스라, 앱 컨테이너가 재시작해도 파드 IP와 네임스페이스가 유지된다. 공유 PID 네임스페이스면 PID 1로 좀비를 수거한다. containerd-shim-runc-v2는 샌드박스당 하나 떠서 runc로 컨테이너를 만들고 stdio·종료 코드를 들고 있어, containerd를 재시작해도 컨테이너가 죽지 않게 한다."
  ],
  [
   "RuntimeClass의 handler·overhead·scheduling 필드는 무엇이고, 잘못 쓰면 어떤 증상이 나는가?",
   "handler는 CRI 런타임 설정 이름(containerd의 runtimes.<handler>)이고, overhead.podFixed는 샌드박스 비용(VM 등)을 파드 requests·쿼터·cgroup에 더하며(어드미션이 spec.overhead로 복사), scheduling은 nodeSelector(교집합)·tolerations(합집합)을 파드에 병합해 그 런타임이 있는 노드로 보낸다. 없는 RuntimeClass 이름은 어드미션에서 거부(RuntimeClass \"x\" not found)되고, 노드에 없는 handler는 스케줄 후 FailedCreatePodSandBox(no runtime for \"x\" is configured)로 멈춘다."
  ],
  [
   "imagePullPolicy 기본값 규칙과 오프라인(에어갭) 노드에서의 동작은?",
   "정책을 생략하면 태그가 :latest이거나 없으면 Always, 그 밖의 태그·다이제스트면 IfNotPresent로 생성 시점에 채워진다. Always는 이미지가 있어도 매번 런타임에 pull을 요청하므로 오프라인 노드에서는 ErrImagePull·ImagePullBackOff가 되고, Never는 없으면 ErrImageNeverPull이다. KubeletEnsureSecretPulledImages(이 클러스터 v1.37에서 BETA·기본 켜짐)는 kubelet이 pull한 이미지의 자격 증명을 기록해, 기록과 맞지 않는 사용은 IfNotPresent라도 재-pull(Never면 실패)을 요구한다."
  ],
  [
   "dockershim 제거(v1.24)는 무엇을 바꿨고 무엇을 바꾸지 않았는가?",
   "kubelet에 내장돼 Docker Engine을 CRI처럼 흉내 내던 dockershim이 v1.24에서 제거되어 노드 런타임은 containerd·CRI-O 같은 CRI 구현(또는 외부 어댑터 cri-dockerd)이어야 한다. Docker로 빌드한 이미지는 OCI 이미지라 그대로 실행되므로 개발자 워크플로는 바뀌지 않는다. 영향은 노드의 /var/run/docker.sock에 의존하던 모니터링·로그·DinD 빌드 도구와 docker 명령으로 하던 노드 디버깅(crictl로 대체)에 있다."
  ]
 ],
 "notes": "## 1. 개념\n- CRI는 kubelet과 런타임 사이 gRPC API(v1)로 쿠버네티스를 런타임 중립으로 만든다. 런타임 내부(runc·OCI)는 Docker 노트, 여기서는 **쿠버네티스가 CRI로 무엇을 요청하는지**만 본다.\n\n## 2. 구성과 원리\n~~~text\nkubelet ──gRPC(unix:///run/containerd/containerd.sock)──▶ containerd [CRI 플러그인]\n  RunPodSandbox ─▶ containerd-shim-runc-v2 (샌드박스당 1개) ─▶ runc ─▶ pause (netns·ipc 보유)\n                └▶ CNI ADD (Calico: IP 할당)\n  PullImage ─▶ 이미지 서비스·스냅샷터(overlayfs)\n  Create/StartContainer ─▶ 같은 shim ─▶ runc ─▶ 앱 컨테이너 (pause의 netns에 합류)\n~~~\n| CRI 호출 | 서비스 | kubelet이 쓰는 시점 | 실패 증상 |\n|---|---|---|---|\n| RunPodSandbox | Runtime | 파드 첫 기동·샌드박스 재생성 | FailedCreatePodSandBox |\n| PullImage | Image | 정책상 pull 필요 시 | ErrImagePull → ImagePullBackOff |\n| CreateContainer·StartContainer | Runtime | 컨테이너마다 | CreateContainerError |\n| ExecSync | Runtime | exec 프로브·kubectl exec | 프로브 타임아웃 |\n| ListContainers·ContainerStatus | Runtime | PLEG relist | PLEG not healthy |\n| ImageFsInfo·RemoveImage | Image | 이미지 GC | 디스크 압박 |\n\n| 런타임 격리 | handler 예 | 격리 경계 | 비용 |\n|---|---|---|---|\n| runc | runc | 커널 공유(네임스페이스·cgroup·seccomp) | 최소 |\n| gVisor | runsc | 사용자 공간 커널이 syscall 가로챔 | syscall 많은 앱 성능 저하 |\n| Kata Containers | kata | 경량 VM(게스트 커널) | 메모리·기동 시간 → overhead 선언 |\n\n## 3. 실행 — 샌드박스·RuntimeClass·pull 정책\n~~~sh\nkload alpine:3.21\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID run app --image=alpine:3.21 --restart=Never --overrides='{\"spec\":{\"terminationGracePeriodSeconds\":0}}' -- sleep 3600 >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/app --timeout=180s >/dev/null\nN=$(kubectl -n $TID get pod app -o jsonpath='{.spec.nodeName}'); c(){ docker exec $N crictl \"$@\"; }\nc version | grep -E 'RuntimeName|RuntimeVersion|RuntimeApiVersion' | xargs   # → RuntimeName: containerd RuntimeVersion: v2.3.4 RuntimeApiVersion: v1\nS=$(c pods -q --namespace $TID --name app)\nc inspectp $S | jq -r '\"\\(.status.state) image=\\(.info.image) shim=\\(.info.runtimeType)\"'  # → SANDBOX_READY image=registry.k8s.io/pause:3.10 shim=io.containerd.runc.v2\nc inspectp $S | jq -c '.status.linux.namespaces.options|{network,ipc,pid}'   # → {\"network\":\"POD\",\"ipc\":\"POD\",\"pid\":\"CONTAINER\"}\necho \"containers=$(c ps --pod $S -q | wc -l)\"                    # → containers=1\nSP=$(c inspectp $S | jq -r .info.pid); CP=$(c inspect $(c ps --pod $S -q) | jq -r .info.pid)\ndocker exec $N sh -c \"tr '\\0' '\\n' </proc/$SP/cmdline\"          # → /pause\n[ \"$(docker exec $N readlink /proc/$SP/ns/net)\" = \"$(docker exec $N readlink /proc/$CP/ns/net)\" ] && echo \"앱 netns = pause netns\"  # → 앱 netns = pause netns\n[ \"$(docker exec $N readlink /proc/$SP/ns/pid)\" != \"$(docker exec $N readlink /proc/$CP/ns/pid)\" ] && echo \"PID ns는 분리\"          # → PID ns는 분리\ndocker exec $N sh -c 'for p in /proc/[0-9]*; do c=$(tr \"\\0\" \" \" 2>/dev/null <$p/cmdline) || continue\n case \"$c\" in /usr/local/bin/containerd-shim-runc-v2*\" -id '$S' \"*) echo shim;; esac; done' 2>/dev/null | sort | uniq -c | xargs  # → 1 shim\n~~~\n\n~~~sh\nkload alpine:3.21\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl get node kc-worker -o json | jq -r '[.status.runtimeHandlers[].name|select(.!=\"\")]|join(\" \")'   # → runc test-handler\ncat <<Y | kubectl apply -f - >/dev/null\napiVersion: node.k8s.io/v1\nkind: RuntimeClass\nmetadata: {name: $TID-bad}\nhandler: nosuch\n---\napiVersion: node.k8s.io/v1\nkind: RuntimeClass\nmetadata: {name: $TID-test}\nhandler: test-handler            # kind 노드의 containerd에 미리 정의된 runc 기반 핸들러\noverhead: {podFixed: {cpu: 10m, memory: 16Mi}}\nscheduling: {nodeSelector: {kubernetes.io/os: linux}}\nY\nrc(){ kubectl -n $TID run $1 --image=alpine:3.21 --restart=Never --overrides='{\"spec\":{\"runtimeClassName\":\"'$2'\",\"terminationGracePeriodSeconds\":0}}' -- sleep 3600; }\nrc none $TID-missing 2>err.txt >/dev/null || grep -o 'pod rejected: RuntimeClass \"[^\"]*\" not found' err.txt  # → pod rejected: RuntimeClass \"ar-cri-runtime-missing\" not found\nrc bad $TID-bad >/dev/null; rc good $TID-test >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/good --timeout=180s >/dev/null\nfor i in $(seq 60); do m=$(kubectl -n $TID get events --field-selector involvedObject.name=bad,reason=FailedCreatePodSandBox -o jsonpath='{.items[0].message}'); [ -n \"$m\" ] && break; sleep 1; done\necho \"$m\" | grep -o 'no runtime for \"nosuch\" is configured'      # → no runtime for \"nosuch\" is configured\nkubectl -n $TID get pod bad -o jsonpath='bad: {.status.phase}{\"\\n\"}'          # → bad: Pending\nkubectl -n $TID get pod good -o jsonpath='good: overhead={.spec.overhead} nodeSelector={.spec.nodeSelector}{\"\\n\"}'\n# → good: overhead={\"cpu\":\"10m\",\"memory\":\"16Mi\"} nodeSelector={\"kubernetes.io/os\":\"linux\"}\nN=$(kubectl -n $TID get pod good -o jsonpath='{.spec.nodeName}')\ndocker exec $N crictl pods --namespace $TID --name good -o json | jq -r '.items[0].runtimeHandler'   # → test-handler\n~~~\n\n~~~sh\nkload alpine:3.21\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl get --raw /api/v1/nodes/kc-worker/proxy/configz | jq -r '.kubeletconfig|\"gcHigh=\\(.imageGCHighThresholdPercent) gcLow=\\(.imageGCLowThresholdPercent) maxAge=\\(.imageMaximumGCAge) verify=\\(.imagePullCredentialsVerificationPolicy)\"'\n# → gcHigh=100 gcLow=80 maxAge=0s verify=NeverVerifyPreloadedImages\np(){ kubectl -n $TID run $1 --image=$2 --image-pull-policy=$3 --restart=Never --overrides='{\"spec\":{\"terminationGracePeriodSeconds\":0}}' -- sleep 3600 >/dev/null; }\np ifnp alpine:3.21 IfNotPresent; p always alpine:3.21 Always; p never alpine:0.0-nosuch Never\nkubectl -n $TID wait --for=condition=Ready pod/ifnp --timeout=180s >/dev/null && echo \"IfNotPresent: Running(노드의 이미지 사용)\"  # → IfNotPresent: Running(노드의 이미지 사용)\nw(){ for i in $(seq 60); do r=$(kubectl -n $TID get pod $1 -o jsonpath='{.status.containerStatuses[0].state.waiting.reason}'); case \"$r\" in Err*|*BackOff) break;; esac; sleep 2; done; echo \"$r\"; }\ncase $(w always) in ErrImagePull|ImagePullBackOff) echo \"Always: 이미지가 있어도 pull 시도 → 오프라인이라 실패\";; esac  # → Always: 이미지가 있어도 pull 시도 → 오프라인이라 실패\necho \"Never: $(w never)\"                                          # → Never: ErrImageNeverPull\nfor i in alpine alpine:latest alpine:3.21; do echo \"$i → $(kubectl -n $TID run d --image=$i --dry-run=server -o jsonpath='{.spec.containers[0].imagePullPolicy}')\"; done\n# → alpine → Always\n# → alpine:latest → Always\n# → alpine:3.21 → IfNotPresent\n~~~\n- 문서는 handler를 실행할 수 없으면 Failed라고 적지만, 이 클러스터에서는 샌드박스 생성을 재시도하며 Pending(ContainerCreating)에 머물렀다.\n\n## 4. 실무 연결·최신 동향\n- 폐쇄망: Always·:latest는 레지스트리 장애가 곧 배포 장애 → 다이제스트 고정 + IfNotPresent + 사내 미러.\n- KubeletEnsureSecretPulledImages(KEP-2535, 이 클러스터 BETA·켜짐, 기본 정책 NeverVerifyPreloadedImages): 이 실습 클러스터에서 실제 장애가 났다. 다른 작업이 같은 이미지 ID를 로컬 레지스트리 이름으로 pull하자 kubelet이 그 이미지에 pull 기록(credentialMapping=로컬 레지스트리 이름)을 남겼고, 이후 그 노드에서 docker.io 이름의 같은 이미지는 \"사전 적재\"가 아니게 되어 IfNotPresent도 재-pull → 오프라인 실패, Never는 ErrImageNeverPull(KEP 동작과 일치). 사전 적재와 레지스트리 pull을 섞는다면 NeverVerifyAllowlistedImages 검토.\n- 이미지 GC: 디스크 사용률이 imageGCHighThresholdPercent(기본 85, kind는 100으로 끔)를 넘으면 Low까지 삭제, imageMaximumGCAge(GA)로 미사용 기간 기준 삭제.\n- 노드 디버깅은 crictl(pods·ps·inspectp·logs). 샌드박스 런타임(gVisor·Kata)은 RuntimeClass + overhead + 전용 노드 테인트로 멀티테넌시 격리에 쓴다.\n\n> 기술사 포인트: kubelet → CRI(RuntimeService·ImageService) → containerd → shim → runc → pause/앱 구조도와 호출별 실패 증상 표, RuntimeClass 3필드(handler·overhead·scheduling)를 함께 쓰면 런타임 문항을 구현 수준으로 답할 수 있다.",
 "sum": "CRI는 kubelet과 런타임 사이의 gRPC API로, RuntimeService(샌드박스·컨테이너)와 ImageService(이미지)로 나뉜다. 파드는 RunPodSandbox로 shim과 pause가 네임스페이스·IP를 잡은 뒤 앱 컨테이너가 합류하는 구조이며, RuntimeClass는 handler·overhead·scheduling으로 런타임 선택과 비용·배치를 선언한다. 이미지 pull 정책·자격 증명 재검증·GC는 오프라인·멀티테넌트 운영의 주요 장애 지점이다.",
 "essay": {
  "q": "쿠버네티스는 CRI를 통해 다양한 컨테이너 런타임을 지원한다. 가. CRI의 서비스 구성과 파드 생성 시 호출 순서를 containerd·shim·pause 구조와 함께 설명하시오. 나. RuntimeClass를 이용해 일반 워크로드와 신뢰할 수 없는 워크로드(gVisor·Kata)를 한 클러스터에서 운영하는 설계를 제시하시오. 다. dockershim 제거의 의미와 이미지 pull 정책·자격 증명 검증 관점의 운영 고려사항을 논하시오.",
  "intro": "CRI는 kubelet과 런타임을 분리하는 gRPC 경계로, 쿠버네티스 노드를 런타임 중립적이고 교체 가능하게 만든다.",
  "body": [
   "RuntimeService·ImageService, RunPodSandbox → CNI → PullImage → Create/StartContainer, 샌드박스당 shim, pause의 네임스페이스 보유, crictl 관찰",
   "RuntimeClass handler(containerd runtimes)·overhead(podFixed → requests·쿼터)·scheduling(nodeSelector 교집합·tolerations 합집합), 전용 노드 테인트, 없는 클래스 거부·없는 handler FailedCreatePodSandBox",
   "runc·gVisor·Kata 격리 경계와 비용 비교표",
   "dockershim 제거(v1.24)와 cri-dockerd·docker.sock 의존 도구, imagePullPolicy 기본값, 에어갭 다이제스트 고정, KubeletEnsureSecretPulledImages, 이미지 GC"
  ],
  "concl": "런타임은 CRI 뒤로 숨겨졌지만 격리 수준·비용·이미지 정책은 플랫폼이 RuntimeClass와 노드 표준으로 명시적으로 관리해야 할 설계 대상이다.",
  "kw": [
   "CRI",
   "RuntimeService",
   "ImageService",
   "RunPodSandbox",
   "pause",
   "shim",
   "RuntimeClass",
   "overhead",
   "dockershim"
  ]
 },
 "rel": [
  "ar-kubelet",
  "ar-pod-model",
  "op-multitenancy"
 ]
}
);
