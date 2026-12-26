/* 쿠버네티스 코넬 노트 데이터 (ec5) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "ec-platform-engineering",
 "s": "ec",
 "area": "CNCF 지형·플랫폼 엔지니어링",
 "title": "플랫폼 엔지니어링과 내부 개발자 플랫폼",
 "kw": [
  "골든 패스",
  "IDP",
  "Backstage",
  "셀프서비스 API",
  "플랫폼 as 제품",
  "인지 부하",
  "DORA",
  "성숙도 모델"
 ],
 "cues": [
  [
   "CNCF Platforms 백서는 플랫폼을 어떻게 정의하고, 어떤 속성을 요구하나?",
   "플랫폼은 \"사용자(개발팀)의 필요에 맞춰 정의·제시된 역량의 통합 집합\"이다. 속성 7가지: ① 제품으로서의 플랫폼 ② 사용자 경험 ③ 문서·온보딩 ④ 셀프서비스 ⑤ 사용자 인지 부하 감소 ⑥ 선택적·조합 가능 ⑦ 기본 보안(secure by default). TAG App Delivery Platforms WG가 2023년 4월 발표했다."
  ],
  [
   "골든 패스(golden path)가 강제 표준과 다른 점과, 채택을 좌우하는 조건은?",
   "골든 패스는 빌드·배포·관측·보안이 미리 갖춰진 \"가장 쉬운 권장 경로\"이지 유일한 경로가 아니다. 벗어날 수 있는 탈출구(escape hatch)를 두되, 경로 위에 있으면 지원·보안 승인·온보딩이 자동으로 따라오게 해서 자발적 채택을 끌어낸다. 강제만 하면 그림자 인프라가 생기고, 너무 얇으면 쿠버네티스 복잡성이 그대로 새어 나온다."
  ],
  [
   "IDP에서 포털(Backstage)과 플랫폼 API(CRD)의 역할 차이는?",
   "포털은 얼굴: Software Catalog(catalog-info.yaml의 Component·System·API·Resource), Software Templates(스캐폴더), TechDocs로 발견·생성·문서화를 돕는다. 핵심은 API: 포털·CLI·Git PR이 모두 같은 선언형 API(CRD 등)를 호출하고 조정기가 표준 묶음을 만들어야 경로가 하나로 수렴하고 드리프트가 지속 복구된다. 포털부터 짓고 API가 없으면 \"예쁜 티켓 시스템\"이 된다."
  ],
  [
   "네임스페이스 셀프서비스 CR을 조정기가 처리할 때 생성해야 할 표준 묶음과 그 이유는?",
   "① Namespace(소유·비용 레이블) ② ResourceQuota(팀별 상한, 이웃 소음 방지) ③ LimitRange(requests 기본값 — 쿼터가 requests.cpu를 걸면 requests 없는 파드는 거부되므로 필수) ④ RoleBinding(팀 그룹 → ClusterRole edit, 최소 권한) ⑤ NetworkPolicy(기본 거부 + 같은 네임스페이스 허용). 네임스페이스는 클러스터 범위라 네임스페이스 CR을 ownerReference로 걸 수 없어 파이널라이저로 정리한다."
  ],
  [
   "플랫폼 엔지니어링 성숙도 모델의 측면과 단계는?",
   "CNCF Platform Engineering Maturity Model(2023년 10월 v1)은 5개 측면 Investment(투자)·Adoption(채택)·Interfaces(인터페이스)·Operations(운영)·Measurement(측정)를 4단계 Provisional → Operational → Scalable → Optimizing으로 본다. 예: 인터페이스는 맞춤 요청 → 표준 도구 → 셀프서비스 → 통합 서비스로 진화."
  ],
  [
   "플랫폼의 성과는 무엇으로 측정하나?",
   "DORA 현행 5지표: 처리량(변경 리드타임·배포 빈도·실패 배포 복구 시간)과 불안정성(변경 실패율·배포 재작업률). 여기에 SPACE(만족·성과·활동·소통·효율)형 개발자 경험 설문, 골든 패스 채택률, 첫 배포까지 온보딩 시간, 플랫폼 티켓 감소를 더한다. 활동량(커밋 수)만 보면 왜곡된다."
  ]
 ],
 "notes": "## 1. 정의와 등장 배경\n- 개발팀이 보안·관측이 내장된 경로로 스스로 배포·운영하도록 **셀프서비스 역량을 제품으로 제공**하는 활동. CNCF Platforms 백서(2023.4): \"사용자 필요에 맞춰 정의·제시된 역량의 통합 집합\".\n- 배경: \"you build it, you run it\"이 CNCF 도구의 **인지 부하(cognitive load)** 를 개발팀에 떠넘김 → 팀마다 다른 파이프라인·보안 편차.\n- 백서의 7속성: 제품으로서 플랫폼 · 사용자 경험 · 문서·온보딩 · 셀프서비스 · 인지 부하 감소 · 선택적·조합 가능 · 기본 보안.\n\n## 2. IDP 구성과 원리\n~~~text\n포털(Backstage)·CLI·Git PR ─→ 플랫폼 API(CRD: NamespaceRequest·XR·Promise)\n  ─→ 조정기(오퍼레이터·Crossplane·GitOps, level-triggered)\n  ─→ 표준 묶음: Namespace+ResourceQuota+LimitRange+RBAC+NetworkPolicy\n~~~\n- 포털은 얼굴, 핵심은 **API**: 모든 입구가 같은 선언형 API를 호출해야 경로가 수렴하고 조정 루프가 드리프트를 되돌린다.\n- **골든 패스**: 지원·보안이 미리 갖춰진 가장 쉬운 길. 탈출구(escape hatch)를 둔 권장 경로여야 채택된다.\n- Backstage(CNCF Incubating, 2022.3): 카탈로그 관계 그래프·Scaffolder 템플릿·TechDocs. API 구현은 자체 CRD+오퍼레이터, Crossplane(ec-crossplane), Kratix Promise(요청 API + 파이프라인 + 목적지 클러스터).\n\n| 구분 | 티켓 운영 | 템플릿 복사 | 플랫폼 API(CRD+조정) |\n|---|---|---|---|\n| 요청 | 티켓 → 사람 | 저장소 복사 | 선언형 CR |\n| 드리프트 | 수동 감사 | 생성 후 방치 | 조정 루프가 지속 복구 |\n| 표준 변경 | 재작업 | 사본엔 미반영 | 컨트롤러 수정 → 재조정 |\n| 위험 | 병목 | 사본 난립 | 추상화 누수·단일 장애점 |\n\n## 3. 성숙도와 측정\n- CNCF Platform Engineering Maturity Model(v1, 2023.10): 5측면(Investment·Adoption·Interfaces·Operations·Measurement) × 4단계(Provisional → Operational → Scalable → Optimizing).\n- DORA 현행 5지표(dora.dev): 처리량 = 변경 리드타임·배포 빈도·실패 배포 복구 시간, 불안정성 = 변경 실패율·배포 재작업률. + SPACE형 설문·골든 패스 채택률·첫 배포까지 시간.\n\n## 4. 실행: 미니 IDP — NamespaceRequest CR → 표준 묶음\n~~~yaml\n# file: crd.yaml\napiVersion: apiextensions.k8s.io/v1\nkind: CustomResourceDefinition\nmetadata: {name: namespacerequests.platform.ec-platform-engineering.example.com}\nspec:\n  group: platform.ec-platform-engineering.example.com\n  scope: Namespaced\n  names: {plural: namespacerequests, kind: NamespaceRequest, shortNames: [nsr]}\n  versions:\n  - name: v1alpha1\n    served: true\n    storage: true\n    subresources: {status: {}}\n    schema:\n      openAPIV3Schema:\n        type: object\n        properties:\n          spec: {type: object, required: [team, tier], properties: {team: {type: string, pattern: '^[a-z][a-z0-9-]{1,15}$'}, tier: {type: string, enum: [small, medium]}}}\n          status: {type: object, x-kubernetes-preserve-unknown-fields: true}\n~~~\n\n~~~yaml\n# file: team.yaml\napiVersion: platform.ec-platform-engineering.example.com/v1alpha1\nkind: NamespaceRequest\nmetadata: {name: team-a}\nspec: {team: team-a, tier: small}\n~~~\n\n~~~python\n# file: idp.py\nimport json, os, subprocess as sp\nT = os.environ['TID']; FIN = f'platform.{T}.example.com/teardown'; NP, RB = 'networking.k8s.io/v1', 'rbac.authorization.k8s.io'\ndef k(*a, inp=None): return sp.run(['kubectl', *a], input=inp, text=True, capture_output=True, check=True).stdout\ndef o(kind, name, ns, api='v1', **kw): return {'apiVersion': api, 'kind': kind, 'metadata': {'name': name, 'namespace': ns}, **kw}\ndef bundle(team, tier, ns): return [\n    {'apiVersion': 'v1', 'kind': 'Namespace', 'metadata': {'name': ns, 'labels': {'cornell-topic': T, 'team': team}}},\n    o('ResourceQuota', 'team-quota', ns, spec={'hard': {'pods': {'small': '5', 'medium': '10'}[tier], 'requests.cpu': '500m'}}),\n    o('LimitRange', 'defaults', ns, spec={'limits': [{'type': 'Container', 'defaultRequest': {'cpu': '50m', 'memory': '64Mi'}}]}),\n    o('RoleBinding', 'team-edit', ns, RB + '/v1', roleRef={'apiGroup': RB, 'kind': 'ClusterRole', 'name': 'edit'},\n      subjects=[{'apiGroup': RB, 'kind': 'Group', 'name': team + '-devs'}]),\n    o('NetworkPolicy', 'default-deny', ns, NP, spec={'podSelector': {}, 'policyTypes': ['Ingress']}),\n    o('NetworkPolicy', 'allow-same-ns', ns, NP, spec={'podSelector': {}, 'ingress': [{'from': [{'podSelector': {}}]}]})]\ndef patch(name, body, *x): k('-n', T, 'patch', 'nsr', name, '--type=merge', '-p', json.dumps(body), *x)\nfor cr in json.loads(k('-n', T, 'get', 'nsr', '-o', 'json'))['items']:\n    md, s = cr['metadata'], cr['spec']; ns, f = f\"{T}-{s['team']}\", cr['metadata'].get('finalizers', [])\n    if 'deletionTimestamp' in md:  # 삭제 요청 → 하위 정리 후 파이널라이저 해제\n        k('delete', 'ns', ns, '--ignore-not-found', '--wait=false')\n        patch(md['name'], {'metadata': {'finalizers': [x for x in f if x != FIN]}})\n        print(f\"teardown {md['name']}: 네임스페이스 삭제, 파이널라이저 제거\"); continue\n    if FIN not in f: patch(md['name'], {'metadata': {'finalizers': f + [FIN]}})\n    k('apply', '--server-side', '--field-manager=mini-idp', '--force-conflicts', '-f', '-',\n      inp=json.dumps({'apiVersion': 'v1', 'kind': 'List', 'items': bundle(s['team'], s['tier'], ns)}))\n    patch(md['name'], {'status': {'phase': 'Ready', 'observedGeneration': md['generation']}}, '--subresource=status')\n    print(f\"reconciled {md['name']} → tier={s['tier']} gen={md['generation']}\")\n~~~\n\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl apply -f crd.yaml >/dev/null && kubectl wait --for=condition=Established -f crd.yaml >/dev/null\nkubectl -n $TID apply -f team.yaml >/dev/null\npython3 idp.py  # → reconciled team-a → tier=small gen=1\nT=$TID-team-a\nkubectl -n $T get resourcequota team-quota -o jsonpath='{.spec.hard.pods}{\"\\n\"}'  # → 5\nkubectl auth can-i create deployments -n $T --as=alice --as-group=team-a-devs  # → yes\nkubectl auth can-i create deployments -n $TID --as=alice --as-group=team-a-devs || true  # → no\nkubectl -n $T run probe --image=busybox:1.37 --dry-run=server -o jsonpath='{.spec.containers[0].resources.requests.cpu}{\"\\n\"}'  # → 50m\nif kubectl -n $TID patch nsr team-a --type=merge -p '{\"spec\":{\"tier\":\"huge\"}}' 2>err.txt; then echo 허용됨\nelse grep -o 'Unsupported value: \"huge\"' err.txt; fi  # → Unsupported value: \"huge\"\nkubectl -n $TID delete nsr team-a --wait=false >/dev/null && python3 idp.py >/dev/null  # 정리(파이널라이저 해제)\n~~~\n\n드리프트 복구·표준 변경·파이널라이저 정리(레벨 트리거: 현재 상태를 다시 맞춤):\n\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl apply -f crd.yaml >/dev/null && kubectl wait --for=condition=Established -f crd.yaml >/dev/null\nkubectl -n $TID apply -f team.yaml >/dev/null\npython3 idp.py >/dev/null; T=$TID-team-a\nkubectl -n $T delete networkpolicy default-deny >/dev/null  # 누군가 손으로 지움(드리프트)\npython3 idp.py  # → reconciled team-a → tier=small gen=1\nkubectl -n $T get networkpolicy default-deny -o name  # → networkpolicy.networking.k8s.io/default-deny\nkubectl -n $TID patch nsr team-a --type=merge -p '{\"spec\":{\"tier\":\"medium\"}}' >/dev/null\npython3 idp.py  # → reconciled team-a → tier=medium gen=2\nkubectl -n $T get resourcequota team-quota -o jsonpath='{.spec.hard.pods}{\"\\n\"}'  # → 10\nkubectl -n $TID delete nsr team-a --wait=false >/dev/null\npython3 idp.py  # → teardown team-a: 네임스페이스 삭제, 파이널라이저 제거\nkubectl -n $TID wait --for=delete nsr/team-a --timeout=60s >/dev/null && echo \"CR 삭제 완료\"  # → CR 삭제 완료\n~~~\n\nBackstage catalog-info.yaml 예:\n\n~~~yaml\napiVersion: backstage.io/v1alpha1\nkind: Component\nmetadata: {name: payment-api}\nspec: {type: service, lifecycle: production, owner: team-a, system: payments, providesApis: [payment-v1]}\n~~~\n\n## 5. 실무 연결·최신 동향\n- 장애 지점: 컨트롤러 버그 하나가 모든 팀 정책을 덮어씀 → API 버전·dry-run·카나리 조정. 클러스터 범위 Namespace에 CR ownerReference를 못 걸어 **파이널라이저**로 정리하므로 조정기가 죽으면 삭제가 멈춘다.\n- 함정: 포털부터 짓기, 채택률 없이 기능만 늘리기, 탈출구 없는 두꺼운 추상화(너무 얇아도 YAML이 샌다).\n- 대규모: 네임스페이스-as-a-service + 쿼터 티어 + 비용 레이블(FinOps는 IT관리 노트), 여러 클러스터는 OCM Placement(ec-multicluster).\n- 동향: Crossplane CNCF 졸업(2025.11)으로 인프라 API 계층 표준화, 성숙도 모델이 조직 평가 틀로 쓰인다.\n\n> 기술사 포인트: 플랫폼을 \"포털\"이 아닌 \"선언형 셀프서비스 API + 조정 루프 + 제품 운영\"으로 정의하고, 구성도·비교표·DORA/성숙도 측정 뒤 \"골든 패스는 가장 쉬운 길\"이라는 견해로 맺는다.",
 "sum": "플랫폼 엔지니어링은 개발팀의 인지 부하를 줄이기 위해 보안·관측이 내장된 셀프서비스 역량을 제품으로 제공하는 활동이며, 핵심은 포털이 아니라 선언형 API와 조정 루프다. NamespaceRequest 같은 CR을 조정기가 쿼터·LimitRange·RBAC·NetworkPolicy 표준 묶음으로 바꾸고 드리프트를 계속 되돌린다. 성과는 CNCF 성숙도 모델(5측면×4단계)과 DORA 5지표·개발자 경험으로 측정한다.",
 "essay": {
  "q": "쿠버네티스 기반 내부 개발자 플랫폼(IDP)에 대하여 다음을 설명하시오. 가. 플랫폼 엔지니어링의 등장 배경과 CNCF 백서가 제시한 플랫폼 속성 나. 셀프서비스 API(CRD·조정기) 중심 IDP의 구성과 동작(골든 패스 포함) 다. 플랫폼 성과 측정과 도입 시 고려사항",
  "intro": "DevOps의 \"you build it, you run it\"이 CNCF 도구 복잡성을 개발팀 인지 부하로 전가하면서, 셀프서비스 역량을 제품으로 제공하는 플랫폼 엔지니어링이 대두되었다.",
  "body": [
   "배경(인지 부하·팀 토폴로지 플랫폼 팀)과 CNCF 백서 7속성(제품·UX·문서·셀프서비스·인지 부하 감소·조합 가능·기본 보안)",
   "구성도: 입구(Backstage 카탈로그·템플릿·TechDocs, CLI, Git) → 플랫폼 API(CRD, Crossplane, Kratix) → 조정기 → 표준 묶음(Namespace·ResourceQuota·LimitRange·RBAC·NetworkPolicy), 파이널라이저 정리",
   "골든 패스와 탈출구, 티켓·템플릿·플랫폼 API 비교표",
   "측정: DORA 5지표, SPACE, 채택률·온보딩 시간, CNCF 성숙도 모델 5측면×4단계와 도입 단계별 로드맵"
  ],
  "concl": "플랫폼은 포털이 아니라 선언형 API와 조정 루프를 SLO가 있는 제품으로 운영하는 것이며, 골든 패스는 강제가 아닌 가장 쉬운 길이어야 채택된다.",
  "kw": [
   "인지 부하",
   "골든 패스",
   "셀프서비스",
   "Backstage",
   "CRD",
   "조정 루프",
   "ResourceQuota",
   "DORA",
   "성숙도 모델"
  ]
 },
 "rel": [
  "ec-crossplane",
  "ec-multicluster",
  "ec-gitops"
 ]
},
{
 "id": "ec-crossplane",
 "s": "ec",
 "area": "CNCF 지형·플랫폼 엔지니어링",
 "title": "Crossplane과 인프라 as API",
 "kw": [
  "Managed Resource",
  "XRD",
  "Composite Resource",
  "Composition",
  "Composition Function",
  "Provider",
  "드리프트 조정",
  "Crossplane v2"
 ],
 "cues": [
  [
   "Crossplane이 \"쿠버네티스를 범용 컨트롤 플레인으로\" 쓴다는 말의 의미는?",
   "API 서버(인증·RBAC·어드미션·감사), etcd(상태 저장), 워치 기반 조정 루프를 컨테이너가 아닌 외부 인프라(DB·버킷·네트워크)와 앱 구성 관리에 재사용한다는 뜻이다. 인프라를 한 번 실행하는 스크립트가 아니라 원하는 상태를 선언하면 컨트롤러가 계속 관찰·수정하는 API로 만든다. Upbound가 2018년 공개, CNCF Sandbox(2020) → Incubating(2021) → Graduated(2025.11)."
  ],
  [
   "Provider·Managed Resource·XRD·XR·Composition·Function의 관계는?",
   "① Provider: 외부 API용 컨트롤러와 MR CRD 묶음 패키지 ② MR: 외부 리소스와 1:1(예: Bucket) ③ XRD: 플랫폼 API 스키마 정의 → Crossplane이 XR용 CRD를 생성 ④ XR: 사용자가 만드는 상위 객체 ⑤ Composition: XR을 어떤 하위 리소스로 펼칠지 정의(v2는 mode: Pipeline) ⑥ Function: 파이프라인 단계(gRPC, observed·desired 상태를 받아 desired를 돌려줌)."
  ],
  [
   "Crossplane v2의 주요 변화는?(공식 문서 기준)",
   "① XR이 기본 네임스페이스 범위(v2 XRD의 scope Namespaced/Cluster, v1 XRD는 LegacyCluster) ② 새 XR은 Claim 미지원 ③ 모든 MR이 네임스페이스 범위(클러스터 범위 MR은 legacy) ④ Composition이 MR 외 Deployment 등 임의 리소스도 합성 ⑤ 네이티브 패치·변환 제거 → 함수 ⑥ Operation·CronOperation·WatchOperation(alpha) ⑦ ControllerConfig·외부 비밀 저장소·XR 연결 정보 제거."
  ],
  [
   "Terraform과 Crossplane의 드리프트 처리 차이와 각각의 장점은?",
   "Terraform은 plan/apply를 실행할 때만 state 파일과 실제를 비교하므로 드리프트는 다음 실행에서야 드러난다. Crossplane은 MR 컨트롤러가 주기적으로 Observe → 차이가 있으면 Update하므로 자동 복구된다(수동 변경도 되돌림). Terraform은 생태계·plan 미리보기·쿠버네티스 비의존이 강점, Crossplane은 RBAC·어드미션·GitOps와 일관된 셀프서비스 API가 강점이다."
  ],
  [
   "컴포지션 함수 파이프라인은 어떻게 동작하나?",
   "XR 컨트롤러가 RunFunctionRequest(observed: XR과 기존 합성 리소스, desired: 앞 단계 결과)를 첫 함수에 보내고, 응답의 desired를 다음 함수로 넘긴다. 마지막 desired를 SSA로 적용하고, 더 이상 desired에 없는 합성 리소스는 지운다. 합성 리소스는 XR을 소유자로 두어 XR 삭제 시 가비지 컬렉션된다. 함수는 Go·Python SDK, go-templating, KCL, patch-and-transform 등으로 쓴다."
  ],
  [
   "운영 DB를 Crossplane으로 관리할 때 사고를 막는 장치는?",
   "① deletionPolicy: Orphan(쿠버네티스 객체 삭제 시 외부 리소스 보존) ② managementPolicies로 Observe 전용 가져오기 + crossplane.io/external-name으로 기존 리소스 연결 ③ XRD 스키마·CEL로 허용 값 제한 ④ RBAC으로 XR만 노출하고 MR·ProviderConfig는 플랫폼 팀만 ⑤ ProviderConfig 자격 증명 만료 경보(Synced=False 감시)."
  ]
 ],
 "notes": "## 1. 정의: 쿠버네티스를 범용 컨트롤 플레인으로\n- Crossplane은 API 서버·etcd·조정 루프를 외부 인프라(DB·버킷·네트워크)와 앱 구성의 컨트롤 플레인으로 확장하는 프레임워크. Upbound가 2018년 공개, CNCF Sandbox 2020 → Incubating 2021 → **Graduated 2025.11**.\n- 발상: 인프라를 \"실행하는 스크립트\"가 아니라 \"계속 조정되는 API\"로. 플랫폼 팀은 XRD로 API를 정의하고 개발자는 XR만 만든다.\n\n## 2. 구성과 동작\n| 구성요소 | 역할 | 쿠버네티스 대응 |\n|---|---|---|\n| Provider | 외부 API 컨트롤러 + MR CRD 패키지 | 오퍼레이터 |\n| Managed Resource | 외부 리소스 1:1, Observe → Create/Update | CR + 컨트롤러 |\n| ProviderConfig | 자격 증명·계정 | Secret 참조 |\n| XRD → XR | API 스키마 → XR CRD 생성 | CRD → CR |\n| Composition + Function | XR → 하위 리소스, 함수 파이프라인(gRPC) | 오퍼레이터 로직 |\n\n~~~text\nXR 생성 ─watch→ XR 컨트롤러 ─ Composition(mode: Pipeline)\n  fn-1 → fn-2 : RunFunctionRequest{observed, desired} → desired\n  → desired를 SSA 적용(소유자=XR), desired에 없는 합성 리소스 삭제\n  → MR이면 Provider 컨트롤러가 외부 API 호출(주기적 재관찰 = 드리프트 복구)\n  → 하위 Ready 집계 → XR status.conditions(Synced, Ready)\n~~~\n- MR 안전장치: deletionPolicy(Delete/Orphan), managementPolicies(Observe 전용 가져오기), crossplane.io/external-name(기존 리소스 연결).\n- **v2**: XR 기본 네임스페이스 범위(XRD apiextensions.crossplane.io/v2), 새 XR은 Claim 미지원, MR도 네임스페이스 범위, 임의 리소스 합성, 네이티브 패치·변환 제거(함수로), Operation 계열(alpha).\n\n| 항목 | Crossplane | Terraform·OpenTofu | ACK·Config Connector |\n|---|---|---|---|\n| 실행 모델 | 컨트롤러 지속 조정 | plan/apply 1회(Pulumi도 같은 형) | 지속 조정(클라우드별) |\n| 상태 | etcd 객체 | state 파일(락) | etcd 객체 |\n| 드리프트 | 자동 복구 | 다음 plan에서 감지 | 자동 복구 |\n| 추상화 | XRD+Composition | 모듈 | 클라우드 API 1:1 |\n| 통제 | RBAC·어드미션·GitOps | CI 자격 증명 | RBAC |\n\n## 3. 실행: XRD를 CRD로 흉내 + python 컴포지션 함수\n(Crossplane은 설치하지 않고 XR 컨트롤러 원리를 재현합니다.)\n\n~~~yaml\n# file: xrd.yaml\napiVersion: apiextensions.k8s.io/v1\nkind: CustomResourceDefinition\nmetadata: {name: webapps.platform.ec-crossplane.example.com}\nspec:\n  group: platform.ec-crossplane.example.com\n  scope: Namespaced\n  names: {plural: webapps, kind: WebApp}\n  versions:\n  - name: v1alpha1\n    served: true\n    storage: true\n    subresources: {status: {}}\n    schema:\n      openAPIV3Schema:\n        type: object\n        properties:\n          spec:\n            type: object\n            required: [image]\n            x-kubernetes-validations: [{rule: \"!self.image.endsWith(':latest')\", message: 'latest 태그 금지'}]\n            properties: {image: {type: string}, replicas: {type: integer, minimum: 1, maximum: 5, default: 2}, expose: {type: boolean, default: true}}\n          status: {type: object, x-kubernetes-preserve-unknown-fields: true}\n~~~\n\n~~~yaml\n# file: web.yaml\napiVersion: platform.ec-crossplane.example.com/v1alpha1\nkind: WebApp\nmetadata: {name: web}\nspec: {image: 'nginx:1.29-alpine'}\n~~~\n\n~~~python\n# file: xp.py\nimport json, os, sys, subprocess as sp\nT = os.environ['TID']; API = f'platform.{T}.example.com/v1alpha1'; L = 'crossplane.io/composite'\ndef k(*a, inp=None):\n    r = sp.run(['kubectl', '-n', T, *a], input=inp, text=True, capture_output=True)\n    return sys.exit(r.stderr) if r.returncode else r.stdout\ndef render(xr, d):  # 함수 1: 렌더링\n    s, n = xr['spec'], xr['metadata']['name']; sel = {'app': n}\n    pod = {'terminationGracePeriodSeconds': 0, 'containers': [{'name': 'app', 'image': s['image'],\n           'imagePullPolicy': 'IfNotPresent', 'resources': {'requests': {'cpu': '10m', 'memory': '16Mi'}}}]}\n    d['deployment'] = {'apiVersion': 'apps/v1', 'kind': 'Deployment', 'metadata': {'name': n}, 'spec': {\n        'replicas': s['replicas'], 'selector': {'matchLabels': sel}, 'template': {'metadata': {'labels': sel}, 'spec': pod}}}\n    if s['expose']:\n        d['service'] = {'apiVersion': 'v1', 'kind': 'Service', 'metadata': {'name': n}, 'spec': {'selector': sel, 'ports': [{'port': 80}]}}\ndef own(xr, d):  # 함수 2: 레이블·소유자\n    m = xr['metadata']\n    for o in d.values():\n        o['metadata'].update(labels={L: m['name']}, ownerReferences=[{'apiVersion': API, 'kind': 'WebApp',\n            'name': m['name'], 'uid': m['uid'], 'controller': True, 'blockOwnerDeletion': True}])\nfor xr in json.loads(k('get', 'webapps', '-o', 'json'))['items']:\n    n, want = xr['metadata']['name'], {}\n    obs = {o['kind'].lower(): o for o in json.loads(k('get', 'deploy,svc', '-l', f'{L}={n}', '-o', 'json'))['items']}\n    for fn in (render, own): fn(xr, want)  # desired가 다음 함수로\n    if 'deployment' in obs and obs['deployment']['spec']['replicas'] != xr['spec']['replicas']:\n        print(f\"drift: replicas {obs['deployment']['spec']['replicas']} → {xr['spec']['replicas']}\")\n    force = [] if '--no-force' in sys.argv else ['--force-conflicts']\n    k('apply', '--server-side', '--field-manager=xp-sim', *force, '-f', '-',\n      inp=json.dumps({'apiVersion': 'v1', 'kind': 'List', 'items': list(want.values())}))\n    for rn in sorted(set(obs) - set(want)):\n        k('delete', rn, n); print(f'pruned {rn}/{n}')\n    ready = obs.get('deployment', {}).get('status', {}).get('availableReplicas') == xr['spec']['replicas']\n    k('patch', 'webapp', n, '--subresource=status', '--type=merge', '-p',\n      json.dumps({'status': {'conditions': [{'type': 'Ready', 'status': str(ready)}]}}))\n    print(f\"{n}: composed {', '.join(sorted(want))} Ready={ready}\")\n~~~\n\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl apply -f xrd.yaml >/dev/null && kubectl wait --for=condition=Established -f xrd.yaml >/dev/null\nkubectl -n $TID apply -f web.yaml >/dev/null\nkubectl -n $TID get webapp web -o jsonpath='{.spec.replicas} {.spec.expose}{\"\\n\"}'  # → 2 true (스키마 기본값)\npython3 xp.py  # → web: composed deployment, service Ready=False\nkubectl -n $TID rollout status deploy/web --timeout=180s >/dev/null\npython3 xp.py  # → web: composed deployment, service Ready=True\nkubectl -n $TID patch webapp web --type=merge -p '{\"spec\":{\"expose\":false}}' >/dev/null\npython3 xp.py  # → pruned service/web  /  web: composed deployment Ready=True\nif kubectl -n $TID patch webapp web --type=merge -p '{\"spec\":{\"image\":\"nginx:latest\"}}' 2>err.txt; then echo 허용됨\nelse grep -o 'latest 태그 금지' err.txt; fi  # → latest 태그 금지\n~~~\n\n드리프트·SSA 충돌·GC:\n\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl apply -f xrd.yaml >/dev/null && kubectl wait --for=condition=Established -f xrd.yaml >/dev/null\nkubectl -n $TID apply -f web.yaml >/dev/null && python3 xp.py >/dev/null\nkubectl -n $TID patch deploy web -p '{\"spec\":{\"replicas\":0}}' >/dev/null  # 콘솔에서 손으로 바꾼 셈\nif python3 xp.py --no-force >/dev/null 2>err.txt; then echo 적용됨\nelse grep -o 'conflict with \"kubectl-patch\" using apps/v1: .spec.replicas' err.txt; fi  # → conflict with \"kubectl-patch\" using apps/v1: .spec.replicas\npython3 xp.py | grep drift  # → drift: replicas 0 → 2\nkubectl -n $TID get deploy web -o jsonpath='{.spec.replicas}{\"\\n\"}'  # → 2\nkubectl -n $TID delete webapp web >/dev/null\nkubectl -n $TID wait --for=delete deploy/web svc/web --timeout=90s >/dev/null && echo \"합성 리소스 GC 완료\"  # → 합성 리소스 GC 완료\n~~~\n\n실제 Crossplane에서는 Composition(apiextensions.crossplane.io/v1)의 mode: Pipeline 아래 step마다 functionRef(function-go-templating, function-auto-ready 등)를 나열한다.\n\n## 4. 실무 연결·최신 동향\n- 장애 지점: ProviderConfig 자격 증명 만료 → 모든 MR Synced=False. Provider의 CRD 수백 개는 API 서버 메모리·디스커버리 부담 → 서비스별 provider 분할, v2 ManagedResourceDefinition 선택적 활성화.\n- 위 실행처럼 사람이 바꾼 필드는 SSA 충돌을 내고, 컨트롤러가 소유권을 강제로 되찾아 드리프트를 지운다.\n- 운영 DB는 deletionPolicy: Orphan, 사용자에게는 XR만 RBAC으로 노출, Git의 XR은 Argo CD/Flux가 동기화(ec-gitops).\n- 동향: CNCF 졸업(2025.11), v2로 앱+인프라 합성 프레임워크화. Terraform은 2023.8 BSL 전환 후 OpenTofu 포크.\n\n> 기술사 포인트: 구성요소 표·조정 흐름도 → Terraform 대비 \"지속 조정·etcd 상태·RBAC 통제\" 비교 → v2(네임스페이스 XR·함수 전용)를 동향으로.",
 "sum": "Crossplane은 쿠버네티스 API 서버·etcd·조정 루프를 외부 인프라와 앱 구성의 범용 컨트롤 플레인으로 쓰는 프레임워크로, Provider·MR·XRD·XR·Composition(함수 파이프라인)으로 플랫폼 API를 만든다. 실행할 때만 비교하는 Terraform과 달리 MR 컨트롤러가 계속 관찰·수정해 드리프트를 복구하고, 합성 리소스는 XR 소유로 가비지 컬렉션된다. v2는 네임스페이스 XR·MR, 임의 리소스 합성, 패치·변환 제거(함수 전용)가 핵심이며 2025년 11월 CNCF를 졸업했다.",
 "essay": {
  "q": "Crossplane 기반 \"인프라 as API\"에 대하여 다음을 설명하시오. 가. 쿠버네티스를 범용 컨트롤 플레인으로 쓰는 개념과 Crossplane 구성요소 나. XR 조정과 컴포지션 함수 파이프라인 동작 다. Terraform 등 IaC 도구와의 비교 및 운영 시 고려사항(v2 동향 포함)",
  "intro": "IaC가 실행 시점에만 상태를 맞추는 한계를 넘어, 쿠버네티스의 선언형 API와 조정 루프로 인프라를 지속 관리하려는 접근이 Crossplane이다.",
  "body": [
   "범용 컨트롤 플레인 개념(API 서버·etcd·RBAC·조정 루프 재사용)과 구성요소 표(Provider·MR·ProviderConfig·XRD·XR·Composition·Function)",
   "조정 흐름: XR 워치 → Pipeline 함수(observed·desired) → SSA 적용·프루닝 → MR Observe/Create/Update → Synced·Ready 집계, 소유자 참조 GC",
   "Terraform·OpenTofu·Pulumi·ACK/Config Connector 비교표(실행 모델·상태·드리프트·추상화·통제)",
   "운영: deletionPolicy Orphan, managementPolicies, 자격 증명 만료, CRD 폭증, GitOps 결합, v2(네임스페이스 XR·MR, 패치·변환 제거, Operations)"
  ],
  "concl": "Crossplane은 플랫폼 팀이 인프라를 조직 표준이 담긴 셀프서비스 API로 제공하게 하지만, 컨트롤 플레인 자체의 가용성·권한 관리가 새 책임이 되므로 단계적으로 도입해야 한다.",
  "kw": [
   "컨트롤 플레인",
   "Managed Resource",
   "XRD",
   "Composition",
   "Function",
   "드리프트",
   "Terraform",
   "deletionPolicy",
   "v2"
  ]
 },
 "rel": [
  "ec-platform-engineering",
  "ec-gitops",
  "ec-multicluster"
 ]
},
{
 "id": "ec-multicluster",
 "s": "ec",
 "area": "멀티클러스터·특수 워크로드",
 "title": "Cluster API와 멀티클러스터",
 "kw": [
  "Cluster API",
  "MachineDeployment",
  "관리 클러스터",
  "Karmada",
  "OCM",
  "MCS API",
  "ClusterProfile",
  "장애 반경"
 ],
 "cues": [
  [
   "하나의 큰 클러스터 대신 멀티클러스터를 택하는 동기는?",
   "① 장애 반경(blast radius) 격리: etcd·API 서버·CNI·업그레이드 실패가 클러스터 단위로 전파 ② 지역·지연(사용자 근접) ③ 데이터 주권·규정 ④ 확장 한계(공식 대규모 기준: 노드 5,000·파드 150,000·노드당 파드 110) ⑤ 테넌트 하드 격리 ⑥ 클러스터 교체형 업그레이드. 대가는 배치·정책·디스커버리·자격 증명 관리의 복잡성이다."
  ],
  [
   "Cluster API의 핵심 객체와 Deployment 패턴과의 유비는?",
   "관리 클러스터에 CRD·컨트롤러를 두고 워크로드 클러스터를 선언한다. Cluster(+InfrastructureCluster), ControlPlane(KubeadmControlPlane), MachineDeployment → MachineSet → Machine(+InfrastructureMachine, BootstrapConfig=KubeadmConfig)으로 Deployment → ReplicaSet → Pod와 같은 구조다. Machine은 불변이라 버전 업그레이드는 새 Machine으로 교체하는 롤아웃이며, MachineHealthCheck가 불량 Machine을 교체한다."
  ],
  [
   "KubeFed·Karmada·OCM·Argo CD ApplicationSet의 차이는?",
   "KubeFed는 Federated* 래퍼 타입 푸시 방식으로 2023년 1월 보관됐다. Karmada는 쿠버네티스 네이티브 API를 그대로 받고 PropagationPolicy·OverridePolicy로 전파(CNCF Graduated, 2026.9). OCM은 허브-스포크 풀 모델로 klusterlet 에이전트가 ManifestWork를 가져가고 Placement가 클러스터를 고른다(허브가 멤버 자격 증명을 보관하지 않음, CNCF Incubating 2026.11). ApplicationSet은 클러스터 생성기로 GitOps Application을 찍어낸다."
  ],
  [
   "MCS API(멀티클러스터 서비스)의 동작은?",
   "SIG Multicluster의 KEP-1645. ClusterSet 안에서 네임스페이스 동일성(namespace sameness)을 전제로, 내보낼 Service에 ServiceExport를 만들면 MCS 컨트롤러가 모든 멤버에 ServiceImport와 EndpointSlice를 만든다. 소비자는 svc.clusterset.local 이름으로 접근하고, 데이터 경로는 Submariner·Cilium ClusterMesh·클라우드 구현이 제공한다."
  ],
  [
   "kubeconfig로 여러 클러스터를 다룰 때 구조와 보안 주의점은?",
   "clusters(서버·CA)·users(인증)·contexts(cluster+user+namespace 묶음) 세 목록을 이름으로 연결하고 current-context가 기본을 정한다. KUBECONFIG에 여러 파일을 콜론으로 나열하면 병합되며 같은 키는 먼저 나온 파일이 이긴다. 정적 토큰·클라이언트 키 대신 exec 플러그인(OIDC)으로 단기 토큰을 쓰고, 파일 하나가 전 클러스터 열쇠가 되지 않게 분리한다. kubectl config view는 비밀 값을 REDACTED·DATA+OMITTED로 가린다."
  ],
  [
   "Cluster Inventory API(ClusterProfile)는 무엇을 표준화하나?",
   "KEP-4322. 클러스터 관리자(OCM 등)가 멤버 클러스터마다 ClusterProfile(multicluster.x-k8s.io/v1alpha2, 네임스페이스 범위)을 게시하고, 소비자(GitOps·배치 도구)가 같은 형식으로 읽는다. status에 버전·속성(location, clusterset)·조건(ControlPlaneHealthy, Joined)·accessProviders(서버·CA)를 담고 자격 증명은 저장하지 않는다. 한 네임스페이스의 ClusterProfile 집합이 하나의 인벤토리다."
  ]
 ],
 "notes": "## 1. 정의와 동기\n- 여러 클러스터를 함대(fleet)로 보고 수명주기·배치·정책·서비스 디스커버리를 일관되게 운영하는 것.\n- 동기: 장애 반경 격리(etcd·CNI·업그레이드 실패는 클러스터 단위), 지역·지연, 데이터 주권, 확장 한계(공식 대규모 기준 노드 5,000·파드 150,000), 테넌트 하드 격리, 클러스터 교체형 업그레이드.\n\n## 2. Cluster API — 클러스터도 선언형 API로\n~~~text\n관리 클러스터(CAPI 코어 + 인프라·부트스트랩·컨트롤플레인 프로바이더)\n Cluster ─ InfrastructureCluster(AWSCluster·DockerCluster…)\n   ├ KubeadmControlPlane ─ Machine×3 (etcd 스택형)\n   └ MachineDeployment → MachineSet → Machine ─ InfrastructureMachine + KubeadmConfig(cloud-init)\n         ⇣ 프로바이더가 VM 생성·kubeadm join\n 워크로드 클러스터 (kubeconfig Secret: <cluster>-kubeconfig)\n~~~\n- Deployment → ReplicaSet → Pod 패턴의 재사용. Machine은 **불변** — 버전 변경은 새 Machine으로 교체 롤아웃, MachineHealthCheck가 불량 노드 교체, ClusterClass로 토폴로지 템플릿화.\n- clusterctl init → 임시 kind에서 시작해 clusterctl move로 피벗(self-hosted 관리 클러스터).\n- v1.11에서 v1beta2 도입, v1beta1 폐기 예고(2026.8 제거로 잠정 공지 — 실제 제거 여부 확인 필요).\n\n## 3. 연합·배치 방식 비교\n| 방식 | 모델 | 핵심 객체 | 상태 |\n|---|---|---|---|\n| KubeFed | 푸시, 래퍼 타입 | FederatedDeployment | 2023.1 보관 |\n| Karmada | 네이티브 API + 전파 정책 | PropagationPolicy·OverridePolicy | CNCF Graduated(2026.9) |\n| OCM | 허브-스포크 풀(klusterlet) | ManagedCluster·ManifestWork·Placement | CNCF Incubating(2026.11) |\n| ApplicationSet | GitOps 생성기 | cluster generator → Application | Argo 프로젝트 |\n| Cluster API | 수명주기(생성·업그레이드) | Cluster·Machine | SIG Cluster Lifecycle |\n- 서비스: MCS API(KEP-1645) — ServiceExport → 멤버마다 ServiceImport·EndpointSlice, svc.clusterset.local. 데이터 경로는 Submariner·Cilium ClusterMesh 등(터널링은 네트워크 노트).\n- 인벤토리: ClusterProfile(KEP-4322) — 관리자 게시, 소비자 읽기, 자격 증명 미저장.\n\n## 4. 실행\n① kubeconfig 다중 컨텍스트(실제 비밀은 가려짐, 가짜 파일로 병합 관찰):\n\n~~~sh\nkubectl config view --minify -o jsonpath='{.clusters[0].cluster.certificate-authority-data} {.users[0].user.client-key-data}{\"\\n\"}'  # → DATA+OMITTED DATA+OMITTED\nF=fleet.kubeconfig  # 가짜 값만 든 임시 파일\nfor c in seoul austin; do\n  kubectl config --kubeconfig=$F set-cluster prod-$c --server=https://$c.example.invalid:6443 >/dev/null\n  kubectl config --kubeconfig=$F set-credentials ops-$c --token=FAKE-$c >/dev/null\n  kubectl config --kubeconfig=$F set-context prod-$c --cluster=prod-$c --user=ops-$c --namespace=payments >/dev/null\ndone\nkubectl config --kubeconfig=$F use-context prod-seoul >/dev/null\nkubectl config --kubeconfig=$F view -o jsonpath='{.users[0].user.token}{\"\\n\"}'  # → REDACTED\nKUBECONFIG=$F:$HOME/.kube/config kubectl config get-contexts -o name | sort | tr '\\n' ' '; echo  # → kind-kc prod-austin prod-seoul\nKUBECONFIG=$F:$HOME/.kube/config kubectl config current-context  # → prod-seoul (먼저 나온 파일 우선)\n~~~\n\n② 컨텍스트 → 클러스터·인증 방식 파싱(JSON도 유효한 kubeconfig):\n\n~~~python\nimport json, os, subprocess, tempfile\nU = {'sso': {'exec': {'apiVersion': 'client.authentication.k8s.io/v1', 'command': 'kubelogin', 'args': ['get-token']}},\n     'ci': {'token': 'FAKE'}, 'admin': {'client-certificate-data': 'RkFLRQ==', 'client-key-data': 'RkFLRQ=='}}\nCTX = {'prod-seoul': 'sso', 'prod-austin': 'ci', 'dev': 'admin'}\ncfg = {'apiVersion': 'v1', 'kind': 'Config', 'current-context': 'prod-seoul',\n       'clusters': [{'name': c, 'cluster': {'server': f'https://{c}.example.invalid:6443'}} for c in CTX],\n       'users': [{'name': n, 'user': u} for n, u in U.items()],\n       'contexts': [{'name': c, 'context': {'cluster': c, 'user': u}} for c, u in CTX.items()]}\nf = os.path.join(tempfile.mkdtemp(), 'fleet.json'); json.dump(cfg, open(f, 'w'))\nv = json.loads(subprocess.run(['kubectl', 'config', 'view', '--kubeconfig', f, '-o', 'json'],\n               capture_output=True, text=True, check=True).stdout)\nusers = {u['name']: u['user'] for u in v['users']}\nfor c in sorted(v['contexts'], key=lambda c: c['name']):\n    u = users[c['context']['user']]\n    kind = 'exec(단기 토큰)' if 'exec' in u else '정적 토큰 ⚠' if 'token' in u else '클라이언트 인증서 ⚠'\n    print(c['name'], '→', kind, u.get('token', u.get('client-key-data', '')))\n# → dev → 클라이언트 인증서 ⚠ DATA+OMITTED\n# → prod-austin → 정적 토큰 ⚠ REDACTED\n# → prod-seoul → exec(단기 토큰)\n~~~\n\n③ 인벤토리 조정(OCM Placement·ManifestWork 흉내): ClusterProfile CR = 멤버, 멤버별 네임스페이스 = 에이전트가 가져갈 작업함.\n\n~~~yaml\n# file: crd.yaml\napiVersion: apiextensions.k8s.io/v1\nkind: CustomResourceDefinition\nmetadata: {name: clusterprofiles.fleet.ec-multicluster.example.com}\nspec:\n  group: fleet.ec-multicluster.example.com\n  scope: Namespaced\n  names: {plural: clusterprofiles, kind: ClusterProfile}\n  versions:\n  - {name: v1alpha1, served: true, storage: true, subresources: {status: {}}, schema: {openAPIV3Schema: {type: object, x-kubernetes-preserve-unknown-fields: true}}}\n~~~\n\n~~~python\n# file: hub.py\nimport json, os, subprocess as sp\nT = os.environ['TID']\ndef k(*a, inp=None): return sp.run(['kubectl', *a], input=inp, text=True, capture_output=True, check=True).stdout\ncps = sorted(json.loads(k('-n', T, 'get', 'clusterprofiles', '-o', 'json'))['items'], key=lambda c: c['metadata']['name'])\npick, regions = [], set()  # Placement: prod·Healthy, 지역당 1개, 최대 2개\nfor c in cps:\n    lb, healthy = c['metadata']['labels'], c.get('status', {}).get('healthy', True)\n    if lb['env'] == 'prod' and healthy and lb['region'] not in regions and len(pick) < 2:\n        pick.append(c['metadata']['name']); regions.add(lb['region'])\nwork = {'apiVersion': 'v1', 'kind': 'ConfigMap', 'metadata': {'name': 'web-work'}, 'data': {'image': 'nginx:1.29-alpine'}}\nfor c in cps:  # ManifestWork: 선택된 멤버 작업함에만 둠\n    ns = f\"{T}-{c['metadata']['name']}\"\n    if c['metadata']['name'] in pick: k('-n', ns, 'apply', '-f', '-', inp=json.dumps(work))\n    else: k('-n', ns, 'delete', 'configmap', 'web-work', '--ignore-not-found')\nprint('PlacementDecision:', ', '.join(pick))\n~~~\n\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl apply -f crd.yaml >/dev/null && kubectl wait --for=condition=Established -f crd.yaml >/dev/null\nfor m in alpha-seoul:prod:kr beta-austin:prod:us gamma-dallas:prod:us delta-dev:dev:kr; do\n  IFS=: read -r name env region <<<\"$m\"; kubectl create ns $TID-$name >/dev/null\n  printf 'apiVersion: fleet.%s.example.com/v1alpha1\\nkind: ClusterProfile\\nmetadata: {name: %s, labels: {env: %s, region: %s}}\\n' $TID $name $env $region | kubectl -n $TID apply -f - >/dev/null\ndone\npython3 hub.py  # → PlacementDecision: alpha-seoul, beta-austin\nkubectl -n $TID patch clusterprofile beta-austin --subresource=status --type=merge -p '{\"status\":{\"healthy\":false}}' >/dev/null\npython3 hub.py  # → PlacementDecision: alpha-seoul, gamma-dallas\nfor n in alpha-seoul beta-austin gamma-dallas delta-dev; do\n  echo \"$n: $(kubectl -n $TID-$n get cm web-work -o name 2>/dev/null || echo -)\"; done\n# → alpha-seoul: configmap/web-work\n# → beta-austin: -\n# → gamma-dallas: configmap/web-work\n# → delta-dev: -\n~~~\n\n실제 Cluster API(이 환경에서는 실행하지 않음: 두 번째 클러스터는 공유 자원 문제, CAPI 이미지는 Docker Hub 밖):\n\n~~~sh-norun\nkind create cluster --name mgmt\nclusterctl init --infrastructure docker\nclusterctl generate cluster dev --kubernetes-version v1.37.0 --control-plane-machine-count 1 --worker-machine-count 2 | kubectl apply -f -\nclusterctl get kubeconfig dev > dev.kubeconfig\n~~~\n\n## 5. 실무 연결·최신 동향\n- 장애 지점: 허브·관리 클러스터가 단일 장애점 → 풀 모델은 허브가 죽어도 기존 워크로드는 유지(변경만 멈춤). 관리 클러스터 백업·move 절차 훈련.\n- 보안: kubeconfig 하나가 전 함대의 열쇠 — 정적 토큰 대신 exec(OIDC)·단기 자격 증명, 풀 모델 선호.\n- 운영: 클러스터 난립 비용, 버전 스큐, 정책 일관성(GitOps), 클러스터 간 파드·서비스 대역 중복 금지(초기 IPAM).\n- 동향: Karmada 졸업(2026.9)·OCM 인큐베이팅(2026.11), ClusterProfile로 관리자·소비자 분리, CAPI v1beta2 전환.\n\n> 기술사 포인트: 동기(장애 반경·지역·규정·확장 한계) → Cluster API 구조도(MachineDeployment 유비) → 연합 비교표 → MCS·인벤토리 → \"허브는 풀 모델, 자격 증명은 단기\" 견해 순.",
 "sum": "멀티클러스터는 장애 반경 격리·지역·규정·확장 한계 때문에 여러 클러스터를 함대로 운영하는 방식이며, Cluster API는 관리 클러스터에서 Cluster·ControlPlane·MachineDeployment→MachineSet→Machine으로 클러스터 수명주기를 선언형으로 다룬다. 배치는 KubeFed(보관) 이후 Karmada(전파 정책)·OCM(허브-스포크 풀, Placement·ManifestWork)·ApplicationSet이 쓰이고, 서비스는 MCS API, 인벤토리는 ClusterProfile로 표준화된다. kubeconfig·허브는 함대 전체의 위험점이므로 단기 자격 증명과 풀 모델을 선호한다.",
 "essay": {
  "q": "쿠버네티스 멀티클러스터 운영에 대하여 다음을 설명하시오. 가. 멀티클러스터 도입 동기와 아키텍처 유형 나. Cluster API의 구조와 클러스터 수명주기 관리 원리 다. 워크로드 배치·서비스 연결 방식 비교(KubeFed·Karmada·OCM·MCS API)와 운영 고려사항",
  "intro": "단일 클러스터의 장애 반경·확장 한계·규정 문제로 여러 클러스터를 함대로 운영하는 것이 일반화되면서, 수명주기·배치·연결을 API로 표준화하는 것이 과제가 되었다.",
  "body": [
   "동기(장애 반경·지역·데이터 주권·확장 한계·테넌트 격리)와 유형(복제형 active-active, 분할형, 허브-스포크)",
   "Cluster API 구조도: 관리 클러스터, Cluster·InfrastructureCluster·KubeadmControlPlane·MachineDeployment→MachineSet→Machine, 불변 교체 롤아웃·MachineHealthCheck·clusterctl move",
   "배치 비교표: KubeFed(보관)·Karmada(PropagationPolicy)·OCM(Placement·ManifestWork 풀)·ApplicationSet, 인벤토리(ClusterProfile)",
   "서비스·운영: MCS API(ServiceExport·ServiceImport·clusterset.local)·Submariner·ClusterMesh, kubeconfig·자격 증명, 허브 SPOF, IP 대역 설계"
  ],
  "concl": "멀티클러스터의 핵심은 클러스터 수가 아니라 장애 반경 설계이며, 허브는 풀 모델로·자격 증명은 단기로 두어 관리 평면이 새로운 단일 장애점이 되지 않게 해야 한다.",
  "kw": [
   "장애 반경",
   "Cluster API",
   "MachineDeployment",
   "관리 클러스터",
   "Karmada",
   "OCM",
   "ManifestWork",
   "MCS API",
   "kubeconfig"
  ]
 },
 "rel": [
  "ec-platform-engineering",
  "ec-gitops",
  "ec-crossplane"
 ]
}
);
