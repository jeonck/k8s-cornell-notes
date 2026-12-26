/* 쿠버네티스 코넬 노트 데이터 (ar2) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "ar-apiserver-pipeline",
 "s": "ar",
 "area": "API 기계장치·확장",
 "title": "API 서버 요청 처리: 인증·인가·어드미션",
 "kw": [
  "인증(authentication)",
  "인가(RBAC·Node)",
  "가장(impersonation)",
  "mutating 어드미션",
  "validating 어드미션",
  "dry-run=server",
  "APF(FlowSchema)",
  "감사(audit)"
 ],
 "cues": [
  [
   "kube-apiserver가 쓰기 요청을 처리하는 단계를 순서대로 말하면?",
   "① TLS·인증(누구인가, 실패 시 401) ② 가장(--as) 적용 ③ APF 분류·대기(FlowSchema→PriorityLevel) ④ 인가(Node→RBAC, 실패 시 403) ⑤ 디코딩·기본값 ⑥ mutating 어드미션(내장 플러그인→MutatingAdmissionPolicy→웹훅) ⑦ 스키마·객체 검증 ⑧ validating 어드미션(내장·VAP·웹훅) ⑨ etcd 저장 → 워치 전파. 감사 이벤트는 단계마다 기록됩니다."
  ],
  [
   "401과 403은 어느 단계의 실패이고 각각 무엇을 뜻하나?",
   "401 Unauthorized는 인증 단계에서 제시한 자격(토큰·인증서)이 어떤 인증기에서도 유효하지 않을 때입니다. 자격이 아예 없으면 익명(system:anonymous)으로 통과한 뒤 인가에서 403 Forbidden이 납니다. 403은 \"누구인지는 알지만 이 verb·resource·namespace는 허용 안 됨\"이며 메시지에 사용자·리소스·그룹·네임스페이스가 그대로 찍힙니다."
  ],
  [
   "쿠버네티스 인증 방식 4가지와 운영상 선택 기준은?",
   "① X.509 클라이언트 인증서(CN=사용자, O=그룹, 폐기 불가라 관리자·컴포넌트용) ② 서비스어카운트 토큰(TokenRequest로 발급되는 대상·만료·바인딩이 있는 JWT) ③ OIDC/JWT(사람 사용자, --authentication-config의 구조화 인증 설정으로 여러 발급자·CEL 클레임 매핑, v1.34 GA) ④ 웹훅 토큰 인증·인증 프록시(requestheader). 사람은 OIDC, 워크로드는 SA 토큰, 인증서는 비상용이 원칙입니다."
  ],
  [
   "인가 모드 Node·RBAC·Webhook은 어떻게 연쇄되나?",
   "--authorization-mode(또는 --authorization-config, v1.32 GA) 순서대로 묻고 첫 allow 또는 명시적 deny에서 멈추며, 모두 의견 없음이면 거부합니다. Node 인가기는 kubelet이 자기 노드에 묶인 파드·시크릿만 읽게 하는 그래프 기반 인가, RBAC는 Role·Binding 합집합(거부 규칙 없음), Webhook은 외부 정책(SubjectAccessReview)입니다. 이 클러스터는 Node,RBAC입니다."
  ],
  [
   "mutating 어드미션이 validating보다 먼저 도는 이유와 이를 확인하는 방법은?",
   "기본값 주입·사이드카 삽입처럼 객체를 바꾸는 단계가 끝난 \"최종 객체\"를 검증해야 우회가 없기 때문입니다. 예: ResourceQuota가 limits를 요구해도 LimitRanger가 기본 limits를 먼저 넣으면 통과합니다. kubectl apply --dry-run=server -o yaml은 저장 없이 전체 어드미션을 거친 결과(serviceAccountName·kube-api-access 볼륨·tolerationSeconds 300·priority 0)를 보여 줍니다."
  ],
  [
   "API Priority and Fairness(APF)의 구조와 장애 시 역할은?",
   "FlowSchema가 요청을 주체·verb·리소스로 분류(matchingPrecedence 낮을수록 우선)해 PriorityLevelConfiguration으로 보내고, 우선순위 레벨마다 동시성 몫(nominalConcurrencyShares)과 셔플 샤딩 큐(queues·handSize)로 공정하게 대기시킵니다. 폭주하는 컨트롤러 하나가 API 서버를 독점해 리더 선출·노드 하트비트가 굶는 것을 막고, 응답 헤더 X-Kubernetes-PF-FlowSchema-UID로 분류 결과를 확인할 수 있습니다."
  ]
 ],
 "notes": "## 1. 개념\n- kube-apiserver는 etcd에 닿는 유일한 관문이며, 요청은 **필터 체인(인증·가장·APF·인가) → REST 핸들러(디코딩·어드미션·검증) → 저장소** 를 차례로 통과합니다. 막힌 단계가 HTTP 코드로 드러납니다.\n\n## 2. 구성과 원리\n~~~text\n클라이언트 ─TLS→ [인증 401] → [가장 --as] → [APF 분류·큐 429] → [인가 403]\n  → 디코딩·기본값 → [mutating: 내장 → MAP → 웹훅] → 스키마·객체 검증 422\n  → [validating: 내장 → VAP → 웹훅] → etcd 저장 → watch 캐시 → 컨트롤러\n          (감사: RequestReceived → ResponseStarted → ResponseComplete)\n~~~\n| 단계 | 구현 | 실패 응답 | 운영 포인트 |\n|---|---|---|---|\n| 인증 | X.509·SA 토큰·OIDC/JWT·웹훅·프록시 | 401 | 익명 허용을 /readyz 등으로 제한(KEP-4633, v1.34 GA) |\n| 가장 | Impersonate-User 헤더 | 403 | ConstrainedImpersonation: 이 클러스터 BETA·켜짐 |\n| APF | FlowSchema → PriorityLevel | 429 | 기본 동시성 = max-requests-inflight 400 + mutating 200 |\n| 인가 | Node → RBAC (→ Webhook) | 403 | 첫 allow에서 멈춤, RBAC는 거부 규칙 없음 |\n| mutating | LimitRanger·ServiceAccount·Priority·MAP·웹훅 | 400/403 | 웹훅 failurePolicy·timeout이 가용성 좌우 |\n| validating | PodSecurity·ResourceQuota·NodeRestriction·VAP·웹훅 | 403/422 | 최종 객체를 보므로 우회 불가 |\n- 기본 활성 플러그인(v1.37): NamespaceLifecycle·LimitRanger·ServiceAccount·PodSecurity·Priority·ResourceQuota·MAP·VAP·두 웹훅 등, kubeadm이 NodeRestriction 추가.\n\n## 3. 실행 예시\n① 인증·인가: whoami·can-i·가장, curl로 401과 403 구분.\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID create sa dev >/dev/null\nkubectl -n $TID create role pod-reader --verb=get,list,watch --resource=pods >/dev/null\nkubectl -n $TID create rolebinding dev-read --role=pod-reader --serviceaccount=$TID:dev >/dev/null\nSA=system:serviceaccount:$TID:dev\nkubectl auth whoami --as=$SA -o jsonpath='{.status.userInfo.groups}{\"\\n\"}'\n# → [\"system:serviceaccounts\",\"system:serviceaccounts:ar-apiserver-pipeline\",\"system:authenticated\"]\nkubectl auth can-i list pods -n $TID --as=$SA                # → yes\nkubectl auth can-i delete pods -n $TID --as=$SA || true      # → no\nSERVER=$(kubectl config view --minify -o jsonpath='{.clusters[0].cluster.server}')\nkubectl config view --minify --raw -o jsonpath='{.clusters[0].cluster.certificate-authority-data}' | base64 -d > ca.crt\nTOKEN=$(kubectl -n $TID create token dev --duration=10m)\ncode() { curl -s -o out.json -w '%{http_code}' --cacert ca.crt \"$@\"; }\necho \"가짜 토큰: $(code -H 'Authorization: Bearer abc' $SERVER/api/v1/namespaces/$TID/pods)\"   # → 가짜 토큰: 401\necho \"익명 /readyz: $(code $SERVER/readyz)\"                                    # → 익명 /readyz: 200\necho \"익명 pods: $(code $SERVER/api/v1/namespaces/$TID/pods)\"                  # → 익명 pods: 403\necho \"SA secrets: $(code -H \"Authorization: Bearer $TOKEN\" $SERVER/api/v1/namespaces/$TID/secrets)\"  # → SA secrets: 403\njq -r .message out.json | grep -o 'cannot list resource \"secrets\" in API group \"\"'\n# → cannot list resource \"secrets\" in API group \"\"\n~~~\n② 어드미션: dry-run=server는 저장 없이 전체 체인 결과를 돌려줍니다.\n~~~yaml\n# file: pod.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: web}\nspec:\n  containers:\n  - {name: c, image: nginx:1.29-alpine, imagePullPolicy: IfNotPresent}\n~~~\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID create quota q --hard=limits.cpu=1,limits.memory=1Gi >/dev/null\nif kubectl -n $TID apply -f pod.yaml --dry-run=server 2>err.txt >/dev/null; then echo 허용; else grep -o 'must specify limits.cpu for: c' err.txt; fi\n# → must specify limits.cpu for: c          (validating: ResourceQuota)\necho '{\"apiVersion\":\"v1\",\"kind\":\"LimitRange\",\"metadata\":{\"name\":\"lr\"},\"spec\":{\"limits\":[{\"type\":\"Container\",\"default\":{\"cpu\":\"100m\",\"memory\":\"64Mi\"}}]}}' | kubectl -n $TID apply -f - >/dev/null\nfor m in client server; do kubectl -n $TID apply -f pod.yaml --dry-run=$m -o json | jq -c '[.spec.serviceAccountName, .spec.containers[0].resources.limits.cpu, [.spec.tolerations[]?.tolerationSeconds], .spec.priority, [.spec.volumes[]?.name|sub(\"-[a-z0-9]+$\";\"-*\")]]'; done\n# → [null,null,[],null,[]]                                      (client: 어드미션 없음)\n# → [\"default\",\"100m\",[300,300],0,[\"kube-api-access-*\"]]        (server: mutating 결과)\n{ kubectl -n $TID get pod web 2>&1 || true; } | grep -o NotFound   # → NotFound (저장 안 됨)\nkubectl label ns $TID pod-security.kubernetes.io/enforce=restricted >/dev/null 2>&1\nif kubectl -n $TID apply -f pod.yaml --dry-run=server 2>err.txt >/dev/null; then echo 허용; else grep -o 'violates PodSecurity \"restricted:latest\"' err.txt; fi\n# → violates PodSecurity \"restricted:latest\"\n~~~\n③ APF: 응답 헤더 UID로 걸린 FlowSchema를 확인하고 내 SA 전용 레벨을 만듭니다.\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID create sa dev >/dev/null\nSERVER=$(kubectl config view --minify -o jsonpath='{.clusters[0].cluster.server}')\nkubectl config view --minify --raw -o jsonpath='{.clusters[0].cluster.certificate-authority-data}' | base64 -d > ca.crt\nTOKEN=$(kubectl -n $TID create token dev --duration=10m)\nname() { kubectl get $1 -o json | jq -r --arg u \"$2\" '.items[]|select(.metadata.uid==$u).metadata.name'; }\npf() { curl -s -o /dev/null -D h.txt --cacert ca.crt \"$@\"; tr -d '\\r' < h.txt > h2.txt\n  echo \"$(name flowschemas $(awk -F': ' 'tolower($1)==\"x-kubernetes-pf-flowschema-uid\"{print $2}' h2.txt)) / $(name prioritylevelconfigurations $(awk -F': ' 'tolower($1)==\"x-kubernetes-pf-prioritylevel-uid\"{print $2}' h2.txt))\"; }\necho \"익명 /readyz → $(pf $SERVER/readyz)\"                                # → 익명 /readyz → probes / exempt\necho \"SA pods → $(pf -H \"Authorization: Bearer $TOKEN\" $SERVER/api/v1/namespaces/$TID/pods)\"  # → SA pods → service-accounts / workload-low\nkubectl create -f - >/dev/null <<Y\n{\"apiVersion\":\"flowcontrol.apiserver.k8s.io/v1\",\"kind\":\"PriorityLevelConfiguration\",\"metadata\":{\"name\":\"$TID-pl\"},\n \"spec\":{\"type\":\"Limited\",\"limited\":{\"nominalConcurrencyShares\":5,\"limitResponse\":{\"type\":\"Queue\",\"queuing\":{\"queues\":8,\"handSize\":2,\"queueLengthLimit\":20}}}}}\nY\nkubectl create -f - >/dev/null <<Y\n{\"apiVersion\":\"flowcontrol.apiserver.k8s.io/v1\",\"kind\":\"FlowSchema\",\"metadata\":{\"name\":\"$TID-fs\"},\n \"spec\":{\"priorityLevelConfiguration\":{\"name\":\"$TID-pl\"},\"matchingPrecedence\":1000,\"distinguisherMethod\":{\"type\":\"ByUser\"},\n  \"rules\":[{\"subjects\":[{\"kind\":\"ServiceAccount\",\"serviceAccount\":{\"name\":\"dev\",\"namespace\":\"$TID\"}}],\n   \"resourceRules\":[{\"verbs\":[\"*\"],\"apiGroups\":[\"*\"],\"resources\":[\"*\"],\"namespaces\":[\"*\"]}]}]}}\nY\nfor i in $(seq 15); do r=$(pf -H \"Authorization: Bearer $TOKEN\" $SERVER/api/v1/namespaces/$TID/pods); [ \"$r\" = \"$TID-fs / $TID-pl\" ] && break; sleep 2; done\necho \"SA pods → $r\"      # → SA pods → ar-apiserver-pipeline-fs / ar-apiserver-pipeline-pl\nkubectl delete flowschema $TID-fs >/dev/null; kubectl delete prioritylevelconfiguration $TID-pl >/dev/null\n~~~\n- 감사 정책(--audit-policy-file, 레벨 None·Metadata·Request·RequestResponse)은 API 서버 플래그 변경이 필요해 실행하지 않습니다. Secret은 Metadata로만 남깁니다.\n\n## 4. 실무 연결·최신 동향\n- 장애 사례: failurePolicy: Fail 웹훅의 백엔드 파드가 죽으면 그 웹훅이 가로채는 모든 생성이 막히고, 웹훅이 자기 네임스페이스까지 대상으로 하면 스스로 복구도 못 합니다 → namespaceSelector로 kube-system·자기 자신 제외, timeoutSeconds 짧게, 가능하면 CEL 기반 VAP·MAP(인프로세스)로 이전.\n- APF: 리스트 폭주 컨트롤러가 workload-low를 포화시키면 429와 지연이 그 레벨에만 갇힙니다. 플랫폼 팀은 테넌트 SA별 FlowSchema로 격리하고 apiserver_flowcontrol_* 메트릭을 대시보드화합니다.\n- 최신: 구조화 인증 설정(KEP-3331)은 v1.34, 구조화 인가 설정(KEP-3221)은 v1.32에 GA, 셀렉터 기반 인가(KEP-4601)는 v1.34 GA로 kubelet이 자기 노드 파드만 list/watch하도록 좁혀졌습니다. MutatingAdmissionPolicy(KEP-3962)는 v1.36 GA이며 이 클러스터에서 admissionregistration.k8s.io/v1로 제공됩니다.\n> 기술사 포인트: \"요청 파이프라인 단계표 + 단계별 실패 코드(401·429·403·422)\"를 한 장에 그리고, 웹훅 가용성 위험과 CEL 정책 이전을 견해로 제시하면 변별력이 생깁니다.",
 "sum": "kube-apiserver는 인증(401) → 가장 → APF(429) → 인가(403) → mutating 어드미션 → 스키마 검증 → validating 어드미션 → etcd 순으로 요청을 처리합니다. mutating이 먼저 돌기 때문에 검증은 항상 최종 객체를 보며, dry-run=server로 저장 없이 체인 전체를 관찰할 수 있습니다. 운영의 핵심은 웹훅 가용성 관리, APF로 테넌트 격리, 구조화 인증·인가 설정 활용입니다.",
 "essay": {
  "q": "쿠버네티스 API 서버의 요청 처리 파이프라인에 대하여 다음을 설명하시오. 가. 인증·인가·어드미션 단계별 동작과 실패 응답 나. mutating·validating 어드미션의 순서와 웹훅·CEL 정책(VAP·MAP) 비교 다. API Priority and Fairness를 이용한 멀티테넌트 보호 방안",
  "intro": "API 서버는 클러스터 상태 변경의 단일 관문이므로, 요청 파이프라인의 각 단계가 보안 통제점이자 가용성 위험 지점이 된다.",
  "body": [
   "단계표: TLS·인증(X.509·SA 토큰·OIDC, 401) → 가장 → APF(429) → 인가(Node·RBAC·Webhook, 403) → 어드미션 → etcd, 감사 단계 기록",
   "어드미션 순서: mutating(LimitRanger·ServiceAccount·MAP·웹훅) 후 스키마 검증, validating(PodSecurity·ResourceQuota·VAP·웹훅) — 최종 객체 검증으로 우회 차단, dry-run=server로 관찰",
   "웹훅 vs CEL 정책: 네트워크 홉·failurePolicy·timeout·자기 참조 교착 위험 vs 인프로세스·선언형·matchConditions, v1.36 MAP GA",
   "APF: FlowSchema 분류·PriorityLevel 동시성 몫·셔플 샤딩 큐, 테넌트 SA별 격리와 메트릭 감시"
  ],
  "concl": "웹훅 의존을 CEL 정책으로 줄이고 구조화 인증·인가와 APF로 테넌트를 격리하는 것이 대규모 플랫폼 API 서버 운영의 기본 설계라고 본다.",
  "kw": [
   "인증",
   "인가",
   "RBAC",
   "mutating",
   "validating",
   "failurePolicy",
   "dry-run",
   "FlowSchema",
   "감사"
  ]
 },
 "rel": [
  "ar-api-extension",
  "op-rbac",
  "op-policy-engines"
 ]
},
{
 "id": "ar-api-machinery",
 "s": "ar",
 "area": "API 기계장치·확장",
 "title": "API 기계장치: GVR·resourceVersion·watch·SSA",
 "kw": [
  "GVR·GVK",
  "resourceVersion",
  "낙관적 동시성(409)",
  "list+watch",
  "informer",
  "bookmark",
  "서버 측 적용(SSA)",
  "managedFields"
 ],
 "cues": [
  [
   "GVK와 GVR의 차이, 그리고 API 버전 승격 규칙은?",
   "GVK(group/version/kind)는 객체의 타입(직렬화 스키마), GVR(group/version/resource)은 URL 경로(/apis/apps/v1/namespaces/x/deployments)입니다. RESTMapper가 둘을 잇고 서브리소스(deployments/scale·status)는 같은 GVR 아래 경로입니다. 버전은 alpha → beta → GA(v1)로 승격되며, 사용 중단 정책상 GA API는 같은 메이저 안에서 제거되지 않고 beta는 사용 중단 후 일정 릴리스 뒤 제거됩니다."
  ],
  [
   "resourceVersion은 무엇이며 409 Conflict는 언제 나나?",
   "resourceVersion은 etcd revision에서 온 불투명 문자열로 객체가 바뀔 때마다 바뀝니다. update(PUT)에 읽은 시점의 resourceVersion을 실어 보내면 서버가 현재 값과 비교해 다르면 409 \"the object has been modified\"로 거부합니다(낙관적 동시성, compare-and-swap). 클라이언트는 다시 읽고 재시도(retry.RetryOnConflict)해야 하며, resourceVersion을 빼면 무조건 덮어씁니다."
  ],
  [
   "generation과 resourceVersion은 어떻게 다르게 증가하나?",
   "resourceVersion은 레이블·status 등 어떤 변경에도 바뀌지만, metadata.generation은 spec(원하는 상태) 변경에만 증가합니다. 컨트롤러는 status.observedGeneration을 generation과 비교해 \"최신 spec을 반영했는가\"를 알리고, kubectl rollout status도 이 비교를 씁니다. scale 서브리소스로 replicas를 바꾸면 spec 변경이므로 generation이 오릅니다."
  ],
  [
   "list+watch와 informer(reflector·캐시·작업 큐) 구조를 설명하면?",
   "reflector가 LIST로 전체 상태와 resourceVersion을 받고 그 RV부터 WATCH해 ADDED·MODIFIED·DELETED 이벤트를 DeltaFIFO에 넣습니다. informer는 이를 로컬 인덱서 캐시에 반영하고 이벤트 핸들러가 키(namespace/name)를 작업 큐에 넣어 컨트롤러가 처리합니다. RV가 압축되어 410 Gone(Expired)이 오면 다시 LIST합니다. WatchList(sendInitialEvents=true)는 LIST 대신 watch 스트림으로 초기 상태를 받아 메모리 급증을 줄이며 이 클러스터에서 BETA·켜짐입니다."
  ],
  [
   "bookmark 이벤트의 목적은?",
   "allowWatchBookmarks=true면 서버가 객체 없이 최신 resourceVersion만 담은 BOOKMARK를 보내 줍니다. 변경이 드문 리소스를 워치하는 클라이언트가 재연결 시 오래된 RV로 410을 맞고 비싼 재LIST를 하는 것을 줄입니다. WatchList에서는 초기 이벤트 끝을 k8s.io/initial-events-end: \"true\" 어노테이션이 달린 BOOKMARK로 알립니다."
  ],
  [
   "서버 측 적용(SSA)의 필드 소유권 충돌은 언제 나고 어떻게 해결하나?",
   "SSA는 managedFields에 필드별 관리자(manager·operation·subresource)를 기록합니다. 다른 관리자가 소유한 필드를 다른 값으로 apply하면 \"conflict with ... : .spec.replicas\"로 거부됩니다. 해결은 ① --force-conflicts로 소유권 가져오기 ② 매니페스트에서 그 필드를 빼서 소유 포기(HPA와 replicas 공존) ③ 같은 값으로 공동 소유입니다. 유일한 소유자가 필드를 빼면 필드가 삭제되어 기본값으로 돌아갑니다."
  ]
 ],
 "notes": "## 1. 개념\n- 쿠버네티스 API는 \"리소스 = REST 컬렉션 + 버전 있는 스키마 + 낙관적 동시성 + 변경 스트림(watch)\"이라는 공통 기계장치(API machinery) 위에 서 있습니다. 내장 리소스든 CRD든 같은 규칙을 따르기에 kubectl·client-go·컨트롤러가 일반화됩니다.\n\n## 2. 구성과 원리\n~~~text\nGET /apis/apps/v1/namespaces/ns/deployments/web/scale\n      └group┘└ver┘           └─resource─┘└name┘└서브리소스┘   → kind: Scale (autoscaling/v1)\nreflector: LIST(rv=R) → WATCH(rv=R) → DeltaFIFO → Indexer 캐시 → 핸들러 → 작업 큐 → Reconcile\n           410 Expired ↺ 재LIST          BOOKMARK로 rv만 전진\n~~~\n| 개념 | 핵심 규칙 | 함정 |\n|---|---|---|\n| resourceVersion | etcd revision 기반, 비교는 같음/다름만 의미(문자열 취급 권장) | 409 무시하고 RV 빼고 PUT하면 덮어쓰기 |\n| generation | spec 변경 시만 증가, observedGeneration과 비교 | 레이블·status 변경으로는 안 오름 |\n| watch | RV 이후 변경 스트림, timeoutSeconds로 종료 | 압축된 RV는 410 → 재LIST 폭주 |\n| consistent list | 캐시에서 일관된 읽기(KEP-2340, v1.34 GA) | 구버전 etcd는 진행 알림 버그 |\n| SSA | 필드별 소유권, Apply·Update 구분 | HPA와 GitOps의 replicas 충돌 |\n| 서브리소스 | status·scale은 별도 인가·별도 필드 범위 | status로 spec 패치는 무시됨 |\n\n## 3. 실행 예시\n① GVR·탐색·watch 스트림·WatchList·410을 직접 봅니다.\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl api-resources --api-group=apps | awk '$1==\"deployments\"{print $1,$3,$4,$5}'   # → deployments apps/v1 true Deployment\nkubectl get --raw /apis/autoscaling | jq -c '[[.versions[].version], .preferredVersion.version]'   # → [[\"v2\",\"v1\"],\"v2\"]\nkubectl get --raw /apis/apps/v1 | jq -r '.resources[]|select(.name|startswith(\"deployments/\"))|.name'\n# → deployments/scale\n# → deployments/status\nkubectl -n $TID create cm cm1 --from-literal=k=v0 >/dev/null\nRV=$(kubectl -n $TID get cm -o jsonpath='{.metadata.resourceVersion}')    # 리스트의 RV\nkubectl get --raw \"/api/v1/namespaces/$TID/configmaps?watch=1&resourceVersion=$RV&fieldSelector=metadata.name=cm2&timeoutSeconds=6\" > w.jsonl &\nsleep 1\nkubectl -n $TID create cm cm2 --from-literal=k=v1 >/dev/null\nkubectl -n $TID patch cm cm2 -p '{\"data\":{\"k\":\"v2\"}}' >/dev/null\nkubectl -n $TID delete cm cm2 >/dev/null\nwait\njq -r '\"\\(.type) \\(.object.data.k)\"' w.jsonl\n# → ADDED v1\n# → MODIFIED v2\n# → DELETED v2\nkubectl get --raw \"/api/v1/namespaces/$TID/configmaps?watch=1&sendInitialEvents=true&resourceVersionMatch=NotOlderThan&allowWatchBookmarks=true&timeoutSeconds=3\" > s.jsonl\njq -r 'select(.type==\"ADDED\")|.object.metadata.name' s.jsonl | sort | paste -sd' '   # → cm1 kube-root-ca.crt\njq -r 'select(.type==\"BOOKMARK\" and .object.metadata.annotations[\"k8s.io/initial-events-end\"]==\"true\")|\"BOOKMARK initial-events-end\"' s.jsonl | head -1\n# → BOOKMARK initial-events-end\nkubectl get --raw \"/api/v1/namespaces/$TID/configmaps?watch=1&resourceVersion=1&timeoutSeconds=3\" | jq -r '\"\\(.type) \\(.object.code) \\(.object.reason)\"' | head -1\n# → ERROR 410 Expired\n~~~\n② 낙관적 동시성(409), generation, 서브리소스를 재현합니다.\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID create cm cfg --from-literal=k=a >/dev/null\nkubectl -n $TID get cm cfg -o json > mine.json                    # A가 읽음\nkubectl -n $TID patch cm cfg -p '{\"data\":{\"k\":\"b\"}}' >/dev/null    # B가 먼저 씀\njq '.data.k=\"c\"' mine.json > upd.json\nif kubectl replace -f upd.json 2>err.txt >/dev/null; then echo 덮어씀; else grep -o 'Operation cannot be fulfilled.*modified' err.txt; fi\n# → Operation cannot be fulfilled on configmaps \"cfg\": the object has been modified\nkubectl -n $TID create deploy web --image=busybox:1.37 --replicas=0 -- sleep 3600 >/dev/null\ng() { kubectl -n $TID get deploy web -o jsonpath='{.metadata.generation} {.metadata.resourceVersion}{\"\\n\"}'; }\nread g1 r1 < <(g); kubectl -n $TID label deploy web tier=demo >/dev/null\nread g2 r2 < <(g); kubectl -n $TID scale deploy web --replicas=1 >/dev/null\nread g3 r3 < <(g)\n[ \"$g2\" = \"$g1\" ] && [ \"$r2\" -gt \"$r1\" ] && echo \"레이블: generation 그대로, RV 증가\"   # → 레이블: generation 그대로, RV 증가\n[ \"$g3\" -gt \"$g2\" ] && echo \"scale: generation 증가\"                                   # → scale: generation 증가\nkubectl -n $TID patch deploy web --subresource=status --type=merge -p '{\"spec\":{\"replicas\":5}}' >/dev/null\nkubectl -n $TID get deploy web -o jsonpath='status로 spec 패치 → {.spec.replicas}{\"\\n\"}'  # → status로 spec 패치 → 1\n~~~\n③ SSA: GitOps(apply)와 사람의 kubectl scale이 replicas를 두고 충돌합니다.\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID create deploy api --image=busybox:1.37 --replicas=2 --dry-run=client -o yaml -- sleep 3600 | grep -v creationTimestamp > d.yaml\nkubectl -n $TID apply --server-side --field-manager=gitops -f d.yaml >/dev/null\nkubectl -n $TID scale deploy api --replicas=3 >/dev/null\nif kubectl -n $TID apply --server-side --field-manager=gitops -f d.yaml 2>err.txt >/dev/null; then echo 적용; else grep -o 'conflict with .*replicas' err.txt; fi\n# → conflict with \"kubectl\" with subresource \"scale\" using apps/v1: .spec.replicas\nkubectl -n $TID get deploy api -o json --show-managed-fields | jq -r '.metadata.managedFields[]|select(.manager!=\"kube-controller-manager\")|\"\\(.manager) \\(.operation) \\(.subresource // \"-\")\"' | sort\n# → gitops Apply -\n# → kubectl Update scale\nkubectl -n $TID apply --server-side --field-manager=gitops --force-conflicts -f d.yaml >/dev/null\nsed '/replicas:/d' d.yaml > d2.yaml                       # 소유 포기(HPA에게 넘기는 방식)\nkubectl -n $TID apply --server-side --field-manager=gitops -f d2.yaml >/dev/null\nkubectl -n $TID get deploy api -o jsonpath='replicas 필드 제거 후: {.spec.replicas}{\"\\n\"}'   # → replicas 필드 제거 후: 1\n~~~\n\n## 4. 실무 연결·최신 동향\n- 대규모 함정: 수천 노드에서 컨트롤러 재시작이 동시에 전체 LIST를 치면 API 서버 메모리가 급증합니다. 페이지 분할(limit·continue), 캐시 읽기, WatchList(KEP-3157, 이 클러스터 BETA, KEP상 GA 목표 v1.38)와 스냅숏 캐시(KEP-4988, ListFromCacheSnapshot BETA)가 이를 줄이는 흐름입니다.\n- 실무: HPA를 쓰는 Deployment는 GitOps 매니페스트에서 replicas를 빼야 동기화 루프가 생기지 않습니다. 컨트롤러 코드는 update 대신 SSA(필드 관리자 이름 고정)를 쓰면 409 재시도와 필드 덮어쓰기 사고가 줄어듭니다.\n- 비교: JSON merge patch는 리스트를 통째로 바꾸고, strategic merge patch는 patchMergeKey로 리스트 원소를 병합하며(CRD 미지원), SSA는 listType·listMapKeys로 원소별 소유권까지 추적합니다.\n> 기술사 포인트: resourceVersion(동시성)·generation(조정 진행)·managedFields(소유권)를 구분해 표로 쓰고, informer의 LIST→WATCH→410→재LIST 사이클과 WatchList 개선을 연결하면 깊이가 드러납니다.",
 "sum": "쿠버네티스 API는 GVR 경로와 GVK 스키마, resourceVersion 기반 낙관적 동시성(409), resourceVersion 이후 변경을 흘려 주는 watch 위에 서 있으며 informer는 LIST→WATCH→캐시→작업 큐로 이를 소비합니다. generation은 spec 변경만 세고, SSA는 managedFields로 필드별 소유권을 추적해 GitOps와 HPA 같은 다중 관리자 충돌을 드러냅니다. 대규모에서는 410 재LIST 폭주를 bookmark·WatchList·캐시 읽기로 완화합니다.",
 "essay": {
  "q": "쿠버네티스 API 기계장치에 대하여 다음을 설명하시오. 가. resourceVersion과 generation의 역할 및 낙관적 동시성 제어 나. list+watch와 informer 구조, 410 Gone 처리와 WatchList 다. 서버 측 적용(SSA)의 필드 소유권 모델과 GitOps·HPA 공존 방안",
  "intro": "쿠버네티스의 모든 컨트롤러는 같은 API 기계장치(버전 있는 리소스·낙관적 동시성·watch) 위에서 동작하므로, 그 규칙이 확장성과 정합성의 한계를 결정한다.",
  "body": [
   "GVR·GVK·서브리소스·버전 승격과 사용 중단 정책",
   "resourceVersion 비교 기반 compare-and-swap과 409 재시도, generation·observedGeneration으로 조정 진행 표시",
   "reflector LIST→WATCH→DeltaFIFO→인덱서→작업 큐, bookmark, 410 Expired 재LIST, WatchList·일관된 캐시 읽기",
   "SSA managedFields·충돌·force-conflicts·소유 포기, HPA와 replicas 분리"
  ],
  "concl": "필드 소유권을 설계 단계에서 나누고(누가 어떤 필드를 관리하는가) watch 기반 캐시를 아껴 쓰는 것이 대규모 클러스터 API 정합성과 안정성의 핵심이라고 본다.",
  "kw": [
   "resourceVersion",
   "409",
   "generation",
   "watch",
   "informer",
   "410",
   "bookmark",
   "SSA",
   "managedFields"
  ]
 },
 "rel": [
  "ar-controllers",
  "ar-etcd",
  "ar-crd-operators"
 ]
},
{
 "id": "ar-controllers",
 "s": "ar",
 "area": "API 기계장치·확장",
 "title": "컨트롤러 패턴과 조정 루프",
 "kw": [
  "조정 루프(reconcile loop)",
  "레벨 트리거",
  "kube-controller-manager",
  "ownerReferences",
  "가비지 컬렉션",
  "파이널라이저",
  "작업 큐·지수 백오프"
 ],
 "cues": [
  [
   "조정 루프의 구조와 멱등성이 필요한 이유는?",
   "관찰(informer 캐시에서 현재 상태) → 비교(spec의 원하는 상태와 차이) → 행동(API 호출로 차이 축소) → status 기록을 반복합니다. 같은 키가 여러 번, 순서 없이, 재시작 후에도 처리될 수 있으므로 같은 입력에 몇 번 돌아도 결과가 같아야(멱등) 하고, 이미 수렴했으면 아무것도 하지 않아야 합니다."
  ],
  [
   "레벨 트리거와 엣지 트리거의 차이와 쿠버네티스가 레벨 트리거를 택한 이유는?",
   "엣지 트리거는 \"변화 이벤트\"에 반응해 이벤트를 놓치면 상태가 어긋나고, 레벨 트리거는 \"현재 상태 자체\"를 보고 원하는 상태와 맞춥니다. 쿠버네티스는 이벤트를 깨우는 신호로만 쓰고 매번 전체 상태를 다시 비교하므로 watch 끊김·컨트롤러 재시작·수동 삭제(드리프트)에도 결국 수렴합니다. 주기적 resync가 안전망입니다."
  ],
  [
   "ownerReferences의 필드와 가비지 컬렉터의 역할은?",
   "apiVersion·kind·name·uid·controller(관리 주체는 하나만 true)·blockOwnerDeletion으로 구성되며, 소유자는 같은 네임스페이스이거나 클러스터 범위여야 합니다. garbage-collector-controller가 의존 그래프를 유지하다 소유자가 사라진 객체를 지웁니다. Deployment → ReplicaSet → Pod 사슬이 대표적입니다."
  ],
  [
   "삭제 전파 정책 background·foreground·orphan을 비교하면?",
   "background(기본): 소유자를 즉시 지우고 GC가 나중에 자식을 지움. foreground: 소유자에 deletionTimestamp와 foregroundDeletion 파이널라이저를 달고 blockOwnerDeletion인 자식이 모두 지워진 뒤 소유자 삭제. orphan: 자식의 ownerReferences를 떼고 자식을 남김(kubectl delete --cascade=orphan, Deployment를 지우되 파드를 유지할 때)."
  ],
  [
   "파이널라이저로 삭제가 멈추는 원리와 안전한 해소 방법은?",
   "metadata.finalizers가 남아 있으면 삭제 요청은 deletionTimestamp만 설정하고 객체는 남으며, 이 상태에서는 새 파이널라이저를 추가할 수 없습니다. 담당 컨트롤러가 외부 정리(클라우드 디스크·DNS 등)를 끝내고 파이널라이저를 지워야 실제 삭제됩니다. 네임스페이스가 Terminating에 멈추면 NamespaceFinalizersRemaining 조건 메시지로 범인을 찾고, 담당 컨트롤러를 살리는 것이 먼저이며 강제 제거는 외부 자원 누수를 각오해야 합니다."
  ],
  [
   "작업 큐와 지수 백오프는 컨트롤러 안정성에 어떻게 기여하나?",
   "작업 큐는 같은 키를 중복 제거(dedupe)하고 한 키를 한 워커만 처리하게 해 경합을 없앱니다. 실패 시 AddRateLimited로 재큐잉하며 client-go 기본 제한기는 항목별 5ms×2^n(최대 1000초) 지수 백오프와 전체 토큰 버킷(10 qps, burst 100) 중 큰 지연을 씁니다. 성공 시 Forget으로 실패 횟수를 초기화합니다."
  ]
 ],
 "notes": "## 1. 개념\n- 컨트롤러는 원하는 상태(spec)와 현재 상태의 차이를 줄이는 무한 루프입니다. Deployment·엔드포인트·네임스페이스 삭제·GC가 모두 이 패턴이고, CRD+컨트롤러(오퍼레이터)로 같은 방식의 확장이 가능합니다.\n\n## 2. 구성과 원리\n~~~text\n informer(watch) ─이벤트→ 핸들러 ─키→ 작업 큐(dedupe·rate limit) ─→ 워커 N개\n     ↑ 캐시 읽기                                           │ Reconcile(key)\n     └──────── API 서버 ←── create/update/delete·status ←──┘ 실패 → AddRateLimited\n~~~\n| 구분 | 엣지 트리거 | 레벨 트리거(쿠버네티스) |\n|---|---|---|\n| 입력 | 변화 이벤트 자체 | 현재 상태 전체 |\n| 이벤트 유실 | 영구 불일치 | 다음 조정·resync에서 복구 |\n| 재시작 | 이벤트 재생 필요 | 캐시 재구축 후 그냥 비교 |\n| 구현 요구 | 순서·정확히 한 번 | 멱등성 |\n- kube-controller-manager(v1.37): 워크로드(deployment·replicaset·statefulset·daemonset·job·cronjob)·endpointslice·namespace·garbage-collector·node-lifecycle·resourcequota·PV binder·HPA·disruption·taint-eviction·resourceclaim 등, bootstrap-signer·token-cleaner·selinux-warning은 기본 꺼짐. Lease 리더 선출로 하나만 활성, GC 워커 기본 20, --kube-api-qps 20·burst 30.\n- 삭제 생명주기: delete → deletionTimestamp(파이널라이저 있으면 객체 유지) → 정리 후 파이널라이저 제거 → 실제 삭제 → GC가 자식 정리.\n\n## 3. 실행 예시\n① 소유 사슬·드리프트 복구·orphan·foreground.\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID create deploy web --image=nginx:1.29-alpine --dry-run=client -o json -- sleep 3600 | jq '.spec.template.spec.terminationGracePeriodSeconds=0' | kubectl apply -f - >/dev/null\nkubectl -n $TID rollout status deploy web --timeout=180s >/dev/null\nRS=$(kubectl -n $TID get rs -l app=web -o jsonpath='{.items[0].metadata.name}')\nPOD=$(kubectl -n $TID get pod -l app=web -o name | head -1)\nkubectl -n $TID get $POD -o json | jq -c '.metadata.ownerReferences[0]|[.kind,.controller,.blockOwnerDeletion]'   # → [\"ReplicaSet\",true,true]\nU1=$(kubectl -n $TID get rs $RS -o jsonpath='{.metadata.uid}')\nkubectl -n $TID delete rs $RS --wait=true >/dev/null      # 드리프트\nfor i in $(seq 30); do U2=$(kubectl -n $TID get rs $RS -o jsonpath='{.metadata.uid}' 2>/dev/null || true); [ -n \"$U2\" ] && [ \"$U2\" != \"$U1\" ] && break; sleep 1; done\n[ -n \"$U2\" ] && [ \"$U2\" != \"$U1\" ] && echo \"같은 이름 RS 재생성(새 UID)\"   # → 같은 이름 RS 재생성(새 UID)\nkubectl -n $TID delete deploy web --cascade=orphan >/dev/null\nkubectl -n $TID get rs $RS -o jsonpath='orphan 후 RS 남음, ownerReferences=[{.metadata.ownerReferences}]{\"\\n\"}'   # → orphan 후 RS 남음, ownerReferences=[]\nkubectl -n $TID wait --for=condition=Ready pod -l app=web --timeout=180s >/dev/null\nfor p in $(kubectl -n $TID get pod -o json | jq -r --arg u \"$U2\" '.items[]|select(.metadata.ownerReferences[0].uid==$u)|.metadata.name'); do\n  kubectl -n $TID patch pod $p --type=merge -p '{\"metadata\":{\"finalizers\":[\"demo.example.com/hold\"]}}' >/dev/null; done\nkubectl -n $TID delete rs $RS --cascade=foreground --wait=false >/dev/null\nsleep 2\nkubectl -n $TID get rs $RS -o json | jq -r '\"foreground 중: finalizers=\\(.metadata.finalizers) 삭제표시=\\(.metadata.deletionTimestamp != null)\"'\n# → foreground 중: finalizers=[\"foregroundDeletion\"] 삭제표시=true\nfor p in $(kubectl -n $TID get pod -o name); do kubectl -n $TID patch $p --type=json -p '[{\"op\":\"remove\",\"path\":\"/metadata/finalizers\"}]' >/dev/null 2>&1 || true; done\nkubectl -n $TID wait --for=delete rs/$RS --timeout=120s >/dev/null && echo RS삭제   # → RS삭제\n~~~\n② 파이널라이저로 멈춘 삭제와 Terminating 네임스페이스.\n~~~sh\nNS=$TID-stuck\nkubectl create ns $NS >/dev/null && kubectl label ns $NS cornell-topic=$TID >/dev/null\nkubectl -n $NS create cm lock --from-literal=k=v >/dev/null\nkubectl -n $NS patch cm lock --type=merge -p '{\"metadata\":{\"finalizers\":[\"demo.example.com/cleanup\"]}}' >/dev/null\nkubectl -n $NS delete cm lock --wait=false >/dev/null\nkubectl -n $NS get cm lock -o jsonpath='삭제 후에도 존재: {.metadata.finalizers}{\"\\n\"}'   # → 삭제 후에도 존재: [\"demo.example.com/cleanup\"]\nif kubectl -n $NS patch cm lock --type=json -p '[{\"op\":\"add\",\"path\":\"/metadata/finalizers/-\",\"value\":\"demo.example.com/more\"}]' 2>err.txt >/dev/null; then echo 추가됨; else grep -o 'no new finalizers can be added if the object is being deleted' err.txt; fi\n# → no new finalizers can be added if the object is being deleted\nkubectl delete ns $NS --wait=false >/dev/null\nfor i in $(seq 30); do r=$(kubectl get ns $NS -o jsonpath='{.status.conditions[?(@.type==\"NamespaceFinalizersRemaining\")].status}'); [ \"$r\" = \"True\" ] && break; sleep 1; done\nkubectl get ns $NS -o jsonpath='{.status.phase}{\"\\n\"}'          # → Terminating\nkubectl get ns $NS -o json | jq -r '.status.conditions[]|select(.type==\"NamespaceFinalizersRemaining\")|.message'\n# → Some content in the namespace has finalizers remaining: demo.example.com/cleanup in 1 resource instances\nkubectl -n $NS patch cm lock --type=json -p '[{\"op\":\"remove\",\"path\":\"/metadata/finalizers\"}]' >/dev/null\nkubectl wait --for=delete ns/$NS --timeout=120s >/dev/null && echo \"파이널라이저 제거 → 네임스페이스 삭제\"   # → 파이널라이저 제거 → 네임스페이스 삭제\n~~~\n③ 최소 조정기: 부모 ConfigMap의 replicas만큼 자식을 맞춥니다.\n~~~python\n# file: reconciler.py\nimport json, os, subprocess, time\nNS = os.environ['TID']\ndef k(*a, inp=None):\n    r = subprocess.run(['kubectl', '-n', NS, *a], input=inp, capture_output=True, text=True)\n    if r.returncode: raise RuntimeError(r.stderr.strip())\n    return r.stdout\ndef children():\n    items = json.loads(k('get', 'cm', '-l', 'owner=desired', '-o', 'json'))['items']\n    return sorted(i['metadata']['name'] for i in items if not i['metadata'].get('deletionTimestamp'))\ndef reconcile():                               # 관찰 → 비교 → 행동 (레벨 트리거, 멱등)\n    p = json.loads(k('get', 'cm', 'desired', '-o', 'json'))\n    want, have = {f'child-{i}' for i in range(int(p['data']['replicas']))}, set(children())\n    ref = dict(apiVersion='v1', kind='ConfigMap', name='desired', uid=p['metadata']['uid'], controller=True, blockOwnerDeletion=True)\n    for n in sorted(want - have):\n        obj = dict(apiVersion='v1', kind='ConfigMap', metadata=dict(name=n, labels={'owner': 'desired'}, ownerReferences=[ref]))\n        k('apply', '--server-side', '--field-manager=mini-ctrl', '-f', '-', inp=json.dumps(obj))\n    for n in sorted(have - want):\n        k('delete', 'cm', n)\n    return f'+{len(want - have)} -{len(have - want)} → {children()}'\nbackoff = lambda n: min(0.005 * 2 ** n, 1000.0)   # client-go 항목별 지수 백오프\nk('create', 'cm', 'desired', '--from-literal=replicas=3')\nprint('1차', reconcile()); print('2차', reconcile())\nk('delete', 'cm', 'child-1'); print('드리프트 후', reconcile())\nk('patch', 'cm', 'desired', '-p', '{\"data\":{\"replicas\":\"1\"}}'); print('replicas=1', reconcile())\nprint('재시도 간격(s):', [backoff(n) for n in (0, 1, 5, 10, 20)])\nk('delete', 'cm', 'desired')\nfor _ in range(30):\n    if children(): time.sleep(1)\nprint('부모 삭제 후 자식(GC):', children())\n~~~\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\npython3 reconciler.py\n# → 1차 +3 -0 → ['child-0', 'child-1', 'child-2']\n# → 2차 +0 -0 → ['child-0', 'child-1', 'child-2']\n# → 드리프트 후 +1 -0 → ['child-0', 'child-1', 'child-2']\n# → replicas=1 +0 -2 → ['child-0']\n# → 재시도 간격(s): [0.005, 0.01, 0.16, 5.12, 1000.0]\n# → 부모 삭제 후 자식(GC): []\n~~~\n\n## 4. 실무 연결·최신 동향\n- 장애 사례: 오퍼레이터를 먼저 지우면 CR 파이널라이저를 지울 주체가 없어 네임스페이스가 영원히 Terminating → 삭제 순서(CR → 오퍼레이터) 고정. 두 컨트롤러가 같은 필드를 되돌리는 핑퐁은 SSA 소유 분리로 막습니다.\n- 대규모: 캐시 대신 매번 GET하는 컨트롤러는 APF 레벨을 포화시킵니다. 캐시 읽기·dedupe·status 갱신 최소화가 기본기이며, v1.37에는 오래된 캐시로 잘못 행동하지 않게 하는 StaleControllerConsistency* 게이트(BETA)가 켜져 있습니다.\n- 네임스페이스 삭제는 파드 먼저, NetworkPolicy 같은 보호 자원은 나중에 지웁니다(KEP-5080, v1.34 GA).\n> 기술사 포인트: \"관찰·비교·행동 + 레벨 트리거 + 멱등\"을 원리로, ownerReferences·삭제 전파 3종·파이널라이저를 생명주기 그림으로 그리면 오퍼레이터 문제까지 덮습니다.",
 "sum": "컨트롤러는 informer 캐시로 현재 상태를 관찰하고 원하는 상태와 비교해 API 호출로 차이를 줄이는 레벨 트리거·멱등 루프이며, 작업 큐의 중복 제거와 지수 백오프로 안정성을 얻습니다. ownerReferences와 가비지 컬렉터가 background·foreground·orphan 전파로 자식을 정리하고, 파이널라이저는 외부 정리가 끝날 때까지 삭제를 멈춥니다. 삭제 순서와 필드 소유 분리가 실무 장애를 좌우합니다.",
 "essay": {
  "q": "쿠버네티스 컨트롤러 패턴에 대하여 다음을 설명하시오. 가. 조정 루프의 구조와 레벨 트리거 방식의 장점 나. ownerReferences 기반 가비지 컬렉션과 삭제 전파 정책(background·foreground·orphan) 다. 파이널라이저로 인한 삭제 지연 장애의 원인과 예방 대책",
  "intro": "쿠버네티스는 선언된 원하는 상태로 현재 상태를 끊임없이 수렴시키는 컨트롤러들의 집합이며, 그 설계 원리가 자가 치유와 확장성의 근거다.",
  "body": [
   "조정 루프: informer 관찰 → 비교 → 행동 → status, 작업 큐 dedupe·지수 백오프·리더 선출",
   "레벨 트리거 vs 엣지 트리거: 이벤트 유실·재시작·드리프트에도 수렴, 멱등성 요구",
   "ownerReferences(controller·blockOwnerDeletion)와 GC, background·foreground(foregroundDeletion)·orphan 비교",
   "파이널라이저: deletionTimestamp·새 파이널라이저 추가 불가·NamespaceFinalizersRemaining, 삭제 순서와 강제 제거 위험"
  ],
  "concl": "모든 확장 컨트롤러를 멱등·레벨 트리거로 설계하고 파이널라이저의 소유자와 삭제 순서를 운영 표준으로 관리해야 자가 치유가 장애 증폭기로 바뀌지 않는다고 본다.",
  "kw": [
   "조정 루프",
   "레벨 트리거",
   "멱등",
   "작업 큐",
   "ownerReferences",
   "가비지 컬렉션",
   "foreground",
   "orphan",
   "파이널라이저"
  ]
 },
 "rel": [
  "ar-api-machinery",
  "ar-crd-operators",
  "ar-workloads"
 ]
}
);
