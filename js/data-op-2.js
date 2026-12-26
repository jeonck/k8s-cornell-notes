/* 쿠버네티스 코넬 노트 데이터 (op2) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "op-ingress-gateway",
 "s": "op",
 "area": "네트워킹",
 "title": "Ingress와 Gateway API",
 "kw": [
  "IngressClass",
  "pathType",
  "GatewayClass",
  "HTTPRoute",
  "ReferenceGrant",
  "역할 지향 모델",
  "GAMMA",
  "Inference Extension"
 ],
 "cues": [
  [
   "Ingress API의 구조적 한계 세 가지는?",
   "① 표준 기능이 호스트·경로 기반 HTTP(S) 라우팅과 TLS 종료뿐이라 헤더 매칭·가중치 분할·리다이렉트·TCP/UDP는 컨트롤러별 어노테이션(검증 없는 문자열, 이식성 없음)에 의존한다. ② 인프라 설정(리스너·인증서)과 앱 라우트가 한 객체에 섞여 역할 분리와 네임스페이스 간 위임이 안 된다. ③ API가 동결(frozen)되어 새 기능은 Gateway API에만 추가된다."
  ],
  [
   "Gateway API의 역할 지향 모델에서 세 리소스와 소유자는?",
   "GatewayClass(인프라 제공자, 클러스터 범위, controllerName으로 구현체 지정) → Gateway(클러스터 운영자, 리스너: 포트·프로토콜·호스트명·TLS·allowedRoutes) → HTTPRoute·GRPCRoute·TLSRoute(앱 개발자, parentRefs로 Gateway에 부착, 매칭·필터·backendRefs 가중치). 부착은 Route의 parentRefs와 Gateway의 allowedRoutes가 모두 허용해야 성립하는 양방향 합의다."
  ],
  [
   "ReferenceGrant가 막는 위험과 동작은?",
   "다른 네임스페이스 객체를 가리키는 참조(Route → 다른 ns의 Service, Gateway → 다른 ns의 인증서 Secret)를 참조 대상 네임스페이스 소유자가 명시적으로 허용하게 해 혼동된 대리인(confused deputy) 공격을 막는다. 대상 네임스페이스에 만들고 from(group·kind·namespace)과 to(group·kind·선택적 name)를 적는다. v1.5(2026-02)에서 Stable로 승격됐다."
  ],
  [
   "표준 채널과 실험 채널의 차이, Gateway API가 코어에 없는 이유는?",
   "표준 채널은 GA·안정 리소스와 필드만 담아 하위 호환을 보장하고, 실험 채널은 표준에 알파 리소스·필드를 더해 바뀌거나 사라질 수 있다. Gateway API는 SIG Network의 CRD 묶음으로 쿠버네티스 릴리스와 독립적으로 배포되므로 클러스터 버전과 무관하게 올릴 수 있지만, CRD 설치·버전 관리가 운영자 책임이 된다."
  ],
  [
   "ingress-nginx 은퇴의 사실관계와 이관 절차는?",
   "2025-11-11 쿠버네티스 블로그가 공지: 2026년 3월까지 best-effort 유지 후 릴리스·버그 수정·보안 패치 없음, 기존 배포는 계속 동작하고 설치물은 남는다. 절차: ① Ingress·어노테이션 인벤토리(특히 snippet류) ② Gateway API 구현체 또는 다른 Ingress 컨트롤러 선택 ③ ingress2gateway 등으로 변환 후 병행 운영·트래픽 전환 ④ 동작 차이(정규식·리라이트·기본 타임아웃) 회귀 시험."
  ],
  [
   "GAMMA와 Gateway API Inference Extension은 각각 무엇인가?",
   "GAMMA는 같은 Route API를 메시(동서) 트래픽에 쓰는 방식으로 HTTPRoute의 parentRefs가 Gateway 대신 Service를 가리킨다(v1.1에서 Standard). Inference Extension은 LLM 추론용으로 InferencePool(inference.networking.k8s.io v1, v1.0.0 GA)을 backendRef로 두고, 엔드포인트 선택 확장(EPP)이 큐 길이·KV 캐시 같은 모델 서버 지표로 파드를 고른다."
  ]
 ],
 "notes": "## 1. 정의\n- **Ingress**: 외부 HTTP(S) 요청을 호스트·경로 규칙으로 Service에 보내는 networking.k8s.io/v1 객체. 동작은 Ingress 컨트롤러가 구현한다.\n- **Gateway API**: SIG Network가 CRD로 배포하는 L4/L7 라우팅 API. v1.0 GA(2023-10), v1.4(2025-10: BackendTLSPolicy 등 Standard), v1.5(2026-02: ListenerSet·TLSRoute·CORS 필터·ReferenceGrant 등 Stable).\n\n## 2. 구성과 원리\n~~~text\n[Ingress]   IngressClass(controller) ← Ingress(host·path·tls·어노테이션) → Service\n            컨트롤러 watch → 프록시 설정 → status.loadBalancer\n\n[Gateway API — 역할 분리]\n 인프라 제공자    GatewayClass (controllerName, 클러스터 범위)\n 클러스터 운영자  Gateway (listeners: 포트·프로토콜·TLS, allowedRoutes)\n 앱 개발자        HTTPRoute (parentRefs → Gateway, matches → filters → backendRefs[weight])\n 대상 ns 소유자   ReferenceGrant (다른 ns 참조 허용)\n~~~\n- 경로 유형(pathType): **Exact**(정확히 일치), **Prefix**(요소 단위: /api는 /api/v1과 맞고 /apix와는 안 맞음), **ImplementationSpecific**(컨트롤러 해석).\n- Ingress 상태는 status.loadBalancer 하나뿐이라 \"왜 안 붙었나\"를 알 수 없고, Gateway API는 Route의 status.parents[].conditions로 부착 실패 이유를 보고한다.\n\n| 구분 | Ingress | Gateway API |\n|---|---|---|\n| 프로토콜 | HTTP(S) | HTTP·gRPC·TLS·(실험)TCP·UDP |\n| 고급 라우팅 | 구현체별 어노테이션 | 헤더·쿼리·메서드 매칭, 가중치, 리다이렉트·리라이트 필터 표준 |\n| 역할 분리 | 한 객체 | GatewayClass·Gateway·Route, 양방향 부착 |\n| 네임스페이스 간 | 불가 | ReferenceGrant |\n| 상태 보고 | loadBalancer IP | 리소스별 조건(Accepted·Programmed·ResolvedRefs) |\n\n## 3. 실행 예시\n① Ingress는 스키마만 검증하고 참조 무결성은 보지 않는다. Gateway API CRD가 없으면 kind 자체가 없다.\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nprintf 'apiVersion: networking.k8s.io/v1\\nkind: IngressClass\\nmetadata: {name: %s-demo}\\nspec: {controller: example.com/x}\\n' $TID | kubectl apply -f - >/dev/null\nkubectl -n $TID create ingress shop --class=$TID-demo --rule=\"shop.example.com/api*=no-such-svc:80\" >/dev/null\nkubectl -n $TID get ing shop -o jsonpath='{.spec.rules[0].http.paths[0].pathType} {.status}{\"\\n\"}'  # → Prefix {\"loadBalancer\":{}}\nkubectl -n $TID create ingress bad --rule=\"*.*.example.com/x=svc:80\" 2>err.txt || grep -o 'wildcard DNS-1123 subdomain must start with' err.txt\n# → wildcard DNS-1123 subdomain must start with\nprintf 'apiVersion: gateway.networking.k8s.io/v1\\nkind: Gateway\\nmetadata: {name: gw}\\n' > gw.yaml\nkubectl -n $TID apply -f gw.yaml 2>err.txt || grep -o 'no matches for kind \"Gateway\"' err.txt  # → no matches for kind \"Gateway\"\nkubectl delete ingressclass $TID-demo >/dev/null; kubectl delete ns $TID --wait=false >/dev/null\n~~~\n(이 환경에서는 실행하지 않음: CRD는 클러스터 전역 설치이고 구현체 이미지가 차단됨) CRD가 있으면 역할별로 나눠 쓴다.\n~~~yaml\nkind: Gateway            # infra 네임스페이스, 클러스터 운영자\nspec:\n  gatewayClassName: envoy\n  listeners: [{name: http, port: 80, protocol: HTTP, allowedRoutes: {namespaces: {from: All}}}]\n---\nkind: HTTPRoute          # shop 네임스페이스, 앱 개발자\nspec:\n  parentRefs: [{name: shop-gw, namespace: infra}]\n  hostnames: [shop.example.com]\n  rules:\n  - matches: [{path: {type: PathPrefix, value: /api}}]\n    filters: [{type: URLRewrite, urlRewrite: {path: {type: ReplacePrefixMatch, replacePrefixMatch: /}}}]\n    backendRefs: [{name: api, port: 80, weight: 90}, {name: api-v2, port: 80, weight: 10}]\n~~~\n② 컨트롤러가 하는 일을 nginx로 직접 재현: 호스트 매칭, 경로 접두 제거(리라이트), 헤더 기반 카나리, 기본 404.\n~~~yaml\n# file: proxy.yaml\napiVersion: v1\nkind: ConfigMap\nmetadata: {name: proxy-conf}\ndata:\n  default.conf: |\n    upstream api   { server api:80; }\n    upstream apiv2 { server apiv2:80; }\n    upstream web   { server web:80; }\n    map $http_x_canary $api_pool { default api; \"1\" apiv2; }\n    server {\n      listen 80; server_name shop.example.com;\n      location /api/ { proxy_pass http://$api_pool/; }\n      location /     { proxy_pass http://web; }\n    }\n    server { listen 80 default_server; return 404 \"no route\\n\"; }\n~~~\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f proxy.yaml >/dev/null\no='{\"spec\":{\"terminationGracePeriodSeconds\":0}}'\nfor b in api:api-v1 apiv2:api-v2 web:web-home; do n=${b%%:*}\n  kubectl -n $TID create service clusterip $n --tcp=80:80 >/dev/null; kubectl -n $TID set selector svc $n app=$n >/dev/null\n  kubectl -n $TID run $n --image=nginx:1.29-alpine -l app=$n --overrides=\"$o\" --command -- \\\n    sh -c \"echo ${b#*:} > /usr/share/nginx/html/index.html && exec nginx -g 'daemon off;'\" >/dev/null\ndone\nkubectl -n $TID run proxy --image=nginx:1.29-alpine --expose --port=80 --overrides='{\"spec\":{\"terminationGracePeriodSeconds\":0,\n \"volumes\":[{\"name\":\"c\",\"configMap\":{\"name\":\"proxy-conf\"}}],\"containers\":[{\"name\":\"proxy\",\"image\":\"nginx:1.29-alpine\",\n \"volumeMounts\":[{\"name\":\"c\",\"mountPath\":\"/etc/nginx/conf.d\"}]}]}}' >/dev/null\nkubectl -n $TID run client --image=curlimages/curl:8.17.0 --overrides=\"$o\" --command -- sleep 3600 >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod --all --timeout=180s >/dev/null\nget() { for i in $(seq 1 15); do out=$(kubectl -n $TID exec client -- curl -s -m 3 -H \"Host: $1\" ${3:+-H \"$3\"} \"proxy$2\" 2>/dev/null) && [ -n \"$out\" ] && break; sleep 2; done; echo \"$1$2 ${3:-}→ $out\"; }\nget shop.example.com /                    # → shop.example.com/ → web-home\nget shop.example.com /api/                # → shop.example.com/api/ → api-v1\nget shop.example.com /api/ \"X-Canary: 1\"  # → shop.example.com/api/ X-Canary: 1→ api-v2\nget evil.example.com /                    # → evil.example.com/ → no route\nkubectl delete ns $TID --wait=false >/dev/null\n~~~\n- Ingress는 이를 컨트롤러 전용 어노테이션으로, Gateway API는 HTTPRoute의 matches·filters·weight 표준 필드로 표현한다.\n\n## 4. 구현체와 선택 기준\n| 계열 | 예 | 고려점 |\n|---|---|---|\n| Envoy 기반 | Envoy Gateway, Istio, Contour | xDS 동적 설정, 메시(GAMMA) 연계 |\n| eBPF + Envoy | Cilium | CNI·kube-proxy 대체와 통합, 노드 단위 Envoy |\n| NGINX 기반 | NGINX Gateway Fabric | ingress-nginx 사용자 이관 경로 |\n| 클라우드 관리형 | GKE Gateway 등 | 클라우드 LB를 GatewayClass로 노출 |\n- 선택 기준: 적합성 보고서와 GatewayClass status.supportedFeatures, 필요한 채널, Gateway 공유 여부, 인증서 자동화 연계.\n\n## 5. 실무 연결·최신 동향\n- **ingress-nginx 은퇴**: 2025-11-11 공지, 2026년 3월까지 best-effort 유지 후 릴리스·보안 패치 중단(기존 배포는 동작). CVE-2025-1974(2025-03, 어드미션 컨트롤러 경유 원격 코드 실행) 같은 치명적 취약점도 있었다. 이관: 어노테이션 인벤토리 → ingress2gateway 변환 → 병행 운영 → 회귀 시험.\n- **GAMMA**: HTTPRoute parentRefs에 Service를 넣어 동서 트래픽 정책을 같은 API로(v1.1 Standard). **Inference Extension**: InferencePool(v1, v1.0.0 GA)과 엔드포인트 선택 확장으로 LLM 서버의 큐·KV 캐시 상태를 보고 라우팅.\n- 장애 패턴: CRD 버전과 구현체 버전 불일치(실험 채널 필드 제거), allowedRoutes 불일치로 Route가 Accepted=False, ReferenceGrant 누락으로 ResolvedRefs=False(RefNotPermitted). 플랫폼 팀은 Gateway를 공유 인프라로, Route는 앱 팀 셀프서비스로 나눈다.\n\n> 기술사 포인트: Ingress 한계 → 역할 지향 3계층 + ReferenceGrant → 채널 → ingress-nginx 이관 순으로 쓰고, 양방향 부착·상태 조건을 차별점으로 강조한다.",
 "sum": "Ingress는 호스트·경로 HTTP 라우팅만 표준이고 나머지는 컨트롤러별 어노테이션에 의존하며 API가 동결됐다. Gateway API는 GatewayClass·Gateway·Route를 역할별로 나누고 ReferenceGrant·상태 조건·가중치·헤더 매칭을 표준화한 CRD 기반 후속 API로, GAMMA와 Inference Extension까지 확장되고 있다. ingress-nginx가 2026년 3월로 은퇴해 이관 계획이 실무 과제다.",
 "essay": {
  "q": "쿠버네티스 외부 트래픽 진입 계층에 대하여 다음을 설명하시오. 가. Ingress API의 구조와 한계 나. Gateway API의 역할 지향 모델과 ReferenceGrant 다. ingress-nginx 은퇴에 따른 이관 전략과 운영 시 유의사항",
  "intro": "ingress-nginx 은퇴(2026년 3월)로 L7 진입 계층의 표준이 Ingress에서 Gateway API로 옮겨 가는 전환기다.",
  "body": [
   "Ingress 구조(IngressClass·pathType·컨트롤러 watch)와 한계(어노테이션 의존·역할 혼재·동결)",
   "Gateway API 3계층(GatewayClass·Gateway·HTTPRoute), parentRefs·allowedRoutes 양방향 부착, 상태 조건",
   "ReferenceGrant로 네임스페이스 간 참조 통제, 표준·실험 채널과 CRD 버전 관리",
   "이관: 어노테이션 인벤토리 → ingress2gateway 변환 → 병행 운영·카나리 전환 → 회귀 시험, GAMMA·Inference Extension 확장"
  ],
  "concl": "플랫폼 팀은 Gateway를 공유 인프라로 운영하고 Route를 앱 팀 셀프서비스로 넘겨 표준 API 위에서 이식성과 거버넌스를 함께 확보해야 한다.",
  "kw": [
   "IngressClass",
   "어노테이션",
   "GatewayClass",
   "HTTPRoute",
   "parentRefs",
   "ReferenceGrant",
   "표준 채널",
   "ingress-nginx",
   "GAMMA"
  ]
 },
 "rel": [
  "op-services",
  "ec-service-mesh",
  "ec-progressive-delivery"
 ]
},
{
 "id": "op-ebpf-networking",
 "s": "op",
 "area": "네트워킹",
 "title": "eBPF 데이터 플레인과 Cilium",
 "kw": [
  "eBPF 검증기",
  "BPF 맵",
  "XDP",
  "tc 훅",
  "소켓 LB",
  "Maglev",
  "정체성 기반 정책",
  "Hubble"
 ],
 "cues": [
  [
   "eBPF 프로그램이 커널을 망가뜨리지 않는다고 볼 수 있는 근거 세 가지는?",
   "① 검증기(verifier)가 로드 시 모든 경로를 기호 실행해 종료성(유계 루프), 메모리 접근 범위, 포인터 사용, 허용된 헬퍼만 호출하는지 증명한다(복잡도 한도 100만 명령, 스택 512바이트). ② JIT로 네이티브 코드가 되지만 검증된 바이트코드만 변환한다. ③ 상태는 커널이 관리하는 맵(hash·array·LRU·per-CPU·ringbuf)으로만 공유한다."
  ],
  [
   "XDP, tc, 소켓(cgroup) 훅의 위치와 쓰임은?",
   "XDP는 드라이버에서 skb 할당 전에 실행돼 DDoS 차단·L4 LB에 가장 빠르다(DROP·PASS·TX·REDIRECT). tc(cls_bpf, 커널 6.6+ tcx) 훅은 skb가 있는 인그레스·이그레스 지점이라 정책·NAT·캡슐화 등 데이터 플레인 대부분을 처리한다. cgroup 소켓 훅(connect4·sendmsg4 등)은 소켓 계층에서 서비스 주소를 백엔드로 바꿔 패킷당 NAT를 없앤다."
  ],
  [
   "iptables 모드 kube-proxy가 대규모에서 느려지는 이유를 규칙 수로 설명하면?",
   "서비스 하나(엔드포인트 k개)당 nat 규칙이 약 2+3k개(KUBE-SERVICES 1, KUBE-SVC 마스커레이드 1+확률 점프 k, KUBE-SEP마다 2)라 서비스 수에 비례해 커진다. 새 연결의 첫 패킷은 KUBE-SERVICES를 선형 탐색하고, 동기화는 iptables-restore로 큰 테이블을 다시 쓴다. nftables 모드(1.33 GA)는 verdict map으로, eBPF는 해시 맵 조회로 이를 상수 시간에 가깝게 바꾼다."
  ],
  [
   "eBPF 기반 kube-proxy 대체의 핵심 기법 네 가지는?",
   "① 소켓 LB: connect() 시점에 서비스 VIP를 백엔드 IP로 바꿔 동서 트래픽의 패킷당 DNAT·conntrack을 없앤다. ② tc/XDP 기반 NodePort·LoadBalancer 처리와 XDP 가속. ③ Maglev 일관 해싱으로 노드가 달라도 같은 백엔드를 고르고 백엔드 변동 시 재배치를 최소화. ④ DSR로 응답을 백엔드가 클라이언트에 직접 보내 원 IP 보존과 왕복 홉 절감."
  ],
  [
   "Cilium의 정체성(identity) 기반 정책은 IP 기반 정책과 무엇이 다른가?",
   "파드 레이블 집합을 클러스터 범위 숫자 정체성으로 매핑하고 IP → 정체성 표(ipcache 맵)와 엔드포인트별 정책 맵(정체성·포트·프로토콜 → 허용)을 eBPF로 조회한다. 파드 IP가 바뀌어도 규칙을 다시 쓸 필요가 없고 정책 수가 IP 수와 분리된다. L7(HTTP·gRPC·Kafka·DNS) 규칙은 노드의 Envoy로 넘겨 집행하고, Hubble이 같은 데이터 경로에서 흐름을 관측한다."
  ],
  [
   "Calico eBPF 모드와 Cilium을 비교하면?",
   "둘 다 tc 훅에 eBPF를 붙여 kube-proxy를 대체하고 connect 시점 LB·외부 원 IP 보존·DSR을 지원한다. Calico는 iptables·nftables·eBPF·Windows 데이터 플레인을 골라 쓰고 BGP 라우팅과 Calico 정책 모델(GlobalNetworkPolicy·티어)이 강점이다. Cilium은 eBPF 전용으로 정체성 정책, L7 정책, Hubble, ClusterMesh, Gateway API까지 한 스택으로 묶고 CNCF 졸업 프로젝트다."
  ]
 ],
 "notes": "## 1. 정의\n- **eBPF**: 사용자 공간이 올린 바이트코드를 커널이 검증·JIT 컴파일해 훅 지점에서 실행하는 샌드박스 실행 환경. 커널 모듈 없이 커널 데이터 경로를 프로그래밍한다.\n- 쿠버네티스에서는 CNI 데이터 플레인(Cilium, Calico eBPF 모드), kube-proxy 대체, 관측(Hubble), 런타임 보안(Tetragon·Falco)에 쓰인다.\n\n## 2. 구성과 원리\n~~~text\nNIC → [XDP] → skb 생성 → [tc ingress] → netfilter(iptables·nft) → 라우팅 → 소켓\n앱 connect() → [cgroup/connect4: 서비스 VIP → 백엔드 IP] → ... → [tc egress] → NIC\n상태 공유: BPF 맵 (ipcache: IP→정체성, 서비스 맵, conntrack 맵, 정책 맵)\n~~~\n| 훅 | 실행 지점 | 대표 용도 |\n|---|---|---|\n| XDP | 드라이버, skb 이전 | DDoS 차단, L4 LB, NodePort 가속 |\n| tc(tcx) | skb 인그레스·이그레스 | 정책, NAT, 캡슐화, 서비스 LB |\n| cgroup 소켓 | connect·sendmsg·recvmsg | 소켓 LB(패킷당 NAT 제거) |\n| kprobe·tracepoint | 커널 함수·이벤트 | 관측, 런타임 보안 |\n- 검증기: 유계 루프, 범위 검사된 메모리 접근, 허용 헬퍼만, 복잡도 한도 100만 명령, 스택 512바이트. 검증 실패 시 로드 자체가 거부된다.\n\n| 방식 | 서비스 조회 | 갱신 | 비고 |\n|---|---|---|---|\n| iptables | KUBE-SERVICES 선형 탐색 | 테이블 재작성(restore) | 기본값, 서비스 수에 비례 |\n| IPVS | 커널 해시 | 증분 | 1.35 사용 중단, 제거 예정 공지(2026-11) |\n| nftables | verdict map | 증분 트랜잭션 | 1.29 알파 → 1.33 GA |\n| eBPF(Cilium·Calico) | 해시 맵 + 소켓 LB | 맵 항목 갱신 | conntrack·NAT 우회, DSR·Maglev |\n\n## 3. 실행 예시\n① 이 클러스터(kube-proxy iptables 모드)에서 서비스·엔드포인트 수에 따라 규칙이 2+3k개씩 늘어나는 것을 센다.\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID create deployment be --image=nginx:1.29-alpine --replicas=2 --dry-run=client -o json \\\n  | jq '.spec.template.spec.terminationGracePeriodSeconds=0' | kubectl apply -f - >/dev/null\nkubectl -n $TID rollout status deploy/be --timeout=180s >/dev/null\nsvc() { kubectl -n $TID create service clusterip $1 --tcp=80:80 >/dev/null; kubectl -n $TID set selector svc $1 app=$2 >/dev/null; }\nnat() { docker exec kc-worker iptables-save -t nat | grep -c -- \"$TID/\" || true; }\nwaitn() { for i in $(seq 1 30); do [ \"$(nat)\" = \"$1\" ] && break; sleep 1; done; echo \"$2: nat 규칙 $(nat)개\"; }\nsvc s1 be;                              waitn 8  \"서비스 1·엔드포인트 2\"   # → 서비스 1·엔드포인트 2: nat 규칙 8개\nfor i in 2 3 4 5; do svc s$i be; done;  waitn 40 \"서비스 5·엔드포인트 2\"   # → 서비스 5·엔드포인트 2: nat 규칙 40개\nkubectl -n $TID scale deploy be --replicas=4 >/dev/null\nkubectl -n $TID rollout status deploy/be --timeout=180s >/dev/null; waitn 70 \"서비스 5·엔드포인트 4\"  # → 서비스 5·엔드포인트 4: nat 규칙 70개\ndocker exec kc-worker iptables-save -t nat | grep -- \"$TID/s1:80-80 ->\" | grep -o 'probability [0-9.]*' | cut -c13-16 | tr '\\n' ' '; echo  # → 0.25 0.33 0.50\nsvc s0 nobody\nfor i in $(seq 1 30); do docker exec kc-worker iptables-save -t filter | grep -q -- \"$TID/s0\" && break; sleep 1; done\ndocker exec kc-worker iptables-save -t filter | grep -- \"$TID/s0\" | grep -o 'has no endpoints.*REJECT'   # → has no endpoints\" -m tcp --dport 80 -j REJECT\ntotal=$(docker exec kc-worker iptables-save -t nat | grep -c '^-A KUBE-SERVICES')\n[ \"$total\" -ge 5 ] && echo \"KUBE-SERVICES 한 체인에 클러스터 전체 서비스가 나열됨\"   # → KUBE-SERVICES 한 체인에 클러스터 전체 서비스가 나열됨\nkubectl delete ns $TID --wait=false >/dev/null\n~~~\n- 확률 0.25 → 0.33 → 0.5 → 나머지로 이어지는 연쇄가 균등 분산을 만든다. 엔드포인트가 1,000개면 이 체인도 1,000줄이다.\n\n② 같은 노드에서 eBPF 쪽을 본다. 이 클러스터의 Calico는 iptables 데이터 플레인이라 tc·XDP에 붙은 프로그램이 없다.\n~~~sh\necho \"kube-proxy $(kubectl -n kube-system get cm kube-proxy -o jsonpath='{.data.config\\.conf}' | grep '^mode:')\"  # → kube-proxy mode: iptables\nv=$(kubectl get felixconfigurations.crd.projectcalico.org default -o jsonpath='{.spec.bpfEnabled}')\necho \"Felix bpfEnabled=${v:-미설정(false)}\"                                  # → Felix bpfEnabled=미설정(false)\ndocker exec kc-worker iptables -V                                            # → iptables v1.8.11 (nf_tables)\n[ \"$(docker exec kc-worker iptables-save | grep -c '^-A cali-')\" -gt 0 ] && echo \"Felix 규칙은 cali- 체인에 있음\"  # → Felix 규칙은 cali- 체인에 있음\ndocker exec kc-worker ls /sys/fs/bpf/calico | tr '\\n' ' '; echo             # → calico_failsafe_ports_v1 xdp\nP=$(kubectl -n kube-system get pod -l k8s-app=calico-node --field-selector spec.nodeName=kc-worker -o name)\nkubectl -n kube-system exec $P -c calico-node -- bpftool -j net show | jq '[.[0].xdp[], .[0].tc[]] | length'  # → 0\nkubectl -n kube-system exec $P -c calico-node -- bpftool -j map show | jq -r '[.[] | select(.name==\"calico_failsafe\") | .type] | unique[]'  # → hash\n~~~\n③ 선형 탐색과 해시 조회, 전체 재작성과 증분 갱신의 비용 차이를 규칙 수로 계산한다(서비스당 엔드포인트 3개 가정).\n~~~python\nk = 3\nprint(\"서비스 수 / nat 규칙 수 / 첫 패킷 평균 비교 횟수(선형) / 해시 조회 횟수\")\nfor n in (100, 1_000, 10_000, 30_000):\n    rules = n * (2 + 3 * k)\n    print(f\"{n:>6,} / {rules:>7,} / {(n + 1) / 2:>8,.1f} / 1\")\n# 엔드포인트 1개 변경 시 쓰는 규칙 수: iptables-restore는 nat 테이블 전체, 맵은 항목 몇 개\nn = 10_000\nprint(\"iptables 재작성:\", f\"{n * (2 + 3 * k):,}\", \"줄 / eBPF 맵 갱신:\", 2, \"항목\")\n~~~\n\n## 4. Cilium 구조와 대안\n- **정체성 기반 정책**: 레이블 집합 → 숫자 정체성, ipcache 맵(IP → 정체성) + 엔드포인트별 정책 맵. IP가 바뀌어도 정책 재작성 없음. L7 규칙은 노드별 Envoy가 집행, DNS 기반(toFQDNs) 이그레스 정책 제공.\n- **Hubble**: eBPF 데이터 경로 이벤트를 흐름 로그로(누가·어디로·판정), Relay·UI로 클러스터 단위 조회. **ClusterMesh**: 클러스터 간 정체성·서비스 공유.\n- **Calico eBPF 모드**: tc 훅에 프로그램을 붙여 kube-proxy를 대체하고, connect 시점 LB·외부 원 IP 보존·DSR을 지원한다. Calico는 데이터 플레인(iptables·nftables·eBPF)을 고를 수 있다는 점이 차이.\n\n## 5. 실무 연결·최신 동향\n- 전환 함정: 커널 버전·기능 의존(BTF·tcx), kube-proxy 제거 순서(대체가 먼저 서비스를 잡아야 함), 호스트 방화벽·다른 tc 프로그램과의 충돌, 디버깅 도구 변화(iptables 대신 bpftool·cilium-dbg·Hubble).\n- 동향: Cilium은 CNCF 졸업(2023-10), 문서 안정판 1.20.x(2026-12 기준). kube-proxy는 nftables GA(1.33)·IPVS 사용 중단(1.35)으로 이동 중. ingress-nginx 은퇴 뒤 Cilium Gateway API 구현이 대안으로 거론된다.\n- 대규모 운영: conntrack 테이블 고갈·맵 크기 한도(max_entries) 모니터링, 노드당 맵 메모리, 업그레이드 시 데이터 경로 재적재 중 트래픽 영향 시험.\n\n> 기술사 포인트: \"iptables 규칙 수 2+3k와 선형 탐색\" 같은 정량 근거로 문제를 세우고, 검증기·맵·훅(XDP·tc·소켓) → 소켓 LB·Maglev·DSR → 정체성 정책·관측 순으로 해결책을 전개한다.",
 "sum": "eBPF는 검증기·JIT·맵·훅(XDP·tc·소켓)으로 커널 데이터 경로를 안전하게 프로그래밍하는 기술이다. iptables kube-proxy는 서비스마다 2+3k개 규칙을 선형 탐색·전체 재작성하지만, eBPF 데이터 플레인은 해시 맵·소켓 LB·Maglev·DSR로 이를 대체한다. Cilium은 정체성 기반 L3~L7 정책과 Hubble 관측을, Calico는 데이터 플레인 선택권과 BGP·정책 모델을 강점으로 한다.",
 "essay": {
  "q": "eBPF 기반 쿠버네티스 데이터 플레인에 대하여 다음을 설명하시오. 가. eBPF의 안전성 보장 구조와 주요 훅 나. iptables 기반 kube-proxy의 확장성 한계와 eBPF 대체 기법 다. Cilium 정체성 기반 정책과 도입 시 고려사항",
  "intro": "서비스·엔드포인트가 수만 개로 늘면 iptables 선형 규칙이 지연·CPU·동기화 시간의 병목이 되어 eBPF 데이터 플레인이 대안으로 자리잡았다.",
  "body": [
   "검증기(유계 루프·메모리 검사·헬퍼 제한)·JIT·맵, XDP·tc·cgroup 소켓 훅 위치와 용도",
   "iptables 규칙 수 2+3k, 첫 패킷 선형 탐색, 전체 재작성 / nftables verdict map·IPVS 사용 중단",
   "소켓 LB·Maglev·DSR·XDP 가속으로 kube-proxy 대체, conntrack·NAT 우회",
   "정체성(ipcache·정책 맵)·L7 Envoy·Hubble, 커널 의존·전환 순서·디버깅 도구 변화"
  ],
  "concl": "데이터 플레인 선택은 성능 수치보다 커널 표준화 수준·운영 도구 성숙도·관측 요구를 기준으로 하고, 단계적 전환과 롤백 경로를 갖춰야 한다.",
  "kw": [
   "검증기",
   "BPF 맵",
   "XDP",
   "tc",
   "소켓 LB",
   "Maglev",
   "DSR",
   "정체성",
   "Hubble"
  ]
 },
 "rel": [
  "op-services",
  "op-networkpolicy",
  "op-network-model"
 ]
},
{
 "id": "op-networkpolicy",
 "s": "op",
 "area": "네트워킹",
 "title": "NetworkPolicy 심화",
 "kw": [
  "격리",
  "허용 목록 합집합",
  "podSelector",
  "namespaceSelector",
  "기본 거부",
  "endPort",
  "AdminNetworkPolicy",
  "GlobalNetworkPolicy"
 ],
 "cues": [
  [
   "NetworkPolicy의 기본 의미론 세 가지는?",
   "① 어떤 정책의 podSelector에 선택된 파드는 그 정책의 policyTypes 방향(Ingress·Egress)으로 격리되고, 선택되지 않은 파드는 모두 허용이다. ② 격리된 파드는 자신을 선택한 모든 정책 규칙의 합집합만 허용된다(거부 규칙·순서 없음, 추가만 가능). ③ 연결 단위로 판정해 허용된 연결의 응답은 자동 허용되며, 실제 집행은 CNI(여기서는 Calico)가 한다."
  ],
  [
   "from 아래 namespaceSelector와 podSelector를 한 항목에 쓸 때와 두 항목으로 쓸 때 차이는?",
   "한 항목(대시 하나)에 둘을 쓰면 AND: 선택된 네임스페이스 안의 선택된 파드만. 두 항목(대시 둘)으로 쓰면 OR: 선택된 네임스페이스의 모든 파드 또는 정책과 같은 네임스페이스의 선택된 파드. podSelector만 단독이면 정책의 네임스페이스로 한정된다. 대시 하나 차이로 허용 범위가 크게 달라지는 대표 함정이다."
  ],
  [
   "이그레스 기본 거부를 걸 때 DNS를 어떻게 열어야 하나?",
   "policyTypes: [Egress]로 기본 거부하면 kube-dns 질의도 막혀 이름 해석부터 실패한다. to에 namespaceSelector(kubernetes.io/metadata.name: kube-system)와 podSelector(k8s-app: kube-dns)를 한 항목(AND)으로 주고 포트 53 UDP·TCP를 모두 연다. NodeLocal DNSCache를 쓰면 링크 로컬 주소로 가므로 ipBlock 등으로 그 주소를 따로 열어야 한다."
  ],
  [
   "ipBlock과 서비스 트래픽을 정책에 쓸 때 주의점은?",
   "ipBlock(cidr·except)은 주로 클러스터 외부 주소용이다. 파드 IP는 바뀌고, 서비스 트래픽은 DNAT 후의 파드 IP로 판정되므로 ClusterIP를 ipBlock에 써도 기대대로 동작하지 않는다. 노드 SNAT·LoadBalancer를 거치면 원 IP가 바뀔 수 있어 externalTrafficPolicy·CNI 동작을 함께 봐야 한다. 포트 범위는 endPort(1.25 GA)로 지정한다."
  ],
  [
   "NetworkPolicy로 할 수 없는 것과 보완 수단은?",
   "① 명시적 거부·우선순위(관리자 강제) ② 클러스터 전역 정책 ③ L7(HTTP 경로)·FQDN 규칙 ④ 판정 로깅 ⑤ 노드(호스트) 보호. 보완: AdminNetworkPolicy·BaselineAdminNetworkPolicy(→ ClusterNetworkPolicy), Calico GlobalNetworkPolicy(order·티어·Deny·Log·호스트 엔드포인트), Cilium 정책(L7·toFQDNs), 서비스 메시 인가 정책."
  ],
  [
   "AdminNetworkPolicy·ClusterNetworkPolicy의 평가 순서와 동향은?",
   "v1alpha1에서 ANP(priority 0~1000, 낮을수록 먼저, Allow·Deny·Pass) → 네임스페이스 NetworkPolicy → BANP(클러스터에 하나, 이름 default) 순으로 평가한다. Pass는 NetworkPolicy 판단으로 넘긴다. network-policy-api v0.2.0(2026-06 공지)의 v1alpha2 ClusterNetworkPolicy는 둘을 tier(Admin·Baseline) 필드로 합치고 Allow를 Accept로, ports를 protocols로 바꿨다."
  ]
 ],
 "notes": "## 1. 정의\n- **NetworkPolicy**(networking.k8s.io/v1): 파드 레이블·네임스페이스 레이블·IP 대역으로 L3/L4 허용 목록을 선언하는 네임스페이스 범위 객체. API 서버는 저장만 하고 **CNI가 집행**한다(이 클러스터는 Calico, kindnet은 이 커널에서 집행 실패).\n\n## 2. 의미론과 원리\n~~~text\n정책 P의 podSelector에 선택됨 → P.policyTypes 방향으로 격리\n허용 = ⋃(나를 선택한 모든 정책의 규칙)    ※ 거부 규칙·순서 없음, 응답 패킷은 conntrack으로 허용\nCalico: 정책 watch → Felix가 노드별 cali- iptables 체인(또는 eBPF)으로 컴파일\n평가 순서(확장 포함): ANP(Admin) → NetworkPolicy → BANP(Baseline) → 기본 허용\n~~~\n| from/to 표기 | 의미 | 결과 |\n|---|---|---|\n| 한 항목에 namespaceSelector + podSelector | AND | 지정 ns 안의 지정 파드만 |\n| 두 항목으로 각각 | OR | 지정 ns 전체 + 같은 ns의 지정 파드 |\n| podSelector 단독 | 같은 ns 한정 | 다른 ns 파드는 제외 |\n| ipBlock(cidr, except) | IP 대역 | 주로 외부 주소, DNAT 후 IP로 판정 |\n- 파드가 실행 중인 노드와의 트래픽(kubelet 프로브 등)은 정책과 무관하게 허용된다고 문서가 명시한다.\n\n## 3. 실행 예시\n~~~sh\n# file: lib.sh\no='{\"spec\":{\"terminationGracePeriodSeconds\":0}}'\nns() { kubectl create ns $1 >/dev/null && kubectl label ns $1 cornell-topic=$1 ${2:-} >/dev/null; }\nmk() { kubectl -n $1 run $2 --image=curlimages/curl:8.17.0 -l \"$3\" --overrides=\"$o\" --command -- sleep 3600 >/dev/null; }\nweb() { kubectl -n $TID run web --image=nginx:1.29-alpine -l app=web --expose --port=80 --overrides=\"$o\" >/dev/null; }\nrdy() { for n in \"$@\"; do kubectl -n $n wait --for=condition=Ready pod --all --timeout=180s >/dev/null; done; }\nprobe() {  # probe ns 파드 기대값 (반영 지연: 최대 30초 재시도)\n  local r; for i in $(seq 1 15); do\n    if kubectl -n $1 exec $2 -- curl -s -o /dev/null -m 2 http://web.$TID >/dev/null 2>&1; then r=허용; else r=차단; fi\n    [ \"$r\" = \"$3\" ] && break; sleep 2; done; echo \"$2 → web: $r\"; }\n~~~\n~~~yaml\n# file: deny.yaml\napiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata: {name: default-deny-ingress}\nspec: {podSelector: {}, policyTypes: [Ingress]}\n---\napiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata: {name: web-allow-frontend}\nspec:\n  podSelector: {matchLabels: {app: web}}\n  ingress: [{from: [{podSelector: {matchLabels: {role: frontend}}}], ports: [{port: 80}]}]\n~~~\n① 기본 거부 뒤 허용 목록 추가.\n~~~sh\nsource lib.sh; ns $TID; web; mk $TID frontend role=frontend; mk $TID other role=other; rdy $TID\nprobe $TID other 허용      # → other → web: 허용\nkubectl -n $TID apply -f deny.yaml >/dev/null\nprobe $TID frontend 허용   # → frontend → web: 허용\nprobe $TID other 차단      # → other → web: 차단\nkubectl -n $TID delete netpol web-allow-frontend >/dev/null\nprobe $TID frontend 차단   # → frontend → web: 차단\nkubectl delete ns $TID --wait=false >/dev/null\n~~~\n② AND와 OR(대시 하나 차이), AdminNetworkPolicy Deny가 NetworkPolicy 허용보다 먼저 평가됨.\n~~~yaml\n# file: sel.yaml\napiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata: {name: web-from}\nspec:\n  podSelector: {matchLabels: {app: web}}\n  ingress:\n  - from:\n    - namespaceSelector: {matchLabels: {team: blue}}\n      podSelector: {matchLabels: {role: frontend}}     # OR 버전은 이 줄 앞에 \"- \"\n~~~\n~~~sh\nsource lib.sh; ns $TID; ns $TID-team team=blue\nweb; mk $TID local-fe role=frontend; mk $TID-team team-fe role=frontend; mk $TID-team team-plain x=y; rdy $TID $TID-team\nsed 's/^      podSelector/    - podSelector/' sel.yaml | kubectl -n $TID apply -f - >/dev/null   # OR\nprobe $TID-team team-plain 허용   # → team-plain → web: 허용\nprobe $TID local-fe 허용          # → local-fe → web: 허용\nkubectl -n $TID apply -f sel.yaml >/dev/null                                               # AND\nprobe $TID-team team-fe 허용      # → team-fe → web: 허용\nprobe $TID-team team-plain 차단   # → team-plain → web: 차단\nprobe $TID local-fe 차단          # → local-fe → web: 차단\ncat <<EOF | kubectl apply -f - >/dev/null\napiVersion: policy.networking.k8s.io/v1alpha1\nkind: AdminNetworkPolicy\nmetadata: {name: $TID-deny-team}\nspec:\n  priority: 737\n  subject: {namespaces: {matchLabels: {cornell-topic: $TID}}}\n  ingress: [{name: deny-team, action: Deny, from: [{namespaces: {matchLabels: {cornell-topic: $TID-team}}}]}]\nEOF\nprobe $TID-team team-fe 차단      # → team-fe → web: 차단\nkubectl delete adminnetworkpolicy $TID-deny-team >/dev/null; kubectl delete ns $TID $TID-team --wait=false >/dev/null\n~~~\n③ 이그레스 기본 거부는 DNS부터 막는다. kube-dns를 AND로 열고, 서비스 트래픽은 DNAT 후 파드 기준으로 판정된다.\n~~~sh\nsource lib.sh; ns $TID; web; mk $TID fe role=frontend; rdy $TID\neg() { printf 'apiVersion: networking.k8s.io/v1\\nkind: NetworkPolicy\\nmetadata: {name: %s}\\nspec: {podSelector: {matchLabels: {role: frontend}}, policyTypes: [Egress]%s}\\n' \"$1\" \"$2\" | kubectl -n $TID apply -f - >/dev/null; }\nchk() { for i in $(seq 1 15); do\n    kubectl -n $TID exec fe -- nslookup -timeout=2 web.$TID.svc.cluster.local >/dev/null 2>&1 && d=성공 || d=실패\n    kubectl -n $TID exec fe -- curl -s -o /dev/null -m 2 http://web >/dev/null 2>&1 && h=성공 || h=실패\n    [ \"$d $h\" = \"$1\" ] && break; sleep 2; done; echo \"DNS $d / HTTP $h\"; }\neg deny-all \"\";  chk \"실패 실패\"   # → DNS 실패 / HTTP 실패\neg dns \", egress: [{to: [{namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: kube-system}}, podSelector: {matchLabels: {k8s-app: kube-dns}}}], ports: [{port: 53, protocol: UDP}, {port: 53, protocol: TCP}]}]\"\nchk \"성공 실패\"                    # → DNS 성공 / HTTP 실패\neg web \", egress: [{to: [{podSelector: {matchLabels: {app: web}}}], ports: [{port: 80, endPort: 90}]}]\"\nchk \"성공 성공\"                    # → DNS 성공 / HTTP 성공\nkubectl delete ns $TID --wait=false >/dev/null\n~~~\n- Calico GlobalNetworkPolicy(projectcalico.org/v3: order·Deny·Log·호스트 엔드포인트)는 Calico API 서버나 calicoctl이 필요해 여기서는 다루지 않는다(이 클러스터엔 crd.projectcalico.org 저장용 CRD만 있음).\n\n## 4. 확장 정책 비교\n| 항목 | NetworkPolicy | ANP/BANP → ClusterNetworkPolicy | Calico GNP | Cilium 정책 |\n|---|---|---|---|---|\n| 범위 | 네임스페이스 | 클러스터 | 클러스터 | ns·클러스터 |\n| 동작 | 허용만 | Allow(Accept)·Deny·Pass | Allow·Deny·Log·Pass, order·티어 | 허용·거부 |\n| L7·FQDN | 없음 | 없음 | 일부(엔터프라이즈 등) | HTTP·DNS·toFQDNs |\n| 대상 | 파드 | 파드·네임스페이스 | 파드·호스트 엔드포인트 | 정체성·엔티티 |\n\n## 5. 실무 연결·최신 동향\n- 표준 패턴: 네임스페이스마다 기본 거부 + DNS 허용 + 명시적 허용, 플랫폼 팀은 ANP로 메타데이터 엔드포인트 차단·관측 허용을 강제. 변경 전 Calico Staged 정책·흐름 로그로 영향 확인.\n- 장애 사례: AND/OR 혼동으로 과다 허용, 이그레스 기본 거부 후 DNS·API 서버(컨트롤 플레인 IP라 ipBlock 필요) 단절, NodeLocal DNSCache 주소 누락, CNI 교체로 정책이 조용히 무력화(이 클러스터의 kindnet 사례).\n- 동향: network-policy-api v0.2.0(2026-06 공지)이 ClusterNetworkPolicy(v1alpha2)를 도입해 ANP·BANP를 tier로 통합했고 규칙 수 한도를 25로 줄였다. Calico는 현재 ANP·BANP(v1alpha1)를 집행하며 ClusterNetworkPolicy 지원 시점은 (확인 필요).\n\n> 기술사 포인트: \"선택되면 격리, 허용은 합집합\"이라는 의미론을 먼저 쓰고, AND/OR 함정·DNS 이그레스를 실무 함정으로, ANP·GNP를 관리자 강제 계층으로 구분해 다계층 정책 구조로 결론짓는다.",
 "sum": "NetworkPolicy는 선택된 파드를 해당 방향으로 격리하고 모든 정책 규칙의 합집합만 허용하는 L3/L4 허용 목록이며 CNI가 집행한다. namespaceSelector·podSelector의 AND/OR 표기 차이, 이그레스 기본 거부 시 DNS 허용, ipBlock과 DNAT가 대표 함정이다. 관리자 강제·명시적 거부·클러스터 범위는 AdminNetworkPolicy(→ ClusterNetworkPolicy)와 Calico GlobalNetworkPolicy로 보완한다.",
 "essay": {
  "q": "쿠버네티스 네트워크 정책에 대하여 다음을 설명하시오. 가. NetworkPolicy의 격리 의미론과 셀렉터 조합(AND/OR) 나. 기본 거부 설계와 이그레스 정책의 유의점 다. AdminNetworkPolicy·CNI 확장 정책을 포함한 다계층 정책 구조",
  "intro": "플랫 네트워크인 쿠버네티스에서 동서 트래픽 최소 권한은 NetworkPolicy와 관리자 정책 계층으로 구현한다.",
  "body": [
   "격리 의미론(선택되면 격리, 규칙 합집합, 순서·거부 없음, 연결 단위)과 CNI 집행",
   "namespaceSelector·podSelector AND/OR, podSelector 단독의 네임스페이스 한정, ipBlock·DNAT",
   "기본 거부 + DNS(kube-dns 53 UDP·TCP) + API 서버·NodeLocal DNS 허용, endPort",
   "ANP(priority·Deny·Pass) → NetworkPolicy → BANP, ClusterNetworkPolicy 통합, Calico GNP·Cilium L7"
  ],
  "concl": "플랫폼 팀은 관리자 정책으로 하한선을, 앱 팀은 네임스페이스 정책으로 세부 허용을 맡는 다계층 구조와 정책 시험 자동화를 갖춰야 한다.",
  "kw": [
   "격리",
   "합집합",
   "namespaceSelector",
   "podSelector",
   "기본 거부",
   "DNS",
   "ipBlock",
   "AdminNetworkPolicy",
   "GlobalNetworkPolicy"
  ]
 },
 "rel": [
  "op-ebpf-networking",
  "op-multitenancy",
  "op-dns"
 ]
}
);
