/* 쿠버네티스 코넬 노트 데이터 (ec6) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "ec-ai-ml",
 "s": "ec",
 "area": "멀티클러스터·특수 워크로드",
 "title": "AI·ML 워크로드와 쿠버네티스",
 "kw": [
  "갱 스케줄링(gang scheduling)",
  "Kueue",
  "Indexed Job",
  "JobSet·LeaderWorkerSet",
  "DRA",
  "Workload API",
  "InferencePool",
  "AI 적합성(AI Conformance)"
 ],
 "cues": [
  [
   "학습(training)과 추론(inference) 워크로드가 쿠버네티스에 요구하는 것이 어떻게 다른가?",
   "학습은 수십~수천 GPU 워커가 동시에 떠야 하는 배치 작업이라 ①전부 아니면 전무(갱) 배치 ②큐잉·쿼터·공정 공유 ③토폴로지(같은 랙·NVLink) 인접 배치가 핵심이다. 추론은 오래 사는 서비스라 ①지연(TTFT)·처리량 기반 오토스케일 ②모델 크기 때문에 긴 콜드 스타트 ③KV 캐시를 고려한 라우팅이 핵심이다."
  ],
  [
   "파드 단위 스케줄링이 분산 학습에서 교착(deadlock)을 만드는 이유와 갱 스케줄링의 해법은?",
   "kube-scheduler는 원래 파드를 하나씩 배치하므로 두 잡이 GPU를 나눠 가지면 둘 다 필요한 워커 수를 못 채운 채 자원을 점유하고 배리어에서 무한 대기한다. 갱 스케줄링은 그룹의 최소 개수(minCount)가 동시에 들어갈 수 있을 때만 바인딩하고 아니면 하나도 바인딩하지 않는다(all-or-nothing). 업스트림은 v1.35에서 Workload API로 시작해 v1.37에 갱 스케줄링이 베타(기본 꺼짐, GenericWorkload 게이트)가 됐다."
  ],
  [
   "Kueue는 kube-scheduler를 대체하지 않고 어떻게 잡 큐잉을 구현하는가?",
   "잡을 suspend: true 상태로 받아 두고(파드 없음) ClusterQueue·LocalQueue의 쿼터와 ResourceFlavor를 보고 입장(admission)을 결정한다. 입장시킬 때 노드 셀렉터·자원 등 스케줄링 지시를 주입하고 suspend를 false로 바꾸면 Job 컨트롤러가 파드를 만들고 실제 배치는 kube-scheduler가 한다. 즉 잡 수준 입장 제어 + 파드 수준 배치의 2단 구조다."
  ],
  [
   "Indexed Job이 분산 학습 워커의 랭크(rank)를 어떻게 제공하는가?",
   "completionMode: Indexed이면 각 파드에 0~completions-1의 고유 인덱스가 붙어 JOB_COMPLETION_INDEX 환경 변수와 batch.kubernetes.io/job-completion-index 어노테이션으로 주어진다. 파드 hostname은 잡이름-인덱스가 되고 subdomain과 같은 이름의 헤드리스 서비스를 두면 train-0.train 같은 안정 DNS로 마스터 주소를 찾을 수 있다. JobSet은 이것을 여러 Job 묶음(드라이버·워커)으로 일반화한다."
  ],
  [
   "LLM 추론 서빙에서 Gateway API Inference Extension이 해결하는 문제는?",
   "일반 L7 로드밸런서는 요청을 균등 분배하지만 LLM 서버는 큐 길이·KV 캐시 사용률·LoRA 어댑터 적재 상태에 따라 지연이 크게 달라진다. Inference Extension은 InferencePool(v1.0에서 inference.networking.k8s.io GA)로 모델 서버 파드 묶음을 정의하고 엔드포인트 선택기가 이런 지표로 파드를 고른다. InferenceObjective는 아직 알파 그룹이다."
  ],
  [
   "CNCF Kubernetes AI 적합성(AI Conformance) 프로그램은 무엇을 보증하는가?",
   "2025-11-11 KubeCon NA에서 v1.0으로 출범한 인증으로, AI·ML 프레임워크를 돌리는 데 필요한 최소 기능(가속기, 네트워킹, 스케줄링, 관측, 보안, 오퍼레이터 지원 영역)을 쿠버네티스 버전별 체크리스트로 검증한다. 예로 안전한 가속기 접근(Secure Accelerator Access)과 갱 스케줄링 요구가 있다. 일반 Certified Kubernetes(API 적합성)와 별개 프로그램이다."
  ]
 ],
 "notes": "## 1. 개념\n- 학습은 **묶음(gang) 단위로만 의미가 있는 배치**, 추론은 **GPU를 오래 점유하는 서비스**다. 둘 다 \"독립 파드 여러 개\" 가정과 맞지 않는다.\n\n| 구분 | 분산 학습(training) | 추론 서빙(inference) |\n|---|---|---|\n| 수명 | 수 시간~수 주 배치, 완료가 목표 | 상시 서비스, SLO(TTFT·토큰 처리량) |\n| 배치 단위 | 워커 N개 동시(all-or-nothing) | 레플리카 단위, 멀티호스트 모델은 그룹 |\n| 핵심 문제 | 큐잉·쿼터·공정 공유, 토폴로지 | 콜드 스타트(수십 GB 모델), KV 캐시 인지 라우팅 |\n| 쿠버네티스 도구 | Indexed Job·JobSet·Kueue·Volcano·갱 스케줄링 | KServe·LeaderWorkerSet·Inference Extension·KEDA |\n\n## 2. 구성과 원리\n~~~text\nJob/JobSet(suspend) ─▶ Kueue(LocalQueue → ClusterQueue 쿼터) ─입장─▶ suspend=false\nJob 컨트롤러 ─▶ 파드 N개 ─▶ kube-scheduler(갱: PodGroup minCount) ─▶ kubelet\n                                  └ DRA(ResourceClaim) / 디바이스 플러그인 ← GPU Operator\n~~~\n- **큐잉(Kueue)**: 잡을 suspend로 받아 쿼터 안에서만 풀고, 풀 때 nodeSelector·자원을 주입한다. Volcano는 자체 스케줄러로 큐와 갱을 함께 처리한다.\n- **갱 스케줄링(업스트림)**: v1.35 Workload API로 시작, v1.37에서 갱 스케줄링·워크로드 인지 선점이 베타(**기본 꺼짐**, GenericWorkload 게이트). 파드는 spec.schedulingGroup.podGroupName으로 그룹을 가리킨다. v1.38에서 토폴로지 인지 스케줄링·CompositePodGroup이 베타.\n- **장치**: 디바이스 플러그인은 \"정수 개수\"만 광고한다. DRA(resource.k8s.io/v1)는 CEL로 속성을 골라 MIG 분할·공유를 표현한다(상세는 ar-dra-devices 노트).\n\n| 비교 | Kueue | Volcano | 업스트림 갱(Workload API) |\n|---|---|---|---|\n| 위치 | 입장 제어(스케줄러는 기본 것) | 별도 스케줄러 + 컨트롤러 | kube-scheduler 플러그인 |\n| 단위 | Workload(잡 추상화) | PodGroup·Queue | Workload·PodGroup |\n| 강점 | 쿼터·공정 공유·다중 클러스터 디스패치 | HPC 정책 다양 | 표준 API, 다른 컨트롤러가 공유 |\n\n## 3. 실행: 랭크·배리어(Indexed Job)\n~~~yaml\n# file: train.yaml\napiVersion: v1\nkind: Service\nmetadata: {name: train}\nspec: {clusterIP: None, publishNotReadyAddresses: true, selector: {job-name: train}}\n---\napiVersion: batch/v1\nkind: Job\nmetadata: {name: train}\nspec:\n  completionMode: Indexed\n  completions: 4\n  parallelism: 4\n  backoffLimit: 6\n  template:\n    spec:\n      subdomain: train\n      restartPolicy: Never\n      terminationGracePeriodSeconds: 0\n      containers:\n      - name: worker\n        image: busybox:1.36.1\n        imagePullPolicy: IfNotPresent\n        env:\n        - {name: WORLD_SIZE, value: \"4\"}\n        - name: NS\n          valueFrom: {fieldRef: {fieldPath: metadata.namespace}}\n        command: [\"sh\", \"-c\"]\n        args:\n        - |\n          for i in $(seq 0 $((WORLD_SIZE-1))); do n=0\n            until nslookup train-$i.train.$NS.svc.cluster.local >/dev/null 2>&1; do\n              n=$((n+1)); [ $n -gt 120 ] && exit 1; sleep 1; done\n          done\n          echo \"rank=$JOB_COMPLETION_INDEX world=$WORLD_SIZE host=$(hostname) 배리어 통과\"\n        resources: {requests: {cpu: 10m, memory: 16Mi}}\n~~~\n\n~~~sh\nkload busybox:1.36.1\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f train.yaml >/dev/null\nkubectl -n $TID wait --for=condition=Complete job/train --timeout=240s >/dev/null && echo \"Job Complete\"  # → Job Complete\nfor p in $(kubectl -n $TID get pods -l job-name=train --field-selector=status.phase=Succeeded -o name); do kubectl -n $TID logs \"$p\"; done | sort\n# → rank=0 world=4 host=train-0 배리어 통과\n# → rank=1 world=4 host=train-1 배리어 통과\n# → rank=2 world=4 host=train-2 배리어 통과\n# → rank=3 world=4 host=train-3 배리어 통과\nkubectl -n $TID get job train -o jsonpath='{.status.completedIndexes} {.status.succeeded}{\"\\n\"}'  # → 0-3 4\n~~~\n- 워커 하나라도 못 뜨면 나머지는 배리어에서 GPU를 쥔 채 기다린다(갱 스케줄링이 필요한 이유). 마스터 주소는 train-0.train 같은 안정 DNS.\n\n## 4. 실행: suspend로 보는 큐잉(Kueue 흉내)과 갱 기능 상태\n~~~yaml\n# file: queued.yaml\napiVersion: batch/v1\nkind: Job\nmetadata: {name: queued, labels: {kueue.x-k8s.io/queue-name: team-a}}\nspec:\n  suspend: true\n  completions: 2\n  parallelism: 2\n  template:\n    spec:\n      restartPolicy: Never\n      terminationGracePeriodSeconds: 0\n      containers:\n      - {name: c, image: busybox:1.36.1, imagePullPolicy: IfNotPresent, command: [\"echo\", \"trained\"], resources: {requests: {cpu: 50m, memory: 32Mi}}}\n~~~\n\n~~~sh\nkload busybox:1.36.1\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f queued.yaml >/dev/null\nkubectl -n $TID wait --for=condition=Suspended job/queued --timeout=60s >/dev/null\necho \"대기 중 파드 수: $(kubectl -n $TID get pods -l job-name=queued -o name | wc -l)\"   # → 대기 중 파드 수: 0\nP='/spec/template/spec'\nkubectl -n $TID patch job queued --type=json -p=\"[{\\\"op\\\":\\\"replace\\\",\\\"path\\\":\\\"$P/containers/0/resources/requests/cpu\\\",\\\"value\\\":\\\"20m\\\"},{\\\"op\\\":\\\"add\\\",\\\"path\\\":\\\"$P/nodeSelector\\\",\\\"value\\\":{\\\"kubernetes.io/os\\\":\\\"linux\\\"}}]\" >/dev/null && echo \"대기 중 수정 허용\"  # → 대기 중 수정 허용\nkubectl -n $TID patch job queued -p '{\"spec\":{\"suspend\":false}}' >/dev/null\nkubectl -n $TID wait --for=condition=Complete job/queued --timeout=180s >/dev/null && echo \"입장 후 Complete\"  # → 입장 후 Complete\nkubectl -n $TID get pods -l job-name=queued -o jsonpath='{range .items[*]}{.spec.containers[0].resources.requests.cpu} {.spec.nodeSelector}{\"\\n\"}{end}' | sort -u  # → 20m {\"kubernetes.io/os\":\"linux\"}\nif kubectl -n $TID patch job queued --type=json -p=\"[{\\\"op\\\":\\\"replace\\\",\\\"path\\\":\\\"$P/containers/0/resources/requests/cpu\\\",\\\"value\\\":\\\"30m\\\"}]\" 2>err.txt >/dev/null; then echo \"허용됨\"; else grep -o 'field is immutable' err.txt; fi  # → field is immutable\nkubectl -n $TID run g --image=busybox:1.36.1 --dry-run=server -o json --overrides='{\"spec\":{\"schedulingGroup\":{\"podGroupName\":\"train-gang\"}}}' | jq -r '.spec.schedulingGroup // \"schedulingGroup 제거됨(게이트 꺼짐)\"'  # → schedulingGroup 제거됨(게이트 꺼짐)\nkubectl get --raw /metrics | grep -E 'kubernetes_feature_enabled\\{name=\"(GenericWorkload|DynamicResourceAllocation)\"' | sed 's/kubernetes_feature_enabled//'\n# → {name=\"DynamicResourceAllocation\",stage=\"\"} 1\n# → {name=\"GenericWorkload\",stage=\"BETA\"} 0\n~~~\n- Kueue의 입장 = 대기 중 Job의 스케줄링 지시 수정 + suspend 해제. 실행 중 Job의 템플릿은 불변이다. 게이트가 꺼진 필드는 API 서버가 조용히 지운다 → 기능 사용 전 게이트 확인이 필수.\n\n~~~python\n# 파드 단위 배치 vs 갱 배치: GPU 8장(노드 2 × 4), 6워커 잡 2개가 번갈아 도착\nfrom itertools import zip_longest\nCAP, JOBS = {'gpu-a': 4, 'gpu-b': 4}, {'job-A': 6, 'job-B': 6}\ndef pod_by_pod():\n    free, got = dict(CAP), {j: 0 for j in JOBS}\n    for j in [j for pair in zip_longest(*[[j] * n for j, n in JOBS.items()]) for j in pair if j]:\n        node = next((n for n, f in free.items() if f > 0), None)\n        if node:\n            free[node] -= 1; got[j] += 1\n    return got\ndef gang():\n    left, got = sum(CAP.values()), {}\n    for j, n in JOBS.items():\n        got[j] = n if n <= left else 0; left -= got[j]\n    return got\nfor name, got in (('파드 단위', pod_by_pod()), ('갱 배치', gang())):\n    ok = [j for j in JOBS if got[j] == JOBS[j]]\n    print(f\"{name}: \" + ' '.join(f\"{j} {got[j]}/{JOBS[j]}\" for j in JOBS)\n          + f\" → 실행 가능 잡 {len(ok)}개, 유효 활용률 {sum(got[j] for j in ok) * 100 // sum(CAP.values())}%\")\n# → 파드 단위: job-A 4/6 job-B 4/6 → 실행 가능 잡 0개, 유효 활용률 0%\n# → 갱 배치: job-A 6/6 job-B 0/6 → 실행 가능 잡 1개, 유효 활용률 75%\n~~~\n\n## 5. 추론 서빙\n- KServe(2025-11 CNCF 인큐베이팅), 멀티호스트 모델은 LeaderWorkerSet(리더+워커 그룹 단위 확장). Inference Extension v1.0: InferencePool GA, 큐 길이·KV 캐시 기반 엔드포인트 선택.\n- 오토스케일: GPU 사용률은 포화 지표로 둔감 → 요청 큐 길이·배치 크기·TTFT 같은 커스텀 메트릭(HPA external/KEDA). 콜드 스타트 대책은 모델 캐시(PVC·이미지 볼륨), 최소 레플리카.\n\n## 6. 실무 연결·최신 동향\n- 장애 사례: 부분 배치 교착으로 GPU 유휴, 노드 1대 장애로 전체 잡 재시작(체크포인트 주기), 랙 분산 배치로 NCCL 대역폭 저하, 대형 이미지 풀로 디스크 압박.\n- 플랫폼 팀 관점: 팀별 쿼터(ClusterQueue)·빌려 쓰기·선점, GPU 공유(MIG·타임슬라이싱) 표준을 셀프서비스로. CNCF AI 적합성(2025-11-11 v1.0, 버전별 체크리스트)을 플랫폼 선정 기준으로.\n\n> 기술사 포인트: ①학습·추론 비교표 ②큐잉·갱·DRA·서빙 계층 구조도 ③교착·토폴로지·콜드 스타트 대응 ④Workload API 동향(v1.37 베타, 기본 꺼짐) 순서로 쓴다.",
 "sum": "AI 학습은 워커 묶음이 동시에 떠야 의미가 있어 파드 단위 스케줄링이 교착을 만들고, 이를 큐잉(Kueue의 suspend 기반 입장 제어)과 갱 스케줄링(업스트림 Workload API, v1.37 베타·기본 꺼짐)으로 푼다. Indexed Job·JobSet이 랭크와 안정 DNS를, DRA가 GPU 속성 기반 할당을 제공한다. 추론은 KServe·LeaderWorkerSet·Gateway API Inference Extension(InferencePool GA)으로 KV 캐시 인지 라우팅과 커스텀 메트릭 오토스케일을 한다.",
 "essay": {
  "q": "대규모 GPU 클러스터에서 분산 학습과 LLM 추론을 함께 운영하려 한다. 가. 파드 단위 스케줄링이 분산 학습에서 일으키는 문제와 갱 스케줄링·잡 큐잉(Kueue)의 동작 원리를 설명하시오. 나. GPU 자원 관리 방식(디바이스 플러그인 vs DRA)과 추론 서빙 구조(KServe·Inference Extension·오토스케일)를 비교하시오. 다. 플랫폼 팀 관점의 운영 전략과 업스트림 동향을 제시하시오.",
  "intro": "AI 워크로드는 묶음 단위 배치와 고가 가속기 공유가 핵심이라 기본 파드 단위 모델만으로는 교착과 낭비가 생긴다.",
  "body": [
   "학습·추론 특성 비교표와 부분 배치 교착(배리어 대기·GPU 유휴) 시나리오",
   "Kueue: suspend로 받고 ClusterQueue 쿼터·ResourceFlavor로 입장, 스케줄링 지시 주입 후 kube-scheduler가 배치 / 갱 스케줄링 minCount all-or-nothing",
   "디바이스 플러그인(정수 개수) vs DRA(DeviceClass·ResourceClaim·CEL·분할 장치), GPU Operator",
   "추론: KServe·LeaderWorkerSet, Inference Extension(InferencePool, KV 캐시 인지 라우팅), 큐 길이 기반 오토스케일·콜드 스타트 대책",
   "운영: 팀 쿼터·선점·체크포인트, 토폴로지 인지, AI 적합성 인증, Workload API(v1.35 알파→v1.37 갱 베타)"
  ],
  "concl": "큐잉·갱·DRA·추론 라우팅을 표준 API 위 셀프서비스로 묶어 GPU 유효 활용률을 핵심 지표로 관리하는 것이 AI 플랫폼의 본질이라고 본다.",
  "kw": [
   "갱 스케줄링",
   "Kueue",
   "suspend",
   "Indexed Job",
   "DRA",
   "InferencePool",
   "KV 캐시",
   "Workload API",
   "AI 적합성"
  ]
 },
 "rel": [
  "ar-dra-devices",
  "ar-workloads",
  "ec-serverless-knative"
 ]
},
{
 "id": "ec-distros-edge",
 "s": "ec",
 "area": "멀티클러스터·특수 워크로드",
 "title": "배포판·관리형·엣지 쿠버네티스",
 "kw": [
  "kubeadm",
  "k3s·kine",
  "k0s",
  "Talos",
  "OpenShift",
  "관리형(EKS·GKE·AKS)",
  "KubeEdge",
  "version skew"
 ],
 "cues": [
  [
   "쿠버네티스 \"배포판\"이 업스트림과 다른 점은 무엇이며, 무엇이 같아야 하는가?",
   "배포판은 같은 업스트림 API에 ①데이터스토어(etcd·kine/SQLite·dqlite) ②CNI·런타임 기본값 ③OS·설치·업그레이드 도구 ④부가 기능(인그레스·스토리지)을 묶은 것이다. API 동작은 같아야 하며 CNCF Certified Kubernetes 적합성 시험(conformance)으로 확인한다. 차이는 운영 모델과 책임 범위에서 난다."
  ],
  [
   "k3s가 경량인 이유를 구성 요소 관점에서 설명하면?",
   "①컨트롤 플레인·kubelet·containerd·Flannel 등을 단일 바이너리로 묶고 ②기본 데이터스토어를 kine(etcd API를 SQLite·MySQL·PostgreSQL로 번역하는 심)으로 바꿔 단일 서버는 SQLite, HA는 내장 etcd나 외부 DB를 쓰며 ③인-트리 클라우드 공급자 등 불필요한 기능을 뺐다. API는 업스트림과 같다."
  ],
  [
   "관리형 쿠버네티스(EKS·GKE·AKS)의 책임 분담에서 사용자가 여전히 책임지는 것은?",
   "공급자는 컨트롤 플레인(API 서버·etcd 가용성·패치)을 맡고 사용자는 ①노드(관리형 노드 그룹도 업그레이드 실행) ②애드온·CNI 설정 ③워크로드·RBAC·네트워크 정책 ④버전 업그레이드 시점을 책임진다. 예: EKS는 버전당 표준 지원 14개월 + 유료 연장 12개월, 연장 종료 시 컨트롤 플레인만 자동 업그레이드된다."
  ],
  [
   "버전 차이 정책(version skew)의 핵심 규칙과 업그레이드 순서는?",
   "kubelet·kube-proxy는 API 서버보다 새로우면 안 되고 최대 3 마이너 버전 오래될 수 있다. controller-manager·scheduler는 API 서버와 같거나 1 마이너 낮을 수 있고 kubectl은 ±1이다. 업그레이드는 API 서버 → controller-manager·scheduler → kubelet(드레인 후) 순서이며 API 서버는 마이너 버전을 건너뛸 수 없다."
  ],
  [
   "엣지 쿠버네티스에서 연결 끊김이 문제인 이유와 KubeEdge의 해법은?",
   "표준 노드는 Lease 갱신이 끊기면 NotReady가 되고 node.kubernetes.io/unreachable 테인트의 기본 tolerationSeconds 300초 뒤 파드가 축출된다. 엣지는 WAN 단절이 흔하므로 KubeEdge는 클라우드의 CloudCore와 엣지의 EdgeCore로 나누고 엣지에 메타데이터를 캐시해 단절 중에도 자율 운영(edge autonomy)하며 MQTT 기반 디바이스 트윈을 제공한다. KubeEdge는 2024-10 CNCF 졸업했다."
  ],
  [
   "kind 클러스터는 어떻게 만들어지며 운영 클러스터와 무엇이 다른가?",
   "kind는 노드 하나를 특권(privileged) 도커 컨테이너로 띄우고 그 안의 systemd가 containerd와 kubelet을 실행하며, kubeadm init/join으로 컨트롤 플레인을 정적 파드로 올린다. 단일 etcd 멤버, 호스트 루프백에 게시한 API 포트 등 개발·CI용이며 노드 장애 도메인·실제 커널 격리가 없다."
  ]
 ],
 "notes": "## 1. 개념\n- 배포판(distribution) = 업스트림 쿠버네티스 + 운영 선택의 묶음(데이터스토어·CNI·런타임·OS·설치/업그레이드 도구·부가 기능). API 호환은 **Certified Kubernetes 적합성 시험**으로 보증한다.\n- 선택 축: ①누가 컨트롤 플레인을 운영하나(자가 vs 관리형) ②자원·연결 제약(데이터센터 vs 엣지) ③OS까지 책임지나(Talos·OpenShift) ④지원 계약.\n\n## 2. 배포판 비교\n| 배포판 | 형태 | 데이터스토어 | 기본 네트워크·런타임 | 주 용도 |\n|---|---|---|---|---|\n| kubeadm | 업스트림 부트스트랩 도구 | etcd(스택형·외부) | CNI 직접 선택, containerd·CRI-O | 표준 자가 구축, 다른 배포판의 부품 |\n| k3s | 단일 바이너리 | kine(SQLite 기본), 내장 etcd(HA)·외부 DB | Flannel, 내장 containerd, Traefik | 엣지·IoT·소형 클러스터 |\n| k0s | 단일 바이너리·무의존 | etcd 기본, kine 옵션 | kube-router 기본(Calico 옵션) | 경량 범용, 2025 CNCF 샌드박스 |\n| MicroK8s | snap 패키지 | dqlite(HA) | 애드온으로 선택 | 개발자 워크스테이션·엣지 |\n| Talos Linux | 불변 OS + API 관리 | etcd | SSH·셸 없음, talosctl | 보안 지향 자가 운영 |\n| OpenShift | 엔터프라이즈 플랫폼 | etcd | CRI-O, OVN-Kubernetes, RHCOS | 규제 산업, 오퍼레이터 기반 운영 |\n| RKE2·Rancher | 배포판 + 멀티클러스터 관리 | 내장 etcd | Canal 기본, containerd | CIS 하드닝 기본값, 다수 클러스터 |\n| kind·minikube | 개발용 | etcd 단일 | 컨테이너·VM 노드 | 로컬 개발·CI |\n\n- **kine**: etcd gRPC API를 SQL로 번역하는 심(shim). API 서버는 etcd라고 믿고 같은 키 공간(/registry/...)을 쓴다. 대가: watch·revision을 SQL로 흉내 내므로 대규모 쓰기 부하에서는 etcd보다 불리할 수 있다(규모 판단은 공식 사이징 문서 기준).\n\n## 3. 관리형 책임 분담\n| 영역 | 공급자 | 사용자 |\n|---|---|---|\n| API 서버·etcd·스케줄러 | 가용성·백업·패치 | 접근 제어(엔드포인트 공개 범위) |\n| 노드 | 이미지 제공(관리형 노드 그룹) | 업그레이드 실행, 크기·OS 선택 |\n| CNI·DNS·kube-proxy 애드온 | 버전 제공 | 버전 맞춤·설정 |\n| 워크로드·RBAC·정책 | — | 전부 |\n| 버전 수명 | EKS 표준 14개월 + 연장 12개월(유료) | 업그레이드 시점·API 제거 대응 |\n\n- 업스트림은 최근 3개 마이너(현재 1.38·1.37·1.36)를 약 1년 패치한다. 컨트롤 플레인은 마이너를 건너뛸 수 없다.\n\n## 4. 실행: kind 클러스터 분해(노드 = 컨테이너)\n~~~sh\nfor n in $(docker ps --filter label=io.x-k8s.kind.cluster=kc --format '{{.Names}}' | sort); do\n  docker inspect \"$n\" --format '{{.Name}} 역할={{index .Config.Labels \"io.x-k8s.kind.role\"}} privileged={{.HostConfig.Privileged}} 네트워크={{.HostConfig.NetworkMode}}' | sed 's#^/##'\ndone\n# → kc-control-plane 역할=control-plane privileged=true 네트워크=kind\n# → kc-worker 역할=worker privileged=true 네트워크=kind\n# → kc-worker2 역할=worker privileged=true 네트워크=kind\ndocker inspect kc-control-plane --format '{{.Config.Image}}' | cut -d@ -f1   # → kindest/node:v1.37.0\ndocker inspect kc-control-plane --format '{{range $p, $v := .NetworkSettings.Ports}}{{$p}}{{end}}'   # → 6443/tcp\ndocker exec kc-worker cat /proc/1/comm                                       # → systemd\ndocker exec kc-worker sh -c 'pgrep -x kubelet >/dev/null && pgrep -x containerd >/dev/null && echo \"워커: containerd + kubelet\"; pgrep -x kube-apiserver >/dev/null || echo \"워커에 API 서버 없음\"'\n# → 워커: containerd + kubelet\n# → 워커에 API 서버 없음\ndocker exec kc-control-plane ls /etc/kubernetes/manifests | tr '\\n' ' '; echo\n# → etcd.yaml kube-apiserver.yaml kube-controller-manager.yaml kube-scheduler.yaml\nkubectl get nodes -o jsonpath='{range .items[*]}{.spec.providerID}{\"\\n\"}{end}'\n# → kind://docker/kc/kc-control-plane\n# → kind://docker/kc/kc-worker\n# → kind://docker/kc/kc-worker2\n~~~\n- 관리형에서는 kube-system에 컨트롤 플레인 정적 파드가 보이지 않는다. 여기서는 kubeadm이 올린 정적 파드가 그대로 보인다.\n\n## 5. 실행: kubeadm 설정과 데이터스토어\n~~~sh\ndocker exec kc-control-plane grep '^kind:' /kind/kubeadm.conf | tr '\\n' ' '; echo\n# → kind: ClusterConfiguration kind: InitConfiguration kind: JoinConfiguration kind: KubeletConfiguration kind: KubeProxyConfiguration\ndocker exec kc-control-plane grep -E '^(failCgroupV1|cgroupDriver|mode):' /kind/kubeadm.conf\n# → cgroupDriver: systemd\n# → failCgroupV1: false\n# → mode: iptables\ndocker exec kc-control-plane grep -c 'restrict_oom_score_adj = true' /etc/containerd/config.toml   # → 1\nkubectl -n kube-system get cm kubeadm-config -o jsonpath='{.data.ClusterConfiguration}' | grep -E '^(clusterName|controlPlaneEndpoint|kubernetesVersion):|dataDir' | sed 's/^ *//'\n# → clusterName: kc\n# → controlPlaneEndpoint: kc-control-plane:6443\n# → dataDir: /var/lib/etcd\n# → kubernetesVersion: v1.37.0\nkubectl -n kube-system get pod kube-apiserver-kc-control-plane -o jsonpath='{.spec.containers[0].command}' | tr ',' '\\n' | grep -o 'etcd-servers=[^\"]*'   # → etcd-servers=https://127.0.0.1:2379\nkubectl get --raw /readyz/etcd; echo                                        # → ok\nE=\"kubectl -n kube-system exec etcd-kc-control-plane -- etcdctl --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key\"\n$E endpoint status -w json | jq -r '.[0].Status.version'                    # → 3.7.0\n$E member list -w json | jq '.members | length'                             # → 1\n~~~\n- 단일 etcd 멤버 → 쿼럼 1, 장애 허용 0. k3s 단일 서버는 이 자리에 kine+SQLite가 들어간다(API 서버의 etcd-servers가 kine 소켓을 가리킴).\n\n~~~python\n# 버전 차이 정책 검사: 실제 노드 + 가상의 업그레이드 상황\nimport json, subprocess\ndef kj(*a):\n    return json.loads(subprocess.run(['kubectl', *a, '-o', 'json'], capture_output=True, text=True, check=True).stdout)\nminor = lambda v: int(v.lstrip('v').split('.')[1])\ndef kubelet_ok(api, kl):\n    d = minor(api) - minor(kl)\n    return '허용' if 0 <= d <= 3 else ('위반: kubelet이 더 새로움' if d < 0 else f'위반: {d} 마이너 차이')\napi = kj('version')['serverVersion']['gitVersion']\nfor n in sorted(kj('get', 'nodes')['items'], key=lambda x: x['metadata']['name']):\n    kl = n['status']['nodeInfo']['kubeletVersion']\n    print(n['metadata']['name'], api, kl, kubelet_ok(api, kl))\nfor kl in ('v1.38.0', 'v1.35.0', 'v1.34.0', 'v1.39.0'):\n    print('가상 API v1.38.0 / kubelet', kl, kubelet_ok('v1.38.0', kl))\nsrc, dst = 35, 38\nprint('컨트롤 플레인 1.35→1.38 경로:', ' → '.join(f'1.{m}' for m in range(src, dst + 1)), f'({dst - src}회)')\n# → kc-control-plane v1.37.0 v1.37.0 허용\n# → kc-worker v1.37.0 v1.37.0 허용\n# → kc-worker2 v1.37.0 v1.37.0 허용\n# → 가상 API v1.38.0 / kubelet v1.38.0 허용\n# → 가상 API v1.38.0 / kubelet v1.35.0 허용\n# → 가상 API v1.38.0 / kubelet v1.34.0 위반: 4 마이너 차이\n# → 가상 API v1.38.0 / kubelet v1.39.0 위반: kubelet이 더 새로움\n# → 컨트롤 플레인 1.35→1.38 경로: 1.35 → 1.36 → 1.37 → 1.38 (3회)\n~~~\n\n## 6. 엣지 쿠버네티스\n- 문제: WAN 단절 → 노드 Lease 만료 → NotReady → unreachable 테인트 tolerationSeconds 300초 후 축출. 엣지에서는 \"재연결하면 원래대로\"가 정상이어야 한다.\n- KubeEdge(2024-10 CNCF 졸업): CloudCore·EdgeCore 분리, 엣지 메타데이터 캐시로 자율 운영, MQTT 디바이스 트윈. OpenYurt는 노드 쪽 YurtHub 캐시로 같은 문제를 푼다. 소형 사이트는 k3s 단일 노드 + GitOps 풀 방식이 흔하다.\n\n## 7. 실무 연결·최신 동향\n- 장애 사례: 관리형 연장 지원 만료로 컨트롤 플레인 자동 업그레이드 → 제거된 API를 쓰던 매니페스트 실패, kubelet 3 마이너 차이 방치로 컨트롤 플레인 업그레이드 차단, 엣지 단절 후 대량 축출·재스케줄 폭주.\n- 플랫폼 팀 관점: 다수 클러스터는 배포판보다 **수명주기 자동화(Cluster API·GitOps)**와 버전 표준이 더 중요하다. 2026년 기준 업스트림 지원 1.38·1.37·1.36, 이 실습 클러스터는 kind v0.33.0의 v1.37.0.\n\n> 기술사 포인트: 배포판 문제는 비교표(형태·데이터스토어·CNI·용도) + 관리형 책임 분담표 + version skew 규칙을 세트로 쓰고, 선택 기준(운영 인력·규제·엣지 제약·지원 수명)으로 견해를 낸다.",
 "sum": "배포판은 같은 업스트림 API에 데이터스토어·CNI·런타임·OS·수명주기 도구를 묶은 것으로, 적합성 시험이 API 호환을 보증한다. k3s는 단일 바이너리와 kine(SQLite)으로, Talos는 불변 OS로, OpenShift는 엔터프라이즈 운영 묶음으로 차별화하고, 관리형은 컨트롤 플레인만 넘길 뿐 노드·애드온·업그레이드 시점은 사용자 책임이다. 엣지는 단절 시 축출을 막는 자율 운영(KubeEdge)이 핵심이며, 모든 선택은 version skew와 지원 수명 안에서 이뤄진다.",
 "essay": {
  "q": "제조사 A는 본사 데이터센터, 퍼블릭 클라우드, 공장 200곳 엣지에 쿠버네티스를 도입하려 한다. 가. 쿠버네티스 배포판(kubeadm·k3s·Talos·OpenShift 등)과 관리형 서비스의 구조적 차이를 비교하시오. 나. 엣지 환경의 제약과 경량 배포판·KubeEdge의 대응 원리를 설명하시오. 다. 버전 차이 정책과 지원 수명을 고려한 수명주기 관리 전략을 제시하시오.",
  "intro": "배포판 선택은 API가 아니라 데이터스토어·OS·운영 책임과 수명주기 모델의 선택이다.",
  "body": [
   "배포판 비교표(형태·데이터스토어·기본 CNI·런타임·용도)와 적합성 시험",
   "관리형 책임 분담(컨트롤 플레인 vs 노드·애드온·워크로드)과 지원 수명(EKS 14+12개월)",
   "엣지 제약: 단절·자원·원격 관리, k3s(kine·단일 바이너리), KubeEdge(CloudCore·EdgeCore·자율 운영·디바이스 트윈)",
   "version skew(kubelet −3 마이너, 컨트롤 플레인 건너뛰기 금지)와 업그레이드 순서, Cluster API·GitOps로 수백 클러스터 표준화"
  ],
  "concl": "본사는 관리형 또는 OpenShift, 엣지는 k3s+GitOps 풀 방식처럼 계층별로 다르게 고르되 버전 표준과 수명주기 자동화를 하나로 묶는 것이 핵심이라고 본다.",
  "kw": [
   "kubeadm",
   "k3s",
   "kine",
   "Talos",
   "OpenShift",
   "책임 분담",
   "KubeEdge",
   "version skew",
   "적합성"
  ]
 },
 "rel": [
  "ar-cluster-lifecycle",
  "ec-multicluster",
  "ar-etcd"
 ]
},
{
 "id": "ec-answer-writing",
 "s": "ec",
 "area": "CNCF 지형·플랫폼 엔지니어링",
 "title": "기술사 답안으로 정리하는 쿠버네티스",
 "kw": [
  "답안 골격",
  "구조도",
  "비교표",
  "선언적 조정",
  "요청 흐름",
  "오개념",
  "채점 키워드",
  "견해"
 ],
 "cues": [
  [
   "쿠버네티스 관련 기술사 문제는 어떤 형태로 출제될 수 있는가?",
   "단독 기출 회차는 확인하지 못했으므로 \"출제 가능 형태\"로 정리한다. ①컨테이너 오케스트레이션 구성요소와 동작 ②클라우드 네이티브·CNCF ③MSA 운영 플랫폼·서비스 메시 ④GitOps·DevOps ⑤컨테이너·쿠버네티스 보안(공급망·어드미션) ⑥오토스케일링 ⑦멀티클러스터 ⑧플랫폼 엔지니어링이 대표 유형이다. 같은 시리즈에서 컴시응 140회 1교시 서버리스 출제는 확인됐다."
  ],
  [
   "25점 서술형 답안의 표준 골격과 분량 배분은?",
   "정의(배경·필요성) → 구성도(구조도) → 동작 원리(단계 추적) → 비교표 → 적용 사례·고려사항 → 견해 순서다. 25점형은 구조도와 비교표를 각각 하나 이상 넣고 본론 비중을 가장 크게 두며, 서론·결론은 짧게 하되 결론에는 근거 있는 자기 견해(트레이드오프·발전 방향)를 쓴다. 10점 단답형은 정의·구성·특징 위주로 압축한다."
  ],
  [
   "쿠버네티스 답안에 반드시 그릴 수 있어야 하는 구조도 3가지는?",
   "①요청 흐름도: kubectl → kube-apiserver(인증·인가·어드미션) → etcd, 컨트롤러·스케줄러 워치 → kubelet → CRI → 런타임 ②선언적 조정 루프: 원하는 상태(spec)와 현재 상태(status) 비교 → 행동 ③네트워크 경로: 파드 → Service(ClusterIP) → kube-proxy 규칙 → EndpointSlice → 파드. 보안 문제는 4C 계층도, GitOps는 풀 방식 흐름도를 추가한다."
  ],
  [
   "\"Deployment를 만들면 파드가 생긴다\"를 기술사 수준으로 단계 추적하면?",
   "①kubectl이 Deployment를 API 서버에 보내 인증·인가·어드미션 후 etcd 저장 ②deployment-controller가 워치로 감지해 ReplicaSet 생성(ScalingReplicaSet) ③replicaset-controller가 파드 생성(SuccessfulCreate, spec.nodeName 없음) ④scheduler가 필터·스코어 후 바인딩(Scheduled) ⑤kubelet이 CRI로 샌드박스·컨테이너 생성(Pulled·Created·Started) 후 status 보고. 각 단계가 이벤트 reason으로 남는다."
  ],
  [
   "쿠버네티스 답안에서 자주 틀리는 개념 5가지는?",
   "①Secret은 기본적으로 base64일 뿐 암호화가 아님(저장 시 암호화는 별도 설정) ②스케줄링 기준은 limits가 아니라 requests ③NetworkPolicy는 쿠버네티스가 아니라 CNI가 집행 ④liveness 실패는 재시작, 서비스 제외는 readiness ⑤etcd는 2f+1 홀수 구성이 원칙이고 짝수는 장애 허용을 늘리지 않음."
  ],
  [
   "답안의 \"견해\"를 설득력 있게 쓰는 방법은?",
   "단순 전망이 아니라 ①트레이드오프 인정(예: 사이드카리스 메시는 자원 절감 대신 L7 기능 계층 분리) ②조건부 판단(규모·인력·규제에 따라 선택) ③측정 지표(DORA·SLO·GPU 유효 활용률) ④최신 동향 근거(예: Ingress NGINX 2026-03 유지보수 종료 → Gateway API)를 한두 문장에 담는다."
  ]
 ],
 "notes": "## 1. 출제 가능 유형 정리\n- 쿠버네티스 단독 기출 회차는 확인하지 못했다. 아래는 **출제 가능 형태**다(같은 시리즈에서 컴시응 140회 1교시 서버리스 출제는 확인). 각 유형의 상세는 같은 이름의 노트(ar-control-plane·ec-gitops 등)에서.\n\n| 유형 | 묻는 포인트 | 필수 구조도 |\n|---|---|---|\n| 오케스트레이션 구성요소 | 컨트롤 플레인·노드 역할, 요청 흐름 | 요청 흐름도 |\n| 선언적 API·조정 루프 | 원하는 상태 vs 현재 상태, 레벨 트리거 | 조정 루프도 |\n| 서비스 메시·MSA 플랫폼 | mTLS·트래픽 제어, 사이드카 vs 앰비언트 | 데이터·컨트롤 플레인 |\n| GitOps·DevOps | 풀 방식, 드리프트 자가 치유 | Git → 조정기 → 클러스터 |\n| 컨테이너 보안 | 4C, RBAC·PSA·어드미션·공급망 | 4C 계층도·어드미션 단계 |\n| 오토스케일링 | HPA 공식·VPA·CA·Karpenter·KEDA | 메트릭 파이프라인 |\n| 멀티클러스터 | Cluster API, 연합 방식 비교 | 관리·워크로드 클러스터 |\n| 플랫폼 엔지니어링 | 골든 패스·IDP·셀프서비스 API | IDP 계층도 |\n\n## 2. 답안 골격\n~~~text\nⅠ. 개요   정의 1~2줄 + 등장 배경(문제) + 필요성\nⅡ. 구성   구조도(박스·화살표, 컴포넌트 이름은 원어) + 구성요소 표(역할)\nⅢ. 원리   단계 추적 ①→②→③ (누가 무엇을 워치·조정하나)\nⅣ. 비교   대안 2~3개 비교표(구조·장단점·적용 조건)\nⅤ. 적용   사례·고려사항(장애 지점, 대규모 함정, 보안)\nⅥ. 견해   트레이드오프 + 조건부 판단 + 최신 동향 근거\n~~~\n- 25점형: 구조도 1개 이상 + 비교표 1개 이상, 본론에 분량 대부분. 10점형: 정의·구성·특징을 표 하나로 압축.\n\n## 3. 필수 구조도: 요청 흐름\n~~~text\nkubectl ─HTTPS─▶ kube-apiserver ─[인증 → 인가(Node·RBAC) → 변이 어드미션 → 스키마 검증 → 검증 어드미션]─▶ etcd\n                      ▲ watch                                       ▲ watch\n        deployment-controller ─▶ ReplicaSet ─▶ replicaset-controller ─▶ Pod(nodeName 없음)\n                                                     kube-scheduler ─(필터·스코어·바인딩)─▶ Pod.spec.nodeName\n                                                     kubelet ─CRI─▶ containerd ─▶ runc(샌드박스 pause + 컨테이너)\n~~~\n\n## 4. 실행: 구조도용 사실 수집 스크립트\n~~~sh\napi=$(kubectl -n kube-system get pod kube-apiserver-kc-control-plane -o json)\nflag() { echo \"$api\" | jq -r --arg f \"--$1=\" '.spec.containers[0].command[] | select(startswith($f)) | sub(\"^--[^=]+=\";\"\")'; }\nimg() { kubectl -n kube-system get \"$1\" -o jsonpath='{.spec.template.spec.containers[0].image}' | sed 's#.*/##'; }\nkp=$(kubectl -n kube-system get cm kube-proxy -o jsonpath='{.data.config\\.conf}')\necho \"서버 버전: $(kubectl version -o json | jq -r .serverVersion.gitVersion)\"\nkubectl get nodes -o json | jq -r '.items[] | \"노드: \\(.metadata.name) \\(if .metadata.labels[\"node-role.kubernetes.io/control-plane\"] != null then \"control-plane\" else \"worker\" end) \\(.status.nodeInfo.kubeletVersion) \\(.status.nodeInfo.containerRuntimeVersion)\"' | sort\necho \"정적 파드: $(kubectl -n kube-system get pods -l tier=control-plane -o jsonpath='{.items[*].metadata.labels.component}' | tr ' ' '\\n' | sort | xargs)\"\necho \"etcd: $(kubectl -n kube-system get pod etcd-kc-control-plane -o jsonpath='{.spec.containers[0].image}' | sed 's#.*/##') $(flag etcd-servers)\"\necho \"인가: $(flag authorization-mode)  추가 어드미션: $(flag enable-admission-plugins)\"\necho \"서비스 CIDR: $(flag service-cluster-ip-range)  파드 CIDR: $(awk '/clusterCIDR/{print $2}' <<<\"$kp\")\"\necho \"kube-proxy: $(img ds/kube-proxy) $(awk '/^mode:/{print $2}' <<<\"$kp\") / CNI: calico $(img ds/calico-node) / DNS: $(img deploy/coredns)\"\n# → 서버 버전: v1.37.0\n# → 노드: kc-control-plane control-plane v1.37.0 containerd://2.3.4\n# → 노드: kc-worker worker v1.37.0 containerd://2.3.4\n# → 노드: kc-worker2 worker v1.37.0 containerd://2.3.4\n# → 정적 파드: etcd kube-apiserver kube-controller-manager kube-scheduler\n# → etcd: etcd:3.7.0-0 https://127.0.0.1:2379\n# → 인가: Node,RBAC  추가 어드미션: NodeRestriction\n# → 서비스 CIDR: 10.96.0.0/16  파드 CIDR: 192.168.0.0/16\n# → kube-proxy: kube-proxy:v1.37.0 iptables / CNI: calico node:v3.31.3 / DNS: coredns:v1.14.6\n~~~\n\n## 5. 실행: 요청 흐름을 이벤트로 증명\n~~~yaml\n# file: web.yaml\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: web\nspec:\n  replicas: 1\n  selector:\n    matchLabels: {app: web}\n  template:\n    metadata:\n      labels: {app: web}\n    spec:\n      terminationGracePeriodSeconds: 0\n      containers:\n      - name: c\n        image: busybox:1.36.1\n        imagePullPolicy: IfNotPresent\n        command: [\"sleep\", \"3600\"]\n        resources:\n          requests: {cpu: 10m, memory: 16Mi}\n~~~\n\n~~~sh\nkload busybox:1.36.1\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f web.yaml >/dev/null\nkubectl -n $TID rollout status deploy/web --timeout=180s >/dev/null\nev() { kubectl -n $TID get events -o json | jq -r '.items[] | \"\\(.involvedObject.kind) \\(.reason) \\(.source.component)\"'; }\nfor want in \"Deployment ScalingReplicaSet deployment-controller\" \"ReplicaSet SuccessfulCreate replicaset-controller\" \"Pod Scheduled default-scheduler\" \"Pod Created kubelet\" \"Pod Started kubelet\"; do\n  for i in $(seq 1 30); do grep -qx \"$want\" <<<\"$(ev)\" && break; sleep 1; done\n  if grep -qx \"$want\" <<<\"$(ev)\"; then echo \"✓ $want\"; else echo \"✗ $want\"; fi\ndone\npod=$(kubectl -n $TID get pods -l app=web -o json | jq '.items[0]')\njq -r '\"소유 사슬: Pod → \\(.metadata.ownerReferences[0].kind) → Deployment\"' <<<\"$pod\"\njq -r 'if .spec.nodeName != null then \"바인딩: spec.nodeName 설정됨\" else \"미바인딩\" end' <<<\"$pod\"\nkubectl delete ns $TID --wait=false >/dev/null\n# → ✓ Deployment ScalingReplicaSet deployment-controller\n# → ✓ ReplicaSet SuccessfulCreate replicaset-controller\n# → ✓ Pod Scheduled default-scheduler\n# → ✓ Pod Created kubelet\n# → ✓ Pod Started kubelet\n# → 소유 사슬: Pod → ReplicaSet → Deployment\n# → 바인딩: spec.nodeName 설정됨\n~~~\n\n## 6. 자주 틀리는 개념\n| 오해 | 바른 이해 |\n|---|---|\n| Secret은 암호화되어 저장된다 | 기본은 base64 평문, EncryptionConfiguration·KMS v2를 켜야 암호화 |\n| limits로 스케줄링한다 | 스케줄링은 requests, limits는 cgroup 집행 |\n| NetworkPolicy는 쿠버네티스가 막는다 | CNI(이 클러스터는 Calico)가 집행, 미지원 CNI면 무시 |\n| liveness 실패 시 서비스에서 빠진다 | liveness는 재시작, 엔드포인트 제외는 readiness |\n| kube-proxy가 패킷을 중계한다 | iptables·IPVS·nftables 모드는 커널 규칙만 프로그래밍 |\n| etcd를 4대로 늘리면 더 안전하다 | 쿼럼 3 → 장애 허용 1로 3대와 같음, 홀수 원칙 |\n\n~~~python\n# 메타인지 점검: 내 답안 초안의 채점 키워드·골격 커버리지\nKW = ['kube-apiserver', 'etcd', 'kube-scheduler', 'kubelet', 'CRI', '조정 루프', '어드미션', 'RBAC', 'ReplicaSet']\nSECTIONS = ['정의', '구성', '원리', '비교', '적용', '견해']\ndraft = \"\"\"정의: 쿠버네티스는 선언적 API로 원하는 상태를 유지하는 오케스트레이터다.\n구성: kube-apiserver, etcd, kube-scheduler, controller-manager, kubelet.\n원리: 컨트롤러가 watch로 변화를 받아 조정 루프를 돌고 ReplicaSet이 파드를 만든다.\n비교: Swarm·Nomad 대비 확장 API와 생태계가 강점.\n견해: 플랫폼 팀이 골든 패스로 복잡성을 감춰야 한다.\"\"\"\nhit = [k for k in KW if k in draft]\nmiss = [k for k in KW if k not in draft]\nsecs = [s for s in SECTIONS if s + ':' in draft]\nprint(f\"키워드 커버리지 {len(hit)}/{len(KW)} = {len(hit) * 100 // len(KW)}%\")\nprint(\"빠진 키워드:\", ', '.join(miss))\nprint(\"빠진 골격:\", ', '.join(s for s in SECTIONS if s not in secs))\n# → 키워드 커버리지 6/9 = 66%\n# → 빠진 키워드: CRI, 어드미션, RBAC\n# → 빠진 골격: 적용\n~~~\n\n## 7. 25점 모범 답안 개요 2제\n- **문제 1(구성·원리형)**: \"쿠버네티스의 선언적 아키텍처와 파드 생성 과정을 설명하시오.\" Ⅰ 명령형 vs 선언형, 원하는 상태 유지 필요성 Ⅱ 컨트롤 플레인·노드 구성도 + 역할 표 Ⅲ 위 요청 흐름 ①~⑤ 단계 추적, 레벨 트리거·resourceVersion 낙관적 동시성 Ⅳ Swarm·Nomad·관리형 비교 Ⅴ 장애 지점(etcd 쿼럼, 웹훅 failurePolicy, 스케줄러 Pending) Ⅵ 견해: API 확장성(CRD·오퍼레이터)이 핵심 가치, 복잡성은 플랫폼 계층으로 흡수.\n- **문제 2(보안·운영형)**: \"컨테이너 플랫폼 보안 위협과 쿠버네티스 통제 방안을 제시하시오.\" Ⅰ 구성 오류·과도한 권한 위협(정보보안기사 2027 출제기준 반영) Ⅱ 4C 계층도 Ⅲ API 요청 단계별 통제(인증 → RBAC → PSA·VAP → 저장 시 암호화) Ⅳ VAP·Gatekeeper·Kyverno 비교표 Ⅴ 공급망(서명·SBOM)·런타임(Falco)·감사 Ⅵ 견해: 정책 as 코드 + 어드미션 단계 차단 + 런타임 탐지의 다층 방어.\n\n## 8. 실무 연결·최신 동향\n- 답안에 쓸 2026 키워드: 업스트림 지원 1.38·1.37·1.36, 이 클러스터에서 GA인 DRA(resource.k8s.io/v1)·MutatingAdmissionPolicy(admissionregistration.k8s.io/v1)·제자리 자원 변경, Workload API 갱 스케줄링(v1.37 베타, 기본 꺼짐), Ingress NGINX 2026-03 유지보수 종료 → Gateway API 권고, CNCF AI 적합성(2025-11).\n- 실무 연결: 장애 보고서·설계 리뷰도 같은 골격(현상 → 구성도 → 원인 추적 → 대안 비교 → 재발 방지 → 견해)으로 쓰면 재사용된다.\n\n> 기술사 포인트: 모든 쿠버네티스 답안은 \"누가(컴포넌트) 무엇을(API 객체) 워치해서 어떻게 조정하는가\"를 구조도와 단계 추적으로 보이고, 비교표로 대안을 다루고, 조건부 견해로 끝낸다.",
 "sum": "쿠버네티스 기술사 답안은 정의 → 구조도 → 동작 원리 단계 추적 → 비교표 → 적용 → 견해 골격에, 요청 흐름도·조정 루프도·네트워크 경로도를 필수 구조도로 쓴다. 출제 가능 유형(오케스트레이션·메시·GitOps·보안·오토스케일·멀티클러스터·플랫폼 엔지니어링)별로 핵심 비교표를 준비하고, Secret=base64·requests 기준 스케줄링·CNI 집행 같은 오개념을 피한다. 견해는 트레이드오프와 조건부 판단, 최신 동향 근거로 쓴다.",
 "essay": {
  "q": "기업 B는 레거시 VM 기반 서비스를 쿠버네티스 기반 내부 플랫폼으로 이전하려 한다. 가. 쿠버네티스의 선언적 아키텍처와 구성요소를 요청 흐름 중심으로 설명하시오. 나. 네트워크·보안·배포(GitOps) 측면의 핵심 설계 요소를 비교표로 제시하시오. 다. 플랫폼 엔지니어링 관점에서 도입 전략과 견해를 서술하시오.",
  "intro": "쿠버네티스는 원하는 상태를 API로 선언하면 컨트롤러가 조정 루프로 현재 상태를 맞추는 분산 제어 시스템이다.",
  "body": [
   "구성도: kube-apiserver·etcd·scheduler·controller-manager·kubelet·CRI, 요청 흐름 ①~⑤ 단계 추적(이벤트 reason)",
   "선언적 조정 루프·레벨 트리거·resourceVersion, 소유 사슬(Deployment → ReplicaSet → Pod)",
   "설계 비교표: Service·kube-proxy·CNI(NetworkPolicy 집행), RBAC·PSA·VAP, GitOps 풀 방식 vs 푸시 방식",
   "도입 전략: 골든 패스·셀프서비스 API, 단계적 이전(스트랭글러), 관측·SLO, 오개념 방지 교육"
  ],
  "concl": "플랫폼 팀이 쿠버네티스의 복잡성을 골든 패스 뒤로 감추고 조정 루프·정책 as 코드로 일관성을 지키는 것이 이전 성공의 조건이라고 본다.",
  "kw": [
   "선언적",
   "조정 루프",
   "kube-apiserver",
   "etcd",
   "kubelet",
   "CRI",
   "어드미션",
   "GitOps",
   "골든 패스"
  ]
 },
 "rel": [
  "ar-k8s-overview",
  "ar-control-plane",
  "ec-platform-engineering"
 ]
}
);
