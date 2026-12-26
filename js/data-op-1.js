/* 쿠버네티스 코넬 노트 데이터 (op1) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "op-network-model",
 "s": "op",
 "area": "네트워킹",
 "title": "쿠버네티스 네트워크 모델과 CNI",
 "kw": [
  "IP-per-Pod",
  "CNI",
  "IPAM",
  "Calico",
  "BGP",
  "VXLAN",
  "ServiceCIDR",
  "MTU"
 ],
 "cues": [
  [
   "쿠버네티스 네트워크 모델의 3원칙은?",
   "① 모든 파드는 NAT 없이 다른 모든 파드와 통신 ② 노드의 에이전트(kubelet 등)는 그 노드의 모든 파드와 통신 ③ 파드가 스스로 보는 IP와 다른 파드가 보는 IP가 같다. 쿠버네티스는 원칙만 정하고 구현은 CNI 플러그인에 맡긴다."
  ],
  [
   "CNI 명세의 동작(verb)과 플러그인 체인은?",
   "ADD·DEL·CHECK·VERSION에 1.1.0에서 GC·STATUS가 더해졌다. 런타임(containerd)이 CNI_COMMAND·CNI_NETNS·CNI_IFNAME 환경 변수와 stdin JSON 설정으로 실행 파일을 호출하고, conflist의 plugins를 순서대로 실행하며 앞 결과를 prevResult로 넘긴다(DEL은 역순)."
  ],
  [
   "오버레이(VXLAN)·라우팅(BGP)·클라우드 네이티브 라우팅의 차이는?",
   "오버레이는 파드 패킷을 UDP 4789로 감싸 하부망과 무관하지만 50바이트 오버헤드·MTU 축소가 있다. BGP 라우팅은 노드가 파드 블록 경로를 광고해 캡슐화가 없지만 하부망이 경로를 받아들여야 한다. 클라우드 네이티브(VPC CNI 등)는 파드에 VPC IP를 직접 줘 IP 소모·ENI 한도가 제약."
  ],
  [
   "Calico의 구성요소와 IPAM 방식은?",
   "Felix(라우트·iptables/eBPF 정책 프로그래밍), BIRD(BGP로 블록 경로 광고), confd(BIRD 설정 생성), calico-kube-controllers, 대규모면 Typha(API 워치 팬아웃). IPAM은 IPPool을 /26 블록으로 나눠 노드에 친화(affinity)시키고 블록 단위로 경로를 광고해 경로 수를 줄인다."
  ],
  [
   "Calico 파드의 기본 게이트웨이가 169.254.1.1인 이유는?",
   "파드에는 /32 주소와 169.254.1.1로 가는 기본 경로만 있고, 호스트 쪽 veth(cali*)가 proxy ARP로 응답해(MAC ee:ee:ee:ee:ee:ee) 모든 패킷을 호스트 라우팅 테이블로 끌어온다. L2 브리지 없이 순수 L3로 처리해 브로드캐스트 도메인이 없다."
  ],
  [
   "파드 CIDR과 서비스 CIDR이 겹치거나 부족할 때의 문제와 대책은?",
   "겹치면 라우팅이 모호해져 통신이 깨지고, 노드 대역·사내망과 겹쳐도 같다. 서비스 CIDR이 부족하면 v1.33 GA인 ServiceCIDR 객체로 대역을 추가하고, 파드 대역은 IPPool 추가·블록 크기 조정으로 늘린다. 설계 단계에서 노드 수×노드당 파드 수로 산정한다."
  ]
 ],
 "notes": "## 1. 개념\n- 쿠버네티스는 **IP-per-Pod** 평면 네트워크 모델만 정의하고 구현은 CNI(Container Network Interface) 플러그인에 위임한다. 3원칙: ① 파드 간 NAT 없음 ② 노드 에이전트 ↔ 자기 노드 파드 통신 ③ 파드가 보는 자기 IP = 남이 보는 IP.\n- 결과: 포트 충돌 관리가 사라지고(파드마다 자기 IP·포트 공간), VM처럼 다룰 수 있다. 대신 IP 대역 설계·경로 전파가 플랫폼 팀의 몫이 된다. VXLAN·BGP 프로토콜 자체는 네트워크 노트.\n\n## 2. 구성과 원리: CNI 호출 사슬\n~~~text\nkubelet → CRI RunPodSandbox → containerd: netns 생성(pause)\n  → /etc/cni/net.d/*.conflist 읽기 → /opt/cni/bin/calico (CNI_COMMAND=ADD)\n      → calico-ipam: 노드 블록(/26)에서 IP 하나 할당\n      → veth 쌍: 파드 eth0(/32) ↔ 호스트 caliXXXX, 호스트에 /32 경로\n  → portmap(hostPort) → 결과 JSON(IP) → kubelet이 status.podIP 기록\nBIRD: 노드 블록 경로를 BGP로 광고 / Felix: 라우트·정책 규칙 프로그래밍\n~~~\n\n| 방식 | 데이터 경로 | 장점 | 한계 |\n|---|---|---|---|\n| 오버레이(VXLAN) | UDP 4789 캡슐화 | 하부망 무관 | 50B 오버헤드, MTU 1450 |\n| IP-in-IP | IP 프로토콜 4 | 오버헤드 20B | 일부 클라우드·커널 미지원 |\n| BGP 라우팅 | 캡슐화 없음 | 최고 성능, 패킷 가시성 | 하부망 경로 수용 필요 |\n| 클라우드 네이티브 | 파드=VPC IP | LB·보안그룹 직접 연동 | IP 고갈, ENI 한도 |\n| eBPF(Cilium 등) | tc/XDP 훅 | kube-proxy 대체 | 커널 버전 의존 |\n\n## 3. 실행: CNI 설정과 IPAM 블록\n~~~sh\ndocker exec kc-worker cat /etc/cni/net.d/10-calico.conflist > cni.json\njq -r '\"cniVersion=\\(.cniVersion) chain=\\([.plugins[].type]|join(\">\")) ipam=\\(.plugins[0].ipam.type)\"' cni.json\n# → cniVersion=0.3.1 chain=calico>portmap ipam=calico-ipam\nkubectl get ippools.crd.projectcalico.org default-ipv4-ippool \\\n  -o jsonpath='{.spec.cidr} block=/{.spec.blockSize} ipip={.spec.ipipMode} vxlan={.spec.vxlanMode}{\"\\n\"}'\n# → 192.168.0.0/16 block=/26 ipip=Always vxlan=Never\nkubectl get servicecidr kubernetes -o jsonpath='{.spec.cidrs[0]}{\"\\n\"}'   # → 10.96.0.0/16\nkubectl get blockaffinities.crd.projectcalico.org -o json | jq -r '[.items[].spec.node]|unique|join(\" \")'\n# → kc-control-plane kc-worker kc-worker2\ndocker exec kc-worker ip link show tunl0 >/dev/null 2>&1 && echo \"tunl0 있음\" || echo \"tunl0 없음\"   # → tunl0 없음\ndocker exec kc-worker ip route > rt.txt\necho \"BGP 다음 홉 노드 수: $(grep 'proto bird' rt.txt | grep -o 'via [0-9.]*' | sort -u | wc -l)\"   # → BGP 다음 홉 노드 수: 2\ngrep -q '^blackhole .*proto bird' rt.txt && echo \"자기 블록은 blackhole 경로\"   # → 자기 블록은 blackhole 경로\n~~~\n- IPPool은 ipipMode Always지만 이 커널은 IPIP 장치를 만들지 못해(Felix 로그 operation not supported) tunl0이 없다. 노드들이 같은 L2(172.18.0.0/16)라 BIRD 경로가 eth0로 바로 걸려 **사실상 캡슐화 없는 BGP 라우팅**으로 동작한다. blackhole은 블록 안 미할당 IP를 다른 곳으로 새지 않게 막는다.\n\n## 4. 실행: 3원칙을 패킷으로 확인\n~~~yaml\n# file: pods.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: srv}\nspec:\n  nodeName: kc-worker2\n  terminationGracePeriodSeconds: 0\n  containers:\n  - name: echo\n    image: python:3.13-slim\n    imagePullPolicy: IfNotPresent\n    command: [\"python3\", \"-c\"]\n    args:\n    - |\n      import http.server as h\n      class H(h.BaseHTTPRequestHandler):\n          def do_GET(s):\n              s.send_response(200); s.end_headers(); s.wfile.write(s.client_address[0].encode())\n      h.HTTPServer((\"\", 8080), H).serve_forever()\n    resources: {requests: {cpu: 10m, memory: 32Mi}}\n---\napiVersion: v1\nkind: Pod\nmetadata: {name: cli}\nspec:\n  nodeName: kc-worker\n  terminationGracePeriodSeconds: 0\n  containers:\n  - {name: c, image: nicolaka/netshoot:v0.14, imagePullPolicy: IfNotPresent, command: [sleep, \"3600\"], resources: {requests: {cpu: 10m, memory: 16Mi}}}\n~~~\n\n~~~sh\nkload nicolaka/netshoot:v0.14\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f pods.yaml >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/srv pod/cli --timeout=180s >/dev/null\nipof() { kubectl -n $TID get pod $1 -o jsonpath='{.status.podIP}'; }\nS=$(ipof srv); C=$(ipof cli)\nW1=$(kubectl get node kc-worker -o jsonpath='{.status.addresses[?(@.type==\"InternalIP\")].address}')\nW2=$(kubectl get node kc-worker2 -o jsonpath='{.status.addresses[?(@.type==\"InternalIP\")].address}')\n[ \"$(kubectl -n $TID exec cli -- ip -4 -o addr show eth0 | awk '{print $4}')\" = \"$C/32\" ] && echo \"③ 파드가 보는 자기 IP = status.podIP (/32)\"\nkubectl -n $TID exec cli -- ip route show default | awk '{$1=$1};1'   # → default via 169.254.1.1 dev eth0\n[ \"$(kubectl -n $TID exec cli -- curl -s http://$S:8080)\" = \"$C\" ] && echo \"① 다른 노드 파드가 본 출발지 = 클라이언트 파드 IP (NAT 없음)\"\n[ \"$(docker exec kc-worker curl -s --noproxy '*' --max-time 5 http://$S:8080)\" = \"$W1\" ] && echo \"② 노드 kc-worker → 파드 통신 가능\"\ndocker exec kc-worker ip route get $S | grep -q \"via $W2 dev eth0\" && echo \"kc-worker → srv: via kc-worker2 eth0 (캡슐화 없음)\"\nDEV=$(docker exec kc-worker ip route get $C | grep -o 'dev cali[0-9a-f]*' | cut -d' ' -f2)\necho \"호스트 veth proxy_arp=$(docker exec kc-worker cat /proc/sys/net/ipv4/conf/$DEV/proxy_arp) mac=$(docker exec kc-worker cat /sys/class/net/$DEV/address)\"\n# → 호스트 veth proxy_arp=1 mac=ee:ee:ee:ee:ee:ee\necho \"파드 MTU $(kubectl -n $TID exec cli -- cat /sys/class/net/eth0/mtu)\"   # → 파드 MTU 1480\nkubectl delete ns $TID --wait=false >/dev/null\n~~~\n- 출력 순서대로 ③ ① ②가 확인된다. MTU 1480은 Calico가 IPIP 20바이트를 미리 뺀 값으로, 실제 캡슐화가 없어도 설정만 따른다.\n\n## 5. 실행: 대역 설계 계산\n~~~python\nimport ipaddress\npool, block = ipaddress.ip_network('192.168.0.0/16'), 26\nprint('블록 수', 2 ** (block - pool.prefixlen), '블록당 IP', 2 ** (32 - block))\nnodes, per_node = 500, 110            # 가상의 예: 노드 500대, maxPods 기본 110\nneed = nodes * -(-per_node // 2 ** (32 - block))\nprint('필요 블록', need, '→ 여유' if need <= 2 ** (block - pool.prefixlen) else '→ 부족')\nfor name, oh in [('IPIP', 20), ('VXLAN', 50), ('WireGuard', 60)]:\n    print(name, 'MTU', 1500 - oh)\n~~~\n- 출력: 블록 수 1024 블록당 IP 64 / 필요 블록 1000 → 여유 / IPIP MTU 1480 / VXLAN MTU 1450 / WireGuard MTU 1440.\n\n## 6. 실무 연결·최신 동향\n- 장애 사례: ① MTU 불일치(하부망 1450인데 파드 1500) → 큰 패킷만 멈추는 PMTU 블랙홀 ② 파드 CIDR이 사내망과 겹쳐 특정 대역만 불통 ③ IPAM 블록 누수로 IP 고갈 ④ 클라우드에서 src/dst 체크 때문에 BGP 라우팅 패킷 폐기.\n- 플랫폼 팀 관점: 대역은 나중에 바꾸기 가장 어렵다. 노드 수×maxPods, 멀티클러스터 피어링, 사내망 충돌을 설계 단계에서 표로 확정. 서비스 대역은 v1.33 GA인 **ServiceCIDR**로 무중단 추가 가능. 이중 스택(IPv4/IPv6)은 v1.23 GA.\n- 동향: kube-proxy를 대체하는 eBPF 데이터 플레인(상세는 op-ebpf-networking), CNI 1.1.0의 GC·STATUS로 누수 정리·준비 상태 보고 표준화, 다중 네트워크(Multus 등) 요구 증가.\n\n> 기술사 포인트: 3원칙 → CNI 호출 사슬(ADD·IPAM·veth·경로) → 방식 비교표(오버레이·라우팅·클라우드·eBPF) → MTU·대역 산정 수치 → 장애 사례 순으로 쓰면 \"구현은 위임, 책임은 플랫폼\"이라는 견해로 마무리된다.",
 "sum": "쿠버네티스는 파드 간 NAT 없는 IP-per-Pod 평면 모델만 정의하고, 구현은 CNI 플러그인이 ADD·DEL 호출로 netns·veth·IPAM·경로를 만들어 맡는다. Calico는 /26 블록 IPAM과 BGP 경로 광고(필요 시 IPIP·VXLAN)로 이를 구현하며, 방식 선택은 MTU·하부망·IP 고갈 트레이드오프다.",
 "essay": {
  "q": "쿠버네티스 네트워크 모델과 CNI에 대하여 다음을 설명하시오. 가. 네트워크 모델 3원칙과 CNI 호출 절차 나. 오버레이·BGP 라우팅·클라우드 네이티브 방식 비교 다. 대규모 클러스터 IP 대역 설계 시 고려사항",
  "intro": "쿠버네티스는 IP-per-Pod 원칙만 정의하고 구현을 CNI에 위임해 네트워크 선택이 플랫폼 설계의 핵심 결정이 된다.",
  "body": [
   "3원칙(NAT 없음·노드-파드 통신·자기 IP 일치)과 kubelet→CRI→CNI ADD→IPAM→veth→경로 절차",
   "비교표: VXLAN(50B·MTU 1450)·IPIP(20B)·BGP(캡슐화 없음)·VPC CNI(IP 고갈)·eBPF",
   "Calico 구조: Felix·BIRD·/26 블록 친화·proxy ARP 169.254.1.1",
   "대역 산정: 노드 수×maxPods, ServiceCIDR 확장, 사내망 충돌, MTU·PMTU 장애"
  ],
  "concl": "대역과 데이터 경로는 바꾸기 가장 어려운 결정이므로 성능보다 운영 가시성·확장성을 기준으로 초기에 표준화해야 한다.",
  "kw": [
   "IP-per-Pod",
   "NAT",
   "CNI",
   "IPAM",
   "VXLAN",
   "BGP",
   "MTU",
   "Calico",
   "ServiceCIDR"
  ]
 },
 "rel": [
  "op-services",
  "op-ebpf-networking",
  "op-networkpolicy"
 ]
},
{
 "id": "op-services",
 "s": "op",
 "area": "네트워킹",
 "title": "Service와 kube-proxy",
 "kw": [
  "ClusterIP",
  "EndpointSlice",
  "kube-proxy",
  "KUBE-SVC",
  "nftables",
  "externalTrafficPolicy",
  "trafficDistribution",
  "sessionAffinity"
 ],
 "cues": [
  [
   "Service 유형 5가지와 각각의 동작은?",
   "① ClusterIP: 가상 IP, 클러스터 내부용(기본) ② NodePort: 모든 노드의 30000-32767 포트 ③ LoadBalancer: NodePort + 외부 LB 프로비저닝 ④ ExternalName: CNAME 반환, 프록시 없음 ⑤ headless(clusterIP: None): 가상 IP 없이 DNS가 파드 IP를 직접 반환."
  ],
  [
   "EndpointSlice가 Endpoints를 대체한 이유와 conditions의 의미는?",
   "Endpoints는 서비스당 객체 하나라 수천 엔드포인트에서 작은 변경도 거대한 객체 전체를 모든 노드에 재전송했다. EndpointSlice는 기본 100개 단위로 쪼개 변경량을 줄이고 이중 스택·토폴로지 힌트를 담는다. conditions는 ready·serving·terminating이며 v1 Endpoints는 v1.33부터 사용 중단 경고가 난다."
  ],
  [
   "kube-proxy 모드(iptables·IPVS·nftables)를 비교하면?",
   "iptables는 서비스·엔드포인트마다 규칙이 늘어 선형 탐색·전체 재작성 비용이 크다. IPVS는 해시 테이블 기반이지만 v1.35에서 사용 중단(KEP-5495). nftables는 v1.33 GA로 맵·셋 조회와 증분 갱신이 가능해 장기 후속으로 지목된다. 기본 모드는 아직 iptables."
  ],
  [
   "iptables 모드에서 ClusterIP 패킷의 체인 경로는?",
   "PREROUTING·OUTPUT → KUBE-SERVICES(목적지 IP·포트 일치) → KUBE-SVC-해시(statistic random 확률로 엔드포인트 선택, 1/n, 1/(n-1)…) → KUBE-SEP-해시(DNAT to 파드IP:포트). 클러스터 밖 출발이면 KUBE-MARK-MASQ로 표시해 POSTROUTING에서 SNAT."
  ],
  [
   "externalTrafficPolicy Local과 Cluster의 차이는?",
   "Cluster는 어느 노드로 들어와도 다른 노드 엔드포인트로 전달하며 SNAT으로 클라이언트 IP가 노드 IP로 바뀐다. Local은 그 노드의 엔드포인트로만 보내 클라이언트 IP를 보존하지만 엔드포인트 없는 노드는 드롭하므로 LB 헬스체크(healthCheckNodePort)와 함께 써야 하고 부하가 불균형해질 수 있다."
  ],
  [
   "trafficDistribution과 internalTrafficPolicy의 차이는?",
   "internalTrafficPolicy: Local은 같은 노드 엔드포인트만 쓰는 강제 규칙(없으면 실패). trafficDistribution은 선호 힌트로 PreferSameZone·PreferSameNode가 v1.35 GA이고, 가까운 엔드포인트가 없으면 전체로 넘어간다. PreferClose는 PreferSameZone의 사용 중단된 별칭이다."
  ]
 ],
 "notes": "## 1. 개념\n- Service는 변하는 파드 집합 앞의 **안정된 가상 IP(ClusterIP)와 DNS 이름**. 셀렉터로 고른 파드를 endpointslice-controller가 EndpointSlice로 기록하고, 각 노드의 kube-proxy가 Service·EndpointSlice를 워치해 커널 규칙(iptables·nftables·IPVS)으로 변환한다. 가상 IP에는 실제 인터페이스가 없다(규칙에만 존재).\n\n| 항목 | iptables | IPVS | nftables |\n|---|---|---|---|\n| 상태 | 기본 | v1.35 사용 중단 | v1.33 GA |\n| 조회 | 규칙 선형 탐색 | 해시 | 맵·셋 조회 |\n| 갱신 | 테이블 재작성 | 증분 | 증분 트랜잭션 |\n| 대규모 | 서비스 수천에서 동기화 지연 | 빠름, 일부 기능 iptables 의존 | 장기 후속 |\n\n| 정책 필드 | 의미 | 함정 |\n|---|---|---|\n| externalTrafficPolicy: Local | 수신 노드의 엔드포인트만, 소스 IP 보존 | 엔드포인트 없는 노드는 드롭 |\n| internalTrafficPolicy: Local | 같은 노드만(강제) | 없으면 연결 실패 |\n| trafficDistribution | PreferSameZone·PreferSameNode 선호(v1.35 GA) | 힌트일 뿐, 넘침 허용 |\n| sessionAffinity: ClientIP | 출발지 IP 고정, 기본 10800초 | NAT 뒤 클라이언트 쏠림 |\n\n## 2. 실행: EndpointSlice와 종료 중 엔드포인트\n~~~yaml\n# file: web.yaml\napiVersion: apps/v1\nkind: Deployment\nmetadata: {name: web}\nspec:\n  replicas: 3\n  selector: {matchLabels: {app: web}}\n  template:\n    metadata: {labels: {app: web}}\n    spec:\n      terminationGracePeriodSeconds: 15\n      containers:\n      - name: echo\n        image: python:3.13-slim\n        imagePullPolicy: IfNotPresent\n        command: [\"python3\", \"-c\", \"import http.server as h\\nclass H(h.BaseHTTPRequestHandler):\\n def do_GET(s): s.send_response(200); s.end_headers(); s.wfile.write(s.client_address[0].encode())\\nh.HTTPServer(('',8080),H).serve_forever()\"]\n        ports: [{name: http, containerPort: 8080}]\n        lifecycle: {preStop: {exec: {command: [sleep, \"10\"]}}}\n        resources: {requests: {cpu: 10m, memory: 32Mi}}\n---\napiVersion: v1\nkind: Service\nmetadata: {name: web}\nspec:\n  selector: {app: web}\n  ports: [{name: http, port: 80, targetPort: http}]\n~~~\n\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f web.yaml >/dev/null && kubectl -n $TID rollout status deploy/web --timeout=180s >/dev/null\nes() { kubectl -n $TID get endpointslice -l kubernetes.io/service-name=web -o json; }\nready() { es | jq '[.items[].endpoints[]?|select(.conditions.ready)]|length'; }\nfor i in $(seq 30); do [ \"$(ready)\" = 3 ] && break; sleep 1; done\nes | jq -r '.items[0]|\"\\(.addressType) \\(.metadata.labels[\"endpointslice.kubernetes.io/managed-by\"]) port=\\(.ports[0].name)/\\(.ports[0].port)\"'\n# → IPv4 endpointslice-controller.k8s.io port=http/8080\necho \"ready 엔드포인트 $(ready)\"                                  # → ready 엔드포인트 3\nkubectl -n $TID delete pod $(kubectl -n $TID get pod -l app=web -o name | head -1 | cut -d/ -f2) --wait=false >/dev/null\nfor i in $(seq 30); do t=$(es | jq -c 'first(.items[].endpoints[]?|select(.conditions.terminating)|.conditions) // empty'); [ -n \"$t\" ] && break; sleep 1; done\necho \"종료 중: $t\"                       # → 종료 중: {\"ready\":false,\"serving\":true,\"terminating\":true}\nkubectl -n $TID get endpoints web 2>&1 >/dev/null | grep -o 'v1 Endpoints is deprecated in v1.33+'   # → v1 Endpoints is deprecated in v1.33+\nkubectl delete ns $TID --wait=false >/dev/null\n~~~\n- preStop 동안 파드는 ready=false(새 연결 대상에서 빠짐)지만 serving=true라 kube-proxy는 다른 엔드포인트가 없을 때 이를 마지막 수단으로 쓸 수 있다(종료 중 엔드포인트로의 트래픽 처리).\n\n## 3. 실행: iptables 체인 추적(읽기만)\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f web.yaml >/dev/null && kubectl -n $TID rollout status deploy/web --timeout=180s >/dev/null\nCH=$(python3 -c 'import hashlib,base64,sys;print(\"KUBE-SVC-\"+base64.b32encode(hashlib.sha256((sys.argv[1]+\"tcp\").encode()).digest()).decode()[:16])' \"$TID/web:http\")\nipt() { docker exec kc-worker iptables -t nat -S \"$@\" 2>/dev/null || true; }\nfor i in $(seq 30); do [ \"$(ipt $CH | grep -c -- '-j KUBE-SEP-')\" = 3 ] && break; sleep 1; done\nipt KUBE-SERVICES | grep \"$TID/web:http cluster IP\" | grep -q -- \"-j $CH\" && echo \"KUBE-SERVICES → $CH (해시 직접 계산과 일치)\"\n# → KUBE-SERVICES → KUBE-SVC-A2B75PUL6UYPKVRA (해시 직접 계산과 일치)\nipt $CH | grep -o -- '--probability [0-9.]*'\n# → --probability 0.33333333349\n# → --probability 0.50000000000\nipt $CH | grep -q -- '! -s 192.168.0.0/16 .*-j KUBE-MARK-MASQ' && echo \"파드 대역 밖 출발 → KUBE-MARK-MASQ\"\nfor s in $(ipt $CH | grep -o 'KUBE-SEP-[A-Z0-9]*' | sort -u); do ipt $s | grep -o -- '--to-destination [0-9.:]*' | cut -d' ' -f2; done | sort > dnat.txt\nkubectl -n $TID get endpointslice -l kubernetes.io/service-name=web -o json | jq -r '.items[].endpoints[].addresses[0]+\":8080\"' | sort > eps.txt\ncmp -s dnat.txt eps.txt && echo \"KUBE-SEP DNAT 목적지 = EndpointSlice 주소 $(wc -l < eps.txt)개\"   # → KUBE-SEP DNAT 목적지 = EndpointSlice 주소 3개\nkubectl -n $TID patch svc web -p '{\"spec\":{\"sessionAffinity\":\"ClientIP\"}}' >/dev/null\nfor i in $(seq 30); do n=$(ipt $CH | grep -c -- '--rcheck --seconds 10800' || true); [ \"$n\" = 3 ] && break; sleep 1; done\necho \"ClientIP 어피니티: recent 확인 규칙 ${n}개\"     # → ClientIP 어피니티: recent 확인 규칙 3개\nkubectl delete ns $TID --wait=false >/dev/null\n~~~\n- 확률 1/3 → 남은 둘 중 1/2 → 마지막은 무조건: n개 엔드포인트 균등 분배를 순차 확률로 구현한다. 체인 이름 해시는 \"네임스페이스/이름:포트이름\"+프로토콜의 SHA-256을 base32로 바꾼 앞 16자다.\n\n## 4. 실행: externalTrafficPolicy와 소스 IP\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f web.yaml >/dev/null\nkubectl -n $TID patch deploy web -p '{\"spec\":{\"replicas\":1,\"template\":{\"spec\":{\"nodeName\":\"kc-worker2\"}}}}' >/dev/null\nkubectl -n $TID rollout status deploy/web --timeout=180s >/dev/null\nkubectl -n $TID expose deploy web --name np --type NodePort --port 80 --target-port 8080 >/dev/null\nNP=$(kubectl -n $TID get svc np -o jsonpath='{.spec.ports[0].nodePort}')\nnip() { kubectl get node $1 -o jsonpath='{.status.addresses[?(@.type==\"InternalIP\")].address}'; }\nW1=$(nip kc-worker); W2=$(nip kc-worker2); CP=$(nip kc-control-plane)\nget() { docker exec kc-control-plane curl -s --noproxy '*' --max-time 2 http://$1:$NP || echo none; }\nfor i in $(seq 30); do [ \"$(get $W1)\" = \"$W1\" ] && break; sleep 1; done\n[ \"$(get $W1)\" = \"$W1\" ] && echo \"Cluster: kc-worker 경유 → 출발지가 kc-worker IP로 SNAT\"\nkubectl -n $TID patch svc np -p '{\"spec\":{\"externalTrafficPolicy\":\"Local\"}}' >/dev/null\nfor i in $(seq 30); do [ \"$(get $W2)\" = \"$CP\" ] && [ \"$(get $W1)\" = none ] && break; sleep 1; done\n[ \"$(get $W2)\" = \"$CP\" ] && echo \"Local: 엔드포인트 노드 → 클라이언트 IP 보존\"\n[ \"$(get $W1)\" = none ] && echo \"Local: 엔드포인트 없는 노드 → 드롭\"\nkubectl delete ns $TID --wait=false >/dev/null\n~~~\n- 출력: Cluster: kc-worker 경유 → 출발지가 kc-worker IP로 SNAT / Local: 엔드포인트 노드 → 클라이언트 IP 보존 / Local: 엔드포인트 없는 노드 → 드롭. 여기서 kc-control-plane을 외부 클라이언트로 썼다.\n\n## 5. 실무 연결·최신 동향\n- 장애 사례: ① 서비스 수천 개에서 iptables 전체 재작성으로 규칙 반영 수십 초 지연 ② conntrack 테이블 포화로 신규 연결 드롭 ③ Local 정책인데 LB 헬스체크 미설정으로 블랙홀 ④ 롤링 중 preStop 없이 종료해 502.\n- 플랫폼 팀 관점: kube-proxy 모드를 **설정에 명시**해 업그레이드 시 기본값 변경을 피하고, IPVS 클러스터는 nftables 전환 계획을 세운다(KEP-5495, 제거 시점은 확인 필요). 대역 부족은 ServiceCIDR(v1.33 GA)로 추가.\n- 동향: 존·노드 근접 라우팅(trafficDistribution v1.35 GA)으로 교차 존 비용 절감, eBPF 기반 kube-proxy 대체(상세는 op-ebpf-networking), L7은 Gateway API(op-ingress-gateway).\n\n> 기술사 포인트: 유형표 → 제어 흐름(Service·EndpointSlice 워치 → kube-proxy → 커널 규칙) → 체인 추적(KUBE-SERVICES→SVC→SEP, 확률 분배) → 정책 필드 비교 → 모드 비교와 전환 전략 순서로 쓴다.",
 "sum": "Service는 가상 IP와 DNS 이름을 제공하고, endpointslice-controller가 기록한 EndpointSlice를 kube-proxy가 워치해 iptables·nftables 규칙으로 DNAT를 구현한다. iptables 모드는 KUBE-SERVICES→KUBE-SVC(확률 분배)→KUBE-SEP(DNAT) 체인이며, Local 정책은 소스 IP를 보존하는 대신 엔드포인트 없는 노드에서 드롭된다.",
 "essay": {
  "q": "쿠버네티스 Service와 kube-proxy에 대하여 다음을 설명하시오. 가. Service 유형과 EndpointSlice 기반 제어 흐름 나. iptables·IPVS·nftables 모드 비교와 iptables 체인 동작 다. 트래픽 정책(externalTrafficPolicy·internalTrafficPolicy·trafficDistribution) 설계",
  "intro": "Service는 변하는 파드 집합을 안정된 가상 IP로 추상화하며, 그 실체는 각 노드 kube-proxy가 프로그래밍한 커널 규칙이다.",
  "body": [
   "유형 5종(ClusterIP·NodePort·LoadBalancer·ExternalName·headless)과 EndpointSlice(100개 분할, ready·serving·terminating)",
   "모드 비교: iptables(선형)·IPVS(v1.35 사용 중단)·nftables(v1.33 GA)",
   "체인: KUBE-SERVICES→KUBE-SVC(statistic 확률)→KUBE-SEP(DNAT), KUBE-MARK-MASQ",
   "Local(소스 IP 보존·드롭)·internalTrafficPolicy(강제)·trafficDistribution(선호 힌트)·sessionAffinity"
  ],
  "concl": "대규모에서는 데이터 경로 모드와 트래픽 정책을 명시적 표준으로 고정하고 nftables·eBPF 전환을 단계적으로 계획해야 한다.",
  "kw": [
   "ClusterIP",
   "EndpointSlice",
   "kube-proxy",
   "KUBE-SVC",
   "DNAT",
   "nftables",
   "externalTrafficPolicy",
   "trafficDistribution",
   "conntrack"
  ]
 },
 "rel": [
  "op-network-model",
  "op-dns",
  "op-ingress-gateway"
 ]
},
{
 "id": "op-dns",
 "s": "op",
 "area": "네트워킹",
 "title": "CoreDNS와 서비스 디스커버리",
 "kw": [
  "CoreDNS",
  "Corefile",
  "ndots",
  "search",
  "headless",
  "SRV",
  "dnsPolicy",
  "NodeLocal DNSCache"
 ],
 "cues": [
  [
   "쿠버네티스 DNS 레코드 규칙(svc·headless·SRV·pod)은?",
   "① 서비스: 이름.네임스페이스.svc.cluster.local → ClusterIP 하나 ② headless: 같은 이름 → 준비된 파드 IP 여러 개, StatefulSet 파드는 파드명.서비스명.네임스페이스.svc… ③ SRV: _포트이름._프로토콜.서비스… → 우선순위·가중치·포트·대상 ④ pod: a-b-c-d.네임스페이스.pod.cluster.local."
  ],
  [
   "ndots:5가 외부 이름 조회를 느리게 하는 이유는?",
   "이름의 점 개수가 ndots보다 적으면 search 목록(ns.svc.cluster.local, svc.cluster.local, cluster.local)을 먼저 붙여 질의하고 모두 NXDOMAIN이 난 뒤에야 원래 이름을 묻는다. api.example.com은 질의 4번, A·AAAA를 함께 물으면 8번이 된다. 끝에 점을 찍은 FQDN이나 ndots를 낮추면 1번."
  ],
  [
   "dnsPolicy 4가지의 차이는?",
   "① ClusterFirst(기본): 클러스터 DNS(kube-dns 서비스 IP) + search + ndots:5 ② Default: 노드의 resolv.conf 상속 ③ ClusterFirstWithHostNet: hostNetwork 파드가 클러스터 DNS를 쓰게 함 ④ None: dnsConfig로 nameservers·searches·options를 직접 지정."
  ],
  [
   "기본 Corefile의 주요 플러그인 역할은?",
   "kubernetes(서비스·파드 레코드 생성, pods insecure, fallthrough), forward(외부 이름을 노드 resolv.conf로), cache 30, loop(전달 루프 감지), reload(설정 자동 재적재), loadbalance(응답 순서 섞기), health·ready(프로브), prometheus(:9153 메트릭), errors."
  ],
  [
   "대규모 클러스터 DNS 장애의 대표 원인과 대책은?",
   "① conntrack 삽입 경합: 같은 소켓으로 A·AAAA를 동시에 보낼 때 UDP 항목 충돌로 한 응답이 버려져 5초 타임아웃 후 재시도 ② CoreDNS 과부하·ndots 증폭. 대책: NodeLocal DNSCache(노드 로컬 캐시, 상류는 TCP), single-request-reopen, FQDN·ndots 조정, CoreDNS 수평 확장(autoscaler)."
  ],
  [
   "NodeLocal DNSCache의 구조와 효과는?",
   "각 노드에 DaemonSet 캐시 에이전트를 띄워 링크 로컬 주소(관례상 169.254.20.10)에서 질의를 받는다. 캐시 적중 시 노드를 벗어나지 않고, 미스는 TCP로 CoreDNS에 전달해 conntrack 경합과 kube-proxy DNAT를 피하며 지연·CoreDNS 부하를 줄인다."
  ]
 ],
 "notes": "## 1. 개념\n- CoreDNS는 kube-system의 Deployment로 뜨고 **kube-dns** 서비스(이 클러스터 10.96.0.10)로 노출된다. kubernetes 플러그인이 Service·EndpointSlice를 워치해 메모리에서 레코드를 즉석 생성한다(존 파일 없음). kubelet은 clusterDNS·clusterDomain 설정으로 파드 resolv.conf를 만든다. DNS 프로토콜 자체는 네트워크 노트.\n\n| 질의 | 응답 | 비고 |\n|---|---|---|\n| web.ns.svc.cluster.local A | ClusterIP 1개 | kube-proxy가 분산 |\n| web-hl.ns.svc… A(headless) | 준비된 파드 IP 전부 | 클라이언트가 고름 |\n| web-0.web-hl.ns.svc… A | 그 파드 IP | StatefulSet 안정 ID |\n| _http._tcp.web.ns.svc… SRV | 우선순위 가중치 포트 대상 | 명명된 포트 필요 |\n| a-b-c-d.ns.pod.cluster.local A | a.b.c.d | 존재 확인 안 함 |\n| ClusterIP 역방향 PTR | 서비스 FQDN | in-addr.arpa |\n\n- 이 클러스터 Corefile(읽기만): errors·health·ready·**kubernetes cluster.local in-addr.arpa ip6.arpa {pods insecure; ttl 30}**·prometheus :9153·**forward . /etc/resolv.conf**·cache 30(cluster.local 제외)·loop·reload·loadbalance.\n- dnsPolicy: ClusterFirst(기본, kube-dns+search+ndots:5)·Default(노드 resolv.conf)·ClusterFirstWithHostNet(hostNetwork 파드용)·None(dnsConfig로 직접).\n\n## 2. 실행: 레코드 규칙 확인\n~~~yaml\n# file: dns.yaml\napiVersion: v1\nkind: Service\nmetadata: {name: web-hl}\nspec: {clusterIP: None, selector: {app: web}, ports: [{name: http, port: 80}]}\n---\napiVersion: v1\nkind: Service\nmetadata: {name: web}\nspec: {selector: {app: web}, ports: [{name: http, port: 80}]}\n---\napiVersion: apps/v1\nkind: StatefulSet\nmetadata: {name: web}\nspec:\n  serviceName: web-hl\n  replicas: 2\n  selector: {matchLabels: {app: web}}\n  template:\n    metadata: {labels: {app: web}}\n    spec:\n      terminationGracePeriodSeconds: 0\n      containers:\n      - {name: c, image: python:3.13-slim, imagePullPolicy: IfNotPresent, command: [sleep, \"3600\"], resources: {requests: {cpu: 10m, memory: 16Mi}}}\n---\napiVersion: v1\nkind: Pod\nmetadata: {name: cli}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers:\n  - {name: c, image: nicolaka/netshoot:v0.14, imagePullPolicy: IfNotPresent, command: [sleep, \"3600\"], resources: {requests: {cpu: 10m, memory: 16Mi}}}\n~~~\n\n~~~sh\nkload nicolaka/netshoot:v0.14\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f dns.yaml >/dev/null\nkubectl -n $TID rollout status sts/web --timeout=180s >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/cli --timeout=180s >/dev/null\nkubectl -n $TID exec cli -- cat /etc/resolv.conf\n# → search op-dns.svc.cluster.local svc.cluster.local cluster.local\n# → nameserver 10.96.0.10\n# → options ndots:5\nq() { kubectl -n $TID exec cli -- dig +short \"$@\" | sed 's/\\.$//' | sort; }\nD=$TID.svc.cluster.local; CIP=$(kubectl -n $TID get svc web -o jsonpath='{.spec.clusterIP}')\nfor i in $(seq 30); do [ \"$(q web-hl.$D | wc -l)\" = 2 ] && break; sleep 1; done\n[ \"$(q web.$D)\" = \"$CIP\" ] && echo \"web A = ClusterIP 1개\"\necho \"web-hl A = 파드 IP $(q web-hl.$D | wc -l)개\"                    # → web-hl A = 파드 IP 2개\n[ \"$(q web-0.web-hl.$D)\" = \"$(kubectl -n $TID get pod web-0 -o jsonpath='{.status.podIP}')\" ] && echo \"web-0.web-hl A = web-0 파드 IP\"\nq -t SRV _http._tcp.web.$D               # → 0 100 80 web.op-dns.svc.cluster.local\nq -t SRV _http._tcp.web-hl.$D\n# → 0 50 80 web-0.web-hl.op-dns.svc.cluster.local\n# → 0 50 80 web-1.web-hl.op-dns.svc.cluster.local\nq -x $CIP                             # → web.op-dns.svc.cluster.local\nq 10-0-0-1.$TID.pod.cluster.local   # → 10.0.0.1\nkubectl -n $TID exec cli -- dig nosuch.$D | grep -o 'status: [A-Z]*'   # → status: NXDOMAIN\nkubectl delete ns $TID --wait=false >/dev/null\n~~~\n- 없는 파드 10-0-0-1도 응답: **pods insecure**는 이름을 IP로 기계적으로 푼다(pods verified는 실제 확인, 메모리 비용↑).\n\n## 3. 실행: ndots가 질의를 몇 번 만드나\n- 질의를 기록하는 실습용 CoreDNS(log)를 띄우고, dnsPolicy None으로 ClusterFirst와 같은 search·ndots:5를 준 glibc 클라이언트를 붙인다.\n~~~yaml\n# file: mydns.yaml\napiVersion: v1\nkind: ConfigMap\nmetadata: {name: mydns}\ndata:\n  Corefile: |\n    .:53 {\n        log . \"{type} {name} {rcode}\"\n        template IN A example.com {\n            answer \"{{ .Name }} 60 IN A 10.123.0.7\"\n        }\n        template ANY ANY {\n            rcode NXDOMAIN\n        }\n    }\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata: {name: mydns}\nspec:\n  selector: {matchLabels: {app: mydns}}\n  template:\n    metadata: {labels: {app: mydns}}\n    spec:\n      terminationGracePeriodSeconds: 0\n      containers:\n      - name: coredns\n        image: coredns/coredns:1.14.6\n        imagePullPolicy: IfNotPresent\n        args: [\"-conf\", \"/etc/coredns/Corefile\"]\n        resources: {requests: {cpu: 20m, memory: 32Mi}}\n        volumeMounts: [{name: cfg, mountPath: /etc/coredns}]\n      volumes: [{name: cfg, configMap: {name: mydns}}]\n---\napiVersion: v1\nkind: Service\nmetadata: {name: mydns}\nspec: {selector: {app: mydns}, ports: [{name: dns, port: 53, protocol: UDP}]}\n~~~\n\n~~~sh\nkload coredns/coredns:1.14.6\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f mydns.yaml >/dev/null && kubectl -n $TID rollout status deploy/mydns --timeout=180s >/dev/null\nNS=$(kubectl -n $TID get svc mydns -o jsonpath='{.spec.clusterIP}')\nkubectl -n $TID apply -f - >/dev/null <<EOF\napiVersion: v1\nkind: Pod\nmetadata: {name: cli}\nspec:\n  terminationGracePeriodSeconds: 0\n  dnsPolicy: \"None\"\n  dnsConfig: {nameservers: [\"$NS\"], searches: [$TID.svc.cluster.local, svc.cluster.local, cluster.local], options: [{name: ndots, value: \"5\"}]}\n  containers: [{name: c, image: python:3.13-slim, imagePullPolicy: IfNotPresent, command: [sleep, \"3600\"], resources: {requests: {cpu: 10m, memory: 16Mi}}}]\nEOF\nkubectl -n $TID wait --for=condition=Ready pod/cli --timeout=180s >/dev/null\nlook() { kubectl -n $TID exec cli -- env \"$@\" >/dev/null; }\nlog() { kubectl -n $TID logs deploy/mydns | grep '^\\[INFO\\]' | grep \" $1\\.\" | cut -d' ' -f2- || true; }\nlook python3 -c \"import socket; socket.gethostbyname('a1.example.com')\"\nfor i in $(seq 10); do [ \"$(log a1 | wc -l)\" = 4 ] && break; sleep 1; done; log a1\n# → A a1.example.com.op-dns.svc.cluster.local. NXDOMAIN\n# → A a1.example.com.svc.cluster.local. NXDOMAIN\n# → A a1.example.com.cluster.local. NXDOMAIN\n# → A a1.example.com. NOERROR\nlook python3 -c \"import socket; socket.gethostbyname('a2.example.com.')\"\nlook RES_OPTIONS=ndots:1 python3 -c \"import socket; socket.gethostbyname('a3.example.com')\"\nlook python3 -c \"import socket; socket.getaddrinfo('a4.example.com', 80, type=socket.SOCK_STREAM)\"\nfor i in $(seq 10); do [ \"$(log a4 | wc -l)\" = 8 ] && break; sleep 1; done\necho \"FQDN(끝 점) $(log a2 | wc -l)번, ndots:1 $(log a3 | wc -l)번, getaddrinfo(A+AAAA) $(log a4 | wc -l)번\"\n# → FQDN(끝 점) 1번, ndots:1 1번, getaddrinfo(A+AAAA) 8번\nkubectl delete ns $TID --wait=false >/dev/null\n~~~\n- 외부 이름 하나에 NXDOMAIN 3번이 먼저 나간다. AF_UNSPEC은 도메인마다 A·AAAA를 동시에 보내 8번이 되며, 이 동시 송신이 conntrack 경합(5초 지연)의 조건이다.\n\n## 4. 실무 연결·최신 동향\n- 장애 사례: ① ndots 증폭으로 CoreDNS CPU 포화 ② conntrack 경합으로 간헐 5초 지연 ③ forward 대상이 CoreDNS 자신을 가리켜 loop 플러그인이 종료 ④ CoreDNS 복제본이 한 노드에 몰려 노드 장애 시 DNS 중단(안티어피니티·PDB).\n- **NodeLocal DNSCache**: 노드마다 DaemonSet 캐시가 링크 로컬 주소(관례 169.254.20.10)에서 받아, 적중은 노드 안에서 끝내고 미스만 TCP로 CoreDNS에 보내 conntrack 경합·DNAT를 피한다.\n- 플랫폼 팀 관점: 외부 FQDN 끝 점 표기나 ndots:2 표준화, CoreDNS 메트릭(:9153)으로 질의율·NXDOMAIN 비율 감시. 멀티클러스터 디스커버리는 MCS API(clusterset.local) 계열(상세는 ec-multicluster).\n\n> 기술사 포인트: 레코드 규칙표 → resolv.conf(search·ndots) 동작과 질의 증폭 수치(4번·8번) → Corefile 플러그인 → 장애 메커니즘(conntrack·loop) → NodeLocal DNSCache 대책 순으로 쓰면 원리와 운영이 한 답안에 묶인다.",
 "sum": "CoreDNS의 kubernetes 플러그인은 Service·EndpointSlice를 워치해 svc·headless·SRV·pod·PTR 레코드를 메모리에서 생성하고, kubelet은 ClusterFirst 파드에 search 3개와 ndots:5를 준다. 점이 5개 미만인 외부 이름은 search 확장으로 질의가 4배(A·AAAA면 8배)가 되므로 FQDN·ndots 조정·NodeLocal DNSCache로 대응한다.",
 "essay": {
  "q": "쿠버네티스 서비스 디스커버리에 대하여 다음을 설명하시오. 가. CoreDNS 구조와 레코드 생성 규칙 나. resolv.conf의 search·ndots 동작과 성능 영향 다. 대규모 클러스터 DNS 장애 유형과 개선 방안",
  "intro": "서비스 디스커버리는 DNS로 구현되며, CoreDNS와 kubelet이 만든 resolv.conf가 모든 파드 통신의 첫 단계다.",
  "body": [
   "CoreDNS: kubernetes 플러그인 워치, kube-dns 서비스, Corefile(forward·cache·loop·reload)",
   "레코드: svc A(ClusterIP)·headless A(파드 IP들)·SRV(_포트._프로토콜)·pod A·PTR",
   "search 3개+ndots:5 → 외부 이름 질의 4번, A+AAAA 8번, FQDN·ndots 조정",
   "장애: conntrack 경합 5초 지연·ndots 증폭·loop, 대책: NodeLocal DNSCache·HPA·안티어피니티"
  ],
  "concl": "DNS는 모든 요청의 공통 의존성이므로 캐시 계층화와 질의 패턴 표준화로 장애 반경을 줄이는 것이 플랫폼 설계의 기본이다.",
  "kw": [
   "CoreDNS",
   "kube-dns",
   "headless",
   "SRV",
   "ndots",
   "search",
   "dnsPolicy",
   "conntrack",
   "NodeLocal DNSCache"
  ]
 },
 "rel": [
  "op-services",
  "op-network-model",
  "op-troubleshooting"
 ]
}
);
