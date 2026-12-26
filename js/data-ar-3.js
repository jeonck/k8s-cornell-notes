/* 쿠버네티스 코넬 노트 데이터 (ar3) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "ar-crd-operators",
 "s": "ar",
 "area": "API 기계장치·확장",
 "title": "CRD와 오퍼레이터 패턴",
 "kw": [
  "CustomResourceDefinition",
  "OpenAPI v3 스키마",
  "x-kubernetes-validations(CEL)",
  "status 서브리소스",
  "변환 웹훅",
  "controller-runtime",
  "오퍼레이터 성숙도 모델",
  "ownerReferences"
 ],
 "cues": [
  [
   "CRD를 만들면 kube-apiserver 안에서 무엇이 생기고, 내장 리소스와 무엇이 같고 다른가?",
   "apiextensions-apiserver가 새 그룹·버전·리소스의 REST 엔드포인트를 동적으로 열고 etcd /registry/<그룹>/<리소스> 아래 JSON으로 저장한다. 인증·인가·어드미션·watch·SSA·RBAC은 내장 리소스와 똑같이 적용된다. 다른 점은 스키마 기반 검증·기본값·가지치기(pruning)만 있고 비즈니스 로직은 없다는 것 — 동작은 별도 컨트롤러(오퍼레이터)가 만든다."
  ],
  [
   "x-kubernetes-validations(CEL) 규칙의 장점과 전환 규칙(transition rule)은 무엇인가?",
   "① 웹훅 없이 API 서버 안에서 필드 간 관계(replicas ≤ maxReplicas)를 검증해 지연·가용성 위험이 없다. ② oldSelf를 쓰면 전환 규칙이 되어 업데이트 때만 평가되며 불변 필드·단조 증가를 강제한다. ③ 비용 추정 한도가 있어 무거운 식은 CRD 생성 시점에 거부된다. CRD CEL 검증은 v1.29 GA, 검증 래칫(ratcheting)은 v1.33 GA."
  ],
  [
   "status 서브리소스를 켜면 무엇이 달라지나?",
   "① 본 엔드포인트로 보낸 status 변경은 무시되고 /status로만 바뀐다(실행에서 patched (no change)). ② /status 쓰기는 spec을 무시한다. ③ metadata.generation은 spec 변경 때만 증가하므로 컨트롤러가 status.observedGeneration과 비교해 반영 여부를 알린다. ④ RBAC으로 사용자(spec)와 컨트롤러(status) 권한을 나눌 수 있다."
  ],
  [
   "CRD 버전을 v1alpha1→v1로 올릴 때의 절차와 위험은?",
   "① 두 버전을 served로 두고 storage는 하나만 true. ② 스키마가 다르면 변환 웹훅(conversion.strategy: Webhook)이 필요하고, 웹훅 장애 시 해당 CR의 읽기·쓰기 전체가 실패한다. ③ status.storedVersions에 옛 버전이 남아 있으면 그 버전을 삭제할 수 없으므로 저장 버전 마이그레이션(모든 객체 재기록) 후 storedVersions를 정리한다."
  ],
  [
   "오퍼레이터 패턴의 정의와 성숙도 모델 5단계는?",
   "도메인 운영 지식(설치·업그레이드·백업·장애 조치)을 CRD(선언)와 컨트롤러(조정 루프)로 코드화한 것. Operator SDK 성숙도: ① Basic Install ② Seamless Upgrades ③ Full Lifecycle(백업·복구) ④ Deep Insights(메트릭·알림) ⑤ Auto Pilot(자동 스케일·튜닝·이상 복구)."
  ],
  [
   "CRD 운영에서 가장 위험한 실수 세 가지는?",
   "① CRD 삭제 = 모든 네임스페이스의 CR 일괄 삭제(실행으로 확인) — 헬름 차트에서 CRD를 템플릿으로 관리하다 uninstall로 지우는 사고. ② 저장 버전·변환 웹훅을 정리하지 않은 업그레이드. ③ 파이널라이저를 단 CR을 남긴 채 오퍼레이터를 먼저 지워 네임스페이스 삭제가 Terminating에 멈춤."
  ]
 ],
 "notes": "## 1. 개념\n- CRD는 API 서버에 새 리소스 타입을 등록한다. REST 경로·discovery·RBAC·watch는 즉시 생기지만 \"동작\"은 그 리소스를 워치하는 컨트롤러가 만든다.\n- 오퍼레이터 = CRD(원하는 상태) + 컨트롤러(조정 루프) + 운영 지식. Day-2(업그레이드·백업·장애 조치)를 자동화한다.\n\n## 2. 구성과 원리\n- 흐름: CR → kube-apiserver(apiextensions) 스키마·가지치기·CEL → etcd → informer → 작업 큐 → Reconcile(관찰 → 비교 → 행동) → 하위 객체·status.\n\n| 요소 | 역할 | 실무 함정 |\n|---|---|---|\n| openAPIV3Schema | 구조적 스키마, 알 수 없는 필드 가지치기 | preserve-unknown-fields 남용 |\n| x-kubernetes-validations | CEL 필드 간 규칙, oldSelf 전환 규칙 | 비용 한도 초과 시 CRD 거부 |\n| subresources.status·scale | status 분리, HPA 연동 | status를 spec처럼 쓰는 설계 |\n| printer columns·selectableFields | 표시 열, 필드 셀렉터(최대 8개) | 셀렉터 남용 |\n| versions·conversion | served·storage, 변환 웹훅 | storedVersions 정리 누락 |\n\n- 버전: 저장 버전은 하나. 변환 None은 apiVersion만 바꾸고 Webhook은 외부 서비스가 변환 — 죽으면 CR 읽기까지 실패하므로 어드미션 웹훅보다 높은 가용성이 필요하다.\n- 도구: kubebuilder·Operator SDK = controller-runtime(Manager, 공유 informer 캐시, rate-limited 작업 큐, Reconcile) + 마커(+kubebuilder:validation:XValidation)로 CRD 생성.\n\n## 3. 실행 — CEL 검증, status 서브리소스, CRD 삭제\n~~~yaml\n# file: crd.yaml\napiVersion: apiextensions.k8s.io/v1\nkind: CustomResourceDefinition\nmetadata: {name: widgets.ar-crd-operators.example.com}\nspec:\n  group: ar-crd-operators.example.com\n  scope: Namespaced\n  names: {plural: widgets, kind: Widget, shortNames: [wg]}\n  versions:\n  - name: v1\n    served: true\n    storage: true\n    subresources: {status: {}}\n    selectableFields: [{jsonPath: .spec.color}]\n    additionalPrinterColumns:\n    - {name: Color, type: string, jsonPath: .spec.color}\n    - {name: Phase, type: string, jsonPath: .status.phase}\n    schema:\n      openAPIV3Schema:\n        type: object\n        properties:\n          spec:\n            type: object\n            required: [color, replicas, maxReplicas]\n            x-kubernetes-validations:\n            - {rule: \"self.replicas <= self.maxReplicas\", message: \"replicas must be <= maxReplicas\", fieldPath: .replicas}\n            - {rule: \"self.color == oldSelf.color\", message: \"color is immutable\", reason: FieldValueForbidden}\n            properties:\n              color: {type: string, enum: [red, green, blue]}\n              replicas: {type: integer, minimum: 0}\n              maxReplicas: {type: integer, maximum: 10}\n          status:\n            type: object\n            properties: {phase: {type: string}, observedGeneration: {type: integer}}\n~~~\n\n~~~sh\nk() { kubectl -n $TID \"$@\"; }\nmk() { printf 'apiVersion: %s.example.com/v1\\nkind: Widget\\nmetadata: {name: %s}\\nspec: %s\\n' $TID $1 \"$2\" | k apply -f - 2>&1 || true; }\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl apply -f crd.yaml >/dev/null && kubectl wait --for=condition=Established crd/widgets.$TID.example.com >/dev/null\nmk w1 '{color: blue, replicas: 2, maxReplicas: 5}'     # → widget.ar-crd-operators.example.com/w1 created\nmk w2 '{color: purple, replicas: 7, maxReplicas: 5}' | grep -oE 'Unsupported value: \"purple\"|rules were not checked'\n# → Unsupported value: \"purple\"\n# → rules were not checked\nmk w2 '{color: red, replicas: 7, maxReplicas: 5}' | grep -o 'Invalid value: .*'    # → Invalid value: replicas must be <= maxReplicas\nk patch wg w1 --type=merge -p '{\"spec\":{\"color\":\"red\"}}' 2>&1 | grep -o 'Forbidden: .*' || true    # → Forbidden: color is immutable\nk patch wg w1 --type=merge -p '{\"status\":{\"phase\":\"Hacked\"}}'    # → widget.ar-crd-operators.example.com/w1 patched (no change)\nk patch wg w1 --subresource=status --type=merge -p '{\"status\":{\"phase\":\"Ready\",\"observedGeneration\":1}}' >/dev/null\nk patch wg w1 --type=merge -p '{\"spec\":{\"replicas\":3}}' >/dev/null\nk get wg w1 -o jsonpath='{.status.phase} gen={.metadata.generation} obs={.status.observedGeneration}{\"\\n\"}'   # → Ready gen=2 obs=1\nmk w3 '{color: green, replicas: 1, maxReplicas: 1}' >/dev/null\nk get wg --field-selector spec.color=green    # 필드 셀렉터 + printer columns\n# → NAME   COLOR   PHASE\n# → w3     green\nkubectl delete crd widgets.$TID.example.com >/dev/null\nfor i in $(seq 30); do kubectl get --raw /apis/$TID.example.com/v1 >/dev/null 2>&1 || { echo \"API 소멸\"; break; }; sleep 1; done   # → API 소멸\n~~~\n- enum 오류가 있으면 CEL은 평가되지 않는다. 본 엔드포인트의 status 변경은 무시되고, spec 변경만 generation을 올려 observed와의 차이가 \"미반영\"을 알린다. CRD 삭제와 함께 CR도 사라졌다.\n\n## 4. 실행 — python 오퍼레이터: Widget → ConfigMap 조정\n~~~python\n# file: operator.py\nimport json, os, subprocess, sys\nNS = os.environ['TID']\n\ndef k(*a, inp=None):\n    r = subprocess.run(['kubectl', '-n', NS, *a], input=inp, capture_output=True, text=True)\n    return r.stdout if r.returncode == 0 else sys.exit(r.stderr)\n\ndef reconcile(w):                       # 관찰 → 비교 → 행동 (레벨 트리거, 멱등)\n    m, gen, n = w['metadata'], w['metadata']['generation'], w['metadata']['name']\n    want = {'apiVersion': 'v1', 'kind': 'ConfigMap', 'metadata': {'name': n + '-config', 'ownerReferences': [\n            {'apiVersion': NS + '.example.com/v1', 'kind': 'Widget', 'name': n, 'uid': m['uid'], 'controller': True}]},\n            'data': {'color': w['spec']['color'], 'replicas': str(w['spec']['replicas'])}}\n    cur = json.loads(k('get', 'cm', n + '-config', '-o', 'json', '--ignore-not-found') or 'null')\n    act = '생성' if cur is None else ('수정' if cur.get('data') != want['data'] else '변경 없음')\n    if act != '변경 없음':\n        k('apply', '--server-side', '--force-conflicts', '--field-manager=widget-operator', '-f', '-', inp=json.dumps(want))\n    if w.get('status', {}).get('observedGeneration') != gen:\n        k('patch', 'widget', n, '--subresource=status', '--type=merge',\n          '-p', json.dumps({'status': {'phase': 'Ready', 'observedGeneration': gen}}))\n    print(f'{n}: ConfigMap {act}, observedGeneration={gen}')\n\nfor w in json.loads(k('get', 'widgets', '-o', 'json'))['items']:\n    reconcile(w)\n~~~\n\n~~~sh\nk() { kubectl -n $TID \"$@\"; }\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl apply -f crd.yaml >/dev/null && kubectl wait --for=condition=Established crd/widgets.$TID.example.com >/dev/null\nprintf 'apiVersion: %s.example.com/v1\\nkind: Widget\\nmetadata: {name: w1}\\nspec: {color: blue, replicas: 2, maxReplicas: 5}\\n' $TID | k create -f - >/dev/null\npython3 -I operator.py      # → w1: ConfigMap 생성, observedGeneration=1\npython3 -I operator.py      # → w1: ConfigMap 변경 없음, observedGeneration=1\nk patch cm w1-config --type=merge -p '{\"data\":{\"color\":\"hacked\"}}' >/dev/null    # 드리프트\npython3 -I operator.py      # → w1: ConfigMap 수정, observedGeneration=1\nk patch wg w1 --type=merge -p '{\"spec\":{\"replicas\":4}}' >/dev/null\npython3 -I operator.py      # → w1: ConfigMap 수정, observedGeneration=2\nk get cm w1-config -o jsonpath='{.data.color}/{.data.replicas} owner={.metadata.ownerReferences[0].kind}{\"\\n\"}'   # → blue/4 owner=Widget\nk delete wg w1 >/dev/null\nfor i in $(seq 30); do k get cm w1-config >/dev/null 2>&1 || { echo \"w1-config: 가비지 컬렉터가 삭제\"; break; }; sleep 1; done   # → w1-config: 가비지 컬렉터가 삭제\nkubectl delete crd widgets.$TID.example.com >/dev/null\n~~~\n- 이벤트를 놓쳐도 다음 실행이 현재 상태 전체를 보고 수렴한다(레벨 트리거). 실제로는 informer 이벤트·재동기화마다 호출하고 실패 시 지수 백오프로 재큐잉한다.\n\n## 5. 실무 연결·최신 동향\n- 장애 사례: 헬름 templates에 둔 CRD가 uninstall로 삭제되어 전 클러스터 CR 소실 → crds 디렉터리·별도 릴리스, delete 권한 차단. 변환 웹훅 인증서 만료로 CR 읽기 전면 실패.\n- 대규모: CR 수십만 개는 etcd 용량과 LIST 비용을 키운다.\n- 동향: 검증 래칫 v1.33 GA(손대지 않은 기존 무효 필드는 업데이트를 막지 않음), CR selectableFields v1.32 GA(apiextensions 소스의 기능 게이트 이력으로 확인). 저장 버전 마이그레이션은 이 클러스터에서 storagemigration.k8s.io/v1 내장 API.\n\n> 기술사 포인트: \"CRD = 선언(스키마), 오퍼레이터 = 행동(조정 루프)\"으로 정의하고, 검증 위치(스키마 → CEL → 웹훅)와 CRD 수명주기 위험(삭제·버전 변환)을 표로 대비한다.\n",
 "sum": "CRD는 API 서버에 스키마·CEL 검증·status 서브리소스를 갖춘 새 리소스를 등록할 뿐이고, 동작은 그것을 워치해 하위 객체와 status를 조정하는 오퍼레이터가 만든다. 운영의 핵심 위험은 CRD 삭제 시 CR 일괄 삭제, 저장 버전·변환 웹훅 관리, 파이널라이저 고아화다.",
 "essay": {
  "q": "쿠버네티스 확장 수단으로서 CRD와 오퍼레이터 패턴에 대하여 다음을 설명하시오. 가. CRD의 구성(스키마·CEL 검증·서브리소스·버전 변환)과 API 서버 처리 흐름 나. 조정 루프 기반 오퍼레이터의 동작 원리와 성숙도 모델 다. CRD·오퍼레이터 운영 시 위험과 대응 방안",
  "intro": "쿠버네티스를 \"API로 확장 가능한 플랫폼\"으로 만드는 핵심이 CRD(선언)와 오퍼레이터(행동)의 결합임을 제시.",
  "body": [
   "CRD 구성: openAPIV3Schema·가지치기, x-kubernetes-validations(CEL·oldSelf 전환 규칙), status·scale 서브리소스, printer columns·selectableFields, served/storage 버전과 변환 웹훅",
   "처리 흐름: 인증·인가 → 어드미션 → 스키마 검증·CEL → etcd 저장 → informer watch → 작업 큐 → Reconcile → 하위 객체 SSA·status·observedGeneration",
   "오퍼레이터 원리: 레벨 트리거·멱등, ownerReferences·GC, 파이널라이저로 외부 자원 정리, controller-runtime·kubebuilder, 성숙도 5단계",
   "위험과 대응: CRD 삭제 보호(RBAC·crds 디렉터리), storedVersions 마이그레이션, 변환 웹훅 HA·인증서 관리, 파이널라이저 고아화, CR 수와 etcd 용량"
  ],
  "concl": "검증은 가능한 한 API 서버 안(스키마·CEL)으로 당기고, 오퍼레이터는 멱등 조정과 관측성(status·조건)을 갖춘 \"운영 지식의 코드화\"로 설계해야 한다는 견해.",
  "kw": [
   "CustomResourceDefinition",
   "CEL",
   "oldSelf",
   "status 서브리소스",
   "observedGeneration",
   "변환 웹훅",
   "storedVersions",
   "조정 루프",
   "성숙도 모델"
  ]
 },
 "rel": [
  "ar-api-machinery",
  "ar-controllers",
  "ar-api-extension"
 ]
},
{
 "id": "ar-api-extension",
 "s": "ar",
 "area": "API 기계장치·확장",
 "title": "API 확장 방식 비교: 웹훅·정책·애그리게이션",
 "kw": [
  "ValidatingAdmissionPolicy",
  "MutatingAdmissionPolicy",
  "어드미션 웹훅",
  "failurePolicy",
  "matchConditions",
  "paramKind",
  "APIService(애그리게이션)",
  "정적 매니페스트 정책"
 ],
 "cues": [
  [
   "API 확장 4가지(CRD·어드미션 웹훅·어드미션 정책·API 애그리게이션)를 한 줄씩 구분하면?",
   "① CRD: 새 리소스 타입, 저장은 kube-apiserver·etcd. ② 어드미션 웹훅: 모든 요청을 외부 HTTPS 서비스로 보내 변경·검증(임의 로직, 외부 의존). ③ VAP·MAP: API 서버 안 CEL로 검증·변경(외부 의존 없음). ④ 애그리게이션(APIService): 특정 그룹·버전 경로 전체를 별도 API 서버로 프록시(metrics.k8s.io처럼 etcd 외 저장·계산)."
  ],
  [
   "어드미션 순서에서 MAP·VAP·웹훅은 어디에 놓이며, 실행에서 무엇으로 확인했나?",
   "인증 → 인가 → mutating 어드미션(내장 플러그인, MutatingAdmissionPolicy, mutating 웹훅) → 스키마 검증 → validating 어드미션(VAP, validating 웹훅) → etcd. 실행에서 team 레이블 없는 Deployment가 MAP로 team=pay를 주입받은 뒤 VAP를 통과해, 변경이 검증보다 먼저임을 확인했다."
  ],
  [
   "웹훅 failurePolicy Fail/Ignore의 트레이드오프와 웹훅이 클러스터를 멈추는 전형적 시나리오는?",
   "Fail은 보안상 안전하지만 웹훅 서비스가 없거나 느리면 매칭 요청이 전부 InternalError로 거부된다(실행: service not found). Ignore는 가용성은 좋지만 정책이 조용히 우회된다. 전형적 사고: 웹훅 파드가 자기 자신이 막는 네임스페이스에서 재시작 불가 → 교착, 노드·kube-system까지 매칭해 컨트롤 플레인 복구 불가. 대책: namespaceSelector·matchConditions로 범위 축소, timeoutSeconds 짧게(기본 10초, 1~30), 웹훅 HA·PDB, kube-system 제외."
  ],
  [
   "VAP의 paramKind·paramRef·validationActions는 각각 무엇을 위한 것인가?",
   "paramKind는 정책 로직과 값(허용 팀 목록·최대 replicas)을 분리해 ConfigMap이나 CRD를 매개변수로 쓰게 한다. 바인딩의 paramRef가 어떤 객체를 쓸지 고르고 parameterNotFoundAction으로 없을 때 Deny/Allow를 정한다. validationActions는 Deny·Warn(HTTP 299 경고)·Audit(감사 주석)의 조합으로, Warn·Audit로 먼저 관찰한 뒤 Deny로 올리는 점진적 도입을 가능하게 한다."
  ],
  [
   "MutatingAdmissionPolicy의 두 패치 방식과 이 클러스터에서의 상태는?",
   "ApplyConfiguration(SSA 병합 의미론으로 부분 객체를 CEL로 기술)과 JSONPatch(op·path·value 목록). reinvocationPolicy Never/IfNeeded로 재호출을 제어한다. 기능 게이트 이력은 v1.32 알파, v1.34 베타(기본 꺼짐), v1.36 GA이며 이 클러스터는 admissionregistration.k8s.io/v1로 제공되고 게이트 stage가 GA로 보인다."
  ],
  [
   "API 애그리게이션 계층을 쓸 때의 운영 위험은?",
   "APIService가 Available=False가 되면 discovery가 부분 실패해 kubectl api-resources가 오류를 내고, 네임스페이스 컨트롤러가 삭제할 리소스 목록을 못 만들어 네임스페이스가 Terminating에 멈추며 GC도 영향을 받는다. metrics-server 장애가 HPA·kubectl top만이 아니라 클러스터 정리 작업까지 막는 이유다."
  ]
 ],
 "notes": "## 1. 개념\n- API 확장 = \"새 타입 추가\"(CRD·애그리게이션) + \"요청 가로채기\"(웹훅·어드미션 정책). 선택 기준은 표현력과 **외부 의존이 만드는 가용성 위험**이다.\n\n## 2. 구성과 원리\n- 순서: 인증 → 인가 → mutating(내장 → MAP → 웹훅) → 스키마 검증 → validating(VAP → 웹훅) → etcd. /apis/그룹/버전은 kube-aggregator가 Local 또는 APIService.spec.service로 프록시한다.\n\n| 구분 | VAP·MAP | 어드미션 웹훅 | API 애그리게이션 | CRD |\n|---|---|---|---|---|\n| 실행 위치 | API 서버 안 CEL | 외부 HTTPS 서비스 | 별도 API 서버 | apiextensions |\n| 지연 | 매우 작음 | 네트워크 왕복, 타임아웃 기본 10초(1~30) | 요청 전체 프록시 | 내장과 같음 |\n| 장애 영향 | 식 오류만(failurePolicy) | 다운 시 매칭 요청 전부 | discovery·네임스페이스 삭제·GC | 변환 웹훅 쓸 때만 |\n| 표현력 | CEL(비용 한도) | 임의 코드·외부 조회 | 임의 저장·계산 | 스키마+CEL |\n| 대표 | 레이블 강제·기본값 | Gatekeeper·Kyverno·사이드카 주입 | metrics.k8s.io | 오퍼레이터 API |\n\n- 필터: rules → namespaceSelector·objectSelector → **matchConditions**(CEL 최대 64개, false면 건너뜀, 오류면 failurePolicy).\n- VAP는 v1.30 GA(공식 블로그). MAP는 v1.32 알파 → v1.34 베타(기본 꺼짐) → v1.36 GA(공식 문서·apiserver 기능 게이트 이력).\n- 정적 매니페스트 정책(v1.36 알파, 이 클러스터 v1.37 베타·켜짐): staticManifestsDir에서 시작 시 읽고 이름은 .static.k8s.io로 끝나며 API로 지울 수 없다.\n\n## 3. 실행 — VAP: 매개변수·거부 이유·Warn\n~~~yaml\n# file: vap.yaml\napiVersion: admissionregistration.k8s.io/v1\nkind: ValidatingAdmissionPolicy\nmetadata: {name: ar-api-extension-require-team}\nspec:\n  failurePolicy: Fail\n  paramKind: {apiVersion: v1, kind: ConfigMap}\n  matchConstraints:\n    resourceRules: [{apiGroups: [apps], apiVersions: [v1], operations: [CREATE, UPDATE], resources: [deployments]}]\n  variables:\n  - {name: team, expression: \"object.metadata.?labels.team.orValue('')\"}\n  validations:\n  - {expression: \"variables.team != ''\", message: \"label 'team' is required\", reason: Forbidden}\n  - expression: \"variables.team == '' || variables.team in params.data.allowed.split(',')\"\n    messageExpression: \"'team ' + variables.team + ' is not in ' + params.data.allowed\"\n---\napiVersion: admissionregistration.k8s.io/v1\nkind: ValidatingAdmissionPolicyBinding\nmetadata: {name: ar-api-extension-require-team}\nspec:\n  policyName: ar-api-extension-require-team\n  validationActions: [Deny]\n  paramRef: {name: team-policy, parameterNotFoundAction: Deny}\n  matchResources: {namespaceSelector: {matchLabels: {cornell-topic: ar-api-extension}}}\n~~~\n\n~~~sh\nk() { kubectl -n $TID \"$@\"; }\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nk create configmap team-policy --from-literal=allowed=pay,search >/dev/null\nkubectl apply -f vap.yaml >/dev/null\ntry() { k create deployment web --image=nginx:1.29-alpine --dry-run=client -o yaml | kubectl label --local -f - $1 -o yaml | k apply --dry-run=server -f - 2>&1 || true; }\nfor i in $(seq 30); do out=$(try x=y); echo \"$out\" | grep -q denied && break; sleep 1; done    # 전파 대기\necho \"$out\" | grep -o 'is forbidden.*'\n# → is forbidden: ValidatingAdmissionPolicy 'ar-api-extension-require-team' with binding 'ar-api-extension-require-team' denied request: label 'team' is required\ntry team=ads | grep -oE 'is invalid|denied request: .*'\n# → is invalid\n# → denied request: team ads is not in pay,search\ntry team=pay      # → deployment.apps/web created (server dry run)\nkubectl patch validatingadmissionpolicybinding $TID-require-team --type=merge -p '{\"spec\":{\"validationActions\":[\"Warn\",\"Audit\"]}}' >/dev/null\nfor i in $(seq 30); do out=$(try x=y); echo \"$out\" | grep -q '^Warning' && break; sleep 1; done\necho \"$out\"\n# → Warning: Validation failed for ValidatingAdmissionPolicy 'ar-api-extension-require-team' with binding 'ar-api-extension-require-team': label 'team' is required\n# → deployment.apps/web created (server dry run)\n~~~\n- reason: Forbidden이면 403 \"is forbidden\", 기본은 422 \"is invalid\". 정책도 informer로 퍼지므로 생성 직후 잠깐은 집행되지 않는다.\n\n## 4. 실행 — MAP→VAP 순서, 웹훅 장애, 애그리게이션\n~~~yaml\n# file: map.yaml\napiVersion: admissionregistration.k8s.io/v1\nkind: MutatingAdmissionPolicy\nmetadata: {name: ar-api-extension-defaults}\nspec:\n  reinvocationPolicy: IfNeeded\n  matchConstraints:\n    resourceRules: [{apiGroups: [apps], apiVersions: [v1], operations: [CREATE], resources: [deployments]}]\n  matchConditions: [{name: no-team, expression: \"!has(object.metadata.labels) || !('team' in object.metadata.labels)\"}]\n  mutations:\n  - patchType: ApplyConfiguration\n    applyConfiguration: {expression: 'Object{metadata: Object.metadata{labels: {\"team\": \"pay\", \"mutated-by\": \"map\"}}}'}\n  - patchType: JSONPatch\n    jsonPatch: {expression: '[JSONPatch{op: \"add\", path: \"/metadata/annotations\", value: {\"defaulted\": \"true\"}}]'}\n---\napiVersion: admissionregistration.k8s.io/v1\nkind: MutatingAdmissionPolicyBinding\nmetadata: {name: ar-api-extension-defaults}\nspec:\n  policyName: ar-api-extension-defaults\n  matchResources: {namespaceSelector: {matchLabels: {cornell-topic: ar-api-extension}}}\n---\napiVersion: admissionregistration.k8s.io/v1\nkind: ValidatingWebhookConfiguration\nmetadata: {name: ar-api-extension-broken}\nwebhooks:\n- name: broken.ar-api-extension.example.com\n  admissionReviewVersions: [v1]\n  sideEffects: None\n  failurePolicy: Fail\n  timeoutSeconds: 3\n  clientConfig: {service: {namespace: ar-api-extension, name: no-such-webhook}}\n  rules: [{apiGroups: [\"\"], apiVersions: [v1], operations: [CREATE], resources: [configmaps]}]\n  namespaceSelector: {matchLabels: {cornell-topic: ar-api-extension}}\n  matchConditions: [{name: checked, expression: \"'checked' in object.metadata.?labels.orValue({})\"}]\n~~~\n\n~~~sh\nk() { kubectl -n $TID \"$@\"; }\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nk create configmap team-policy --from-literal=allowed=pay,search >/dev/null\nkubectl apply -f vap.yaml -f map.yaml >/dev/null\nfor i in $(seq 30); do out=$(k create deployment web --image=nginx:1.29-alpine --dry-run=server -o json 2>/dev/null || true); echo \"$out\" | grep -q mutated-by && break; sleep 1; done\necho \"$out\" | jq -c '[.metadata.labels.team, .metadata.labels[\"mutated-by\"], .metadata.annotations]'    # → [\"pay\",\"map\",{\"defaulted\":\"true\"}]\nk create configmap c1 --from-literal=a=b     # → configmap/c1 created\ncm() { k create configmap $1 --from-literal=a=b --dry-run=client -o yaml | kubectl label --local -f - checked=yes -o yaml | k create -f - 2>&1 || true; }\nfor i in $(seq 30); do out=$(cm c2); echo \"$out\" | grep -q 'failed calling webhook' && break; k delete cm c2 --ignore-not-found >/dev/null; sleep 1; done\necho \"$out\" | grep -oE 'failed calling webhook \"[^\"]*\"|service \"no-such-webhook\" not found'\n# → failed calling webhook \"broken.ar-api-extension.example.com\"\n# → service \"no-such-webhook\" not found\nkubectl patch validatingwebhookconfiguration $TID-broken --type=json -p '[{\"op\":\"replace\",\"path\":\"/webhooks/0/failurePolicy\",\"value\":\"Ignore\"}]' >/dev/null\nfor i in $(seq 30); do cm c3 | grep -q created && { echo \"Ignore: configmap/c3 created\"; break; }; sleep 1; done    # → Ignore: configmap/c3 created\nkubectl get apiservice v1.apps -o jsonpath='[{.spec.service}] {.status.conditions[0].type}={.status.conditions[0].status}{\"\\n\"}'   # → [] Available=True\nkubectl top nodes 2>&1 | head -1 || true          # → error: Metrics API not available\n~~~\n- MAP가 team=pay를 넣은 뒤 VAP가 통과 → 변경이 검증보다 먼저. 웹훅이 없으면 matchConditions에 걸린 c2만 거부되고 c1은 무사하다. spec.service가 빈 APIService는 Local이다. Available=False APIService는 모두의 discovery·네임스페이스 삭제를 망가뜨려 공유 클러스터에서 만들지 않았다.\n\n## 5. 실무 연결·최신 동향\n- 장애 사례: Fail 정책 웹훅이 모든 파드 생성에 걸린 채 웹훅 파드가 축출되면 자신도 못 뜬다 → 자기 네임스페이스·kube-system 제외, 복제본 2개+PDB, 짧은 timeoutSeconds.\n- 플랫폼 팀: 단순 규칙은 VAP·MAP로, 외부 조회·서명 검증만 웹훅에 남긴다. 엔진 비교는 op-policy-engines 노트.\n\n> 기술사 포인트: 실행 위치·지연·장애 영향·표현력 4축 비교표 + \"외부 의존 = 가용성 위험\" 원칙과 failurePolicy·범위 축소 설계로 견해를 맺는다.\n",
 "sum": "API 확장은 새 타입 추가(CRD·애그리게이션)와 요청 가로채기(웹훅·VAP·MAP)로 나뉜다. VAP(v1.30 GA)·MAP(v1.36 GA)는 API 서버 안 CEL로 외부 의존 없이 검증·변경하고, 웹훅과 애그리게이션은 표현력이 큰 대신 장애 시 요청 거부·discovery 실패로 클러스터 전체에 영향을 준다.",
 "essay": {
  "q": "쿠버네티스 API 확장 방식에 대하여 다음을 설명하시오. 가. 어드미션 처리 단계와 ValidatingAdmissionPolicy·MutatingAdmissionPolicy·어드미션 웹훅의 위치 나. CRD·웹훅·어드미션 정책·API 애그리게이션 비교(지연·가용성·표현력·운영 부담) 다. 웹훅 장애로 클러스터가 멈추는 사례와 설계 대책",
  "intro": "확장성은 쿠버네티스의 핵심 가치지만, 요청 경로에 외부 의존을 넣는 순간 가용성 위험도 함께 들어온다는 문제의식 제시.",
  "body": [
   "어드미션 단계: 인증 → 인가 → mutating(MAP·웹훅, reinvocationPolicy) → 스키마 검증 → validating(VAP·웹훅) → etcd, matchConstraints·namespaceSelector·matchConditions 필터",
   "VAP·MAP: CEL, variables, paramKind·paramRef, validationActions(Deny·Warn·Audit), ApplyConfiguration·JSONPatch, 비용 한도",
   "비교표: CRD(새 타입)·웹훅(임의 로직·타임아웃 10초 기본)·정책(API 서버 내부)·애그리게이션(APIService 프록시·discovery 영향)",
   "장애 사례와 대책: failurePolicy Fail 교착, 자기 네임스페이스·kube-system 제외, HA·PDB, 짧은 timeoutSeconds, 정적 매니페스트 정책"
  ],
  "concl": "CEL 정책을 기본으로 하고 웹훅·애그리게이션은 꼭 필요한 곳에 범위를 좁혀 쓰는 \"최소 외부 의존\" 원칙이 플랫폼 신뢰성을 지킨다는 견해.",
  "kw": [
   "ValidatingAdmissionPolicy",
   "MutatingAdmissionPolicy",
   "CEL",
   "failurePolicy",
   "matchConditions",
   "paramKind",
   "APIService",
   "timeoutSeconds",
   "namespaceSelector"
  ]
 },
 "rel": [
  "ar-apiserver-pipeline",
  "ar-crd-operators",
  "op-policy-engines"
 ]
},
{
 "id": "ar-scheduler",
 "s": "ar",
 "area": "워크로드·스케줄링",
 "title": "스케줄러 프레임워크: 필터·스코어·바인딩",
 "kw": [
  "스케줄링 사이클",
  "바인딩 사이클",
  "확장 지점",
  "activeQ·backoffQ·unschedulable",
  "큐잉 힌트",
  "스코어 정규화",
  "프로파일",
  "schedulingGates"
 ],
 "cues": [
  [
   "스케줄링 사이클과 바인딩 사이클을 나누는 이유는?",
   "스케줄링 사이클(PreFilter~Permit)은 캐시 스냅샷 위에서 노드를 고르는 순수 계산이라 직렬로 실행해 일관성을 지키고, 바인딩 사이클(PreBind·Bind·PostBind)은 볼륨 연결·API 호출처럼 느린 I/O라 비동기·병렬로 돌린다. 그 사이 Reserve가 캐시에 자원을 미리 잡아(assume) 다음 파드가 같은 자원을 중복 사용하지 않게 한다."
  ],
  [
   "확장 지점을 순서대로 나열하고 Filter와 PostFilter의 역할 차이를 말하면?",
   "PreEnqueue → QueueSort → PreFilter → Filter → PostFilter → PreScore → Score(NormalizeScore) → Reserve → Permit → PreBind → Bind → PostBind. Filter는 노드별 가부 판정(NodeResourcesFit·TaintToleration·NodeAffinity 등), PostFilter는 통과 노드가 0일 때만 호출되어 DefaultPreemption이 선점 후보를 찾는다."
  ],
  [
   "스케줄링 큐 3개와 큐잉 힌트의 효과는?",
   "activeQ(우선순위 정렬, 바로 시도), backoffQ(실패 직후 지수 백오프 — 이 클러스터 기본 1초~10초), unschedulable(조건이 바뀔 때까지 대기). 큐잉 힌트(v1.34 GA)는 플러그인이 \"이 이벤트가 이 파드를 스케줄 가능하게 만드는가\"를 판정해 관련 없는 클러스터 이벤트로 파드를 재시도하는 낭비를 줄인다."
  ],
  [
   "FailedScheduling 메시지 \"0/3 nodes are available: 1 node(s) had untolerated taint(s), 2 Insufficient cpu\"를 어떻게 읽나?",
   "노드마다 처음 실패한 Filter 플러그인의 이유를 집계한 것이다. 컨트롤 플레인 1대는 테인트로, 워커 2대는 CPU requests 부족으로 탈락했다. 뒤의 preemption 문구는 PostFilter 결과로, Preemption is not helpful이면 희생자를 없애도 안 맞는다는 뜻이다."
  ],
  [
   "스코어 계산 방식(정규화·가중치)과 기본 가중치는?",
   "각 Score 플러그인이 노드별 점수를 내고 NormalizeScore로 0~100에 맞춘 뒤 플러그인 가중치를 곱해 합산, 최고점 노드를 고른다(동점은 무작위). 이 클러스터 configz 기준 TaintToleration 3, NodeAffinity·PodTopologySpread·InterPodAffinity·DynamicResources 2, NodeResourcesFit·NodeResourcesBalancedAllocation·ImageLocality 1."
  ],
  [
   "schedulingGates와 schedulerName은 스케줄러 입장에서 각각 어떻게 다른가?",
   "schedulingGates가 있으면 PreEnqueue(SchedulingGates 플러그인)에서 큐에 들어가지 못해 상태가 SchedulingGated이고 이벤트도 없다(v1.30 GA) — 쿼터 확인 후 게이트를 지우는 외부 컨트롤러용. schedulerName이 없는 프로파일이면 기본 스케줄러가 아예 무시하므로 조건·이벤트가 비어 있고, 누군가 binding 서브리소스로 묶어야 한다."
  ]
 ],
 "notes": "## 1. 개념\n- kube-scheduler는 nodeName이 빈 파드를 watch해 노드를 고르고 **pods/binding 서브리소스**에 Binding을 POST하는 컨트롤러다. 결정 로직은 스케줄링 프레임워크(v1.19 GA)의 플러그인 묶음(프로파일)이다.\n\n## 2. 구성과 원리\n~~~text\nwatch(nodeName=\"\") → PreEnqueue ─→ activeQ(QueueSort) ⇄ backoffQ ⇄ unschedulable(큐잉 힌트로 재투입)\n스케줄링 사이클(직렬): PreFilter → Filter(노드 병렬) → [0개면 PostFilter=선점] → PreScore → Score\n                      → NormalizeScore → Reserve(캐시에 assume) → Permit(대기·거부)\n바인딩 사이클(비동기): PreBind(볼륨·DRA) → Bind(POST pods/binding) → PostBind\n~~~\n| 확장 지점 | 대표 플러그인 | 실패 시 |\n|---|---|---|\n| PreEnqueue | SchedulingGates | 큐 진입 불가(SchedulingGated) |\n| PreFilter·Filter | NodeResourcesFit, TaintToleration, NodeAffinity, VolumeBinding | 노드 탈락, 이유 집계 |\n| PostFilter | DefaultPreemption | nominatedNodeName, 희생자 축출 |\n| Score | NodeResourcesFit, BalancedAllocation, ImageLocality 등 | 낮은 점수 |\n| Reserve·Permit | VolumeBinding, 게이트형 플러그인 | Unreserve 후 재큐 |\n| PreBind·Bind | VolumeBinding, DynamicResources, DefaultBinder | 바인딩 실패 → 재큐 |\n\n- 큐: activeQ는 우선순위 정렬, 실패 파드는 backoffQ(1초 → 최대 10초) 또는 unschedulable로. 큐잉 힌트(v1.34 GA)는 이벤트가 그 파드를 스케줄 가능하게 만드는지 플러그인이 판정해 헛된 재시도를 줄인다. PreQueueingHint는 문서상 v1.38 베타, 이 클러스터에선 알파·꺼짐.\n- 대규모: 100대 이상이면 percentageOfNodesToScore=0일 때 적응형 max(5, 50 − 노드수/125)%(최소 100대)만 찾는다.\n- 프로파일: 한 kube-scheduler에 schedulerName을 여럿 두면 캐시를 공유해 경쟁이 없고, 별도 바이너리는 낙관적 경쟁을 한다.\n\n## 3. 실행 — FailedScheduling과 scheduling gate\n~~~sh\nk() { kubectl -n $TID \"$@\"; }\npod() { printf 'apiVersion: v1\\nkind: Pod\\nmetadata: {name: %s}\\nspec:\\n  terminationGracePeriodSeconds: 0\\n%b  containers: [{name: c, image: nginx:1.29-alpine, resources: {requests: {cpu: \"%s\", memory: 16Mi}}}]\\n' $1 \"$3\" $2 | k apply -f - >/dev/null; }\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\npod too-big 1000 ''\npod no-node 10m '  nodeSelector: {ar-scheduler/zone: nowhere}\\n'\npod gated 10m '  schedulingGates: [{name: ar-scheduler.example.com/quota}]\\n'\nfor p in too-big no-node; do\n  for i in $(seq 60); do m=$(k get events --field-selector involvedObject.name=$p,reason=FailedScheduling -o jsonpath='{.items[0].message}'); [ -n \"$m\" ] && break; sleep 1; done\n  echo \"$p: ${m%% preemption:*}\"\ndone\n# → too-big: 0/3 nodes are available: 1 node(s) had untolerated taint(s), 2 Insufficient cpu.\n# → no-node: 0/3 nodes are available: 1 node(s) had untolerated taint(s), 2 node(s) didn't match Pod's node affinity/selector.\nk get pod too-big -o jsonpath='{.status.conditions[?(@.type==\"PodScheduled\")].reason}{\"\\n\"}'    # → Unschedulable\nk get pod gated -o jsonpath='{.status.conditions[0].reason}: {.status.conditions[0].message}{\"\\n\"}'\n# → SchedulingGated: Scheduling is blocked due to non-empty scheduling gates\nk get events --field-selector involvedObject.name=gated -o name | wc -l    # → 0\nk patch pod gated --type=json -p '[{\"op\":\"remove\",\"path\":\"/spec/schedulingGates\"}]' >/dev/null\nk wait --for=condition=PodScheduled pod/gated --timeout=120s >/dev/null\nk get events --field-selector involvedObject.name=gated,reason=Scheduled -o jsonpath='{.items[0].reportingComponent}{\"\\n\"}'    # → default-scheduler\n~~~\n- 노드마다 처음 실패한 Filter의 이유가 집계된다. 게이트 파드는 PreEnqueue에서 멈춰 이벤트조차 없다(schedulingGates v1.30 GA).\n\n## 4. 실행 — 스케줄러 없는 파드를 손으로 바인딩, 기본 프로파일 읽기\n~~~sh\nk() { kubectl -n $TID \"$@\"; }\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nk run mine --image=nginx:1.29-alpine --restart=Never --overrides='{\"spec\":{\"schedulerName\":\"ar-scheduler-mine\",\"terminationGracePeriodSeconds\":0}}' >/dev/null\nsleep 5; k get pod mine -o jsonpath='{.status.phase} 조건=[{.status.conditions}] 노드=[{.spec.nodeName}]{\"\\n\"}'    # → Pending 조건=[] 노드=[]\necho '{\"apiVersion\":\"v1\",\"kind\":\"Binding\",\"metadata\":{\"name\":\"mine\"},\"target\":{\"kind\":\"Node\",\"name\":\"kc-worker\"}}' > b.json\nkubectl create --raw /api/v1/namespaces/$TID/pods/mine/binding -f b.json | jq -r .status    # → Success\nkubectl create --raw /api/v1/namespaces/$TID/pods/mine/binding -f b.json 2>&1 | grep -o 'already assigned to node \"kc-worker\"' || true   # → already assigned to node \"kc-worker\"\nk wait --for=condition=Ready pod/mine --timeout=180s >/dev/null && echo \"kc-worker에서 Ready\"    # → kc-worker에서 Ready\nk create sa probe >/dev/null    # 읽기 전용 토큰으로 스케줄러 /configz 조회\nkubectl create clusterrole $TID-configz --verb=get --non-resource-url=/configz >/dev/null\nkubectl create clusterrolebinding $TID-configz --clusterrole=$TID-configz --serviceaccount=$TID:probe >/dev/null\ntok=$(k create token probe --duration=10m)\nfor i in $(seq 30); do docker exec kc-control-plane curl -sfk -H \"Authorization: Bearer $tok\" https://127.0.0.1:10259/configz > cfg.json && break; sleep 1; done\njq -r '.componentconfig | \"backoff \\(.podInitialBackoffSeconds)~\\(.podMaxBackoffSeconds)s, percentageOfNodesToScore=\\(.percentageOfNodesToScore)\"' cfg.json   # → backoff 1~10s, percentageOfNodesToScore=0\njq -r '.componentconfig.profiles[0].plugins.multiPoint.enabled[] | select(.weight>0) | \"\\(.name)=\\(.weight)\"' cfg.json | paste -sd' '\n# → TaintToleration=3 NodeAffinity=2 NodeResourcesFit=1 PodTopologySpread=2 InterPodAffinity=2 DynamicResources=2 NodeResourcesBalancedAllocation=1 ImageLocality=1\n~~~\n- 담당 스케줄러가 없으면 조건·이벤트가 비어 있다. Bind는 API 호출 하나이고 두 번 묶으면 409 Conflict로 막힌다.\n\n## 5. 실행 — Filter·Score·정규화 시뮬레이션\n~~~python\nnodes = {  # (milliCPU, MiB) 할당 가능량·기존 요청 — 가상의 예\n    'cp': dict(alloc=(4000, 8192), req=(950, 290), taint=True, zone=''),\n    'w1': dict(alloc=(4000, 8192), req=(2600, 6000), taint=False, zone='a'),\n    'w2': dict(alloc=(4000, 8192), req=(800, 1200), taint=False, zone='b'),\n    'w3': dict(alloc=(2000, 4096), req=(1900, 500), taint=False, zone='a'),\n}\npod = (300, 512)                       # requests, zone=a 선호(preferred 가중치 80)\nuse = lambda v: [(r + p) / a for r, p, a in zip(v['req'], pod, v['alloc'])]\nfails = {n: 'untolerated taint' if v['taint'] else 'Insufficient cpu' for n, v in nodes.items() if v['taint'] or max(use(v)) > 1}\nok = [n for n in nodes if n not in fails]\nprint('Filter 탈락:', fails, '통과:', ok)\nfit = lambda v: sum((a - r - p) * 100 // a for r, p, a in zip(v['req'], pod, v['alloc'])) // 2   # LeastAllocated\nbal = lambda v: int((1 - abs(use(v)[0] - use(v)[1]) / 2) * 100)     # 1 − 사용률 표준편차\nraw = {n: 80 if nodes[n]['zone'] == 'a' else 0 for n in ok}\naff = {n: s * 100 // max(raw.values()) for n, s in raw.items()}       # NormalizeScore: 최댓값 → 100\ntotal = {}\nfor n in ok:\n    s = dict(fit=fit(nodes[n]), bal=bal(nodes[n]), aff=aff[n])\n    total[n] = s['fit'] * 1 + s['bal'] * 1 + s['aff'] * 2               # 기본 가중치 1·1·2\n    print(n, s, '합계', total[n])\nprint('선택:', max(total, key=total.get))\nfor N in (1000, 5000):\n    print(f'노드 {N}대 → {max(100, N * max(5, 50 - N // 125) // 100)}대만 탐색')\n# → Filter 탈락: {'cp': 'untolerated taint', 'w3': 'Insufficient cpu'} 통과: ['w1', 'w2']\n# → w1 {'fit': 23, 'bal': 96, 'aff': 100} 합계 319\n# → w2 {'fit': 75, 'bal': 96, 'aff': 0} 합계 171\n# → 선택: w1\n# → 노드 1000대 → 420대만 탐색\n# → 노드 5000대 → 500대만 탐색\n~~~\n- w2가 자원 여유는 크지만 zone 선호(가중치 2)로 w1이 이긴다. 동점이면 무작위. 기본 점수 전략은 configz 기준 LeastAllocated.\n\n## 6. 실무 연결·최신 동향\n- 장애 사례: requests 없는 파드의 쏠림, 수천 노드에서 InterPodAffinity로 처리량 급락, 커스텀·기본 스케줄러의 경쟁(kubelet이 OutOfcpu로 거부).\n- 플랫폼 팀: 별도 스케줄러보다 프로파일·가중치·MostAllocated(빈 패킹) 조정. AI 배치는 Kueue 같은 큐잉 계층이 schedulingGates로 입장을 통제한다.\n- 동향: 비동기 선점(SchedulerAsyncPreemption, 이 클러스터 베타·켜짐), 워크로드·갱 스케줄링(configz에 placementGenerate·placementScore·podGroupPostFilter 지점, GenericWorkload 게이트는 꺼짐).\n\n> 기술사 포인트: 두 사이클 구조도 + 확장 지점 표 + 큐 3종 + 스코어 수식(정규화 × 가중치), FailedScheduling을 \"노드별 첫 실패 Filter 집계\"로 해석하는 예를 붙인다.\n",
 "sum": "kube-scheduler는 PreEnqueue와 3개 큐를 거친 파드를 스케줄링 사이클(Filter → Score·정규화·가중치 → Reserve·Permit)에서 직렬로 결정하고, 바인딩 사이클에서 비동기로 pods/binding을 호출한다. 실패 이유는 노드별 첫 실패 Filter로 집계되고, 큐잉 힌트·schedulingGates·프로파일로 재시도와 입장을 제어한다.",
 "essay": {
  "q": "쿠버네티스 스케줄링 프레임워크에 대하여 다음을 설명하시오. 가. 스케줄링 사이클과 바인딩 사이클, 확장 지점별 역할 나. 스케줄링 큐(activeQ·backoffQ·unschedulable)와 큐잉 힌트·scheduling gate 다. Filter·Score의 계산 방식(정규화·가중치)과 대규모 클러스터 최적화 방안",
  "intro": "스케줄러는 \"nodeName이 빈 파드에 Binding을 쓰는 컨트롤러\"이며 그 결정 로직이 플러그인 프레임워크로 분해되어 있음을 제시.",
  "body": [
   "두 사이클: 캐시 스냅샷 기반 직렬 스케줄링(PreFilter·Filter·PostFilter·PreScore·Score·Reserve·Permit)과 비동기 바인딩(PreBind·Bind·PostBind), Reserve의 assume 의미",
   "큐: PreEnqueue(SchedulingGates) → activeQ(PrioritySort) ↔ backoffQ(1~10초 백오프) ↔ unschedulable, 큐잉 힌트로 재투입 최적화, FailedScheduling 메시지 해석",
   "스코어: 플러그인 점수 → NormalizeScore(0~100) → 가중치 합(TaintToleration 3, NodeAffinity 2, NodeResourcesFit 1 등) → 최고점(동점 무작위), LeastAllocated vs MostAllocated",
   "대규모 최적화: percentageOfNodesToScore 적응형 비율, InterPodAffinity 비용, 프로파일로 여러 정책 공존, 메트릭 기반 튜닝, 워크로드·갱 스케줄링 동향"
  ],
  "concl": "배치 품질은 플러그인 가중치와 requests 정확도에서 나오므로, 별도 스케줄러보다 프로파일 조정과 입장 통제(schedulingGates·큐잉 계층)가 운영 위험이 적다는 견해.",
  "kw": [
   "스케줄링 사이클",
   "바인딩 사이클",
   "Filter",
   "Score",
   "NormalizeScore",
   "activeQ",
   "큐잉 힌트",
   "schedulingGates",
   "percentageOfNodesToScore"
  ]
 },
 "rel": [
  "ar-scheduling-constraints",
  "ar-resources-qos",
  "ar-dra-devices"
 ]
}
);
