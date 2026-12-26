/* 쿠버네티스 코넬 노트 데이터 (op4) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "op-rbac",
 "s": "op",
 "area": "보안·정책",
 "title": "RBAC·서비스어카운트·토큰",
 "kw": [
  "Role·ClusterRole",
  "RoleBinding",
  "집계 ClusterRole",
  "escalate·bind·impersonate",
  "TokenRequest",
  "바운드 토큰",
  "audience",
  "can-i"
 ],
 "cues": [
  [
   "RBAC 인가가 \"허용 목록만, 거부 규칙 없음\"이라는 것은 설계상 무엇을 뜻하나?",
   "① 규칙은 apiGroups·resources(서브리소스 포함)·verbs·resourceNames의 합집합으로만 권한을 더하고 deny가 없다. ② 따라서 바인딩 하나가 과잉이면 다른 곳에서 막을 수 없어 최소 권한은 \"주지 않기\"로만 달성된다. ③ 거부가 필요하면 인가 체인의 다른 단계(웹훅 인가, VAP 같은 어드미션)를 써야 한다."
  ],
  [
   "Role·ClusterRole과 RoleBinding·ClusterRoleBinding 네 조합 중 \"ClusterRole + RoleBinding\"을 쓰는 이유는?",
   "공통 권한 묶음(예: 내장 view·edit·admin)을 한 번 정의하고 네임스페이스마다 RoleBinding으로 재사용하기 위해서다. 권한 범위는 바인딩의 네임스페이스로 한정된다. 반대로 Role을 ClusterRoleBinding으로 묶을 수는 없다."
  ],
  [
   "RBAC 권한 상승 방지 규칙과 escalate·bind 동사의 역할은?",
   "① Role 생성·수정은 그 안의 권한을 요청자가 이미 가졌을 때만 허용(없으면 \"attempting to grant RBAC permissions not currently held\"). ② 예외로 roles·clusterroles에 escalate가 있으면 갖지 않은 권한도 넣을 수 있다. ③ 바인딩 생성은 참조 Role의 권한을 가졌거나 그 Role에 대한 bind 동사(resourceNames로 한정 가능)가 있어야 한다."
  ],
  [
   "위험 권한 5가지를 들고 왜 위험한지 설명하라.",
   "① secrets list·watch: 네임스페이스의 모든 비밀값 열람. ② create pods(및 워크로드): 아무 SA를 마운트한 파드를 만들어 그 SA 권한 획득. ③ pods/exec·attach: 실행 중 컨테이너의 토큰·데이터 탈취. ④ nodes/proxy: kubelet API 직접 호출로 감사·어드미션 우회. ⑤ impersonate·serviceaccounts/token create: 다른 주체로 가장하거나 토큰 발급. 내장 edit 역할도 ②③⑤를 포함한다."
  ],
  [
   "바운드 서비스어카운트 토큰은 레거시 Secret 토큰과 무엇이 다른가?",
   "TokenRequest API로 발급되는 JWT로 ① aud(audience) 지정 ② exp 만료(최소 10분) ③ 파드·노드 객체에 바인딩되어 객체 삭제 시 무효 ④ jti로 감사 추적. kubelet이 projected 볼륨(만료 3607초)으로 주입·갱신한다. 레거시는 만료·대상이 없는 영구 Secret이라 유출 시 회수가 어렵다."
  ],
  [
   "파드 토큰의 exp가 1년 뒤인데 warnafter가 1시간 뒤로 찍히는 이유는?",
   "kube-apiserver의 --service-account-extend-token-expiration(기본 true)이 어드미션이 주입한 토큰의 만료를 최대 1년으로 늘려 갱신하지 않는 오래된 클라이언트의 장애를 막고, 원래 만료 시점을 kubernetes.io.warnafter 클레임에 남기기 때문이다. 이후 사용은 감사 로그의 stale 토큰 주석으로 찾아 클라이언트를 고친다."
  ]
 ],
 "notes": "## 1. 개념\n- **RBAC**: Role·ClusterRole(무엇을)과 RoleBinding·ClusterRoleBinding(누구에게, 어디서)로 인가를 표현. 허용 규칙의 합집합만 있고 deny는 없다.\n- 주체: User·Group(인증기가 준 문자열), ServiceAccount(system:serviceaccount:ns:name). 인가 체인은 --authorization-mode=Node,RBAC(이 클러스터) 순서, 모두 의견 없음이면 거부.\n\n## 2. 구성과 원리\n~~~text\n요청 → 인증(x509·OIDC·SA JWT) → 인가: Node → RBAC(인포머 캐시) → 어드미션\nSA 토큰: kubelet ⇢ TokenRequest(audience, exp, boundObjectRef=Pod) → projected 볼륨 → 80% 경과 시 갱신\n집계: clusterrole-aggregation 컨트롤러가 라벨 셀렉터로 rules를 채움(admin·edit·view)\n~~~\n\n| 구분 | 규칙 정의 | 바인딩 범위 | 용도 |\n|---|---|---|---|\n| Role + RoleBinding | 네임스페이스 | 그 네임스페이스 | 앱 전용 |\n| ClusterRole + RoleBinding | 클러스터 | 바인딩한 네임스페이스만 | view·edit 재사용 |\n| ClusterRole + ClusterRoleBinding | 클러스터 | 전체·비네임스페이스 자원 | nodes·PV·운영자 |\n| 집계 ClusterRole | 라벨 셀렉터 | 위와 동일 | CRD 권한을 edit에 합류 |\n\n- 특수 동사 **escalate·bind·impersonate**, 서브리소스(pods/exec·nodes/proxy·serviceaccounts/token)는 별도 자원. list만 줘도 본문(비밀값 포함)이 내려간다.\n- 권한 상승 방지: 가진 권한만 줄 수 있다(escalate·bind 예외). v1.36 베타 **ConstrainedImpersonation**은 impersonate:serviceaccount(누구로)와 impersonate-on:serviceaccount:list(무엇을)를 분리한다(이 클러스터 BETA·켜짐).\n\n~~~yaml\n# file: rbac.yaml\napiVersion: rbac.authorization.k8s.io/v1\nkind: Role\nmetadata: {name: pod-reader}\nrules:\n- apiGroups: [\"\"]\n  resources: [\"pods\", \"pods/log\"]\n  verbs: [\"get\", \"list\", \"watch\"]\n---\napiVersion: rbac.authorization.k8s.io/v1\nkind: RoleBinding\nmetadata: {name: app-pod-reader}\nroleRef: {apiGroup: rbac.authorization.k8s.io, kind: Role, name: pod-reader}\nsubjects: [{kind: ServiceAccount, name: app, namespace: op-rbac}]\n---\napiVersion: rbac.authorization.k8s.io/v1\nkind: RoleBinding\nmetadata: {name: dev-edit}\nroleRef: {apiGroup: rbac.authorization.k8s.io, kind: ClusterRole, name: edit}\nsubjects: [{kind: ServiceAccount, name: dev, namespace: op-rbac}]\n~~~\n\n## 3. 실행 ① can-i 매트릭스와 위험 권한\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID create sa app >/dev/null && kubectl -n $TID create sa dev >/dev/null\nkubectl -n $TID apply -f rbac.yaml >/dev/null\necho \"열: get pods, pods/log, list secrets, exec, create pods, 토큰 발급\"\nfor sa in app dev; do\n  row=\"$sa:\"\n  for vr in \"get pods\" \"get pods --subresource=log\" \"list secrets\" \"create pods/exec\" \"create pods\" \"create serviceaccounts/token\"; do\n    row=\"$row $(kubectl auth can-i $vr -n $TID --as=system:serviceaccount:$TID:$sa 2>/dev/null || true)\"\n  done\n  echo \"$row\"\ndone                                        # → app: yes yes no no no no\n                                            # → dev: yes yes yes yes yes yes\nkubectl auth can-i get pods -n default --as=system:serviceaccount:$TID:dev || true   # → no\n~~~\n- 내장 **edit**도 secrets 읽기·pods/exec·토큰 발급을 포함 → 더 강한 SA로 옮겨 탈 수 있으니 앱·CI에는 전용 Role.\n\n## 4. 실행 ② 바운드 토큰 클레임과 무효화\n~~~python\n# file: jwt_claims.py\nimport sys, json, base64\ntok = sys.stdin.read().strip()\ndef part(i):\n    p = tok.split('.')[i]\n    return json.loads(base64.urlsafe_b64decode(p + '=' * (-len(p) % 4)))\nh, c = part(0), part(1)\nk = c['kubernetes.io']\nprint('alg', h['alg'], '/ aud', c['aud'], '/ sub', c['sub'])\nprint('수명(초)', c['exp'] - c['iat'], '/ jti 있음', 'jti' in c)\nprint('바인딩 클레임', sorted(x for x in k if x in ('pod', 'node', 'secret')))\nif 'warnafter' in k:\n    print('warnafter-iat', k['warnafter'] - c['iat'])\n~~~\n\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID create sa app >/dev/null\nkubectl -n $TID create token app --audience=vault --duration=10m | python3 jwt_claims.py\n# → alg RS256 / aud ['vault'] / sub system:serviceaccount:op-rbac:app\n# → 수명(초) 600 / jti 있음 True\n# → 바인딩 클레임 []\nkubectl -n $TID create token app --duration=5m 2>&1 | grep -o 'less than 10 minutes' || true   # → less than 10 minutes\nkubectl -n $TID run p --image=nginx:1.29-alpine --restart=Never \\\n  --overrides='{\"spec\":{\"serviceAccountName\":\"app\",\"terminationGracePeriodSeconds\":0}}' --command -- sleep 3600 >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/p --timeout=180s >/dev/null\nkubectl -n $TID get pod p -o jsonpath='{.spec.volumes[0].projected.sources[0].serviceAccountToken.expirationSeconds}{\"\\n\"}'\nkubectl -n $TID exec p -- cat /var/run/secrets/kubernetes.io/serviceaccount/token > t.jwt\npython3 jwt_claims.py < t.jwt | tail -3\n# → 3607\n# → 수명(초) 31536000 / jti 있음 True\n# → 바인딩 클레임 ['node', 'pod']\n# → warnafter-iat 3607\nreview() { jq -n --rawfile t t.jwt '{apiVersion:\"authentication.k8s.io/v1\",kind:\"TokenReview\",spec:{token:($t|rtrimstr(\"\\n\"))}}' \\\n  | kubectl create -f - -o json | jq -r '.status.authenticated // false'; }\nreview                                      # → true\nkubectl -n $TID delete pod p --wait=true >/dev/null\nfor i in $(seq 1 40); do r=$(review); [ \"$r\" = false ] && break; sleep 1; done\necho \"$r\"                                   # → false\nrm -f t.jwt\n~~~\n- 파드 토큰 수명은 1년으로 늘었지만(extend-token-expiration) warnafter는 3607초. 파드를 지우면 API 서버 인증 캐시(관찰상 약 10초) 뒤 무효 → 레거시 Secret 토큰보다 회수가 쉽다.\n- 토큰이 필요 없으면 **automountServiceAccountToken: false**.\n\n## 5. 실행 ③ 권한 상승 시도 거부와 집계\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID create sa lite >/dev/null\nkubectl -n $TID create role rbac-editor --verb=get,list,create,update,delete --resource=roles,rolebindings >/dev/null\nkubectl -n $TID create rolebinding lite --role=rbac-editor --serviceaccount=$TID:lite >/dev/null\nAS=system:serviceaccount:$TID:lite\nkubectl -n $TID create role sec --verb=get --resource=secrets --as=$AS 2>&1 | grep -o 'attempting to grant RBAC permissions not currently held' || true\nkubectl -n $TID patch role rbac-editor --type=json -p '[{\"op\":\"add\",\"path\":\"/rules/-\",\"value\":{\"apiGroups\":[\"rbac.authorization.k8s.io\"],\"resources\":[\"roles\"],\"verbs\":[\"escalate\"]}},{\"op\":\"add\",\"path\":\"/rules/-\",\"value\":{\"apiGroups\":[\"rbac.authorization.k8s.io\"],\"resources\":[\"clusterroles\"],\"verbs\":[\"bind\"],\"resourceNames\":[\"view\"]}}]' >/dev/null\nkubectl -n $TID create role sec --verb=get --resource=secrets --as=$AS >/dev/null && echo \"escalate 후 Role 생성 허용\"\nkubectl -n $TID create rolebinding v --clusterrole=view --serviceaccount=$TID:lite --as=$AS >/dev/null && echo \"bind(view) 허용\"\nkubectl -n $TID create rolebinding e --clusterrole=edit --serviceaccount=$TID:lite --as=$AS 2>&1 | grep -c 'not currently held' || true\n# → attempting to grant RBAC permissions not currently held\n# → escalate 후 Role 생성 허용\n# → bind(view) 허용\n# → 1   (edit 바인딩은 여전히 거부)\nkubectl create clusterrole $TID-agg --aggregation-rule=\"$TID/agg=true\" >/dev/null\nkubectl create clusterrole $TID-part --verb=get --resource=configmaps >/dev/null\nkubectl label clusterrole $TID-part \"$TID/agg=true\" >/dev/null\nfor i in $(seq 1 15); do r=$(kubectl get clusterrole $TID-agg -o jsonpath='{.rules[0].resources[0]}'); [ -n \"$r\" ] && break; sleep 1; done\necho \"집계된 규칙: $r\"                     # → 집계된 규칙: configmaps\nkubectl delete clusterrole $TID-agg $TID-part >/dev/null\n~~~\n\n## 6. 실무 연결·최신 동향\n- 점검: can-i --list --as=SA, 위험 권한(secrets list·create pods·pods/exec·nodes/proxy·impersonate·escalate·bind) 보유 주체 정기 추출, cluster-admin 바인딩 최소화.\n- 장애 사례: CI SA에 cluster-admin → 침해 시 전체 장악. default SA 토큰 자동 마운트 + 취약 앱 → API 정찰. 오퍼레이터 차트의 * 동사 ClusterRole은 설치 전 검토.\n- 대규모: 사람은 OIDC 그룹으로만 바인딩, 표준 RoleBinding은 GitOps로 배포, CRD 권한은 aggregate-to-edit 라벨로 합류.\n- 외부 연동: aud를 vault·sts.amazonaws.com 등으로 지정한 토큰으로 OIDC 페더레이션(상세는 워크로드 아이덴티티 노트).\n\n> 기술사 포인트: \"허용 목록만 있는 RBAC\"의 한계 → 권한 상승 방지(escalate·bind) → 바운드 토큰(aud·exp·바인딩·jti) → 위험 권한 점검 순서로 쓰고, 보완책으로 어드미션 정책·감사 로그를 견해에 넣는다.",
 "sum": "RBAC은 허용 규칙의 합집합만 있는 인가로, ClusterRole+RoleBinding 재사용과 집계 ClusterRole로 관리하며 escalate·bind 없이는 자기가 가진 권한 이상을 줄 수 없다. 서비스어카운트는 TokenRequest로 발급된 audience·만료·파드 바인딩이 있는 JWT를 쓰고, 파드 삭제 시 토큰이 무효가 된다. 내장 edit도 secrets·pods/exec·토큰 발급을 포함하므로 위험 권한을 정기 점검해야 한다.",
 "essay": {
  "q": "쿠버네티스 인가와 워크로드 자격 증명에 대해 다음을 설명하시오. 가. RBAC 객체 구성과 권한 상승 방지 메커니즘 나. 바운드 서비스어카운트 토큰의 클레임과 수명 관리 다. 최소 권한 점검 방법과 위험 권한",
  "intro": "RBAC은 deny 없는 허용 목록 인가라 과잉 바인딩 하나가 곧 침해 경로가 되므로, 객체 설계·상승 방지·토큰 수명·정기 점검을 함께 봐야 한다.",
  "body": [
   "Role·ClusterRole·RoleBinding·ClusterRoleBinding 4조합, 동사·서브리소스, 집계 ClusterRole(aggregate-to-edit)",
   "권한 상승 방지: 보유 권한만 부여, escalate·bind·impersonate 예외, 제한적 가장(ConstrainedImpersonation 베타)",
   "TokenRequest: aud·exp(최소 10분)·jti·pod/node 바인딩, projected 볼륨 3607초, extend-token-expiration과 warnafter, TokenReview",
   "점검: can-i --list, 위험 권한(secrets list·create pods·pods/exec·nodes/proxy·serviceaccounts/token), automountServiceAccountToken false"
  ],
  "concl": "RBAC은 \"주지 않기\"로만 안전해지므로 OIDC 그룹 바인딩·GitOps 표준 Role·어드미션 정책·감사 로그로 다층화해야 한다.",
  "kw": [
   "RoleBinding",
   "ClusterRole",
   "escalate",
   "bind",
   "TokenRequest",
   "audience",
   "projected",
   "can-i",
   "pods/exec"
  ]
 },
 "rel": [
  "ar-apiserver-pipeline",
  "ec-workload-identity",
  "op-multitenancy"
 ]
},
{
 "id": "op-pod-security",
 "s": "op",
 "area": "보안·정책",
 "title": "파드 보안: securityContext·PSA·사용자 네임스페이스",
 "kw": [
  "securityContext",
  "runAsNonRoot",
  "allowPrivilegeEscalation",
  "capabilities drop ALL",
  "seccomp RuntimeDefault",
  "Pod Security Standards",
  "PSA enforce·audit·warn",
  "hostUsers: false"
 ],
 "cues": [
  [
   "Pod Security Standards 3단계와 각 단계가 막는 대표 항목은?",
   "① privileged: 제한 없음(시스템 에이전트용). ② baseline: 알려진 권한 상승 차단 — privileged, hostNetwork·hostPID·hostIPC, hostPath, hostPort, 위험 capability 추가, procMount, seccomp Unconfined 명시 등. ③ restricted: baseline + allowPrivilegeEscalation=false, capabilities.drop=[\"ALL\"](NET_BIND_SERVICE만 추가 허용), runAsNonRoot=true, seccompProfile RuntimeDefault·Localhost, 볼륨 유형 제한."
  ],
  [
   "Pod Security Admission의 enforce·audit·warn 모드 차이와 버전 고정 라벨의 의미는?",
   "enforce는 위반 파드 생성을 거부, audit는 감사 로그 이벤트에 주석만, warn은 사용자에게 경고만 반환한다. pod-security.kubernetes.io/<모드>-version으로 정책 버전(v1.37 또는 latest)을 고정해 업그레이드 때 기준이 바뀌어 갑자기 거부되는 일을 막는다. 셋을 다르게 조합해 baseline 강제 + restricted 경고로 단계 이행한다."
  ],
  [
   "PSA가 워크로드(Deployment) 단위로 동작할 때의 함정은?",
   "enforce는 파드 생성 시점에만 판정하므로 Deployment 자체는 만들어지고 ReplicaSet이 파드를 만들 때 FailedCreate로 실패한다. warn·audit는 워크로드 템플릿도 검사해 미리 경고한다. 네임스페이스 라벨을 바꿔도 기존 파드는 축출되지 않고 경고만 나오므로 dry-run=server로 영향 범위를 먼저 본다."
  ],
  [
   "allowPrivilegeEscalation=false와 capabilities.drop ALL은 커널에서 각각 무엇을 하나?",
   "allowPrivilegeEscalation=false는 컨테이너 프로세스에 no_new_privs를 설정해 setuid 바이너리·파일 capability로 권한이 늘지 않게 한다(/proc/1/status NoNewPrivs: 1). drop ALL은 유효·허용 capability 집합을 비워 CapEff가 0이 된다. 둘 다 runAsNonRoot와 함께 써야 루트 탈출 경로를 줄인다."
  ],
  [
   "seccomp RuntimeDefault와 Unconfined의 차이, kubelet seccompDefault의 역할은?",
   "RuntimeDefault는 런타임(containerd)의 기본 시스템콜 필터를 적용(Seccomp: 2, 필터 모드)하고 Unconfined는 필터가 없다(Seccomp: 0). 쿠버네티스 기본값은 Unconfined라 kubelet seccompDefault: true를 켜야 노드 전체 기본이 RuntimeDefault가 된다. 이 클러스터는 꺼져 있어 기본 파드가 Seccomp 0이다."
  ],
  [
   "사용자 네임스페이스(hostUsers: false)는 무엇을 보장하고 PSA와 어떻게 상호작용하나?",
   "컨테이너 UID 0~65535를 호스트의 겹치지 않는 고UID 범위(65536 단위)로 매핑해, 탈출해도 호스트에서는 비특권 사용자다. capability도 네임스페이스 안으로 한정된다. v1.36 GA. restricted 정책은 hostUsers: false 파드에 runAsNonRoot·runAsUser 검사를 완화한다(이 클러스터에서 확인)."
  ]
 ],
 "notes": "## 1. 개념\n- **securityContext**: 파드(spec.securityContext)와 컨테이너(containers[].securityContext) 두 수준. 컨테이너 값이 우선. 커널 기능(UID·capability·no_new_privs·seccomp·AppArmor·SELinux)으로 번역되어 CRI를 거쳐 runc가 적용한다.\n- **Pod Security Standards(PSS)**: privileged·baseline·restricted 3단계 정책 정의. **Pod Security Admission(PSA)**: 그 기준을 네임스페이스 라벨로 집행하는 내장 어드미션 플러그인(v1.25 GA, PodSecurityPolicy 제거).\n\n## 2. 구성과 원리\n~~~text\nkubectl apply → kube-apiserver 어드미션: PodSecurity(ns 라벨 조회 → 레벨·버전별 검사)\n   enforce 위반 → 403 거부 / warn → Warning 헤더 / audit → 감사 이벤트 주석\n→ etcd → kubelet → CRI(containerd) → runc: setuid·capset·prctl(NO_NEW_PRIVS)·seccomp 필터·userns(uid_map)\n~~~\n\n| 필드 | 커널 효과 | baseline | restricted |\n|---|---|---|---|\n| privileged | 모든 cap + 장치 접근 | 금지 | 금지 |\n| runAsNonRoot·runAsUser | UID 0 실행 거부 | 자유 | runAsNonRoot=true |\n| allowPrivilegeEscalation | no_new_privs | 자유 | false 필수 |\n| capabilities | CapEff 집합 | 위험 cap 추가 금지 | drop ALL(+NET_BIND_SERVICE) |\n| seccompProfile | 시스템콜 필터 | Unconfined 명시 금지 | RuntimeDefault·Localhost |\n| appArmorProfile | LSM 프로파일(v1.30 필드 도입, v1.31 GA) | unconfined 금지 | 동일 |\n| readOnlyRootFilesystem | 루트 fs ro 마운트 | 자유 | 자유(권장) |\n| hostUsers: false | userns UID 매핑 | 허용 | runAsNonRoot 검사 완화 |\n\n~~~yaml\n# file: ok.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: ok}\nspec:\n  terminationGracePeriodSeconds: 0\n  securityContext:\n    runAsNonRoot: true\n    runAsUser: 65534\n    seccompProfile: {type: RuntimeDefault}\n  containers:\n  - name: c\n    image: nginx:1.29-alpine\n    imagePullPolicy: IfNotPresent\n    command: [\"sleep\", \"3600\"]\n    resources: {requests: {cpu: 10m, memory: 16Mi}}\n    securityContext:\n      allowPrivilegeEscalation: false\n      readOnlyRootFilesystem: true\n      capabilities: {drop: [\"ALL\"]}\n~~~\n\n## 3. 실행 ① restricted 거부와 통과 파드의 커널 상태\n~~~sh\nkubectl create ns $TID >/dev/null\nkubectl label ns $TID cornell-topic=$TID pod-security.kubernetes.io/enforce=restricted pod-security.kubernetes.io/enforce-version=v1.37 >/dev/null\nif kubectl -n $TID run bad --image=busybox:1.37 --restart=Never -- sleep 1 2>err.txt; then echo 허용됨; else\n  grep -o 'violates PodSecurity \"restricted:v1.37\"' err.txt\n  grep -oE 'allowPrivilegeEscalation != false|unrestricted capabilities|runAsNonRoot != true|seccompProfile \\(' err.txt | sort -u | paste -sd'/'\nfi\n# → violates PodSecurity \"restricted:v1.37\"\n# → allowPrivilegeEscalation != false/runAsNonRoot != true/seccompProfile (/unrestricted capabilities\nkubectl -n $TID apply -f ok.yaml >/dev/null && kubectl -n $TID wait --for=condition=Ready pod/ok --timeout=180s >/dev/null\nkubectl -n $TID exec ok -- sh -c 'id -u; grep -E \"^(CapEff|NoNewPrivs|Seccomp):\" /proc/1/status | tr -s \"\\t\" \" \"; touch /x 2>&1 || true'\n# → 65534\n# → CapEff: 0000000000000000\n# → NoNewPrivs: 1\n# → Seccomp: 2\n# → touch: /x: Read-only file system\n~~~\n\n## 4. 실행 ② 단계 이행: baseline 강제 + restricted 경고\n~~~sh\nkubectl create ns $TID-legacy >/dev/null\nkubectl label ns $TID-legacy cornell-topic=$TID pod-security.kubernetes.io/enforce=baseline \\\n  pod-security.kubernetes.io/warn=restricted pod-security.kubernetes.io/audit=restricted >/dev/null\nkubectl -n $TID-legacy run w --image=busybox:1.37 --restart=Never --dry-run=server -- sleep 1 2>&1 \\\n  | grep -oE 'would violate PodSecurity \"restricted:latest\"|pod/w created \\(server dry run\\)'\n# → would violate PodSecurity \"restricted:latest\"\n# → pod/w created (server dry run)\nkubectl -n $TID-legacy run h --image=busybox:1.37 --restart=Never --privileged -- sleep 1 2>&1 \\\n  | grep -o 'violates PodSecurity \"baseline:latest\": privileged' || true\n# → violates PodSecurity \"baseline:latest\": privileged\nkubectl -n $TID-legacy run w --image=nginx:1.29-alpine --restart=Never --command -- sleep 3600 >/dev/null 2>&1\nkubectl label --dry-run=server --overwrite ns $TID-legacy pod-security.kubernetes.io/enforce=restricted 2>&1 \\\n  | grep -o 'existing pods in namespace \"op-pod-security-legacy\" violate the new PodSecurity enforce level \"restricted:latest\"'\n# → existing pods in namespace \"op-pod-security-legacy\" violate the new PodSecurity enforce level \"restricted:latest\"\n~~~\n\n## 5. 실행 ③ seccomp 기본값과 사용자 네임스페이스 UID 매핑\n~~~sh\nkubectl create ns $TID-userns >/dev/null && kubectl label ns $TID-userns cornell-topic=$TID >/dev/null\nO='\"terminationGracePeriodSeconds\":0'\nkubectl -n $TID-userns run plain --image=nginx:1.29-alpine --restart=Never --overrides=\"{\\\"spec\\\":{$O}}\" --command -- sleep 3600 >/dev/null\nkubectl -n $TID-userns run un --image=nginx:1.29-alpine --restart=Never --overrides=\"{\\\"spec\\\":{\\\"hostUsers\\\":false,$O}}\" --command -- sleep 3600 >/dev/null\nkubectl -n $TID-userns wait --for=condition=Ready pod/plain pod/un --timeout=180s >/dev/null\nkubectl -n $TID-userns exec plain -- grep -E '^(CapEff|Seccomp):' /proc/1/status | tr -s '\\t' ' '\n# → CapEff: 00000000a80425fb\n# → Seccomp: 0\nread -r in out len < <(kubectl -n $TID-userns exec un -- cat /proc/self/uid_map)\n[ \"$in\" = 0 ] && [ \"$len\" = 65536 ] && [ $((out % 65536)) = 0 ] && [ \"$out\" -ge 65536 ] && echo \"uid_map: 0 → 호스트 고UID(65536 배수), 길이 65536\"\nnode=$(kubectl -n $TID-userns get pod un -o jsonpath='{.spec.nodeName}')\ncid=$(kubectl -n $TID-userns get pod un -o jsonpath='{.status.containerStatuses[0].containerID}'); cid=${cid#containerd://}\npid=$(docker exec \"$node\" crictl inspect \"$cid\" | jq .info.pid)\nhuid=$(docker exec \"$node\" awk '/^Uid:/{print $2}' /proc/$pid/status)\n[ \"$huid\" = \"$out\" ] && echo \"노드에서 본 프로세스 UID = 매핑된 고UID (root 아님)\"\nkubectl label --dry-run=server ns $TID-userns pod-security.kubernetes.io/enforce=restricted 2>&1 >/dev/null | grep -E '^Warning: (plain|un):'\n# → uid_map: 0 → 호스트 고UID(65536 배수), 길이 65536\n# → 노드에서 본 프로세스 UID = 매핑된 고UID (root 아님)\n# → Warning: plain: allowPrivilegeEscalation != false, unrestricted capabilities, runAsNonRoot != true, seccompProfile\n# → Warning: un: allowPrivilegeEscalation != false, unrestricted capabilities, seccompProfile\n#   (un에는 runAsNonRoot 위반이 없다: hostUsers: false 파드는 restricted의 runAsNonRoot 검사 면제)\n~~~\n- 사용자 네임스페이스는 v1.36에서 GA(이 클러스터 UserNamespacesSupport GA). 노드 요구 사항은 idmap 마운트를 지원하는 커널(tmpfs idmap은 6.3+)과 containerd 2.0+·CRI-O 1.25+ 수준의 런타임이다(확인 필요). hostNetwork와는 함께 못 쓴다(UserNamespacesHostNetworkSupport는 이 클러스터에서 알파·꺼짐).\n\n## 6. 실무 연결·최신 동향\n- 이행 전략: 모든 네임스페이스에 warn·audit=restricted부터 → 위반 목록 정리 → enforce=baseline → 앱 네임스페이스 enforce=restricted. 시스템 에이전트(CNI·CSI·로그 수집)는 privileged 네임스페이스로 격리하고 AdmissionConfiguration의 exemptions(usernames·runtimeClasses·namespaces)는 최소화.\n- 장애 사례: 이미지가 USER를 지정하지 않아 runAsNonRoot 위반으로 CreateContainerConfigError, readOnlyRootFilesystem에서 /tmp 쓰기 실패(emptyDir 마운트로 해결), drop ALL 후 80번 포트 바인딩 실패(NET_BIND_SERVICE 추가 또는 고포트).\n- PSA는 필드 단위 고정 규칙만 있어 \"허용 레지스트리\"나 조직 규칙은 VAP·Kyverno 같은 정책 엔진이 맡는다(정책 엔진 노트). 상세 런타임 탐지는 런타임 보안 노트.\n- 최신: hostUsers: false가 GA되어 \"루트가 필요한 레거시 이미지\"를 restricted 수준으로 수용하는 길이 생겼고, kubelet 자체를 userns에서 돌리는 KubeletInUserNamespace는 v1.37 베타(이 클러스터 BETA).\n\n> 기술사 포인트: securityContext 필드 → 커널 메커니즘(no_new_privs·CapEff·seccomp·userns) → PSS 3단계 → PSA 3모드와 버전 고정 → 단계 이행 전략 순서로 쓰고, PSA의 한계를 정책 엔진으로 보완한다는 견해로 맺는다.",
 "sum": "securityContext는 runAsNonRoot·allowPrivilegeEscalation·capabilities·seccomp·AppArmor·readOnlyRootFilesystem을 커널 기능으로 적용하며, PSS 3단계를 PSA가 네임스페이스 라벨(enforce·audit·warn, 버전 고정)로 집행한다. 사용자 네임스페이스(hostUsers: false, v1.36 GA)는 컨테이너 root를 호스트 고UID로 매핑해 탈출 피해를 줄이고 restricted의 runAsNonRoot 검사를 완화한다.",
 "essay": {
  "q": "파드 실행 보안에 대해 다음을 설명하시오. 가. securityContext 주요 필드와 커널 메커니즘 나. Pod Security Standards와 Pod Security Admission의 모드·이행 전략 다. 사용자 네임스페이스의 원리와 한계",
  "intro": "PSP 제거 이후 파드 보안은 securityContext(무엇을 켤지)와 PSA(누가 강제할지)의 조합으로 바뀌었고, 사용자 네임스페이스가 GA되어 root 컨테이너 위험을 커널 수준에서 줄일 수 있게 되었다.",
  "body": [
   "필드별 커널 효과: runAsNonRoot(UID), allowPrivilegeEscalation(no_new_privs), capabilities drop ALL(CapEff 0), seccomp RuntimeDefault(필터 모드 2), AppArmor, readOnlyRootFilesystem",
   "PSS privileged·baseline·restricted 비교, PSA enforce·audit·warn, 버전 고정 라벨, exemptions",
   "이행: warn·audit restricted → enforce baseline → restricted, dry-run=server 영향 분석, 워크로드 FailedCreate 함정",
   "사용자 네임스페이스: uid_map 65536 범위, idmap 마운트, PSA 완화, hostNetwork 불가 등 한계"
  ],
  "concl": "PSA는 최소 기준선으로 모든 네임스페이스에 깔고, 조직 규칙은 정책 엔진, 실행 중 탐지는 런타임 보안으로 계층화해야 한다.",
  "kw": [
   "runAsNonRoot",
   "allowPrivilegeEscalation",
   "capabilities",
   "seccomp",
   "restricted",
   "baseline",
   "enforce",
   "warn",
   "hostUsers"
  ]
 },
 "rel": [
  "op-policy-engines",
  "ec-runtime-security",
  "op-cluster-hardening"
 ]
},
{
 "id": "op-policy-engines",
 "s": "op",
 "area": "보안·정책",
 "title": "정책 엔진: VAP·OPA Gatekeeper·Kyverno",
 "kw": [
  "정책 as 코드",
  "ValidatingAdmissionPolicy",
  "CEL",
  "paramKind",
  "MutatingAdmissionPolicy",
  "Gatekeeper·Rego",
  "Kyverno",
  "감사 모드"
 ],
 "cues": [
  [
   "VAP의 3객체 구조(정책·바인딩·파라미터)를 설명하고 분리한 이유를 쓰라.",
   "ValidatingAdmissionPolicy는 matchConstraints·variables·validations(CEL)로 \"무엇을 검사하나\"를, ValidatingAdmissionPolicyBinding은 matchResources·validationActions·paramRef로 \"어디에 어떤 강도로\"를, 파라미터(paramKind로 지정한 ConfigMap·CRD)는 \"기준값\"을 담는다. 하나의 정책을 네임스페이스·환경별 다른 값과 강도로 재사용하기 위해서다."
  ],
  [
   "validationActions의 Deny·Warn·Audit 차이와 감사 전용 바인딩의 쓰임새는?",
   "Deny는 403 거부, Warn은 응답 Warning 헤더로 사용자에게 경고, Audit는 감사 로그 이벤트에 validation.policy.admission.k8s.io/validation_failure 주석만 남긴다. Audit 단독 바인딩은 사용자 체감 없이 위반 규모를 측정하는 그림자 모드로, 위반 0을 확인한 뒤 Deny로 승격한다. Deny와 Warn은 함께 쓰지 않는다."
  ],
  [
   "paramRef의 parameterNotFoundAction과 namespace 생략은 어떤 효과를 내나?",
   "namespace를 생략하면 요청 객체의 네임스페이스에서 같은 이름의 파라미터를 찾아 네임스페이스마다 다른 기준값을 둘 수 있다. 파라미터가 없을 때 Deny면 \"no params found\" 오류로 모두 거부(안전 쪽 실패), Allow면 검사를 건너뛴다. 파라미터 누락이 곧 정책 해제가 되지 않게 Deny를 기본으로 한다."
  ],
  [
   "VAP·Gatekeeper·Kyverno를 기술 관점으로 비교하라.",
   "① VAP·MAP: API 서버 내장 CEL, 웹훅 없음(지연·가용성 위험 적음), 검증·변이만, 기존 리소스 감사·생성·이미지 서명 검증 없음. ② Gatekeeper: Rego ConstraintTemplate + Constraint, 감사 컨트롤러로 기존 리소스 스캔, 외부 데이터, OPA 생태계. ③ Kyverno: YAML·CEL 정책, 검증·변이·생성·정리·이미지 서명 검증, 정책 보고서. 둘 다 웹훅이라 failurePolicy·가용성 설계가 필요."
  ],
  [
   "정책 엔진 운영 시 대표 장애 모드와 대비책은?",
   "① 웹훅 엔진 다운 + failurePolicy Fail → 클러스터 전체 쓰기 정지: kube-system·엔진 네임스페이스 제외, 다중 레플리카·PDB, timeoutSeconds 짧게. ② 파드만 매칭 → Deployment는 생성되고 ReplicaSet이 FailedCreate: 워크로드 템플릿도 검사. ③ 정책 변경이 바로 Deny → 감사·경고 단계 후 승격, CI에서 정책 테스트."
  ],
  [
   "정책을 CI에서 테스트하는 방법은?",
   "① 허용·거부 기대값이 있는 테스트 매니페스트 세트를 만들고 kubectl apply --dry-run=server로 실제 어드미션 경로를 태워 결과를 비교. ② 엔진 전용 CLI: gator verify(Gatekeeper), kyverno test·kyverno apply(Kyverno), conftest(Rego)로 클러스터 없이 단위 테스트. ③ VAP는 status.typeChecking으로 CEL 필드 오타를 배포 직후 확인."
  ]
 ],
 "notes": "## 1. 개념\n- **정책 as 코드**: 조직 규칙을 버전 관리되는 선언으로 어드미션에서 집행·감사. RBAC은 \"누가\", PSA는 \"고정 파드 필드\", 정책 엔진은 \"임의 객체 내용\".\n- 내장: **VAP** v1.30 GA, **MAP** v1.36 GA(이 클러스터 v1). 외부: OPA **Gatekeeper**(OPA는 CNCF 졸업 2021), **Kyverno**(CNCF 졸업 2026-03-24).\n\n## 2. 구성과 원리\n~~~text\n요청 → 인증·인가 → 변이(MAP·변이 웹훅) → 스키마 검증\n     → 검증(VAP: API 서버 안 CEL / 웹훅: Gatekeeper·Kyverno) → etcd\nGatekeeper 감사 / Kyverno 백그라운드 스캔 ⇢ 기존 리소스 위반 보고\n~~~\n\n| 항목 | VAP·MAP(내장) | Gatekeeper | Kyverno |\n|---|---|---|---|\n| 언어 | CEL | Rego(+CEL 엔진) | YAML 패턴·CEL |\n| 실행 위치 | API 서버 프로세스 | 웹훅 파드 | 웹훅 파드 |\n| 변이·생성 | MAP 변이만 | 변이(Assign 등) | 변이·생성·정리 |\n| 이미지 서명 검증 | 없음 | 외부 데이터로 | verifyImages 등 |\n| 기존 리소스 감사 | 없음(요청 시점만) | 감사 컨트롤러 | 정책 보고서 |\n| 장애 영향 | 웹훅 없음, CEL 비용 한도 | 웹훅 가용성 | 동일 |\n\n- Kyverno는 1.15에서 MutatingPolicy·GeneratingPolicy·DeletingPolicy를, 그 이전에 ValidatingPolicy·ImageValidatingPolicy를 추가해 CEL로 이동(MutatingPolicy는 MAP 변환 가능). Gatekeeper도 CEL 코드와 VAP 생성을 지원한다(확인 필요).\n\n~~~yaml\n# file: vap.yaml\napiVersion: admissionregistration.k8s.io/v1\nkind: ValidatingAdmissionPolicy\nmetadata: {name: op-policy-engines-registry}\nspec:\n  failurePolicy: Fail\n  paramKind: {apiVersion: v1, kind: ConfigMap}\n  matchConstraints:\n    resourceRules:\n    - {apiGroups: [\"\"], apiVersions: [\"v1\"], operations: [\"CREATE\", \"UPDATE\"], resources: [\"pods\"]}\n  variables:\n  - name: images\n    expression: \"object.spec.containers.map(c, c.image) + (has(object.spec.initContainers) ? object.spec.initContainers.map(c, c.image) : [])\"\n  - name: bad\n    expression: \"variables.images.filter(i, !params.data['prefixes'].split(',').exists(p, i.startsWith(p)))\"\n  validations:\n  - expression: \"size(variables.bad) == 0\"\n    messageExpression: \"'허용되지 않은 레지스트리: ' + variables.bad.join(', ')\"\n    reason: Forbidden\n---\napiVersion: admissionregistration.k8s.io/v1\nkind: ValidatingAdmissionPolicyBinding\nmetadata: {name: op-policy-engines-registry-deny}\nspec:\n  policyName: op-policy-engines-registry\n  validationActions: [Deny]\n  paramRef: {name: allowed-registries, parameterNotFoundAction: Deny}\n  matchResources:\n    namespaceSelector:\n      matchLabels: {cornell-topic: op-policy-engines}\n      matchExpressions: [{key: policy-mode, operator: NotIn, values: [audit]}]\n---\napiVersion: admissionregistration.k8s.io/v1\nkind: ValidatingAdmissionPolicyBinding\nmetadata: {name: op-policy-engines-registry-audit}\nspec:\n  policyName: op-policy-engines-registry\n  validationActions: [Audit]\n  paramRef: {name: allowed-registries, parameterNotFoundAction: Deny}\n  matchResources:\n    namespaceSelector:\n      matchLabels: {cornell-topic: op-policy-engines, policy-mode: audit}\n~~~\n\n## 3. 실행 ① 허용 레지스트리 정책(paramKind ConfigMap)\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl apply -f vap.yaml >/dev/null\ntry() { kubectl -n $TID run \"$1\" --image=\"$2\" --restart=Never --dry-run=server 2>&1 || true; }\nfor i in $(seq 1 30); do try a docker.io/library/nginx:1.29-alpine > out.txt; grep -q ValidatingAdmissionPolicy out.txt && break; sleep 1; done\ngrep -o 'no params found for policy binding with `Deny` parameterNotFoundAction' out.txt\nkubectl -n $TID create configmap allowed-registries --from-literal=prefixes=docker.io/library/,registry.example.com/ >/dev/null\nfor i in $(seq 1 30); do try a docker.io/library/nginx:1.29-alpine > out.txt; grep -q created out.txt && break; sleep 1; done\ncat out.txt\ntry b quay.io/evil/miner:1.0 | grep -o '허용되지 않은 레지스트리: .*'\ntry c busybox:1.37 | grep -o '허용되지 않은 레지스트리: .*'\n# → no params found for policy binding with `Deny` parameterNotFoundAction\n# → pod/a created (server dry run)\n# → 허용되지 않은 레지스트리: quay.io/evil/miner:1.0\n# → 허용되지 않은 레지스트리: busybox:1.37   (짧은 이름도 거부)\nkubectl -n $TID create deployment d --image=quay.io/evil/miner:1.0 >/dev/null\nfor i in $(seq 1 30); do r=$(kubectl -n $TID get deploy d -o jsonpath='{.status.conditions[?(@.type==\"ReplicaFailure\")].reason}'); [ -n \"$r\" ] && break; sleep 1; done\necho \"ReplicaFailure: $r\"               # → ReplicaFailure: FailedCreate (Deployment는 생성됨)\n~~~\n\n## 4. 실행 ② 감사 전용 바인딩 → 경고 승격\n~~~sh\nkubectl create ns $TID-audit >/dev/null && kubectl label ns $TID-audit cornell-topic=$TID policy-mode=audit >/dev/null\nkubectl -n $TID-audit create configmap allowed-registries --from-literal=prefixes=docker.io/library/ >/dev/null\nkubectl apply -f vap.yaml >/dev/null; sleep 3\nkubectl -n $TID-audit run b --image=quay.io/evil/miner:1.0 --restart=Never --dry-run=server 2>&1\n# → pod/b created (server dry run)   (Audit만: 표시 없음, 감사 로그에만)\nkubectl patch validatingadmissionpolicybinding $TID-registry-audit --type=merge -p '{\"spec\":{\"validationActions\":[\"Warn\",\"Audit\"]}}' >/dev/null\nfor i in $(seq 1 30); do kubectl -n $TID-audit run b --image=quay.io/evil/miner:1.0 --restart=Never --dry-run=server >out.txt 2>&1; grep -q Warning out.txt && break; sleep 1; done\ngrep -o \"Warning: Validation failed for ValidatingAdmissionPolicy '$TID-registry' with binding '$TID-registry-audit'\" out.txt\n# → Warning: Validation failed for ValidatingAdmissionPolicy 'op-policy-engines-registry' with binding 'op-policy-engines-registry-audit'\n~~~\n\n## 5. 실행 ③ CI식 정책 테스트(dry-run=server로 실제 어드미션 경로)\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID create configmap allowed-registries --from-literal=prefixes=docker.io/library/ >/dev/null\nkubectl apply -f vap.yaml >/dev/null; sleep 3\nfails=0\nwhile read -r want img; do\n  if kubectl -n $TID run t --image=\"$img\" --restart=Never --dry-run=server >/dev/null 2>&1; then got=allow; else got=deny; fi\n  [ \"$got\" = \"$want\" ] && echo \"PASS $want $img\" || { echo \"FAIL $want $img\"; fails=$((fails+1)); }\ndone <<'CASES'\nallow docker.io/library/nginx:1.29-alpine\ndeny quay.io/evil/miner:1.0\ndeny nginx:1.29-alpine\nCASES\necho \"실패 $fails건\"\n# → PASS allow docker.io/library/nginx:1.29-alpine\n# → PASS deny quay.io/evil/miner:1.0\n# → PASS deny nginx:1.29-alpine\n# → 실패 0건\n~~~\n\n## 6. 외부 엔진 예시\n(이 환경에서는 실행하지 않음: Gatekeeper·Kyverno 이미지는 Docker Hub 밖에 있어 받을 수 없음)\n~~~yaml\napiVersion: templates.gatekeeper.sh/v1\nkind: ConstraintTemplate\nmetadata: {name: k8sallowedrepos}\nspec:\n  crd: {spec: {names: {kind: K8sAllowedRepos}}}\n  targets:\n  - target: admission.k8s.gatekeeper.sh\n    rego: |\n      package k8sallowedrepos\n      violation[{\"msg\": msg}] {\n        c := input.review.object.spec.containers[_]\n        not startswith_any(c.image, input.parameters.repos)\n        msg := sprintf(\"not allowed: %v\", [c.image])\n      }\n      startswith_any(s, ps) { startswith(s, ps[_]) }\n~~~\n~~~yaml\napiVersion: kyverno.io/v1\nkind: ClusterPolicy\nmetadata: {name: allowed-registries}\nspec:\n  validationFailureAction: Audit\n  rules:\n  - name: registry\n    match: {any: [{resources: {kinds: [Pod]}}]}\n    validate: {pattern: {spec: {containers: [{image: \"docker.io/library/*\"}]}}}\n~~~\n- VAP는 status.typeChecking.expressionWarnings에 CEL 필드 오타(undefined field)를 보고한다.\n- Gatekeeper는 Constraint에 repos 파라미터와 enforcementAction(deny·dryrun·warn)을, Kyverno는 Audit·Enforce와 PolicyException으로 예외를 둔다. MAP은 ApplyConfiguration(CEL 부분 객체 병합)·JSONPatch로 변이.\n\n## 7. 실무 연결·최신 동향\n- 선택: 단순 검증·변이는 웹훅 없는 VAP·MAP, 생성·이미지 서명·보고가 필요하면 Kyverno, Rego 자산이 있으면 Gatekeeper. 같은 규칙을 두 곳에 두지 말 것.\n- 장애 사례: 웹훅 엔진 장애 + failurePolicy Fail로 쓰기 정지, 엔진 자신의 네임스페이스까지 매칭해 복구 불가 → kube-system·엔진 네임스페이스 제외.\n- 운영: Audit → Warn → Deny 승격, 허용·거부 테스트 케이스를 정책 저장소에.\n\n> 기술사 포인트: 정책 엔진을 \"RBAC·PSA로 못 하는 내용 기반 통제\"로 정의하고, 내장 VAP·MAP(CEL) vs Gatekeeper(Rego) vs Kyverno(YAML·CEL) 비교표 → 감사→경고→거부 단계 도입 → 가용성(failurePolicy)·CI 테스트로 견해를 맺는다.",
 "sum": "정책 엔진은 RBAC·PSA로 표현할 수 없는 객체 내용 규칙을 어드미션에서 집행하는 정책 as 코드다. 내장 VAP(v1.30 GA)·MAP(v1.36 GA)은 CEL로 웹훅 없이 검증·변이하고 paramKind·바인딩으로 재사용하며, Gatekeeper(Rego)와 Kyverno(YAML·CEL)는 감사·생성·이미지 검증까지 제공하지만 웹훅 가용성을 설계해야 한다. Audit→Warn→Deny 단계 도입과 CI 테스트가 핵심이다.",
 "essay": {
  "q": "쿠버네티스 정책 as 코드에 대해 다음을 설명하시오. 가. ValidatingAdmissionPolicy의 구조(정책·바인딩·파라미터)와 validationActions 나. VAP·OPA Gatekeeper·Kyverno 비교 다. 정책 도입·운영 전략(감사 모드, 예외, 테스트, 장애 대비)",
  "intro": "RBAC은 주체, PSA는 고정 필드만 다루므로 허용 레지스트리 같은 조직 규칙은 어드미션 단계 정책 엔진이 맡으며, 내장 CEL 정책의 GA로 선택지가 넓어졌다.",
  "body": [
   "VAP: matchConstraints·variables·validations(CEL)·messageExpression, 바인딩 matchResources·paramRef(parameterNotFoundAction), Deny·Warn·Audit, typeChecking",
   "MAP(ApplyConfiguration 변이) 및 어드미션 순서: 변이 → 스키마 → 검증",
   "비교표: CEL 내장 vs Rego ConstraintTemplate vs Kyverno YAML·CEL, 변이·생성·이미지 서명 검증·기존 리소스 감사·장애 영향",
   "운영: Audit→Warn→Deny 승격, 예외(PolicyException·exemption), dry-run=server·gator·kyverno test CI, failurePolicy와 엔진 네임스페이스 제외"
  ],
  "concl": "기본 검증·변이는 내장 VAP·MAP으로 웹훅 의존을 줄이고, 생성·서명 검증·보고가 필요한 영역만 외부 엔진에 맡기는 계층화가 가용성과 표현력의 균형점이다.",
  "kw": [
   "ValidatingAdmissionPolicy",
   "CEL",
   "paramKind",
   "validationActions",
   "Audit",
   "Gatekeeper",
   "Rego",
   "Kyverno",
   "failurePolicy"
  ]
 },
 "rel": [
  "op-pod-security",
  "ar-api-extension",
  "op-supply-chain-k8s"
 ]
}
);
