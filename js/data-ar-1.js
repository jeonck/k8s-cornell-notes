/* 쿠버네티스 코넬 노트 데이터 (ar1) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "ar-k8s-overview",
 "s": "ar",
 "area": "아키텍처·컨트롤 플레인",
 "title": "쿠버네티스 설계 철학과 기출 경향",
 "kw": [
  "Borg·Omega",
  "선언적 API",
  "조정 루프(reconcile loop)",
  "레벨 트리거",
  "원하는 상태·현재 상태",
  "컨트롤 플레인",
  "API 그룹",
  "릴리스 주기"
 ],
 "cues": [
  [
   "쿠버네티스의 핵심 설계 원리인 \"선언적 API + 조정 루프\"를 명령형 방식과 비교해 설명하라.",
   "사용자는 객체의 spec(원하는 상태)만 API 서버에 저장하고, 컨트롤러가 watch로 현재 상태(status·실제 자원)를 관찰해 차이를 줄이는 행동을 반복한다(관찰 → 비교 → 행동). 명령형은 \"파드 3개 실행\"이라는 동작을 한 번 수행하고 끝나지만, 선언형은 \"항상 3개\"라는 목표를 계속 유지하므로 노드 장애·파드 삭제·컨트롤러 재시작 뒤에도 자동 수렴한다. 같은 매니페스트를 여러 번 적용해도 결과가 같은 멱등성이 GitOps의 전제가 된다."
  ],
  [
   "레벨 트리거와 엣지 트리거의 차이와, 쿠버네티스가 레벨 트리거를 택한 이유는?",
   "엣지 트리거는 \"변화 이벤트\"에 반응하므로 이벤트 하나를 놓치면 상태가 영원히 어긋난다. 레벨 트리거는 \"현재 값 자체\"를 보고 원하는 값과 비교하므로 이벤트가 유실·중복·순서 뒤바뀜이 있어도 다음 관찰에서 바로잡는다. 쿠버네티스 컨트롤러는 watch 이벤트를 \"깨우는 신호\"로만 쓰고 작업 큐에는 객체 키만 넣은 뒤 최신 캐시 상태로 조정하며, 재시작 시 list로 전체 상태를 다시 읽고 주기적 resync로 보정한다."
  ],
  [
   "Borg·Omega에서 쿠버네티스가 이어받은 것과 바꾼 것을 쓰라.",
   "이어받은 것: ① 함께 배치되는 컨테이너 묶음(Borg alloc → 파드) ② 레이블 기반 그룹화 ③ Omega의 공유 상태 저장소 + 낙관적 동시성 제어. 바꾼 것: ① 모든 컴포넌트가 etcd가 아니라 API 서버만 거치게 해 검증·인가·버전 변환을 한곳에 모음 ② 파드마다 IP(IP-per-pod)로 포트 충돌 제거 ③ 작은 컨트롤러들의 협업(choreography)과 CRD로 열린 확장 ④ 오픈소스·벤더 중립(CNCF)."
  ],
  [
   "쿠버네티스 구성요소 지도를 컨트롤 플레인·노드·애드온으로 나누어 쓰라.",
   "컨트롤 플레인: kube-apiserver(유일한 etcd 클라이언트, 인증·인가·어드미션), etcd(상태 저장), kube-scheduler(파드 → 노드 바인딩), kube-controller-manager(내장 컨트롤러), cloud-controller-manager(클라우드 의존 컨트롤러). 노드: kubelet(파드 수명주기, CRI 호출), 컨테이너 런타임(containerd 등), kube-proxy(서비스 → iptables·IPVS·nftables 규칙). 애드온: CNI(Calico 등), CoreDNS, metrics-server, Ingress·Gateway 컨트롤러, CSI 드라이버."
  ],
  [
   "쿠버네티스가 해결하지 않는 것(PaaS와의 차이)을 3가지 이상 쓰라.",
   "① 소스 코드 배포·애플리케이션 빌드를 하지 않는다(CI는 외부) ② DB·메시지 큐 같은 애플리케이션 수준 서비스를 기본 제공하지 않는다 ③ 로깅·모니터링·경보 솔루션을 강제하지 않는다 ④ 설정 언어(Jsonnet 등)를 정하지 않는다 ⑤ 머신 구성·유지보수·자가 복구를 하지 않는다. 즉 플랫폼을 만드는 플랫폼이며, 그 위의 개발자 경험은 플랫폼 팀이 IDP·GitOps로 채운다."
  ],
  [
   "쿠버네티스 릴리스·지원 정책과 2026년 말 현황을 쓰라.",
   "마이너 릴리스는 연 3회 안팎(약 4개월 간격)이고, 1.19 이후 각 마이너는 약 1년간 패치를 받으며 최근 3개 브랜치가 유지된다. v1.37 \"Garhwal\"(2026-08-26 발표)은 개선 67개(GA 16·베타 23·알파 27), v1.38은 2026-12-16에 나왔다. 실습 클러스터는 v1.37.0(Go 1.26.6)이며, 업그레이드는 한 번에 마이너 하나씩 컨트롤 플레인 → 노드 순서로 한다."
  ]
 ],
 "notes": "## 1. 정의와 계보\n- 쿠버네티스는 워크로드를 **선언적 API**로 기술하면 **컨트롤러의 조정 루프**가 클러스터를 그 상태로 끌고 가는 컨테이너 오케스트레이션 시스템이다. 2014년 Google 공개, 2015년 1.0과 함께 CNCF 첫 프로젝트.\n- 계보: Borg(alloc·레이블) → Omega(공유 상태·낙관적 동시성) → Kubernetes(API 서버 중심). 근거: \"Borg, Omega, and Kubernetes\"(ACM Queue, 2016).\n\n## 2. 설계 원리: 선언적 API·조정 루프·레벨 트리거\n~~~text\n 사용자/GitOps ──apply(spec)──▶ kube-apiserver ──저장──▶ etcd\n                                   │ watch(list+watch, resourceVersion)\n          ┌────────────────────────┼─────────────────────────┐\n     controller-manager        scheduler                  kubelet\n   관찰 → 비교(spec vs status) → 행동(생성·삭제·바인딩·실행) → status 기록\n          └───────────── 다음 관찰에서 다시 비교(수렴할 때까지) ──┘\n~~~\n- **원하는 상태(spec)**와 **현재 상태(status)**를 분리하고 컨트롤러는 차이만 줄인다. 컴포넌트는 API 객체로만 협업(choreography)하므로 하나가 죽어도 나머지는 돈다.\n- **레벨 트리거**: watch 이벤트는 \"깨우는 신호\"일 뿐 판단은 최신 상태로 한다. 유실·중복에 강하고 재시작 시 list로 다시 읽는다.\n- **낙관적 동시성**: 낡은 resourceVersion으로 쓰면 409 Conflict → 다시 읽고 재시도.\n- **확장성**: CRD + 컨트롤러(오퍼레이터)로 같은 패턴을 사용자 도메인에 적용.\n\n## 3. 구성요소 지도\n| 층 | 구성요소 | 핵심 책임 |\n|---|---|---|\n| 컨트롤 플레인 | kube-apiserver | 인증·인가·어드미션, etcd 유일 클라이언트, watch 캐시 |\n| 컨트롤 플레인 | etcd | 클러스터 상태(키-값, Raft) |\n| 컨트롤 플레인 | kube-scheduler | 미배정 파드 → 노드 바인딩 |\n| 컨트롤 플레인 | kube-controller-manager | Deployment·ReplicaSet·Node·Job 등 내장 컨트롤러 |\n| 컨트롤 플레인 | cloud-controller-manager | 노드·라우트·LoadBalancer 등 클라우드 연동 |\n| 노드 | kubelet | 파드 동기화, CRI·CNI·CSI 호출, 상태 보고 |\n| 노드 | containerd(CRI) | 이미지·샌드박스·컨테이너 실행 |\n| 노드 | kube-proxy | Service → iptables·IPVS·nftables 규칙 |\n| 애드온 | CNI·CoreDNS·CSI·Ingress/Gateway | 네트워크·이름·스토리지·L7 |\n\n## 4. 해결하는 문제와 하지 않는 것\n| 해결함 | 하지 않음 |\n|---|---|\n| 빈 패킹 스케줄링·자가 치유·수평 확장 | 소스 빌드·CI |\n| 서비스 디스커버리·롤링 업데이트·롤백 | DB·메시지 큐 등 미들웨어 |\n| Secret·ConfigMap·스토리지 오케스트레이션 | 로깅·모니터링·설정 언어 강제 |\n| CRD로 플랫폼 확장 | 머신 구성·OS 패치 |\n\n## 5. 실행: 버전·구성요소·API 그룹 직접 보기\n~~~sh\nkubectl get --raw /version | jq -r '\"\\(.gitVersion) \\(.goVersion) \\(.platform)\"'   # → v1.37.0 go1.26.6 linux/amd64\nkubectl get nodes -o jsonpath='{range .items[*]}{.metadata.name} {.status.nodeInfo.containerRuntimeVersion}{\"\\n\"}{end}'\n# → kc-control-plane containerd://2.3.4\n# → kc-worker containerd://2.3.4\n# → kc-worker2 containerd://2.3.4\nkubectl get --raw '/api/v1/namespaces/kube-system/pods?labelSelector=tier%3Dcontrol-plane' \\\n  | jq -r '.items[].metadata.labels.component' | sort | paste -sd' '\n# → etcd kube-apiserver kube-controller-manager kube-scheduler\nkubectl -n kube-system get ds,deploy -o name | sort | paste -sd' '\n# → daemonset.apps/calico-node daemonset.apps/kube-proxy deployment.apps/calico-kube-controllers deployment.apps/coredns\nkubectl get crd -o jsonpath='{range .items[*]}{.spec.group}{\"\\n\"}{end}' | sort -u > crd-groups.txt\nkubectl get --raw /apis | jq -r '.groups[].name' | sort -u | grep -vxFf crd-groups.txt | grep -Evc '(ar|op|ec)-'   # → 21\nkubectl get --raw /api/v1 | jq -r '.resources[].name | select(startswith(\"pods/\"))' | paste -sd' '\n# → pods/attach pods/binding pods/ephemeralcontainers pods/eviction pods/exec pods/log pods/portforward pods/proxy pods/resize pods/status\n~~~\n- 내장 API 그룹 21개 + 코어(v1)(CRD 그룹 제외). 파드 서브리소스에 binding(스케줄러의 쓰기 경로)·eviction·resize가 보인다.\n\n## 6. 실행: 조정 루프와 레벨 트리거 관찰\n~~~yaml\n# file: app.yaml\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: app\nspec:\n  replicas: 2\n  selector: {matchLabels: {app: app}}\n  template:\n    metadata: {labels: {app: app}}\n    spec:\n      terminationGracePeriodSeconds: 0\n      containers:\n      - name: c\n        image: busybox:1.37-musl\n        imagePullPolicy: IfNotPresent\n        command: [\"sleep\", \"3600\"]\n        resources: {requests: {cpu: 10m, memory: 16Mi}}\n~~~\n\n~~~sh\nkload busybox:1.37-musl\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f app.yaml >/dev/null\nkubectl -n $TID rollout status deploy/app --timeout=180s >/dev/null\nbefore=$(kubectl -n $TID get pods -l app=app -o name | sort)\nvictim=$(echo \"$before\" | head -1)\nkubectl -n $TID delete $victim --wait=false >/dev/null          # 현재 상태를 어긋나게\nfor i in $(seq 90); do\n  r=$(kubectl -n $TID get deploy app -o jsonpath='{.status.readyReplicas}')\n  if [ \"${r:-0}\" = 2 ] && ! kubectl -n $TID get $victim >/dev/null 2>&1; then break; fi; sleep 2\ndone\nafter=$(kubectl -n $TID get pods -l app=app -o name | sort)\necho \"spec.replicas=$(kubectl -n $TID get deploy app -o jsonpath='{.spec.replicas}') readyReplicas=$r\"   # → spec.replicas=2 readyReplicas=2\n[ \"$before\" != \"$after\" ] && echo \"ReplicaSet 컨트롤러가 빈자리를 새 파드로 채움\"   # → ReplicaSet 컨트롤러가 빈자리를 새 파드로 채움\nfor n in 5 4 3 1; do kubectl -n $TID scale deploy/app --replicas=$n >/dev/null; done   # 연달아 변경\nfor i in $(seq 90); do\n  s=$(kubectl -n $TID get deploy app -o jsonpath='{.metadata.generation} {.status.observedGeneration} {.status.replicas} {.status.readyReplicas}')\n  set -- $s; [ \"$1\" = \"$2\" ] && [ \"$3\" = 1 ] && [ \"${4:-0}\" = 1 ] && break; sleep 2\ndone\necho \"최종 replicas=$3 ready=$4, generation=observedGeneration: $([ \"$1\" = \"$2\" ] && echo 예)\"   # → 최종 replicas=1 ready=1, generation=observedGeneration: 예\nkubectl delete ns $TID --wait=false >/dev/null\n~~~\n- 중간 값(5·4·3)과 무관하게 \"지금 spec\"만 보고 1로 수렴한다. observedGeneration = generation이 \"최신 spec을 봤다\"는 표준 신호다.\n\n~~~python\n# 이벤트 유실 상황에서 엣지 트리거 vs 레벨 트리거 비교 (가상의 예)\ndesired = [3, 5, 2, 4]           # 원하는 레플리카 수 변경 이력\nlost = {1}                       # 두 번째 이벤트 유실\nedge = level = 3\nfor i in range(1, len(desired)):\n    delta = desired[i] - desired[i - 1]\n    if i not in lost:\n        edge += delta            # 엣지: 받은 변화량만\n    level = desired[i]           # 레벨: 현재 spec 전체\nprint(\"원하는 값\", desired[-1], \"엣지\", edge, \"레벨\", level)\nprint(\"엣지 트리거 영구 어긋남:\", edge != desired[-1])\n~~~\n~~~text\n원하는 값 4 엣지 2 레벨 4\n엣지 트리거 영구 어긋남: True\n~~~\n\n## 7. 기출 경향과 답안 축\n| 출제 가능 형태 | 답안에서 쓸 축 |\n|---|---|\n| 컨테이너 오케스트레이션 구성요소와 동작 | 구성도 + 요청 흐름 단계표 + 조정 루프 |\n| 클라우드 네이티브·CNCF | 불변 인프라·선언적 API·관측 가능성, CNCF 성숙도 |\n| MSA 운영 플랫폼 | Service·Gateway·메시·오토스케일링·GitOps |\n| 컨테이너·쿠버네티스 보안 | 4C, RBAC·PSA·NetworkPolicy·공급망 |\n| 플랫폼 엔지니어링 | CRD 셀프서비스 API, 골든 패스 |\n- 단독 기출 회차는 확인하지 못해 \"출제 가능 형태\"로 대비한다(컴시응 140회 1교시 서버리스 출제는 확인됨).\n\n## 8. 실무 연결·최신 동향\n- 릴리스: 연 3회 안팎, 마이너별 약 1년 패치. v1.37 \"Garhwal\"(2026-08-26, 개선 67개: GA 16·베타 23·알파 27), v1.38(2026-12-16). 이 클러스터에서 EtcdRangeStream·WatchList 베타 켜짐을 메트릭으로 확인.\n- 장애 패턴: 명령형 스크립트와 GitOps 조정기가 서로 덮어쓰는 \"두 주인\" 문제 → 필드 소유권(SSA)·단일 진실 원천으로 정리.\n- 플랫폼 팀: 표준 묶음(네임스페이스·쿼터·RBAC·정책)을 CRD로 감싸 셀프서비스로 제공하는 것이 IDP의 핵심.\n- 대규모: watch 수가 늘면 API 서버 메모리·APF 한도가 병목 → informer 캐시 공유, list 대신 watch.\n\n> 기술사 포인트: \"선언적 API + 레벨 트리거 조정 루프 + API 서버 단일 관문\"을 한 장의 구성도로 그리고, Borg·Omega 대비 바뀐 점과 하지 않는 것(PaaS 아님)으로 경계를 그으면 오케스트레이션 문제의 서론·본론 뼈대가 완성된다.",
 "sum": "쿠버네티스는 원하는 상태를 선언적 API로 저장하면 여러 컨트롤러가 레벨 트리거 조정 루프로 현재 상태를 그쪽으로 수렴시키는 오케스트레이션 시스템이다. Borg·Omega의 파드·레이블·공유 상태를 이어받되 API 서버 단일 관문과 CRD 확장으로 열린 플랫폼이 됐고, 빌드·미들웨어·모니터링은 하지 않는 \"플랫폼을 만드는 플랫폼\"이다. 2026년 말 v1.38까지 나왔고 실습 클러스터는 v1.37.0이다.",
 "essay": {
  "q": "컨테이너 오케스트레이션 플랫폼인 쿠버네티스에 대하여 다음을 설명하시오. 가. 선언적 API와 조정 루프(레벨 트리거)의 동작 원리 나. 컨트롤 플레인·노드·애드온 구성요소와 역할 다. Borg·Omega 대비 설계 차이와 쿠버네티스가 해결하지 않는 영역, 플랫폼 엔지니어링 관점의 시사점",
  "intro": "컨테이너 수가 수천 개로 늘면 명령형 운영으로는 상태를 유지할 수 없어, 원하는 상태를 선언하고 시스템이 수렴시키는 방식이 필요하다.",
  "body": [
   "선언적 API(spec·status 분리)와 관찰 → 비교 → 행동 조정 루프, 레벨 트리거·낙관적 동시성(resourceVersion)",
   "구성도: kube-apiserver·etcd·scheduler·controller-manager·cloud-controller-manager / kubelet·CRI·kube-proxy / CNI·CoreDNS·CSI",
   "Borg·Omega 비교표(파드·레이블 계승, API 서버 단일 관문·IP-per-pod·CRD 확장)와 PaaS가 아닌 이유",
   "릴리스 정책(연 3회·약 1년 지원)과 IDP·GitOps로 상위 경험을 채우는 플랫폼 팀 역할"
  ],
  "concl": "쿠버네티스의 가치는 컨테이너 실행이 아니라 \"조정 루프라는 패턴\"을 표준 API로 제공하는 데 있으며, 조직은 그 위에 셀프서비스 플랫폼을 쌓아야 한다.",
  "kw": [
   "선언적 API",
   "조정 루프",
   "레벨 트리거",
   "resourceVersion",
   "kube-apiserver",
   "etcd",
   "Borg",
   "CRD",
   "플랫폼 엔지니어링"
  ]
 },
 "rel": [
  "ar-control-plane",
  "ar-controllers",
  "ec-answer-writing"
 ]
},
{
 "id": "ar-control-plane",
 "s": "ar",
 "area": "아키텍처·컨트롤 플레인",
 "title": "컨트롤 플레인 구성요소와 요청 흐름",
 "kw": [
  "kube-apiserver",
  "kube-scheduler",
  "kube-controller-manager",
  "cloud-controller-manager",
  "정적 파드(static pod)",
  "Lease 리더 선출",
  "스택형 etcd",
  "binding"
 ],
 "cues": [
  [
   "컨트롤 플레인 5개 구성요소의 역할과 확장 방식(active-active/active-standby)을 쓰라.",
   "kube-apiserver는 REST 관문이자 etcd의 유일한 클라이언트로 상태가 없어 여러 대를 로드밸런서 뒤에 active-active로 둔다. etcd는 Raft로 복제되는 상태 저장소(홀수 멤버). kube-scheduler와 kube-controller-manager는 같은 객체를 두 번 처리하지 않도록 Lease로 리더를 뽑는 active-standby. cloud-controller-manager는 노드·라우트·LoadBalancer 등 클라우드 의존 컨트롤러를 분리한 것으로 역시 리더 선출을 쓴다."
  ],
  [
   "kubectl apply로 파드를 만들 때 컨테이너가 뜨기까지의 단계를 순서대로 쓰라.",
   "① kubectl이 GET(404 확인) 후 POST ② API 서버가 인증 → 인가 → mutating 어드미션 → 스키마 검증 → validating 어드미션 ③ etcd 저장, resourceVersion 부여, watch 이벤트 발생 ④ (Deployment라면 컨트롤러가 ReplicaSet·Pod 생성) ⑤ 스케줄러가 nodeName 빈 파드를 watch해 필터·스코어 후 pods/binding으로 nodeName 기록 ⑥ kubelet이 자기 노드 파드를 watch해 CRI RunPodSandbox → CNI ADD → 이미지 풀 → Create/Start ⑦ kubelet이 status(phase·조건·IP) 보고."
  ],
  [
   "정적 파드(static pod)의 동작과 컨트롤 플레인을 정적 파드로 띄우는 이유는?",
   "kubelet이 staticPodPath(kubeadm 기본 /etc/kubernetes/manifests)의 매니페스트를 API 서버 없이 직접 실행하고, API에는 읽기 전용 미러 파드(kubernetes.io/config.mirror 어노테이션, ownerReference kind Node)를 올린다. API 서버 자신이 아직 없을 때도 뜰 수 있어 부트스트랩의 닭-달걀 문제를 풀고, 파일 수정만으로 재시작·업그레이드가 된다. 미러 파드를 지워도 kubelet이 다시 만들며, 실제 변경은 매니페스트 파일로만 한다."
  ],
  [
   "Lease 기반 리더 선출의 동작과 기본 타이밍 값은?",
   "coordination.k8s.io/v1 Lease 객체의 holderIdentity·renewTime을 리더가 주기적으로 갱신하고, 후보들은 leaseDurationSeconds가 지나도록 갱신이 없으면 resourceVersion 기반 낙관적 갱신(CAS)으로 인수한다. 기본값은 leaseDuration 15s, renewDeadline 10s, retryPeriod 2s이고, 리더가 갱신에 실패하면 스스로 종료해 이중 리더를 막는다. 인수까지 최대 약 15초 공백이 생긴다."
  ],
  [
   "HA 구성에서 스택형 etcd와 외부 etcd를 비교하라.",
   "스택형은 컨트롤 플레인 노드마다 etcd를 함께 두어 노드 수가 적고 설정이 단순하지만, 노드 하나를 잃으면 API 서버와 etcd 멤버를 함께 잃는다(결합된 장애 도메인). 외부 etcd는 etcd 전용 노드 3·5대를 따로 두어 장애를 분리하고 etcd 디스크·자원을 독립적으로 튜닝할 수 있지만 노드 수와 운영 부담이 늘어난다. 둘 다 컨트롤 플레인 최소 3대, API 서버 앞 로드밸런서가 필요하다."
  ],
  [
   "컨트롤 플레인 구성요소별 장애 시 클러스터에 미치는 영향을 쓰라.",
   "API 서버 전체 장애: 이미 뜬 파드와 kube-proxy 규칙은 계속 동작하지만 배포·스케일·자가 치유·kubectl이 모두 멈춘다. etcd 쿼럼 상실: 쓰기가 불가해 API 서버 쓰기 요청이 실패한다. 스케줄러 장애: 새 파드가 Pending에 머문다. 컨트롤러 매니저 장애: 레플리카 복구·노드 장애 처리·Job 진행이 멈춘다. 즉 데이터 플레인과 컨트롤 플레인이 분리돼 \"새 변화만 멈추는\" 성질이 있다."
  ]
 ],
 "notes": "## 1. 개념\n- 컨트롤 플레인은 원하는 상태를 저장하고(etcd), 관문을 지키며(kube-apiserver), 수렴시키는(scheduler·controller-manager) 구성요소다. 데이터 플레인(노드)은 컨트롤 플레인이 멈춰도 마지막 상태로 돈다.\n- 핵심 원칙: **모든 컴포넌트는 API 서버만 호출**하고, 서로 직접 통신하지 않는다. etcd에 접근하는 것은 API 서버뿐.\n\n## 2. 구성요소와 HA 방식\n| 구성요소 | 입력(watch) | 출력(쓰기) | HA 방식 |\n|---|---|---|---|\n| kube-apiserver | 클라이언트 요청 | etcd | active-active, LB 뒤 |\n| etcd | API 서버 | 디스크(WAL·bbolt) | Raft 쿼럼(3·5대) |\n| kube-scheduler | nodeName 빈 파드, 노드 | pods/binding | Lease 리더 선출 |\n| kube-controller-manager | Deployment·RS·Node·Job 등 | 하위 객체·status | Lease 리더 선출 |\n| cloud-controller-manager | Node·Service(LB) | 클라우드 API, Node 주소 | Lease 리더 선출 |\n\n## 3. 요청 흐름 단계 추적표\n~~~text\nkubectl apply ─▶ kube-apiserver: 인증 → 인가 → mutating 어드미션 → 검증 → validating 어드미션 ─▶ etcd(resourceVersion)\n                     │ watch 이벤트\n   controller-manager ┤ (Deployment → ReplicaSet → Pod 생성)\n   kube-scheduler ────┤ nodeName 빈 파드 → Filter·Score → POST pods/binding\n   kubelet ───────────┘ spec.nodeName=자기 노드 → CRI RunPodSandbox → CNI ADD → Pull → Create → Start → status\n~~~\n| 단계 | 주체 | 관찰 가능한 흔적 |\n|---|---|---|\n| ① 요청 | kubectl | -v=6 로그의 GET 404 → POST 201 |\n| ② 저장 | kube-apiserver·etcd | resourceVersion, managedFields(kubectl-client-side-apply) |\n| ③ 스케줄 | kube-scheduler | 이벤트 Scheduled(default-scheduler), spec.nodeName |\n| ④ 네트워크 | CNI(Calico) | 파드 어노테이션 cni.projectcalico.org/podIP, managedFields calico |\n| ⑤ 실행 | kubelet → containerd | 이벤트 Pulled·Created·Started(kubelet) |\n| ⑥ 보고 | kubelet | status.phase Running, 조건 Ready, managedFields kubelet(status) |\n\n## 4. 실행: 정적 파드로 뜨는 컨트롤 플레인\n~~~sh\ndocker exec kc-control-plane ls /etc/kubernetes/manifests | paste -sd' '\n# → etcd.yaml kube-apiserver.yaml kube-controller-manager.yaml kube-scheduler.yaml\ndocker exec kc-control-plane cat /var/lib/kubelet/config.yaml | grep '^staticPodPath'   # → staticPodPath: /etc/kubernetes/manifests\ndocker exec kc-control-plane grep -hoE -- '--(authorization-mode|enable-admission-plugins|etcd-servers|service-cluster-ip-range)=[^ ]+' \\\n  /etc/kubernetes/manifests/kube-apiserver.yaml\n# → --authorization-mode=Node,RBAC\n# → --enable-admission-plugins=NodeRestriction\n# → --etcd-servers=https://127.0.0.1:2379\n# → --service-cluster-ip-range=10.96.0.0/16\ndocker exec kc-control-plane grep -hoE -- '--(leader-elect|bind-address|controllers)=[^ ]+' \\\n  /etc/kubernetes/manifests/kube-scheduler.yaml /etc/kubernetes/manifests/kube-controller-manager.yaml | sort -u | paste -sd' '\n# → --bind-address=127.0.0.1 --controllers=*,bootstrapsigner,tokencleaner --leader-elect=true\nkubectl -n kube-system get pod kube-apiserver-kc-control-plane \\\n  -o jsonpath='{.metadata.annotations.kubernetes\\.io/config\\.source} {.metadata.ownerReferences[0].kind}/{.metadata.ownerReferences[0].name} {.spec.priorityClassName}{\"\\n\"}'\n# → file Node/kc-control-plane system-node-critical\n~~~\n- etcd-servers가 127.0.0.1인 것은 **스택형** 구성(같은 노드의 etcd). 미러 파드의 소유자가 Node인 점, config.source=file이 정적 파드의 표식이다.\n\n## 5. 실행: Lease로 리더 확인\n~~~sh\nfor l in kube-scheduler kube-controller-manager; do\n  kubectl -n kube-system get lease $l -o jsonpath='{.metadata.name} {.spec.leaseDurationSeconds}s holder={.spec.holderIdentity}{\"\\n\"}' | sed -E 's/_[0-9a-f-]+$//'\ndone\n# → kube-scheduler 15s holder=kc-control-plane\n# → kube-controller-manager 15s holder=kc-control-plane\nt1=$(kubectl -n kube-system get lease kube-scheduler -o jsonpath='{.spec.renewTime}'); sleep 5\nt2=$(kubectl -n kube-system get lease kube-scheduler -o jsonpath='{.spec.renewTime}')\n[ \"$t1\" != \"$t2\" ] && echo \"리더가 renewTime을 계속 갱신\"           # → 리더가 renewTime을 계속 갱신\nkubectl -n kube-system get lease -l apiserver.kubernetes.io/identity=kube-apiserver -o jsonpath='{range .items[*]}API 서버 identity Lease {.spec.leaseDurationSeconds}s{\"\\n\"}{end}'\n# → API 서버 identity Lease 3600s\nkubectl -n kube-node-lease get lease -o jsonpath='{range .items[*]}{.metadata.name} {.spec.leaseDurationSeconds}s{\"\\n\"}{end}'\n# → kc-control-plane 40s\n# → kc-worker 40s\n# → kc-worker2 40s\n~~~\n- holderIdentity의 UUID는 지우고 봤다. API 서버는 리더 선출 대신 **identity Lease**(인스턴스 식별용)를 쓰고, 노드 Lease(40s)는 kubelet 하트비트로 노드 장애 판정의 근거다.\n\n## 6. 실행: 파드 하나가 지나가는 길 관찰\n~~~yaml\n# file: web.yaml\napiVersion: v1\nkind: Pod\nmetadata:\n  name: web\nspec:\n  terminationGracePeriodSeconds: 0\n  containers:\n  - name: c\n    image: busybox:1.37-musl\n    imagePullPolicy: IfNotPresent\n    command: [\"sleep\", \"3600\"]\n    resources: {requests: {cpu: 10m, memory: 16Mi}}\n~~~\n\n~~~sh\nkload busybox:1.37-musl\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nrv=$(kubectl get --raw \"/api/v1/namespaces/$TID/pods\" | jq -r .metadata.resourceVersion)\nkubectl get --raw \"/api/v1/namespaces/$TID/pods?watch=1&resourceVersion=$rv&timeoutSeconds=60\" > watch.jsonl &\nwpid=$!\nkubectl -n $TID apply -f web.yaml                                 # → pod/web created\nkubectl -n $TID wait --for=condition=Ready pod/web --timeout=180s >/dev/null\nsleep 2; kill $wpid 2>/dev/null || true; wait $wpid 2>/dev/null || true\njq -r 'if (.object.spec.nodeName // \"\") == \"\" then \"① 저장됨: nodeName 없음\"\n       elif .object.status.phase != \"Running\" then \"② 스케줄러 바인딩: nodeName 있음, Pending\"\n       else \"③ kubelet 실행·보고: Running\" end' watch.jsonl | awk '!seen[$0]++'\n# → ① 저장됨: nodeName 없음\n# → ② 스케줄러 바인딩: nodeName 있음, Pending\n# → ③ kubelet 실행·보고: Running\nkubectl -n $TID get events --sort-by=.metadata.name -o jsonpath='{range .items[*]}{.reason}({.source.component}) {end}{\"\\n\"}' | sed 's/ $//'\n# → Scheduled(default-scheduler) Pulled(kubelet) Created(kubelet) Started(kubelet)\nkubectl -n $TID get pod web -o json --show-managed-fields \\\n  | jq -r '.metadata.managedFields[] | \"\\(.manager) \\(.subresource // \"-\")\"' | sort | paste -sd' '\n# → calico status kubectl-client-side-apply - kubelet status\nkubectl delete ns $TID --wait=false >/dev/null\n~~~\n- resourceVersion을 준 watch는 이후 변경을 빠짐없이 순서대로 받는다. 이벤트 이름은 \"파드명.16진 타임스탬프\"라 이름순 = 생성순. managedFields가 \"누가 무엇을 썼나\"(kubectl은 spec, CNI는 IP 어노테이션, kubelet은 status)를 보여 주며, 스케줄러의 pods/binding은 여기 남지 않는다.\n\n## 7. 실무 연결·최신 동향\n- 장애 사례: ① etcd 디스크 지연 → Lease 갱신 실패 → 리더 교체 반복 ② 웹훅 장애(failurePolicy Fail)로 파드 생성 전면 거부 ③ 인증서 만료(kubeadm 기본 1년).\n- 관리형(EKS·GKE·AKS)도 요청 흐름·Lease·어드미션 원리는 같아 진단 순서가 동일하다.\n- 대규모: API 서버는 watch 캐시로 list·watch를 흡수하고, APF(FlowSchema)로 시끄러운 클라이언트를 격리한다. 이 클러스터 메트릭에서 WatchList·EtcdRangeStream(베타)이 켜져 있어 큰 list의 메모리 피크를 줄인다.\n- CoordinatedLeaderElection(버전 혼재 업그레이드 중 리더 조율)은 이 클러스터에서 베타·꺼짐.\n\n> 기술사 포인트: 구성도 한 장 + \"kubectl → 인증·인가·어드미션 → etcd → watch → 바인딩 → kubelet → CRI\" 단계표를 그리고, 단계마다 관찰 증거(이벤트·managedFields·Lease)를 붙이면 동작 원리 문항에서 차별화된다.",
 "sum": "컨트롤 플레인은 상태 저장(etcd)·단일 관문(kube-apiserver)·수렴(scheduler·controller-manager·cloud-controller-manager)으로 나뉘며, 모든 협업은 API 객체 watch로 이뤄진다. kubeadm 클러스터는 컨트롤 플레인을 정적 파드로 띄우고, scheduler·controller-manager는 Lease(15s/10s/2s)로 리더를 뽑는 active-standby, API 서버는 active-active다. 파드 하나는 저장 → 바인딩 → kubelet 실행·보고의 단계를 거치며 이벤트·managedFields로 추적할 수 있다.",
 "essay": {
  "q": "쿠버네티스 컨트롤 플레인에 대하여 다음을 설명하시오. 가. 구성요소별 역할과 고가용성 방식(스택형·외부 etcd 비교 포함) 나. kubectl apply부터 컨테이너 실행까지 요청 처리 흐름 다. 정적 파드와 Lease 기반 리더 선출의 원리 및 구성요소 장애 시 영향",
  "intro": "컨트롤 플레인은 원하는 상태를 저장하고 수렴시키는 두뇌로, 그 구조와 요청 흐름을 이해해야 장애 지점을 좁힐 수 있다.",
  "body": [
   "구성요소 표: kube-apiserver(active-active)·etcd(Raft)·scheduler·controller-manager·cloud-controller-manager(Lease), 스택형 vs 외부 etcd",
   "요청 흐름 단계표: 인증 → 인가 → 어드미션 → etcd → watch → 스케줄(pods/binding) → kubelet → CRI·CNI → status",
   "정적 파드(staticPodPath·미러 파드)로 부트스트랩, Lease(holderIdentity·renewTime, 15s/10s/2s)와 낙관적 동시성",
   "장애 영향: API 서버·etcd 쿼럼·스케줄러·컨트롤러 매니저별 증상과 데이터 플레인 지속성"
  ],
  "concl": "컨트롤 플레인을 \"API 서버 단일 관문 + watch 기반 협업\"으로 이해하면 HA 설계와 장애 진단 모두 단계별로 좁혀 갈 수 있다.",
  "kw": [
   "kube-apiserver",
   "etcd",
   "kube-scheduler",
   "controller-manager",
   "정적 파드",
   "Lease",
   "리더 선출",
   "스택형",
   "binding"
  ]
 },
 "rel": [
  "ar-k8s-overview",
  "ar-etcd",
  "ar-apiserver-pipeline"
 ]
},
{
 "id": "ar-etcd",
 "s": "ar",
 "area": "아키텍처·컨트롤 플레인",
 "title": "etcd와 클러스터 상태 저장",
 "kw": [
  "Raft",
  "쿼럼(2f+1)",
  "MVCC",
  "revision",
  "compaction",
  "defrag",
  "/registry",
  "스냅샷 복구"
 ],
 "cues": [
  [
   "Raft 합의에서 리더 선출과 로그 복제·커밋 조건을 설명하라.",
   "모든 멤버는 follower로 시작해 리더 하트비트(etcd 기본 100ms)가 선거 타임아웃(기본 1000ms) 동안 없으면 term을 올려 candidate가 되고 과반 표를 얻으면 리더가 된다. 쓰기는 리더만 받아 로그 항목을 follower에 복제하고, 과반(쿼럼)이 디스크에 기록(fsync)했다고 응답하면 커밋·적용한다. 그래서 쓰기 지연은 \"쿼럼 중 느린 멤버의 fsync + 왕복\"에 묶인다."
  ],
  [
   "etcd 쿼럼 계산식과 짝수 멤버를 권장하지 않는 이유는?",
   "멤버 n개의 쿼럼은 ⌊n/2⌋+1, 견딜 수 있는 장애 수 f는 ⌊(n-1)/2⌋이므로 f개 장애를 견디려면 2f+1대가 필요하다. 3대는 1대, 5대는 2대 장애를 견딘다. 4대는 쿼럼이 3이라 여전히 1대만 견디면서 복제 대상과 장애 확률만 늘고, 네트워크 분할 시 2:2로 갈리면 양쪽 모두 쓰기 불가가 된다."
  ],
  [
   "etcd MVCC의 revision과 쿠버네티스 resourceVersion의 관계를 쓰라.",
   "etcd는 쓰기마다 클러스터 전역 revision을 1씩 올리고, 키마다 create_revision·mod_revision·version(수정 횟수)을 둔다. 쿠버네티스 객체의 resourceVersion은 그 키의 mod_revision이고, 목록의 resourceVersion은 읽은 시점의 전역 revision이다. 이 값으로 낙관적 동시성(같지 않으면 409 Conflict)과 \"그 revision 이후부터 watch\"가 가능하며, compaction으로 지워진 revision에서 watch하면 410 Gone(too old resource version)이 난다."
  ],
  [
   "compaction과 defrag의 차이와 운영 주의점을 쓰라.",
   "compaction은 지정 revision 이전의 과거 버전을 논리적으로 지우는 것으로, kube-apiserver가 기본 5분(--etcd-compaction-interval)마다 수행한다. 지워진 공간은 bbolt 파일 안의 빈 페이지로 남을 뿐 파일 크기는 줄지 않으며, defrag가 파일을 다시 써서 디스크에 반환한다. defrag는 해당 멤버를 잠시 멈추게 하므로 멤버별로 하나씩, 리더는 마지막에 한다. DB 크기가 할당량(기본 2GiB)을 넘으면 NOSPACE 알람으로 쓰기가 거부된다."
  ],
  [
   "/registry 키 구조와 저장 형식을 설명하라.",
   "키는 /registry/<리소스>/<네임스페이스>/<이름>(클러스터 범위는 네임스페이스 생략) 형식이고, 노드는 역사적 이름 minions, 서비스는 services/specs·services/endpoints처럼 레거시 이름이 남아 있다. 내장 리소스 값은 \"k8s\\0\" 매직 접두사가 붙은 protobuf이고, CRD 객체는 JSON으로 저장된다. 저장 시 암호화를 켜면 값이 k8s:enc:aescbc:v1:키이름: 또는 k8s:enc:kms:v2: 같은 접두사로 시작한다."
  ],
  [
   "kubeadm 스택형 클러스터에서 etcd 스냅샷 백업·복구 절차를 쓰라.",
   "백업: etcdctl snapshot save(TLS 인증서 지정)로 리더 또는 한 멤버에서 받고, 파일과 암호화 키·PKI를 함께 외부에 보관한다. 복구: ① API 서버 정지(매니페스트를 잠시 치움) ② etcdutl snapshot restore --data-dir=새 경로(3.7에서 restore·status는 etcdutl, etcdctl에는 save만) ③ etcd 정적 파드 매니페스트의 데이터 경로를 새 디렉터리로 변경 ④ 다중 멤버면 모든 멤버를 같은 스냅샷에서 새 클러스터로 복원 ⑤ API 서버 재기동 후 컨트롤러가 현재 상태와 다시 조정. 스냅샷 이후 변경은 사라지므로 RPO는 백업 주기다."
  ]
 ],
 "notes": "## 1. 개념\n- etcd는 Raft로 복제되는 강한 일관성(선형화 가능) 키-값 저장소로, 쿠버네티스의 **유일한 상태 저장소**다. 직접 붙는 것은 kube-apiserver뿐이다.\n- 내부: Raft 로그(WAL, fsync) → 적용 → MVCC(bbolt B+트리, 키는 revision) + 메모리 인덱스(키 → revision들).\n\n## 2. Raft와 쿼럼\n~~~text\n client ─write─▶ leader ──AppendEntries──▶ follower A (WAL fsync, ack)\n                   │   └─────────────────▶ follower B (WAL fsync, ack)\n                   └ 과반 ack → commit → apply(MVCC) → 응답 / watch 통지\n 하트비트 100ms, 선거 타임아웃 1000ms(기본) · term 증가로 낡은 리더 차단\n~~~\n| 멤버 수 n | 쿼럼 ⌊n/2⌋+1 | 견디는 장애 f | 비고 |\n|---|---|---|---|\n| 1 | 1 | 0 | 개발용(이 kind 클러스터) |\n| 3 | 2 | 1 | 일반 운영 최소 |\n| 4 | 3 | 1 | 이득 없음, 2:2 분할 시 쓰기 불가 |\n| 5 | 3 | 2 | 대규모·다중 영역 |\n| 7 | 4 | 3 | 복제 비용 증가 |\n\n## 3. MVCC·watch·compaction·defrag\n| 개념 | 동작 | 쿠버네티스 연결 |\n|---|---|---|\n| revision | 쓰기마다 전역 +1 | 목록의 resourceVersion |\n| mod_revision·version | 키별 마지막 수정 revision·수정 횟수 | 객체 resourceVersion = mod_revision |\n| watch | revision 이후 변경을 순서대로 스트림 | API 서버 watch 캐시가 etcd watch 하나로 다수 클라이언트에 분배 |\n| compaction | 과거 revision 논리 삭제 | API 서버가 5분마다, 낡은 rv로 watch하면 410 Gone |\n| defrag | bbolt 파일 재작성으로 공간 반환 | 멤버별 순차, 실행 중 해당 멤버 정지 |\n| quota | DB 크기 한도(기본 2GiB) | 넘으면 NOSPACE 알람 → 쓰기 거부 |\n- --max-request-bytes 기본 1.5MiB(1572864) → 객체 하나가 약 1.5MiB를 못 넘는 이유.\n\n## 4. 실행: etcd 상태·키 구조 읽기(읽기 전용)\n~~~sh\nE() { kubectl -n kube-system exec etcd-kc-control-plane -- etcdctl --cacert=/etc/kubernetes/pki/etcd/ca.crt \\\n      --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key \"$@\"; }\nE endpoint status -w json | jq -r '.[0].Status | \"version=\\(.version) 리더=\\(.leader == .header.member_id) quota=\\(.dbSizeQuota)\"'\n# → version=3.7.0 리더=true quota=2147483648\nE member list -w json | jq '.members | length'                   # → 1\nE get --prefix /registry/minions --keys-only | grep -v '^$'\n# → /registry/minions/kc-control-plane\n# → /registry/minions/kc-worker\n# → /registry/minions/kc-worker2\nE get --prefix /registry/leases/kube-system --keys-only | grep -v '^$' | grep -v apiserver-\n# → /registry/leases/kube-system/kube-controller-manager\n# → /registry/leases/kube-system/kube-scheduler\nE get /registry/crd.projectcalico.org/ippools/default-ipv4-ippool --print-value-only > crd.val\nhead -c 1 crd.val; echo \"  ← CRD 객체는 JSON\"                    # → {  ← CRD 객체는 JSON\nE snapshot --help | sed -n '/^Available Commands:/,/^$/p' | awk '/^  [a-z]/{print \"etcdctl snapshot\", $1}'   # → etcdctl snapshot save\nkubectl -n kube-system exec etcd-kc-control-plane -- etcdutl snapshot --help \\\n  | sed -n '/^Available Commands:/,/^$/p' | awk '/^  [a-z]/{print \"etcdutl snapshot\", $1}'\n# → etcdutl snapshot restore\n# → etcdutl snapshot status\n~~~\n- 멤버 1개인 개발용 구성. 노드 키 minions는 초기 명칭의 흔적. 3.7에서 스냅샷 복구·상태는 etcdutl(오프라인 도구) 몫이다.\n\n## 5. 실행: resourceVersion = mod_revision, MVCC 과거 버전 읽기\n~~~sh\nE() { kubectl -n kube-system exec etcd-kc-control-plane -- etcdctl --cacert=/etc/kubernetes/pki/etcd/ca.crt \\\n      --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key \"$@\"; }\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nfor i in $(seq 30); do kubectl -n $TID get cm kube-root-ca.crt >/dev/null 2>&1 && break; sleep 1; done\nkubectl -n $TID create configmap demo --from-literal=color=blue >/dev/null\nK=/registry/configmaps/$TID/demo\nrv1=$(kubectl -n $TID get cm demo -o jsonpath='{.metadata.resourceVersion}')\nmod1=$(E get $K -w json | jq -r '.kvs[0].mod_revision')\n[ \"$rv1\" = \"$mod1\" ] && echo \"resourceVersion = etcd mod_revision\"   # → resourceVersion = etcd mod_revision\nkubectl -n $TID patch cm demo -p '{\"data\":{\"color\":\"red\"}}' >/dev/null\nread -r cr mod ver < <(E get $K -w json | jq -r '.kvs[0] | \"\\(.create_revision) \\(.mod_revision) \\(.version)\"')\n[ \"$cr\" = \"$mod1\" ] && [ \"$mod\" -gt \"$mod1\" ] && echo \"create_revision 유지, mod_revision 증가, version=$ver\"\n# → create_revision 유지, mod_revision 증가, version=2\nE get $K --rev=$mod1 --print-value-only > old.val; E get $K --print-value-only > new.val\necho \"과거 rev: $(grep -ao 'blue' old.val) / 현재: $(grep -ao 'red' new.val)\"   # → 과거 rev: blue / 현재: red\nhead -c 3 new.val; echo \" ← 내장 리소스는 protobuf(매직 접두사)\"     # → k8s ← 내장 리소스는 protobuf(매직 접두사)\nE get --prefix /registry/configmaps/$TID/ --keys-only | grep -v '^$'\n# → /registry/configmaps/ar-etcd/demo\n# → /registry/configmaps/ar-etcd/kube-root-ca.crt\nkubectl delete ns $TID --wait=false >/dev/null\n~~~\n- 과거 revision 읽기가 MVCC다. compaction(5분 주기) 뒤의 오래된 revision은 \"required revision has been compacted\" 오류. 저장 시 암호화가 꺼져 있어 값은 평문 protobuf(상세는 op-config-secrets).\n\n~~~python\n# 쿼럼·장애 허용 계산과 Raft 커밋 인덱스(가상의 예)\nfrom math import comb\ndef quorum(n): return n // 2 + 1\nfor n in (1, 3, 4, 5, 7):\n    print(f\"n={n} 쿼럼={quorum(n)} 견디는 장애={(n - 1) // 2}\")\np = 0.99                                    # 멤버 가용성(가정)\nfor n in (3, 4, 5):\n    up = sum(comb(n, k) * p**k * (1 - p)**(n - k) for k in range(quorum(n), n + 1))\n    print(f\"n={n} 쿼럼 유지 확률={up:.6f}\")\nmatch_index = [120, 118, 97, 120, 101]     # 5멤버의 마지막 로그 번호\ncommit = sorted(match_index, reverse=True)[quorum(len(match_index)) - 1]\nprint(\"커밋 가능 인덱스 =\", commit)\n~~~\n~~~text\nn=1 쿼럼=1 견디는 장애=0\nn=3 쿼럼=2 견디는 장애=1\nn=4 쿼럼=3 견디는 장애=1\nn=5 쿼럼=3 견디는 장애=2\nn=7 쿼럼=4 견디는 장애=3\nn=3 쿼럼 유지 확률=0.999702\nn=4 쿼럼 유지 확률=0.999408\nn=5 쿼럼 유지 확률=0.999990\n커밋 가능 인덱스 = 118\n~~~\n- 4대가 3대보다 가용성이 낮다. 커밋 인덱스는 \"과반이 이미 가진 가장 큰 번호\"다.\n\n## 6. 백업·복구 절차\n(이 환경에서는 실행하지 않음: etcd 데이터 디렉터리·정적 파드 매니페스트 변경은 공유 클러스터에서 금지)\n~~~sh-norun\netcdctl --endpoints=https://127.0.0.1:2379 --cacert=ca.crt --cert=server.crt --key=server.key snapshot save /backup/snap.db\netcdutl snapshot status /backup/snap.db -w table\nmv /etc/kubernetes/manifests/kube-apiserver.yaml /tmp/          # API 서버 정지\netcdutl snapshot restore /backup/snap.db --data-dir=/var/lib/etcd-restore\n# etcd.yaml 의 hostPath(/var/lib/etcd)를 /var/lib/etcd-restore 로 바꾼 뒤 kube-apiserver.yaml 원위치\n~~~\n\n## 7. 실무 연결·최신 동향\n- 성능: WAL fsync 지연이 1순위(etcd 하드웨어 가이드: wal_fsync_duration p99 10ms 미만), 다음이 네트워크 RTT·DB 크기. 전용 SSD/NVMe와 디스크 I/O 분리가 기본.\n- 장애 사례: ① Event 폭증 → 할당량 도달 → NOSPACE로 쓰기 중단 → compaction·defrag·알람 해제 ② 대형 CRD·ConfigMap으로 list가 무거워져 API 서버 메모리 급증 ③ 다중 영역 구성에서 지연으로 리더 교체 반복.\n- 저장 시 암호화(EncryptionConfiguration, KMS v2): 값 접두사 k8s:enc:…, 백업 파일이 탈취돼도 평문 유출을 막는 것이 목적.\n- 최신: etcd v3.7.0(2026-07-08)은 RangeStream 도입, v2store 잔재 제거, protobuf 정비. 쿠버네티스 v1.37의 EtcdRangeStream(베타)이 이 클러스터에서 켜져 있음을 메트릭으로 확인(대형 list의 메모리 피크 감소).\n\n> 기술사 포인트: \"Raft(과반 fsync 커밋) → MVCC(revision = resourceVersion) → watch·compaction·defrag → 쿼럼 2f+1 표 → 백업·복구 절차\"를 한 흐름으로 쓰고, 짝수 멤버 비권장을 확률 계산으로 보이면 깊이가 드러난다.",
 "sum": "etcd는 Raft로 과반이 fsync한 로그만 커밋하는 강한 일관성 키-값 저장소로, 쿠버네티스 상태 전부를 /registry 아래 protobuf(CRD는 JSON)로 저장한다. MVCC revision이 곧 resourceVersion이 되어 낙관적 동시성과 watch를 가능하게 하며, API 서버가 5분마다 compaction하고 공간 반환은 멤버별 defrag로 한다. 쿼럼은 ⌊n/2⌋+1이라 3·5대 홀수 구성이 원칙이고, 스냅샷 save(etcdctl)·restore(etcdutl)로 백업·복구한다.",
 "essay": {
  "q": "쿠버네티스의 상태 저장소인 etcd에 대하여 다음을 설명하시오. 가. Raft 합의 알고리즘(리더 선출·로그 복제·쿼럼)과 멤버 수 설계 기준 나. MVCC·revision·watch·compaction·defrag와 쿠버네티스 resourceVersion의 관계 다. 성능 요인과 스냅샷 백업·복구 절차, 저장 시 암호화와의 관계",
  "intro": "쿠버네티스 컨트롤 플레인에서 상태를 가진 유일한 구성요소가 etcd이므로, etcd의 일관성·가용성·성능이 곧 클러스터의 한계다.",
  "body": [
   "Raft: follower·candidate·leader, term, 하트비트 100ms·선거 1000ms, 과반 fsync 후 커밋, 쿼럼 ⌊n/2⌋+1·2f+1 표와 짝수 비권장",
   "MVCC: 전역 revision, create/mod_revision·version, resourceVersion·409 Conflict·watch·410 Gone, compaction(5분)·defrag·quota 2GiB·NOSPACE",
   "/registry 키 구조와 protobuf(k8s 매직)·JSON(CRD) 저장, 암호화 접두사(k8s:enc:kms:v2)",
   "성능(WAL fsync p99 10ms 미만, 전용 SSD)과 snapshot save(etcdctl)·restore(etcdutl)·정적 파드 데이터 경로 변경 절차"
  ],
  "concl": "etcd는 \"작고 빠르고 홀수\"로 유지하는 것이 원칙이며, 정기 스냅샷과 복구 리허설, 디스크 지연 관측이 컨트롤 플레인 신뢰성의 출발점이다.",
  "kw": [
   "Raft",
   "쿼럼",
   "MVCC",
   "revision",
   "resourceVersion",
   "compaction",
   "defrag",
   "스냅샷",
   "fsync"
  ]
 },
 "rel": [
  "ar-control-plane",
  "ar-api-machinery",
  "op-reliability"
 ]
}
);
