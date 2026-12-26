/* 쿠버네티스 코넬 노트 데이터 (op5) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "op-supply-chain-k8s",
 "s": "op",
 "area": "보안·정책",
 "title": "쿠버네티스 공급망 보안",
 "kw": [
  "다이제스트 고정",
  "imageID",
  "서명 검증 어드미션",
  "policy-controller",
  "ImageValidatingPolicy",
  "SLSA provenance",
  "허용 레지스트리",
  "크리덴셜 프로바이더"
 ],
 "cues": [
  [
   "태그가 아니라 다이제스트로 이미지를 고정해야 하는 이유를 노드 캐시 관점까지 설명하라.",
   "① 태그는 레지스트리의 가변 포인터라 같은 이름이 다른 내용을 가리킬 수 있다. ② imagePullPolicy IfNotPresent면 노드마다 캐시된 시점의 내용이 달라 같은 Deployment의 파드가 서로 다른 코드를 실행한다(캐시 편차). ③ @sha256 다이제스트는 매니페스트 바이트의 해시라 어느 노드·어느 시점에도 같은 내용이 보장되고, 서명·SBOM·provenance가 붙는 단위도 다이제스트다."
  ],
  [
   "파드 status.containerStatuses[].imageID는 무엇을 알려 주며 어떤 함정이 있나?",
   "① 런타임이 실제로 실행한 이미지의 식별자로, 레지스트리에서 받았으면 \"저장소@sha256:매니페스트 다이제스트\"가 찍혀 태그 배포라도 실제 내용을 감사할 수 있다. ② 사이드로드(ctr import 등)한 이미지는 레포 다이제스트가 없어 \"sha256:설정 다이제스트\"만 나온다. ③ status.image는 같은 내용의 다른 태그 이름을 보여 줄 수 있어 감사에는 imageID를 쓴다."
  ],
  [
   "서명 검증 어드미션 3종(Sigstore policy-controller, Kyverno ImageValidatingPolicy, Ratify)을 비교하라.",
   "① policy-controller: ClusterImagePolicy CRD, 네임스페이스 레이블 policy.sigstore.dev/include=true로 옵트인, key·keyless·static authority, 어드미션 시 태그를 다이제스트로 해석, 매치 정책 없는 이미지는 기본 거부. ② Kyverno ImageValidatingPolicy: CEL 함수 verifyImageSignatures·verifyAttestationSignatures, cosign·notary attestor, mutateDigest로 태그→다이제스트 변환. ③ Ratify: Notation 등 서명·아티팩트 검증 프레임워크로 Gatekeeper 외부 데이터와 연동."
  ],
  [
   "SBOM·SLSA provenance를 \"배포 정책\"에 연결한다는 것은 구체적으로 무엇인가?",
   "① 빌드 시스템이 이미지 다이제스트를 주체로 한 in-toto 증명(SLSA provenance, SBOM)을 서명해 레지스트리에 붙인다. ② 어드미션이 다이제스트의 증명 서명을 검증하고 내용(빌더 ID·소스 저장소·취약점 기준)을 CUE·Rego·CEL 정책으로 평가한다. ③ 통과한 다이제스트만 실행되므로 \"누가 어디서 어떻게 빌드했나\"가 실행 조건이 된다."
  ],
  [
   "쿠버네티스 프로젝트 자체 릴리스 아티팩트는 어떻게 검증하나?",
   "공식 문서(Verify Signed Kubernetes Artifacts, v1.26부터 베타)에 따르면 바이너리·SPDX·이미지를 cosign keyless로 서명한다. 이미지는 cosign verify에 인증서 ID krel-trust@k8s-releng-prod.iam.gserviceaccount.com, OIDC 발급자 https://accounts.google.com을 지정해 검증하고, provenance는 slsaprovenance1 타입 증명으로 확인한다."
  ],
  [
   "이미지 풀 자격 증명 관리에서 KubeletEnsureSecretPulledImages와 서비스어카운트 토큰 기반 크리덴셜 프로바이더가 해결하는 문제는?",
   "① 노드에 캐시된 사설 이미지를 자격 증명 없는 다른 파드가 IfNotPresent로 재사용하는 문제를 kubelet이 자격 재검증(imagePullCredentialsVerificationPolicy, 기본 NeverVerifyPreloadedImages)으로 막는다(KEP-2535, v1.35 베타). ② 장기 imagePullSecret 대신 파드 SA 토큰으로 레지스트리 단기 자격을 받는다(v1.34 베타)."
  ]
 ],
 "notes": "## 1. 개념\n- 쿠버네티스 공급망 보안 = 실행되는 바이트가 신뢰한 소스·빌드에서 왔음을 **어드미션 시점에 강제**하는 것(SLSA·SBOM 일반론은 정보보안 노트, OCI 명세는 Docker 노트).\n- 핵심 사슬: 소스 → 빌드(provenance) → 다이제스트 → 서명·증명 → 레지스트리 → **어드미션 검증** → kubelet 풀 → imageID 기록.\n\n## 2. 구성과 원리\n~~~text\nCI ─push→ registry (sha256:D) ← cosign sign / attest(SBOM, SLSA)\nkubectl → apiserver → mutating(태그→@D) → validating(서명·증명·레지스트리)\n        → etcd → scheduler → kubelet ─CRI PullImage(@D)→ containerd → imageID=repo@D\n~~~\n| 통제 지점 | 무엇을 막나 | 쿠버네티스 구현 |\n|---|---|---|\n| 다이제스트 고정 | 태그 재지정, 캐시 편차 | @sha256, mutateDigest |\n| 허용 레지스트리 | 타이포스쿼팅, 외부 이미지 | VAP startsWith, 미러 |\n| 서명 검증 | 위·변조, 무단 빌드 | policy-controller, Kyverno, Ratify |\n| 증명 정책 | 출처 불명 빌드, 취약 SBOM | in-toto 증명 + CUE·Rego·CEL |\n| 풀 자격 | 캐시된 사설 이미지 무단 재사용 | KubeletEnsureSecretPulledImages, 크리덴셜 프로바이더 |\n\n- VAP는 이미지 **문자열**만 본다(형식·접두 검사, 이름 정규화 없음) → 서명 검증은 레지스트리에 닿는 웹훅 몫.\n- 정책은 **Pod**에 걸어야 모든 컨트롤러를 덮는다. Deployment는 생기고 ReplicaSet이 FailedCreate를 반복하므로 템플릿 대상 Warn 바인딩을 같이 둔다.\n\n## 3. 실행 예시\n(1) 클러스터 안 레지스트리(hostPort 35123)에 푸시 → 태그 이동 → 태그·다이제스트 파드 비교. 푸시 이미지는 LABEL로 **새 이미지 ID**를 만든다(5절 사례 ②).\n~~~yaml\n# file: registry.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: registry}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers:\n  - {name: registry, image: \"registry:3.0.0\", imagePullPolicy: IfNotPresent, ports: [{containerPort: 5000, hostPort: 35123}], resources: {requests: {cpu: 50m, memory: 64Mi}, limits: {memory: 128Mi}}}\n~~~\n~~~sh\nkload registry:3.0.0\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f registry.yaml >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/registry --timeout=180s >/dev/null\nNODE=$(kubectl -n $TID get pod registry -o jsonpath='{.spec.nodeName}')\nkubectl -n $TID port-forward pod/registry 0:5000 >pf.log 2>&1 & PF=$!\ntrap 'kill $PF 2>/dev/null || true; docker rmi $TID-b $TID-a >/dev/null 2>&1 || true' EXIT\nREPO=demo$(date +%s%N)          # 실행마다 새 저장소·새 이미지 ID\nfor b in busybox:1.37 alpine:3.22; do   # 사전 적재 이미지 자체는 푸시 금지\n  printf 'FROM %s\\nLABEL cornell.demo=%s\\n' $b \"$REPO\" | docker build -q -t $TID-${b:0:1} - >/dev/null; done\nP=\"\"; for i in $(seq 30); do P=$(grep -oE '127\\.0\\.0\\.1:[0-9]+' pf.log | head -1 | cut -d: -f2 || true); [ -n \"$P\" ] && break; sleep 1; done\npush() { docker tag $1 localhost:$P/$REPO:v1 && docker push localhost:$P/$REPO:v1 2>&1 | grep -oE 'digest: sha256:[a-f0-9]{64}' | cut -d' ' -f2\n  docker rmi localhost:$P/$REPO:v1 >/dev/null; }\nCMD='[ -f /etc/alpine-release ] && echo alpine || busybox | head -1 | cut -d\" \" -f1,2'\nrun() { kubectl -n $TID run $1 --image=$2 --image-pull-policy=$3 --restart=Never --overrides=\"{\\\"spec\\\":{\\\"nodeSelector\\\":{\\\"kubernetes.io/hostname\\\":\\\"$NODE\\\"},\\\"terminationGracePeriodSeconds\\\":0}}\" --command -- sh -c \"$CMD\" >/dev/null\n  kubectl -n $TID wait --for=jsonpath='{.status.phase}'=Succeeded pod/$1 --timeout=180s >/dev/null\n  echo \"$1: $(kubectl -n $TID logs $1)\"; }\nD1=$(push $TID-b)\nrun tag-1 localhost:35123/$REPO:v1 IfNotPresent  # → tag-1: BusyBox v1.37.0\nD2=$(push $TID-a)\n[ \"$D1\" != \"$D2\" ] && echo \"태그 v1 이동\"   # → 태그 v1 이동\nrun tag-2 localhost:35123/$REPO:v1 IfNotPresent  # → tag-2: BusyBox v1.37.0\nrun tag-3 localhost:35123/$REPO:v1 Always  # → tag-3: alpine\nrun pin localhost:35123/$REPO@$D1 Always  # → pin: BusyBox v1.37.0\nID=$(kubectl -n $TID get pod tag-3 -o jsonpath='{.status.containerStatuses[0].imageID}')\n[ \"$ID\" = \"localhost:35123/$REPO@$D2\" ] && echo \"tag-3 imageID=repo@D2\"   # → tag-3 imageID=repo@D2\n~~~\n(2) VAP로 다이제스트 고정·허용 레지스트리를 Pod에 강제(이 네임스페이스만, 실무는 init·ephemeral 컨테이너도 검사)하고 풀 자격 설정을 본다.\n~~~yaml\n# file: vap.yaml\napiVersion: admissionregistration.k8s.io/v1\nkind: ValidatingAdmissionPolicy\nmetadata: {name: op-supply-chain-k8s-digest}\nspec:\n  failurePolicy: Fail\n  matchConstraints:\n    resourceRules: [{apiGroups: [\"\"], apiVersions: [\"v1\"], operations: [\"CREATE\", \"UPDATE\"], resources: [\"pods\"]}]\n  validations:\n  - {expression: \"object.spec.containers.all(c, c.image.matches('@sha256:[a-f0-9]{64}$'))\", message: \"image must be pinned by digest\"}\n  - {expression: \"object.spec.containers.all(c, c.image.startsWith('localhost:35123/') || c.image.startsWith('docker.io/library/'))\", message: \"registry not in allowlist\"}\n---\napiVersion: admissionregistration.k8s.io/v1\nkind: ValidatingAdmissionPolicyBinding\nmetadata: {name: op-supply-chain-k8s-digest}\nspec:\n  policyName: op-supply-chain-k8s-digest\n  validationActions: [Deny]\n  matchResources: {namespaceSelector: {matchLabels: {cornell-topic: op-supply-chain-k8s}}}\n~~~\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl apply -f vap.yaml >/dev/null\nD=sha256:$(printf d | sha256sum | cut -c1-64)\ntry() { if kubectl -n $TID run x --image=\"${1/@D/@$D}\" --dry-run=server -o name >/dev/null 2>err.txt; then echo \"$1 → 허용\"; else echo \"$1 → $(grep -oE 'pinned by digest|not in allowlist' err.txt)\"; fi; }\nfor i in $(seq 30); do kubectl -n $TID run w --image=nginx:1.29-alpine --dry-run=server >/dev/null 2>&1 || break; sleep 1; done\nfor i in docker.io/library/nginx:1.29-alpine quay.io/x/y@D nginx@D docker.io/library/nginx@D; do try $i; done\n# → docker.io/library/nginx:1.29-alpine → pinned by digest\n# → quay.io/x/y@D → not in allowlist\n# → nginx@D → not in allowlist\n# → docker.io/library/nginx@D → 허용\nkubectl -n $TID create deployment web --image=nginx:1.29-alpine >/dev/null && echo \"Deployment 생성됨\"   # → Deployment 생성됨\nfor i in $(seq 30); do kubectl -n $TID get events --field-selector reason=FailedCreate -o name | grep -q . && break; sleep 1; done\nkubectl -n $TID get events --field-selector reason=FailedCreate -o jsonpath='{.items[0].involvedObject.kind}{\"\\n\"}'   # → ReplicaSet\nkubectl delete -f vap.yaml >/dev/null\nkubectl get --raw /metrics | grep -oE 'kubernetes_feature_enabled\\{name=\"KubeletEnsureSecretPulledImages\",stage=\"[A-Z]*\"\\} [01]' | sed 's/kubernetes_feature_enabled//'   # → {name=\"KubeletEnsureSecretPulledImages\",stage=\"BETA\"} 1\nkubectl get --raw /api/v1/nodes/kc-worker/proxy/configz | jq -r '.kubeletconfig.imagePullCredentialsVerificationPolicy'   # → NeverVerifyPreloadedImages\n~~~\n- 관찰: 태그는 노드 캐시에 따라 결과가 갈리고(tag-2·tag-3) 다이제스트는 늘 같다(pin).\n\n## 4. 서명 검증 정책 예시\n(이 환경에서는 실행하지 않음: policy-controller 이미지가 Docker Hub 밖)\n~~~yaml\napiVersion: policy.sigstore.dev/v1beta1\nkind: ClusterImagePolicy\nmetadata: {name: corp-signed}\nspec:\n  images: [{glob: \"registry.corp.example/**\"}]\n  authorities:\n  - keyless:\n      identities: [{issuer: \"https://token.actions.githubusercontent.com\", subjectRegExp: \"^https://github.com/corp/.*\"}]\n    attestations:\n    - name: provenance\n      predicateType: https://slsa.dev/provenance/v1\n      policy: {type: cue, data: \"predicate: buildDefinition: buildType: =~ \\\"^https://\\\"\"}\n~~~\n\n## 5. 실무 연결·최신 동향\n- 쿠버네티스 릴리스도 cosign keyless 서명·SPDX SBOM·SLSA provenance를 제공한다(공식 문서). Kyverno ImageValidatingPolicy는 v1 Stable(문서 v1.20 기준, CEL).\n- 장애 사례 ①: 서명 검증 웹훅 failurePolicy Fail + 웹훅 다운 → 모든 파드 생성 중단(kube-system은 정책에서 제외). 레지스트리 장애는 어드미션 타임아웃(최대 30초)으로 번진다 → 검증 캐시·미러·비상 우회.\n- 장애 사례 ②: KubeletEnsureSecretPulledImages는 이미지 ID별 풀 기록을 남긴다. 사전 적재 이미지와 ID가 같은 이미지를 레지스트리에서 한 번 받으면 같은 ID의 사전 적재 이미지까지 재검증 대상이 되어, 레지스트리에 못 닿는 노드에서 ErrImagePull이 난다(이 실습 클러스터에서 실제 발생).\n- 대규모 운영: 다이제스트 변환은 GitOps 저장소에서 한다(어드미션 변환은 Git과 드리프트).\n\n> 기술사 포인트: \"다이제스트(무결성) → 서명(진정성) → 증명 정책(출처) → 풀 자격(접근)\" 4단계를 통제 지점(어드미션·kubelet)에 매핑하고, 웹훅 가용성 리스크와 Pod 대상 정책의 함정을 견해로 쓴다.",
 "sum": "쿠버네티스 공급망 보안은 이미지 다이제스트를 실행 단위로 고정하고, 어드미션에서 서명·SLSA provenance·SBOM 증명과 허용 레지스트리를 검증해 신뢰한 빌드만 실행되게 하는 것이다. 태그는 가변이라 노드 캐시에 따라 다른 코드가 돌 수 있고, imageID로 실제 실행 내용을 감사한다. 풀 자격은 KubeletEnsureSecretPulledImages와 SA 토큰 기반 크리덴셜 프로바이더로 관리한다.",
 "essay": {
  "q": "컨테이너 이미지 공급망 공격에 대응하기 위한 쿠버네티스 배포 통제에 대하여 설명하시오. (가) 태그와 다이제스트 배포의 차이와 위험 (나) 서명·증명 검증 어드미션의 구조와 도구 비교 (다) 운영상 가용성 리스크와 대책",
  "intro": "SolarWinds·Codecov류 공급망 공격 이후, 실행 시점에 \"무엇이 어디서 빌드되었나\"를 강제하는 것이 클러스터 보안의 핵심이 되었다.",
  "body": [
   "(가) 태그는 가변 포인터라 재지정·노드 캐시 편차로 다른 코드가 실행됨, @sha256 다이제스트는 매니페스트 해시로 불변, status.imageID로 실행 내용 감사",
   "(나) 어드미션 사슬: mutating(태그→다이제스트) → validating(서명·증명·허용 레지스트리), policy-controller(ClusterImagePolicy·keyless)·Kyverno ImageValidatingPolicy(CEL)·Ratify(Notation·Gatekeeper) 비교, VAP는 문자열 검사만",
   "(다) 웹훅 failurePolicy와 가용성, kube-system 제외, 검증 캐시·레지스트리 미러, Pod 대상 정책과 FailedCreate, GitOps에서 다이제스트 고정",
   "풀 자격 관리: imagePullSecret 대신 크리덴셜 프로바이더·SA 토큰, KubeletEnsureSecretPulledImages로 캐시 이미지 재검증"
  ],
  "concl": "공급망 통제는 도구보다 \"다이제스트가 정책의 기본 단위\"라는 원칙과, 검증 계층의 가용성 설계를 함께 갖출 때 실효가 있다.",
  "kw": [
   "다이제스트",
   "imageID",
   "노드 캐시",
   "서명 검증",
   "SLSA provenance",
   "SBOM",
   "어드미션",
   "failurePolicy",
   "허용 레지스트리"
  ]
 },
 "rel": [
  "op-policy-engines",
  "ar-api-extension",
  "ar-cri-runtime"
 ]
},
{
 "id": "op-cluster-hardening",
 "s": "op",
 "area": "보안·정책",
 "title": "클러스터 하드닝과 감사",
 "kw": [
  "4C",
  "MITRE ATT&CK Containers",
  "CIS Kubernetes Benchmark",
  "anonymous-auth",
  "kubelet 웹훅 인가",
  "감사 정책",
  "etcd mTLS",
  "저장 시 암호화"
 ],
 "cues": [
  [
   "쿠버네티스 위협 모델을 4C와 MITRE ATT&CK for Containers로 어떻게 구조화하나?",
   "① 4C(Cloud·Cluster·Container·Code)는 방어 계층, 바깥 계층이 뚫리면 안쪽 통제가 무력해진다. ② ATT&CK Containers 매트릭스는 공격 전술(초기 접근·실행·지속·권한 상승·방어 회피·자격 증명 접근·탐색·측면 이동·영향) 축이다. ③ 둘을 교차해 \"전술별로 어느 계층의 어떤 통제(RBAC·PSA·NetworkPolicy·감사)가 막는가\" 표를 만든다."
  ],
  [
   "CIS Kubernetes Benchmark의 항목 구조와 점검 방식을 설명하라.",
   "① 1.x 계열 기준 장: 컨트롤 플레인 구성요소(설정 파일 권한·API 서버·컨트롤러 매니저·스케줄러), etcd, 컨트롤 플레인 설정(인증·로깅), 워커 노드(설정 파일·kubelet), 정책(RBAC·SA·PSS·NetworkPolicy·Secret). ② 항목마다 Level 1·2 프로파일, 자동·수동 구분, 감사·조치 절차가 있다. ③ kube-bench 같은 도구가 플래그·파일 권한을 자동 점검하되, 관리형은 해당 클라우드 전용 벤치마크를 쓴다."
  ],
  [
   "API 서버 anonymous-auth의 기본값과 안전하게 다루는 방법은?",
   "① 미지정 시 true로, 익명 요청은 system:anonymous·system:unauthenticated로 인증되고 RBAC가 제한한다(기본으로 /version·/healthz 등 public-info만). ② 끄면 로드밸런서 헬스체크가 깨질 수 있다. ③ AuthenticationConfiguration의 anonymous.conditions로 /healthz·/readyz·/livez만 허용하는 방식이 KEP-4633으로 v1.34 GA, 플래그와 동시 사용 불가."
  ],
  [
   "kubelet API(10250) 하드닝 항목과 세분화 인가(KubeletFineGrainedAuthz)의 의미는?",
   "① authentication.anonymous.enabled false(익명 401), webhook 인증, authorization.mode Webhook(SubjectAccessReview로 API 서버에 위임), readOnlyPort 0. ② 과거엔 /pods 조회에도 nodes/proxy가 필요해 exec까지 열렸다. 세분화 인가는 nodes/pods·nodes/healthz·nodes/configz 등 서브리소스를 먼저 확인하고 없으면 nodes/proxy로 대체 확인한다(이 클러스터에서 GA). ③ 웹훅 인가 결과는 허용 5분·거부 30초 캐시되어 권한 회수가 즉시 반영되지 않는다."
  ],
  [
   "감사 정책의 레벨과 단계, 설계 원칙은?",
   "① 레벨: None·Metadata·Request·RequestResponse. ② 단계: RequestReceived·ResponseStarted·ResponseComplete·Panic. ③ 규칙은 위에서부터 첫 일치가 적용되므로 소음(헬스체크·워치·이벤트)을 None으로 먼저 거르고, secrets·configmaps·tokenreviews는 Metadata로(본문에 비밀이 남지 않게), 쓰기 동작은 Request 이상으로 둔다. omitStages로 RequestReceived를 생략해 양을 줄인다."
  ],
  [
   "etcd와 Secret 저장 보호를 위한 하드닝 항목은?",
   "① etcd --client-cert-auth·--peer-client-cert-auth로 상호 TLS 강제(인증서 없는 클라이언트는 TLS 단계에서 거부), 클라이언트 포트는 API 서버만 접근하도록 네트워크 제한. ② 데이터 디렉터리 700, 키 파일 600. ③ API 서버 --encryption-provider-config로 저장 시 암호화(KMS v2 권장, KMS v1은 사용 중단), 백업 스냅샷도 암호화·접근 통제."
  ]
 ],
 "notes": "## 1. 개념\n- 하드닝 = 기본 설정의 공격 표면을 줄이고(인증·인가·노출 최소화) 감사로 사후 추적성을 확보하는 활동. 개요는 정보보안 노트, RBAC는 RBAC 노트.\n- 위협 모델: **4C**(Cloud → Cluster → Container → Code) × **MITRE ATT&CK for Containers** 전술. 대표 경로: 노출된 kubelet(초기 접근) → exec(실행) → SA 토큰 탈취(자격 증명) → privileged 파드(권한 상승) → etcd·Secret(영향).\n\n## 2. 구성과 원리\n~~~text\nclient → apiserver [인증 x509·토큰·OIDC·익명] → [인가 Node,RBAC] → [어드미션] → [감사]\n              │ mTLS                          │ x509 클라이언트 인증서\n        etcd :2379 (client-cert-auth)   kubelet :10250 (익명 false, Webhook 인가 → SAR)\n~~~\n| 계층 | 설정 | kubeadm 기본 | 권고 |\n|---|---|---|---|\n| API 서버 | authorization-mode | Node,RBAC | 유지, AlwaysAllow 금지 |\n| API 서버 | anonymous-auth | 미지정(true) | 헬스 경로만 허용 |\n| API 서버 | audit-policy-file | 없음 | 감사 정책 + 원격 전송 |\n| API 서버 | encryption-provider-config | 없음 | KMS v2 |\n| API 서버·CM·스케줄러 | profiling | 미지정(true) | false |\n| etcd | client-cert-auth | true | 유지 + 망 격리 |\n| kubelet | anonymous·authorization | false·Webhook | 유지, readOnlyPort 0 |\n| kubelet | seccompDefault | false | true(호환성 검증 후) |\n\n- CIS Kubernetes Benchmark(1.x 구조): ① 컨트롤 플레인 구성요소 ② etcd ③ 컨트롤 플레인 설정 ④ 워커 노드 ⑤ 정책. 항목마다 Level 1·2, 자동·수동, 감사·조치. cisecurity.org 목록상 최신은 2.1.0(대상 버전 (확인 필요)).\n- 감사: 레벨(None·Metadata·Request·RequestResponse), 단계(RequestReceived·ResponseStarted·ResponseComplete·Panic), 백엔드(log·webhook), 첫 일치 규칙.\n\n## 3. 실행 예시\n(1) 정적 파드 명령줄과 kubelet configz를 파싱해 CIS식 점검(읽기만).\n~~~python\n# file: checker.py\nimport json\ndef flags(c):\n    return dict(a[2:].partition('=')[::2] for a in json.load(open(c + '.json'))[1:])\napi, cm, etcd = (flags(c) for c in ('kube-apiserver', 'kube-controller-manager', 'etcd'))\nkl = json.load(open('kubelet.json'))\nam = api.get('authorization-mode', '').split(',')\nR = [('apiserver authorization-mode Node,RBAC', {'Node', 'RBAC'} <= set(am) and 'AlwaysAllow' not in am),\n     ('apiserver NodeRestriction', 'NodeRestriction' in api.get('enable-admission-plugins', '')),\n     ('apiserver 익명 제한', api.get('anonymous-auth') == 'false' or 'authentication-config' in api, 'WARN'),\n     ('apiserver profiling=false', api.get('profiling') == 'false'),\n     ('apiserver 감사 로그', 'audit-policy-file' in api),\n     ('apiserver 저장 시 암호화', 'encryption-provider-config' in api),\n     ('controller-manager SA별 자격', cm.get('use-service-account-credentials') == 'true'),\n     ('etcd client·peer 인증서 인증', etcd.get('client-cert-auth') == etcd.get('peer-client-cert-auth') == 'true'),\n     ('kubelet 익명 비활성', kl['authentication']['anonymous']['enabled'] is False),\n     ('kubelet Webhook 인가', kl['authorization']['mode'] == 'Webhook'),\n     ('kubelet seccompDefault', kl.get('seccompDefault') is True, 'WARN')]\nout = [('PASS' if ok else (w or ['FAIL'])[0], n) for n, ok, *w in R]\nfor s, n in out:\n    print(s, n)\nprint(*[f'{k} {sum(s == k for s, _ in out)}' for k in ('PASS', 'FAIL', 'WARN')])\n~~~\n~~~sh\nfor c in kube-apiserver kube-controller-manager etcd; do\n  kubectl -n kube-system get pod $c-kc-control-plane -o json | jq '.spec.containers[0].command' > $c.json\ndone\nkubectl get --raw /api/v1/nodes/kc-worker/proxy/configz | jq '.kubeletconfig' > kubelet.json\npython3 checker.py\n# → PASS apiserver authorization-mode Node,RBAC\n# → PASS apiserver NodeRestriction\n# → WARN apiserver 익명 제한\n# → FAIL apiserver profiling=false\n# → FAIL apiserver 감사 로그\n# → FAIL apiserver 저장 시 암호화\n# → PASS controller-manager SA별 자격\n# → PASS etcd client·peer 인증서 인증\n# → PASS kubelet 익명 비활성\n# → PASS kubelet Webhook 인가\n# → WARN kubelet seccompDefault\n# → PASS 6 FAIL 3 WARN 2\n~~~\n(2) kubelet API: 익명 401, 무권한 SA 403(세분화 인가 메시지), nodes/pods만 가진 SA는 /pods만 200.\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID create sa nobody >/dev/null; kubectl -n $TID create sa reader >/dev/null\nkubectl create clusterrole $TID-nodes-pods --verb=get --resource=nodes/pods >/dev/null\nkubectl create clusterrolebinding $TID-reader --clusterrole=$TID-nodes-pods --serviceaccount=$TID:reader >/dev/null\nfor i in $(seq 30); do [ \"$(kubectl auth can-i get nodes --subresource=pods --as=system:serviceaccount:$TID:reader 2>/dev/null || true)\" = yes ] && break; sleep 1; done\nT1=$(kubectl -n $TID create token nobody --duration=10m); T2=$(kubectl -n $TID create token reader --duration=10m)\nU=https://localhost:10250\nk() { echo \"$1: $(docker exec kc-worker curl -sk -o /dev/null -w '%{http_code}' \"${@:2}\")\"; }\nk \"익명 /pods\" $U/pods   # → 익명 /pods: 401\nk \"nobody /pods\" -H \"Authorization: Bearer $T1\" $U/pods   # → nobody /pods: 403\ndocker exec kc-worker curl -sk -H \"Authorization: Bearer $T1\" $U/pods | grep -oE 'resource=nodes, subresource\\(s\\)=\\[pods proxy\\]'   # → resource=nodes, subresource(s)=[pods proxy]\nk \"reader /pods\" -H \"Authorization: Bearer $T2\" $U/pods   # → reader /pods: 200\nk \"reader /configz\" -H \"Authorization: Bearer $T2\" $U/configz   # → reader /configz: 403\nk \"reader POST /run\" -X POST -H \"Authorization: Bearer $T2\" \"$U/run/x/y/z?cmd=id\"   # → reader POST /run: 403\n~~~\n(3) API 서버 익명 요청의 범위와 etcd 상호 TLS.\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID run anon --image=curlimages/curl:8.17.0 --overrides='{\"spec\":{\"automountServiceAccountToken\":false,\"terminationGracePeriodSeconds\":0}}' --command -- sleep 3600 >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/anon --timeout=180s >/dev/null\na() { kubectl -n $TID exec anon -- curl -sk -o /dev/null -w '%{http_code}' https://kubernetes.default.svc$1; }\necho \"익명 /version $(a /version), /readyz $(a /readyz), /api/v1/namespaces $(a /api/v1/namespaces)\"   # → 익명 /version 200, /readyz 200, /api/v1/namespaces 403\nkubectl get clusterrolebinding system:public-info-viewer -o jsonpath='{.subjects[*].name}{\"\\n\"}'   # → system:authenticated system:unauthenticated\ndocker exec kc-control-plane curl -sS -k https://127.0.0.1:2379/version 2>&1 | grep -o 'alert certificate required' || true   # → alert certificate required\nP=/etc/kubernetes/pki\ndocker exec kc-control-plane curl -s --cacert $P/etcd/ca.crt --cert $P/apiserver-etcd-client.crt --key $P/apiserver-etcd-client.key https://127.0.0.1:2379/version | jq -r .etcdserver   # → 3.7.0\n~~~\n\n## 4. 감사 정책 예시\n(이 환경에서는 실행하지 않음: API 서버 플래그 변경 금지)\n~~~yaml\napiVersion: audit.k8s.io/v1\nkind: Policy\nomitStages: [\"RequestReceived\"]\nrules:\n- {level: None, nonResourceURLs: [\"/healthz*\", \"/readyz*\", \"/livez*\", \"/version\"]}\n- {level: None, verbs: [\"watch\"]}\n- level: Metadata\n  resources: [{group: \"\", resources: [\"secrets\", \"configmaps\"]}, {group: \"authentication.k8s.io\", resources: [\"tokenreviews\"]}]\n- level: RequestResponse\n  verbs: [\"create\", \"update\", \"patch\", \"delete\"]\n  resources: [{group: \"rbac.authorization.k8s.io\"}, {group: \"\", resources: [\"pods/exec\", \"nodes/proxy\"]}]\n- {level: Request, verbs: [\"create\", \"update\", \"patch\", \"delete\", \"deletecollection\"]}\n- level: Metadata\n~~~\n\n## 5. 실무 연결·최신 동향\n- kubelet 웹훅 인가 캐시(configz: 허용 5m·거부 30s)로 RBAC 회수 후에도 kubelet 접근이 몇 분 남는다 → 사고 대응 시 SA 삭제로 토큰도 무효화.\n- 익명 헬스 경로 제한(KEP-4633)은 v1.34 GA, AuthenticationConfiguration 파일로 관리한다.\n- 장애 사례: 전체에 RequestResponse를 걸어 API 서버 메모리·디스크 폭증과 secrets 본문 유출. 감사 webhook 백엔드 지연이 API 지연으로 번짐(배치 모드 권장).\n- 관리형(EKS·GKE·AKS)은 플래그를 못 바꾸므로 해당 클라우드 CIS 벤치마크 + 감사 로그 연동·프라이빗 엔드포인트가 실질 통제다.\n\n> 기술사 포인트: 하드닝은 \"인증 → 인가 → 어드미션 → 감사\"와 \"API 서버·kubelet·etcd\" 2축 표로 정리하고, 기본값(kubeadm)과 권고값의 차이·운영 부작용(헬스체크, 감사 비용, 캐시)을 견해로 쓴다.",
 "sum": "클러스터 하드닝은 4C와 ATT&CK 전술로 위협을 모델링하고, CIS Benchmark 구조에 따라 API 서버·kubelet·etcd의 인증·인가·노출을 최소화하는 일이다. kubeadm 기본값은 인가·kubelet·etcd mTLS는 안전하지만 감사·저장 시 암호화·profiling은 별도 설정이 필요하다. 감사 정책은 첫 일치 규칙으로 소음을 거르고 비밀 본문이 남지 않게 레벨을 설계한다.",
 "essay": {
  "q": "쿠버네티스 클러스터 하드닝 방안을 설명하시오. (가) 위협 모델과 CIS Benchmark 구조 (나) API 서버·kubelet·etcd 구성요소별 하드닝 항목 (다) 감사 정책 설계와 운영 시 고려사항",
  "intro": "쿠버네티스는 API가 곧 공격 표면이므로, 구성요소별 기본값을 점검하고 감사로 추적성을 확보하는 체계적 하드닝이 필요하다.",
  "body": [
   "(가) 4C 계층과 MITRE ATT&CK for Containers 전술 교차, CIS 5개 장(컨트롤 플레인·etcd·설정·워커 노드·정책), Level 1·2, kube-bench 자동 점검",
   "(나) API 서버: Node,RBAC·NodeRestriction·anonymous.conditions·profiling·encryption-provider-config(KMS v2), kubelet: anonymous false·Webhook 인가·세분화 인가(nodes/pods)·readOnlyPort 0, etcd: client-cert-auth·파일 권한·네트워크 격리",
   "(다) 감사 레벨 4종·단계 4종, 첫 일치 규칙, secrets는 Metadata, omitStages, log·webhook 백엔드와 성능",
   "운영 고려: 헬스체크 호환, 웹훅 인가 캐시로 권한 회수 지연, 관리형 클러스터의 책임 분담"
  ],
  "concl": "하드닝은 일회성 점검이 아니라 점검 자동화(CIS)와 감사·이상 탐지를 묶은 지속 통제로 운영해야 한다.",
  "kw": [
   "4C",
   "ATT&CK",
   "CIS",
   "anonymous-auth",
   "Webhook 인가",
   "NodeRestriction",
   "client-cert-auth",
   "감사 정책",
   "KMS"
  ]
 },
 "rel": [
  "ar-apiserver-pipeline",
  "op-rbac",
  "ar-kubelet"
 ]
},
{
 "id": "op-multitenancy",
 "s": "op",
 "area": "보안·정책",
 "title": "멀티테넌시 설계",
 "kw": [
  "소프트·하드 멀티테넌시",
  "네임스페이스 묶음",
  "ResourceQuota",
  "LimitRange",
  "NetworkPolicy",
  "PSA",
  "가상 컨트롤 플레인",
  "Capsule"
 ],
 "cues": [
  [
   "소프트 멀티테넌시와 하드 멀티테넌시를 신뢰 모델과 격리 수단으로 구분하라.",
   "① 소프트: 테넌트가 같은 조직의 팀처럼 서로 어느 정도 신뢰, 네임스페이스 + RBAC·쿼터·NetworkPolicy·PSA로 실수와 소음 이웃을 막는다. ② 하드: 서로 신뢰하지 않는 고객·외부 코드, 커널 공유·컨트롤 플레인 공유 자체가 위협이라 전용 노드·샌드박스 런타임(gVisor·Kata)·가상 컨트롤 플레인·클러스터 분리까지 쓴다. ③ 격리 강도와 비용·운영 부담이 비례한다."
  ],
  [
   "네임스페이스 단위 테넌트 격리 묶음 5가지와 각자 막는 위협은?",
   "① RBAC(RoleBinding): 다른 테넌트 API 객체 접근 차단. ② ResourceQuota: 자원·객체 수 독점(소음 이웃) 차단, NodePort·LoadBalancer 개수 0으로 노출 통제. ③ LimitRange: requests 미기재 파드에 기본값을 넣어 쿼터 계산 가능하게. ④ NetworkPolicy: 테넌트 간 east-west 트래픽 차단. ⑤ PSA restricted: 노드 탈출(privileged·hostPath·hostNetwork) 차단."
  ],
  [
   "ResourceQuota에 requests.cpu가 있는데 LimitRange가 없으면 어떤 일이 생기나?",
   "쿼터가 계산할 값이 없어 requests를 적지 않은 파드는 \"must specify requests.cpu\" 류 오류로 거부된다. LimitRange defaultRequest·default가 어드미션 단계에서 값을 채워 주므로 둘은 짝으로 둔다. 또한 쿼터는 생성 시점에 검사하므로 이미 있는 파드는 쿼터를 낮춰도 쫓겨나지 않는다."
  ],
  [
   "내장 ClusterRole edit을 테넌트 소유자에게 RoleBinding으로 줄 때 충분한 점과 부족한 점은?",
   "① 충분: 워크로드·서비스·ConfigMap·Secret을 자기 네임스페이스에서 다루고, Role·RoleBinding·ResourceQuota·LimitRange는 수정 못 해 RBAC·쿼터 묶음은 스스로 풀 수 없다. ② 부족: Secret 읽기·파드 exec·아무 SA로 파드 생성이 가능해 네임스페이스 안 권한 상승을 못 막는다. ③ edit에는 networkpolicies 생성·수정·삭제가 들어 있어(can-i로 확인), 테넌트가 허용 정책을 추가해 격리를 스스로 풀 수 있다(NetworkPolicy는 허용의 합집합) → 테넌트가 덮을 수 없는 AdminNetworkPolicy·Calico GlobalNetworkPolicy 같은 관리자 계층이 필요하다."
  ],
  [
   "가상 컨트롤 플레인(vCluster·Kamaji) 방식은 무엇을 해결하고 어떤 한계가 있나?",
   "① 테넌트마다 API 서버·데이터 저장소를 따로 주어 CRD·클러스터 범위 객체·RBAC를 테넌트가 관리자처럼 쓰게 한다(네임스페이스 방식의 클러스터 범위 객체 문제 해결). ② vCluster는 호스트 네임스페이스 안 파드로 가상 클러스터를 띄우고 싱커가 파드를 호스트에 동기화, Kamaji는 테넌트 컨트롤 플레인을 관리 클러스터의 파드로 운영하고 워커 노드는 테넌트 전용. ③ 노드·커널을 공유하면 데이터 플레인 격리는 여전히 노드 격리·샌드박스에 의존한다."
  ],
  [
   "테넌트 수가 수백 개일 때 \"클러스터 per 테넌트\" 대신 공유 클러스터를 고르는 판단 기준은?",
   "① 신뢰 수준(외부 고객 코드면 하드 격리 필요), ② 규제·데이터 주권 요구, ③ 테넌트별 CRD·버전 독립 필요 여부, ④ 운영 인력과 컨트롤 플레인 고정비, ⑤ 자원 효율(빈 패킹) 이점. 보통 사내 팀은 공유 + 네임스페이스 묶음(Capsule 등으로 자동화), 외부 고객은 가상 컨트롤 플레인 또는 전용 노드 풀, 강한 규제는 전용 클러스터로 계층화한다."
  ]
 ],
 "notes": "## 1. 개념\n- 멀티테넌시 = 한 클러스터를 여러 팀·고객이 공유하면서 **보안 격리·공정한 자원 배분·독립 운영**을 보장하는 설계. Tenant 객체는 없고 네임스페이스와 정책 객체를 조합한다.\n- 소프트(내부 팀, 실수·소음 이웃 방지) vs 하드(상호 불신, 커널·컨트롤 플레인 공유 자체가 위협). 판단 축: 신뢰·규제·API 독립성·비용.\n\n## 2. 구성과 원리\n~~~text\n테넌트 NS ─┬ RoleBinding(edit → owner)   : API 격리\n           ├ ResourceQuota + LimitRange  : 자원 공정성\n           ├ NetworkPolicy (+ANP)        : 트래픽 격리\n           ├ PSA restricted              : 노드 탈출 차단\n           └ (선택) 테인트·RuntimeClass(gVisor·Kata) 노드\n공유: apiserver·etcd·CoreDNS·CNI·커널 ← 하드 격리 문제\n~~~\n| 모델 | 격리 단위 | CRD 등 클러스터 객체 | 비용·운영 | 적합 |\n|---|---|---|---|---|\n| 네임스페이스 + 정책 묶음 | 네임스페이스 | 관리자만 | 가장 낮음 | 사내 팀, 소프트 |\n| Capsule류 오퍼레이터 | 네임스페이스 그룹 | 일부 위임 | 낮음 | 팀이 여러 NS 소유 |\n| 가상 컨트롤 플레인(vCluster·Kamaji) | 테넌트 API 서버 | 테넌트 자유 | 중간 | 플랫폼 고객, CRD 독립 |\n| 전용 노드 풀 + 샌드박스 런타임 | 노드·커널 | 관리자만 | 중간~높음 | 신뢰 안 되는 코드 |\n| 클러스터 per 테넌트 | 클러스터 | 완전 독립 | 가장 높음 | 규제·외부 고객 |\n\n- 쿼터·LimitRange는 **어드미션**에서 동작한다(LimitRanger 기본값 주입 → ResourceQuota 합계 검사). NetworkPolicy는 CNI(여기 Calico)가 집행하므로 미지원 CNI면 객체만 있고 효과가 없다.\n- 클러스터 범위 누수(CRD·ClusterRole·PriorityClass, DNS로 남의 서비스 탐색) → 가상 컨트롤 플레인이 필요한 이유.\n- 도구 동향: HNC 저장소는 2025-04-17 보관(archived), Capsule은 CNCF 샌드박스(2022-12 수용), vCluster·Kamaji는 가상 컨트롤 플레인 오픈소스.\n\n## 3. 실행 예시\n테넌트 묶음(TENANT 자리에 네임스페이스 이름)과 파드 템플릿:\n~~~yaml\n# file: tenant.yaml\napiVersion: v1\nkind: Namespace\nmetadata:\n  name: TENANT\n  labels: {cornell-topic: op-multitenancy, tenant: TENANT, pod-security.kubernetes.io/enforce: restricted, pod-security.kubernetes.io/enforce-version: latest}\n---\napiVersion: v1\nkind: ServiceAccount\nmetadata: {name: owner, namespace: TENANT}\n---\napiVersion: rbac.authorization.k8s.io/v1\nkind: RoleBinding\nmetadata: {name: owner-edit, namespace: TENANT}\nroleRef: {apiGroup: rbac.authorization.k8s.io, kind: ClusterRole, name: edit}\nsubjects: [{kind: ServiceAccount, name: owner, namespace: TENANT}]\n---\napiVersion: v1\nkind: ResourceQuota\nmetadata: {name: quota, namespace: TENANT}\nspec:\n  hard: {pods: \"3\", requests.cpu: 300m, requests.memory: 192Mi, limits.memory: 384Mi, services.nodeports: \"0\", services.loadbalancers: \"0\"}\n---\napiVersion: v1\nkind: LimitRange\nmetadata: {name: defaults, namespace: TENANT}\nspec:\n  limits: [{type: Container, defaultRequest: {cpu: 20m, memory: 32Mi}, default: {memory: 64Mi}, max: {memory: 128Mi}}]\n---\napiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata: {name: same-namespace-only, namespace: TENANT}\nspec: {podSelector: {}, policyTypes: [Ingress], ingress: [{from: [{podSelector: {}}]}]}\n~~~\n~~~yaml\n# file: pod.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: NAME, labels: {app: NAME}}\nspec:\n  terminationGracePeriodSeconds: 0\n  securityContext: {runAsNonRoot: true, runAsUser: 1000, seccompProfile: {type: RuntimeDefault}}\n  containers:\n  - {name: c, image: \"busybox:1.37\", command: [\"sh\", \"-c\", \"CMD\"], securityContext: {SC, capabilities: {drop: [\"ALL\"]}}}\n~~~\n(1) 두 테넌트를 만들고 API 격리(RBAC)를 확인.\n~~~sh\nfor t in a b; do sed \"s/TENANT/$TID-$t/g\" tenant.yaml | kubectl apply -f - >/dev/null; done\nkubectl -n $TID-a get sa,rolebinding,quota,limits,netpol -o name | wc -l   # → 6\nOA=system:serviceaccount:$TID-a:owner\nc() { echo \"$1: $(kubectl auth can-i $2 --as=$OA 2>/dev/null || true)\"; }\nc \"B pods 조회\" \"list pods -n $TID-b\"   # → B pods 조회: no\nc \"A resourcequotas 수정\" \"update resourcequotas -n $TID-a\" # → A resourcequotas 수정: no\nc \"A rolebindings 생성\" \"create rolebindings -n $TID-a\"   # → A rolebindings 생성: no\nc \"A networkpolicies 생성\" \"create networkpolicies -n $TID-a\"   # → A networkpolicies 생성: yes\nc \"A secrets 조회\" \"get secrets -n $TID-a\"   # → A secrets 조회: yes\n~~~\n(2) 소유자로 가장해 파드 생성: PSA·LimitRange·ResourceQuota의 처리.\n~~~sh\nNS=$TID-a; OA=system:serviceaccount:$NS:owner\nsed \"s/TENANT/$NS/g\" tenant.yaml | kubectl apply -f - >/dev/null\nmk() { sed \"s/NAME/$1/g; s/SC/$2/; s/CMD/sleep 3600/\" pod.yaml | kubectl -n $NS --as=$OA apply -f - 2>&1 >/dev/null; }\nmk priv 'privileged: true' | grep -oE 'violates PodSecurity \"restricted:latest\": privileged' || true   # → violates PodSecurity \"restricted:latest\": privileged\nfor p in p1 p2 p3; do mk $p 'allowPrivilegeEscalation: false'; done\nkubectl -n $NS get pod p1 -o jsonpath='{.spec.containers[0].resources}{\"\\n\"}'   # → {\"limits\":{\"memory\":\"64Mi\"},\"requests\":{\"cpu\":\"20m\",\"memory\":\"32Mi\"}}\nmk p4 'allowPrivilegeEscalation: false' | grep -oE 'exceeded quota: quota, requested: pods=1, used: pods=3' || true   # → exceeded quota: quota, requested: pods=1, used: pods=3\nkubectl -n $NS --as=$OA create service nodeport web --tcp=80:80 2>&1 | grep -oE 'exceeded quota: quota, requested: services.nodeports=1' || true   # → exceeded quota: quota, requested: services.nodeports=1\nkubectl -n $NS get resourcequota quota -o jsonpath='{.status.used.pods} {.status.used.requests\\.cpu}{\"\\n\"}'   # → 3 60m\n~~~\n(3) 네트워크 격리 → 테넌트가 스스로 풂 → 관리자 ANP로 다시 막기.\n~~~sh\nfor t in a b; do sed \"s/TENANT/$TID-$t/g\" tenant.yaml | kubectl apply -f - >/dev/null; done\npod() { sed \"s/NAME/$2/g; s/SC/allowPrivilegeEscalation: false/; s|CMD|$3|\" pod.yaml | kubectl -n $1 apply -f - >/dev/null; }\npod $TID-a web 'echo tenant-a > /tmp/index.html; httpd -f -p 8080 -h /tmp'\nkubectl -n $TID-a expose pod web --port=8080 >/dev/null\npod $TID-a client 'sleep 3600'; pod $TID-b client 'sleep 3600'\nkubectl -n $TID-a wait --for=condition=Ready pod/web pod/client --timeout=180s >/dev/null\nkubectl -n $TID-b wait --for=condition=Ready pod/client --timeout=180s >/dev/null\nURL=http://web.$TID-a.svc.cluster.local:8080/\nprobe() { for i in $(seq 15); do r=$(kubectl -n $1 exec client -- wget -qO- -T 2 $URL 2>/dev/null || true); [ \"${r:+y}\" = \"$2\" ] && return; sleep 2; done; }\nprobe $TID-a y; echo \"A → A: $r\"   # → A → A: tenant-a\nprobe $TID-b \"\"; echo \"B → A: ${r:-차단}\"   # → B → A: 차단\necho '{\"apiVersion\":\"networking.k8s.io/v1\",\"kind\":\"NetworkPolicy\",\"metadata\":{\"name\":\"allow-all\"},\"spec\":{\"podSelector\":{},\"ingress\":[{}]}}' | kubectl -n $TID-a --as=system:serviceaccount:$TID-a:owner apply -f - >/dev/null\nprobe $TID-b y; echo \"allow-all 후 B → A: ${r:-차단}\"   # → allow-all 후 B → A: tenant-a\nkubectl apply -f - >/dev/null <<EOF\napiVersion: policy.networking.k8s.io/v1alpha1\nkind: AdminNetworkPolicy\nmetadata: {name: $TID-isolate}\nspec:\n  priority: 10\n  subject: {namespaces: {matchLabels: {cornell-topic: $TID, tenant: $TID-a}}}\n  ingress: [{name: deny-b, action: Deny, from: [{namespaces: {matchLabels: {tenant: $TID-b}}}]}]\nEOF\nprobe $TID-b \"\"; echo \"ANP Deny 후 B → A: ${r:-차단}\"   # → ANP Deny 후 B → A: 차단\nkubectl delete adminnetworkpolicy $TID-isolate >/dev/null\n~~~\n- 관찰: 테넌트는 허용 정책 하나로 격리를 풀지만(허용은 합집합), NetworkPolicy보다 먼저 평가되는 ANP Deny는 덮지 못한다.\n\n## 4. 하드 격리 구성 예시\n(이 환경에서는 실행하지 않음: gVisor 미설치, 노드 테인트 변경 금지)\n~~~yaml\napiVersion: node.k8s.io/v1\nkind: RuntimeClass\nmetadata: {name: tenant-sandbox}\nhandler: runsc\nscheduling:\n  nodeSelector: {pool: untrusted}\n  tolerations: [{key: pool, value: untrusted, effect: NoSchedule}]\noverhead: {podFixed: {cpu: 100m, memory: 64Mi}}\n~~~\n\n## 5. 실무 연결·최신 동향\n- 플랫폼 팀 관점: 테넌트는 템플릿(Helm·Kustomize·Capsule Tenant·Crossplane)으로 **한 번에** 만들고, 묶음이 빠지면 거부하도록 GitOps·VAP로 강제한다. 기본 격리는 관리자 계층(ANP·BANP·GlobalNetworkPolicy)에 둔다.\n- 장애 사례: 쿼터 없는 테넌트의 Job 폭주로 etcd 객체 증가·스케줄러 지연, 공용 CoreDNS 과부하, 테넌트 웹훅 failurePolicy Fail이 전체 배포를 멈춤 → 웹훅 범위 제한.\n- APF(FlowSchema)로 테넌트별 API 공정성, 쿼터 scopeSelector로 PriorityClass 남용 제한.\n\n> 기술사 포인트: \"신뢰 수준 → 격리 모델(네임스페이스·가상 컨트롤 플레인·노드·클러스터) → 통제 묶음(RBAC·쿼터·LimitRange·NetworkPolicy·PSA) → 관리자 계층\" 순서로 쓰고, 비교표와 계층형 혼합 전략을 견해로 제시한다.",
 "sum": "멀티테넌시는 신뢰 수준에 따라 소프트(네임스페이스 + RBAC·쿼터·LimitRange·NetworkPolicy·PSA 묶음)와 하드(전용 노드·샌드박스 런타임·가상 컨트롤 플레인·클러스터 분리) 격리를 고르는 설계다. 네임스페이스 방식은 클러스터 범위 객체와 커널 공유가 한계이고, 가상 컨트롤 플레인은 API 독립성을, 노드 격리는 데이터 플레인 격리를 보완한다. 대규모에선 테넌트 묶음을 템플릿과 정책으로 자동화한다.",
 "essay": {
  "q": "쿠버네티스 기반 멀티테넌트 플랫폼 설계에 대하여 설명하시오. (가) 소프트·하드 멀티테넌시 구분과 격리 모델 비교 (나) 네임스페이스 단위 격리 통제 묶음 (다) 테넌트 규모 확대 시 운영 전략",
  "intro": "클러스터 공유는 자원 효율과 플랫폼 표준화를 주지만, 격리 실패는 보안 사고와 소음 이웃 장애로 이어지므로 신뢰 수준에 맞는 격리 모델 선택이 핵심이다.",
  "body": [
   "(가) 소프트(내부 팀)·하드(상호 불신) 구분, 네임스페이스·테넌트 오퍼레이터·가상 컨트롤 플레인(vCluster·Kamaji)·전용 노드·클러스터 per 테넌트 비교표",
   "(나) RBAC(edit RoleBinding), ResourceQuota(객체 수·NodePort 0)·LimitRange(기본값), NetworkPolicy(같은 네임스페이스만, edit은 정책 수정 가능 → AdminNetworkPolicy 관리자 계층), PSA restricted, RuntimeClass·테인트",
   "(다) 템플릿·GitOps·Capsule로 테넌트 자동 생성, VAP로 묶음 강제, APF·PriorityClass 쿼터, 웹훅 범위 제한, 공용 DNS·etcd 용량",
   "클러스터 범위 객체 누수와 커널 공유의 한계, 계층형 혼합 전략"
  ],
  "concl": "단일 모델보다 신뢰 수준별 계층형 격리(공유 클러스터 → 가상 컨트롤 플레인 → 전용 클러스터)와 자동화된 테넌트 묶음이 현실적인 해법이다.",
  "kw": [
   "소프트 멀티테넌시",
   "하드 멀티테넌시",
   "ResourceQuota",
   "LimitRange",
   "NetworkPolicy",
   "PSA",
   "vCluster",
   "RuntimeClass",
   "Capsule"
  ]
 },
 "rel": [
  "op-rbac",
  "op-networkpolicy",
  "ar-resources-qos"
 ]
}
);
