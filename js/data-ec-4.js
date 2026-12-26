/* 쿠버네티스 코넬 노트 데이터 (ec4) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "ec-runtime-security",
 "s": "ec",
 "area": "관측·메시·보안",
 "title": "런타임 보안: Falco·Tetragon",
 "kw": [
  "Falco",
  "modern eBPF",
  "Tetragon",
  "KubeArmor",
  "Falcosidekick",
  "감지 vs 차단",
  "TracingPolicy",
  "syscall"
 ],
 "cues": [
  [
   "이미지 스캔·서명·어드미션 정책이 있는데도 런타임 보안이 따로 필요한 이유는?",
   "배포 전 통제는 \"알려진 것\"만 막습니다. ① 제로데이·논리 취약점으로 정상 이미지가 침해되고 ② 크리덴셜 탈취 후 kubectl exec 같은 정당한 경로로 들어오며 ③ 실행 중 바이너리 투하(드리프트)·크립토마이닝·리버스 셸은 실행 시점에만 보입니다. 그래서 syscall 수준 관측(감지)과 커널 내 집행(차단)을 마지막 방어선으로 둡니다."
  ],
  [
   "Falco의 이벤트 처리 흐름을 구성요소 순서대로 설명하면?",
   "① 드라이버(modern eBPF 또는 커널 모듈)가 syscall을 링 버퍼로 보냄 ② libscap이 수집, libsinsp가 프로세스 트리·fd·컨테이너/파드 메타데이터로 상태를 보강 ③ 규칙 엔진이 list·macro·rule 조건을 평가 ④ 출력(stdout·파일·HTTP)으로 내보내고 Falcosidekick이 Slack·SIEM 등으로 라우팅합니다. k8saudit 플러그인을 쓰면 API 감사 이벤트도 같은 규칙 언어로 봅니다."
  ],
  [
   "Falco 드라이버의 종류와 최근 변화는?",
   "modern eBPF(CO-RE·BTF 기반, 드라이버 빌드 불필요, 프로브가 바이너리에 내장), 커널 모듈(kmod, 구형 커널 대안), 레거시 eBPF가 있었습니다. 0.38.0부터 modern eBPF가 기본 드라이버이고, 0.43.0에서 레거시 eBPF·gVisor 엔진·gRPC 출력이 폐기 예고, 0.44.0(2026-05)에서 제거되었습니다."
  ],
  [
   "Tetragon이 Falco와 구별되는 핵심은 무엇인가?",
   "Tetragon은 TracingPolicy(kprobe·tracepoint·LSM 훅)로 지정한 지점에서 커널 안에서 필터링하고 Sigkill·Override 같은 동작을 즉시 집행합니다. Falco식 \"감지 후 사용자 공간에서 대응\"은 탐지와 대응 사이 레이스(공격이 이미 끝남)가 있지만, 커널 내 집행은 그 syscall이 완료되기 전에 막을 수 있습니다. 대신 정책 오류가 곧 서비스 장애입니다."
  ],
  [
   "\"컨테이너 안 터미널 셸\" 규칙의 조건 구성과 오탐 관리 방법은?",
   "조건은 spawned_process(execve) and container(container.id != host) and 셸 바이너리 목록 and proc.tty != 0 입니다. 오탐은 ① 규칙 복사 대신 exceptions·list 추가(append)로 관리 ② 디버그 컨테이너·CI 러너 네임스페이스를 k8s 메타데이터로 제외 ③ priority·tags(MITRE)로 라우팅을 나눕니다. 규칙을 끄는 것보다 예외를 좁게 다는 것이 원칙입니다."
  ],
  [
   "/proc 폴링 방식 탐지의 한계와 syscall 기반 탐지에도 남는 장애 지점은?",
   "폴링은 스냅샷이라 수 밀리초에 끝나는 cat /etc/shadow 같은 단명 프로세스를 놓칩니다(실행 예시에서 확인). syscall 기반도 ① 링 버퍼가 넘치면 이벤트 드롭(Falco는 드롭 자체를 경고) ② 커널·BTF 호환성 ③ 노드당 특권 DaemonSet이라는 공격 표면 ④ 규칙 지연·CPU 오버헤드가 남습니다."
  ]
 ],
 "notes": "## 1. 개념\n- 런타임 보안(runtime security): 실행 중 컨테이너 행위를 syscall 수준에서 관측해 **감지(detect)** 하거나 **차단(enforce)** 하는 통제. 4C·Falco 개요는 정보보안 노트, cgroups는 Docker 노트 참조.\n- 위협: 컨테이너 탈출, 크립토마이닝(포트 3333 등), 리버스 셸, 토큰·/etc/shadow 읽기, 바이너리 투하(드리프트). 배포 전 통제는 \"무엇이 실행될지\", 런타임 보안은 \"실제로 한 일\"을 봅니다.\n\n## 2. 구성과 원리\n~~~text\nsyscall ─▶ 드라이버(modern eBPF/kmod) ─▶ libscap ─▶ libsinsp(프로세스 트리·fd·파드 메타)\n        ─▶ 규칙 엔진 ─▶ 출력 ─▶ Falcosidekick ─▶ SIEM·Talon(대응)\nTetragon: kprobe/LSM 훅 ─▶ 커널 안 필터 ─▶ Sigkill·Override(왕복 없음)\n~~~\n- 메타데이터 보강: 커널은 컨테이너를 모르므로 cgroup 경로(cri-containerd-<id>.scope)의 id로 CRI를 조회해 k8s.pod.name 등을 채움(실행 ①).\n- kubectl exec 프로세스는 PID 1이 아닌 containerd-shim의 자식이고 컨테이너 안 PID≠1 → exec 유입 판별 근거.\n\n| 구분 | Falco | Tetragon | KubeArmor | seccomp·securityContext |\n|---|---|---|---|---|\n| 관측 지점 | syscall(+감사 플러그인) | kprobe·tracepoint·LSM | LSM(AppArmor·BPF-LSM) | 커널 필터·어드미션 |\n| 기본 동작 | 감지·알림 | 관측 + 커널 내 집행 | 허용목록 집행 | 사전 차단 |\n| 정책 단위 | YAML 규칙 | TracingPolicy CRD | KubeArmorPolicy CRD | 파드 스펙 |\n| 함정 | 이벤트 드롭·오탐 피로 | 정책 오류 = 장애 | LSM 지원 커널 필요 | 행위 맥락 없음 |\n\n(이 환경에서는 실행하지 않음: 특권 DaemonSet·커널 eBPF 필요, 이미지 차단. Falco 규칙은 실행 ②에서 재현)\n~~~yaml\napiVersion: cilium.io/v1alpha1\nkind: TracingPolicy                     # /etc/shadow 접근 즉시 종료\nmetadata: {name: block-shadow}\nspec:\n  kprobes:\n  - call: security_file_permission\n    args: [{index: 0, type: file}, {index: 1, type: int}]\n    selectors: [{matchArgs: [{index: 0, operator: Equal, values: [\"/etc/shadow\"]}], matchActions: [{action: Sigkill}]}]\n~~~\n\n## 3. 실행 예시\n~~~yaml\n# file: victim.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: victim}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers: [{name: app, image: nginx:1.29-alpine, imagePullPolicy: Never, command: [sleep, \"3600\"], resources: {requests: {cpu: 10m, memory: 16Mi}}}]\n~~~\n~~~sh\n# file: scan.sh\nfor p in /proc/[0-9]*; do        # comm 컨테이너안PID 부모comm 민감fd\n  grep -q \"$1\" $p/cgroup 2>/dev/null || continue\n  pp=$(awk '/^PPid/{print $2}' $p/status)\n  echo $(cat $p/comm) $(awk '/^NSpid/{print $NF}' $p/status) $(cat /proc/$pp/comm) $(ls -l $p/fd 2>/dev/null | grep -o /etc/shadow | head -1)\ndone\n~~~\n① 수상한 동작 재현 → 노드에서 읽기만으로 흔적 찾기\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f victim.yaml >/dev/null && kubectl -n $TID wait --for=condition=Ready pod/victim --timeout=180s >/dev/null\nnode=$(kubectl -n $TID get pod victim -o jsonpath='{.spec.nodeName}')\ncid=$(kubectl -n $TID get pod victim -o jsonpath='{.status.containerStatuses[0].containerID}')\nex(){ kubectl get --raw /metrics | awk '/^apiserver_request_total/ && /subresource=\"exec\"/{s+=$NF} END{print s+0}'; }\na=$(ex)\nkubectl -n $TID exec victim -- cat /etc/shadow >/dev/null                 # 단명 프로세스\nkubectl -n $TID exec victim -- sh -c 'exec 3</etc/shadow; sleep 30; :' >/dev/null 2>&1 & bg=$!\nfor i in $(seq 30); do docker exec -i $node sh -s ${cid#*//} < scan.sh > p.txt; grep -q '^sh .*shadow' p.txt && break; sleep 1; done\ngrep '^sleep 1 containerd-shim$' p.txt\ngrep '^sh ' p.txt | awk '$2!=1{print $1, \"PID≠1\", $3, $4}'\necho \"cat 프로세스: $(grep -c '^cat ' p.txt || true)개\"\nawk -v a=$a -v b=$(ex) 'BEGIN{print (b>a) ? \"API 서버 pods/exec 카운터 증가\" : \"변화 없음\"}'\nkill $bg 2>/dev/null || true\n# → sleep 1 containerd-shim                      (컨테이너 init: PID 1)\n# → sh PID≠1 containerd-shim /etc/shadow         (exec 유입 셸, 민감 fd)\n# → cat 프로세스: 0개                            (폴링은 단명 프로세스를 놓침)\n# → API 서버 pods/exec 카운터 증가\n~~~\n② 규칙 엔진 흉내: macro·list 확장 → 조건 평가 → 감지/차단\n~~~python\nimport re\nLISTS = {'shell_binaries': ['sh', 'bash'], 'sensitive_files': ['/etc/shadow'], 'miner_ports': ['3333', '14444']}\nMACROS = {'container': 'container.id != host', 'spawned_process': 'evt.type = execve'}\nRULES = [('Terminal shell in container', 'NOTICE', 'spawned_process and container and proc.name in (shell_binaries) and proc.tty != 0'),\n         ('Read sensitive file', 'WARNING', 'evt.type = openat and container and fd.name in (sensitive_files) and not proc.name in (sshd)'),\n         ('Drop and execute new binary', 'CRITICAL', 'spawned_process and container and proc.is_exe_upper_layer = true'),\n         ('Outbound to mining pool', 'CRITICAL', 'evt.type = connect and container and fd.rport in (miner_ports)')]\ndef compile_rule(c):                      # Falco식 조건 → 파이썬 식\n    for m, body in MACROS.items():\n        c = re.sub(rf'\\b{m}\\b(?!\\.)', f'({body})', c)\n    c = re.sub(r'([\\w.]+) in \\(([^)]*)\\)', lambda m: f'str(e.get(\"{m[1]}\")) in {sum((LISTS.get(x.strip(), [x.strip()]) for x in m[2].split(\",\")), [])}', c)\n    c = re.sub(r'([\\w.]+) (!=|=) ([\\w./]+)', lambda m: f'str(e.get(\"{m[1]}\")) {\"==\" if m[2] == \"=\" else \"!=\"} \"{m[3]}\"', c)\n    return lambda e: eval(c, {'str': str}, {'e': e})\nF = ['container.id', 'evt.type', 'proc.name', 'proc.tty']\nEVENTS = [dict(zip(F, r)) for r in [('c1', 'execve', 'nginx', 0), ('c1', 'execve', 'bash', 34816), ('host', 'execve', 'bash', 34817)]]\nEVENTS += [{'container.id': 'c1', 'evt.type': 'openat', 'proc.name': 'cat', 'fd.name': '/etc/shadow'},\n           {'container.id': 'c1', 'evt.type': 'execve', 'proc.name': 'xmrig', 'proc.is_exe_upper_layer': 'true'},\n           {'container.id': 'c1', 'evt.type': 'connect', 'proc.name': 'xmrig', 'fd.rport': 3333}]\nrules = [(n, p, compile_rule(c)) for n, p, c in RULES]\nfor e in EVENTS:\n    hit = [f'{n}[{p}]→{\"차단(Sigkill)\" if p == \"CRITICAL\" else \"감지\"}' for n, p, f in rules if f(e)]\n    print(f\"{e['evt.type']}:{e['proc.name']}@{e['container.id']} →\", ', '.join(hit) or '정상')\n# → execve:nginx@c1 → 정상\n# → execve:bash@c1 → Terminal shell in container[NOTICE]→감지\n# → execve:bash@host → 정상\n# → openat:cat@c1 → Read sensitive file[WARNING]→감지\n# → execve:xmrig@c1 → Drop and execute new binary[CRITICAL]→차단(Sigkill)\n# → connect:xmrig@c1 → Outbound to mining pool[CRITICAL]→차단(Sigkill)\n~~~\n③ 예방: 같은 공격을 느슨한 파드와 하드닝 파드에\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nsed 's/victim/loose/' victim.yaml > loose.yaml\nsed -e 's/victim/hard/' -e 's/^  containers:/  securityContext: {runAsNonRoot: true, runAsUser: 65534, seccompProfile: {type: RuntimeDefault}}\\n&/' \\\n  -e 's/16Mi}}/16Mi}}, securityContext: {readOnlyRootFilesystem: true, allowPrivilegeEscalation: false, capabilities: {drop: [ALL]}}/' victim.yaml > hard.yaml\nkubectl -n $TID apply -f loose.yaml -f hard.yaml >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/loose pod/hard --timeout=180s >/dev/null\ncat > atk.sh <<'EOF'\nt(){ if sh -c \"$2\" >/dev/null 2>&1; then r=성공; else r=차단; fi; printf ' %s=%s' \"$1\" $r; }\nt 민감파일 \"cat /etc/shadow\"; t 바이너리투하 \"cp /bin/busybox /bin/xmrig\"; t userns \"unshare -r true\"; t ping \"ping -c1 -W1 127.0.0.1\"; echo\nEOF\nfor p in loose hard; do echo \"$p:$(kubectl -n $TID exec -i $p -- sh < atk.sh)\"; done\n# → loose: 민감파일=성공 바이너리투하=성공 userns=성공 ping=성공\n# → hard: 민감파일=차단 바이너리투하=차단 userns=차단 ping=성공\n~~~\n- hard의 ping 성공: capability가 0이어도 ping_group_range가 0~2147483647로 열려 ICMP 데이터그램 소켓 허용(NET_RAW 제거로 안 막힘).\n\n## 4. 실무 연결·최신 동향\n- 파이프라인: 수집 → 보강 → 억제 → 라우팅(Falcosidekick) → 대응(Talon·SOAR: 격리 NetworkPolicy → 사람 확인 → 삭제) → 포렌식. 자동 대응은 단계화.\n- 장애 사례: 커널 업그레이드 후 드라이버 불일치·링 버퍼 넘침으로 이벤트가 빠지는데 파드는 Running → 드롭률에 알림. 탐지 DaemonSet은 노드 루트 권한의 고가치 표적(서명·전용 네임스페이스 필수).\n- 플랫폼 팀: 규칙 GitOps, 팀 레이블로 알림 소유자 지정, 감사·syscall 상관 분석.\n- 동향: Falco 2024-02 CNCF 졸업, 0.38.0부터 modern eBPF 기본, 0.44.0(2026-05)에서 레거시 eBPF·gVisor·gRPC 출력 제거. Tetragon은 Cilium 하위 프로젝트.\n> 기술사 포인트: \"감지(Falco) vs 커널 내 집행(Tetragon) vs 사전 차단(seccomp·PSA)\"을 표로 나누고 이벤트 드롭·오탐·특권 에이전트 위험과 단계적 대응을 견해로 제시하세요.",
 "sum": "런타임 보안은 syscall 수준에서 실행 중 행위를 관측해 배포 전 통제가 못 보는 침해를 잡는 마지막 방어선입니다. Falco는 modern eBPF로 이벤트를 받아 규칙으로 감지하고, Tetragon은 커널 안에서 Sigkill 같은 집행까지 하며, seccomp·securityContext는 공격면 자체를 줄입니다. 이벤트 드롭·오탐·특권 에이전트라는 한계를 메트릭과 단계적 대응으로 관리해야 합니다.",
 "essay": {
  "q": "컨테이너 런타임 보안에 대하여 다음을 설명하시오. 가. 런타임 위협 유형과 배포 전 통제의 한계 나. Falco와 Tetragon의 구조 및 감지·차단 방식 비교 다. 이벤트 처리·대응 파이프라인 설계와 운영상 고려사항",
  "intro": "이미지 스캔·어드미션은 실행 전 통제이므로 실행 중 침해(제로데이·크리덴셜 악용·드리프트)를 잡으려면 커널 이벤트 기반 런타임 보안이 필요함",
  "body": [
   "런타임 위협: 컨테이너 탈출, 크립토마이닝, 리버스 셸, 민감 파일·토큰 탈취, 바이너리 드리프트와 배포 전 통제의 사각",
   "Falco 구조: 드라이버(modern eBPF·kmod) → libscap/libsinsp 보강 → 규칙 엔진 → 출력·Falcosidekick, 감지 중심",
   "Tetragon: TracingPolicy(kprobe·LSM)와 커널 내 필터·Sigkill 집행, 감지-대응 레이스 제거와 정책 오류 위험",
   "파이프라인: 보강·억제·라우팅·단계적 자동 대응(격리→확인→삭제), 드롭 메트릭·특권 에이전트 보호·규칙 GitOps"
  ],
  "concl": "하드닝으로 공격면을 줄이고 감지와 커널 내 집행을 위험도별로 조합하되, 이벤트 드롭과 오탐을 운영 지표로 관리하는 것이 핵심이라 봄",
  "kw": [
   "syscall",
   "modern eBPF",
   "Falco",
   "Tetragon",
   "TracingPolicy",
   "Sigkill",
   "Falcosidekick",
   "이벤트 드롭",
   "seccomp"
  ]
 },
 "rel": [
  "op-pod-security",
  "op-cluster-hardening",
  "op-ebpf-networking"
 ]
},
{
 "id": "ec-workload-identity",
 "s": "ec",
 "area": "관측·메시·보안",
 "title": "워크로드 아이덴티티와 인증서",
 "kw": [
  "cert-manager",
  "SPIFFE/SPIRE",
  "SVID",
  "IRSA·Pod Identity",
  "OIDC 발급자",
  "TokenRequest",
  "ClusterTrustBundle",
  "PodCertificateRequest"
 ],
 "cues": [
  [
   "워크로드 아이덴티티란 무엇이며 정적 비밀(액세스 키) 방식보다 나은 점은?",
   "플랫폼이 \"이 파드가 어떤 SA·네임스페이스·노드에서 돈다\"를 증명(attestation)하고 그 결과로 단기·대상 한정 자격(JWT·X.509)을 발급하는 체계입니다. ① 비밀 배포·저장이 없고 ② 수명이 짧아 유출 피해가 제한되며 ③ aud·파드 바인딩으로 재사용이 막히고 ④ 회전이 자동입니다."
  ],
  [
   "cert-manager의 객체 흐름과 기본 갱신 시점은?",
   "Issuer/ClusterIssuer(ACME·CA·Vault 등) ← Certificate가 CertificateRequest를 만들고, ACME면 Order → Challenge(HTTP-01·DNS-01)를 거쳐 kubernetes.io/tls Secret에 저장합니다. 기본 수명 90일, renewBefore를 안 주면 수명의 2/3 시점에 갱신하고, v1.18부터 개인키 rotationPolicy 기본이 Always입니다."
  ],
  [
   "SPIFFE/SPIRE에서 SVID 발급까지의 증명 과정은?",
   "SPIRE 서버가 신뢰 도메인 CA, 노드마다 SPIRE 에이전트가 있습니다. ① 노드 증명(예: k8s PSAT 토큰)으로 에이전트가 신원 획득 ② 워크로드가 Workload API(유닉스 소켓)로 요청하면 에이전트가 커널에서 PID를 얻고 kubelet 조회로 파드·SA를 확인(워크로드 증명) ③ 등록 항목과 일치하면 spiffe://도메인/ns/x/sa/y 형식 X.509·JWT SVID를 발급·자동 회전합니다."
  ],
  [
   "EKS IRSA, EKS Pod Identity, GKE Workload Identity의 차이는?",
   "IRSA는 클러스터 OIDC 발급자를 IAM OIDC 공급자로 등록하고 aud=sts.amazonaws.com 투영 토큰으로 AssumeRoleWithWebIdentity(SA 어노테이션 eks.amazonaws.com/role-arn). Pod Identity는 노드 에이전트 DaemonSet과 연결(association) API로 SA↔역할을 매핑해 클러스터별 OIDC 공급자 등록이 필요 없습니다. GKE는 워크로드 풀(PROJECT.svc.id.goog)과 노드 메타데이터 서버가 KSA 토큰을 구글 토큰으로 교환합니다."
  ],
  [
   "바운드 서비스어카운트 토큰의 클레임과 무효화 조건은?",
   "iss(--service-account-issuer), aud(요청 대상), sub(system:serviceaccount:ns:sa), exp·iat·nbf·jti, kubernetes.io(namespace·serviceaccount·pod·node 이름과 UID)를 담습니다. 바인딩한 파드(또는 Secret)가 삭제되거나 UID가 다르면 TokenReview가 \"invalidated\"로 거부하고, aud 불일치도 거부합니다. 파드 투영 토큰은 kubelet이 3607초로 요청해도 확장 만료 시 1년이 되며 warnafter로 갱신을 유도합니다."
  ],
  [
   "ClusterTrustBundle과 PodCertificateRequest는 각각 무엇을 해결하나?",
   "ClusterTrustBundle은 서명자별 신뢰 앵커(CA 묶음)를 클러스터 범위 객체로 배포하고 clusterTrustBundle 투영 볼륨으로 파드에 넣어 ConfigMap 복제를 없앱니다. PodCertificateRequest는 kubelet이 키를 만들고 PCR을 생성하면 외부 서명자가 status에 체인을 채우는 방식으로 파드별 X.509를 발급·회전합니다(발급 전에는 파드가 시작하지 않음). 이 v1.37 클러스터에서 둘 다 certificates.k8s.io/v1 GA로 확인했습니다."
  ]
 ],
 "notes": "## 1. 개념\n- 워크로드 아이덴티티: 워크로드 신원을 비밀이 아닌 **플랫폼 증명(attestation)** 으로 확립하고 단기·대상 한정 자격(JWT·X.509)을 발급하는 체계. SA 기본은 RBAC 노트, PKI는 정보보안 노트.\n- 검증: JWT는 OIDC discovery → JWKS 공개키, X.509는 신뢰 앵커(CA 묶음)까지 체인. 회전의 본질은 \"신뢰 앵커를 겹쳐 배포하기\".\n\n## 2. 구성과 원리\n~~~text\nkubelet ─TokenRequest(aud, 파드 바인딩)─▶ kube-apiserver(sa.key 서명) ─▶ 투영 파일 ─▶ 앱\n앱 ─토큰─▶ 클라우드 STS ─▶ openid-configuration → jwks_uri → 서명·iss·aud·sub 검증 → 임시 자격\nkubelet ─키 생성·PCR─▶ 서명자 ─status.certificateChain─▶ kubelet ─▶ 파드 볼륨\n~~~\n| 구분 | cert-manager | SPIFFE/SPIRE | PodCertificateRequest | 클라우드 IAM 연합 |\n|---|---|---|---|---|\n| 자격·용도 | X.509 Secret, Ingress·웹훅 TLS | X.509·JWT SVID, 서비스 mTLS | X.509 투영 볼륨, 파드 mTLS | 임시 자격, 클라우드 API |\n| 신원 근거 | Certificate 스펙 | 노드·워크로드 증명 | kubelet이 아는 파드·SA·노드 | SA 토큰 클레임 |\n| 키 위치 | Secret(etcd) | 에이전트 메모리·소켓 | kubelet 생성, 파드 볼륨 | 키 없음(토큰 교환) |\n\n- cert-manager: Certificate → CertificateRequest → (ACME) Order → Challenge(HTTP-01·DNS-01) → tls Secret. 기본 90일, 수명 2/3 지점 갱신, 키가 etcd에 있어 암호화 전제.\n- 클라우드: IRSA(OIDC 공급자 + AssumeRoleWithWebIdentity), EKS Pod Identity(노드 에이전트 + 연결 API), GKE(워크로드 풀 + 메타데이터 서버). IRSA류는 JWKS가 외부에서 조회 가능해야 함.\n\n## 3. 실행 예시\n~~~python\n# file: verify_jwt.py\nimport base64, hashlib, json, sys            # STS의 RS256 검증을 표준 라이브러리로\nd = lambda s: base64.urlsafe_b64decode(s + '=' * (-len(s) % 4))\nh, p, s = open(sys.argv[1]).read().strip().split('.')\nk = next(k for k in json.load(open(sys.argv[2]))['keys'] if k['kid'] == json.loads(d(h))['kid'])\nn, e = (int.from_bytes(d(k[x])) for x in 'ne')\nem = pow(int.from_bytes(d(s)), e, n).to_bytes((n.bit_length() + 7) // 8)  # PKCS#1 v1.5\ndi = bytes.fromhex('3031300d060960864801650304020105000420') + hashlib.sha256(f'{h}.{p}'.encode()).digest()\nprint('JWKS kid 일치, RS256 서명', 'OK' if em == b'\\x00\\x01' + b'\\xff' * (len(em) - len(di) - 3) + b'\\x00' + di else 'FAIL')\n~~~\n① TokenRequest 클레임·투영 토큰·OIDC discovery·서명 검증·TokenReview\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID create sa app >/dev/null\nkubectl -n $TID run app --image=nginx:1.29-alpine --image-pull-policy=Never --restart=Never \\\n  --overrides='{\"spec\":{\"serviceAccountName\":\"app\",\"terminationGracePeriodSeconds\":0}}' -- sleep 3600 >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/app --timeout=180s >/dev/null\ncl(){ cut -d. -f2 $1 | tr _- /+ | jq -R '@base64d | fromjson'; }\nkubectl -n $TID create token app --audience=sts.example.com --duration=10m --bound-object-kind=Pod --bound-object-name=app > tok\ncl tok | jq -r '[.iss, .aud[0], .sub, .[\"kubernetes.io\"].pod.name, .exp-.iat] | join(\" \")'\nkubectl -n $TID exec app -- cat /var/run/secrets/kubernetes.io/serviceaccount/token > ptok\ncl ptok | jq -r '\"투영 토큰 수명 \\(.exp-.iat)초, warnafter \\(.[\"kubernetes.io\"].warnafter-.iat)초\"'\nkubectl get --raw /.well-known/openid-configuration | jq -r '\"jwks=\\(.jwks_uri|sub(\"^https://[^/]+\";\"\")) alg=\\(.id_token_signing_alg_values_supported[0])\"'\nkubectl get --raw /openid/v1/jwks > jwks.json && python3 verify_jwt.py tok jwks.json\nrev(){ jq -n --arg t \"$(cat tok)\" --arg a $1 '{apiVersion:\"authentication.k8s.io/v1\",kind:\"TokenReview\",spec:{token:$t,audiences:[$a]}}' \\\n  | kubectl create -f - -o json | jq -r '.status.authenticated // .status.error'; }\nrev sts.example.com\nrev other.example.com | grep -o 'is invalid for the target audiences'\nkubectl -n $TID delete pod app --wait=true >/dev/null\nfor i in $(seq 20); do r=$(rev sts.example.com); case $r in *invalidated*) break;; esac; sleep 2; done\necho \"$r\" | grep -o 'service account token has been invalidated'\n# → https://kubernetes.default.svc.cluster.local sts.example.com system:serviceaccount:ec-workload-identity:app app 600\n# → 투영 토큰 수명 31536000초, warnafter 3607초   (3607초 요청 → 1년 확장)\n# → jwks=/openid/v1/jwks alg=RS256\n# → JWKS kid 일치, RS256 서명 OK\n# → true\n# → is invalid for the target audiences\n# → service account token has been invalidated    (바인딩 파드 삭제)\n~~~\n~~~yaml\n# file: pod.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: id-demo}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers: [{name: app, image: nginx:1.29-alpine, imagePullPolicy: Never, command: [sleep, \"3600\"],\n    resources: {requests: {cpu: 10m, memory: 16Mi}}, volumeMounts: [{name: id, mountPath: /var/run/id}]}]\n  volumes: [{name: id, projected: {sources: [{podCertificate: {signerName: ec-workload-identity.example.com/demo,\n    keyType: ECDSAP256, credentialBundlePath: bundle.pem}}]}}]\n~~~\n② PodCertificateRequest: 서명자가 되어 SPIFFE 인증서 발급 → TLS Secret\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f pod.yaml >/dev/null\nfor i in $(seq 60); do r=$(kubectl -n $TID get podcertificaterequests -o name); [ -n \"$r\" ] && break; sleep 2; done\necho \"$(kubectl -n $TID get pod id-demo -o jsonpath='{.status.phase}') $(kubectl -n $TID get $r -o jsonpath='{.spec.signerName} {.spec.maxExpirationSeconds}')\"\nopenssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -keyout ca.key -out ca.crt -days 30 -subj /CN=demo-wl-ca 2>/dev/null\nkubectl -n $TID get $r -o jsonpath='{.spec.stubPKCS10Request}' | base64 -d > csr.der\necho \"subjectAltName=URI:spiffe://cluster.local/ns/$TID/sa/default\" > ext.cnf\nopenssl x509 -req -inform DER -in csr.der -CA ca.crt -CAkey ca.key -CAcreateserial -days 1 -subj / -extfile ext.cnf -out leaf.crt 2>/dev/null\ns(){ date -d \"$(openssl x509 -in leaf.crt -noout -$1 | cut -d= -f2)\" +%s; }; t(){ date -u -d @$1 +%FT%TZ; }\nnb=$(s startdate); na=$(s enddate)\njq -n --arg c \"$(cat leaf.crt ca.crt)\" --arg nb $(t $nb) --arg na $(t $na) --arg br $(t $((nb + 57600))) \\\n  '{status:{certificateChain:$c,notBefore:$nb,notAfter:$na,beginRefreshAt:$br,conditions:[{type:\"Issued\",status:\"True\",reason:\"Signed\",message:\"demo\",lastTransitionTime:$nb}]}}' > st.json\nkubectl -n $TID patch $r --subresource=status --type=merge --patch-file st.json >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/id-demo --timeout=180s >/dev/null && echo \"발급 후 Ready\"\nkubectl -n $TID exec id-demo -- cat /var/run/id/bundle.pem > b.pem\necho \"PEM $(grep -c BEGIN b.pem)개, 첫 블록 $(head -1 b.pem)\"\nopenssl x509 -in b.pem -noout -ext subjectAltName | grep -o 'spiffe:.*'\nopenssl pkey -in b.pem -out k.pem && kubectl -n $TID create secret tls id-tls --cert=leaf.crt --key=k.pem >/dev/null\nkubectl -n $TID get secret id-tls -o jsonpath='{.type}{\"\\n\"}'\n# → Pending ec-workload-identity.example.com/demo 86400   (credential bundle is not issued yet)\n# → 발급 후 Ready\n# → PEM 3개, 첫 블록 -----BEGIN PRIVATE KEY-----   (kubelet 생성 키 + 체인 2개)\n# → spiffe://cluster.local/ns/ec-workload-identity/sa/default\n# → kubernetes.io/tls      (파드 키 + 발급 인증서; kubectl이 키 쌍 일치를 검사)\n~~~\n\n## 4. 회전과 실무 연결·최신 동향\n- 회전: 새 신뢰 앵커 선배포(공존) → 새 키 발급 → 구 앵커 제거(역순이면 전면 장애). SA 서명 키는 --service-account-key-file 복수 지정으로 JWKS에 구·신 키 공존. 앱은 재로딩 필요(nginx reload, Envoy SDS). PCR은 beginRefreshAt에 kubelet이 재발급.\n- 장애 사례: ① cert-manager 웹훅 인증서 만료로 인한 순환 의존 ② 발급자 URL이 내부 주소라 STS가 JWKS를 못 읽음 ③ 토큰을 캐시하는 구형 SDK가 확장 만료 없는 클러스터에서 1시간 뒤 401.\n- 플랫폼 팀: 앱별 SA, 시스템별 aud(재사용 차단), 정적 키 Secret 금지 + 연합 신원 템플릿, SPIFFE ID와 IAM 신원 명명 규칙 통일.\n- 동향: cert-manager 2024-11 CNCF 졸업, SPIFFE/SPIRE 졸업 프로젝트. 이 v1.37 클러스터에서 ClusterTrustBundle·PodCertificateRequest가 certificates.k8s.io/v1 GA, ExternalServiceAccountTokenSigner(외부 KMS 서명)도 GA로 확인(api-resources·기능 게이트 메트릭).\n> 기술사 포인트: \"증명 → 단기 자격 발급 → 외부 검증(OIDC·JWKS / CA 체인) → 회전\" 4단계 틀로 cert-manager·SPIRE·PCR·클라우드 연합을 비교하고 비밀 없는(secretless) 설계를 견해로 제시하세요.",
 "sum": "워크로드 아이덴티티는 플랫폼이 파드의 SA·네임스페이스·노드를 증명하고 단기·대상 한정 자격을 발급하는 체계로, 정적 비밀을 없앱니다. JWT는 OIDC discovery와 JWKS로, X.509는 신뢰 앵커 체인으로 검증하며 cert-manager·SPIRE·PodCertificateRequest·클라우드 IAM 연합이 각각 다른 자리를 맡습니다. 회전은 신뢰 앵커를 겹쳐 배포하는 순서가 핵심입니다.",
 "essay": {
  "q": "쿠버네티스 워크로드 아이덴티티에 대하여 다음을 설명하시오. 가. 바운드 서비스어카운트 토큰과 OIDC 연합의 동작 원리 나. cert-manager, SPIFFE/SPIRE, PodCertificateRequest의 비교 다. 인증서·서명 키 회전 전략과 장애 예방 방안",
  "intro": "정적 액세스 키는 유출·회전 문제가 크므로 플랫폼 증명 기반의 단기 자격(JWT·X.509)으로 워크로드 신원을 확립하는 것이 클라우드 네이티브 보안의 기본임",
  "body": [
   "바운드 토큰: TokenRequest의 aud·수명·파드 바인딩, iss·sub·kubernetes.io 클레임, 파드 삭제 시 무효화, 확장 만료와 warnafter",
   "OIDC 연합: /.well-known/openid-configuration과 JWKS 공개, IRSA·EKS Pod Identity·GKE Workload Identity의 교환 구조",
   "비교: cert-manager(Issuer·Certificate·ACME·Secret), SPIRE(노드·워크로드 증명, SVID), PCR(kubelet 키 생성·외부 서명자·투영 볼륨), ClusterTrustBundle",
   "회전: 신뢰 앵커 선배포·공존, SA 서명 키 복수 공개키, renewBefore·beginRefreshAt, 앱 재로딩과 만료 모니터링"
  ],
  "concl": "신원은 증명·발급·검증·회전의 수명주기로 설계해야 하며, v1.37의 PCR·ClusterTrustBundle GA로 secretless mTLS 신원을 플랫폼 표준으로 삼을 시점이라 봄",
  "kw": [
   "TokenRequest",
   "audience",
   "OIDC discovery",
   "JWKS",
   "IRSA",
   "SPIFFE",
   "cert-manager",
   "PodCertificateRequest",
   "ClusterTrustBundle"
  ]
 },
 "rel": [
  "op-rbac",
  "op-config-secrets",
  "ec-service-mesh"
 ]
},
{
 "id": "ec-serverless-knative",
 "s": "ec",
 "area": "멀티클러스터·특수 워크로드",
 "title": "서버리스·이벤트 구동: Knative·KEDA",
 "kw": [
  "Knative Serving",
  "Revision",
  "KPA",
  "Activator",
  "Knative Eventing",
  "CloudEvents",
  "KEDA ScaledObject",
  "HPAScaleToZero"
 ],
 "cues": [
  [
   "Knative Serving의 객체 모델과 각 객체의 역할은?",
   "Service가 Configuration과 Route를 소유합니다. Configuration이 바뀔 때마다 불변 스냅샷인 Revision이 생기고(Revision마다 Deployment·PodAutoscaler·queue-proxy 사이드카), Route가 Revision별 트래픽 비율·태그를 정합니다. 그래서 롤백·카나리가 \"트래픽 비율 변경\"으로 단순해집니다."
  ],
  [
   "0으로 축소된 Revision에 첫 요청이 들어올 때의 경로는?",
   "레플리카가 0이면 ServerlessService가 프록시 모드로 바뀌어 트래픽이 Activator로 갑니다. ① Activator가 요청을 버퍼링하고 동시성 지표를 오토스케일러에 즉시 보고 ② KPA가 0→1 결정 ③ 파드가 Ready가 되면 Activator가 요청을 넘기고, 여유 용량이 충분해지면 SKS가 서브 모드로 바꿔 Activator를 경로에서 뺍니다."
  ],
  [
   "KPA의 스케일 계산과 기본값은?",
   "희망 파드 수 = ⌈관측 동시성 ÷ (목표 동시성 × 목표 활용률)⌉ 이며 기본 목표 100, 활용률 70%입니다. 안정 창 60초 평균으로 계산하다가 패닉 창(안정 창의 10% = 6초)의 희망 수가 현재의 200% 이상이면 패닉 모드로 들어가 빠르게 늘리고 그동안 축소하지 않습니다. 마지막 파드 제거는 scale-to-zero-grace-period(기본 30초) 이후입니다."
  ],
  [
   "Knative Eventing의 Broker·Trigger와 CloudEvents의 관계는?",
   "소스가 CloudEvents를 Broker에 보내면 Trigger가 속성(type·source 등) 필터로 골라 구독자(예: Knative Service)에 HTTP로 전달합니다. CloudEvents 1.0 필수 속성은 specversion·id·source·type이고, HTTP 바인딩은 속성을 ce- 헤더로 두는 바이너리 모드와 본문 전체를 application/cloudevents+json으로 보내는 구조화 모드가 있습니다. 재시도·deadLetterSink로 전달 실패를 다룹니다."
  ],
  [
   "KEDA, Knative, HPA 기본 0 축소(HPAScaleToZero)는 어떻게 다른가?",
   "KEDA는 ScaledObject로 외부 이벤트 원천(Kafka 지연·큐 길이·Prometheus 등 스케일러)을 보고 1↔N은 자신이 만든 HPA(외부 메트릭)에, 0↔1 활성화는 자체 루프(pollingInterval 기본 30초, cooldownPeriod 기본 300초)에 맡깁니다. Knative는 요청 동시성 기반이고 Activator로 요청을 버퍼링합니다. HPA는 v1.37에서 0 축소가 베타·기본 활성이지만 Object·External 지표가 하나 이상 있어야 하고 요청 버퍼링은 없습니다."
  ],
  [
   "콜드 스타트를 구성하는 단계와 완화 방법은?",
   "스케줄링 → (이미지 풀) → 샌드박스·컨테이너 시작 → 앱 초기화 → readiness 통과 → 엔드포인트 반영(EndpointSlice·kube-proxy)이 직렬로 더해집니다. 완화는 min-scale·initial-scale로 웜 파드 유지, 이미지 사전 적재·경량화, readiness 지연 최소화와 startupProbe 분리, scale-down-delay, 요청 버퍼링(Activator)으로 실패 대신 지연으로 바꾸기입니다."
  ]
 ],
 "notes": "## 1. 개념\n- 서버리스(이벤트 구동): 요청·이벤트가 있을 때만 실행하고 없으면 0으로 줄이는 모델. 쿠버네티스에서는 \"0↔N 확장 + 요청 버퍼링 + 이벤트 라우팅\"을 컨트롤러로 구현. FaaS 동향은 신기술 노트, HPA는 오토스케일링 노트.\n- 난제: ① 0에서 첫 요청 보존(버퍼링) ② 콜드 스타트.\n\n## 2. 구성과 원리\n~~~text\n[Serving]  Service ─┬▶ Configuration ─▶ Revision(불변) ─▶ Deployment + queue-proxy + PodAutoscaler(KPA)\n                    └▶ Route(트래픽 %·태그)\n요청 ─▶ 인그레스 ─▶ (0이면 SKS 프록시 모드) Activator ─▶ 파드   동시성 지표 ─▶ Autoscaler\n[Eventing] 소스 ─CloudEvent─▶ Broker ─▶ Trigger(속성 필터) ─▶ 구독자 (재시도·deadLetterSink)\n[KEDA]     ScaledObject ─▶ 스케일러 폴링 ─▶ 0↔1은 KEDA, 1↔N은 KEDA가 만든 HPA(External 지표)\n~~~\n- KPA(문서 기본값): 희망 수 = ⌈동시성 ÷ (목표 100 × 활용률 0.7)⌉, 안정 창 60초, 패닉 창 6초(10%)·임계 200%, 패닉 중 축소 없음, 0 축소 유예 30초.\n- Activator: 0일 때 요청을 붙잡고 동시성을 즉시 보고해 0→1을 앞당기며, 용량이 차면 빠짐.\n\n| 구분 | Knative Serving | KEDA | HPA(v1.37 0 축소 베타) | OpenFunction |\n|---|---|---|---|---|\n| 확장 신호 | 요청 동시성·RPS | 외부 이벤트(큐·지연) | 리소스·Object·External | Knative·KEDA 재사용 |\n| 0 축소 | 지원(Activator 버퍼) | 지원(활성화 임계) | Object·External 지표 필수 | 지원 |\n| 요청 버퍼링 | 있음 | 없음(HTTP 애드온) | 없음 | 백엔드 의존 |\n| 단위 | Revision·Route | Deployment·Job | 기존 워크로드 | Function CRD |\n| CNCF | 졸업(2025-10) | 졸업(2023-08) | 쿠버네티스 본체 | Sandbox |\n\n(이 환경에서는 실행하지 않음: Knative 이미지 차단)\n~~~yaml\napiVersion: serving.knative.dev/v1\nkind: Service\nmetadata: {name: fn}\nspec:\n  template:\n    metadata: {annotations: {autoscaling.knative.dev/min-scale: \"0\", autoscaling.knative.dev/target: \"100\"}}\n    spec: {containers: [{image: nginx:1.29-alpine}]}\n  traffic: [{latestRevision: true, percent: 90}, {revisionName: fn-00001, percent: 10}]\n~~~\n\n## 3. 실행 예시\n~~~yaml\n# file: fn.yaml\napiVersion: apps/v1\nkind: Deployment\nmetadata: {name: fn}\nspec:\n  replicas: 0\n  selector: {matchLabels: {app: fn}}\n  template:\n    metadata: {labels: {app: fn}}\n    spec:\n      terminationGracePeriodSeconds: 0\n      containers: [{name: fn, image: nginx:1.29-alpine, imagePullPolicy: Never, resources: {requests: {cpu: 20m, memory: 32Mi}},\n        readinessProbe: {httpGet: {path: /, port: 80}, initialDelaySeconds: 3, periodSeconds: 1}}]\n---\napiVersion: v1\nkind: Service\nmetadata: {name: fn}\nspec: {selector: {app: fn}, ports: [{port: 80}]}\n~~~\n① 0↔1 수동 확장으로 콜드 스타트 관찰(Activator가 없으면 0일 때 요청 실패)\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f fn.yaml >/dev/null\nkubectl -n $TID run cli --image=curlimages/curl:8.17.0 --image-pull-policy=Never --restart=Never \\\n  --overrides='{\"spec\":{\"terminationGracePeriodSeconds\":0}}' --command -- sleep 3600 >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/cli --timeout=180s >/dev/null\nreq(){ if o=$(kubectl -n $TID exec cli -- curl -s -o /dev/null -w '%{http_code} %{time_total}' -m 2 http://fn 2>/dev/null); then echo \"$o\"; else echo \"실패(curl 종료 코드 $?)\"; fi; }\nfor i in $(seq 15); do r=$(req); [ \"$r\" = \"실패(curl 종료 코드 7)\" ] && break; sleep 2; done\necho \"레플리카 0: $r\"\nt0=$(date +%s%N); kubectl -n $TID scale deploy fn --replicas=1 >/dev/null\nfor i in $(seq 300); do req | grep -q '^200' && break; sleep 0.5; done\nt1=$(date +%s%N)\n[ $(( (t1 - t0) / 1000000000 )) -ge 3 ] && echo \"콜드 스타트 3초 이상: readiness initialDelaySeconds가 하한\"\nreq | awk '{print ($1 == 200 && $2 < 1) ? \"웜 요청: 200, 1초 미만\" : \"느림\"}'\n# → 레플리카 0: 실패(curl 종료 코드 7)       (엔드포인트 없음 → kube-proxy REJECT)\n# → 콜드 스타트 3초 이상: readiness initialDelaySeconds가 하한\n# → 웜 요청: 200, 1초 미만\n~~~\n② KEDA식 스케일러 흉내(큐 길이 → 0↔N)와 HPA 0 축소 검증 규칙\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f fn.yaml >/dev/null\nfor q in 0 7 23 0; do                # 목표 5건/파드, 최대 3, 비면 0\n  want=$(( q == 0 ? 0 : ((q + 4) / 5 > 3 ? 3 : (q + 4) / 5) ))\n  kubectl -n $TID scale deploy fn --replicas=$want >/dev/null\n  kubectl -n $TID rollout status deploy/fn --timeout=180s >/dev/null\n  for i in $(seq 90); do [ $(kubectl -n $TID get pods -l app=fn --no-headers 2>/dev/null | wc -l) -eq $want ] && break; sleep 1; done\n  ready=$(kubectl -n $TID get deploy fn -o jsonpath='{.status.readyReplicas}')\n  echo \"queue=$q → replicas=$want ready=${ready:-0}\"\ndone\nkubectl -n $TID autoscale deploy fn --min=1 --max=3 --cpu=50% --dry-run=client -o json > h.json\njq '.spec.minReplicas = 0' h.json | kubectl -n $TID create -f - 2>&1 | grep -o 'must specify at least one Object or External metric.*replicas' || true\njq '.spec.minReplicas = 0 | .spec.metrics = [{type: \"External\", external: {metric: {name: \"queue_depth\"}, target: {type: \"AverageValue\", averageValue: \"5\"}}}]' h.json \\\n  | kubectl -n $TID create -f - >/dev/null && echo \"minReplicas 0 + External 지표: 허용\"\nkubectl get --raw /metrics | grep -o 'kubernetes_feature_enabled{name=\"HPAScaleToZero\",stage=\"BETA\"} 1'\n# → queue=0 → replicas=0 ready=0\n# → queue=7 → replicas=2 ready=2\n# → queue=23 → replicas=3 ready=3        (maxReplicaCount 상한)\n# → queue=0 → replicas=0 ready=0\n# → must specify at least one Object or External metric to support scaling to zero replicas\n# → minReplicas 0 + External 지표: 허용\n# → kubernetes_feature_enabled{name=\"HPAScaleToZero\",stage=\"BETA\"} 1\n~~~\n③ KPA 시뮬레이션, CloudEvents HTTP 바인딩·Trigger 필터\n~~~python\nimport json, math\nTARGET, UTIL, STABLE, PANIC, GRACE = 100, 0.70, 60, 6, 30\nready, panic_until, zero_since, hist, log = 1, -1, None, [], {}\nfor t, c in enumerate([50] * 30 + [400] * 10 + [50] * 60 + [0] * 120):\n    hist.append(c)\n    ws = math.ceil(sum(hist[-STABLE:]) / min(len(hist), STABLE) / (TARGET * UTIL))\n    wp = math.ceil(sum(hist[-PANIC:]) / min(len(hist), PANIC) / (TARGET * UTIL))\n    if ready and wp / ready >= 2.0: panic_until = t + STABLE  # 패닉(200%)\n    want = max(wp, ready) if t < panic_until else ws          # 패닉 중 축소 금지\n    if want == 0 and ready:\n        zero_since = t if zero_since is None else zero_since\n        want = 0 if t - zero_since >= GRACE else ready        # 0 축소 유예\n    else:\n        zero_since = None\n    ready = log[t] = want\nprint(' '.join(f't{t}={log[t]}' for t in (29, 31, 35, 80, 99, 158, 188, 189)))\nev = {'specversion': '1.0', 'id': 'evt-1', 'source': '/orders/api', 'type': 'com.example.order.created',\n      'datacontenttype': 'application/json', 'data': {'orderId': 42}}\nhdr = {'Content-Type': ev['datacontenttype']} | {f'ce-{k}': v for k, v in ev.items() if k not in ('data', 'datacontenttype')}\nbody = json.dumps(ev['data'])                   # 바이너리 모드: 속성은 ce- 헤더\nprint(sorted(hdr), body)\nback = {k[3:]: v for k, v in hdr.items() if k[:3] == 'ce-'} | {'datacontenttype': hdr['Content-Type'], 'data': json.loads(body)}\nprint('바이너리→이벤트 왕복 일치:', back == ev)   # 구조화 모드는 본문 전체가 application/cloudevents+json\nfor e in (ev, ev | {'type': 'com.example.order.cancelled'}):     # Trigger 필터: type 일치\n    print(e['type'], '→', '전달' if e['type'] == ev['type'] else '제외')\n# → t29=1 t31=3 t35=6 t80=6 t99=1 t158=1 t188=1 t189=0\n# → ['Content-Type', 'ce-id', 'ce-source', 'ce-specversion', 'ce-type'] {\"orderId\": 42}\n# → 바이너리→이벤트 왕복 일치: True\n# → com.example.order.created → 전달\n# → com.example.order.cancelled → 제외\n~~~\n- 해석: 급증 1초 만에 패닉, 60초간 6 유지(진동 방지). 부하 0 후 60초 + 유예 30초 뒤 0.\n\n## 4. 실무 연결·최신 동향\n- 장애 사례: ① 게이트웨이 타임아웃이 짧아 콜드 스타트 동안 504 ② 처리 중 메시지를 무시한 축소로 작업 유실(ScaledJob·종료 유예·멱등) ③ 대형 이미지(AI 모델)로 0→1이 분 단위.\n- 플랫폼 팀: \"0 축소 허용\" 등급(느슨한 SLO의 비동기 작업 우선), 기본 min-scale 1 + 비용 대시보드, CloudEvents type 명명 표준.\n- 동향: Knative 2025-10, KEDA 2023-08, CloudEvents 2024-01 CNCF 졸업. v1.37 HPA 0 축소 베타·기본 활성(kubernetes.io 블로그·기능 게이트로 확인)으로 단순 큐 워커는 KEDA 없이 0↔N 가능, 버퍼링이 필요한 HTTP는 여전히 Knative 영역.\n> 기술사 포인트: 서버리스는 컴시응 140회 1교시 출제. \"확장 신호 × 요청 버퍼링 × 콜드 스타트 완화\" 비교표로 Knative·KEDA·HPA를 정리하고 지연 SLO별 적용 등급을 견해로 쓰세요.",
 "sum": "쿠버네티스 위 서버리스는 0↔N 자동 확장, 요청 버퍼링, 이벤트 라우팅을 컨트롤러로 구현한 것입니다. Knative Serving은 Revision·Route와 KPA·Activator로 요청 동시성 기반 확장과 0에서의 버퍼링을, Eventing은 Broker·Trigger와 CloudEvents로 이벤트 전달을, KEDA는 외부 이벤트 스케일러와 HPA로 0↔N을 맡습니다. v1.37 HPA 0 축소 베타로 선택지가 늘었지만 콜드 스타트 관리가 여전히 핵심입니다.",
 "essay": {
  "q": "쿠버네티스 기반 서버리스 플랫폼에 대하여 다음을 설명하시오. 가. Knative Serving의 객체 모델과 0으로의 축소·확장 메커니즘(KPA, Activator) 나. Knative Eventing과 KEDA의 이벤트 구동 방식 비교 다. 콜드 스타트 원인과 완화 방안 및 적용 전략",
  "intro": "서버리스는 사용량 기반 실행으로 유휴 비용을 없애지만 0에서의 첫 요청 처리와 콜드 스타트가 본질적 과제이며, 쿠버네티스에서는 Knative·KEDA·HPA가 이를 나누어 해결함",
  "body": [
   "Serving: Service·Configuration·Revision(불변)·Route(트래픽 분할), queue-proxy와 PodAutoscaler",
   "KPA·Activator: ⌈동시성÷(목표×활용률)⌉, 안정 60초·패닉 6초·200% 임계, SKS 프록시/서브 모드와 요청 버퍼링, 0 축소 유예",
   "Eventing·KEDA: Broker·Trigger·CloudEvents(필수 속성, 바이너리·구조화 모드) 대 ScaledObject·스케일러·HPA 연계, v1.37 HPAScaleToZero",
   "콜드 스타트: 스케줄링·이미지·시작·readiness·엔드포인트 반영 단계, min-scale·이미지 사전 적재·startupProbe·버퍼링으로 완화"
  ],
  "concl": "지연 SLO가 느슨한 비동기·이벤트 작업부터 0 축소를 적용하고, 동기 HTTP는 Knative 버퍼링과 웜 풀을 결합하는 등급형 전략이 바람직하다고 봄",
  "kw": [
   "Revision",
   "Route",
   "KPA",
   "Activator",
   "패닉 모드",
   "CloudEvents",
   "Broker",
   "ScaledObject",
   "콜드 스타트"
  ]
 },
 "rel": [
  "op-autoscaling",
  "ec-cicd-tekton",
  "ec-ai-ml"
 ]
}
);
