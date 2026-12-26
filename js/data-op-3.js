/* 쿠버네티스 코넬 노트 데이터 (op3) — 생성 파일 */
window.TOPICS = window.TOPICS || [];
window.TOPICS.push(
{
 "id": "op-storage-model",
 "s": "op",
 "area": "스토리지·상태",
 "title": "PV·PVC·StorageClass·CSI",
 "kw": [
  "PV·PVC 바인딩",
  "StorageClass",
  "WaitForFirstConsumer",
  "접근 모드(RWOP)",
  "회수 정책",
  "CSI 사이드카",
  "VolumeAttributesClass",
  "임시 볼륨"
 ],
 "cues": [
  [
   "PV·PVC·StorageClass의 역할을 나누고, 동적 프로비저닝에서 누가 무엇을 워치하는지 쓰라.",
   "PVC는 개발자의 \"요청\"(크기·접근 모드·클래스), PV는 실제 볼륨을 나타내는 클러스터 범위 객체, StorageClass는 프로비저너·parameters·회수 정책·바인딩 모드를 담은 \"템플릿\"이다. kube-controller-manager의 PV 컨트롤러가 PVC를 워치해 맞는 PV를 찾고 없으면 PVC에 프로비저너 어노테이션을 달며, 외부 프로비저너(CSI external-provisioner 등)가 그 PVC를 워치해 백엔드 볼륨을 만들고 PV를 생성한다. 이어 PV 컨트롤러가 PV.spec.claimRef와 PVC.spec.volumeName을 서로 묶어 Bound로 만든다."
  ],
  [
   "volumeBindingMode의 Immediate와 WaitForFirstConsumer 차이와 WFFC가 필요한 이유는?",
   "Immediate는 PVC가 생기자마자 프로비저닝·바인딩해 파드가 갈 수 없는 존/노드에 볼륨이 생길 수 있다. WaitForFirstConsumer는 그 PVC를 쓰는 파드가 생길 때까지 Pending으로 두고, 스케줄러의 VolumeBinding 플러그인이 노드를 고른 뒤 PVC에 volume.kubernetes.io/selected-node를 달면 프로비저너가 그 노드·존 토폴로지에 맞춰 만든다. 로컬 볼륨·존 단위 디스크에서 \"볼륨은 a존, 파드는 b존\" 불일치를 막는다."
  ],
  [
   "접근 모드 RWO·ROX·RWX·RWOP의 의미와 함정을 쓰라.",
   "① RWO: 한 \"노드\"에서 읽기·쓰기(같은 노드의 여러 파드는 공유 가능) ② ROX: 여러 노드 읽기 전용 ③ RWX: 여러 노드 읽기·쓰기(NFS·CephFS 같은 파일 스토리지 필요) ④ RWOP: 클러스터 전체에서 \"파드 하나\"만(1.29 GA, 스케줄러가 두 번째 파드를 FailedScheduling). 함정은 접근 모드가 마운트 권한 집행이 아니라 매칭·능력 선언이라는 점이다. RWO를 단일 작성자 보장으로 오해하면 같은 노드 두 파드가 동시에 쓰고, 백엔드가 지원하지 않는 모드(local-path의 RWX)는 프로비저닝 실패로 드러난다."
  ],
  [
   "회수 정책 Delete와 Retain의 동작 차이와 Retain PV를 재사용하는 절차는?",
   "Delete는 PVC 삭제 시 PV와 백엔드 볼륨을 함께 지우고, Retain은 PV를 Released로 남겨 데이터를 보존한다(Recycle은 사용 중단). Released PV는 claimRef가 남아 있어 새 PVC와 자동 바인딩되지 않는다. 재사용하려면 ① 데이터 확인·백업 ② spec.claimRef 제거(Available) 또는 새 PVC 이름으로 미리 지정 ③ 새 PVC에 volumeName으로 지정해 바인딩한다. 버릴 때는 reclaimPolicy를 Delete로 바꾸면 프로비저너가 정리한다."
  ],
  [
   "CSI 드라이버의 구성(컨트롤러·노드 플러그인과 사이드카)을 호출 흐름과 함께 쓰라.",
   "컨트롤러 플러그인(Deployment)은 CSI Controller 서비스(CreateVolume·ControllerPublishVolume·CreateSnapshot·ControllerExpandVolume·ControllerModifyVolume)를 구현하고, 사이드카 external-provisioner(PVC → CreateVolume), external-attacher(VolumeAttachment → ControllerPublish), external-resizer(크기·VAC 변경), external-snapshotter가 쿠버네티스 객체를 워치해 gRPC로 호출한다. 노드 플러그인(DaemonSet)은 Node 서비스(NodeStageVolume·NodePublishVolume·NodeExpandVolume)를 구현하고 node-driver-registrar가 kubelet 플러그인 소켓에 등록한다. kubelet은 파드 시작 시 Stage(노드 전역 마운트) → Publish(파드 경로 바인드 마운트)를 호출한다."
  ],
  [
   "VolumeAttributesClass와 임시 볼륨 3종(emptyDir·generic ephemeral·image volume)을 설명하라.",
   "VolumeAttributesClass(1.34 GA, storage.k8s.io/v1)는 IOPS·처리량 같은 \"변경 가능한 성능 속성\"을 담은 클래스로, PVC.spec.volumeAttributesClassName을 바꾸면 external-resizer가 ControllerModifyVolume을 호출한다. VAC 자체의 driverName·parameters는 불변이다. 임시 볼륨: emptyDir는 파드 수명(Memory 매체는 tmpfs로 메모리 한도에 계산), generic ephemeral은 파드마다 PVC <파드>-<볼륨>을 만들고 파드를 소유자로 달아 함께 삭제, image volume(1.36 GA)은 OCI 이미지 내용을 읽기 전용으로 마운트한다."
  ]
 ],
 "notes": "## 1. 정의\n- **요청(PVC)과 공급(PV)을 분리**하고 **StorageClass**(정책 템플릿)와 **CSI**(드라이버 표준)로 잇는 모델. 개발자는 \"64Mi·RWO·standard\"만 선언하고 컨트롤러 사슬이 볼륨을 만들어 묶는다.\n- 실습 클러스터의 standard는 rancher.io/local-path(외부 프로비저너, CSI 아님): 노드 디렉터리를 **hostPath PV + nodeAffinity**로 만든다.\n\n## 2. 구성과 원리: 바인딩 사슬\n~~~text\nPVC ─▶ PV 컨트롤러: 맞는 PV 없음 → 프로비저너 지정 (WFFC면 파드 대기)\n파드 ─▶ 스케줄러 VolumeBinding: 노드 선택 → PVC에 selected-node\n    ─▶ external-provisioner: CreateVolume → PV(토폴로지) → claimRef ⇄ volumeName = Bound\n    ─▶ attach-detach 컨트롤러 → VolumeAttachment → external-attacher\n    ─▶ kubelet: NodeStageVolume(노드 전역) → NodePublishVolume(파드 경로)\n~~~\n\n| 항목 | 선택지 | 핵심 |\n|---|---|---|\n| 접근 모드 | RWO·ROX·RWX·RWOP | RWO는 노드 단위, RWOP(1.29 GA)만 파드 단위 |\n| 회수 정책 | Delete·Retain(Recycle 중단) | 동적 기본 Delete, 중요 데이터는 Retain 클래스 |\n| 바인딩 모드 | Immediate·WaitForFirstConsumer | 존·로컬 디스크는 WFFC + allowedTopologies |\n| 확장 | allowVolumeExpansion | 컨트롤러 + 노드(파일시스템) 확장, 실패 복구 1.34 GA |\n| 성능 속성 | VolumeAttributesClass | 1.34 GA, PVC의 클래스 이름만 바꿔 IOPS 변경 |\n| 임시 | emptyDir·generic ephemeral·CSI 인라인·image | 파드 수명, image volume 1.36 GA |\n\n- CSI: 컨트롤러 플러그인 + 사이드카(**external-provisioner·attacher·resizer·snapshotter**), 노드 플러그인(DaemonSet) + **node-driver-registrar**. 객체 CSIDriver·CSINode(노드별 볼륨 수 한도)·CSIStorageCapacity. in-tree는 CSI 마이그레이션(1.25 GA).\n- HonorPVReclaimPolicy(1.33 GA): PV에 프로비저너 파이널라이저를 달아 PV를 먼저 지워도 백엔드가 Delete대로 정리된다.\n- 확인한 임시 볼륨 성질: image volume은 overlay **ro**, emptyDir Memory는 **tmpfs**, generic ephemeral PVC(파드-볼륨 이름)는 Pod 소유라 함께 삭제. VAC의 parameters 수정은 \"updates to parameters are forbidden\".\n\n## 3. 실행 예시\n공용 도구(source하면 네임스페이스 생성). WFFC 지연 바인딩, 못 하는 접근 모드, 용량 미집행을 본다.\n\n~~~sh\n# file: lib.sh\nkload busybox:1.37-uclibc\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\npod() {  # 이름 PVC 명령\n  kubectl -n $TID apply -f - >/dev/null <<EOF\n{\"apiVersion\":\"v1\",\"kind\":\"Pod\",\"metadata\":{\"name\":\"$1\"},\"spec\":{\"restartPolicy\":\"Never\",\"terminationGracePeriodSeconds\":0,\n \"containers\":[{\"name\":\"c\",\"image\":\"busybox:1.37-uclibc\",\"command\":[\"sh\",\"-c\",\"$3\"],\"resources\":{\"requests\":{\"cpu\":\"10m\",\"memory\":\"16Mi\"}},\"volumeMounts\":[{\"name\":\"d\",\"mountPath\":\"/data\"}]}],\n \"volumes\":[{\"name\":\"d\",\"persistentVolumeClaim\":{\"claimName\":\"$2\"}}]}}\nEOF\n}\nclaim() {  # 이름 접근모드 [클래스 볼륨이름]\n  kubectl -n $TID apply -f - >/dev/null <<EOF\n{\"apiVersion\":\"v1\",\"kind\":\"PersistentVolumeClaim\",\"metadata\":{\"name\":\"$1\"},\"spec\":{\"storageClassName\":\"${3:-standard}\",\"volumeName\":\"${4:-}\",\"accessModes\":[\"$2\"],\"resources\":{\"requests\":{\"storage\":\"32Mi\"}}}}\nEOF\n}\n~~~\n\n~~~sh\nsource lib.sh\nclaim data ReadWriteOnce; claim shared ReadWriteMany; sleep 3\nkubectl -n $TID get pvc data -o jsonpath='{.status.phase}{\"\\n\"}'          # → Pending\nkubectl -n $TID get events --field-selector reason=WaitForFirstConsumer -o jsonpath='{.items[0].message}{\"\\n\"}'\n# → waiting for first consumer to be created before binding\npod w data \"sleep 3600\"; pod x shared \"sleep 3600\"\nkubectl -n $TID wait --for=condition=Ready pod/w --timeout=180s >/dev/null\nPV=$(kubectl -n $TID get pvc data -o jsonpath='{.spec.volumeName}')\nkubectl get pv $PV -o jsonpath='{.spec.hostPath.type} {.spec.persistentVolumeReclaimPolicy}{\"\\n\"}'   # → DirectoryOrCreate Delete\n[ \"$(kubectl get pv $PV -o jsonpath='{.spec.nodeAffinity..values[0]}')\" = \"$(kubectl -n $TID get pod w -o jsonpath='{.spec.nodeName}')\" ] && echo \"PV nodeAffinity = 스케줄러가 고른 노드\"\n# → PV nodeAffinity = 스케줄러가 고른 노드\nkubectl -n $TID exec w -- dd if=/dev/zero of=/data/big bs=1M count=80 2>/dev/null && echo \"32Mi PVC에 80MiB 기록됨\"   # → 32Mi PVC에 80MiB 기록됨\nfor i in $(seq 30); do kubectl -n $TID get events --field-selector reason=ProvisioningFailed -o jsonpath='{.items[*].message}' | grep -q 'NodePath only supports' && echo \"RWX 프로비저닝 실패: NodePath only supports ReadWriteOnce and ReadWriteOncePod\" && break; sleep 1; done\n# → RWX 프로비저닝 실패: NodePath only supports ReadWriteOnce and ReadWriteOncePod\n~~~\n\nRWOP 집행과 Retain PV의 Released → claimRef 제거 → 재바인딩 → 폐기(Delete로 바꾸면 디렉터리까지 정리, trap이 보장).\n\n~~~sh\nsource lib.sh\nrelease() { for pv in $(kubectl get pv -o json | jq -r --arg sc \"$TID-retain\" '.items[]|select(.spec.storageClassName==$sc)|.metadata.name'); do kubectl patch pv $pv -p '{\"spec\":{\"persistentVolumeReclaimPolicy\":\"Delete\"}}' >/dev/null; done; }\ntrap release EXIT\necho \"{\\\"apiVersion\\\":\\\"storage.k8s.io/v1\\\",\\\"kind\\\":\\\"StorageClass\\\",\\\"metadata\\\":{\\\"name\\\":\\\"$TID-retain\\\"},\\\"provisioner\\\":\\\"rancher.io/local-path\\\",\\\"reclaimPolicy\\\":\\\"Retain\\\",\\\"volumeBindingMode\\\":\\\"WaitForFirstConsumer\\\"}\" | kubectl apply -f - >/dev/null\nclaim solo ReadWriteOncePod; pod a solo \"sleep 3600\"; kubectl -n $TID wait --for=condition=Ready pod/a --timeout=180s >/dev/null; pod b solo \"sleep 3600\"\nfor i in $(seq 30); do kubectl -n $TID get events --field-selector involvedObject.name=b,reason=FailedScheduling -o jsonpath='{.items[*].message}' | grep -q 'ReadWriteOncePod access mode already in-use' && echo \"b: ReadWriteOncePod access mode already in-use by another pod\" && break; sleep 1; done\n# → b: ReadWriteOncePod access mode already in-use by another pod\nclaim keep ReadWriteOnce $TID-retain; pod w keep \"echo v1 > /data/f\"\nkubectl -n $TID wait --for=jsonpath='{.status.phase}'=Succeeded pod/w --timeout=180s >/dev/null\nPV=$(kubectl -n $TID get pvc keep -o jsonpath='{.spec.volumeName}')\nkubectl -n $TID delete pod/w pvc/keep --wait=true >/dev/null\nkubectl wait --for=jsonpath='{.status.phase}'=Released pv/$PV --timeout=60s >/dev/null\nkubectl get pv $PV -o jsonpath='{.status.phase} claimRef={.spec.claimRef.name}{\"\\n\"}'     # → Released claimRef=keep\nkubectl patch pv $PV --type=json -p '[{\"op\":\"remove\",\"path\":\"/spec/claimRef\"}]' >/dev/null\nclaim again ReadWriteOnce $TID-retain $PV\nkubectl -n $TID wait --for=jsonpath='{.status.phase}'=Bound pvc/again --timeout=60s >/dev/null && echo \"again → 같은 PV에 Bound\"   # → again → 같은 PV에 Bound\npod r again \"cat /data/f\"; kubectl -n $TID wait --for=jsonpath='{.status.phase}'=Succeeded pod/r --timeout=180s >/dev/null\nkubectl -n $TID logs r                                                       # → v1\nkubectl -n $TID delete pod/r pvc/again --wait=true >/dev/null; release\nkubectl wait --for=delete pv/$PV --timeout=90s >/dev/null && echo \"Delete로 바꾸자 PV·디렉터리 정리\"   # → Delete로 바꾸자 PV·디렉터리 정리\n~~~\n\n## 4. 실무 연결·최신 동향\n- 노드 장애와 RWO: 이전 노드의 VolumeAttachment가 남아 **Multi-Attach error**. 삭제가 6분간 끝나지 않고 노드가 비정상이면 강제 분리, 확실히 꺼진 노드는 node.kubernetes.io/out-of-service 테인트(1.28 GA)로 즉시 분리.\n- 용량은 드라이버 책임: hostPath 기반 local-path는 크기를 집행하지 않는다(위 실행). 운영은 쿼터가 되는 CSI + ResourceQuota(requests.storage, 클래스별). allowVolumeExpansion 없는 클래스의 PVC 확장은 \"must support resize\"로 거부.\n- 기본 StorageClass가 둘이면 최신 것이 쓰이고, 기본이 없을 때 만든 PVC는 나중에 소급 지정(1.28 GA).\n- v1.37: VAC·ImageVolume·SELinuxMount(1.37) GA. 플랫폼 팀은 \"성능 등급 = VAC, 보존 등급 = 회수 정책별 StorageClass\"로 카탈로그화한다.\n\n> 기술사 포인트: \"요청-공급 분리 → 바인딩 사슬(누가 무엇을 워치) → 접근·회수·바인딩 모드 비교표 → CSI 사이드카 구조도 → 장애(Multi-Attach·존 불일치·용량)\" 순으로 쓰고, WFFC와 RWOP를 \"스케줄러가 스토리지를 아는 이유\"로 묶어 견해를 낸다.",
 "sum": "PVC(요청)와 PV(공급)를 분리하고 StorageClass가 프로비저너·회수 정책·바인딩 모드를 정하며, PV 컨트롤러·외부 프로비저너·스케줄러·kubelet이 워치 사슬로 볼륨을 만들고 붙인다. WaitForFirstConsumer와 RWOP는 스케줄러가 토폴로지와 단일 작성자를 집행하게 하고, CSI는 컨트롤러·노드 플러그인과 사이드카로 백엔드를 표준화한다. VolumeAttributesClass(1.34 GA)·image volume(1.36 GA)이 최근 추가됐고, 용량 집행·노드 장애 분리는 드라이버와 운영 절차의 몫이다.",
 "essay": {
  "q": "쿠버네티스 영속 스토리지에 대하여 다음을 설명하시오. 가. PV·PVC·StorageClass 동적 프로비저닝의 바인딩 과정(관련 컨트롤러 포함) 나. 접근 모드·회수 정책·볼륨 바인딩 모드 비교 다. CSI 드라이버 구조와 운영 시 장애 대응 방안",
  "intro": "컨테이너는 휘발성이므로 상태는 PVC라는 선언적 요청으로 분리되고, 컨트롤러 사슬과 CSI 표준이 이를 실제 볼륨으로 수렴시킨다.",
  "body": [
   "바인딩 과정: PVC 생성 → PV 컨트롤러 매칭/프로비저너 지정 → (WFFC) 스케줄러 VolumeBinding이 selected-node → external-provisioner CreateVolume·PV 생성 → claimRef·volumeName 상호 바인딩 → attach(VolumeAttachment) → kubelet Stage·Publish",
   "비교: RWO(노드)·ROX·RWX(파일 스토리지)·RWOP(파드, 1.29 GA), Delete·Retain(Released 재사용 절차), Immediate·WaitForFirstConsumer(존 불일치 방지), 확장·VolumeAttributesClass(1.34 GA)",
   "CSI 구조: Controller·Node·Identity 서비스, 사이드카(provisioner·attacher·resizer·snapshotter·node-driver-registrar), CSIDriver·CSINode·CSIStorageCapacity, in-tree 마이그레이션",
   "장애 대응: Multi-Attach(6분 강제 분리·out-of-service 테인트), 용량 미집행 드라이버, 기본 StorageClass 변경, HonorPVReclaimPolicy로 백엔드 누수 방지, 스토리지 쿼터"
  ],
  "concl": "스토리지는 \"드라이버를 고르는 일\"이 아니라 보존 등급·성능 등급·토폴로지를 StorageClass·VAC 카탈로그로 상품화하고 장애 절차를 표준화하는 플랫폼 설계 문제다.",
  "kw": [
   "PersistentVolumeClaim",
   "StorageClass",
   "WaitForFirstConsumer",
   "ReadWriteOncePod",
   "Retain",
   "external-provisioner",
   "VolumeAttachment",
   "VolumeAttributesClass",
   "Multi-Attach"
  ]
 },
 "rel": [
  "op-stateful-data",
  "ar-scheduler",
  "ar-workloads"
 ]
},
{
 "id": "op-stateful-data",
 "s": "op",
 "area": "스토리지·상태",
 "title": "스테이트풀 워크로드와 데이터 보호",
 "kw": [
  "StatefulSet",
  "volumeClaimTemplates",
  "persistentVolumeClaimRetentionPolicy",
  "데이터베이스 오퍼레이터",
  "VolumeSnapshot",
  "Velero",
  "RPO·RTO",
  "3-2-1 백업"
 ],
 "cues": [
  [
   "StatefulSet이 Deployment와 달리 보장하는 세 가지와 PVC 이름 규칙은?",
   "① 안정적인 네트워크 ID: 헤드리스 서비스와 함께 파드 이름 <sts>-<서수>와 DNS <파드>.<서비스>가 재생성 후에도 같다 ② 안정적인 스토리지: volumeClaimTemplates로 서수마다 PVC <템플릿>-<sts>-<서수>를 만들고, 파드가 다시 생겨도 같은 PVC에 붙는다 ③ 순서: OrderedReady면 0부터 순서대로 생성·역순 종료(Parallel은 동시). Deployment 파드는 무작위 이름이고 PVC를 공유하거나 매번 새로 써야 한다."
  ],
  [
   "persistentVolumeClaimRetentionPolicy의 whenScaled·whenDeleted 동작과 구현 방식(ownerReferences)을 쓰라.",
   "1.32 GA. 기본은 둘 다 Retain으로 PVC를 남긴다. whenDeleted: Delete면 StatefulSet 컨트롤러가 모든 템플릿 PVC에 StatefulSet ownerReference를 달아 StatefulSet 삭제 후 GC가 지운다. whenScaled: Delete면 축소로 \"사형 선고된(condemned)\" 서수의 PVC에만 그 파드를 소유자로 달고 파드를 지워, 파드가 언마운트를 끝낸 뒤 GC가 PVC를 지운다. 노드 장애로 파드가 다시 만들어지는 경우에는 어느 정책이든 PVC를 지우지 않는다."
  ],
  [
   "데이터베이스를 쿠버네티스에 올릴지 판단하는 기준과 오퍼레이터의 역할은?",
   "판단 기준: ① 팀의 DB 운영 역량과 SLO ② 스토리지 성능·지연(로컬 NVMe vs 네트워크 디스크) ③ 장애 시 페일오버·백업·PITR 자동화 가능성 ④ 관리형 DBaaS 대비 비용·이식성. StatefulSet은 ID와 볼륨만 보장하고 복제·승격·백업은 모른다. 오퍼레이터(CloudNativePG·Strimzi·Vitess 등)는 CRD로 \"클러스터\"를 선언받아 프라이머리 선출·스위치오버·WAL 아카이브·백업·롤링 업그레이드를 조정 루프로 수행한다. CloudNativePG는 StatefulSet 없이 파드·PVC를 직접 관리한다."
  ],
  [
   "볼륨 스냅샷 API의 구성 객체와 복원 방법, 한계를 쓰라.",
   "VolumeSnapshotClass(드라이버·deletionPolicy), VolumeSnapshot(사용자 요청, 네임스페이스), VolumeSnapshotContent(실제 스냅샷, 클러스터 범위)로 PV/PVC/StorageClass와 같은 구조다. 코어 API가 아니라 CRD + snapshot-controller + CSI external-snapshotter로 배포판이 설치해야 한다(1.20 GA). 복원은 새 PVC의 dataSource(또는 dataSourceRef)에 VolumeSnapshot을 지정한다. 한계: 기본은 크래시 일관성이며, 같은 스토리지 안에 남으면 스토리지 장애·랜섬웨어에는 백업이 아니다."
  ],
  [
   "etcd 백업과 Velero 백업은 무엇이 다른가?",
   "etcd 스냅샷은 클러스터 \"객체 상태\"(디플로이먼트·시크릿·PVC 객체 등)만 담고 PV 안의 데이터는 없다. 복구하면 전체 클러스터가 그 시점으로 돌아가므로 네임스페이스 단위 복구·다른 클러스터 이전에는 부적합하다. Velero는 API로 객체를 네임스페이스·레이블 단위로 내보내 오브젝트 스토리지에 저장하고, PV 데이터는 CSI 스냅샷(데이터 이동 포함) 또는 파일 시스템 백업으로 함께 보호하며, 다른 클러스터에 복원(마이그레이션·DR)할 수 있다."
  ],
  [
   "RPO와 RTO를 정의하고 쿠버네티스 데이터 보호 전략별로 비교하라.",
   "RPO는 허용 가능한 데이터 손실 시간(마지막 복구 지점까지 거리), RTO는 서비스 복구까지 허용 시간이다. 일 1회 덤프는 RPO ≤ 24시간·RTO는 복원량/처리량에 비례, 주기 스냅샷은 RPO = 주기·RTO 짧음(같은 스토리지 의존), 연속 WAL 아카이브 + 베이스 백업은 RPO 수 분·PITR 가능, 동기 복제 스탠바이는 RPO≈0·RTO 수 분이지만 지연·비용이 크다. 실무는 복제(가용성)와 오프사이트 백업(복구성)을 함께 쓰고 복원 리허설로 RTO를 실측한다."
  ]
 ],
 "notes": "## 1. 정의\n- **안정 ID·안정 스토리지·순서**가 필요한 앱(DB·브로커·합의 시스템). StatefulSet + PVC는 \"같은 이름의 파드가 같은 볼륨에 다시 붙는 것\"까지만 보장하고, **복제·승격·백업은 오퍼레이터·백업 도구의 몫**이다.\n\n## 2. StatefulSet + PVC 생명주기\n~~~text\nStatefulSet db (serviceName: db, 헤드리스)\n ├─ db-0 ──▶ PVC data-db-0 ──▶ PV (노드/존 고정 가능)\n └─ db-1 ──▶ PVC data-db-1 ──▶ PV        DNS: db-1.db.<ns>.svc.cluster.local\n~~~\n\n| 사건 | Retain(기본) | whenScaled/whenDeleted: Delete |\n|---|---|---|\n| 축소(2→1) | data-db-1 유지, 확대 시 재연결 | 축소된 서수 PVC만 삭제(파드를 소유자로) |\n| StatefulSet 삭제 | 모든 PVC 유지 | 모든 PVC 삭제(StatefulSet을 소유자로) |\n| 파드 삭제·노드 장애 재생성 | 같은 PVC 재사용 | 같은 PVC 재사용(정책 미적용) |\n\n- 노드가 응답 없으면 파드는 Terminating에 멈추고 같은 이름의 대체 파드는 생기지 않는다(ID 최대 1개). 확실히 꺼졌으면 out-of-service 테인트로 정리. maxUnavailable 롤링은 1.35 베타(켜짐).\n\n## 3. DB를 쿠버네티스에 올릴 때\n| 선택 | 장점 | 비용·위험 |\n|---|---|---|\n| 관리형 DBaaS | 백업·HA·패치 위임 | 종속, 클러스터 밖 네트워크·비용 |\n| StatefulSet 직접 | 단순, 이식성 | 페일오버·백업·업그레이드를 사람이 함 |\n| 오퍼레이터(CloudNativePG·Strimzi·Vitess) | 선언적 HA·백업·PITR·롤링 | 오퍼레이터 자체 운영·버전 관리 |\n- CloudNativePG는 StatefulSet 없이 파드·PVC를 직접 조정한다(CNCF 랜드스케이프: 2025-01 샌드박스 → 2026-11 인큐베이팅).\n\n## 4. 스냅샷·백업·DR\n- 스냅샷 API(1.20 GA): VolumeSnapshotClass·VolumeSnapshot·VolumeSnapshotContent는 **CRD + snapshot-controller**로 배포판이 설치(이 클러스터엔 없음). 복원은 PVC dataSource. 기본 크래시 일관성 → DB는 체크포인트·fsfreeze 훅.\n- etcd 스냅샷 = 객체만. **Velero**(CNCF 랜드스케이프 2026-03 샌드박스)는 객체 + PV(CSI 스냅샷·파일 시스템 백업)를 오브젝트 스토리지로 내보내 다른 클러스터에 복원. 3-2-1과 복원 리허설이 핵심.\n\n## 5. 실행 예시\n~~~yaml\n# file: sts.yaml\napiVersion: v1\nkind: Service\nmetadata: {name: db}\nspec: {clusterIP: None, selector: {app: db}, ports: [{port: 80}]}\n---\napiVersion: apps/v1\nkind: StatefulSet\nmetadata: {name: db}\nspec:\n  serviceName: db\n  replicas: 2\n  podManagementPolicy: Parallel\n  selector: {matchLabels: {app: db}}\n  template:\n    metadata: {labels: {app: db}}\n    spec:\n      terminationGracePeriodSeconds: 0\n      containers:\n      - {name: c, image: busybox:1.37-uclibc, imagePullPolicy: IfNotPresent, command: [sh, -c, \"[ -f /data/id ] || cat /proc/sys/kernel/random/uuid > /data/id; sleep 3600\"], resources: {requests: {cpu: 10m, memory: 16Mi}}, volumeMounts: [{name: data, mountPath: /data}]}\n  volumeClaimTemplates:\n  - metadata: {name: data}\n    spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 32Mi}}}\n~~~\n\nRetain 기본값: 축소해도 PVC가 남고, 확대·파드 재생성 시 같은 데이터에 재연결.\n\n~~~sh\nkload busybox:1.37-uclibc\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nready() { kubectl -n $TID wait --for=jsonpath='{.status.readyReplicas}'=$1 sts/db --timeout=240s >/dev/null; }\nkubectl -n $TID apply -f sts.yaml >/dev/null; ready 2\nkubectl -n $TID get sts db -o jsonpath='{.spec.persistentVolumeClaimRetentionPolicy}{\"\\n\"}'   # → {\"whenDeleted\":\"Retain\",\"whenScaled\":\"Retain\"}\nid1=$(kubectl -n $TID exec db-1 -- cat /data/id)\nkubectl -n $TID scale sts db --replicas=1 >/dev/null; kubectl -n $TID wait --for=delete pod/db-1 --timeout=120s >/dev/null\necho \"replicas=1, PVC $(kubectl -n $TID get pvc -o name | wc -l)개\"            # → replicas=1, PVC 2개\nkubectl -n $TID scale sts db --replicas=2 >/dev/null; ready 2\n[ \"$(kubectl -n $TID exec db-1 -- cat /data/id)\" = \"$id1\" ] && echo \"db-1 → data-db-1 재연결, 같은 데이터\"   # → db-1 → data-db-1 재연결, 같은 데이터\nuid0=$(kubectl -n $TID get pod db-0 -o jsonpath='{.metadata.uid}'); id0=$(kubectl -n $TID exec db-0 -- cat /data/id)\nkubectl -n $TID delete pod db-0 --wait=true >/dev/null\nkubectl -n $TID wait --for=create pod/db-0 --timeout=60s >/dev/null; kubectl -n $TID wait --for=condition=Ready pod/db-0 --timeout=180s >/dev/null\n[ \"$(kubectl -n $TID get pod db-0 -o jsonpath='{.metadata.uid}')\" != \"$uid0\" ] && [ \"$(kubectl -n $TID exec db-0 -- cat /data/id)\" = \"$id0\" ] && echo \"db-0 새 파드(UID 변경), 같은 이름·데이터\"\n# → db-0 새 파드(UID 변경), 같은 이름·데이터\n~~~\n\nDelete 정책: ownerReferences로 GC가 PVC를 지운다.\n\n~~~sh\nkload busybox:1.37-uclibc\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f sts.yaml >/dev/null\nkubectl -n $TID patch sts db -p '{\"spec\":{\"persistentVolumeClaimRetentionPolicy\":{\"whenScaled\":\"Delete\",\"whenDeleted\":\"Delete\"}}}' >/dev/null\nkubectl -n $TID wait --for=jsonpath='{.status.readyReplicas}'=2 sts/db --timeout=240s >/dev/null\nfor i in $(seq 30); do n=$(kubectl -n $TID get pvc -o json | jq '[.items[].metadata.ownerReferences[]? | select(.kind==\"StatefulSet\")] | length'); [ \"$n\" = 2 ] && break; sleep 1; done\necho \"StatefulSet 소유 PVC: $n\"                                              # → StatefulSet 소유 PVC: 2\nkubectl -n $TID scale sts db --replicas=1 >/dev/null\nkubectl -n $TID wait --for=delete pvc/data-db-1 --timeout=120s >/dev/null && echo \"축소 → data-db-1 삭제\"   # → 축소 → data-db-1 삭제\nkubectl -n $TID delete sts db --wait=true >/dev/null\nkubectl -n $TID wait --for=delete pvc/data-db-0 --timeout=120s >/dev/null && echo \"삭제 → data-db-0 삭제\"   # → 삭제 → data-db-0 삭제\n~~~\n\n파일 수준 백업·복원(Velero 파일 시스템 백업의 원리).\n\n~~~sh\nkload busybox:1.37-uclibc\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nup() { sed 's/replicas: 2/replicas: 1/' sts.yaml | kubectl -n $TID apply -f - >/dev/null; kubectl -n $TID wait --for=jsonpath='{.status.readyReplicas}'=1 sts/db --timeout=240s >/dev/null; }\nup; kubectl -n $TID exec db-0 -- sh -c 'seq 1 500 | sed \"s/^/order-/\" > /data/orders.csv'\nsum=$(kubectl -n $TID exec db-0 -- md5sum /data/orders.csv | cut -d' ' -f1)\nkubectl -n $TID exec db-0 -- tar cf - -C /data orders.csv > backup.tar\nkubectl -n $TID delete sts db --wait=true >/dev/null; kubectl -n $TID delete pvc data-db-0 --wait=true >/dev/null   # 재해: 볼륨 상실\nup; kubectl -n $TID exec db-0 -- ls /data/orders.csv >/dev/null 2>&1 || echo \"새 PV: orders.csv 없음\"   # → 새 PV: orders.csv 없음\nkubectl -n $TID exec -i db-0 -- tar xf - -C /data < backup.tar\n[ \"$(kubectl -n $TID exec db-0 -- md5sum /data/orders.csv | cut -d' ' -f1)\" = \"$sum\" ] && echo \"복원 후 체크섬 일치\"   # → 복원 후 체크섬 일치\necho \"snapshot.storage.k8s.io 리소스 $(kubectl api-resources --api-group=snapshot.storage.k8s.io -o name | wc -l)개\"   # → snapshot.storage.k8s.io 리소스 0개\n~~~\n\n~~~python\n# 가상의 예: 200GiB DB. 최악 RPO = 주기, RTO = 탐지 + 복원(용량÷처리량) + 재생\nsize_gib = 200\nplans = [  # 이름, 주기(분), 처리량 MiB/s(None=스냅샷 5분, 0=복원 없음), 재생(분), 탐지(분)\n    ('일 1회 논리 덤프', 1440, 100, 60, 15),\n    ('6시간 주기 CSI 스냅샷', 360, None, 10, 15),\n    ('연속 WAL 아카이브+베이스 백업', 5, 200, 30, 15),\n    ('동기 복제 스탠바이 페일오버', 0, 0, 1, 1),\n]\nfor name, interval, tput, replay, detect in plans:\n    restore = 0 if tput == 0 else 5 if tput is None else round(size_gib * 1024 / tput / 60)\n    print(f'{name}: RPO ≤ {interval}분, RTO ≈ {detect + restore + replay}분')\n# → 일 1회 논리 덤프: RPO ≤ 1440분, RTO ≈ 109분\n# → 6시간 주기 CSI 스냅샷: RPO ≤ 360분, RTO ≈ 30분\n# → 연속 WAL 아카이브+베이스 백업: RPO ≤ 5분, RTO ≈ 62분\n# → 동기 복제 스탠바이 페일오버: RPO ≤ 0분, RTO ≈ 2분\n~~~\n\n## 6. 실무 연결·최신 동향\n- 로컬 PV(local-path·NVMe)는 노드와 함께 데이터를 잃는다 → 앱 수준 복제가 전제. 축소 후 남은 Retain PVC는 비용 누수 → PersistentVolumeClaimUnusedSinceTime(1.37 베타)으로 미사용 시각 추적.\n- 플랫폼 팀: \"DB = 오퍼레이터 + 오프사이트 백업 + 분기별 복원 리허설\"을 골든 패스로, StatefulSet 직접 운영은 재생성 가능한 상태에 한정.\n\n> 기술사 포인트: StatefulSet 보장(ID·스토리지·순서)과 보장하지 않는 것(복제·백업)을 먼저 선 긋고, 보존 정책 표 → 오퍼레이터 판단 → 스냅샷·Velero·etcd 백업 비교 → RPO·RTO 수치 예시로 견해를 낸다.",
 "sum": "StatefulSet은 서수 이름·헤드리스 DNS·volumeClaimTemplates로 같은 파드가 같은 PVC에 다시 붙게 보장하고, persistentVolumeClaimRetentionPolicy(1.32 GA)는 ownerReferences로 축소·삭제 시 PVC 보존 여부를 정한다. 복제·페일오버·백업은 오퍼레이터(CloudNativePG 등)와 스냅샷 API·Velero가 맡으며, etcd 백업은 객체만 담고 PV 데이터는 없다. 전략은 RPO·RTO 목표로 고르고 복원 리허설로 검증한다.",
 "essay": {
  "q": "쿠버네티스에서 데이터베이스 같은 스테이트풀 워크로드를 운영하려고 한다. 가. StatefulSet과 PVC 생명주기(보존 정책 포함)를 설명하시오. 나. StatefulSet 직접 운영·오퍼레이터·관리형 DB를 비교하시오. 다. RPO·RTO 관점의 백업·재해 복구 체계를 제시하시오.",
  "intro": "StatefulSet은 ID와 볼륨의 연속성만 보장하므로, 데이터 보호는 오퍼레이터·스냅샷·오프사이트 백업을 겹쳐 RPO·RTO 목표로 설계해야 한다.",
  "body": [
   "StatefulSet 보장: 서수 이름·헤드리스 DNS·volumeClaimTemplates(data-db-0)·OrderedReady/Parallel, persistentVolumeClaimRetentionPolicy whenScaled·whenDeleted(Retain 기본, Delete는 ownerReferences로 GC), 노드 장애 시 동작",
   "운영 방식 비교: 직접 운영(수동 페일오버) vs 오퍼레이터(CloudNativePG: 프라이머리 선출·WAL 아카이브·PITR) vs 관리형 DBaaS, 스토리지 성능·팀 역량 기준",
   "보호 계층: 동기·비동기 복제(가용성), VolumeSnapshot(CRD + snapshot-controller, 크래시 일관성), Velero(객체+PV, 클러스터 간 복원), etcd 스냅샷(객체만)",
   "RPO·RTO 설계: 백업 주기·WAL 연속 아카이브·복원 처리량 계산, 3-2-1, 복원 리허설과 런북"
  ],
  "concl": "스테이트풀 운영의 성패는 배포가 아니라 복원에 있으므로, 플랫폼은 오퍼레이터와 백업을 골든 패스로 제공하고 복원 시간을 정기적으로 실측해야 한다.",
  "kw": [
   "StatefulSet",
   "volumeClaimTemplates",
   "persistentVolumeClaimRetentionPolicy",
   "ownerReferences",
   "오퍼레이터",
   "VolumeSnapshot",
   "Velero",
   "RPO",
   "RTO"
  ]
 },
 "rel": [
  "op-storage-model",
  "ar-workloads",
  "op-reliability"
 ]
},
{
 "id": "op-config-secrets",
 "s": "op",
 "area": "스토리지·상태",
 "title": "ConfigMap·Secret과 외부 비밀 관리",
 "kw": [
  "ConfigMap·Secret 주입",
  "projected volume",
  "갱신 전파(..data 심볼릭 링크)",
  "immutable",
  "EncryptionConfiguration",
  "KMS v2",
  "External Secrets Operator",
  "SOPS·Sealed Secrets"
 ],
 "cues": [
  [
   "ConfigMap을 env·볼륨·subPath로 주입했을 때 갱신 전파 차이와 그 이유는?",
   "env(valueFrom·envFrom)는 컨테이너 시작 시 값을 복사하므로 파드를 다시 만들어야 바뀐다. 볼륨은 kubelet이 동기화 주기마다 새 내용을 타임스탬프 디렉터리에 쓰고 ..data 심볼릭 링크를 원자적으로 바꿔 전파한다(지연 = kubelet 동기화 주기 + 캐시 전파 지연, 기본 watch 방식). subPath는 파일을 바인드 마운트로 고정하므로 갱신을 받지 못한다. 앱은 파일 변경 감시(inotify) 또는 롤링 재시작(체크섬 어노테이션)으로 반영해야 한다."
  ],
  [
   "\"Secret은 base64일 뿐\"이라는 말의 의미와 실제 위험 경로 3가지를 쓰라.",
   "data 필드의 base64는 바이너리를 담기 위한 인코딩이지 암호화가 아니다. 위험 경로: ① 저장 시 암호화가 없으면 etcd(와 그 백업·스냅샷)에 평문이 남는다 ② RBAC에서 secrets get·list·watch는 곧 열람이며, 네임스페이스에 파드를 만들 수 있으면 그 네임스페이스의 어떤 Secret이든 마운트해 읽을 수 있다 ③ env로 주입하면 프로세스 환경·크래시 덤프·로그로 새기 쉽다. 노드에서는 Secret 볼륨이 tmpfs라 디스크에 쓰이지 않는다는 점은 장점이다."
  ],
  [
   "저장 시 암호화(EncryptionConfiguration)의 동작과 공급자 종류, 적용 후 해야 할 일을 쓰라.",
   "API 서버 --encryption-provider-config 파일에서 리소스별 providers 목록을 정하며, 첫 번째 공급자로 쓰기 암호화하고 목록 전체로 읽기 복호화를 시도한다. 공급자: identity(평문, 기본), aescbc·aesgcm·secretbox(로컬 키), kms v2(봉투 암호화). 저장 값은 k8s:enc:<공급자>:v1:<키 이름>: 접두어를 갖는다. 설정은 새로 쓰는 객체에만 적용되므로 기존 Secret은 kubectl get secrets -A -o json 파이프 kubectl replace 또는 StorageVersionMigration으로 다시 써야 하고, 키 교체도 같은 절차를 따른다."
  ],
  [
   "KMS v1과 v2의 차이를 봉투 암호화 관점에서 설명하라.",
   "둘 다 DEK(데이터 키)로 객체를 AES-GCM 암호화하고 DEK를 외부 KMS의 KEK로 감싸는 봉투 암호화다. v1(1.28 사용 중단, 1.29부터 기본 비활성)은 쓰기마다 DEK를 만들어 KMS 호출이 많아 느리다. v2(1.29 GA)는 KEK로 감싼 비밀 시드에서 키 유도 함수로 쓰기마다 일회용 DEK를 만들어 KMS 호출 없이 암호화하고, KEK 교체 시 시드도 바뀐다. 상태 확인·키 ID 관측이 가능해 대규모 클러스터에 적합하다."
  ],
  [
   "External Secrets Operator와 Secrets Store CSI Driver를 비교하라.",
   "ESO(CNCF 샌드박스)는 SecretStore·ClusterSecretStore와 ExternalSecret CR을 조정해 AWS Secrets Manager·Vault 등의 값을 주기적으로 읽어 쿠버네티스 Secret으로 동기화한다(기존 앱 그대로, 대신 etcd에 사본이 생기므로 저장 시 암호화 필요). Secrets Store CSI Driver(kubernetes-sigs)는 CSI 인라인 볼륨으로 파드 시작 시 외부 저장소에서 파일로 직접 마운트해 Secret 객체를 만들지 않을 수 있지만(선택적 동기화 기능 있음), 드라이버·프로바이더 DaemonSet 운영과 파드 시작 의존성이 생긴다."
  ],
  [
   "GitOps에서 비밀을 다루는 SOPS와 Sealed Secrets의 원리와 차이는?",
   "SOPS(CNCF 샌드박스)는 YAML의 값만 age·PGP·클라우드 KMS 키로 암호화해 저장소에 커밋하고, Flux 등 배포 도구나 CI가 복호화해 적용한다(키 관리는 KMS에 위임, 여러 수신자 가능). Sealed Secrets는 클러스터 컨트롤러의 공개키로 kubeseal이 SealedSecret을 만들고, 컨트롤러만 개인키로 풀어 Secret을 만든다(클러스터 종속, 개인키 백업이 DR 핵심). 둘 다 결국 클러스터 안 Secret을 만들므로 etcd 암호화·RBAC는 여전히 필요하다."
  ]
 ],
 "notes": "## 1. 정의\n- **ConfigMap**은 비밀이 아닌 설정, **Secret**은 민감 값(타입: Opaque·kubernetes.io/tls·dockerconfigjson·basic-auth 등, 객체당 1MiB)을 파드와 분리해 저장하는 API 객체다. 둘 다 etcd에 저장되고 kubelet이 파드에 주입한다. Secret이 다른 점은 RBAC 분리, 노드에서 tmpfs 마운트, 저장 시 암호화 대상이라는 것뿐이다.\n\n## 2. 주입 방식과 갱신 전파\n| 방식 | 갱신 반영 | 특징 |\n|---|---|---|\n| env·envFrom | 안 됨(재시작 필요) | 시작 시 복사, 로그·덤프 유출 위험 |\n| 볼륨(configMap·secret) | 됨(동기화 주기 + 캐시 지연) | ..data 심볼릭 링크 원자 교체, Secret은 tmpfs |\n| projected | 됨 | configMap·secret·downwardAPI·serviceAccountToken(audience·만료)·clusterTrustBundle을 한 디렉터리로 |\n| subPath 마운트 | 안 됨 | 파일 바인드 고정 — 흔한 함정 |\n| env fileKeyRef(EnvFiles) | 시작 시 | emptyDir 파일에서 env 읽기, 1.34 알파 → 1.35 베타(이 클러스터 켜짐) |\n- **immutable: true**(1.21 GA): 데이터 변경을 거부하고 kubelet이 워치를 끊어 API 서버 부하를 줄인다. 되돌릴 수 없어 이름에 버전·해시를 붙여 새로 만든다(Kustomize configMapGenerator 방식).\n\n## 3. 저장 시 암호화\n~~~text\n쓰기: kube-apiserver ─(첫 번째 provider)─▶ etcd 값 = \"k8s:enc:kms:v2:<이름>:\" + 암호문\n읽기: 접두어로 provider 선택 → 복호화 (identity면 접두어 없이 protobuf \"k8s\\0...\")\nKMS v2: 시드(KEK로 감싸 저장) ─KDF─▶ 쓰기마다 일회용 DEK ─AES-GCM─▶ 객체\n~~~\n| 공급자 | 키 위치 | 평가 |\n|---|---|---|\n| identity | 없음 | 기본값, 평문 |\n| aescbc·aesgcm·secretbox | API 서버 디스크의 설정 파일 | 키가 같은 노드에 있어 etcd 백업 유출 방어 정도. aesgcm은 잦은 키 교체 필요 |\n| kms v1 | 외부 KMS | 1.28 사용 중단, 1.29부터 기본 비활성 |\n| kms v2 | 외부 KMS(KEK) | 1.29 GA, 권장. --encryption-provider-config-automatic-reload로 재시작 없이 교체 |\n- 적용·키 교체 후 기존 객체를 다시 써야 한다: kubectl get secrets -A -o json 파이프 kubectl replace -f -, 또는 StorageVersionMigration(이 클러스터는 storagemigration.k8s.io/v1, 기능 게이트 GA로 보임).\n\n(이 환경에서는 실행하지 않음: API 서버 플래그·정적 파드 변경 금지)\n~~~yaml-norun\napiVersion: apiserver.config.k8s.io/v1\nkind: EncryptionConfiguration\nresources:\n- resources: [secrets, configmaps]\n  providers:\n  - kms: {apiVersion: v2, name: cloud-kms, endpoint: unix:///var/run/kms.sock, timeout: 3s}\n  - identity: {}          # 이전 평문 데이터 읽기용(마이그레이션 후 제거)\n~~~\n\n## 4. 외부 비밀 관리\n| 도구 | 방식 | etcd에 Secret | 비고 |\n|---|---|---|---|\n| External Secrets Operator | 외부 저장소 → Secret 동기화 CR | 생김 | CNCF 샌드박스(2022-07) |\n| Secrets Store CSI Driver | CSI 인라인 볼륨으로 파일 마운트 | 선택 | kubernetes-sigs |\n| Vault Agent 인젝터 | 사이드카가 파일 렌더링·갱신 | 없음 | Vault는 BSL 전환, 포크 OpenBao(OpenSSF) |\n| SOPS | Git에 값만 암호화, 배포 시 복호화 | 생김 | CNCF 샌드박스(2023-05) |\n| Sealed Secrets | 공개키로 봉인, 컨트롤러가 해제 | 생김 | 개인키 백업이 DR 핵심 |\n\n## 5. 실행 예시\n~~~yaml\n# file: app.yaml\napiVersion: v1\nkind: ConfigMap\nmetadata: {name: app}\ndata: {mode: blue}\n---\napiVersion: v1\nkind: Secret\nmetadata: {name: db}\nstringData: {password: s3cr3t-op-config}\n~~~\n\n~~~yaml\n# file: pod.yaml\napiVersion: v1\nkind: Pod\nmetadata: {name: app}\nspec:\n  terminationGracePeriodSeconds: 0\n  containers:\n  - name: c\n    image: busybox:1.37-uclibc\n    imagePullPolicy: IfNotPresent\n    command: [sleep, \"3600\"]\n    resources: {requests: {cpu: 10m, memory: 16Mi}}\n    env: [{name: MODE, valueFrom: {configMapKeyRef: {name: app, key: mode}}}]\n    volumeMounts: [{name: cfg, mountPath: /cfg}, {name: cfg, mountPath: /sub/mode, subPath: mode}, {name: sec, mountPath: /sec}]\n  volumes: [{name: cfg, configMap: {name: app}}, {name: sec, secret: {secretName: db, defaultMode: 0400}}]\n~~~\n\n볼륨은 갱신되고 env·subPath는 안 된다. 파드를 다시 만들어야 셋이 같아진다.\n\n~~~sh\nkload busybox:1.37-uclibc\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f app.yaml -f pod.yaml >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/app --timeout=180s >/dev/null\nshow() { kubectl -n $TID exec app -- sh -c 'echo \"env=$MODE volume=$(cat /cfg/mode) subPath=$(cat /sub/mode)\"'; }\nshow                                                                   # → env=blue volume=blue subPath=blue\nkubectl -n $TID exec app -- readlink /cfg/mode                         # → ..data/mode\nkubectl -n $TID exec app -- sh -c 'grep \" /sec \" /proc/mounts | cut -d\" \" -f3; stat -L -c %a /sec/password'\n# → tmpfs\n# → 400\nkubectl -n $TID patch cm app -p '{\"data\":{\"mode\":\"green\"}}' >/dev/null\nfor i in $(seq 150); do [ \"$(kubectl -n $TID exec app -- cat /cfg/mode)\" = green ] && break; sleep 1; done\nshow                                                                   # → env=blue volume=green subPath=blue\nkubectl -n $TID replace --force -f pod.yaml >/dev/null\nkubectl -n $TID wait --for=condition=Ready pod/app --timeout=180s >/dev/null\nshow                                                                   # → env=green volume=green subPath=green\n~~~\n\nbase64는 인코딩일 뿐이고, 암호화 설정이 없으면 etcd에 평문이 남는다(etcd는 읽기만). kubectl apply로 만든 Secret은 last-applied 어노테이션에도 평문이 남는다. immutable 거부도 본다.\n\n~~~sh\nkubectl create ns $TID >/dev/null && kubectl label ns $TID cornell-topic=$TID >/dev/null\nkubectl -n $TID apply -f app.yaml >/dev/null\nkubectl -n $TID get secret db -o jsonpath='{.data.password}{\"\\n\"}'     # → czNjcjN0LW9wLWNvbmZpZw==\nkubectl -n $TID get secret db -o jsonpath='{.data.password}' | base64 -d; echo   # → s3cr3t-op-config\necho \"encryption-provider-config 플래그: $(kubectl -n kube-system get pod kube-apiserver-kc-control-plane -o jsonpath='{.spec.containers[0].command}' | grep -c encryption-provider-config || true)개\"\n# → encryption-provider-config 플래그: 0개\nkubectl -n kube-system exec etcd-kc-control-plane -- etcdctl --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key get /registry/secrets/$TID/db --print-value-only > v.bin\nhead -c 4 v.bin | od -An -c | tr -s ' ' | sed 's/^ //'                # → k 8 s \\0\necho \"etcd 값 안 평문 $(grep -a -o 's3cr3t-op-config' v.bin | wc -l)곳(data + last-applied 어노테이션)\"\n# → etcd 값 안 평문 2곳(data + last-applied 어노테이션)\nkubectl -n $TID get secret db -o jsonpath='{.metadata.annotations.kubectl\\.kubernetes\\.io/last-applied-configuration}' | grep -o '\"stringData\":{[^}]*}'\n# → \"stringData\":{\"password\":\"s3cr3t-op-config\"}\necho \"k8s:enc: 접두어 $(grep -a -c 'k8s:enc:' v.bin || true)개\"          # → k8s:enc: 접두어 0개\nkubectl -n $TID patch cm app -p '{\"immutable\":true}' >/dev/null\nkubectl -n $TID patch cm app -p '{\"data\":{\"mode\":\"red\"}}' 2>&1 | grep -o 'field is immutable when `immutable` is set' || true\n# → field is immutable when `immutable` is set\n~~~\n\n## 6. 실무 연결·최신 동향\n- 사고 유형: etcd 스냅샷·백업 버킷 유출 = 모든 Secret 유출(저장 시 암호화 + 백업 암호화), CI가 kubectl get secret -o yaml을 로그로 남김, 넓은 \"create pods\" 권한으로 Secret 우회 열람.\n- 대규모 운영: 수만 개 파드가 같은 ConfigMap을 워치하면 API 서버 부하 → immutable + 해시 이름. 설정 변경은 체크섬 어노테이션으로 롤링 재시작을 일으켜 GitOps 이력과 맞춘다.\n- 플랫폼 팀 관점: \"원본은 외부 비밀 저장소(ESO·CSI), 클러스터는 KMS v2 암호화, Git에는 SOPS/Sealed만\"을 표준으로 하고, 서비스어카운트 토큰은 projected(audience·만료)로 짧게 쓴다.\n\n> 기술사 포인트: 주입 방식별 갱신 전파 표 → \"base64 ≠ 암호화\"를 etcd 평문으로 증명 → EncryptionConfiguration·KMS v2 봉투 구조도 → 외부 비밀 관리 비교표 → RBAC·백업 위협 순으로 쓰고, 비밀의 원본 위치를 어디에 둘지로 견해를 낸다.",
 "sum": "ConfigMap·Secret은 env·볼륨·projected로 주입되며, 볼륨만 ..data 심볼릭 링크 교체로 갱신되고 env·subPath는 재시작이 필요하다. Secret의 base64는 인코딩일 뿐이라 EncryptionConfiguration(권장 KMS v2, 1.29 GA)이 없으면 etcd에 평문으로 남고, 적용 후에는 기존 객체를 다시 써야 한다. 운영은 외부 비밀 저장소(ESO·Secrets Store CSI·Vault)와 GitOps용 SOPS·Sealed Secrets, 최소 권한 RBAC를 함께 쓴다.",
 "essay": {
  "q": "쿠버네티스 Secret 관리에 대하여 다음을 설명하시오. 가. ConfigMap·Secret 주입 방식과 갱신 전파 차이 나. Secret 저장 시 암호화(EncryptionConfiguration, KMS v2) 구조와 적용 절차 다. 외부 비밀 관리 및 GitOps 연계 방안 비교와 권고안",
  "intro": "Secret은 base64로 인코딩된 평범한 API 객체이므로, 기밀성은 저장 시 암호화·접근 통제·외부 저장소 연계라는 별도 계층으로 설계해야 한다.",
  "body": [
   "주입 방식: env·envFrom(시작 시 복사), 볼륨(..data 심볼릭 링크 원자 교체, kubelet 동기화 주기 + 캐시 지연, Secret은 tmpfs), projected, subPath 미갱신, immutable로 워치 부하 감소",
   "저장 시 암호화: EncryptionConfiguration providers 순서(첫 번째로 암호화), identity·aescbc·aesgcm·secretbox·kms v2, KMS v2 봉투(시드 → KDF → DEK, KEK는 외부 KMS), k8s:enc 접두어, 기존 객체 재기록·키 교체",
   "외부 비밀 관리: External Secrets Operator(동기화), Secrets Store CSI Driver(마운트), Vault 인젝터, SOPS·Sealed Secrets(GitOps), 각자의 etcd 사본 여부와 장애 의존성",
   "위협과 통제: etcd·백업 유출, secrets list·create pods 권한, env 유출, 감사 로그와 회전 주기"
  ],
  "concl": "비밀의 원본은 외부 저장소에 두고 클러스터에는 KMS v2로 암호화된 최소 사본만, Git에는 암호화된 형태만 두는 3계층 구조가 기술사로서의 권고안이다.",
  "kw": [
   "ConfigMap",
   "base64",
   "projected",
   "subPath",
   "immutable",
   "EncryptionConfiguration",
   "KMS v2",
   "External Secrets Operator",
   "Sealed Secrets"
  ]
 },
 "rel": [
  "op-rbac",
  "ar-etcd",
  "ec-gitops"
 ]
}
);
