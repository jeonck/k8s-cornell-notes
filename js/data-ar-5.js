/* 쿠버네티스 코넬 노트 데이터 (ar5) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "ar-pod-model",
 "s": "ar",
 "area": "워크로드·스케줄링",
 "title": "파드 모델: 샌드박스·init·사이드카·생명주기",
 "kw": [
  "파드 샌드박스(pause)",
  "init 컨테이너",
  "네이티브 사이드카",
  "restartPolicy: Always",
  "파드 단계·조건",
  "CrashLoopBackOff",
  "preStop·SIGTERM·SIGKILL",
  "startup·liveness·readiness"
 ],
 "cues": [
  [
   "파드를 \"공유 네임스페이스 묶음\"이라 부르는 이유와, 컨테이너끼리 공유하는 것·공유하지 않는 것은?",
   "파드 샌드박스(pause 컨테이너)가 network·UTS·IPC 네임스페이스를 잡고 모든 컨테이너가 거기에 합류한다. 그래서 같은 IP·hostname을 쓰고 localhost로 통신하며 포트가 겹치면 충돌한다. PID·mount 네임스페이스는 기본 분리(shareProcessNamespace: true면 PID 공유)이고, 파일은 emptyDir 같은 볼륨을 명시적으로 마운트해야 공유된다."
  ],
  [
   "네이티브 사이드카는 무엇이며 \"일반 컨테이너로 넣은 사이드카\"와 무엇이 다른가?",
   "initContainers 항목에 restartPolicy: Always를 준 컨테이너다. ① 본 컨테이너보다 먼저 시작이 보장되고 startupProbe 통과 뒤 다음 단계로 간다 ② 파드가 살아 있는 동안 재시작된다 ③ Job 완료를 막지 않는다 ④ 종료 때 본 컨테이너가 완전히 멈춘 뒤 선언 역순으로 종료된다. 1.28 알파, 1.29 기본 켜짐, 1.33 GA(공식 문서)."
  ],
  [
   "파드 단계(phase)와 조건(conditions)은 어떻게 다르고, Running인데 Ready가 아닌 경우는 언제인가?",
   "단계는 Pending·Running·Succeeded·Failed·Unknown 5개의 요약값이고, 조건은 PodScheduled·PodReadyToStartContainers·Initialized·ContainersReady·Ready 같은 세부 상태다. 컨테이너가 하나라도 실행 중이면 Running이지만 readinessProbe가 실패하면 Ready=False이고 EndpointSlice에서 빠져 트래픽을 받지 않는다."
  ],
  [
   "CrashLoopBackOff는 무엇이고 재시작 지연은 어떻게 늘어나는가?",
   "파드 단계가 아니라 컨테이너 waiting 상태의 reason이다. kubelet은 재시작 사이에 10초부터 2배씩 늘린 지연을 두고 상한 300초(5분)에서 멈추며, 컨테이너가 10분 정상 실행되면 지연을 초기화한다. 원인은 kubectl logs --previous와 lastState.terminated(exitCode·reason)로 본다. 상한은 KubeletCrashLoopBackOffMax(이 클러스터 BETA·켜짐)로 kubelet 설정에서 조정한다."
  ],
  [
   "파드 삭제 시 종료 순서와 유예 시간의 의미는?",
   "① API가 deletionTimestamp를 기록(동시에 EndpointSlice 제외 진행) ② kubelet이 preStop 훅 실행 ③ SIGTERM(또는 이미지의 STOPSIGNAL) 전송 ④ terminationGracePeriodSeconds(기본 30초) 안에 안 끝나면 SIGKILL. preStop 시간도 유예 시간에 포함되며, 시그널 핸들러가 없는 PID 1은 SIGTERM을 무시해 항상 유예 시간을 다 쓰고 강제 종료된다."
  ],
  [
   "startup·liveness·readiness 프로브의 역할과 잘못 쓰면 생기는 장애는?",
   "startupProbe는 느린 기동을 보호하며 성공 전에는 나머지 프로브를 멈춘다. livenessProbe 실패는 컨테이너 재시작, readinessProbe 실패는 트래픽 제외만 한다. liveness에 DB 같은 외부 의존성을 넣으면 의존성 장애 때 전 파드가 연쇄 재시작되고, startup 없이 짧은 liveness를 주면 기동 중 죽이는 재시작 루프가 생긴다."
  ]
 ],
 "notes": "## 1. 정의\n- 파드(Pod)는 최소 배포·스케줄링 단위로, **한 노드에 함께 놓이고 네임스페이스·볼륨을 공유하는 컨테이너 묶음**이다. 스케줄러는 파드 단위로 노드를 고르고, kubelet은 파드 단위로 샌드박스를 만들고 컨테이너를 기동·재시작·종료한다. 네임스페이스·cgroup 커널 동작은 Docker 노트 참고, 여기서는 kubelet이 그것을 쓰는 **순서와 규칙**을 본다.\n\n## 2. 구성과 원리\n~~~text\nkubelet ─(CRI RunPodSandbox)→ containerd → pause 컨테이너: net·uts·ipc 네임스페이스 보유\n  ├─ init[0] setup  : 성공 종료해야 다음\n  ├─ init[1] proxy  : restartPolicy: Always = 네이티브 사이드카, startupProbe 통과 후 다음\n  └─ containers app : 본 컨테이너(병렬 기동)      볼륨은 파드 단위 준비 → mountPath로 공유\n~~~\n\n| 자원 | 공유 여부 | 의미·주의 |\n|---|---|---|\n| 네트워크·UTS·IPC | 공유(pause 보유) | 같은 IP·hostname, localhost 통신, 포트 충돌 |\n| PID | 기본 분리 | shareProcessNamespace: true면 공유(디버깅·시그널) |\n| mount | 분리 | 명시 마운트한 볼륨 경로만 공유 |\n\n## 3. 기동 순서: init → 사이드카 → 본 컨테이너\n- 일반 init은 **순서대로 하나씩 성공 종료**해야 넘어간다. 네이티브 사이드카는 **시작(또는 startupProbe 통과)만 하면** 다음으로 가고, 파드 수명 내내 재시작되며 readiness가 파드 Ready에 반영된다.\n\n~~~yaml\n# file: pod.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: web}\nspec:\n  terminationGracePeriodSeconds: 0\n  volumes: [{name: w, emptyDir: {}}]\n  initContainers:\n  - {name: setup, image: alpine:3.20, imagePullPolicy: IfNotPresent, volumeMounts: [{name: w, mountPath: /work}],\n     command: [\"sh\",\"-c\",\"echo setup >> /work/order; echo hello-from-volume > /work/index.html\"]}\n  - name: proxy\n    image: nginx:1.29-alpine\n    imagePullPolicy: IfNotPresent\n    restartPolicy: Always\n    command: [\"sh\",\"-c\",\"echo proxy >> /work/order; cp /work/index.html /usr/share/nginx/html/; exec nginx -g 'daemon off;'\"]\n    startupProbe: {httpGet: {path: /, port: 80}, periodSeconds: 1, failureThreshold: 60}\n    volumeMounts: [{name: w, mountPath: /work}]\n  containers:\n  - {name: app, image: alpine:3.20, imagePullPolicy: IfNotPresent, volumeMounts: [{name: w, mountPath: /work}],\n     command: [\"sh\",\"-c\",\"echo app >> /work/order; exec sleep 3600\"]}\n~~~\n\n~~~sh\nkload alpine:3.20\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nk() { kubectl -n $TID \"$@\"; }\nk apply -f pod.yaml >/dev/null && k wait --for=condition=Ready pod/web --timeout=180s >/dev/null\nk exec web -c app -- cat /work/order | paste -sd' '          # → setup proxy app\nk exec web -c app -- wget -qO- http://127.0.0.1/             # → hello-from-volume\nk get pod web -o json | jq -r '[.status.initContainerStatuses[] | \"\\(.name):\\(.state|keys[0])\"] | join(\" \")'   # → setup:terminated proxy:running\nfor c in app proxy; do k exec web -c $c -- sh -c 'for n in net uts ipc pid mnt; do echo $n $(stat -Lc %i /proc/1/ns/$n); done' > $c.txt; done\npaste app.txt proxy.txt | awk '{print $1\":\"($2==$4 ? \"공유\" : \"분리\")}' | paste -sd' '   # → net:공유 uts:공유 ipc:공유 pid:분리 mnt:분리\n~~~\n\n## 4. 상태 모델·재시작·프로브\n| 층위 | 값 | 비고 |\n|---|---|---|\n| 파드 단계 | Pending·Running·Succeeded·Failed·Unknown | Unknown은 노드 연락 두절 |\n| 파드 조건 | PodScheduled → PodReadyToStartContainers → Initialized → ContainersReady → Ready | Ready만 EndpointSlice에 반영 |\n| 컨테이너 상태 | Waiting(reason)·Running·Terminated(reason·exitCode) | CrashLoopBackOff는 Waiting의 reason |\n| 재시작 정책 | Always·OnFailure·Never + 컨테이너 restartPolicy·restartPolicyRules | Job은 Never·OnFailure만 |\n\n- 재시작 지연은 10 → 20 → 40 → 80 → 160 → 300초(상한)로, 8번째 재시작까지 누적 약 20분. 10분 정상 실행하면 초기화. 이 클러스터 kubelet은 crashLoopBackOff.maxContainerRestartPeriod=5m0s(configz 확인).\n- 프로브: startup(기동 보호, 성공 전 나머지 정지) → liveness(실패 시 재시작)·readiness(엔드포인트 제외). 방식은 exec·httpGet·tcpSocket·grpc.\n\n~~~yaml\n# file: probe.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: crash}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers: [{name: c, image: alpine:3.20, imagePullPolicy: IfNotPresent, command: [\"sh\",\"-c\",\"echo boom; exit 3\"]}]\n---\napiVersion: v1\nkind: Pod\nmetadata: {name: notready}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers:\n  - {name: c, image: alpine:3.20, imagePullPolicy: IfNotPresent, command: [\"sleep\",\"3600\"],\n     readinessProbe: {exec: {command: [\"test\",\"-f\",\"/tmp/ready\"]}, periodSeconds: 1}}\n~~~\n\n~~~sh\nkload alpine:3.20\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nk() { kubectl -n $TID \"$@\"; }\nk apply -f probe.yaml >/dev/null\nk wait --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=CrashLoopBackOff pod/crash --timeout=180s >/dev/null\nk get pod crash -o json | jq -r '\"\\(.status.phase) \\(.status.containerStatuses[0].state.waiting.reason) last=\\(.status.containerStatuses[0].lastState.terminated.exitCode)\"'   # → Running CrashLoopBackOff last=3\nk logs crash --previous                                      # → boom\nk wait --for=jsonpath='{.status.phase}'=Running pod/notready --timeout=180s >/dev/null; sleep 2\nk get pod notready -o jsonpath='{.status.phase} Ready={.status.conditions[?(@.type==\"Ready\")].status}{\"\\n\"}'   # → Running Ready=False\nk exec notready -- touch /tmp/ready\nk wait --for=condition=Ready pod/notready --timeout=60s >/dev/null && echo \"touch 후 Ready=True\"   # → touch 후 Ready=True\n~~~\n\n## 5. 종료 순서: preStop → SIGTERM → 유예 → SIGKILL\n- 사이드카에는 **본 컨테이너가 완전히 멈춘 뒤** 선언 역순으로 SIGTERM이 간다. term 파드는 두 컨테이너의 SIGTERM 처리(각 3초)가 직렬이어야 6초 이상 걸린다. 단, 이 클러스터에서 사이드카의 preStop 훅은 본 컨테이너가 아직 실행 중일 때 이미 시작됨을 관찰했다(문서에 시점 명시 없음) → 사이드카 정리 로직은 SIGTERM 핸들러에 둔다.\n\n~~~yaml\n# file: term.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: polite}\nspec:\n  terminationGracePeriodSeconds: 6\n  containers: [{name: c, image: alpine:3.20, imagePullPolicy: IfNotPresent, command: [\"sh\",\"-c\",\"trap 'exit 0' TERM; while true; do sleep 1; done\"]}]\n---\napiVersion: v1\nkind: Pod\nmetadata: {name: stubborn}\nspec:\n  terminationGracePeriodSeconds: 6\n  containers: [{name: c, image: alpine:3.20, imagePullPolicy: IfNotPresent, command: [\"sleep\",\"3600\"]}]\n---\napiVersion: v1\nkind: Pod\nmetadata: {name: term}\nspec:\n  initContainers:\n  - {name: logshipper, image: alpine:3.20, imagePullPolicy: IfNotPresent, restartPolicy: Always,\n     command: [\"sh\",\"-c\",\"trap 'sleep 3; exit 0' TERM; while true; do sleep 1; done\"]}\n  containers: [{name: app, image: alpine:3.20, imagePullPolicy: IfNotPresent, command: [\"sh\",\"-c\",\"trap 'sleep 3; exit 0' TERM; while true; do sleep 1; done\"]}]\n~~~\n\n~~~sh\nkload alpine:3.20\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f term.yaml >/dev/null && kubectl -n $TID wait --for=condition=Ready pod --all --timeout=180s >/dev/null\nfor p in polite stubborn term; do\n  t0=$(date +%s); kubectl -n $TID delete pod $p --wait=true >/dev/null; echo \"$p $(( $(date +%s) - t0 ))\" >> t.txt\ndone\nawk '$1==\"polite\" && $2<5 {print \"polite: SIGTERM 처리 → 유예 전 종료\"}' t.txt         # → polite: SIGTERM 처리 → 유예 전 종료\nawk '$1==\"stubborn\" && $2>=6 {print \"stubborn: PID 1이 SIGTERM 무시 → 6초 뒤 SIGKILL\"}' t.txt   # → stubborn: PID 1이 SIGTERM 무시 → 6초 뒤 SIGKILL\nawk '$1==\"term\" && $2>=6 {print \"term: 본 컨테이너 3초 → 사이드카 3초 직렬 종료\"}' t.txt   # → term: 본 컨테이너 3초 → 사이드카 3초 직렬 종료\n~~~\n\n## 6. 실무 연결·최신 동향\n- 무중단 배포: 엔드포인트 제거와 SIGTERM이 **병렬**이라 프록시 갱신 전 요청이 죽은 파드로 간다 → preStop sleep 액션(5~15초) + graceful shutdown + 충분한 유예 시간.\n- PID 1 함정: 시그널 핸들러 없는 PID 1·sh -c 래퍼는 매번 유예 시간을 다 쓰고 SIGKILL → exec·tini 사용(대규모 롤링이 파드당 30초씩 느려짐).\n- 사이드카 전환: 메시 프록시·로그 수집기를 네이티브 사이드카로 옮기면 \"앱이 프록시보다 먼저 떠서 연결 실패\", \"사이드카 때문에 Job이 안 끝남\"이 사라진다(서비스 메시 노트).\n- 이 클러스터(v1.37.0) 메트릭: ContainerRestartRules(종료 코드별 재시작)·RestartAllContainersOnContainerExits는 BETA·켜짐, ContainerStopSignals(lifecycle.stopSignal)는 ALPHA·꺼짐, PodObservedGenerationTracking은 GA.\n\n> 기술사 포인트: \"파드 = 샌드박스 + 공유 네임스페이스 + 생명주기 계약\"으로 정의하고 기동(init→사이드카→본)·상태(단계·조건)·종료(preStop→SIGTERM→SIGKILL) 3개 시퀀스를 그린 뒤 무중단 배포 조건으로 연결하면 고득점.",
 "sum": "파드는 pause 샌드박스가 잡은 net·uts·ipc 네임스페이스를 공유하는 컨테이너 묶음이며, init(순차·완료) → 네이티브 사이드카(restartPolicy: Always, 시작만 하면 진행) → 본 컨테이너 순으로 기동한다. 상태는 단계·조건·컨테이너 상태 3층으로 보고되고, CrashLoopBackOff는 10초부터 2배씩 상한 300초의 재시작 지연이다. 종료는 preStop → SIGTERM → 유예 시간 → SIGKILL이고, 사이드카는 본 컨테이너가 멈춘 뒤 역순으로 종료된다.",
 "essay": {
  "q": "쿠버네티스 파드 모델에 대하여 다음을 설명하시오. 가. 파드 샌드박스와 컨테이너 간 공유 자원 나. init 컨테이너·네이티브 사이드카·본 컨테이너의 기동과 종료 순서 다. 프로브와 종료 시퀀스를 이용한 무중단 배포 설계와 장애 사례",
  "intro": "파드는 스케줄링·생명주기의 원자 단위로, 샌드박스 공유 모델과 기동·종료 계약이 무중단 운영의 기반이 된다.",
  "body": [
   "pause 샌드박스: net·uts·ipc 공유, pid·mnt 분리, 볼륨 공유, 파드 cgroup",
   "init 순차 완료 → 사이드카(restartPolicy: Always, startupProbe) → 본 컨테이너, 종료 시 본 컨테이너 후 사이드카 역순",
   "상태 3층(단계·조건·컨테이너 상태)과 CrashLoopBackOff 지수 백오프(10초~300초)",
   "프로브 3종 역할, preStop sleep·SIGTERM 처리·유예 시간으로 엔드포인트 전파 지연 흡수, PID 1 시그널 함정"
  ],
  "concl": "파드는 \"컨테이너 실행기\"가 아니라 생명주기 계약이므로, 플랫폼 팀이 프로브·preStop·유예 시간을 골든 패스 템플릿으로 표준화해야 한다.",
  "kw": [
   "pause",
   "공유 네임스페이스",
   "init 컨테이너",
   "네이티브 사이드카",
   "restartPolicy: Always",
   "CrashLoopBackOff",
   "preStop",
   "SIGTERM",
   "terminationGracePeriodSeconds"
  ]
 },
 "rel": [
  "ar-kubelet",
  "ar-workloads",
  "ec-service-mesh"
 ]
},
{
 "id": "ar-workloads",
 "s": "ar",
 "area": "워크로드·스케줄링",
 "title": "워크로드 컨트롤러: Deployment·StatefulSet·DaemonSet·Job",
 "kw": [
  "maxSurge·maxUnavailable",
  "ReplicaSet 리비전",
  "progressDeadlineSeconds",
  "StatefulSet 안정 ID",
  "partition",
  "Indexed Job",
  "podFailurePolicy",
  "successPolicy"
 ],
 "cues": [
  [
   "Deployment·StatefulSet·DaemonSet·Job은 각각 무엇을 보장하는가?",
   "Deployment는 교체 가능한 무상태 레플리카 수와 롤링 업데이트(ReplicaSet 경유), StatefulSet은 고정 이름(ordinal)·안정 네트워크 ID·파드별 PVC·순서 있는 생성/삭제, DaemonSet은 조건에 맞는 노드마다 파드 1개, Job은 정해진 횟수의 성공 완료(재시도·실패 정책 포함)를 보장한다. CronJob은 일정에 따라 Job을 만든다."
  ],
  [
   "maxSurge·maxUnavailable은 어떻게 계산되며 replicas 10에 25%/25%면 롤링 중 파드 수 범위는?",
   "maxSurge는 백분율을 올림, maxUnavailable은 내림한다. 10×25%=2.5 → surge 3, unavailable 2이므로 가용 파드는 최소 8개, 전체 파드는 최대 13개다. 둘 다 0은 허용되지 않는다. maxUnavailable 0이면 새 파드가 Ready가 되어야 옛 파드를 줄이므로 용량은 지키지만 여유 자원이 필요하다."
  ],
  [
   "Deployment 롤백(rollout undo)은 내부적으로 어떻게 동작하며 progressDeadlineSeconds를 넘기면 무엇이 일어나는가?",
   "템플릿 해시(pod-template-hash)마다 ReplicaSet이 있고 revisionHistoryLimit만큼 0개로 보존된다. undo는 이전 ReplicaSet의 템플릿을 Deployment에 되돌려 쓰고 그 RS에 새 리비전 번호를 준다(2 → 4). 진행 기한을 넘기면 Progressing=False, reason ProgressDeadlineExceeded가 기록될 뿐 자동 롤백은 없으며, 롤백은 사람·CD 도구(Argo Rollouts 등)의 몫이다."
  ],
  [
   "StatefulSet의 순서·안정 ID 보장과 partition 업데이트의 동작은?",
   "파드 이름이 <이름>-0..N-1로 고정되고 헤드리스 서비스로 파드별 DNS를 갖으며 volumeClaimTemplates로 만든 PVC(data-db-0 등)가 재생성 후에도 같은 파드에 붙는다. OrderedReady는 0부터 앞 파드가 Ready일 때 다음을 만들고 역순으로 지운다. partition=N이면 ordinal ≥ N만 새 리비전으로 바뀌고, 그보다 작은 파드는 지워져도 현재(옛) 리비전으로 재생성된다."
  ],
  [
   "Job의 실패·성공 처리 기능(backoffLimitPerIndex·podFailurePolicy·successPolicy·podReplacementPolicy)을 설명하라.",
   "backoffLimitPerIndex/maxFailedIndexes는 Indexed Job에서 인덱스별 재시도 한도를 둔다(1.33 GA). podFailurePolicy는 종료 코드·파드 조건(DisruptionTarget 등)에 따라 FailJob·FailIndex·Ignore·Count를 고른다(1.31 GA). successPolicy는 succeededIndexes·succeededCount로 일부 인덱스 성공 시 Job을 완료한다(1.33 GA). podReplacementPolicy는 대체 파드 생성 시점(TerminatingOrFailed·Failed)이며 podFailurePolicy를 쓰면 Failed만 허용된다."
  ],
  [
   "DaemonSet 업데이트와 CronJob 운영에서 주의할 점은?",
   "DaemonSet은 RollingUpdate(maxUnavailable·maxSurge) 또는 OnDelete로 바뀌며, 기본 스케줄러가 노드 어피니티를 주입받아 배치하므로 테인트에 맞는 톨러레이션이 필요하다. CronJob은 concurrencyPolicy(Allow·Forbid·Replace), startingDeadlineSeconds, 놓친 실행 100회 초과 시 중단, 그리고 timeZone 필드(스케줄 문자열의 CRON_TZ는 거부)로 시간대를 지정한다."
  ]
 ],
 "notes": "## 1. 정의\n- 워크로드 컨트롤러는 kube-controller-manager의 조정 루프로, 템플릿·레플리카 수·업데이트 전략을 파드 집합으로 수렴시킨다. 모두 **ownerReferences로 파드를 소유**하고 셀렉터로 집합을 인식한다(일반론은 ar-controllers).\n\n## 2. 컨트롤러별 보장 비교\n| 구분 | Deployment | StatefulSet | DaemonSet | Job / CronJob |\n|---|---|---|---|---|\n| 파드 정체성 | 교체 가능(무작위 접미사) | 고정 ordinal(db-0), 파드별 DNS | 노드당 1개 | 인덱스(Indexed) |\n| 중간 객체 | ReplicaSet(템플릿 해시별) | ControllerRevision | ControllerRevision | 없음 / CronJob → Job |\n| 업데이트 | RollingUpdate·Recreate | RollingUpdate(partition·maxUnavailable)·OnDelete | RollingUpdate·OnDelete | 불변(재생성) |\n| 저장소 | 공유 PVC 또는 없음 | volumeClaimTemplates 파드별 PVC | hostPath 흔함 | emptyDir·외부 저장소 |\n\n## 3. Deployment: 롤링 업데이트와 롤백\n- 템플릿 해시(pod-template-hash)마다 ReplicaSet이 생기고, undo는 이전 RS의 템플릿을 되돌려 쓰며 그 RS가 **새 리비전 번호**를 받는다(rev2 → rev4).\n- 계산: maxSurge는 올림, maxUnavailable은 내림. replicas 10, 25%/25% → surge ⌈2.5⌉=3, unavailable ⌊2.5⌋=2 → 가용 ≥ 8, 전체 ≤ 13. 둘 다 0이면 검증 거부.\n- progressDeadlineSeconds 동안 진척이 없으면 Progressing=False/ProgressDeadlineExceeded(감지만, 자동 롤백 없음). maxUnavailable 0이면 깨진 이미지라도 **옛 파드 3개가 계속 서비스**한다.\n\n~~~yaml\n# file: deploy.yaml\napiVersion: apps/v1\nkind: Deployment\nmetadata: {name: web}\nspec:\n  replicas: 3\n  progressDeadlineSeconds: 20\n  strategy: {type: RollingUpdate, rollingUpdate: {maxSurge: 1, maxUnavailable: 0}}\n  selector: {matchLabels: {app: web}}\n  template:\n    metadata: {labels: {app: web}}\n    spec:\n      terminationGracePeriodSeconds: 0\n      containers:\n      - {name: web, image: nginx:1.29-alpine, imagePullPolicy: IfNotPresent, env: [{name: COLOR, value: blue}],\n         resources: {requests: {cpu: 10m, memory: 16Mi}}, readinessProbe: {httpGet: {path: /, port: 80}, periodSeconds: 1}}\n~~~\n\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nk() { kubectl -n $TID \"$@\"; }\nrs() { k get rs -o json | jq -r '.items[] | \"rev\\(.metadata.annotations[\"deployment.kubernetes.io/revision\"])=\\(.spec.template.spec.containers[0].env[0].value)/\\(.spec.replicas)\"' | sort -V | paste -sd' '; }\nk apply -f deploy.yaml >/dev/null && k rollout status deploy/web --timeout=120s >/dev/null\nk set env deploy/web COLOR=green >/dev/null && k rollout status deploy/web --timeout=120s >/dev/null\nrs                                                     # → rev1=blue/0 rev2=green/3\nk set image deploy/web web=nginx:0.0.0-nonexistent >/dev/null   # 없는 태그 → 풀 실패\nk wait --for=jsonpath='{.status.conditions[?(@.type==\"Progressing\")].reason}'=ProgressDeadlineExceeded deploy/web --timeout=120s >/dev/null\nk get deploy web -o jsonpath='available={.status.availableReplicas} updated={.status.updatedReplicas}{\"\\n\"}'   # → available=3 updated=1\nk rollout undo deploy/web >/dev/null 2>&1 && k rollout status deploy/web --timeout=60s >/dev/null\nrs                                                     # → rev1=blue/0 rev3=green/0 rev4=green/3\n~~~\n\n## 4. StatefulSet: 순서·안정 ID·partition\n~~~yaml\n# file: sts.yaml\napiVersion: v1\nkind: Service\nmetadata: {name: db}\nspec: {clusterIP: None, selector: {app: db}, ports: [{port: 80}]}\n---\napiVersion: apps/v1\nkind: StatefulSet\nmetadata: {name: db}\nspec:\n  serviceName: db\n  replicas: 3\n  podManagementPolicy: OrderedReady\n  persistentVolumeClaimRetentionPolicy: {whenDeleted: Delete, whenScaled: Retain}\n  selector: {matchLabels: {app: db}}\n  template:\n    metadata: {labels: {app: db}}\n    spec:\n      terminationGracePeriodSeconds: 0\n      containers:\n      - {name: db, image: alpine:3.20, imagePullPolicy: IfNotPresent, env: [{name: VER, value: \"1\"}],\n         command: [\"sh\",\"-c\",\"hostname > /data/id; exec sleep 3600\"], volumeMounts: [{name: data, mountPath: /data}]}\n  volumeClaimTemplates:\n  - {metadata: {name: data}, spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 16Mi}}}}\n~~~\n\n~~~sh\nkload alpine:3.20\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nk() { kubectl -n $TID \"$@\"; }\nk apply -f sts.yaml >/dev/null && k rollout status sts/db --timeout=150s >/dev/null\nk get pods -l app=db -o json | jq -r '.items | sort_by(.metadata.creationTimestamp) | map(.metadata.name) | join(\" → \")'   # → db-0 → db-1 → db-2\nk get pvc -o name | sed 's#.*/##' | sort | paste -sd' '   # → data-db-0 data-db-1 data-db-2\nk patch sts db -p '{\"spec\":{\"updateStrategy\":{\"rollingUpdate\":{\"partition\":2}}}}' >/dev/null\nk set env sts/db VER=2 >/dev/null && k rollout status sts/db --timeout=60s >/dev/null\nver() { for i in 0 1 2; do echo \"db-$i=$(k get pod db-$i -o jsonpath='{.spec.containers[0].env[0].value}')\"; done | paste -sd' '; }\nver                                                    # → db-0=1 db-1=1 db-2=2\nk delete pod db-1 >/dev/null; until k get pod db-1 >/dev/null 2>&1; do sleep 1; done\nk wait --for=condition=Ready pod/db-1 --timeout=60s >/dev/null\nver                                                    # → db-0=1 db-1=1 db-2=2\nk exec db-1 -- cat /data/id                            # → db-1\n~~~\n- partition 아래의 db-1은 **옛 리비전으로** 재생성되고 같은 PVC가 다시 붙는다. partition을 낮춰 단계 승격.\n\n## 5. Job: 인덱스와 실패·성공 정책\n~~~yaml\n# file: job.yaml\napiVersion: batch/v1\nkind: Job\nmetadata: {name: shards}\nspec:\n  completionMode: Indexed\n  completions: 4\n  parallelism: 2\n  backoffLimitPerIndex: 1\n  maxFailedIndexes: 2\n  podFailurePolicy: {rules: [{action: FailIndex, onExitCodes: {containerName: work, operator: In, values: [42]}}]}\n  template:\n    spec:\n      restartPolicy: Never\n      terminationGracePeriodSeconds: 0\n      containers:\n      - {name: work, image: alpine:3.20, imagePullPolicy: IfNotPresent,\n         command: [\"sh\",\"-c\",\"[ $JOB_COMPLETION_INDEX -eq 2 ] && exit 42; exit 0\"]}\n~~~\n\n~~~sh\nkload alpine:3.20\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nk() { kubectl -n $TID \"$@\"; }\nk apply -f job.yaml >/dev/null && k wait --for=condition=Failed job/shards --timeout=180s >/dev/null\nk get job shards -o jsonpath='completed={.status.completedIndexes} failed={.status.failedIndexes} reason={.status.conditions[?(@.type==\"Failed\")].reason}{\"\\n\"}'\n# → completed=0,1,3 failed=2 reason=FailedIndexes\nk delete job shards >/dev/null\nsed -e 's/name: shards/name: leader/' -e 's/completions: 4/completions: 3/' -e 's/parallelism: 2/parallelism: 3/' \\\n    -e 's/^  backoffLimitPerIndex.*/  successPolicy: {rules: [{succeededIndexes: \"0\"}]}/' -e '/maxFailedIndexes/d;/podFailurePolicy/d' \\\n    -e 's/-eq 2/-eq 0/' -e 's/exit 42; exit 0/exit 0; exec sleep 3600/' job.yaml > leader.yaml\nk apply -f leader.yaml >/dev/null && k wait --for=condition=Complete job/leader --timeout=180s >/dev/null\nk get job leader -o jsonpath='completed={.status.completedIndexes} reason={.status.conditions[?(@.type==\"Complete\")].reason}{\"\\n\"}'\n# → completed=0 reason=SuccessPolicy\n~~~\n- 인덱스 2만 종료 코드 42로 재시도 없이 실패하고 나머지는 끝까지 실행된다(backoffLimit 하나로 전체를 죽이던 한계 해결). leader는 인덱스 0 성공만으로 완료되고 남은 파드는 정리된다.\n- CronJob: timeZone 필드(스케줄의 CRON_TZ는 거부), concurrencyPolicy, startingDeadlineSeconds.\n\n## 6. 실무 연결·최신 동향\n- 롤링 장애: readinessProbe 없이 교체하면 \"Ready지만 못 받는\" 파드로 오류율 급증. 진행 기한은 감지만 하므로 CD가 rollout status 실패를 롤백 트리거로 써야 하고, 플랫폼 팀은 VAP로 프로브·PDB 누락을 막는다.\n- StatefulSet 함정: OrderedReady 롤링 중 깨진 파드는 템플릿을 되돌려도 멈춘 채 남아 수동 삭제가 필요하다(공식 문서의 강제 롤백). 이 클러스터 메트릭에서 MaxUnavailableStatefulSet은 BETA·켜짐.\n- Job 확장: managedBy(외부 컨트롤러 위임, MultiKueue용)는 이 클러스터에서 GA, Deployment status.terminatingReplicas는 BETA·켜짐. 대규모 배치는 Kueue·JobSet(AI·ML 노트).\n\n> 기술사 포인트: 4개 컨트롤러의 \"정체성·업데이트·저장소·완료\" 비교표를 먼저 그리고, Deployment는 RS 리비전 그림, StatefulSet은 partition 카나리, Job은 podFailurePolicy·successPolicy로 실패 의미론을 설명하면 차별화된다.",
 "sum": "Deployment는 템플릿 해시별 ReplicaSet으로 롤링 업데이트(maxSurge 올림·maxUnavailable 내림)와 리비전 롤백을, StatefulSet은 고정 ordinal·파드별 PVC·순서 보장과 partition 단계 업데이트를, DaemonSet은 노드당 1개 배치를 보장한다. Job은 Indexed 모드와 backoffLimitPerIndex·podFailurePolicy·successPolicy로 인덱스 단위 실패·성공 의미론을 정의하고, CronJob은 timeZone·concurrencyPolicy로 일정을 제어한다.",
 "essay": {
  "q": "쿠버네티스 워크로드 컨트롤러에 대하여 다음을 설명하시오. 가. Deployment·StatefulSet·DaemonSet·Job의 보장 비교 나. Deployment 롤링 업데이트·롤백 원리와 StatefulSet partition 업데이트 다. Job의 인덱스 기반 실패·성공 정책과 배치 워크로드 적용 방안",
  "intro": "워크로드 컨트롤러는 파드 집합의 정체성·업데이트·완료 의미론을 선언적으로 제공하는 조정 루프다.",
  "body": [
   "컨트롤러 비교표: 파드 정체성·중간 객체(ReplicaSet·ControllerRevision)·업데이트 전략·저장소·완료 개념",
   "maxSurge·maxUnavailable 계산, 템플릿 해시 RS와 리비전 재번호 롤백, progressDeadlineSeconds 감지",
   "StatefulSet OrderedReady·volumeClaimTemplates·partition 카나리·PVC 보존 정책",
   "Indexed Job, backoffLimitPerIndex, podFailurePolicy(FailIndex·Ignore), successPolicy, CronJob timeZone"
  ],
  "concl": "컨트롤러 선택은 워크로드의 정체성과 실패 의미론에 대한 설계 결정이며, 플랫폼 팀은 이를 템플릿·정책으로 표준화해야 한다.",
  "kw": [
   "ReplicaSet",
   "maxSurge",
   "maxUnavailable",
   "rollout undo",
   "StatefulSet",
   "partition",
   "volumeClaimTemplates",
   "podFailurePolicy",
   "successPolicy"
  ]
 },
 "rel": [
  "ar-pod-model",
  "ar-controllers",
  "op-stateful-data"
 ]
},
{
 "id": "ar-resources-qos",
 "s": "ar",
 "area": "워크로드·스케줄링",
 "title": "자원 관리: requests·limits·QoS·쿼터",
 "kw": [
  "requests·limits",
  "QoS 클래스",
  "oom_score_adj",
  "CFS quota 쓰로틀링",
  "OOMKilled",
  "LimitRange·ResourceQuota",
  "in-place resize",
  "allocatable"
 ],
 "cues": [
  [
   "requests와 limits는 각각 누가 어디에 쓰는가? CPU와 메모리의 차이는?",
   "requests는 스케줄러의 노드 적합성(NodeResourcesFit) 판단, cgroup CPU 가중치(cpu.shares·cpu.weight), 축출 순위에 쓰인다. limits는 런타임이 cgroup으로 집행한다. CPU는 압축 가능 자원이라 한도를 넘으면 CFS quota로 쓰로틀링되고, 메모리는 비압축 자원이라 한도를 넘으면 커널 OOM killer가 컨테이너를 죽인다(OOMKilled, exit 137)."
  ],
  [
   "QoS 클래스 판정 규칙과 클래스별 oom_score_adj 값은?",
   "Guaranteed: 모든 컨테이너가 cpu·memory 모두 requests=limits(limits만 주면 requests가 같은 값으로 채워짐). BestEffort: 어떤 컨테이너에도 requests·limits가 없음. 나머지는 Burstable. oom_score_adj는 Guaranteed -997, BestEffort 1000, Burstable은 max(2, 1000 − 1000×메모리 requests/노드 메모리) 상한 999다. 이 클러스터는 containerd restrict_oom_score_adj 때문에 Guaranteed가 0으로 관찰된다."
  ],
  [
   "CPU limit을 주면 왜 지연 꼬리(tail latency)가 생기는가?",
   "CFS는 cfs_period(기본 100ms)마다 quota=limit×period만큼만 CPU 시간을 준다(200m → 20ms). 멀티스레드 앱이 주기 초반에 quota를 다 쓰면 남은 주기 동안 전부 멈춰 지연이 수십 ms 늘어난다. cpu.stat의 nr_throttled로 확인하며, 지연 민감 서비스는 limit을 빼고 requests를 정확히 주거나 CPU Manager static 정책(Guaranteed 정수 CPU 전용 할당)을 쓴다."
  ],
  [
   "LimitRange와 ResourceQuota는 어떻게 다르고 왜 함께 쓰는가?",
   "LimitRange는 네임스페이스의 컨테이너·파드별 기본값(defaultRequest·default)·최소·최대·비율을 정하는 변이+검증 어드미션이다. ResourceQuota는 네임스페이스 합계(requests.cpu·limits.memory·pods·객체 수)를 상한으로 막는다. 쿼터가 compute 자원을 걸면 requests 없는 파드는 거부되므로 LimitRange 기본값과 짝지어 쓴다."
  ],
  [
   "제자리 자원 변경(in-place pod resize)의 동작과 제약은?",
   "1.27 알파, 1.33 베타, 1.35 GA. resize 서브리소스로 실행 중 파드의 requests·limits를 바꾸며 resizePolicy(NotRequired·RestartContainer)로 재시작 여부를 정한다. 적용 결과는 status.containerStatuses[].resources·allocatedResources와 PodResizePending(Deferred·Infeasible)·PodResizeInProgress 조건으로 보인다. QoS 클래스를 바꾸는 변경은 거부되고 일반 patch로는 resources를 못 바꾼다."
  ],
  [
   "노드 allocatable은 어떻게 계산되며 예약을 안 주면 어떤 위험이 있는가?",
   "allocatable = capacity − kube-reserved − system-reserved − 하드 축출 임계값이고, 스케줄러는 이 값에서 파드 requests 합을 뺀 만큼만 배치한다. kind 노드처럼 예약이 없으면 allocatable=capacity라 파드가 kubelet·containerd·systemd 몫까지 차지해 노드 OOM·NotReady가 날 수 있다. enforceNodeAllocatable=pods는 kubepods cgroup 상한으로 이를 집행한다."
  ]
 ],
 "notes": "## 1. 정의\n- 자원 관리는 **선언(requests·limits) → 배치(스케줄러) → 집행(kubelet·cgroup) → 회수(축출·OOM)** 의 연쇄다. requests는 \"예약\", limits는 \"상한\", QoS 클래스는 그 조합으로 정해지는 **압박 시 희생 순서**다. cgroup 파일 구조는 Docker 노트 참고.\n\n## 2. 구성과 원리\n~~~text\nresources ─→ kube-scheduler: Σrequests ≤ allocatable ? (NodeResourcesFit)\n          └→ kubelet → runc: kubepods ─┬─ pod<uid> (Guaranteed)  ├─ burstable ─ pod  └─ besteffort ─ pod\ncpu requests → cpu.shares(v1)·cpu.weight(v2), cpu limits → cfs_quota_us / cfs_period_us\nmemory limits → memory.limit_in_bytes(v1)·memory.max(v2) → 초과 시 OOM kill\nallocatable = capacity − kube-reserved − system-reserved − 하드 축출 임계값\n~~~\n\n| QoS | 조건 | oom_score_adj(문서) | 이 클러스터 | 압박 시 |\n|---|---|---|---|---|\n| Guaranteed | 모든 컨테이너 cpu·memory requests = limits | -997 | 0 (restrict_oom_score_adj) | 마지막 |\n| Burstable | 그 밖 | max(2, 1000 − 1000×req÷용량), ≤ 999 | 999 (32Mi 요청) | 중간 |\n| BestEffort | requests·limits 전혀 없음 | 1000 | 1000 | 가장 먼저 |\n\n- 예(16GiB 노드): 요청 4Gi → 750, 8Gi → 500. 예약 1Gi+512Mi·축출 100Mi면 allocatable ≈ 14,748Mi.\n\n~~~yaml\n# file: qos.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: guaranteed}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers: [{name: c, image: alpine:3.20, imagePullPolicy: IfNotPresent, command: [\"sleep\",\"3600\"], resources: {limits: {cpu: 100m, memory: 64Mi}}}]\n---\napiVersion: v1\nkind: Pod\nmetadata: {name: burstable}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers: [{name: c, image: alpine:3.20, imagePullPolicy: IfNotPresent, command: [\"sleep\",\"3600\"],\n                resources: {requests: {cpu: 50m, memory: 32Mi}, limits: {cpu: 200m, memory: 128Mi}}}]\n---\napiVersion: v1\nkind: Pod\nmetadata: {name: besteffort}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers: [{name: c, image: alpine:3.20, imagePullPolicy: IfNotPresent, command: [\"sleep\",\"3600\"]}]\n~~~\n\n~~~sh\nkload alpine:3.20\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nk() { kubectl -n $TID \"$@\"; }\nk apply -f qos.yaml >/dev/null && k wait --for=condition=Ready pod --all --timeout=180s >/dev/null\nfor p in guaranteed burstable besteffort; do\n  s=$(k exec $p -- cat /proc/1/cgroup | grep -oE 'kubepods-(burstable|besteffort)' | sort -u || true)\n  echo \"$p $(k get pod $p -o jsonpath='{.status.qosClass}') oom=$(k exec $p -- cat /proc/1/oom_score_adj) ${s:-(QoS 슬라이스 없음)}\"\ndone\n# → guaranteed Guaranteed oom=0 (QoS 슬라이스 없음)\n# → burstable Burstable oom=999 kubepods-burstable\n# → besteffort BestEffort oom=1000 kubepods-besteffort\nk exec burstable -- cat /sys/fs/cgroup/cpu/cpu.cfs_quota_us /sys/fs/cgroup/cpu/cpu.shares | paste -sd' '   # → 20000 51\nkubectl get node kc-worker -o json | jq -r 'if .status.capacity.memory == .status.allocatable.memory then \"kc-worker: allocatable = capacity (예약 0)\" else \"예약 있음\" end'\n# → kc-worker: allocatable = capacity (예약 0)\n~~~\n- limits만 준 guaranteed는 requests가 같은 값으로 채워졌다. 200m limit → quota 20000/100000µs, 50m request → shares 51. 파드 수준 자원(spec.resources, 1.34 베타)은 파드 예산만으로 QoS가 정해진다.\n\n## 3. 집행과 제자리 변경: 쓰로틀링·OOMKilled·resize\n~~~yaml\n# file: hog.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: oom}\nspec:\n  restartPolicy: Never\n  containers: [{name: hog, image: python:3.13-slim, imagePullPolicy: IfNotPresent, resources: {limits: {cpu: 100m, memory: 64Mi}},\n                command: [\"python3\",\"-c\",\"b=bytearray(200*1024*1024); print('allocated')\"]}]\n---\napiVersion: v1\nkind: Pod\nmetadata: {name: spin}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers: [{name: c, image: alpine:3.20, imagePullPolicy: IfNotPresent, command: [\"sh\",\"-c\",\"while :; do :; done\"],\n                resources: {limits: {cpu: 50m, memory: 32Mi}}}]\n~~~\n\n~~~sh\nkload alpine:3.20\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nk() { kubectl -n $TID \"$@\"; }\nk apply -f hog.yaml >/dev/null && k wait --for=jsonpath='{.status.phase}'=Failed pod/oom --timeout=180s >/dev/null\nk get pod oom -o jsonpath='{.status.containerStatuses[0].state.terminated.reason} exit={.status.containerStatuses[0].state.terminated.exitCode}{\"\\n\"}'   # → OOMKilled exit=137\nk wait --for=condition=Ready pod/spin --timeout=180s >/dev/null; sleep 3\nk exec spin -- cat /sys/fs/cgroup/cpu/cpu.cfs_quota_us              # → 5000\nk exec spin -- awk '$1==\"nr_throttled\" && $2>0 {print \"nr_throttled > 0: 쓰로틀링 발생\"}' /sys/fs/cgroup/cpu/cpu.stat   # → nr_throttled > 0: 쓰로틀링 발생\nrz() { k patch pod spin --subresource resize -p \"{\\\"spec\\\":{\\\"containers\\\":[{\\\"name\\\":\\\"c\\\",\\\"resources\\\":$1}]}}\" 2>&1 || true; }\nrz '{\"requests\":{\"cpu\":\"100m\"},\"limits\":{\"cpu\":\"100m\"}}' >/dev/null\nuntil [ \"$(k get pod spin -o jsonpath='{.status.containerStatuses[0].resources.limits.cpu}')\" = 100m ]; do sleep 1; done\nk exec spin -- cat /sys/fs/cgroup/cpu/cpu.cfs_quota_us              # → 10000\nk get pod spin -o jsonpath='restarts={.status.containerStatuses[0].restartCount} qos={.status.qosClass}{\"\\n\"}'   # → restarts=0 qos=Guaranteed\nrz '{\"requests\":{\"cpu\":\"50m\"}}' | grep -o 'Pod QOS Class may not change as a result of resizing'   # → Pod QOS Class may not change as a result of resizing\nrz '{\"requests\":{\"cpu\":\"100\"},\"limits\":{\"cpu\":\"100\"}}' | grep -o \"node didn't have enough allocatable resources\"   # → node didn't have enough allocatable resources\n~~~\n- 50m limit은 100ms마다 5ms만 허용해 즉시 쓰로틀링된다. resize 서브리소스(1.35 GA)로 **재시작 없이** quota가 10000이 됐다. QoS를 바꾸는 변경과 allocatable 초과 요청은 API가 즉시 거부했다(여유만 부족하면 PodResizePending/Deferred).\n\n## 4. 거버넌스: LimitRange·ResourceQuota\n~~~yaml\n# file: quota.yaml\napiVersion: v1\nkind: LimitRange\nmetadata: {name: defaults}\nspec:\n  limits: [{type: Container, defaultRequest: {cpu: 50m, memory: 32Mi}, default: {cpu: 100m, memory: 64Mi}, max: {cpu: 200m, memory: 128Mi}}]\n---\napiVersion: v1\nkind: ResourceQuota\nmetadata: {name: team}\nspec: {hard: {requests.cpu: 120m, limits.memory: 256Mi, pods: \"3\"}}\n~~~\n\n~~~sh\nkload alpine:3.20\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nk() { kubectl -n $TID \"$@\"; }\nk apply -f quota.yaml >/dev/null\nrun() { k run \"$@\" --image=alpine:3.20 --image-pull-policy=IfNotPresent --restart=Never -- sleep 3600 2>&1 || true; }\nrun a >/dev/null; run b >/dev/null\nk get pod a -o jsonpath='a: {.spec.containers[0].resources.requests} {.status.qosClass}{\"\\n\"}'   # → a: {\"cpu\":\"50m\",\"memory\":\"32Mi\"} Burstable\nrun c | grep -o 'exceeded quota: team, requested: requests.cpu=50m, used: requests.cpu=100m, limited: requests.cpu=120m'\n# → exceeded quota: team, requested: requests.cpu=50m, used: requests.cpu=100m, limited: requests.cpu=120m\nrun d --overrides='{\"spec\":{\"containers\":[{\"name\":\"d\",\"image\":\"alpine:3.20\",\"resources\":{\"limits\":{\"cpu\":\"500m\"}}}]}}' | grep -o 'maximum cpu usage per Container is 200m, but limit is 500m'\n# → maximum cpu usage per Container is 200m, but limit is 500m\n~~~\n\n## 5. 실무 연결·최신 동향\n- 과대 요청이 비용: 스케줄링은 사용량이 아니라 **requests 합** 기준이라 사용률 15%에도 \"꽉 찬\" 클러스터가 된다 → VPA·제자리 변경으로 rightsizing(오토스케일링 노트).\n- CPU limit 논쟁: 지연 민감 서비스는 limit 제거 + requests 정확화(또는 CPU Manager static), 멀티테넌트는 유지하고 쓰로틀링 메트릭을 감시.\n- 장애 사례: BestEffort 배치가 메모리를 잠식해 축출보다 커널 OOM이 먼저 와 시스템 데몬까지 죽는다(노드 압박 노트). 쿼터만 있고 LimitRange가 없으면 requests 없는 차트 배포가 일제히 거부된다.\n- 동향(이 클러스터 v1.37.0 메트릭): InPlacePodVerticalScaling GA, InPlacePodLevelResourcesVerticalScaling BETA·켜짐(1.36 베타, 공식 블로그), PodLevelResourceManagers BETA·꺼짐, MemoryQoS BETA·켜짐이나 cgroup v2 기능이라 이 cgroup v1 노드에선 효과 없음.\n\n> 기술사 포인트: requests(배치)·limits(집행)·QoS(희생 순서)를 3단 구조도로 그리고, CPU 쓰로틀링 vs 메모리 OOM의 비대칭, LimitRange+ResourceQuota 거버넌스, 제자리 변경(1.35 GA)을 연결해 \"비용과 안정성의 트레이드오프\"로 견해를 맺는다.",
 "sum": "requests는 스케줄러 배치와 CPU 가중치·축출 순위에, limits는 cgroup 집행(CPU 쓰로틀링, 메모리 OOMKilled)에 쓰이며, 두 값의 조합이 Guaranteed·Burstable·BestEffort QoS와 oom_score_adj를 정한다. LimitRange는 기본값·상하한을, ResourceQuota는 네임스페이스 합계를 강제하고, 1.35 GA인 제자리 변경은 resize 서브리소스로 QoS를 유지한 채 실행 중 자원을 바꾼다. 노드 allocatable은 capacity에서 예약·축출 임계값을 뺀 값이다.",
 "essay": {
  "q": "쿠버네티스 컨테이너 자원 관리에 대하여 다음을 설명하시오. 가. requests와 limits의 역할 및 QoS 클래스 판정 나. CPU 쓰로틀링과 메모리 OOMKilled의 발생 원리 다. LimitRange·ResourceQuota·제자리 자원 변경을 활용한 멀티테넌트 자원 거버넌스 방안",
  "intro": "자원 관리는 선언(requests·limits) → 배치 → cgroup 집행 → 축출로 이어지는 연쇄이며, 비용과 안정성의 균형점이다.",
  "body": [
   "requests: NodeResourcesFit·cpu.shares·축출 순위, limits: CFS quota·memory limit, allocatable 계산",
   "QoS 3등급 판정 규칙과 oom_score_adj(-997·공식·1000), kubepods 슬라이스 계층",
   "CFS period·quota 쓰로틀링(nr_throttled)과 지연 꼬리, 메모리 초과 OOMKilled(exit 137)",
   "LimitRange 기본값·상한, ResourceQuota 합계 거부, in-place resize(resizePolicy·QoS 불변), 파드 수준 자원"
  ],
  "concl": "플랫폼 팀은 네임스페이스 템플릿에 쿼터·기본값을 내장하고 VPA·제자리 변경으로 rightsizing해 과대 요청 비용과 OOM 위험을 함께 줄여야 한다.",
  "kw": [
   "requests",
   "limits",
   "Guaranteed",
   "BestEffort",
   "oom_score_adj",
   "CFS quota",
   "OOMKilled",
   "ResourceQuota",
   "in-place resize"
  ]
 },
 "rel": [
  "ar-node-pressure",
  "op-autoscaling",
  "op-multitenancy"
 ]
}
);
