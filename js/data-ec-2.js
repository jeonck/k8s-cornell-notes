/* 쿠버네티스 코넬 노트 데이터 (ec2) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "ec-gitops",
 "s": "ec",
 "area": "배포·GitOps",
 "title": "GitOps 원칙과 Argo CD·Flux",
 "kw": [
  "OpenGitOps",
  "pull 배포",
  "드리프트",
  "자가 치유",
  "sync wave",
  "ApplicationSet",
  "source-controller",
  "환경 승격"
 ],
 "cues": [
  [
   "OpenGitOps 4원칙과 각각이 막는 위험은?",
   "① 선언적(Declarative): 절차가 아닌 원하는 상태를 기술 → 재현성. ② 버전 관리·불변(Versioned and Immutable): Git 이력이 감사 로그이자 롤백 지점. ③ 자동으로 당겨옴(Pulled Automatically): 클러스터 안 에이전트가 가져가므로 CI에 클러스터 자격증명을 주지 않음. ④ 지속적 조정(Continuously Reconciled): 드리프트를 계속 감지·복구."
  ],
  [
   "push 배포(CI가 kubectl apply)와 pull 배포(GitOps 에이전트)의 차이 세 가지는?",
   "① 자격증명: push는 CI 밖에 클러스터 관리자 권한이 놓이고, pull은 클러스터 안 에이전트만 권한을 가짐. ② 드리프트: push는 배포 순간만 맞추고, pull은 주기·워치로 계속 비교해 되돌림. ③ 방화벽: pull은 클러스터에서 Git으로 나가는 연결만 필요해 사설망·엣지에 유리. 대신 pull은 배포 결과 피드백(알림·상태)을 별도로 설계해야 함."
  ],
  [
   "Argo CD의 repo-server와 application-controller는 각각 무엇을 하고, 어디가 병목이 되나?",
   "repo-server는 Git을 받아 helm template·kustomize build·플러그인으로 매니페스트를 생성·캐시하고(상태 없음, 수평 확장), application-controller는 클러스터별 라이브 상태 캐시(워치)와 원하는 상태를 비교해 Synced/OutOfSync·Healthy를 계산하고 동기화합니다. 대규모에서는 컨트롤러 메모리(클러스터 캐시)와 repo-server의 매니페스트 생성 CPU가 병목이라 컨트롤러 샤딩·repo-server 복제로 대응합니다."
  ],
  [
   "Flux의 컨트롤러 구성과 Argo CD와의 철학 차이는?",
   "source-controller(GitRepository·OCIRepository·HelmRepository를 아티팩트로), kustomize-controller(Kustomization: SSA 적용·prune·헬스 체크·dependsOn), helm-controller(HelmRelease), notification-controller, 이미지 자동화 컨트롤러로 나뉜 툴킷입니다. Flux는 UI 없는 쿠버네티스 네이티브 CRD 조합·클러스터별 자율 에이전트, Argo CD는 UI·RBAC·SSO를 갖춘 중앙(허브) 애플리케이션 관리 중심입니다."
  ],
  [
   "kubectl scale로 바꾼 replicas가 GitOps 동기화 때 왜 되돌아가고, HPA와는 어떻게 공존시키나?",
   "SSA에서 kubectl scale(서브리소스 scale)이 .spec.replicas 소유권을 가져가 GitOps 에이전트의 적용과 충돌하고, 에이전트는 force로 소유권을 되찾아 Git 값으로 되돌립니다(자가 치유). HPA를 쓰면 매니페스트에서 replicas를 빼서 HPA가 단독 소유하게 하거나 Argo CD ignoreDifferences로 그 필드를 비교에서 제외합니다."
  ],
  [
   "Argo CD sync wave와 hook의 적용 순서 규칙은?",
   "단계(PreSync → Sync → PostSync, 실패 시 SyncFail) 순으로, 같은 단계 안에서는 argocd.argoproj.io/sync-wave 값이 작은 웨이브부터, 같은 웨이브 안에서는 kind 우선순위(Namespace·CRD 등 먼저) → 이름 순입니다. 다음 웨이브는 앞 웨이브 리소스가 Healthy가 된 뒤 진행해 DB 마이그레이션 Job(PreSync hook) → 앱 순서를 보장합니다."
  ]
 ],
 "notes": "## 1. 개념\n- GitOps = Git을 원하는 상태의 단일 진실 원천으로 두고 클러스터 안 에이전트가 **조정 루프**로 맞추는 운영 모델(컨트롤러 패턴을 \"저장소 → 클러스터\"로 확장).\n- OpenGitOps 4원칙: 선언적 · 버전 관리·불변 · 자동으로 당겨옴 · 지속적 조정.\n\n| 구분 | push(CI가 배포) | pull(GitOps 에이전트) |\n|---|---|---|\n| 자격증명 | CI에 클러스터 권한 | 클러스터 안에만 |\n| 드리프트 | 배포 순간만 일치 | 계속 감지·복구 |\n| 네트워크 | CI → API 서버 인바운드 | 클러스터 → Git 아웃바운드 |\n\n## 2. Argo CD와 Flux 구조\n~~~text\nGit/OCI ─▶ repo-server(helm template·kustomize build, 캐시)\n              │ 원하는 상태\napplication-controller ◀─watch─ 각 클러스터 라이브 캐시\n   비교(diff) → Synced/OutOfSync, Healthy/Degraded → sync(SSA 선택 가능)\napplicationset-controller: generator(list·cluster·git·matrix·PR) → Application 대량 생성\n~~~\n| 항목 | Argo CD | Flux |\n|---|---|---|\n| 단위 | Application·AppProject·ApplicationSet | GitRepository/OCIRepository + Kustomization·HelmRelease |\n| 구성 | api-server·repo-server·controller·Redis·Dex | source·kustomize·helm·notification·image 컨트롤러 |\n| 다중 클러스터 | 허브가 원격 클러스터 시크릿으로 배포 | 클러스터마다 자율 에이전트(또는 kubeConfig 참조) |\n| 순서 | sync wave·hook(PreSync·Sync·PostSync·SyncFail) | dependsOn·헬스 체크(kstatus·CEL) |\n| 비밀 | 플러그인·외부 비밀 연동 | SOPS 복호화 내장 |\n- Argo CD 3.0(2025): 주석 기반 추적 기본값, 하위 리소스 RBAC 상속 해제, 로그 RBAC 강제, 고변동 리소스 기본 제외. Flux 2.8(2026.2): Helm v4 지원, 새 HelmRelease 기본 적용이 SSA.\n\n## 3. 실행: git 저장소 + python 조정기로 원리 재현\n(Argo CD·Flux 대신 git 베어 저장소 + python 조정기로 같은 원리를 재현)\n~~~yaml\n# file: web.yaml\napiVersion: apps/v1\nkind: Deployment\nmetadata: {name: web, labels: {app.kubernetes.io/managed-by: mini-gitops}}\nspec:\n  replicas: 1\n  selector: {matchLabels: {app: web}}\n  template:\n    metadata: {labels: {app: web}}\n    spec:\n      terminationGracePeriodSeconds: 0\n      containers:\n      - {name: web, image: nginx:1.29-alpine, imagePullPolicy: IfNotPresent, resources: {requests: {cpu: 10m, memory: 16Mi}}}\n~~~\n~~~python\n# file: reconcile.py\nimport os, subprocess as sp\nM, K = 'agent/manifests', ['kubectl', '-n', os.environ['NS']]\ndef run(*a, ok=(0,)):\n    r = sp.run(a, capture_output=True, text=True); assert r.returncode in ok, r.stderr; return r\nif os.path.isdir('agent'):           # pull: 에이전트가 Git에서 당겨옴\n    run('git', '-C', 'agent', 'fetch', '-q'); run('git', '-C', 'agent', 'reset', '-q', '--hard', 'origin/main')\nelse: run('git', 'clone', '-q', os.environ['ORIGIN'], 'agent')\nrev = run('git', '-C', 'agent', 'log', '-1', '--format=%s').stdout.strip()\nn = run('git', '-C', 'agent', 'rev-list', '--count', 'HEAD').stdout.strip()\nssa = ['--server-side', '--field-manager=mini-gitops', '--force-conflicts']\ndiff = run(*K, 'diff', *ssa, '-f', M, ok=(0, 1)).returncode          # 1 = 차이 있음\nwant = set(run(*K, 'apply', '--dry-run=client', '-o', 'name', '-f', M).stdout.split())\nlive = set(run(*K, 'get', 'deploy,cm', '-o', 'name', '-l', 'app.kubernetes.io/managed-by=mini-gitops').stdout.split())\norphan = sorted(live - want)\nif diff == 0 and not orphan: print(f'[커밋 {n}: {rev}] Synced'); raise SystemExit\nrun(*K, 'apply', *ssa, '-f', M)                     # 자가 치유 = 원하는 상태 재적용\nfor o in orphan: run(*K, 'delete', o)               # prune\nprint(f'[커밋 {n}: {rev}] OutOfSync → 적용 {len(want)}개' + (f', 정리 {\" \".join(orphan)}' if orphan else ''))\n~~~\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nexport GIT_CONFIG_GLOBAL=/dev/null NS=$TID ORIGIN=$PWD/origin.git\nG=\"git -c user.name=dev -c user.email=dev@example.com -c init.defaultBranch=main\"\n$G init -q --bare origin.git && $G clone -q origin.git dev 2>/dev/null && mkdir dev/manifests\ncp web.yaml dev/manifests/\nfor c in settings legacy; do kubectl create cm $c --from-literal=LOG_LEVEL=info --dry-run=client -o yaml \\\n  | kubectl label --local -f - app.kubernetes.io/managed-by=mini-gitops -o yaml > dev/manifests/$c.yaml; done\n$G -C dev add -A && $G -C dev commit -qm \"web v1\" && $G -C dev push -q origin main\npython3 reconcile.py                                  # → [커밋 1: web v1] OutOfSync → 적용 3개\npython3 reconcile.py                                  # → [커밋 1: web v1] Synced\nkubectl -n $TID scale deploy web --replicas=3 >/dev/null   # 드리프트\npython3 reconcile.py                                  # → [커밋 1: web v1] OutOfSync → 적용 3개\nkubectl -n $TID get deploy web -o jsonpath='{.spec.replicas}{\"\\n\"}'   # → 1\nsed -i 's/info/debug/' dev/manifests/settings.yaml && $G -C dev rm -q manifests/legacy.yaml\n$G -C dev commit -qam \"LOG_LEVEL debug, legacy 제거\" && $G -C dev push -q origin main\npython3 reconcile.py      # → [커밋 2: LOG_LEVEL debug, legacy 제거] OutOfSync → 적용 2개, 정리 configmap/legacy\nkubectl -n $TID get cm settings -o jsonpath='{.data.LOG_LEVEL}{\"\\n\"}'  # → debug\n~~~\n- 드리프트를 kubectl diff로, \"누가 바꿨나\"를 SSA 필드 소유권으로 봅니다.\n~~~sh\nkubectl create ns $TID >/dev/null\nkubectl -n $TID apply --server-side --field-manager=mini-gitops -f web.yaml >/dev/null\nkubectl -n $TID scale deploy web --replicas=2 >/dev/null\nkubectl -n $TID diff --server-side --field-manager=mini-gitops --force-conflicts -f web.yaml | grep -E '^[-+]  replicas:' || true\n# → -  replicas: 2\n# → +  replicas: 1\nkubectl -n $TID get deploy web -o json --show-managed-fields \\\n  | jq -r '.metadata.managedFields[] | select(.fieldsV1[\"f:spec\"][\"f:replicas\"]) | \"\\(.manager)/\\(.subresource)\"'  # → kubectl/scale\nif kubectl -n $TID apply --server-side --field-manager=mini-gitops -f web.yaml 2>err.txt >/dev/null; then echo 적용됨\nelse grep -o 'conflict with \"kubectl\" with subresource \"scale\"' err.txt; fi   # → conflict with \"kubectl\" with subresource \"scale\"\nsed '/replicas: 1/d' web.yaml > web-hpa.yaml      # HPA에 맡길 필드는 뺀다\nkubectl -n $TID apply --server-side --field-manager=mini-gitops -f web-hpa.yaml >/dev/null && echo \"충돌 없음, replicas=$(kubectl -n $TID get deploy web -o jsonpath='{.spec.replicas}')\"  # → 충돌 없음, replicas=2\n~~~\n- 동기화 순서: 단계(PreSync → Sync → PostSync) → sync-wave 작은 값 → kind(Namespace·CRD 먼저) → 이름. 웨이브는 앞 웨이브가 Healthy가 된 뒤 진행.\n(이 환경에서는 실행하지 않음: Argo CD·Flux 이미지는 차단된 레지스트리에 있음)\n~~~yaml\napiVersion: argoproj.io/v1alpha1\nkind: Application\nmetadata: {name: shop-prod, namespace: argocd}\nspec:\n  project: shop\n  source: {repoURL: https://git.example.com/shop-config.git, targetRevision: main, path: overlays/prod}\n  destination: {server: https://kubernetes.default.svc, namespace: shop}\n  syncPolicy:\n    automated: {prune: true, selfHeal: true}\n    syncOptions: [ServerSideApply=true]\n  ignoreDifferences:\n  - {group: apps, kind: Deployment, jsonPointers: [/spec/replicas]}\n~~~\n- Flux에서는 GitRepository(interval) + Kustomization(path·prune: true·wait: true)이 같은 역할을 합니다.\n\n## 4. 저장소 구조·승격·비밀·다중 클러스터\n- 앱 저장소와 설정 저장소를 분리, 환경은 **브랜치가 아닌 디렉터리**(base + overlays/dev·prod). 승격 = 이미지 다이제스트를 다음 환경에 반영하는 PR(이미지 자동화가 대신 열 수 있음).\n- 비밀: Sealed Secrets·SOPS(KMS·age)·External Secrets Operator. 매니페스트 생성 때 비밀을 주입하면 repo-server 캐시에 남을 수 있음.\n- 다중 클러스터: 허브-스포크(Argo CD)는 창구가 하나지만 허브가 전 클러스터 권한을 가진 침해 지점, 클러스터별 에이전트(Flux)는 자율적이지만 가시성을 따로 모아야 함.\n\n## 5. 실무 연결·최신 동향\n- 장애: 경로 오타 + 자동 prune → 운영 리소스 대량 삭제(프루닝 보호·동기화 창·PR 리뷰로 방어), 웹훅이 채운 기본값 때문에 영원히 OutOfSync(SSA·ignoreDifferences). Git 폴링(Argo CD 기본 약 3분)에 웹훅 병행.\n- 플랫폼 팀: \"팀은 PR, 플랫폼은 정책(AppProject·테넌시)\"으로 나누고 동기화 실패·드리프트를 지표로 봄.\n- Argo(2022.12)·Flux(2022.11)는 CNCF 졸업. Flux는 2024년 Weaveworks 폐업 뒤에도 여러 기업 후원으로 유지.\n\n> 기술사 포인트: \"선언·버전·pull·지속 조정\"을 쿠버네티스 조정 루프의 확장으로 설명하고, push 대비 보안(자격증명 위치)·드리프트 복구를 비교표로, 저장소 구조·비밀·다중 클러스터를 운영 설계로 제시하면 고득점.",
 "sum": "GitOps는 Git의 선언적 원하는 상태를 클러스터 안 에이전트가 당겨와 지속적으로 조정하는 모델로, CI에 클러스터 자격증명을 두지 않고 드리프트를 자동 복구합니다. Argo CD는 repo-server·application-controller·ApplicationSet 중심의 허브형, Flux는 source·kustomize·helm 컨트롤러 툴킷형이며, 저장소 구조·비밀 처리·다중 클러스터 권한 설계가 운영 성패를 가릅니다.",
 "essay": {
  "q": "쿠버네티스 환경의 GitOps에 대하여 가. OpenGitOps 4원칙과 push 방식 대비 장점 나. Argo CD와 Flux의 구조 비교 다. 드리프트 감지·자가 치유 메커니즘과 HPA 공존 방안 라. 저장소 구조·환경 승격·비밀 관리 설계를 설명하시오.",
  "intro": "GitOps는 컨트롤러 조정 루프를 Git → 클러스터로 확장해 배포를 감사 가능·재현 가능하게 만드는 운영 모델이다.",
  "body": [
   "OpenGitOps 4원칙(선언적·버전/불변·pull·지속 조정)과 push 대비 자격증명·드리프트·네트워크 비교표",
   "Argo CD(repo-server·application-controller·ApplicationSet·sync wave/hook) vs Flux(source·kustomize·helm·notification controller) 구조도",
   "드리프트 감지(diff, SSA 필드 소유권)와 selfHeal, HPA는 replicas 제외·ignoreDifferences",
   "앱/설정 저장소 분리, 디렉터리 기반 환경·PR 승격, Sealed Secrets·SOPS·ESO, 허브-스포크 vs 클러스터별 에이전트"
  ],
  "concl": "도구 선택보다 권한 경계·저장소 구조·프루닝 안전장치를 표준화해 플랫폼의 골든 패스로 제공하는 것이 핵심이다.",
  "kw": [
   "OpenGitOps",
   "pull",
   "드리프트",
   "자가 치유",
   "repo-server",
   "ApplicationSet",
   "source-controller",
   "sync wave",
   "SOPS"
  ]
 },
 "rel": [
  "ec-kustomize",
  "ec-helm",
  "ec-progressive-delivery"
 ]
},
{
 "id": "ec-progressive-delivery",
 "s": "ec",
 "area": "배포·GitOps",
 "title": "점진적 배포: 카나리·블루그린",
 "kw": [
  "카나리",
  "블루그린",
  "Argo Rollouts",
  "Flagger",
  "AnalysisTemplate",
  "트래픽 분할",
  "HTTPRoute 가중치",
  "OpenFeature"
 ],
 "cues": [
  [
   "롤링·블루그린·카나리·A/B·섀도 배포를 위험 노출과 롤백 속도로 비교하면?",
   "롤링은 파드 단위로 교체해 추가 자원이 적지만 롤백도 롤링이라 느림. 블루그린은 두 벌을 띄워 셀렉터·라우팅을 한 번에 전환하므로 롤백이 즉시지만 자원 2배·전환 순간 전체 노출. 카나리는 일부 트래픽(예: 5→25→50%)에만 노출하며 지표로 판정, A/B는 헤더·사용자 속성으로 나눠 비즈니스 지표 비교, 섀도는 복제 트래픽을 보내되 응답은 버려 사용자 노출 0(쓰기 부작용 주의)."
  ],
  [
   "레플리카 비율 카나리의 한계는?",
   "① 가중치 해상도가 파드 수에 묶임(1/(n+1) 단위, 1%를 위해 99개 파드). ② kube-proxy는 연결 단위 무작위 분배라 keep-alive·HTTP/2·gRPC 장기 연결에서는 비율이 깨짐. ③ 헤더·쿠키 기반 라우팅 불가. ④ HPA가 두 Deployment를 따로 조정하면 비율이 흔들림. 정밀 분할은 메시·Gateway API 가중치로."
  ],
  [
   "Argo Rollouts의 Rollout·AnalysisTemplate·AnalysisRun 관계와 자동 롤백 조건은?",
   "Rollout은 Deployment를 대체(또는 workloadRef로 참조)하며 canary steps(setWeight·pause·analysis)나 blueGreen(activeService·previewService)을 정의합니다. AnalysisTemplate은 메트릭 질의(prometheus 등)와 successCondition·failureLimit·interval·count를 정의하고, 실행 시 AnalysisRun이 생성됩니다. 실패 측정이 failureLimit을 넘으면 AnalysisRun Failed → Rollout이 중단(abort)되고 안정 버전으로 트래픽을 되돌립니다."
  ],
  [
   "Flagger의 동작 방식은 Argo Rollouts와 무엇이 다른가?",
   "Flagger(Flux 계열)는 기존 Deployment를 그대로 두고 Canary CR이 그것을 참조해 primary·canary Deployment와 Service를 자동 생성하고, 메시·인그레스·Gateway API의 가중치를 interval마다 stepWeight씩 maxWeight까지 올리며 request-success-rate·request-duration 같은 내장 지표와 웹훅(부하 테스트·승인 게이트)으로 판정합니다. Argo Rollouts는 워크로드 자체를 Rollout CRD로 바꾸고 단계를 명시적으로 기술합니다."
  ],
  [
   "블루그린 전환을 Service 셀렉터로 할 때 주의점은?",
   "① 전환은 EndpointSlice 갱신 → 각 노드 kube-proxy 규칙 반영까지 비동기라 수 초간 혼재. ② 기존 연결은 끊기지 않으므로 장기 연결은 옛 버전에 남음. ③ 그린을 미리 프리뷰 서비스로 스모크 테스트하고, 블루는 롤백 대비 scaleDownDelay 동안 유지. ④ DB 스키마는 두 버전이 동시에 동작하도록 expand/contract로 바꿔야 함."
  ],
  [
   "배포(deploy)와 릴리스(release)를 분리하는 기능 플래그와 OpenFeature의 역할은?",
   "코드는 배포하되 기능 노출은 플래그로 켜고 끄며 사용자 비율·속성별 점진 공개와 즉시 끄기(킬 스위치)를 합니다. OpenFeature(CNCF 인큐베이팅, 2023.12)는 벤더 중립 플래그 평가 API·SDK 명세로, 공급자(provider)만 바꾸면 flagd나 상용 플래그 서비스로 교체할 수 있게 합니다. 인프라 카나리(버전 단위)와 플래그(기능 단위)는 보완 관계입니다."
  ]
 ],
 "notes": "## 1. 개념과 전략 비교\n- 점진적 배포(progressive delivery) = 노출 범위를 단계적으로 넓히며 **지표로 자동 판정·롤백**하는 배포. 롤링 업데이트의 \"준비됨 = 정상\" 가정을 \"SLI 정상 = 정상\"으로 바꾼 것.\n\n| 전략 | 트래픽 | 추가 자원 | 롤백 | 필요 수단 |\n|---|---|---|---|---|\n| 롤링 | 파드 교체 비율 | maxSurge만큼 | 다시 롤링(느림) | Deployment |\n| 블루그린 | 0 → 100% 일괄 | 2배 | 셀렉터 복귀(즉시) | Service·라우팅 |\n| 카나리 | 5 → 25 → 100% | 소량 | 가중치 0 | 레플리카 비율·메시·게이트웨이 |\n| A/B | 헤더·사용자 속성 | 소량 | 규칙 제거 | L7 라우팅·플래그 |\n| 섀도 | 복제(응답 버림) | 1벌 | 불필요 | 메시 미러링 |\n\n## 2. Argo Rollouts·Flagger 구조\n~~~text\nRollout(canary steps) ─▶ ReplicaSet stable/canary ─▶ 트래픽 라우터(메시·인그레스·Gateway API·레플리카 비율)\n   └ step: analysis ─▶ AnalysisRun ─▶ Prometheus 질의 → successCondition 판정\n          Failed(failureLimit 초과) ─▶ abort → 가중치 0, stable 유지\nFlagger: Canary CR → primary/canary Deployment·Service 생성 → interval마다 stepWeight↑ → 지표·웹훅 판정\n~~~\n| 항목 | Argo Rollouts | Flagger |\n|---|---|---|\n| 워크로드 | Rollout CRD(또는 workloadRef) | 기존 Deployment 참조 |\n| 단계 | steps 명시(setWeight·pause·analysis) | interval·stepWeight·maxWeight 자동 |\n| 판정 | AnalysisTemplate(여러 공급자) | 내장 지표 + MetricTemplate·웹훅 |\n| 계열 | Argo(CNCF 졸업) | Flux 계열(CNCF 졸업) |\n\n## 3. 트래픽 분할 수단\n- 레플리카 비율: 메시 없이 가능하지만 해상도 1/(n+1), 연결 단위 분배.\n- 서비스 메시 가중치(Istio·Linkerd): 요청 단위·헤더 매칭·미러링. Gateway API HTTPRoute backendRefs weight: 구현체 중립 표준.\n- 인그레스 어노테이션 방식은 구현체 종속. ingress-nginx는 2025.11 은퇴가 발표되어 Gateway API 이행이 권고됩니다.\n\n## 4. 실행: 레플리카 비율 카나리와 셀렉터 전환 블루그린\n~~~yaml\n# file: track.yaml\napiVersion: apps/v1\nkind: Deployment\nmetadata: {name: web-TRACK}\nspec:\n  replicas: 1\n  selector: {matchLabels: {app: web, track: TRACK}}\n  template:\n    metadata: {labels: {app: web, track: TRACK}}\n    spec:\n      terminationGracePeriodSeconds: 0\n      containers:\n      - name: web\n        image: nginx:1.29-alpine\n        imagePullPolicy: IfNotPresent\n        command: [sh, -c, 'echo VER > /usr/share/nginx/html/index.html && exec nginx -g \"daemon off;\"']\n        readinessProbe: {httpGet: {path: /, port: 80}, periodSeconds: 2}\n        resources: {requests: {cpu: 10m, memory: 16Mi}}\n---\napiVersion: v1\nkind: Service\nmetadata: {name: web}\nspec: {selector: {app: web}, ports: [{port: 80}]}\n---\napiVersion: v1\nkind: Pod\nmetadata: {name: client}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers: [{name: c, image: curlimages/curl:8.17.0, imagePullPolicy: IfNotPresent, command: [sleep, '3600'], resources: {requests: {cpu: 10m, memory: 16Mi}}}]\n~~~\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nmk() { sed \"s/TRACK/$1/g; s/VER/$2/g\" track.yaml | kubectl -n $TID apply -f - >/dev/null; }\nmk stable v1; mk canary v2; kubectl -n $TID scale deploy web-stable --replicas=3 >/dev/null\nfor d in stable canary; do kubectl -n $TID rollout status deploy/web-$d --timeout=180s >/dev/null; done\nkubectl -n $TID wait --for=condition=Ready pod/client --timeout=180s >/dev/null\nhit() { kubectl -n $TID exec client -- sh -c 'for i in $(seq 200); do curl -s -m 2 http://web; done' | grep -c v2 || true; }\nfor i in $(seq 30); do n=$(kubectl -n $TID get endpointslice -l kubernetes.io/service-name=web -o json | jq '[.items[].endpoints[]?|select(.conditions.ready)]|length'); [ \"$n\" = 4 ] && break; sleep 1; done\nc=$(hit); [ \"$c\" -ge 20 ] && [ \"$c\" -le 90 ] && echo \"stable 3 : canary 1 → v2 비율 약 25% (200회 중 20~90 범위)\"\n# → stable 3 : canary 1 → v2 비율 약 25% (200회 중 20~90 범위)\nmk stable v2; kubectl -n $TID rollout status deploy/web-stable --timeout=180s >/dev/null   # 승격\nkubectl -n $TID scale deploy web-canary --replicas=0 >/dev/null\nfor i in $(seq 30); do c=$(hit); [ \"$c\" = 200 ] && break; sleep 1; done; echo \"승격 후 v2 응답 $c/200\"   # → 승격 후 v2 응답 200/200\n~~~\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nmk() { sed \"s/TRACK/$1/g; s/VER/$2/g\" track.yaml | kubectl -n $TID apply -f - >/dev/null; }\nmk blue v1; mk green v2\nkubectl -n $TID patch svc web -p '{\"spec\":{\"selector\":{\"app\":\"web\",\"track\":\"blue\"}}}' >/dev/null\nfor d in blue green; do kubectl -n $TID rollout status deploy/web-$d --timeout=180s >/dev/null; done\nkubectl -n $TID wait --for=condition=Ready pod/client --timeout=180s >/dev/null\nget() { kubectl -n $TID exec client -- sh -c 'for i in $(seq 20); do curl -s -m 2 http://web; done' | sort | uniq -c | awk '{print $2\"×\"$1}' | paste -sd' '; }\nfor i in $(seq 30); do [ \"$(get)\" = \"v1×20\" ] && break; sleep 1; done; echo \"전환 전: $(get)\"          # → 전환 전: v1×20\nkubectl -n $TID patch svc web -p '{\"spec\":{\"selector\":{\"track\":\"green\"}}}' >/dev/null   # 일괄 전환\nfor i in $(seq 30); do [ \"$(get)\" = \"v2×20\" ] && break; sleep 1; done; echo \"전환 후: $(get)\"   # → 전환 후: v2×20\nkubectl -n $TID patch svc web -p '{\"spec\":{\"selector\":{\"track\":\"blue\"}}}' >/dev/null    # 롤백\nfor i in $(seq 30); do [ \"$(get)\" = \"v1×20\" ] && break; sleep 1; done; echo \"롤백 후: $(get)\"   # → 롤백 후: v1×20\n~~~\n- 분석 단계: Argo Rollouts식 판정(successCondition·failureLimit)과 기준선 대비 통계 비교.\n~~~python\nimport math\n# 측정 5회(interval마다)의 카나리 오류율, successCondition: result < 0.05, failureLimit: 1\nruns = {'canary-ok': [0.010, 0.020, 0.012, 0.030, 0.015], 'canary-bad': [0.020, 0.070, 0.090, 0.040, 0.110]}\nfor name, vals in runs.items():\n    fail = 0\n    for v in vals:\n        fail += v >= 0.05\n        if fail > 1: break\n    print(name, '실패', fail, '→', 'Failed: abort·롤백' if fail > 1 else 'Successful: 다음 단계')\n# 기준선 대비 두 비율 z 검정(요청 수가 적으면 판정 보류)\ndef z(e1, n1, e2, n2):\n    p = (e1 + e2) / (n1 + n2); return (e2 / n2 - e1 / n1) / math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2))\nprint('baseline 0.8% vs canary 1.6%: z =', round(z(80, 10000, 32, 2000), 2), '(> 1.645면 유의하게 나쁨)')\n# → canary-ok 실패 0 → Successful: 다음 단계\n# → canary-bad 실패 2 → Failed: abort·롤백\n# → baseline 0.8% vs canary 1.6%: z = 3.4 (> 1.645면 유의하게 나쁨)\n~~~\n(이 환경에서는 실행하지 않음: Argo Rollouts 이미지는 quay.io, Gateway API CRD 미설치)\n~~~yaml\napiVersion: argoproj.io/v1alpha1\nkind: Rollout\nspec:\n  strategy:\n    canary:\n      steps: [{setWeight: 5}, {pause: {duration: 5m}}, {analysis: {templates: [{templateName: error-rate}]}}, {setWeight: 50}, {pause: {}}]\n---\napiVersion: argoproj.io/v1alpha1\nkind: AnalysisTemplate\nmetadata: {name: error-rate}\nspec:\n  metrics:\n  - name: error-rate\n    interval: 1m\n    count: 5\n    successCondition: result[0] < 0.05\n    failureLimit: 1\n    provider: {prometheus: {address: http://prometheus:9090, query: 'sum(rate(http_requests_total{code=~\"5..\",track=\"canary\"}[1m])) / sum(rate(http_requests_total{track=\"canary\"}[1m]))'}}\n---\napiVersion: gateway.networking.k8s.io/v1     # 메시 없이 L7 가중치 분할\nkind: HTTPRoute\nspec:\n  rules: [{backendRefs: [{name: web-stable, port: 80, weight: 95}, {name: web-canary, port: 80, weight: 5}]}]\n~~~\n\n## 5. 기능 플래그와 분석 설계\n- 배포(deploy)와 릴리스(release) 분리: OpenFeature(CNCF 인큐베이팅) API로 플래그를 평가하고, 카나리는 버전 위험, 플래그는 기능 위험을 다룸.\n- 판정 지표: 오류율·지연 p99·포화도 + 비즈니스 KPI. 요청 수가 적으면 통계적으로 판정 불가 → 최소 표본·Inconclusive 처리(사람 승인).\n\n## 6. 실무 연결·최신 동향\n- 장애: gRPC 장기 연결로 레플리카 카나리가 0% 또는 100%로 쏠림, 카나리와 HPA 충돌, 비호환 스키마 변경으로 롤백 불가(expand/contract 필수), 섀도 트래픽이 결제·메일 같은 쓰기를 중복 실행.\n- 플랫폼 팀: 골든 패스에 \"카나리 단계 + 표준 SLI 분석 템플릿\"을 기본 탑재해 팀별 판단 편차를 줄이고, GitOps(원하는 상태)와 Rollouts(전개 방식)를 결합.\n- 동향: Gateway API 가중치가 메시·인그레스 공통 분할 수단으로 자리 잡는 중이며 Argo Rollouts는 플러그인으로 연동.\n\n> 기술사 포인트: 전략 비교표(트래픽·자원·롤백) → 메트릭 기반 자동 판정(AnalysisRun·failureLimit) → 트래픽 분할 수단의 해상도 차이 → 스키마 호환·플래그 결합 순으로 쓰면 깊이가 드러남.",
 "sum": "점진적 배포는 노출 범위를 단계적으로 넓히며 SLI로 자동 판정·롤백하는 배포로, 블루그린은 즉시 전환·즉시 롤백, 카나리는 가중치 단계와 분석이 핵심입니다. Argo Rollouts(Rollout·AnalysisTemplate)와 Flagger(Canary CR)가 대표 구현이며, 정밀도는 레플리카 비율 < 메시·Gateway API 가중치 순이고 스키마 호환과 기능 플래그 결합이 실무 성패를 가릅니다.",
 "essay": {
  "q": "무중단 점진적 배포에 대하여 가. 롤링·블루그린·카나리·A/B·섀도 배포 비교 나. Argo Rollouts와 Flagger의 구조와 메트릭 기반 자동 롤백 다. 트래픽 분할 수단별 특징과 한계 라. 기능 플래그와 데이터베이스 호환성을 고려한 적용 방안을 설명하시오.",
  "intro": "점진적 배포는 배포 위험을 노출 범위·지표 판정·자동 롤백으로 통제하는 SRE 실천이다.",
  "body": [
   "전략 비교표: 트래픽 노출·추가 자원·롤백 속도·필요 수단",
   "Argo Rollouts(Rollout steps·AnalysisTemplate·AnalysisRun·abort)와 Flagger(Canary CR·stepWeight·웹훅) 구조도",
   "레플리카 비율(1/(n+1)·연결 단위) vs 메시 가중치(요청 단위·헤더) vs Gateway API HTTPRoute weight",
   "OpenFeature 기반 deploy/release 분리, expand/contract 스키마, 최소 표본과 Inconclusive 처리"
  ],
  "concl": "표준 분석 템플릿과 Gateway API 기반 분할을 플랫폼 골든 패스로 제공해 배포 안전성을 조직 공통 역량으로 만들어야 한다.",
  "kw": [
   "카나리",
   "블루그린",
   "Argo Rollouts",
   "Flagger",
   "AnalysisTemplate",
   "failureLimit",
   "HTTPRoute",
   "OpenFeature",
   "expand/contract"
  ]
 },
 "rel": [
  "ec-gitops",
  "op-ingress-gateway",
  "ec-service-mesh"
 ]
},
{
 "id": "ec-cicd-tekton",
 "s": "ec",
 "area": "배포·GitOps",
 "title": "클러스터 안 CI/CD와 빌드",
 "kw": [
  "Tekton",
  "Task·Pipeline",
  "Results",
  "Tekton Chains",
  "BuildKit rootless",
  "Kaniko",
  "Argo Workflows",
  "CI/CD 분리"
 ],
 "cues": [
  [
   "Tekton의 Task·step·Pipeline·Run은 쿠버네티스 객체로 어떻게 실현되나?",
   "Task는 순서 있는 step(컨테이너)의 묶음으로 TaskRun 하나가 파드 하나가 되고, step은 같은 파드의 컨테이너라 Workspace 볼륨과 /tekton 디렉터리를 공유합니다. 컨테이너는 동시에 시작되므로 Tekton이 entrypoint 바이너리를 주입해 앞 step의 완료 파일을 기다리게 해 순서를 만듭니다. Pipeline은 Task의 DAG(runAfter·결과 참조·when·finally)이고 PipelineRun이 TaskRun들을 만들어 조정합니다."
  ],
  [
   "Tekton Results(Task 결과)는 어떻게 전달되고 한계는?",
   "step이 /tekton/results/<이름> 파일에 쓰면 entrypoint가 컨테이너 종료 메시지(termination message)에 담고, 컨트롤러가 TaskRun status로 옮겨 다음 Task의 $(tasks.<task>.results.<이름>) 파라미터에 치환합니다. 종료 메시지 크기(파드당 약 4KB) 제한 때문에 큰 결과는 사이드카 로그 방식이나 Workspace 파일로 넘깁니다."
  ],
  [
   "PVC Workspace를 여러 Task가 공유할 때 생기는 문제와 해결은?",
   "Task마다 파드가 다르고 RWO 볼륨은 한 노드에만 붙으므로, 블록 스토리지나 로컬 PV에서는 후속 Task 파드가 같은 노드로 가야 합니다(PV 노드 어피니티·볼륨 연결 대기). Tekton은 어피니티 어시스턴트로 PipelineRun의 파드를 한 노드에 모으거나, RWX 스토리지·Task 내 step 통합·결과 전달 최소화로 해결합니다."
  ],
  [
   "클러스터 안 이미지 빌드 방식(docker.sock·DinD·BuildKit rootless·Kaniko·Buildah)을 보안 관점에서 비교하면?",
   "docker.sock 마운트는 노드 루트와 같은 권한이라 금지 대상, DinD는 privileged 필요. BuildKit rootless는 RootlessKit·사용자 네임스페이스로 비루트 데몬을 돌리고(seccomp·AppArmor 완화 필요할 수 있음), Kaniko는 데몬 없이 사용자 공간에서 레이어를 스냅샷(컨테이너 안 root지만 privileged 불필요, 2025년 Google 저장소 보관), Buildah는 rootless·fuse-overlayfs로 OCI 이미지를 만듭니다."
  ],
  [
   "Tekton Chains는 공급망 보안에서 무엇을 하나?",
   "TaskRun·PipelineRun 완료를 워치해 결과(이미지 URL·다이제스트 Result)로부터 in-toto/SLSA 출처 증명(provenance)을 생성하고 서명(cosign·KMS 등)해 OCI 레지스트리나 저장소에 보관합니다. 빌드 정의와 분리된 컨트롤러가 증명을 만들므로 빌드 스크립트가 증명을 위조하기 어렵고, 배포 단계 어드미션 정책이 서명·출처를 검증할 수 있습니다."
  ],
  [
   "CI와 CD를 분리(GitOps)해야 하는 이유는?",
   "CI는 신뢰도 낮은 코드(PR)를 실행하므로 운영 클러스터 자격증명을 가지면 침해 시 곧바로 운영 장악이 됩니다. CI는 빌드·테스트·서명·푸시 후 설정 저장소에 이미지 다이제스트를 PR로 올리고, 배포는 클러스터 안 GitOps 에이전트가 pull로 수행하면 권한 경계·감사 이력·롤백이 Git으로 통일됩니다."
  ]
 ],
 "notes": "## 1. 개념\n- 클러스터 안 CI = 빌드·테스트를 일회성 파드로 실행(격리·수평 확장). 쟁점은 **단계 간 데이터 전달, 빌드 권한, CI/CD 권한 분리**.\n\n## 2. Tekton 구조\n~~~text\nEventListener(Triggers) ─▶ PipelineRun ─▶ TaskRun(Task당 파드 1개)\n  파드 = step 컨테이너들(+ 주입된 entrypoint가 /tekton/run/N 완료 파일로 순서 보장)\n  Workspace(PVC·emptyDir·Secret) 공유 / Result → 종료 메시지 → $(tasks.X.results.Y)\nChains: 완료된 Run 워치 → SLSA provenance 생성·서명 / Tekton Results(API): 실행 이력 장기 보관\n~~~\n| 항목 | Tekton | Argo Workflows |\n|---|---|---|\n| 단위 | Task(파드)·Pipeline(DAG) | Workflow(steps·dag 템플릿) |\n| 데이터 | Workspace·Result | 아티팩트 저장소(S3 등)·파라미터 |\n| 강점 | 재사용 Task·Chains 공급망 | 데이터·ML 배치, 대규모 팬아웃 |\n- Tekton: CD Foundation 출신, 2026.3 CNCF 인큐베이팅 합류, Pipelines 1.0 안정 릴리스.\n\n## 3. 클러스터 안 이미지 빌드와 빌드 파드 보안\n| 방식 | 권한 | 비고 |\n|---|---|---|\n| docker.sock 마운트 | 노드 root와 동등 | 금지 |\n| DinD | privileged | PSA baseline에서도 거부 |\n| BuildKit rootless | 비루트 + 사용자 네임스페이스 | 캐시 내보내기 강력, seccomp·AppArmor 완화 필요 가능 |\n| Kaniko | 컨테이너 안 root, privileged 불필요 | 2025년 Google 저장소 보관, Chainguard 포크 |\n| Buildah | rootless(fuse-overlayfs·vfs) | Dockerfile 호환 |\n| ko·Jib·Buildpacks | 데몬 없음 | 언어별, Dockerfile 불필요 |\n- 빌드 파드 보안: PSA restricted, 사용자 네임스페이스(hostUsers: false — 이 클러스터 v1.37에서 UserNamespacesSupport GA), 빌드 전용 노드 풀·이그레스 제한, 단기 레지스트리 자격증명.\n\n## 4. 실행: 파드 = Task, 컨테이너 = step, 종료 메시지 = Result\n(init 컨테이너로 step 순서를 흉내 냄. 실제 Tekton은 일반 컨테이너 + entrypoint 대기)\n~~~yaml\n# file: task-pod.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: build-and-test}\nspec:\n  restartPolicy: Never\n  terminationGracePeriodSeconds: 0\n  securityContext: {runAsNonRoot: true, runAsUser: 1000, seccompProfile: {type: RuntimeDefault}}\n  volumes: [{name: ws, emptyDir: {}}]\n  initContainers:\n  - name: fetch\n    image: python:3.13-slim\n    imagePullPolicy: IfNotPresent\n    command: [python3, -c, \"import os; os.makedirs('/ws/src'); open('/ws/src/app.py','w').write('def add(a, b):\\\\n    return a + b\\\\n')\"]\n    volumeMounts: &vm [{name: ws, mountPath: /ws}]\n    securityContext: &sc {allowPrivilegeEscalation: false, capabilities: {drop: [ALL]}}\n    resources: &rs {requests: {cpu: 50m, memory: 64Mi}}\n  - {name: test, image: 'python:3.13-slim', imagePullPolicy: IfNotPresent, volumeMounts: *vm, securityContext: *sc, resources: *rs,\n     command: [sh, -c, 'cd /ws/src && python3 -B -c \"import app; assert app.add(2, 3) == 5\" && echo OK']}\n  - {name: build, image: 'python:3.13-slim', imagePullPolicy: IfNotPresent, volumeMounts: *vm, securityContext: *sc, resources: *rs,\n     command: [sh, -c, 'd=$(sha256sum /ws/src/app.py | cut -c1-12); printf %s $d > /dev/termination-log; printf %s $d > /ws/digest']}\n  containers:\n  - {name: report, image: 'python:3.13-slim', imagePullPolicy: IfNotPresent, volumeMounts: *vm, securityContext: *sc, resources: *rs,\n     command: [sh, -c, 'echo \"digest=$(cat /ws/digest)\"']}\n~~~\n~~~sh\nkubectl create ns $TID >/dev/null\nkubectl label ns $TID cornell-topic=$TID pod-security.kubernetes.io/enforce=restricted >/dev/null\nkubectl -n $TID apply -f task-pod.yaml >/dev/null\nkubectl -n $TID wait --for=jsonpath='{.status.phase}'=Succeeded pod/build-and-test --timeout=180s >/dev/null\nkubectl -n $TID get pod build-and-test -o jsonpath='{range .status.initContainerStatuses[*]}{.name}={.state.terminated.reason} {end}' | xargs\n# → fetch=Completed test=Completed build=Completed\nkubectl -n $TID logs build-and-test -c test          # → OK\nkubectl -n $TID get pod build-and-test -o jsonpath='{.status.initContainerStatuses[2].state.terminated.message}{\"\\n\"}'  # → ba1a531f581d\nkubectl -n $TID logs build-and-test -c report        # → digest=ba1a531f581d\nif kubectl -n $TID run dind --image=python:3.13-slim --privileged --dry-run=server 2>err.txt >/dev/null; then echo 허용됨\nelse grep -o 'violates PodSecurity \"restricted:latest\": privileged' err.txt; fi   # → violates PodSecurity \"restricted:latest\": privileged\n~~~\n- Pipeline = Task마다 다른 파드: PVC Workspace 공유·결과 치환을 Job 두 개로 재현.\n~~~yaml\n# file: pipeline.yaml\napiVersion: v1\nkind: PersistentVolumeClaim\nmetadata: {name: workspace}\nspec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 10Mi}}}\n---\napiVersion: batch/v1\nkind: Job\nmetadata: {name: JOB}\nspec:\n  backoffLimit: 0\n  template:\n    spec:\n      restartPolicy: Never\n      terminationGracePeriodSeconds: 0\n      volumes: [{name: ws, persistentVolumeClaim: {claimName: workspace}}]\n      containers:\n      - name: step\n        image: python:3.13-slim\n        imagePullPolicy: IfNotPresent\n        env: [{name: DIGEST, value: 'DIGEST_IN'}]\n        command: [sh, -c, 'SCRIPT']\n        volumeMounts: [{name: ws, mountPath: /ws}]\n        resources: {requests: {cpu: 50m, memory: 64Mi}}\n~~~\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\njob() { sed \"s|JOB|$1|; s|DIGEST_IN|$2|; s|SCRIPT|$3|\" pipeline.yaml | kubectl -n $TID apply -f - >/dev/null\n        kubectl -n $TID wait --for=condition=complete job/$1 --timeout=180s >/dev/null; }\njob build - 'printf \"def add(a, b):\\\\n    return a + b\\\\n\" > /ws/app.py; printf %s $(sha256sum /ws/app.py \\| cut -c1-12) > /dev/termination-log'\nd=$(kubectl -n $TID get pod -l job-name=build -o jsonpath='{.items[0].status.containerStatuses[0].state.terminated.message}')\necho \"tasks.build.results.digest=$d\"                 # → tasks.build.results.digest=ba1a531f581d\njob deploy $d '[ \"$(sha256sum /ws/app.py \\| cut -c1-12)\" = \"$DIGEST\" ] \\&\\& echo \"deploy: $DIGEST 검증 OK\"'\nkubectl -n $TID logs job/deploy                       # → deploy: ba1a531f581d 검증 OK\nn1=$(kubectl -n $TID get pod -l job-name=build -o jsonpath='{.items[0].spec.nodeName}')\nn2=$(kubectl -n $TID get pod -l job-name=deploy -o jsonpath='{.items[0].spec.nodeName}')\n[ \"$n1\" = \"$n2\" ] && echo \"두 Task 파드가 같은 노드\"   # → 두 Task 파드가 같은 노드\npv=$(kubectl -n $TID get pvc workspace -o jsonpath='{.spec.volumeName}')\nkubectl get pv $pv -o jsonpath='{.spec.nodeAffinity.required.nodeSelectorTerms[0].matchExpressions[0].key}{\"\\n\"}'  # → kubernetes.io/hostname\n~~~\n- runAfter·결과 참조로 만든 DAG의 병렬 실행 단계를 계산합니다(finally는 마지막).\n~~~python\nfrom graphlib import TopologicalSorter\ndeps = {'clone': [], 'lint': ['clone'], 'unit-test': ['clone'], 'build': ['lint', 'unit-test'],\n        'scan': ['build'], 'sign': ['build'], 'update-config-repo': ['scan', 'sign']}\nts = TopologicalSorter(deps); ts.prepare(); level = 1\nwhile ts.is_active():\n    ready = sorted(ts.get_ready()); print(level, ready); ts.done(*ready); level += 1\nprint('finally', ['notify'])\n# → 1 ['clone']\n# → 2 ['lint', 'unit-test']\n# → 3 ['build']\n# → 4 ['scan', 'sign']\n# → 5 ['update-config-repo']\n# → finally ['notify']\n~~~\n(이 환경에서는 실행하지 않음: Tekton 이미지는 차단된 레지스트리(ghcr.io 등)에 있음)\n~~~yaml\napiVersion: tekton.dev/v1\nkind: Pipeline\nmetadata: {name: ci}\nspec:\n  tasks:\n  - {name: build, taskRef: {name: buildkit}}\n  - name: update-config-repo\n    runAfter: [build]\n    taskRef: {name: git-pr}\n    params: [{name: image-digest, value: $(tasks.build.results.IMAGE_DIGEST)}]\n  finally:\n  - {name: notify, taskRef: {name: slack}, params: [{name: status, value: $(tasks.status)}]}\n~~~\n\n## 5. CI와 CD 분리\n- CI(빌드·테스트·스캔·서명·푸시) → 설정 저장소에 다이제스트 PR → GitOps pull 배포. CI는 운영 자격증명 없음, 어드미션이 서명·출처 검증.\n\n## 6. 실무 연결·최신 동향\n- 장애: 종료 메시지 4KB 초과로 Result 유실, RWO Workspace로 Task 파드가 볼륨 노드에 묶여 Pending, 공유 빌드 노드에서 privileged DinD로 노드 탈취.\n- 플랫폼 팀: 표준 Task 카탈로그(빌드·스캔·서명)와 \"서명 없는 이미지 배포 거부\" 정책을 골든 패스로.\n- 동향: Kaniko 보관 뒤 BuildKit rootless·Buildah로 이동, SLSA 출처 증명 자동화.\n\n> 기술사 포인트: Task = 파드·step = 컨테이너·Result = 종료 메시지라는 구현 수준 대응, 빌드 권한 비교표, CI/CD 분리와 Chains 서명을 공급망 관점으로 엮어 쓰면 차별화됨.",
 "sum": "Tekton은 Task를 파드, step을 컨테이너로 실현하고 Workspace·Result(종료 메시지)로 단계 간 데이터를 넘기며 Pipeline DAG와 Chains 출처 증명으로 클러스터 안 CI를 구성합니다. 이미지 빌드는 docker.sock·DinD를 피하고 BuildKit rootless·Buildah 등 비특권 방식과 PSA restricted·사용자 네임스페이스로 격리하며, CI는 서명된 다이제스트만 설정 저장소에 올리고 배포는 GitOps가 맡도록 분리합니다.",
 "essay": {
  "q": "쿠버네티스 네이티브 CI/CD에 대하여 가. Tekton의 구성요소와 Task·step·Result의 쿠버네티스 구현 방식 나. 클러스터 안 이미지 빌드 방식 비교와 빌드 파드 보안 다. Tekton·Argo Workflows 비교 라. CI와 CD 분리와 공급망 보안(Chains) 적용 방안을 설명하시오.",
  "intro": "클러스터 안 CI/CD는 빌드를 쿠버네티스 자원으로 표준화하지만, 데이터 전달과 빌드 권한이 새 공격면이 된다.",
  "body": [
   "Tekton Task(파드)·step(컨테이너, entrypoint 순서 보장)·Pipeline DAG(runAfter·finally)·Workspace·Result(종료 메시지 4KB)·Triggers",
   "빌드 방식 비교표(docker.sock·DinD·BuildKit rootless·Kaniko 보관·Buildah)와 PSA restricted·hostUsers: false·빌드 노드 격리",
   "Tekton vs Argo Workflows(아티팩트 저장소·데이터/ML 배치) vs 외부 CI 러너",
   "CI는 다이제스트 PR, CD는 GitOps pull, Chains SLSA provenance 서명과 어드미션 검증"
  ],
  "concl": "빌드 표준 Task와 서명 검증 정책을 플랫폼이 제공해 \"빠른 빌드\"와 \"검증 가능한 공급망\"을 동시에 달성해야 한다.",
  "kw": [
   "Tekton",
   "TaskRun",
   "Workspace",
   "Result",
   "Chains",
   "BuildKit",
   "Kaniko",
   "Argo Workflows",
   "GitOps"
  ]
 },
 "rel": [
  "ec-gitops",
  "op-supply-chain-k8s",
  "op-pod-security"
 ]
}
);
