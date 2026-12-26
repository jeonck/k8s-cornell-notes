# 쿠버네티스 코넬 노트

**기술사 수준의 깊이**로 쿠버네티스와 CNCF 생태계 54개 주제를 코넬 노트로 정리하고,
**내가 무엇을 알고 무엇을 안다고 착각하는지** 스스로 점검하도록 만든 정적 학습 사이트입니다.

kubectl 사용법이 아니라 어떤 컴포넌트가 어떤 API 객체를 워치하고 조정하는지, 대안과 무엇을 맞바꾸는지, 대규모 운영에서 어디서 장애와 보안 사고가 나는지를 기술사 답안 구조(정의 → 구성·원리 → 비교표 → 실행 예시 → 실무 연결 → 견해)로 썼습니다.
쿠버네티스 단독 기출 회차는 확인하지 못해 회차를 적지 않았고, 컨테이너 오케스트레이션 구성요소와 동작, 서비스 메시, GitOps, 컨테이너·쿠버네티스 보안, 오토스케일링, 멀티클러스터, 플랫폼 엔지니어링처럼 출제 가능한 형태를 바탕으로 했습니다.
같은 시리즈의 [Docker](https://github.com/jeonck/docker-cornell-notes)(네임스페이스·cgroups·OCI·이미지 빌드), [정보보안](https://github.com/jeonck/infosec-cornell-notes)(쿠버네티스 보안 개요·공급망 일반론), [신기술](https://github.com/jeonck/newtech-cornell-notes)(서버리스·GPU 클러스터 동향), [네트워크](https://github.com/jeonck/network-cornell-notes)(VXLAN·BGP·DNS) 노트와 겹치는 내용은 짧게 두었습니다.

- 3개 과목: 아키텍처·API·워크로드 18 · 네트워크·스토리지·보안·운영 18 · 클라우드 네이티브 생태계 18
- 단서 질문 324개, 서술형 답안 연습 54문항, 실행 예시 150개(셸 130 + 계산·시뮬레이션용 파이썬 20)
- 모든 셸 예시는 kind로 만든 3노드 클러스터(Kubernetes v1.37.0, containerd 2.3.4, etcd 3.7.0, Calico v3.31.3, kube-proxy iptables 모드)에서 실제로 실행해 출력을 확인했습니다. watch 스트림과 resourceVersion 충돌, 서버 측 적용 필드 소유권 충돌, 파이널라이저로 멈춘 삭제, CRD CEL 검증, ValidatingAdmissionPolicy·MutatingAdmissionPolicy, FailedScheduling과 pods/binding 직접 호출, etcd 키 구조, iptables KUBE-SVC 체인 추적, EndpointSlice, DNS ndots, NetworkPolicy·AdminNetworkPolicy 집행, PVC 지연 바인딩, etcd에 평문으로 남는 Secret, 서비스어카운트 토큰 클레임과 OIDC 검증, PSA 거부, 사용자 네임스페이스, QoS·OOMKilled·제자리 자원 변경, PDB로 막힌 축출, DRA ResourceSlice 할당, HPA 0 축소, 로컬 Prometheus·OpenTelemetry Collector, 사이드카 트래픽 가로채기, python으로 만든 오퍼레이터·GitOps 조정기·미니 IDP 등
- 이미지가 받을 수 없는 레지스트리에 있는 도구(Argo CD·Istio·Kyverno·Crossplane 등)의 설치나 공유 클러스터를 바꾸는 작업(업그레이드·복구·API 서버 플래그) 예시 18개는 실행하지 않은 예시로 표시했고, 대신 같은 원리를 kubectl·python으로 재현했습니다
- 실습 호스트가 cgroup v1이라 kubelet에 failCgroupV1: false를 주었고, 그래서 파드의 oom_score_adj처럼 일부 값은 일반 클러스터와 다르게 나옵니다(본문에 표시)
- 2024년 이후 사실 중 공식 자료로 확인하지 못한 곳은 "(확인 필요)"로 표시했습니다(11곳)
- 설치·서버·로그인 없음. 학습 기록은 브라우저 localStorage에만 저장. 휴대폰 화면, 다크 모드 지원

## 화면 구성

| 화면 | 하는 일 |
|---|---|
| 홈 | 과목·영역별 주제 타일(숙달도 색), 약점·과신 주제, 오늘 복습할 문항 수, 평균 보정 오차 |
| 코넬 노트 | 왼쪽 단서 질문(눌러서 답 확인 후 모름/애매/기억 채점), 오른쪽 노트(가리기 가능), 아래 내 요약과 모범 요약 |
| 회상 점검 | 예상 정답률 입력 → 노트 없이 회상 → 자기 채점 → 예상과 실제 비교(과신/과소/적정) → 성찰 기록 |
| 답안 연습 | 10분/25분 타이머, 개요·본론·결론 작성, 키워드 커버율 예측과 실제 비교, 모범 답안 구성, 자기평가 |
| 복습·퀴즈 | Leitner 5상자 간격 반복(1·3·7·14·30일), 답 보기 전 확신 판단, 착각 문항 목록 |
| 메타인지 | 보정 그래프, 확신 판단 2×2, 과신·약점·오래 안 본 주제, 영역별 숙달도, 기록 내보내기·가져오기 |

## 메타인지 학습 순환

예측 → 회상 → 채점 → 보정 → 간격 복습 → 답안 연습

## 수록 주제

- **아키텍처·API·워크로드**
  - 아키텍처·컨트롤 플레인: 쿠버네티스 설계 철학과 기출 경향, 컨트롤 플레인 구성요소와 요청 흐름, etcd와 클러스터 상태 저장, 클러스터 구축·업그레이드·버전 정책
  - API 기계장치·확장: API 서버 요청 처리: 인증·인가·어드미션, API 기계장치: GVR·resourceVersion·watch·SSA, 컨트롤러 패턴과 조정 루프, CRD와 오퍼레이터 패턴, API 확장 방식 비교: 웹훅·정책·애그리게이션
  - 노드·런타임: kubelet과 노드 에이전트, CRI와 컨테이너 런타임·RuntimeClass, 노드 압박·축출·종료, 장치 관리: 디바이스 플러그인과 DRA
  - 워크로드·스케줄링: 스케줄러 프레임워크: 필터·스코어·바인딩, 스케줄링 제약: 어피니티·테인트·분산·선점, 파드 모델: 샌드박스·init·사이드카·생명주기, 워크로드 컨트롤러: Deployment·StatefulSet·DaemonSet·Job, 자원 관리: requests·limits·QoS·쿼터
- **네트워크·스토리지·보안·운영**
  - 네트워킹: 쿠버네티스 네트워크 모델과 CNI, Service와 kube-proxy, CoreDNS와 서비스 디스커버리, Ingress와 Gateway API, eBPF 데이터 플레인과 Cilium, NetworkPolicy 심화
  - 스토리지·상태: PV·PVC·StorageClass·CSI, 스테이트풀 워크로드와 데이터 보호, ConfigMap·Secret과 외부 비밀 관리
  - 보안·정책: RBAC·서비스어카운트·토큰, 파드 보안: securityContext·PSA·사용자 네임스페이스, 정책 엔진: VAP·OPA Gatekeeper·Kyverno, 쿠버네티스 공급망 보안, 클러스터 하드닝과 감사, 멀티테넌시 설계
  - 운영·신뢰성: 오토스케일링과 비용 최적화, 클러스터 관측과 트러블슈팅, 가용성·업그레이드·재해 복구
- **클라우드 네이티브 생태계**
  - CNCF 지형·플랫폼 엔지니어링: CNCF 지형도와 프로젝트 성숙도, 플랫폼 엔지니어링과 내부 개발자 플랫폼, Crossplane과 인프라 as API, 기술사 답안으로 정리하는 쿠버네티스
  - 배포·GitOps: Helm 패키지 관리, Kustomize와 매니페스트 관리 전략, GitOps 원칙과 Argo CD·Flux, 점진적 배포: 카나리·블루그린, 클러스터 안 CI/CD와 빌드
  - 관측·메시·보안: Prometheus와 메트릭 파이프라인, OpenTelemetry·로그·트레이싱, 서비스 메시: Istio·Linkerd·앰비언트, 런타임 보안: Falco·Tetragon, 워크로드 아이덴티티와 인증서
  - 멀티클러스터·특수 워크로드: 서버리스·이벤트 구동: Knative·KEDA, Cluster API와 멀티클러스터, AI·ML 워크로드와 쿠버네티스, 배포판·관리형·엣지 쿠버네티스

## 로컬에서 열기

index.html을 브라우저로 바로 열면 됩니다. GitHub Pages(main 브랜치, 루트)로 호스팅할 수 있습니다.
