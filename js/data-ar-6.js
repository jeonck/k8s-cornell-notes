/* 쿠버네티스 코넬 노트 데이터 (ar6) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "ar-node-pressure",
 "s": "ar",
 "area": "노드·런타임",
 "title": "노드 압박·축출·종료",
 "kw": [
  "memory.available",
  "evictionHard",
  "evictionSoft",
  "DisruptionTarget",
  "Eviction API",
  "PodDisruptionBudget",
  "tolerationSeconds",
  "GracefulNodeShutdown"
 ],
 "cues": [
  [
   "kubelet 노드 압박 축출(node-pressure eviction)과 API 주도 축출(Eviction API)의 차이는?",
   "① 주체: 노드 압박 축출은 kubelet이 자원 고갈을 막으려 스스로, API 주도 축출은 kubectl drain·오토스케일러 등이 pods/eviction 서브리소스에 POST. ② PDB: kubelet 축출은 PDB를 존중하지 않고, Eviction API는 PDB를 확인해 위반이면 429 TooManyRequests로 거부. ③ 유예: 하드 임계값 축출은 유예 0초, 소프트는 evictionMaxPodGracePeriod 상한, API 축출은 파드의 terminationGracePeriodSeconds를 따른다."
  ],
  [
   "memory.available 신호는 어떻게 계산되며 free -m과 왜 다른가?",
   "memory.available = node.status.capacity[memory] − 노드 workingSet. workingSet은 cgroup 사용량에서 inactive_file(회수 가능한 파일 캐시)을 뺀 값이라 free -m의 available과 다르다. 이 클러스터에서 summary API의 availableBytes + workingSetBytes가 capacity와 정확히 일치함을 확인할 수 있다."
  ],
  [
   "kubelet이 축출할 파드를 고르는 순서는?",
   "① 사용량이 requests를 넘는가(넘는 파드가 먼저) ② 파드 Priority(낮은 쪽 먼저) ③ requests 대비 초과량(많이 넘는 쪽 먼저). 결과적으로 BestEffort → requests 초과 Burstable → Guaranteed·requests 이내 Burstable 순이 되며, 후자는 시스템 데몬이 예약분보다 많이 쓸 때만 축출된다."
  ],
  [
   "evictionHard를 일부만 설정하면 어떤 함정이 있는가?",
   "기본 하드 임계값(memory.available<100Mi, nodefs.available<10%, imagefs.available<15%, nodefs.inodesFree<5%)은 아무것도 바꾸지 않았을 때만 적용되고, 하나라도 지정하면 나머지는 상속되지 않고 0이 된다. kind 노드는 디스크 3종만 0%로 줘서 memory.available 임계값이 없고, 그래서 allocatable 메모리가 capacity와 같다."
  ],
  [
   "노드 장애 시 파드가 기본적으로 약 5분 뒤 다른 노드로 옮겨지는 이유는?",
   "DefaultTolerationSeconds 어드미션 플러그인이 모든 파드에 node.kubernetes.io/not-ready와 unreachable 테인트(NoExecute)에 대한 tolerationSeconds: 300 톨러레이션을 넣기 때문. 노드 수명주기 컨트롤러가 하트비트(Lease) 끊긴 노드에 테인트를 붙이면 taint-eviction 컨트롤러가 300초 뒤 파드를 지운다. 상태 저장 앱은 이 값을 줄이거나 늘려 조정한다."
  ],
  [
   "Eviction API로 축출된 파드에서 무엇을 관찰할 수 있으며 PDB의 unhealthyPodEvictionPolicy는 왜 필요한가?",
   "축출 성공 시 파드에 DisruptionTarget=True(reason EvictionByEvictionAPI) 조건과 deletionTimestamp가 붙는다(kubelet 축출은 TerminationByKubelet). unhealthyPodEvictionPolicy: AlwaysAllow는 Ready가 아닌 파드(CrashLoop 등)를 예산과 무관하게 축출 허용해, 깨진 파드 때문에 drain이 영원히 막히는 문제를 해결한다(기본 IfHealthyBudget)."
  ]
 ],
 "notes": "## 1. 개념\n- 노드 압박 축출: kubelet이 메모리·디스크·inode·PID 고갈 전에 **파드를 Failed로 만들고 종료**해 자원을 회수하는 자기 보호 기제(커널 OOM보다 먼저, 예측 가능하게).\n- API 주도 축출: pods/eviction에 Eviction을 POST(drain, Cluster Autoscaler, Karpenter). **PDB를 존중**한다.\n\n## 2. 구성과 원리\n| 신호 | 계산 | 노드 조건 / 테인트 |\n|---|---|---|\n| memory.available | capacity − workingSet(inactive_file 제외) | MemoryPressure / node.kubernetes.io/memory-pressure |\n| nodefs.available, nodefs.inodesFree | kubelet 루트 파일시스템 | DiskPressure / disk-pressure |\n| imagefs.available (containerfs) | 이미지·쓰기 계층 | DiskPressure / disk-pressure |\n| pid.available | rlimit.maxpid − 현재 프로세스 수 | PIDPressure / pid-pressure |\n- **하드**(evictionHard): 즉시, 유예 0초. **소프트**(evictionSoft + evictionSoftGracePeriod): 지속 시간 뒤, 유예는 evictionMaxPodGracePeriod 상한.\n- 기본 하드값(Linux): memory.available<100Mi, nodefs.available<10%, imagefs.available<15%, nodefs.inodesFree<5%. **하나라도 바꾸면 나머지는 상속되지 않고 0**.\n- evictionMinimumReclaim: 임계값 + 최소 회수량까지 회수. evictionPressureTransitionPeriod(기본 5m): 조건 해제 전 대기(진동 방지).\n- 디스크 압박은 이미지 GC·죽은 컨테이너 정리가 먼저.\n- allocatable = capacity − kube/systemReserved − 하드 임계값(스케줄러는 이것만 본다).\n- 순위: ① requests 초과 여부 ② Priority 낮은 순 ③ 초과량 큰 순. kubelet 축출은 **파드 단위**(Failed, 컨트롤러가 재생성), 늦으면 커널 OOM killer가 oom_score_adj(Guaranteed −997, BestEffort 1000)로 **컨테이너 프로세스**를 kill(OOMKilled).\n\n### 실행 1: 노드 조건·실효 kubelet 설정·memory.available 공식\n~~~sh\nkubectl get nodes -o json | jq -r '.items[] | [.metadata.name] + [.status.conditions[] | select(.type|test(\"Pressure\")) | .type+\"=\"+.status] | join(\" \")'\n# → kc-control-plane MemoryPressure=False DiskPressure=False PIDPressure=False\n# → kc-worker MemoryPressure=False DiskPressure=False PIDPressure=False\n# → kc-worker2 MemoryPressure=False DiskPressure=False PIDPressure=False\nkubectl get --raw /api/v1/nodes/kc-worker/proxy/configz > cfg.json\njq -c '.kubeletconfig.evictionHard' cfg.json     # → {\"imagefs.available\":\"0%\",\"nodefs.available\":\"0%\",\"nodefs.inodesFree\":\"0%\"}\njq -r '.kubeletconfig | \"\\(.evictionPressureTransitionPeriod) shutdownGracePeriod=\\(.shutdownGracePeriod)\"' cfg.json   # → 5m0s shutdownGracePeriod=0s\ncap=$(kubectl get node kc-worker -o jsonpath='{.status.capacity.memory}')\n[ \"$cap\" = \"$(kubectl get node kc-worker -o jsonpath='{.status.allocatable.memory}')\" ] && echo \"allocatable.memory = capacity.memory\"\n# → allocatable.memory = capacity.memory\nkubectl get --raw /api/v1/nodes/kc-worker/proxy/stats/summary > s.json\n[ $(( ${cap%Ki} * 1024 )) -eq $(jq '.node.memory.availableBytes + .node.memory.workingSetBytes' s.json) ] && echo \"memory.available = capacity − workingSet 일치\"\n# → memory.available = capacity − workingSet 일치\n~~~\n- kind가 디스크 3종만 지정해 memory.available 기본값(100Mi)이 사라졌고 allocatable = capacity가 됐다. 운영 노드라면 축출 없이 커널 OOM으로 직행한다.\n\n### 실행 2: Eviction API와 PDB, DisruptionTarget, 기본 톨러레이션\n~~~yaml\n# file: pods.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: web-1, labels: {app: web}}\nspec:\n  terminationGracePeriodSeconds: 10\n  containers: [{name: c, image: busybox:1.37-musl, imagePullPolicy: IfNotPresent, command: [sleep, \"3600\"], resources: {requests: {cpu: 10m, memory: 16Mi}}}]\n---\napiVersion: v1\nkind: Pod\nmetadata: {name: web-2, labels: {app: web}}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers: [{name: c, image: busybox:1.37-musl, imagePullPolicy: IfNotPresent, command: [sleep, \"3600\"], resources: {requests: {cpu: 10m, memory: 16Mi}}}]\n~~~\n~~~sh\nkload busybox:1.37-musl\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f pods.yaml >/dev/null\nkubectl -n $TID create pdb web --selector=app=web --min-available=2 >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod -l app=web --timeout=180s >/dev/null\npdb() { kubectl -n $TID get pdb web -o jsonpath=\"{.status.$1}\"; }\nfor i in $(seq 30); do [ \"$(pdb currentHealthy)\" = 2 ] && break; sleep 1; done\necho \"desiredHealthy=$(pdb desiredHealthy) disruptionsAllowed=$(pdb disruptionsAllowed)\"   # → desiredHealthy=2 disruptionsAllowed=0\nprintf '{\"apiVersion\":\"policy/v1\",\"kind\":\"Eviction\",\"metadata\":{\"name\":\"web-1\",\"namespace\":\"%s\"}}' $TID > ev.json\nif kubectl create --raw /api/v1/namespaces/$TID/pods/web-1/eviction -f ev.json >/dev/null 2>err.txt; then echo \"축출됨\"\nelse grep -o \"TooManyRequests): Cannot evict pod as it would violate the pod's disruption budget\" err.txt; fi\n# → TooManyRequests): Cannot evict pod as it would violate the pod's disruption budget\nkubectl -n $TID patch pdb web --type=merge -p '{\"spec\":{\"minAvailable\":1}}' >/dev/null\nfor i in $(seq 30); do [ \"$(pdb disruptionsAllowed)\" = 1 ] && break; sleep 1; done\nkubectl create --raw /api/v1/namespaces/$TID/pods/web-1/eviction -f ev.json | jq -r '\"\\(.status) \\(.code)\"'   # → Success 201\nkubectl -n $TID get pod web-1 -o json | jq -r '.status.conditions[] | select(.type==\"DisruptionTarget\") | \"\\(.type) \\(.status) \\(.reason)\"'\n# → DisruptionTarget True EvictionByEvictionAPI\nkubectl -n $TID get pod web-2 -o json | jq -r '.spec.tolerations[] | \"\\(.key) \\(.effect) \\(.tolerationSeconds)s\"'\n# → node.kubernetes.io/not-ready NoExecute 300s\n# → node.kubernetes.io/unreachable NoExecute 300s\nkubectl delete ns $TID --wait=false >/dev/null\n~~~\n- PDB 위반은 429, drain이 재시도한다. 성공 시 DisruptionTarget이 먼저 기록돼 Job podFailurePolicy가 중단을 구분한다(kubelet 축출은 TerminationByKubelet). 300초 톨러레이션은 DefaultTolerationSeconds 어드미션이 넣는다.\n\n### 실행 3: kubelet 축출 순위와 최소 회수량 시뮬레이션\n~~~python\npods = [('guar-db', 1000, 1024, 900), ('burst-ok', 0, 512, 400), ('burst-api', 1000, 256, 300),\n        ('burst-web', 0, 200, 450), ('be-batch', 0, 0, 300)]   # (이름, priority, requests Mi, 사용량 Mi)\norder = sorted(pods, key=lambda p: (p[3] <= p[2], p[1], -(p[3] - p[2])))   # ①초과 여부 ②priority ③초과량\nprint(' / '.join(f'{i}위 {p[0]}' for i, p in enumerate(order, 1)))\nthreshold, min_reclaim, avail, evicted = 100, 200, 80, []   # 임계값 100Mi, 최소 회수 200Mi\nfor p in order:\n    if avail >= threshold + min_reclaim:\n        break\n    avail += p[3]; evicted.append(p[0])\nprint('축출:', evicted, f'→ available {avail}Mi (목표 ≥ {threshold + min_reclaim}Mi)')\n# 출력 → 1위 be-batch / 2위 burst-web / 3위 burst-api / 4위 burst-ok / 5위 guar-db\n# 출력 → 축출: ['be-batch'] → available 380Mi (목표 ≥ 300Mi)\n~~~\n\n## 3. 셧다운·스왑·taint 기반 축출\n| 기제 | 주체·트리거 | 이 클러스터 상태 |\n|---|---|---|\n| 그레이스풀 노드 셧다운 | kubelet, systemd inhibitor lock | GracefulNodeShutdown BETA, shutdownGracePeriod 0s라 비활성 |\n| taint 기반 축출 | 노드 Lease 만료 → not-ready·unreachable 테인트 → taint-eviction 컨트롤러 | SeparateTaintEvictionController GA |\n| 노드 스왑 | memorySwap.swapBehavior: NoSwap(기본)·LimitedSwap | NodeSwap GA(v1.34), 노드 스왑 0 |\n- 셧다운은 shutdownGracePeriodCriticalPods를 중요 파드용으로 남기고 일반 파드부터 종료(우선순위별 설정도 BETA). LimitedSwap은 Burstable만 스왑 사용.\n- 비정상 셧다운 시 StatefulSet 파드는 새로 뜨지 않으므로(at-most-one) 운영자가 **node.kubernetes.io/out-of-service** 테인트로 강제 분리.\n\n## 4. 실무 연결·최신 동향\n- 장애 ① requests 없는 배치가 이웃까지 OOM → LimitRange 기본 requests ② 로그·emptyDir 폭증 DiskPressure → ephemeral-storage limits ③ PDB minAvailable=replicas로 drain 정지 → maxUnavailable 1, unhealthyPodEvictionPolicy: AlwaysAllow.\n- 플랫폼 팀: 노드 크기별 kubeReserved·systemReserved·evictionHard 표준, Evicted 이벤트·kubelet_evictions 메트릭 알림, 메모리 PSI 조기 경보.\n- 최신: 이 클러스터에 EvictionRequestAPI가 ALPHA(꺼짐)로 존재(세부 확인 필요). HugepageAwareEviction(BETA)은 hugepage를 memory.available에서 뺀다.\n\n> 기술사 포인트: \"축출\"을 kubelet 축출(PDB 무시, 유예 0)·API 축출(PDB 존중, 429)·taint 축출(tolerationSeconds 300)·OOM kill(컨테이너 단위) 네 경로 비교표로 쓰고, 신호 계산식과 순위 3단계를 근거로 requests 설계 견해를 붙인다.",
 "sum": "kubelet은 memory.available(capacity − workingSet)·nodefs·imagefs·pid 신호가 하드·소프트 임계값을 넘으면 requests 초과 여부 → Priority → 초과량 순으로 파드를 Failed 처리하며 PDB를 무시한다. Eviction API는 PDB를 확인해 위반이면 429로 거부하고 성공 시 DisruptionTarget 조건을 남긴다. 노드 장애는 not-ready·unreachable 테인트와 기본 tolerationSeconds 300으로, 정상 셧다운은 GracefulNodeShutdown으로 처리한다.",
 "essay": {
  "q": "쿠버네티스 노드 자원 압박과 파드 축출에 대하여 다음을 설명하시오. 가. 축출 신호와 하드·소프트 임계값, 할당 가능량(allocatable)의 관계 나. kubelet 축출, Eviction API 축출, taint 기반 축출, 커널 OOM kill의 비교 다. 대규모 운영에서 축출로 인한 장애를 줄이는 설계 방안",
  "intro": "노드 압박 축출은 노드 전체 장애를 파드 단위의 예측 가능한 손실로 바꾸는 kubelet의 자기 보호 기제이며, 파드 이동 경로는 주체에 따라 네 가지로 나뉜다.",
  "body": [
   "신호: memory.available = capacity − workingSet, nodefs·imagefs·inodes·pid, 노드 조건(MemoryPressure 등)과 테인트, allocatable = capacity − reserved − 하드 임계값, 기본값 상속 함정",
   "순위: requests 초과 여부 → Priority → 초과량, QoS와 oom_score_adj, 최소 회수량, 디스크는 이미지 GC 선행",
   "경로 비교: kubelet(PDB 무시·유예 0) vs Eviction API(PDB·429·DisruptionTarget) vs taint(tolerationSeconds 300·out-of-service) vs OOM(컨테이너 단위)",
   "설계: requests 표준화·LimitRange, kube/systemReserved, PDB maxUnavailable·unhealthyPodEvictionPolicy, 그레이스풀 셧다운, 축출 메트릭·PSI 알림"
  ],
  "concl": "축출은 막을 대상이 아니라 설계할 대상이며, 정확한 requests와 예약·PDB 표준이 있어야 kubelet이 \"올바른 파드\"를 희생시킨다.",
  "kw": [
   "memory.available",
   "workingSet",
   "evictionHard",
   "allocatable",
   "PodDisruptionBudget",
   "429",
   "DisruptionTarget",
   "tolerationSeconds",
   "oom_score_adj"
  ]
 },
 "rel": [
  "ar-resources-qos",
  "ar-kubelet",
  "op-reliability"
 ]
},
{
 "id": "ar-dra-devices",
 "s": "ar",
 "area": "노드·런타임",
 "title": "장치 관리: 디바이스 플러그인과 DRA",
 "kw": [
  "Device Plugin",
  "DRA",
  "DeviceClass",
  "ResourceSlice",
  "ResourceClaim",
  "CEL",
  "extendedResourceName",
  "MIG"
 ],
 "cues": [
  [
   "디바이스 플러그인 API(확장 자원 방식)의 한계 3가지는?",
   "① 자원을 정수 개수(nvidia.com/gpu: 1)로만 표현해 메모리·모델·토폴로지 같은 속성으로 고를 수 없다 ② 장치 공유·분할(MIG, 타임슬라이싱)을 노드별 고정 설정으로만 표현해 동적 재구성이 어렵다 ③ 스케줄러가 장치 속성을 모르니 할당이 kubelet 단계에서 결정되고, 파드 간 장치 공유·클레임 수명 분리가 불가능하다."
  ],
  [
   "DRA의 4가지 핵심 API 객체와 각각 누가 만드는가?",
   "① DeviceClass(클러스터 관리자): 드라이버·CEL 선택자·설정으로 장치 종류 정의 ② ResourceSlice(DRA 드라이버의 kubelet 플러그인): 노드·풀별 장치 목록과 속성·용량 게시 ③ ResourceClaim(사용자): 필요한 장치 요청, 여러 파드가 공유 가능 ④ ResourceClaimTemplate(사용자): 파드마다 클레임을 자동 생성. 모두 resource.k8s.io/v1이며 코어 DRA는 v1.34에 GA."
  ],
  [
   "구조화 파라미터(structured parameters) 방식에서 장치 할당은 누가 언제 하는가?",
   "kube-scheduler의 DRA 플러그인이 ResourceSlice와 클레임의 CEL 선택자를 평가해 스케줄링 사이클 안에서 장치와 노드를 함께 고르고, 바인딩 전 ResourceClaim.status.allocation과 reservedFor를 기록한다. kubelet은 이후 드라이버의 NodePrepareResources gRPC로 장치를 준비(CDI 주입)할 뿐이다. 이 클러스터에서 드라이버 없이 슬라이스만 게시하면 할당·스케줄은 되고 FailedPrepareDynamicResources로 멈춘다."
  ],
  [
   "DRA 확장 자원 지원(DRAExtendedResource)은 무엇을 해결하는가?",
   "DeviceClass에 extendedResourceName을 지정하면 기존처럼 resources.limits에 example.com/gpu: 1을 쓴 파드도 DRA 장치로 충족된다. 스케줄러가 파드용 특수 ResourceClaim(annotation resource.kubernetes.io/extended-resource-claim)을 만들고 pod.status.extendedResourceClaimStatus에 매핑을 기록한다. 디바이스 플러그인에서 DRA로 워크로드 매니페스트 수정 없이 이행할 수 있으며 v1.37에 GA."
  ],
  [
   "DRA의 우선순위 목록(prioritized list)과 관리자 접근(adminAccess)은?",
   "우선순위 목록은 요청에 firstAvailable 하위 요청을 나열해 \"A100 1개, 없으면 T4 2개\"처럼 대안을 순서대로 시도한다. adminAccess는 이미 다른 클레임에 할당된 장치라도 모니터링·진단 목적으로 접근하게 하며, resource.kubernetes.io/admin-access 레이블이 있는 네임스페이스에서만 허용된다. 이 클러스터에서는 둘 다 GA로 표시된다."
  ],
  [
   "분할 가능 장치(partitionable devices)는 MIG를 어떻게 모델링하는가?",
   "ResourceSlice의 sharedCounters에 물리 GPU의 메모리·연산 슬라이스 같은 카운터 집합을 정의하고, 각 MIG 프로파일 장치가 consumesCounters로 얼마를 소비하는지 적는다. 스케줄러는 카운터 합이 넘지 않는 조합만 할당하므로, 노드별로 MIG 구성을 미리 고정하지 않고 요청에 따라 동적으로 분할을 고를 수 있다. 이 클러스터에서 DRAPartitionableDevices는 BETA로 켜져 있다."
  ]
 ],
 "notes": "## 1. 개념\n- GPU·FPGA·NIC 같은 장치는 **디바이스 플러그인**(kubelet gRPC, 확장 자원 정수)으로 시작해 **동적 자원 할당(DRA)** 으로 옮겨 가는 중이다. DRA는 PV/PVC처럼 \"클래스 → 클레임 → 할당\" 모델을 장치에 적용하며 코어는 v1.34 GA(이 클러스터는 resource.k8s.io/v1만 제공). MIG·타임슬라이싱 동향은 신기술 노트.\n\n## 2. 구성과 원리\n| 구분 | 디바이스 플러그인 | DRA (구조화 파라미터) |\n|---|---|---|\n| 표현 | 확장 자원 정수(vendor.com/gpu: 2) | ResourceSlice에 장치 속성·용량 게시 |\n| 선택 | 개수만 | DeviceClass·클레임의 CEL 선택자 |\n| 할당 결정 | kubelet Allocate(노드 도착 후) | kube-scheduler(스케줄링 사이클) |\n| 공유·분할 | 불가, 노드별 고정 MIG 구성 | 클레임 공유, sharedCounters 동적 분할 |\n| 수명 | 파드와 동일 | 클레임이 파드와 독립(템플릿이면 함께) |\n~~~text\n드라이버 ─ ResourceSlice ─▶ apiserver ◀─ DeviceClass(관리자)·ResourceClaim(사용자)\nscheduler: Filter(노드별 CEL 평가) → Reserve → PreBind(allocation·reservedFor) → Bind\nkubelet: NodePrepareResources(드라이버 gRPC) → CDI 주입 → 컨테이너 시작\n~~~\n- 드라이버 컨트롤러가 할당하던 클래식 DRA는 스케줄러·오토스케일러가 예측할 수 없어 제거됐고(제거 버전 확인 필요) 구조화 파라미터가 표준이다.\n\n### 실행 1: 기능 게이트, 장치 없으면 Pending → ResourceSlice 게시 → 스케줄러가 CEL로 할당\n~~~yaml\n# file: class.yaml\napiVersion: resource.k8s.io/v1\nkind: DeviceClass\nmetadata: {name: ar-dra-devices-gpu}\nspec:\n  extendedResourceName: ar-dra-devices.example.com/accel   # 실행 3에서 사용\n  selectors:\n  - cel: {expression: 'device.driver == \"gpu.ar-dra-devices.example.com\"'}\n~~~\n~~~yaml\n# file: claim.yaml\napiVersion: resource.k8s.io/v1\nkind: ResourceClaim\nmetadata: {name: gpu-claim}\nspec:\n  devices:\n    requests:\n    - name: gpu\n      exactly:\n        deviceClassName: ar-dra-devices-gpu\n        selectors:\n        - cel: {expression: 'device.attributes[\"gpu.ar-dra-devices.example.com\"].model == \"A100\" && device.capacity[\"gpu.ar-dra-devices.example.com\"].memory.compareTo(quantity(\"40Gi\")) >= 0'}\n---\napiVersion: v1\nkind: Pod\nmetadata: {name: trainer}\nspec:\n  terminationGracePeriodSeconds: 0\n  resourceClaims: [{name: gpu, resourceClaimName: gpu-claim}]\n  containers:\n  - {name: c, image: busybox:1.37, imagePullPolicy: IfNotPresent, command: [sleep, \"3600\"], resources: {requests: {cpu: 10m, memory: 16Mi}, claims: [{name: gpu}]}}\n~~~\n~~~yaml\n# file: slice.yaml\napiVersion: resource.k8s.io/v1\nkind: ResourceSlice\nmetadata: {name: ar-dra-devices-kc-worker}\nspec:\n  driver: gpu.ar-dra-devices.example.com\n  nodeName: kc-worker\n  pool: {name: kc-worker, generation: 1, resourceSliceCount: 1}\n  devices:\n  - {name: gpu-0, attributes: {model: {string: T4}}, capacity: {memory: {value: 16Gi}}}\n  - {name: gpu-1, attributes: {model: {string: A100}}, capacity: {memory: {value: 40Gi}}}\n~~~\n~~~sh\nkload busybox:1.37\nkubectl get --raw /metrics | grep -E 'kubernetes_feature_enabled\\{name=\"(DynamicResourceAllocation|DRA(ExtendedResource|PrioritizedList|AdminAccess|PartitionableDevices))\"' \\\n  | sed -E 's/.*name=\"([^\"]+)\",stage=\"([^\"]*)\"\\} ([01])/\\1 \\2 \\3/' | awk 'NF==2{print $1, \"GA\", $2; next}{print}' | sort | paste -sd' '\n# → DRAAdminAccess GA 1 DRAExtendedResource GA 1 DRAPartitionableDevices BETA 1 DRAPrioritizedList GA 1 DynamicResourceAllocation GA 1\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nev() { for i in $(seq 60); do m=$(kubectl -n $TID get events --field-selector involvedObject.name=$1,reason=$2 -o jsonpath='{.items[*].message}'); [ -n \"$m\" ] && break; sleep 1; done; echo \"$m\"; }\nkubectl apply -f class.yaml >/dev/null && kubectl -n $TID apply -f claim.yaml >/dev/null\nev trainer FailedScheduling | grep -o '2 cannot allocate all claims'    # → 2 cannot allocate all claims\nkubectl apply -f slice.yaml >/dev/null                 # 드라이버 대신 장치 목록을 직접 게시\nfor i in $(seq 60); do [ -n \"$(kubectl -n $TID get pod trainer -o jsonpath='{.spec.nodeName}')\" ] && break; sleep 1; done\nkubectl -n $TID get pod trainer -o jsonpath='{.spec.nodeName}{\"\\n\"}'     # → kc-worker\nkubectl -n $TID get resourceclaim gpu-claim -o json | jq -r '.status | \"\\(.allocation.devices.results[0] | \"\\(.pool)/\\(.device)\") reservedFor=\\(.reservedFor[0].name)\"'\n# → kc-worker/gpu-1 reservedFor=trainer\nev trainer FailedPrepareDynamicResources | grep -o 'DRA driver gpu.ar-dra-devices.example.com is not registered'\n# → DRA driver gpu.ar-dra-devices.example.com is not registered\nkubectl delete ns $TID --wait=false >/dev/null; kubectl delete -f slice.yaml -f class.yaml >/dev/null\n~~~\n- 할당은 **스케줄러**가 했다: CEL이 A100(gpu-1)을 골랐고 슬라이스가 있는 kc-worker로 노드도 정해졌다. 드라이버가 없어 kubelet 준비에서 멈췄다.\n\n### 실행 2: 노드 status 확장 자원 vs DRA 확장 자원 매핑\n~~~yaml\n# file: pod.tmpl\napiVersion: v1\nkind: Pod\nmetadata: {name: NAME}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers:\n  - {name: c, image: busybox:1.37, imagePullPolicy: IfNotPresent, command: [sleep, \"3600\"], resources: {requests: {cpu: 10m, memory: 16Mi}, limits: {RES: QTY}}}\n~~~\n~~~sh\nkload busybox:1.37\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nmk() { sed \"s#NAME#$1#; s#RES#$2#; s#QTY#$3#\" pod.tmpl | kubectl -n $TID apply -f - >/dev/null; }\nP='/status/capacity/ar-dra-devices.example.com~1gpu'\nkubectl patch node kc-worker2 --subresource=status --type=json -p \"[{\\\"op\\\":\\\"add\\\",\\\"path\\\":\\\"$P\\\",\\\"value\\\":\\\"2\\\"}]\" >/dev/null\nfor i in $(seq 40); do [ \"$(kubectl get node kc-worker2 -o jsonpath='{.status.allocatable.ar-dra-devices\\.example\\.com/gpu}')\" = 2 ] && break; sleep 1; done\nmk ext-1 ar-dra-devices.example.com/gpu 1; mk ext-big ar-dra-devices.example.com/gpu 3\nkubectl -n $TID wait --for=condition=PodScheduled pod/ext-1 --timeout=120s >/dev/null\nkubectl -n $TID wait --for=condition=PodScheduled=false pod/ext-big --timeout=120s >/dev/null\necho \"ext-1 → $(kubectl -n $TID get pod ext-1 -o jsonpath='{.spec.nodeName}')\"     # → ext-1 → kc-worker2\nkubectl -n $TID get pod ext-big -o jsonpath='{.status.conditions[?(@.type==\"PodScheduled\")].message}' | grep -o 'Insufficient ar-dra-devices.example.com/gpu'\n# → Insufficient ar-dra-devices.example.com/gpu\nkubectl patch node kc-worker2 --subresource=status --type=json -p \"[{\\\"op\\\":\\\"remove\\\",\\\"path\\\":\\\"$P\\\"}]\" >/dev/null\nkubectl apply -f class.yaml -f slice.yaml >/dev/null   # DeviceClass.extendedResourceName = .../accel\nmk legacy ar-dra-devices.example.com/accel 2\nkubectl -n $TID wait --for=condition=PodScheduled pod/legacy --timeout=120s >/dev/null\nkubectl -n $TID get pod legacy -o json | jq -r '\"\\(.spec.nodeName) \\(.status.extendedResourceClaimStatus.requestMappings[0].resourceName)\"'\n# → kc-worker ar-dra-devices.example.com/accel\nkubectl -n $TID get resourceclaims -o json | jq -r '.items[0] | \"\\(.metadata.annotations[\"resource.kubernetes.io/extended-resource-claim\"]) \\([.status.allocation.devices.results[].device] | sort | join(\",\"))\"'\n# → true gpu-0,gpu-1\nkubectl delete ns $TID --wait=false >/dev/null; kubectl delete -f slice.yaml -f class.yaml >/dev/null\n~~~\n- 같은 limits 문법이라도 DRA 매핑은 스케줄러가 **특수 ResourceClaim**을 만들어 실제 장치를 할당한다 — 매니페스트 수정 없는 이행 경로(DRAExtendedResource, v1.37 GA).\n\n## 3. 고급 기능·실무 연결·최신 동향\n- 우선순위 목록(firstAvailable, GA): \"A100 1개, 없으면 T4 2개\". 관리자 접근(adminAccess, GA): 할당된 장치 모니터링. 분할 가능 장치(sharedCounters·consumesCounters, BETA): MIG 동적 분할.\n- 다수 GPU 클러스터는 아직 NVIDIA 디바이스 플러그인 + GPU Operator(벤더 DRA 드라이버 성숙도는 확인 필요). 장치 테인트(GA)로 고장 장치 격리, 소비 가능 용량(BETA)으로 장치 공유.\n- 함정 ① 드라이버 DaemonSet 장애 → 대량 FailedPrepareDynamicResources ② 클레임 delete-protection 파이널라이저로 삭제 지연 ③ CEL 오타는 \"cannot allocate all claims\"만 보이니 속성 이름부터 확인.\n- 플랫폼 팀: DeviceClass를 \"gpu-large\"·\"gpu-shared\" 카탈로그로, ResourceQuota로 테넌트 한도. 알파 기능이 계속 추가되니 게이트를 확인하고 쓴다.\n\n> 기술사 포인트: DRA를 \"표현·결정 주체·공유·분할·수명\" 5축으로 디바이스 플러그인과 비교하고, DeviceClass → ResourceSlice → ResourceClaim → 스케줄러 할당 → kubelet 준비 흐름도를 그린다.",
 "sum": "디바이스 플러그인은 확장 자원을 정수 개수로만 광고해 속성 선택·공유·분할이 어렵다. DRA는 드라이버가 ResourceSlice로 장치 속성을 게시하고, 사용자가 DeviceClass와 CEL 선택자로 ResourceClaim을 만들면 kube-scheduler가 스케줄링 사이클에서 장치와 노드를 함께 할당하며 kubelet은 드라이버로 준비만 한다(v1.34 GA). DeviceClass.extendedResourceName(v1.37 GA)으로 기존 limits 문법을 DRA로 충족해 이행할 수 있다.",
 "essay": {
  "q": "AI 워크로드 확산에 따른 쿠버네티스 장치 관리에 대하여 다음을 설명하시오. 가. 디바이스 플러그인 방식의 구조와 한계 나. 동적 자원 할당(DRA)의 API 객체와 할당 흐름 다. GPU 분할·공유 요구에 대한 DRA 기반 플랫폼 설계 방안",
  "intro": "GPU 같은 고가 장치는 개수가 아니라 속성·분할·공유 단위로 다뤄야 하며, 쿠버네티스는 이를 위해 디바이스 플러그인에서 DRA로 장치 관리 모델을 옮기고 있다.",
  "body": [
   "디바이스 플러그인: kubelet gRPC 등록, ListAndWatch·Allocate, 확장 자원 정수, 속성 선택·공유·동적 분할 불가",
   "DRA 객체: DeviceClass(CEL)·ResourceSlice(드라이버 게시)·ResourceClaim·ResourceClaimTemplate, resource.k8s.io/v1, 구조화 파라미터",
   "할당 흐름: 스케줄러 DRA 플러그인 Filter·Reserve·PreBind로 allocation·reservedFor 기록 → kubelet NodePrepareResources·CDI",
   "설계: 우선순위 목록, 분할 가능 장치(sharedCounters), 소비 가능 용량, 장치 테인트, extendedResourceName 이행, 쿼터·카탈로그"
  ],
  "concl": "DRA는 장치를 스토리지처럼 클래스·요청·할당으로 추상화해 플랫폼 팀이 GPU를 제품화할 수 있게 하며, 이행은 extendedResourceName으로 점진적으로 하는 것이 바람직하다.",
  "kw": [
   "디바이스 플러그인",
   "DRA",
   "DeviceClass",
   "ResourceSlice",
   "ResourceClaim",
   "CEL",
   "스케줄러",
   "extendedResourceName",
   "MIG"
  ]
 },
 "rel": [
  "ar-scheduler",
  "ec-ai-ml",
  "ar-kubelet"
 ]
},
{
 "id": "ar-cluster-lifecycle",
 "s": "ar",
 "area": "아키텍처·컨트롤 플레인",
 "title": "클러스터 구축·업그레이드·버전 정책",
 "kw": [
  "kubeadm",
  "phase",
  "version skew",
  "kubeadm upgrade",
  "certs renew",
  "deprecation policy",
  "drain",
  "EOL"
 ],
 "cues": [
  [
   "kubeadm init의 주요 단계(phase)를 순서대로 나열하면?",
   "preflight → certs(CA·apiserver·etcd·front-proxy 인증서) → kubeconfig(admin·super-admin·controller-manager·scheduler·kubelet) → etcd(정적 파드) → control-plane(apiserver·controller-manager·scheduler 정적 파드) → kubelet-start → wait-control-plane → upload-config(kubeadm-config·kubelet-config ConfigMap) → upload-certs → mark-control-plane → bootstrap-token → kubelet-finalize → addon(CoreDNS·kube-proxy)."
  ],
  [
   "쿠버네티스 버전 차이(version skew) 정책의 핵심 규칙은?",
   "① HA kube-apiserver 간 최대 1 마이너 차이 ② kubelet·kube-proxy는 apiserver보다 새로울 수 없고 최대 3 마이너 이전까지 ③ controller-manager·scheduler·cloud-controller-manager는 apiserver보다 새로울 수 없고 최대 1 마이너 이전 ④ kubectl은 apiserver ±1 마이너. HA에서 apiserver 버전이 섞여 있으면 가장 오래된 apiserver 기준으로 좁혀진다."
  ],
  [
   "지원되는 업그레이드 순서와 금지 사항은?",
   "apiserver(HA면 전부) → controller-manager·scheduler·cloud-controller-manager → kubelet(노드 drain 후, 선택) → kube-proxy 순. 마이너 버전을 건너뛰면 안 되고(1.36→1.38 불가), kubelet 마이너 업그레이드는 drain 없이 제자리로 하는 것을 지원하지 않는다. 3 마이너 뒤처진 kubelet이 있으면 컨트롤 플레인을 올리기 전에 먼저 올려야 한다."
  ],
  [
   "kubeadm 클러스터의 인증서 유효기간과 갱신 방법은?",
   "리프 인증서 기본 1년(certificateValidityPeriod 8760h), CA 10년(caCertificateValidityPeriod 87600h, kubeadm v1beta4 설정). kubeadm certs check-expiration으로 확인하고, kubeadm upgrade apply·node가 컨트롤 플레인 인증서를 자동 갱신하며, 수동은 kubeadm certs renew all 후 정적 파드 재시작. kubelet 클라이언트 인증서는 rotateCertificates로 CSR 기반 자동 교체된다."
  ],
  [
   "쿠버네티스 릴리스 주기와 지원 기간은?",
   "연 3회 마이너 릴리스, 최근 3개 마이너의 릴리스 브랜치를 유지하며 1.19 이후 각 마이너는 약 1년 패치 지원(+업그레이드 유예 약 2개월)을 받는다. 예: 1.37은 2026-08-26 출시, EOL 2027-10-28. 2026-12-16에 1.38.0이 나와 이 클러스터(1.37.0)는 한 단계 뒤이며, 업그레이드 전 1.37 최신 패치로 먼저 올리는 것이 권장된다."
  ],
  [
   "API 사용 중단(deprecation) 정책과 이를 탐지하는 방법은?",
   "GA API는 같은 메이저 안에서 제거되지 않고, 베타 API는 사용 중단 후 9개월 또는 3개 릴리스 중 긴 기간 제공, 새 베타 API는 기본 비활성(v1.24부터). 사용 중단 API 요청에는 응답 헤더 Warning이 붙어 kubectl이 표시하고(예: v1 Endpoints is deprecated in v1.33+), apiserver_requested_deprecated_apis 메트릭과 감사 로그 어노테이션으로 클러스터 전체 사용처를 찾는다."
  ]
 ],
 "notes": "## 1. 개념\n- 클러스터 수명주기 = 구축(bootstrap) → 운영(인증서·설정) → 업그레이드 → 폐기. kubeadm은 적합성(conformance)을 통과하는 최소 클러스터를 만드는 표준 부트스트랩 도구이고, kind·Cluster API·여러 배포판이 내부에서 쓴다(이 실습 클러스터도 kind → kubeadm).\n- 업그레이드 계획은 **릴리스 주기·지원 기간**, **버전 차이(skew)**, **API 사용 중단(deprecation)** 세 정책의 교집합으로 짠다.\n\n## 2. 구성과 원리\n| kubeadm init 단계 | 산출물 | 실패 시 증상 |\n|---|---|---|\n| preflight | 스왑·포트·cgroup·런타임 점검 | 중단 |\n| certs, kubeconfig | /etc/kubernetes/pki, admin·super-admin·controller-manager·scheduler·kubelet.conf | SAN 누락 x509 오류 |\n| etcd, control-plane | /etc/kubernetes/manifests 정적 파드 | apiserver 미기동 |\n| kubelet-start, wait-control-plane | kubelet 기동, /readyz 대기 | 타임아웃 |\n| upload-config, upload-certs | kubeadm-config·kubelet-config ConfigMap, kubeadm-certs Secret(2시간) | join 실패 |\n| mark-control-plane, bootstrap-token | 컨트롤 플레인 테인트, 부트스트랩 토큰·RBAC | 워커 join 불가 |\n| addon | CoreDNS, kube-proxy | DNS·Service 불통 |\n- join: 워커는 부트스트랩 토큰 + CA 해시로 apiserver를 검증하고 TLS 부트스트랩 CSR(signer kube-apiserver-client-kubelet)로 kubelet 인증서(CN=system:node:노드명, O=system:nodes)를 받는다. 컨트롤 플레인 join은 --certificate-key로 kubeadm-certs를 푼다.\n- super-admin.conf(system:masters)는 v1.29부터 admin.conf(kubeadm:cluster-admins)와 분리 — 비상용으로 따로 보관.\n\n### 실행 1: 버전·인증서·kubeconfig 확인 (읽기 전용)\n~~~sh\ndocker exec kc-control-plane kubeadm version -o short        # → v1.37.0\ndocker exec kc-control-plane kubeadm certs check-expiration 2>/dev/null \\\n  | awk '/^CERTIFICATE +EXPIRES/{f=1;next} /^$/{f=0} f{a[$8]=a[$8]\" \"$1} END{for(k in a) print k\":\"a[k]}' | sort\n# → ca: admin.conf apiserver apiserver-kubelet-client controller-manager.conf scheduler.conf super-admin.conf\n# → etcd-ca: apiserver-etcd-client etcd-healthcheck-client etcd-peer etcd-server\n# → front-proxy-ca: front-proxy-client\ndays() { docker exec kc-control-plane cat /etc/kubernetes/pki/$1 | openssl x509 -noout -startdate -enddate \\\n  | cut -d= -f2 | xargs -I{} date -d {} +%s | paste -sd' ' | awk '{printf \"%d일 + %d초\\n\", int(($2-$1)/86400), ($2-$1)%86400}'; }\necho \"apiserver.crt $(days apiserver.crt) / ca.crt $(days ca.crt)\"   # → apiserver.crt 365일 + 300초 / ca.crt 3650일 + 300초\ndocker exec kc-control-plane ls /etc/kubernetes | grep conf | paste -sd' '\n# → admin.conf controller-manager.conf kubelet.conf scheduler.conf super-admin.conf\ndocker exec kc-worker cat /var/lib/kubelet/pki/kubelet-client-current.pem | openssl x509 -noout -subject\n# → subject=O = system:nodes, CN = system:node:kc-worker\ndocker exec kc-control-plane kubeadm init phase --help | awk '/Available Commands/{f=1;next} /^$/{f=0} f{print $1}' | paste -sd' '\n# → addon bootstrap-token certs control-plane etcd kubeconfig kubelet-finalize kubelet-start mark-control-plane preflight show-join-command upload-certs upload-config wait-control-plane\n~~~\n- 300초가 더 붙는 것은 kubeadm이 시계 오차를 감안해 notBefore를 5분 앞당기기 때문. 1년간 업그레이드를 안 한 클러스터는 apiserver 인증서 만료로 멈춘다 — 흔한 장애다. kubelet 인증서는 rotateCertificates로 CSR 자동 교체.\n\n### 실행 2: kubeadm-config, 구성요소 버전, 사용 중단 경고\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n kube-system get cm kubeadm-config -o jsonpath='{.data.ClusterConfiguration}' \\\n  | grep -E '^(apiVersion|kubernetesVersion|certificateValidityPeriod|caCertificateValidityPeriod):|^  (podSubnet|serviceSubnet):'\n# → apiVersion: kubeadm.k8s.io/v1beta4\n# → caCertificateValidityPeriod: 87600h0m0s\n# → certificateValidityPeriod: 8760h0m0s\n# → kubernetesVersion: v1.37.0\n# →   podSubnet: 192.168.0.0/16\n# →   serviceSubnet: 10.96.0.0/16\nkubectl get nodes -o jsonpath='{range .items[*]}{.metadata.name}={.status.nodeInfo.kubeletVersion}{\"\\n\"}{end}' | paste -sd' '\n# → kc-control-plane=v1.37.0 kc-worker=v1.37.0 kc-worker2=v1.37.0\nkubectl -n kube-system get pods -l tier=control-plane -o jsonpath='{range .items[*]}{.spec.containers[0].image}{\"\\n\"}{end}' | sed 's#.*/##' | sort | paste -sd' '\n# → etcd:3.7.0-0 kube-apiserver:v1.37.0 kube-controller-manager:v1.37.0 kube-scheduler:v1.37.0\nkubectl -n $TID get endpoints 2>&1 >/dev/null | grep -o '^Warning: v1 Endpoints is deprecated in v1.33+'\n# → Warning: v1 Endpoints is deprecated in v1.33+\nkubectl get componentstatuses 2>&1 >/dev/null | grep -o '^Warning: v1 ComponentStatus is deprecated in v1.19+'\n# → Warning: v1 ComponentStatus is deprecated in v1.19+\nkubectl get --raw /metrics | grep -c 'apiserver_requested_deprecated_apis{group=\"\",removed_release=\"\",resource=\"endpoints\",subresource=\"\",version=\"v1\"} 1'   # → 1\nkubectl delete ns $TID --wait=false >/dev/null\n~~~\n- 사용 중단 API 요청에는 Warning 응답 헤더가 붙고, apiserver_requested_deprecated_apis의 removed_release로 다음 버전에서 사라질 API 사용처를 찾는다. 저장된 객체의 버전 이전은 StorageVersionMigrator(storagemigration.k8s.io/v1, 이 클러스터 GA).\n\n### 실행 3: skew 검사기와 업그레이드 경로\n~~~python\ndef minor(v): return int(v.lstrip('v').split('.')[1])\nRULE = {'kubelet': (3, 0), 'kube-proxy': (3, 0), 'controller-manager': (1, 0), 'scheduler': (1, 0), 'kubectl': (1, 1)}\ndef check(apiservers, comps):\n    lo, hi = min(map(minor, apiservers)), max(map(minor, apiservers))\n    print('apiserver HA:', 'OK' if hi - lo <= 1 else '위반')\n    for name, v in comps:\n        older, newer = RULE[name]          # 하한은 최신 apiserver 기준, 상한은 최저 apiserver 기준\n        print(f'{name} {v}:', 'OK' if hi - older <= minor(v) <= lo + newer else '위반')\ncheck(['v1.38.0', 'v1.37.4'], [('kubelet', 'v1.35.2'), ('kubelet', 'v1.34.9'), ('controller-manager', 'v1.38.0'),\n                               ('scheduler', 'v1.37.4'), ('kubectl', 'v1.38.1'), ('kubectl', 'v1.36.0')])\nprint('업그레이드 경로:', ' → '.join(f'1.{m}' for m in range(35, 39)), '(마이너 건너뛰기 금지)')\n# 출력 → apiserver HA: OK / kubelet v1.35.2: OK / kubelet v1.34.9: 위반 / controller-manager v1.38.0: 위반\n# 출력 → scheduler v1.37.4: OK / kubectl v1.38.1: OK / kubectl v1.36.0: 위반\n# 출력 → 업그레이드 경로: 1.35 → 1.36 → 1.37 → 1.38 (마이너 건너뛰기 금지)\n~~~\n- 공식 예시와 같다: apiserver가 1.38·1.37로 섞이면 kubelet 1.37·1.36·1.35, 제어 컴포넌트 1.37만, kubectl 1.38·1.37만 허용.\n\n## 3. 업그레이드 절차와 관리형 비교\n(이 환경에서는 실행하지 않음: 공유 실습 클러스터에서 업그레이드·인증서 갱신·drain 금지)\n~~~sh-norun\nkubeadm upgrade plan                  # 가능 버전·인증서·구성 점검 (kubeadm 패키지를 먼저 목표 버전으로)\nkubeadm upgrade apply v1.38.x         # 첫 컨트롤 플레인: 정적 파드 교체 + 인증서 자동 갱신 + 애드온\nkubeadm upgrade node                  # 나머지 컨트롤 플레인·워커\nkubectl drain <node> --ignore-daemonsets  # → kubelet 패키지 갱신·재시작 → kubectl uncordon <node>\nkubeadm certs renew all               # 업그레이드 없이 만료가 다가올 때\n~~~\n| 항목 | kubeadm 자체 운영 | 관리형(EKS·GKE·AKS) |\n|---|---|---|\n| 컨트롤 플레인·etcd·인증서 | 운영자 책임 | 제공자 책임(etcd 접근 불가) |\n| 노드 업그레이드 | drain + 패키지 | 노드 그룹 롤링 교체(surge) |\n| 지원 기간 | 업스트림 약 14개월 | 표준 + 유료 연장(제공자별, 확인 필요) |\n\n## 4. 실무 연결·최신 동향\n- 정책: 연 3회 마이너, 최근 3개 마이너 유지, 각 약 1년 패치 + 약 2개월 유예. 베타 API는 사용 중단 후 9개월 또는 3릴리스 중 긴 기간 제공, 새 베타 API는 기본 비활성(v1.24부터). 업그레이드 전 현재 마이너의 최신 패치로 먼저.\n- 현황(kubernetes.io/releases): 1.38.0이 2026-12-16 출시, 1.37 EOL 2027-10-28, 1.35는 2027-02-28까지 패치. 이 클러스터(1.37.0)는 한 단계 뒤.\n- 장애 ① 인증서 만료 ② 제거된 apiVersion이 든 헬름 차트 업그레이드 실패 ③ 웹훅이 새 리소스 버전을 처리 못 함 → matchPolicy: Equivalent ④ PDB가 drain 정지 ⑤ cgroup v1 노드: v1.31부터 유지보수 모드, 최신 kubelet은 failCgroupV1 기본 true로 시작 거부 — 이 환경도 false로 우회(기본값 변경 버전은 확인 필요).\n- 플랫폼 팀: \"N−1 + 최신 패치\" 정책, 리허설 클러스터, 사용 중단 API 스캔을 CI에, 업그레이드를 Cluster API·GitOps로 선언화. 롤백은 사실상 불가하므로 etcd 스냅샷이 마지막 안전망.\n\n> 기술사 포인트: 업그레이드는 \"버전 정책 3종 → 사전 점검(사용 중단 API·인증서·웹훅·PDB) → 순서(apiserver → 제어 컴포넌트 → kubelet, 건너뛰기 금지) → etcd 스냅샷\" 흐름으로 쓰고 관리형과의 책임 경계 표를 붙인다.",
 "sum": "kubeadm은 preflight·certs·kubeconfig·etcd·control-plane·kubelet-start·upload-config·bootstrap-token·addon 단계로 클러스터를 세우고, 리프 인증서 1년·CA 10년을 발급한다. 버전 차이 정책상 kubelet은 apiserver보다 최대 3 마이너 이전, 제어 컴포넌트는 1 이전, kubectl은 ±1이며, 업그레이드는 apiserver → 제어 컴포넌트 → kubelet 순으로 마이너를 건너뛰지 않는다. 연 3회 릴리스·약 14개월 지원과 사용 중단 경고·메트릭으로 업그레이드 계획을 세운다.",
 "essay": {
  "q": "쿠버네티스 클러스터 수명주기 관리에 대하여 다음을 설명하시오. 가. kubeadm 기반 클러스터 구축 단계와 인증서 체계 나. 버전 차이(version skew) 정책과 API 사용 중단 정책 다. 무중단 업그레이드 절차와 대규모 조직의 업그레이드 운영 방안",
  "intro": "쿠버네티스는 연 3회 릴리스와 약 14개월 지원으로 빠르게 바뀌므로, 구축 방식과 버전 정책을 이해한 계획적 업그레이드가 클러스터 수명주기 관리의 핵심이다.",
  "body": [
   "구축: kubeadm init phase(preflight·certs·kubeconfig·etcd·control-plane·upload-config·bootstrap-token·addon), join과 TLS 부트스트랩, super-admin.conf 분리",
   "인증서: 리프 1년·CA 10년(v1beta4 certificateValidityPeriod), check-expiration·certs renew, upgrade 시 자동 갱신, kubelet 인증서 순환",
   "버전 정책: 릴리스 주기·EOL, skew(kubelet −3, 제어 컴포넌트 −1, kubectl ±1, HA는 최저 apiserver 기준), deprecation(베타 9개월·3릴리스, Warning 헤더, apiserver_requested_deprecated_apis)",
   "절차·운영: 최신 패치 → apiserver → 제어 컴포넌트 → drain 후 kubelet, 건너뛰기 금지, etcd 스냅샷, 웹훅 matchPolicy, PDB, N−1 정책, 관리형 책임 경계"
  ],
  "concl": "업그레이드는 연례 행사가 아니라 정책·자동화·리허설로 상시화해야 하며, 사용 중단 API 스캔과 skew 검사를 파이프라인에 넣는 것이 가장 효과적이다.",
  "kw": [
   "kubeadm",
   "phase",
   "인증서",
   "version skew",
   "deprecation",
   "drain",
   "kubeadm upgrade",
   "EOL",
   "etcd 스냅샷"
  ]
 },
 "rel": [
  "ar-control-plane",
  "op-reliability",
  "ec-multicluster"
 ]
}
);
