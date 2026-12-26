/* 쿠버네티스 코넬 노트 데이터 (ec1) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "ec-cncf-landscape",
 "s": "ec",
 "area": "CNCF 지형·플랫폼 엔지니어링",
 "title": "CNCF 지형도와 프로젝트 성숙도",
 "kw": [
  "CNCF",
  "TOC",
  "TAG",
  "Sandbox",
  "Incubating",
  "Graduated",
  "Landscape",
  "Certified Kubernetes"
 ],
 "cues": [
  [
   "CNCF 프로젝트 성숙도 3단계와 각 단계로 가는 관문을 설명하면?",
   "① Sandbox: 실험 단계, 최소 3명의 메인테이너가 2개 이상 조직에 속해야 하고 TOC가 정기 심사로 수락 ② Incubating ③ Graduated: 둘 다 TOC 스폰서의 실사(due diligence), 5~7곳 채택자 인터뷰, 공개 의견 수렴 뒤 TOC 2/3 초다수결로 승격. 졸업은 운영 환경 채택 입증과 제3자 보안 감사·거버넌스 정비가 핵심이고, 비활성 프로젝트는 Archived로 간다."
  ],
  [
   "CNCF Landscape에 있다는 것과 CNCF 프로젝트라는 것의 차이는?",
   "Landscape는 클라우드 네이티브 생태계의 지도로 회원사 제품·비CNCF 오픈소스(예: Calico)까지 범주별로 싣는다. CNCF 프로젝트는 상표·거버넌스를 재단에 맡기고 성숙도 단계를 받은 것만 해당한다. 기술 선택 때 \"Landscape에 있음\"은 성숙도 근거가 되지 못한다."
  ],
  [
   "쿠버네티스 기능 단계(Alpha·Beta·GA)와 CNCF 프로젝트 단계는 무엇이 다른가?",
   "기능 단계는 kubernetes 릴리스 안의 개별 API·기능 게이트 성숙도로 API 호환성 보장 수준(Alpha 기본 꺼짐·Beta·GA 제거 불가)을 뜻한다. 프로젝트 단계는 프로젝트 전체의 거버넌스·채택·보안 성숙도로 TOC 투표로 정한다. 같은 Graduated 프로젝트 안에도 Alpha 기능이 있다."
  ],
  [
   "Certified Kubernetes(소프트웨어 적합성) 인증은 무엇을 검증하고 어떻게 제출하나?",
   "업스트림 e2e 중 [Conformance] 태그 테스트를 건너뛰지 않고 전부 통과했는지 본다. Sonobuoy(certified-conformance 모드)나 Hydrophone으로 실행해 e2e.log·junit_01.xml·PRODUCT.yaml·README를 cncf/k8s-conformance 저장소에 PR로 낸다. 현재 버전과 직전 두 버전만 접수한다. 성능·보안이 아니라 API 동작 호환성 인증이다."
  ],
  [
   "2025~2026년에 CNCF가 공식 발표한 졸업 프로젝트를 영역별로 묶으면?",
   "2025: CubeFS(1월, 스토리지), in-toto(4월, 공급망), Knative(10월, 서버리스), Crossplane(11월, 인프라 API). 2026: Dragonfly(1월, 이미지 배포), Kyverno(3월, 정책), OpenTelemetry(5월, 관측), Buildpacks(8월, 빌드), Kubeflow(8월, AI), Karmada(9월, 멀티클러스터), KubeVirt·NATS(11월). AI·플랫폼 계층 졸업이 늘었다."
  ],
  [
   "도구 선택 기준표에 넣어야 할 축 5가지와 함정은?",
   "① CNCF 단계·보안 감사 여부 ② 커뮤니티 다양성(단일 벤더 의존도) ③ 요구 기능 적합성 ④ 운영 부담(업그레이드·CRD·권한) ⑤ 표준 준수와 출구 전략(교체 비용). 함정은 별 수·Landscape 등재를 성숙도로 착각하는 것과 가중치를 정하지 않고 결론부터 내는 것이다. 가중치 민감도 분석으로 순위가 뒤집히는지 확인한다."
  ]
 ],
 "notes": "## 1. 개념\n- **CNCF**(Cloud Native Computing Foundation)는 2015년 Linux Foundation 산하에 만들어진 재단으로, 쿠버네티스를 첫 프로젝트로 받아 클라우드 네이티브 오픈소스의 중립적 거버넌스·상표·인증을 맡는다.\n- 2026-11-10 CNCF 발표 기준 호스팅 프로젝트는 **231개**. cncf.io/projects 목록(2026-12-25 조회)에서 Graduated 41개, Incubating 38개를 셌고 나머지는 Sandbox다.\n- 기술사 관점 핵심: CNCF 단계는 \"기술의 좋고 나쁨\"이 아니라 **거버넌스·채택·보안 성숙도 신호**다. 기술 선택 근거로 쓰되 요구사항 적합성과 분리해 평가해야 한다.\n\n## 2. 조직과 성숙도 단계\n| 구분 | 역할·조건 |\n|---|---|\n| TOC | 기술 감독 위원회. 프로젝트 수락·승격·보관 투표(Incubating·Graduated는 2/3 초다수결) |\n| TAG | 기술 자문 그룹. 2025-05 재편으로 Developer Experience, Infrastructure, Operational Resilience, Security and Compliance, Workloads Foundation 5개 + AI 이니셔티브 |\n| Sandbox | 실험 단계. 메인테이너 최소 3명·조직 2곳 이상, TOC가 정기 심사 |\n| Incubating | TOC 스폰서 실사, 채택자 인터뷰 5~7곳, 2주 공개 의견 → gitvote |\n| Graduated | 운영 환경 채택 입증, 제3자 보안 감사, 거버넌스·행동강령 정비 후 같은 절차 |\n| Archived | 비활성·더는 권장하지 않음(예: OpenTracing, SMI, Keptn) |\n\n~~~text\nSandbox ──(실사·채택자 인터뷰·TOC 2/3)──▶ Incubating ──(보안 감사·거버넌스·TOC 2/3)──▶ Graduated\n   └──────────────(비활성·대체됨)──────────────▶ Archived ◀───────────────┘\n승격 소요: 스폰서 배정 후 최소 3개월, 통상 5~15개월 (contribute.cncf.io 기준)\n~~~\n\n### Landscape 범주 지도\n- landscape.cncf.io는 **App Definition and Development**(DB·스트리밍·빌드·CI/CD), **Orchestration and Management**(스케줄링·조정·서비스 메시·API 게이트웨이), **Runtime**(컨테이너 런타임·스토리지·네트워크), **Provisioning**(자동화·레지스트리·보안·키 관리), **Observability and Analysis**, **Platform**(인증 배포판·호스팅) 등으로 나눈다.\n- Landscape에는 CNCF 프로젝트가 아닌 제품·오픈소스도 실린다. 이 클러스터의 Calico는 Landscape에 있지만 CNCF 호스팅 프로젝트 목록에는 없다.\n\n## 3. 비교표 — 기능 단계 vs 프로젝트 단계 vs 인증\n| 구분 | 단위 | 결정 주체 | 의미 |\n|---|---|---|---|\n| Alpha·Beta·GA | API·기능 게이트 | SIG·KEP 승인 | 호환성 보장 수준, GA는 제거 불가 |\n| Sandbox·Incubating·Graduated | 프로젝트 전체 | CNCF TOC | 거버넌스·채택·보안 성숙도 |\n| Certified Kubernetes | 배포판·관리형 제품 | CNCF(적합성 테스트) | [Conformance] e2e 전부 통과 |\n| Kubernetes AI Conformance | AI 플랫폼 | CNCF | 2025-11-11 v1.0, GPU·분산 학습 스케줄링 등 최소 역량 |\n| KCSP·KTP | 서비스·교육 회사 | CNCF | 지원·교육 제공자 자격 |\n\n- 개인 인증: KCNA·KCSA·CKA·CKAD·CKS(이 5개 = **Kubestronaut**), PCA·ICA·CCA·CAPA·CGOA·CBA·OTCA·KCA, CNPA·CNPE(CNPE는 2025-11 출시), **CKNE**(2026-11-10 출시). 2027-02-15부터 CKNE가 Kubestronaut 요건에 추가된다.\n\n## 4. 실행 — 이 클러스터를 이루는 CNCF 프로젝트\n~~~sh\nkubectl get nodes -o json | jq -r '.items[0].status.nodeInfo | \"kubelet=\\(.kubeletVersion) runtime=\\(.containerRuntimeVersion)\"'\n# → kubelet=v1.37.0 runtime=containerd://2.3.4\nkubectl -n kube-system get pods -o json | jq -r '.items[].spec.containers[].image' | sed 's#.*/##; s#:.*##' | sort -u > comps.txt\nwhile read c; do\n  case \"$c\" in\n    node|kube-controllers) s=\"Calico($c) — CNCF 프로젝트 아님(Landscape 등재)\";;\n    kube-*) s=\"Kubernetes — Graduated\";;\n    etcd|coredns) s=\"$c — Graduated\";;\n    *) s=\"$c — 미분류\";;\n  esac\n  echo \"$s\"\ndone < comps.txt | LC_ALL=C sort -u\n# → Calico(kube-controllers) — CNCF 프로젝트 아님(Landscape 등재)\n# → Calico(node) — CNCF 프로젝트 아님(Landscape 등재)\n# → Kubernetes — Graduated\n# → coredns — Graduated\n# → etcd — Graduated\n~~~\n\n## 5. 실행 — 적합성(conformance)이 보는 것: GA API와 기능 단계\n- 적합성 테스트는 GA·필수 API의 동작만 본다. Alpha 기능, CRD 확장(Calico의 crd.projectcalico.org)은 대상이 아니다.\n~~~sh\nkubectl api-versions > av.txt\nfor gv in v1 apps/v1 batch/v1 networking.k8s.io/v1 policy/v1 rbac.authorization.k8s.io/v1 storage.k8s.io/v1 discovery.k8s.io/v1 admissionregistration.k8s.io/v1; do\n  grep -qx \"$gv\" av.txt || { echo \"없음: $gv\"; exit 1; }\ndone; echo \"GA 핵심 그룹 9개 모두 제공\"     # → GA 핵심 그룹 9개 모두 제공\ngrep -q '^crd.projectcalico.org/' av.txt && echo \"확장 그룹(Calico CRD)은 적합성 범위 밖\"\n# → 확장 그룹(Calico CRD)은 적합성 범위 밖\nkubectl get --raw /metrics | python3 -c '\nimport re,sys,collections\nc=collections.Counter()\nfor l in sys.stdin:\n    m=re.match(r\"kubernetes_feature_enabled\\{name=\\\"[^\\\"]+\\\",stage=\\\"([A-Z]*)\\\"\\} (\\d)\",l)\n    if m: c[(m.group(1) or \"GA\", m.group(2))]+=1\nprint(\"Alpha 켜짐:\", c[(\"ALPHA\",\"1\")], \"/ GA 게이트 꺼짐:\", c[(\"GA\",\"0\")])'\n# → Alpha 켜짐: 0 / GA 게이트 꺼짐: 0\n~~~\n\n## 6. 실행 — 기술 선택 가중치 평가와 민감도\n~~~python\ncrit = {'성숙도': .25, '커뮤니티 다양성': .20, '기능 적합': .25, '운영 부담(낮을수록 5)': .15, '출구 전략': .15}\ncand = {  # 1~5점, 가상의 예 (조직 요구에 맞춰 채점)\n    'A(Graduated, 다벤더)': [5, 5, 3, 3, 4],\n    'B(Incubating, 기능 풍부)': [3, 3, 5, 3, 3],\n    'C(상용, 단일 벤더)': [4, 1, 5, 4, 1],\n}\ndef rank(w):\n    s = {k: sum(x * y for x, y in zip(v, w)) for k, v in cand.items()}\n    return sorted(s.items(), key=lambda kv: -kv[1])\nfor k, v in rank(list(crit.values())):\n    print(f'{k}: {v:.2f}')\nflips = 0\nfor i in range(len(crit)):           # 기준 하나씩 가중치 +0.10 후 재정규화\n    w = list(crit.values()); w[i] += .10; t = sum(w); w = [x / t for x in w]\n    flips += rank(w)[0][0] != rank(list(crit.values()))[0][0]\nprint('1위가 바뀌는 시나리오:', flips, '/', len(crit))\n# → A(Graduated, 다벤더): 4.05\n# → B(Incubating, 기능 풍부): 3.50\n# → C(상용, 단일 벤더): 3.20\n# → 1위가 바뀌는 시나리오: 0 / 5\n~~~\n\n## 7. 실무 연결·최신 동향\n- 2025 졸업(공식 발표 확인): CubeFS(01-21), in-toto(04-23), Knative(10-08), Crossplane(11-06). 2026 졸업: Dragonfly(01-14), Kyverno(03-24), OpenTelemetry(05-21), Cloud Native Buildpacks(08-11), Kubeflow(08-17), Karmada(09-08), KubeVirt·NATS(11-10). 같은 해 Incubating 승격: HAMi, CloudNativePG, k8gb, Meshery, Open Cluster Management.\n- 흐름: 졸업 프로젝트가 오케스트레이션 핵심에서 **AI(Kubeflow), 플랫폼 API(Crossplane), 멀티클러스터(Karmada), VM(KubeVirt)** 으로 넓어졌다. Kubernetes AI Conformance(2025-11 v1.0)와 Sandbox의 llm-d 등 AI 추론 계층도 빠르게 들어온다.\n- 보관(Archived) 목록 페이지는 보관 날짜를 보여 주지 않는다. 쓰는 프로젝트가 보관되면 보안 패치가 끊기므로 플랫폼 팀은 분기마다 의존 프로젝트의 단계·릴리스 주기를 점검하는 목록을 둔다.\n- 벤더 변화도 위험이다. 2025-09 Bitnami 무료 이미지·차트 축소는 CNCF Helm 자체와 무관했지만 차트 의존 조직에 미러링·이전 작업을 강제했다(상세는 ec-helm).\n\n> 기술사 포인트: \"CNCF 생태계\" 문제는 ① 재단·TOC·TAG 구조 ② 성숙도 단계와 승격 기준 ③ Landscape 범주 지도 ④ 인증(적합성·개인) ⑤ 가중치 기반 선택 기준표 ⑥ 최신 졸업 동향 순으로 쓰고, 결론에서 \"단계는 신호일 뿐, 요구 적합성과 출구 전략으로 결정\"을 견해로 제시한다.",
 "sum": "CNCF는 TOC가 Sandbox→Incubating→Graduated 단계를 실사·채택자 인터뷰·2/3 투표로 결정하는 중립 재단이며, Landscape는 비CNCF 제품까지 담은 생태계 지도다. 적합성 인증은 GA API 동작 호환만 보증하므로, 도구 선택은 성숙도·커뮤니티 다양성·기능 적합·운영 부담·출구 전략을 가중치로 평가하고 민감도까지 확인한다.",
 "essay": {
  "q": "클라우드 네이티브 기술 도입 시 CNCF 생태계를 활용한 기술 선정 방안을 설명하시오. 가. CNCF 조직과 프로젝트 성숙도 단계 및 승격 기준 나. CNCF Landscape와 쿠버네티스 인증 프로그램(적합성·개인 인증) 다. 기술 선정 기준표와 최신 동향을 반영한 견해",
  "intro": "쿠버네티스 위 도구가 수천 개로 늘어나 \"무엇을 고를지\"가 플랫폼 아키텍처의 핵심 위험이 되었고, CNCF 성숙도·적합성 인증은 그 판단의 공개 신호다.",
  "body": [
   "TOC·TAG(2025 재편 5개) 구조와 Sandbox(메인테이너 3명·2개 조직)→Incubating→Graduated(실사·채택자 인터뷰 5~7곳·보안 감사·TOC 2/3) 및 Archived",
   "Landscape 범주(앱 정의·오케스트레이션·런타임·프로비저닝·관측·플랫폼)와 CNCF 프로젝트의 차이, Certified Kubernetes 적합성([Conformance] e2e·Sonobuoy·현재+2개 버전), AI Conformance, Kubestronaut 등 개인 인증",
   "기능 단계(Alpha·Beta·GA)와 프로젝트 단계의 구분, 가중치 기준표(성숙도·커뮤니티 다양성·기능 적합·운영 부담·출구 전략)와 민감도 분석",
   "2025~2026 졸업(Crossplane·Knative·OpenTelemetry·Kyverno·Kubeflow·Karmada·KubeVirt 등)과 AI·플랫폼 계층 확장, 보관·벤더 정책 변화 위험"
  ],
  "concl": "성숙도 단계는 출발 신호일 뿐이며, 요구 적합성·운영 역량·출구 전략을 가중치로 명시하고 분기마다 재평가하는 거버넌스가 지속 가능한 선택을 만든다.",
  "kw": [
   "TOC",
   "Sandbox",
   "Incubating",
   "Graduated",
   "채택자",
   "보안 감사",
   "Landscape",
   "적합성",
   "가중치"
  ]
 },
 "rel": [
  "ec-platform-engineering",
  "ec-answer-writing",
  "ar-k8s-overview"
 ]
},
{
 "id": "ec-helm",
 "s": "ec",
 "area": "배포·GitOps",
 "title": "Helm 패키지 관리",
 "kw": [
  "Chart.yaml",
  "values",
  "Go 템플릿",
  "Sprig",
  "release Secret",
  "훅",
  "3-way merge",
  "OCI"
 ],
 "cues": [
  [
   "Helm 차트의 구성 파일과 각 역할은?",
   "① Chart.yaml: apiVersion v2, name, version(차트 SemVer), appVersion, dependencies ② values.yaml: 기본 설정값 ③ templates/: Go 템플릿 매니페스트, _helpers.tpl은 named template(define/include) ④ crds/: 최초 설치 때만 적용되고 업그레이드·삭제는 안 됨 ⑤ templates/tests/: helm test 훅 ⑥ .helmignore·values.schema.json(JSON 스키마 검증)."
  ],
  [
   "values 우선순위와 null의 의미는?",
   "차트 values.yaml < 부모 차트의 하위 차트 값 < -f 파일(뒤에 준 파일이 우선) < --set 계열 순으로 깊은 병합(deep merge)된다. 맵은 키 단위로 병합되지만 리스트는 통째로 교체된다. 값을 null로 주면 기본값 키가 삭제되어 템플릿이 빈 값을 렌더링할 수 있다."
  ],
  [
   "Helm 3는 릴리스 상태를 어디에 어떻게 저장하나?",
   "릴리스 네임스페이스의 Secret(type helm.sh/release.v1, 이름 sh.helm.release.v1.<릴리스>.v<리비전>)에 저장한다. 데이터는 릴리스 JSON(차트·값·렌더링 매니페스트·상태)을 gzip 후 base64한 것이라 Secret의 base64까지 두 번 디코드해야 읽힌다. 레이블 owner=helm·status·version으로 이력을 찾고 --history-max로 보관 개수를 제한한다. 1MiB Secret 한도가 대형 차트의 함정이다."
  ],
  [
   "helm upgrade의 3-way merge는 수동 드리프트를 어떻게 다루나?",
   "이전 릴리스 매니페스트(원본), 클러스터 현재 상태(live), 새 매니페스트(목표) 셋을 비교해 패치를 만든다. kubectl scale처럼 차트가 관리하는 필드를 손으로 바꾸면 다음 upgrade가 목표값으로 되돌린다. 차트에 없는 필드는 보존된다. Helm 4는 새 설치에 서버 측 적용(SSA)을 기본으로 쓴다."
  ],
  [
   "Helm 훅의 종류와 삭제 정책, 실패 시 동작은?",
   "pre/post-install, pre/post-upgrade, pre/post-rollback, pre/post-delete, test. helm.sh/hook-weight로 순서, hook-delete-policy(before-hook-creation 기본, hook-succeeded, hook-failed)로 정리한다. 훅 리소스는 릴리스 리소스로 추적되지 않아 uninstall로 지워지지 않는다. pre-upgrade 훅이 실패하면 리비전이 failed로 남고, --atomic(Helm 4는 --rollback-on-failure)이면 직전 정상 리비전으로 자동 롤백한다."
  ],
  [
   "Helm 4의 주요 변화와 Helm 3 지원 종료 일정은?",
   "v4.0.0은 2025-11-12 출시. 새 설치에 SSA 기본, kstatus 기반 대기, WebAssembly 플러그인과 플러그인화된 post-renderer, --atomic→--rollback-on-failure·--force→--force-replace 이름 변경, OCI 다이제스트 설치, 실험적 Chart API v3. Helm 3는 2026-09-09 마지막 기능 릴리스 후 보안 수정만 2027-02-10까지(2026-06 공지로 연장)."
  ]
 ],
 "notes": "## 1. 개념\n- **Helm**은 매니페스트를 **차트**(템플릿+기본값)로 묶어 배포하고 **릴리스**(이름·리비전·상태)로 추적하는 패키지 관리자다. CNCF Graduated(2018-06 수락, 2020-05 졸업).\n- Helm 3(2019)에서 Tiller가 제거되어 클라이언트가 사용자 kubeconfig 권한으로 직접 적용한다. 이 환경은 helm v3.22.2.\n\n## 2. 구조와 원리\n~~~text\nhelm install/upgrade → ① 차트·의존성 로드 → ② values 병합(차트 < -f < --set)\n→ ③ Go 템플릿+Sprig 렌더링(.Values .Release .Capabilities) → ④ 종류별 정렬 → ⑤ pre-* 훅\n→ ⑥ 생성/패치(3-way merge) → ⑦ post-* 훅 → ⑧ Secret sh.helm.release.v1.<이름>.v<N> 기록\n~~~\n| 구성요소 | 역할 | 함정 |\n|---|---|---|\n| Chart.yaml | name·version·appVersion·dependencies | version과 appVersion 혼동 |\n| values.yaml·schema | 기본값과 JSON 스키마 검증 | 리스트는 교체됨 |\n| _helpers.tpl | define/include 재사용 | nindent 들여쓰기 |\n| crds/ | 최초 설치 때만 적용 | 업그레이드·삭제 안 됨 |\n| 훅·tests/ | 마이그레이션·검증 Job/Pod | 릴리스 리소스로 추적 안 됨 |\n\n- 템플릿 함수: required·default·toYaml·nindent·tpl·lookup(helm template에서는 빈 값). 배포는 index.yaml 저장소 또는 **OCI 레지스트리**(oci://).\n\n## 3. 실행 — create·lint·template과 values 우선순위\n~~~sh\nhelm create web >/dev/null\nhelm lint web | tail -1                                  # → 1 chart(s) linted, 0 chart(s) failed\nhelm template r1 web | grep '^kind:' | sort -u | tr '\\n' ' '; echo\n# → kind: Deployment kind: Pod kind: Service kind: ServiceAccount \nprintf 'replicaCount: 3\\nimage:\\n  repository: nginx\\n  tag: 1.29-alpine\\n' > prod.yaml\nhelm template r1 web -f prod.yaml --set replicaCount=5 --show-only templates/deployment.yaml | grep -E 'replicas:|image:' | sed 's/^ *//'\n# → replicas: 5\n# → image: \"nginx:1.29-alpine\"\nhelm template r1 web --set service.port=null --show-only templates/service.yaml | grep -c 'port: $'   # → 1\nprintf '{{ required \"image.digest 값이 필요합니다\" .Values.image.digest }}\\n' > web/templates/req.yaml\nhelm template r1 web 2>&1 | grep -o 'image.digest 값이 필요합니다' || true   # → image.digest 값이 필요합니다\n~~~- test 훅 Pod도 렌더링되고(Pod 1), --set이 -f를 이기며, null은 기본값 키를 지워 port가 빈다.\n\n## 4. 실행 — install·upgrade·rollback과 릴리스 Secret, 드리프트\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nhelm create web >/dev/null\ncat > small.yaml <<'EOF'\nimage: {repository: nginx, tag: 1.29-alpine, pullPolicy: IfNotPresent}\nresources: {requests: {cpu: 10m, memory: 16Mi}, limits: {memory: 64Mi}}\nEOF\nH=\"-n $TID -f small.yaml --wait --timeout 180s\"\nhelm install web ./web $H >/dev/null\nhelm upgrade web ./web $H --set replicaCount=2 >/dev/null\nhelm rollback web 1 -n $TID --wait --timeout 180s >/dev/null\nhelm history web -n $TID -o json | jq -r '.[] | \"\\(.revision) \\(.status) \\(.description)\"'\n# → 1 superseded Install complete\n# → 2 superseded Upgrade complete\n# → 3 deployed Rollback to 1\nkubectl -n $TID get secret -l owner=helm,name=web -o json | jq -r '.items[] | \"\\(.metadata.name) \\(.type) \\(.metadata.labels.status)\"'\n# → sh.helm.release.v1.web.v1 helm.sh/release.v1 superseded\n# → sh.helm.release.v1.web.v2 helm.sh/release.v1 superseded\n# → sh.helm.release.v1.web.v3 helm.sh/release.v1 deployed\nkubectl -n $TID get secret sh.helm.release.v1.web.v3 -o jsonpath='{.data.release}' | base64 -d | base64 -d | gzip -dc \\\n  | jq -r '\"\\(.name) v\\(.version) \\(.info.status) chart=\\(.chart.metadata.version) replicas=\\(.config.replicaCount // \"기본값\")\"'\n# → web v3 deployed chart=0.1.0 replicas=기본값\nkubectl -n $TID scale deploy web --replicas=3 >/dev/null           # 손으로 드리프트\nhelm upgrade web ./web $H --history-max 2 >/dev/null\necho \"upgrade 후 replicas=$(kubectl -n $TID get deploy web -o jsonpath='{.spec.replicas}')\"   # → upgrade 후 replicas=1\nkubectl -n $TID get secret -l owner=helm,name=web -o name | wc -l | xargs echo \"보관 리비전 수:\"   # → 보관 리비전 수: 2\n~~~\n\n## 5. 실행 — 훅·helm test·실패와 자동 롤백\n~~~yaml\n# file: hk/templates/migrate-job.yaml\napiVersion: batch/v1\nkind: Job\nmetadata:\n  name: {{ .Release.Name }}-migrate\n  annotations:\n    \"helm.sh/hook\": pre-upgrade\n    \"helm.sh/hook-weight\": \"-5\"\n    \"helm.sh/hook-delete-policy\": before-hook-creation,hook-succeeded\nspec:\n  backoffLimit: 0\n  template:\n    spec:\n      restartPolicy: Never\n      terminationGracePeriodSeconds: 0\n      containers:\n      - {name: m, image: nginx:1.29-alpine, imagePullPolicy: IfNotPresent, resources: {requests: {cpu: 10m}},\n         command: [\"sh\", \"-c\", \"test {{ .Values.migrate.fail }} != true\"]}\n~~~\n~~~sh\nmkdir -p hk/templates/tests\nprintf 'apiVersion: v2\\nname: hk\\nversion: 0.1.0\\n' > hk/Chart.yaml\nprintf 'message: hello\\nmigrate:\\n  fail: false\\n' > hk/values.yaml\nprintf 'apiVersion: v1\\nkind: ConfigMap\\nmetadata: {name: \"{{ .Release.Name }}-cfg\"}\\ndata: {message: {{ .Values.message | quote }}}\\n' > hk/templates/cm.yaml\ncat > hk/templates/tests/check.yaml <<'EOF'\napiVersion: v1\nkind: Pod\nmetadata: {name: \"{{ .Release.Name }}-check\", annotations: {\"helm.sh/hook\": test}}\nspec:\n  restartPolicy: Never\n  terminationGracePeriodSeconds: 0\n  containers:\n  - {name: c, image: nginx:1.29-alpine, imagePullPolicy: IfNotPresent, command: [\"sh\", \"-c\", \"test $M = hello\"],\n     env: [{name: M, valueFrom: {configMapKeyRef: {name: \"{{ .Release.Name }}-cfg\", key: message}}}]}\nEOF\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nhelm install h hk -n $TID --wait --timeout 120s >/dev/null\nhelm test h -n $TID --timeout 150s >/dev/null && echo \"helm test 통과\"          # → helm test 통과\nhelm upgrade h hk -n $TID --set message=v2 --wait --timeout 150s >/dev/null\nkubectl -n $TID get job h-migrate >/dev/null 2>&1 || echo \"hook-succeeded → 훅 Job 삭제됨\"   # → hook-succeeded → 훅 Job 삭제됨\nhelm upgrade h hk -n $TID --set message=v3 --set migrate.fail=true --atomic --timeout 150s >/dev/null 2>err.txt || true\ngrep -o 'has been rolled back due to atomic being set' err.txt          # → has been rolled back due to atomic being set\ngrep -o 'BackoffLimitExceeded' err.txt                                   # → BackoffLimitExceeded\nhelm history h -n $TID -o json | jq -r '.[] | \"\\(.revision) \\(.status)\"'\n# → 1 superseded\n# → 2 superseded\n# → 3 failed\n# → 4 deployed\necho \"현재 message=$(kubectl -n $TID get cm h-cfg -o jsonpath='{.data.message}')\"   # → 현재 message=v2\n~~~\n- 실패한 리비전 3은 failed로 남고, --atomic이 리비전 2 상태로 되돌린 리비전 4를 만든다.\n\n(이 환경에서는 실행하지 않음: Helm 4 바이너리가 없음)\n~~~sh-norun\nhelm upgrade web ./web --server-side=true --rollback-on-failure   # SSA 강제, 구 --atomic\n~~~\n\n## 6. 실무 연결·최신 동향\n- 장애 사례: pending-upgrade로 멈춘 리비전이 다음 upgrade를 막음, templates/의 CRD가 uninstall 때 CR까지 삭제, Secret 1MiB 초과. 플랫폼 팀은 라이브러리 차트(type: library)·schema 검증·GitOps 조정으로 표준화한다(상세는 ec-gitops).\n- **Helm 4**(v4.0.0, 2025-11-12): 새 설치 SSA 기본, kstatus 대기, WebAssembly 플러그인, post-renderer 플러그인화, --atomic→--rollback-on-failure, 실험적 Chart API v3. v2 차트는 그대로 동작.\n- **Helm 3 종료**: 마지막 기능 릴리스 2026-09-09, 보안 수정 2027-02-10까지(2026-06 공지로 3개월 연장). 2026-12-07 보안 릴리스 v4.3.3·v3.22.2.\n- 2025-09 Bitnami 공개 이미지·차트 축소는 Helm과 무관하지만 차트 미러링·이전을 강제한 공급망 사건이다.\n\n> 기술사 포인트: Helm은 \"템플릿 엔진 + 릴리스 상태 관리자\"로 정의하고, 렌더링 파이프라인 그림·values 우선순위·release Secret 구조·3-way merge·훅 순서를 구조도와 표로 제시한 뒤, 템플릿 복잡성 한계와 Kustomize·GitOps 결합을 견해로 쓴다.",
 "sum": "Helm은 차트(Go 템플릿+values)를 렌더링해 적용하고, 릴리스 리비전을 네임스페이스의 Secret(sh.helm.release.v1, gzip+base64 JSON)에 기록해 upgrade·rollback을 지원한다. values는 차트<-f<--set 순으로 깊은 병합되고, upgrade는 3-way merge로 드리프트를 되돌리며, 훅 실패 시 --atomic이 자동 롤백한다. Helm 4는 SSA 기본·WASM 플러그인을 도입했고 Helm 3 보안 지원은 2027-02-10에 끝난다.",
 "essay": {
  "q": "쿠버네티스 애플리케이션 패키지 관리 도구 Helm에 대하여 설명하시오. 가. 차트 구조와 렌더링·설치 과정 나. 릴리스 상태 저장, 업그레이드(3-way merge)와 롤백·훅 동작 다. Helm 4 변화와 운영상 한계 및 개선 방안",
  "intro": "수십 개 매니페스트를 환경별로 반복 배포하는 문제를 템플릿과 릴리스 이력으로 해결한 사실상 표준 패키지 관리자가 Helm이다.",
  "body": [
   "차트 구성(Chart.yaml·values·templates·_helpers·crds·tests·schema)과 렌더링 파이프라인(values 병합 → Go 템플릿·Sprig → 정렬 → 훅 → 적용 → 기록)",
   "values 우선순위(차트 < -f < --set, 리스트 교체·null 삭제)와 release Secret(sh.helm.release.v1, 이중 base64·gzip, history-max, 1MiB 한도)",
   "3-way merge에 의한 드리프트 복구, 훅 종류·weight·delete-policy, pre-upgrade 실패 시 failed 리비전과 --atomic 롤백, helm test",
   "Helm 4(SSA 기본·kstatus·WASM 플러그인·rollback-on-failure·OCI 다이제스트)와 Helm 3 종료 일정, 템플릿 복잡성·CRD 관리 한계 및 라이브러리 차트·스키마·GitOps 결합"
  ],
  "concl": "Helm은 배포 단위를 버전으로 다루게 해 주지만 템플릿 남용은 또 다른 코드 부채이므로, 라이브러리 차트·스키마 검증·SSA·GitOps 조정을 함께 설계해야 한다.",
  "kw": [
   "Chart.yaml",
   "values",
   "템플릿",
   "release Secret",
   "3-way merge",
   "훅",
   "atomic",
   "Helm 4",
   "SSA"
  ]
 },
 "rel": [
  "ec-kustomize",
  "ec-gitops",
  "ar-api-machinery"
 ]
},
{
 "id": "ec-kustomize",
 "s": "ec",
 "area": "배포·GitOps",
 "title": "Kustomize와 매니페스트 관리 전략",
 "kw": [
  "base",
  "overlay",
  "전략적 병합 패치",
  "JSON 6902",
  "components",
  "configMapGenerator",
  "replacements",
  "ApplySet"
 ],
 "cues": [
  [
   "Kustomize의 base·overlay 모델과 Helm 템플릿 방식의 근본 차이는?",
   "Kustomize는 템플릿 없이 유효한 YAML(base)에 overlay가 변환(namePrefix·labels·images·replicas·patches)을 겹쳐 결과를 만든다. 입력이 항상 적용 가능한 매니페스트라 검토·diff가 쉽고 변수 문법이 없다. 대신 패키징·릴리스 이력·조건 분기가 없어 배포 상태 관리는 kubectl apply나 GitOps에 맡긴다."
  ],
  [
   "전략적 병합 패치와 JSON 6902 패치는 언제 각각 쓰나?",
   "전략적 병합 패치는 부분 YAML을 겹치며 containers처럼 patchMergeKey(name)가 있는 리스트를 키로 병합한다. CRD는 병합 메타데이터가 없어 리스트가 통째로 바뀐다. JSON 6902는 op(add·remove·replace·move·copy·test)와 경로로 정확한 위치를 바꿔 CRD·리스트 인덱스·필드 삭제에 쓴다. 현재는 둘 다 patches 필드 하나로 쓴다."
  ],
  [
   "configMapGenerator의 해시 접미사가 롤링 업데이트를 일으키는 원리와 부작용은?",
   "생성된 ConfigMap 이름에 내용 해시가 붙고 참조하는 Deployment의 configMapRef 이름도 함께 바뀐다. 파드 템플릿이 바뀌니 새 ReplicaSet이 만들어져 롤링된다. 부작용은 옛 ConfigMap이 쌓이는 것인데, 이를 prune하면 rollout undo한 옛 파드가 없는 ConfigMap을 참조해 CreateContainerConfigError로 멈춘다."
  ],
  [
   "components와 replacements는 무엇을 해결하나?",
   "components(kind: Component, v1alpha1)는 여러 overlay가 골라 쓰는 선택 기능 묶음(예: 프로브·모니터링)이다. 상속 트리로는 조합 폭발이 나는 문제를 믹스인으로 해결한다. replacements는 폐기된 vars를 대체해 한 리소스의 필드 값(서비스 이름 등)을 다른 리소스의 필드로 복사한다."
  ],
  [
   "Helm과 Kustomize를 함께 쓰는 방법 두 가지는?",
   "① kustomization의 helmCharts 필드로 로컬·원격 차트를 렌더링하고 patches로 후처리(kubectl kustomize --enable-helm 필요, helm 바이너리 사용) ② helm install --post-renderer에 표준입력을 받아 kustomize 결과를 내는 실행 파일을 지정. Helm 4에서는 post-renderer가 플러그인 이름을 받는다."
  ],
  [
   "Helm·Kustomize·Jsonnet·CUE·KCL 선택 기준은?",
   "Helm: 외부 배포용 패키징·릴리스 이력. Kustomize: 사내 매니페스트의 환경별 차이를 템플릿 없이 관리. Jsonnet: 데이터 템플릿 언어로 대규모 생성(Tanka). CUE: 타입·제약 통합으로 검증 강함(Timoni). KCL: CNCF Sandbox 구성 언어로 스키마·정책 내장. 표현력이 클수록 검토 난도와 학습 비용이 커진다."
  ]
 ],
 "notes": "## 1. 개념\n- **Kustomize**는 템플릿 없는(template-free) 사용자화 도구로, 유효한 YAML(base)에 overlay가 변환기를 겹친다. kubectl 1.14부터 내장(kubectl kustomize, apply -k), 이 환경 kubectl v1.37.0에는 kustomize v5.8.1.\n- SIG CLI 하위 프로젝트이며 릴리스 상태를 저장하지 않는다. 적용·prune·드리프트 관리는 kubectl이나 GitOps 몫이다.\n\n## 2. 구조와 원리\n~~~text\nbase/ ◀── overlays/dev  (nameSuffix·namespace·generator merge)\n      ◀── overlays/prod (namePrefix·replicas·images·patches) ──▶ components/probes (믹스인)\n처리: resources → generators → 변환기(이름·레이블·이미지·replicas) → patches → replacements → 이름 참조 갱신\n~~~\n| 기능 | 필드 | 용도 |\n|---|---|---|\n| 이름·레이블 | namePrefix·nameSuffix·namespace·labels | 환경별 이름, 구 commonLabels 대체 |\n| 이미지·복제 수 | images·replicas | 태그·다이제스트 교체 |\n| 패치 | patches(전략적 병합·JSON 6902) | 부분 YAML 또는 op·path |\n| 생성기 | configMapGenerator·secretGenerator | 해시 접미사로 롤링 유도 |\n| 조합·값 복사 | components·replacements | 믹스인, 구 vars 대체 |\n| 헬름 | helmCharts(--enable-helm) | 차트 렌더링 후 후처리 |\n\n~~~yaml\n# file: base/kustomization.yaml\nresources: [deployment.yaml]\nlabels:\n- pairs: {app.kubernetes.io/name: shop}\n  includeSelectors: true\nconfigMapGenerator:\n- name: shop-config\n  literals: [GREETING=hello]\n~~~\n~~~yaml\n# file: base/deployment.yaml\napiVersion: apps/v1\nkind: Deployment\nmetadata: {name: shop}\nspec:\n  replicas: 1\n  selector: {matchLabels: {app: shop}}\n  template:\n    metadata: {labels: {app: shop}}\n    spec:\n      terminationGracePeriodSeconds: 0\n      containers:\n      - {name: web, image: nginx:1.29-alpine, imagePullPolicy: IfNotPresent, resources: {requests: {cpu: 10m, memory: 16Mi}},\n         envFrom: [{configMapRef: {name: shop-config}}], env: [{name: SVC, value: placeholder}]}\n---\napiVersion: v1\nkind: Service\nmetadata: {name: shop}\nspec: {selector: {app: shop}, ports: [{port: 80}]}\n~~~\n~~~yaml\n# file: overlays/prod/kustomization.yaml\nresources: [../../base]\ncomponents: [../../components/probes]\nnamePrefix: prod-\nreplicas: [{name: shop, count: 3}]\nimages: [{name: nginx, newTag: 1.29.4-alpine}]\nconfigMapGenerator:\n- {name: shop-config, behavior: merge, literals: [GREETING=hello-prod]}\npatches:\n- patch: |-\n    apiVersion: apps/v1\n    kind: Deployment\n    metadata: {name: shop}\n    spec: {template: {spec: {containers: [{name: web, resources: {limits: {memory: 128Mi}}}]}}}\n- target: {kind: Service, name: shop}\n  patch: |-\n    - {op: add, path: /spec/ports/0/name, value: http}\nreplacements:\n- source: {kind: Service, name: shop}\n  targets:\n  - select: {kind: Deployment}\n    fieldPaths:\n    - spec.template.spec.containers.[name=web].env.[name=SVC].value\n~~~\n~~~yaml\n# file: components/probes/kustomization.yaml\napiVersion: kustomize.config.k8s.io/v1alpha1\nkind: Component\npatches:\n- target: {kind: Deployment}\n  patch: |-\n    - {op: add, path: /spec/template/spec/containers/0/readinessProbe, value: {httpGet: {path: /, port: 80}, periodSeconds: 5}}\n~~~\n~~~yaml\n# file: overlays/dev/kustomization.yaml\nnamespace: ec-kustomize\nresources: [../../base]\nnameSuffix: -dev\nconfigMapGenerator:\n- {name: shop-config, behavior: merge, literals: [GREETING=hello-dev]}\n~~~\n\n## 3. 실행 — overlay 렌더링과 변환 결과 확인\n~~~sh\nkubectl kustomize overlays/prod > out.yaml\ngrep -E 'replicas:|image:|name: prod-shop-config|memory: 128Mi|periodSeconds|value: prod-shop|name: http' out.yaml | sed 's/^ *//; s/^- //'\n# → name: prod-shop-config-mtd7kb946t\n# → name: http\n# → replicas: 3\n# → value: prod-shop\n# → name: prod-shop-config-mtd7kb946t\n# → image: nginx:1.29.4-alpine\n# → periodSeconds: 5\n# → memory: 128Mi\ngrep -c 'app.kubernetes.io/name: shop' out.yaml                  # → 6\nmkdir -p legacy && cp base/deployment.yaml legacy/\nprintf 'resources: [deployment.yaml]\\ncommonLabels: {team: a}\\n' > legacy/kustomization.yaml\nkubectl kustomize legacy 2>&1 | grep -o \"'commonLabels' is deprecated. Please use 'labels' instead\"\n# → 'commonLabels' is deprecated. Please use 'labels' instead\n~~~\n- 해시 접미사는 ConfigMap 내용에서 계산되어 내용이 같으면 매번 같다. replacements가 서비스 이름을 env에 복사했고, component가 프로브를, JSON 6902가 포트 이름을 넣었다.\n\n## 4. 실행 — 해시 접미사 롤링, ApplySet prune, 그리고 롤백 함정\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nexport KUBECTL_APPLYSET=true\nkubectl apply -k overlays/dev --prune --applyset=shop-dev -n $TID | grep configmap   # → configmap/shop-config-dev-7g22ghbk7h created\nkubectl -n $TID rollout status deploy/shop-dev --timeout=180s >/dev/null\nsed -i 's/GREETING=hello-dev/GREETING=hello-dev-v2/' overlays/dev/kustomization.yaml\nkubectl apply -k overlays/dev --prune --applyset=shop-dev -n $TID | grep configmap\n# → configmap/shop-config-dev-5db5bk64g8 created\n# → configmap/shop-config-dev-7g22ghbk7h pruned\nkubectl -n $TID rollout status deploy/shop-dev --timeout=180s >/dev/null\necho \"ReplicaSet 수: $(kubectl -n $TID get rs -o name | wc -l)\"          # → ReplicaSet 수: 2\nkubectl -n $TID rollout undo deploy/shop-dev >/dev/null 2>&1\nfor i in $(seq 30); do kubectl -n $TID get pods -o yaml | grep -q CreateContainerConfigError && break; sleep 2; done\nkubectl -n $TID get pods -o yaml | grep -o 'reason: CreateContainerConfigError' | sort -u   # → reason: CreateContainerConfigError\n~~~\n- 해시가 바뀌면 파드 템플릿이 바뀌어 새 ReplicaSet이 생긴다. ApplySet(부모 Secret에 소속 GroupKind 기록)이 옛 ConfigMap을 지웠으므로 rollout undo로 돌아간 옛 파드는 시작하지 못한다. 롤백은 Git 되돌리기 + 재적용으로 하거나 옛 생성물을 몇 세대 보존한다.\n\n## 5. 실행 — Helm 차트 + Kustomize 후처리\n~~~sh\nhelm create web >/dev/null && mkdir charts && mv web charts/\ncat > kustomization.yaml <<'EOF'\nhelmGlobals: {chartHome: charts}\nhelmCharts:\n- {name: web, releaseName: shop, valuesInline: {image: {repository: nginx, tag: 1.29-alpine}}}\npatches:\n- target: {kind: Deployment}\n  patch: |-\n    - {op: add, path: /spec/template/spec/securityContext, value: {runAsNonRoot: true}}\n- patch: |-\n    $patch: delete\n    apiVersion: v1\n    kind: Pod\n    metadata: {name: shop-web-test-connection}\nEOF\nkubectl kustomize --enable-helm . | grep -E '^kind:|runAsNonRoot' | sed 's/^ *//' | tr '\\n' ' '; echo\n# → kind: ServiceAccount kind: Service kind: Deployment runAsNonRoot: true \nmkdir pr && printf 'resources: [all.yaml]\\ncommonAnnotations: {team: payments}\\n' > pr/kustomization.yaml\nprintf '#!/bin/sh\\ncd \"$(dirname \"$0\")\" && cat > all.yaml && kubectl kustomize .\\n' > pr/kpost.sh && chmod +x pr/kpost.sh\nhelm template shop charts/web --post-renderer ./pr/kpost.sh | grep -c 'team: payments'   # → 4\n~~~\n\n## 6. 비교표 — 매니페스트 관리 도구\n| 도구 | 방식 | 강점 | 약점 |\n|---|---|---|---|\n| Helm | Go 템플릿 + 릴리스 | 패키징·배포 이력·생태계 | 템플릿 가독성, 리스트 병합 불가 |\n| Kustomize | 패치·변환(템플릿 없음) | 입력이 유효 YAML, diff 쉬움 | 조건·반복 표현 부족 |\n| Jsonnet(Tanka) | 데이터 템플릿 언어 | 함수·상속으로 대량 생성 | 학습 비용, 디버깅 |\n| CUE(Timoni) | 타입·제약 통합 | 스키마 검증 강함 | 생태계 작음 |\n| KCL | 구성 언어(CNCF Sandbox, 2023-09 수락) | 스키마·정책 내장 | 도구 체인 성숙도 |\n\n## 7. 실무 연결·최신 동향\n- 환경 분기: overlay 디렉터리(dev·stg·prod)가 기본, 브랜치별 환경은 드리프트로 비권장, 기능 조합은 components. 승격은 images 태그만 바꾸는 PR(상세는 ec-gitops).\n- 장애 사례: CRD 리스트를 전략적 병합해 통째로 덮어씀, includeSelectors 변경으로 불변 셀렉터가 바뀌어 적용 거부, secretGenerator 원문 커밋.\n- v5에서 commonLabels·patchesStrategicMerge·patchesJson6902·vars는 폐기 경고(위 실행으로 확인), kustomize edit fix로 변환. ApplySet prune은 KUBECTL_APPLYSET으로 켜는 kubectl 실험 기능이고 GitOps 도구는 자체 prune을 쓴다.\n\n> 기술사 포인트: Kustomize는 \"템플릿 없는 선언적 사용자화\"로 정의하고 base·overlay·component 구조도, 패치 2종 비교, 생성기 해시와 롤링·prune 트레이드오프를 쓴 뒤, Helm(외부 패키징)+Kustomize(사내 환경 차이)+GitOps(조정) 조합을 견해로 제시한다.",
 "sum": "Kustomize는 유효한 YAML(base)에 overlay가 이름·레이블·이미지·패치(전략적 병합·JSON 6902)·components·replacements를 겹쳐 템플릿 없이 환경별 매니페스트를 만든다. configMapGenerator 해시 접미사는 설정 변경을 롤링으로 이어 주지만 옛 생성물 prune은 롤백을 깨뜨린다. Helm 차트는 helmCharts나 post-renderer로 후처리할 수 있고, 표현력과 검토 용이성 사이에서 Helm·Jsonnet·CUE·KCL과 비교해 선택한다.",
 "essay": {
  "q": "쿠버네티스 매니페스트의 환경별 구성 관리 방안을 설명하시오. 가. Kustomize의 구조(base·overlay·component)와 패치·생성기 동작 나. Helm·Jsonnet·CUE·KCL 등과의 비교 다. 환경 분기·승격 전략과 운영상 함정 및 견해",
  "intro": "같은 애플리케이션을 개발·운영 등 여러 환경에 배포하면 매니페스트 복제와 드리프트가 생기며, 이를 템플릿 없이 해결하는 방식이 Kustomize다.",
  "body": [
   "base·overlay·component 구조와 처리 순서(resources → generators → 변환기 → patches → replacements), kubectl 내장(v1.37.0에 v5.8.1)",
   "전략적 병합 패치(patchMergeKey, CRD 한계)와 JSON 6902(op·path), configMapGenerator 해시 접미사에 의한 롤링과 prune·롤백 함정(CreateContainerConfigError)",
   "Helm(템플릿·릴리스)·Kustomize·Jsonnet·CUE(Timoni)·KCL 비교표와 helmCharts·post-renderer 결합",
   "overlay 디렉터리 기반 환경 분기, 이미지 태그 PR 승격, ApplySet·GitOps prune, 폐기 필드(commonLabels·vars) 이전"
  ],
  "concl": "표현력보다 검토 가능성이 운영 안정성을 좌우하므로, 외부 패키지는 Helm으로 받고 사내 차이는 Kustomize로 최소 패치하며 적용·정리는 GitOps 조정에 맡기는 계층화를 권한다.",
  "kw": [
   "base",
   "overlay",
   "components",
   "전략적 병합",
   "JSON 6902",
   "configMapGenerator",
   "해시",
   "replacements",
   "Helm"
  ]
 },
 "rel": [
  "ec-helm",
  "ec-gitops",
  "op-config-secrets"
 ]
}
);
