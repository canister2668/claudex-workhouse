import type { TranslationKey } from "./en";

export const ko = {
  "panel.project": "프로젝트별",
  "panel.status": "상태별",
  "panel.favorites": "즐겨찾기",
  "panel.pin": "즐겨찾기 추가",
  "panel.unpin": "즐겨찾기 해제",
  "panel.unread": "읽지 않음",
  "panel.workspaces": "작업공간",
  "panel.allWorkspaces": "전체",
  "panel.hiddenWorkspaces": "숨은 작업공간 {count}개",
  "panel.hiddenWorkspacesNew": "숨은 작업공간 {count}개, 새 결과 있음",
  "panel.pinWorkspace": "작업공간 앞에 고정",
  "panel.unpinWorkspace": "작업공간 고정 해제",
  "panel.showMore": "더보기 {count}",
  "panel.markAllRead": "{count}개 모두 읽음으로 표시",
  "panel.markedRead": "{count}개를 읽음으로 표시했어요",
  "panel.undo": "되돌리기",
  "rev4Composer.full": "전체",
  "rev4Composer.sendOptions": "전송 방식",
  "rev4Composer.sendPlan": "계획 먼저로 보내기",
  "rev4Composer.queueHint": "현재 작업이 끝나면 순서대로 실행합니다.",
  "rev4Composer.modelCount": "{count}개 모델",
  "rev4Composer.conversationPlaceholder": "참가 모델들과 논의할 주제를 입력하세요…",
  "home.inProgress": "지금 진행 중",
  "sessions.allTypes": "모든 세션",
  "sessions.soloSessions": "단독 세션",
  "sessions.appliedCount": "필터 {count}개 적용됨",
  "sessions.resetApplied": "초기화",
  "sessions.providerFilter": "프로바이더",
  "sessions.collabFilter": "협업·연결",
  "sessions.shortRunning": "실행",
  "sessions.shortWaiting": "확인",
  "sessions.noResults": "표시할 세션이 없습니다",
  "sessions.emptyHint": "필터를 초기화하거나 새 작업을 시작하세요.",
  "sessions.loadingHint": "로컬·원격 호스트 상태를 동기화하고 있습니다.",
  "sessions.resetFilters": "필터 초기화",
  "accessActivity.title":"최근 인증 접속 IP",
  "accessActivity.refresh":"새로고침",
  "accessActivity.description":"최근 5분 내 인증된 요청을 계정·IP·브라우저별로 표시하며 30초마다 갱신합니다. 로그인 세션 목록은 아니며, 활동이 없으면 사라지고 서버 재시작 시 초기화됩니다. 프록시 전달 IP는 검증되지 않은 값입니다.",
  "accessActivity.loading":"불러오는 중…",
  "accessActivity.empty":"최근 접속 기록이 없습니다.",
  "accessActivity.current":"현재 접속 그룹",
  "accessActivity.reported":"프록시 전달 IP (미검증)",
  "accessActivity.peer":"서버가 확인한 연결 IP",
  "accessActivity.lastSeen":"마지막 활동",
  "accessActivity.firstSeen":"최초 관측",
  "accessActivity.unknownBrowser":"알 수 없는 브라우저",

  "auth.antigravityMark":"GE",
  "auth.antigravityCli":"Gemini · Antigravity(agy) · Google 계정",
  "auth.antigravityConnectionBody":"Workhouse 안에서 Google에 로그인합니다. 장기 세션은 공식 agy CLI가 격리된 로컬 프로필에 저장합니다.",
  "auth.copyAntigravityLogin":"로그인 명령 복사",
  "auth.antigravityRefresh":"연결 확인",
  "auth.deepseekMark":"DS",
  "auth.deepseekApi":"DeepSeek API · 서버 보관 키",
  "auth.deepseekConnectionBody":"DeepSeek API 키와 API 주소를 이 서버의 로컬 설정에 저장합니다.",
  "auth.copyDeepseekConfig":"API 키 설정 복사",
  "auth.ollamaMark":"OL",
  "auth.ollamaRuntime":"Ollama Cloud · 원격 API",
  "auth.ollamaConnectionBody":"Ollama Cloud API 주소와 ollama.com에서 발급한 API 키를 저장합니다.",
  "auth.copyOllamaConfig":"Ollama 설정 복사",
  "auth.connectionRefresh":"연결 확인",
  "auth.deepseekBaseUrl":"DeepSeek API 주소",
  "auth.deepseekApiKey":"DeepSeek API 키",
  "auth.ollamaBaseUrl":"Ollama Cloud API 주소",
  "auth.ollamaToken":"Ollama Cloud API 키",
  "auth.secretStored":"저장된 값 유지 · 변경할 때만 입력",
  "auth.secretEnter":"값 입력",
  "auth.deepseekSecretHelp":"키는 브라우저에 다시 표시하지 않으며 Workhouse 서버에만 저장됩니다.",
  "auth.ollamaSecretHelp":"ollama.com API 키는 서버의 비공개 설정 파일에만 저장됩니다.",
  "auth.saveConnection":"연결 정보 저장",
  "auth.connectionSaved":"{name} 연결 정보를 저장했습니다.",
  "auth.antigravityAccount":"Google OAuth 계정",
  "auth.openGoogle":"Google 로그인 페이지 열기",
  "auth.openXai":"xAI 로그인 페이지 열기",
  "auth.antigravityCode":"Google 인증 코드",
  "auth.connectAntigravity":"Google로 연결",
  "auth.connectGrok":"Google 계정으로 Grok 연결",
  "auth.grokCli":"Grok CLI · grok.com 계정",
  "provider.grok":"Grok",
  "provider.grokUnavailable":"Grok CLI에서 모델 목록을 읽지 못했습니다. 로그인과 실행 상태를 확인하세요.",
  "auth.logoutAntigravityWarning":"격리된 Workhouse 프로필에 공식 agy가 저장한 세션을 제거합니다.",
  "provider.antigravity":"Gemini",
  "provider.antigravityUnavailable":"Antigravity에서 Gemini 모델 목록을 읽지 못했습니다. NAS에 agy를 설치하고 Google 로그인을 완료하세요.",
  "conversation.myInput":"내 입력",
  "session.current":"현재 세션",
  "common.status":"상태",
  "common.normal":"정상",
  "workspace.label":"작업공간",
  "session.provider":"Provider",
  "session.worker":"Worker",
  "session.gitWorkspaceDirty":"작업공간 미커밋 {count}개",
  "session.gitWorkspaceDirtyUnknown":"작업공간 미커밋 변경",
  "session.gitProviderUncommitted":"{provider} 미커밋 {count}",
  "session.gitUnpushed":"미푸시 커밋 {count}개",
  "session.gitWorkspaceScope":"작업공간 전체 Git 상태이며 다른 세션의 변경이 포함될 수 있습니다.",
  "session.gitWorkspaceOverview":"작업공간 Git 상태",
  "session.gitWorkspaceExpand":"작업공간 Git 상세 펼치기",
  "session.gitWorkspaceCollapse":"작업공간 Git 상세 접기",
  "session.gitObserved":"이 작업 연관 {count}개",
  "session.gitObservedSummary":"작업 파일 {count} · 미커밋 {uncommitted}",
  "session.gitObservedFiles":"이 작업에서 확인된 파일",
  "session.gitFileUncommitted":"현재 미커밋",
  "session.gitFileHistorical":"작업 이력",
  "session.gitCapturedCommit":"작업 종료 시점 HEAD {sha}",
  "session.gitObservedCaveat":"파일 변경 이벤트에 근거한 목록이며, 이벤트가 없던 변경은 포함되지 않을 수 있습니다.",
  "session.gitFilesMore":"+{count}개 더",
  "infrastructure.temp.workspaceManaged":"관리 작업공간",
  "brand.name":"Claudex Workhouse","brand.subtitle":"GPT·Claude 노역 관리소","brand.shortName":"Claudex",
  "language.label":"Language","language.option.ko":"한국어","language.option.en":"English","language.option.ja":"日本語","language.saving":"언어 저장 중…","language.saved":"언어를 저장했습니다.","language.saveFailed":"언어를 저장하지 못해 이전 언어로 복구했습니다.",
  "common.save":"저장","common.saving":"저장 중…","common.cancel":"취소","common.close":"닫기","common.delete":"삭제","common.retry":"다시 시도","common.loading":"불러오는 중…","common.confirm":"확인","common.back":"뒤로","common.send":"보내기","common.search":"검색","common.refresh":"새로고침","common.settings":"설정","common.create":"생성","common.stop":"중지","common.resume":"재개","common.copy":"복사","common.copied":"복사됨","common.edit":"수정","common.none":"없음","common.unknown":"알 수 없음","common.all":"전체","common.on":"켜기","common.off":"끄기","common.yes":"예","common.no":"아니요","common.more":"더 보기","common.optional":"선택 사항","common.notAvailable":"사용할 수 없음","common.clear":"지우기",
  "collaborationBoard.branchPlaceholder":"feature/collaboration-board","collaborationBoard.globalDefaultsHelp":"글로벌 실행 기본값에서 가져옵니다","collaborationBoard.reviewReadOnly":"검토 세션은 안전하게 읽기 전용으로 실행됩니다.","collaborationBoard.reviewRolesRequired":"서로 다른 구현자와 검토자를 먼저 지정하세요.",
  "collaborationBoard.promoteTitle":"영속 작업으로 관리","collaborationBoard.promoteBody":"이 세션과 후속 작업을 협업 게시판에서 함께 관리합니다.","collaborationBoard.addToBoard":"협업 게시판에 추가",
  "collaborationBoard.event.chain_promoted":"작업 연결을 게시판으로 승격","collaborationBoard.event.work_started":"작업 세션 시작","collaborationBoard.event.review_started":"검토 요청","collaborationBoard.event.revision_started":"수정 세션 시작","collaborationBoard.event.resume_started":"세션 재개","collaborationBoard.event.card_archived":"카드 보관","collaborationBoard.event.card_reopened":"카드 다시 열기",
  "nav.primary":"주요 화면",
  "nav.home":"홈",
  "nav.tasks":"작업",
  "nav.sessions":"세션",
  "nav.workspaces":"작업공간",
  "nav.collaboration":"협업",
  "nav.settings":"설정",
  "nav.all":"전체",
  "nav.conversation":"대화",
  "nav.collaborationWork":"협업 작업",
  "collaborationBoard.kicker":"영속 작업","collaborationBoard.title":"협업 게시판","collaborationBoard.description":"실제 공급자 세션을 연결해 작업을 계획하고 구현·검토·복구합니다.","collaborationBoard.newCard":"새 작업 카드","collaborationBoard.newTitle":"작업 카드 만들기","collaborationBoard.editTitle":"작업 카드 편집","collaborationBoard.viewAll":"게시판 전체 보기","collaborationBoard.boardView":"게시판 보기","collaborationBoard.searchPlaceholder":"제목·설명·작업공간·브랜치·연결 세션 검색","collaborationBoard.empty":"아직 협업 게시판 카드가 없습니다.","collaborationBoard.emptyColumn":"이 상태의 카드가 없습니다.","collaborationBoard.openCard":"{title} 열기","collaborationBoard.attention":"주의 필요","collaborationBoard.runningAbove":"위에서 실행 중","collaborationBoard.activeSessions":"활성 세션 {count}개","collaborationBoard.linkedSessions":"연결 세션 {count}개","collaborationBoard.quickCreateBody":"사람이 관리하는 영속 작업 만들기","collaborationBoard.field.title":"제목","collaborationBoard.field.description":"설명","collaborationBoard.field.priority":"우선순위","collaborationBoard.field.branch":"목표 브랜치","collaborationBoard.roles":"역할","collaborationBoard.role.implementer":"구현자","collaborationBoard.role.reviewer":"검토자","collaborationBoard.role.secondaryReviewer":"보조 검토자","collaborationBoard.defaultModel":"기본 모델","collaborationBoard.lastActivity":"마지막 활동","collaborationBoard.sessions":"연결된 세션","collaborationBoard.timeline":"활동 타임라인","collaborationBoard.noDescription":"설명 없음","collaborationBoard.noSessions":"아직 연결된 세션이 없습니다.","collaborationBoard.noEvents":"아직 기록된 활동이 없습니다.","collaborationBoard.showMore":"{count}개 더 보기","collaborationBoard.showLess":"접기","collaborationBoard.archiveCompleted":"완료 카드 정리","collaborationBoard.archiveCompletedConfirm":"완료된 카드 {count}개를 보관할까요? 보관됨 보기에서 다시 열 수 있습니다.","collaborationBoard.attachSession":"기존 세션 연결","collaborationBoard.taskSession":"작업 세션","collaborationBoard.reviewSession":"협업 세션","collaborationBoard.sessionId":"세션 ID","collaborationBoard.chooseSession":"연결할 세션 선택","collaborationBoard.collaboration":"협업","collaborationBoard.startWork":"새 작업 세션","collaborationBoard.requestReview":"검토 요청","collaborationBoard.startRevision":"수정 세션","collaborationBoard.complete":"완료","collaborationBoard.reopen":"다시 열기","collaborationBoard.archive":"보관","collaborationBoard.archived":"보관됨","collaborationBoard.openLinkedCard":"협업 게시판 카드 열기","collaborationBoard.actionStarted":"세션 시작 요청을 보냈습니다.","collaborationBoard.status.queued":"대기","collaborationBoard.status.in_progress":"작업 중","collaborationBoard.status.review":"검토","collaborationBoard.status.approval":"승인 대기","collaborationBoard.status.completed":"완료","collaborationBoard.priority.low":"낮음","collaborationBoard.priority.normal":"보통","collaborationBoard.priority.high":"높음","collaborationBoard.priority.urgent":"긴급","collaborationBoard.event.card_created":"카드 생성","collaborationBoard.event.card_updated":"카드 정보 변경","collaborationBoard.event.status_changed":"상태 변경","collaborationBoard.event.session_attached":"세션 연결","collaborationBoard.event.task_started":"작업 세션 시작","collaborationBoard.event.task_completed":"작업 세션 완료","collaborationBoard.event.task_failed":"작업 세션 실패","collaborationBoard.event.collaboration_started":"검토 세션 시작","collaborationBoard.event.collaboration_completed":"검토 세션 완료","collaborationBoard.event.archived":"카드 보관","collaborationBoard.event.reopened":"카드 다시 열기",
  "nav.linked":"연결",
  "nav.linkedSessions":"연결 세션",
  "home.connectProviderHint":"설정·계정에서 연결하면 새 세션을 시작할 수 있습니다.",
  "home.addRemoteHost":"새 원격 호스트 추가",
  "home.heartbeatPending":"heartbeat 확인 대기",
  "home.viewAll":"전체 보기",
  "home.boardEmptyHint":"사람이 관리하는 영속 작업을 만들어 세션을 연결하세요.",
  "home.createBoardCard":"카드 만들기",
  "overview.eyebrow":"WORKHOUSE OVERVIEW","overview.title":"지금 돌아가는 일만 또렷하게","overview.subtitle":"진행 중인 작업과 실행 호스트 상태를 한눈에 확인합니다.","overview.allSessions":"전체 세션","overview.active":"LIVE WORK","overview.activeTitle":"실행 중인 작업","overview.activeCount":"{count}개 활성","overview.waitingActivity":"다음 활동 신호를 기다리는 중","overview.noActive":"현재 실행 중인 작업이 없습니다","overview.noActiveBody":"새 작업을 만들거나 전체 세션에서 이전 결과를 확인할 수 있습니다.","overview.infrastructure":"INFRASTRUCTURE","overview.workers":"Worker 상태","overview.noWorkers":"등록된 실행 호스트가 없습니다.","overview.history":"HISTORY","overview.recent":"최근 완료","overview.noRecent":"최근 완료된 작업이 없습니다.","overview.quickCreate":"빠른 작업 시작","overview.createBody":"Codex, Claude 또는 협업 작업 시작",
  "visibility.workerConnected":"Worker 연결 정상","visibility.workerUnavailable":"Worker 연결 확인 필요","visibility.summary":"{activity} · 최근 이벤트 {time}",
  "overview.justUpdated":"방금 갱신","overview.heartbeat":"heartbeat {time}","overview.hostActive":"작업 {count}개 실행 중","overview.hostIdle":"대기 중","overview.newCodex":"새 Codex 작업","overview.newCodexBody":"구현·수정","overview.newClaude":"새 Claude 작업","overview.newClaudeBody":"분석·리뷰","overview.startReview":"협업 시작","overview.startReviewBody":"교차 검토","overview.connectWorker":"Worker 연결","overview.connectWorkerBody":"새 호스트","overview.diagnoseHost":"호스트 진단",
  "liveness.phase.reasoning":"추론 중","liveness.phase.acting":"작업 실행 중","liveness.phase.waiting-approval":"승인 대기","liveness.phase.waiting-user":"사용자 응답 대기","liveness.phase.queued":"대기열","liveness.phase.idle":"대기 중","liveness.phase.completed":"완료","liveness.phase.failed":"실패","liveness.phase.stopped":"중지됨","liveness.transport.connected":"연결 정상","liveness.transport.degraded":"실시간 연결 지연","liveness.transport.lost":"실시간 연결 확인 필요","liveness.freshness.fresh":"작업 활동 중","liveness.freshness.quiet":"조용히 작업 중","liveness.freshness.stale":"응답 지연","liveness.freshness.dead":"작업 상태 확인 필요","liveness.secondsAgo":"{seconds}초 전","polishDetail.details": "세부 정보",
  "polishDetail.quota": "할당량 {value}%",
  "polishDetail.retryThread": "스레드 ID가 보존되어 있어 이어서 다시 시도할 수 있습니다.",
  "liveness.durationSeconds":"{seconds}초","liveness.durationMinutes":"{minutes}분 {seconds}초","liveness.durationHours":"{hours}시간 {minutes}분","progress.stage.starting":"작업 준비 중","progress.stage.queued":"대기열에서 대기 중","progress.stage.thinking":"분석 중","progress.stage.working":"작업 진행 중","progress.stage.command":"명령 실행 중","progress.stage.file":"파일 확인·수정 중","progress.stage.tool":"도구 실행 중","progress.stage.response":"응답 작성 중","progress.stage.approval":"승인 대기 중","progress.stage.decision":"사용자 응답 대기 중","progress.elapsed":"{time} 경과","progress.quiet":"잠시 새 이벤트 없음","progress.heartbeatLabel":"작업 진행 중 · {stage} · {elapsed}","liveness.activity.acting":"작업 실행 중","liveness.activity.reasoning":"추론 중","liveness.activity.approval":"승인 필요","liveness.activity.decision":"사용자 결정 필요","liveness.activity.file":"파일 변경 반영 중","liveness.activity.command":"명령 실행 중","liveness.activity.tool":"도구 실행 중","liveness.activity.response":"결과 정리 중","liveness.activity.completed":"작업 완료","liveness.activity.failed":"작업 실패","liveness.activity.internal":"내부 이벤트","liveness.plan.label":"계획","liveness.plan.open":"전체 계획 보기","liveness.plan.close":"계획 접기","liveness.expandCard":"라이브 상세 보기","liveness.decisionResolved":"결정 기록됨","liveness.metric.commands":"명령 실행","liveness.metric.files":"파일 수정","liveness.metric.tools":"도구 호출","liveness.metric.events":"이벤트","liveness.metric.context":"컨텍스트","fanout.title":"병렬 에이전트","fanout.running":"{count} 실행","fanout.waiting":"{count} 대기","fanout.failed":"{count} 실패","fanout.completed":"{count} 완료","fanout.badge":"병렬 {running}/{total}","fanout.badgeWaiting":"병렬 {running}/{total} · 대기 {waiting}","fanout.collapse":"접기","fanout.expand":"펼치기","fanout.more":"{count}개 더 보기","fanout.waitingAgent":"{name} 대기 중 · 확인이 필요합니다","fanout.openWaitingAgent":"확인","fanout.rest":"+{count}","fanout.lanes":"레인","fanout.lanesClose":"레인 닫기","fanout.details":"에이전트 상세","fanout.detailsClose":"상세 접기","fanout.waitingTag":"승인","fanout.failedTag":"실패","fanout.totalDuration":"총 {duration}",
  "task.create":"작업 생성","task.creating":"생성 중…","task.stop":"작업 중지","task.resume":"작업 재개","task.empty":"아직 작업이 없습니다.","task.loading":"작업을 불러오는 중…","task.emptyConversation":"표시할 대화가 없습니다.","task.emptyCollaborationWork":"표시할 협업 작업이 없습니다.","task.emptyLinked":"표시할 연결 세션이 없습니다.","task.emptyVisible":"표시할 작업이 없습니다.","task.untitled":"제목 없는 세션","task.count.one":"작업 {count}개","task.count.other":"작업 {count}개","task.status.pending":"대기","task.status.queued":"대기열","task.status.running":"실행 중","task.status.waiting":"응답 대기","task.status.completed":"완료","task.status.failed":"실패","task.status.stopped":"중지됨","task.status.unknown":"알 수 없음",
  "session.title":"세션","session.rename":"세션명 수정","session.settings":"다음 요청 설정","session.recent":"최근 세션","session.active":"진행 중","session.completed":"완료","session.delete":"세션 삭제","session.noResults":"조건에 맞는 세션이 없습니다.","session.source":"출처","session.owner":"소유자","session.model":"모델","session.reasoning":"추론 강도","session.speed":"속도","session.fastUsage":"Fast · 1.5× 사용량",
  "session.source.unknown":"출처 미확인","session.ownership.claudexWorkhouse":"Claudex Workhouse 소유","session.ownership.external":"외부 세션","session.ownership.unknown":"소유권 미확인","session.permission.workspace":"작업공간","session.permission.workspaceWrite":"작업공간 편집","session.permission.unknown":"권한 미확인","session.effort.minimal":"최소","session.effort.low":"낮음","session.effort.medium":"중간","session.effort.high":"높음","session.effort.xhigh":"매우 높음","session.effort.max":"최대","session.live":"실시간","session.delayed":"지연","session.history":"기록","session.idPending":"미확정","session.timeUnknown":"시간 미확인",
  "session.filters":"세션 상세 필터","session.engineFilter":"엔진 필터","session.statusFilter":"상태 필터","session.project":"프로젝트","session.host":"호스트","session.workspace":"작업공간","session.archived":"보관","session.workChain":"작업 체인","session.allFolders":"모든 폴더","session.allFoldersDescription":"등록된 프로젝트 외의 모든 로컬 세션 폴더까지 표시","session.searchPlaceholder":"모든 세션 검색 · 제목·요청·프로젝트","session.filterApplying":"필터 적용 중…","session.filterDebouncing":"검색 준비 중…","session.filterKeepingRows":"최신 결과가 올 때까지 현재 목록을 유지합니다.","session.filterDelayed":"필터 응답이 지연되고 있습니다. 이전 응답은 화면에 반영하지 않습니다.","session.filterDebounceReason":"검색 입력이 확정되도록 0.3초 대기 중 · {filters}","session.filterRequestReason":"Codex 세션 조회 및 조건 필터링 중 · {filters}","session.filterDelayedReason":"Codex 원본 세션 동기화와 메타데이터 필터 응답 대기 중 · {filters}. 이전 응답은 무시합니다.",
  "permission.readOnly":"읽기 전용","permission.automatic":"자동 실행","permission.confirm":"확인 후 실행","permission.fullAccess":"전체 권한","permission.level":"자동화 수준","permission.label":"권한","permission.unrestrictedDescription":"제한 없는 파일 편집과 명령 실행 권한을 승인합니다.","permission.fullAccessWarning":"샌드박스 없이 명령을 실행하는 위험을 확인했습니다.",
  "permission.fullAccessDescription":"제한 없이 자동으로 진행","permission.automaticDescription":"작업공간 안은 자동, 경계를 넘으면 확인","permission.confirmDescription":"안전한 읽기 외의 명령은 먼저 확인","permission.readOnlyDescription":"읽기와 조사만 허용","permission.claudeConfirmUnavailable":"Claude에서는 확인 모드를 아직 사용할 수 없습니다.","workMode.label":"작업 방식","workMode.default":"바로 실행","workMode.defaultDescription":"요청을 바로 실행합니다.","workMode.plan":"계획 먼저","workMode.planDescription":"실행 전에 계획을 먼저 정리합니다.",
  "workspace.current":"현재 작업공간","workspace.nextRequest":"다음 요청 작업 위치","workspace.applyNextRequest":"다음 요청부터 적용","workspace.noWorkspace":"작업공간 없음","workspace.noRegistered":"이 실행 호스트에 등록된 작업공간이 없습니다.","workspace.selector":"작업공간 선택","workspace.externalAccess.title":"관련 외부 작업 허용","workspace.externalAccess.description":"켜면 현재 작업공간을 유지한 채 요청 수행에 필요한 등록 프로젝트와 외부 파일을 찾아 읽고 생성·수정합니다. 대상이 모호하거나 삭제·시스템 영역 변경 등 위험한 작업일 때만 확인합니다.","workspace.externalAccess.warningTitle":"관련 외부 작업을 허용할까요?","workspace.externalAccess.warningBody":"이 설정을 켜면 자동 실행이 현재 작업공간 밖의 관련 프로젝트와 파일을 읽고 생성·수정할 수 있습니다. 작업은 Claudex Workhouse 서비스가 실행되는 OS 사용자의 권한으로 수행될 수 있습니다. 신뢰하는 개인 환경에서만 사용하세요.","workspace.externalAccess.accept":"위험을 이해하고 켜기",
  "conversation.userInput":"사용자 입력","conversation.addRounds":"{count}턴 추가","conversation.autoContinue":"{count}턴 자동 진행","conversation.roundCount.one":"{count}턴","conversation.roundCount.other":"{count}턴","conversation.retryFailedTurn":"실패한 턴 다시 시도","conversation.requestProviderAgain":"응답 다시 요청","conversation.send":"보내기","conversation.inProgress":"대화 진행 중","conversation.complete":"대화 완료","conversation.partial":"일부 완료","conversation.request":"요청","conversation.start":"대화 시작","conversation.starting":"시작 중…","conversation.continue":"대화 계속","conversation.inputPlaceholder":"메시지를 입력하세요…","conversation.empty":"아직 대화 메시지가 없습니다.","conversation.process":"진행 과정","conversation.result":"최종 결과","conversation.finalAnswer":"최종 답변","conversation.copyDiff":"diff 복사","conversation.copyCommand":"명령 복사","conversation.command":"명령 실행","conversation.file":"파일","conversation.image":"이미지","conversation.fileChange":"파일 변경","conversation.contextCompacted":"컨텍스트 정리됨","conversation.contextAutoCompacted":"컨텍스트 자동 정리됨",
  "conversation.continuation":"자동 대화 이어가기",
  "conversation.editingFile":"{file} 수정 중","conversation.runningCommand":"명령 실행 중","conversation.runningTool":"{tool} 실행 중","conversation.writingResponse":"응답 작성 중","conversation.checkingResult":"결과 확인 중","conversation.thinking":"생각하는 중","conversation.workInProgress":"{agent} 작업 중","conversation.workComplete":"작업 완료","conversation.workFinished":"작업을 마쳤어요","conversation.completedFileCount":"변경 파일 {count}개","conversation.validationPassedCount":"검증 성공 {count}개","conversation.validationFailedCount":"검증 실패 {count}개","conversation.workCount":"작업 {count}개","conversation.changedFiles":"이 세션에서 변경된 파일","conversation.agents":"에이전트","conversation.allAgentsComplete":"모두 완료","conversation.agentRunningCount":"{count}개 실행 중","conversation.waitingForActivity":"활동을 기다리는 중","conversation.instruction":"지시","conversation.waitingForDetails":"세부 활동 이벤트를 기다리는 중입니다.","conversation.scrollTop":"맨 위로","conversation.scrollBottom":"맨 아래로","conversation.newEvents":"새 이벤트",
  "conversation.connectionLive":"연결 정상","conversation.connectionDelayed":"연결 지연","conversation.lastEvent":"최근 이벤트 {time}","conversation.activityVisibility":"실시간 작업 가시성","conversation.activitySignal":"최근 활동 신호","conversation.activityReset":"새 이벤트마다 초기화","conversation.eventCount":"이벤트 {count}개","conversation.viewWorkDetails":"작업 상세 보기","conversation.commandCount":"명령 {count}","conversation.fileCount":"파일 수정 {count}","conversation.toolCount":"도구 {count}","conversation.internalCount":"내부 이벤트 {count}",
  "collaboration.running":"대화 진행 중","collaboration.completed":"대화 완료","collaboration.partial":"일부 완료","collaboration.title":"협업","collaboration.startReview":"검토 시작","collaboration.startAssist":"보조 세션 시작","collaboration.requesting":"요청 중…","collaboration.timeline":"협업 타임라인","collaboration.queue":"메시지 대기열","collaboration.queueEmpty":"메시지 대기열이 비어 있습니다.","collaboration.turnCount":"{count}턴",
  "queue.title":"대기열","queue.collapse":"대기열 접기","queue.expand":"대기열 펼치기","queue.empty":"대기열이 비어 있습니다.","queue.pending":"대기 중","queue.processing":"처리 중",
  "settings.title":"설정","settings.account":"계정","settings.defaults":"실행 기본값","settings.defaults.general":"공통","settings.defaults.sections":"실행 기본값 항목","settings.display.sections":"화면·알림 항목","settings.storage.title":"저장소","settings.storage.sections":"저장소 항목","settings.account.sections":"계정 항목","settings.display.screen":"화면","settings.characters":"대화·캐릭터","settings.workspace":"작업공간","settings.git":"Git","settings.storage":"로컬 Snapshot","settings.display":"화면·알림","settings.system":"시스템","settings.theme":"밝기","settings.theme.auto":"시스템 설정","settings.theme.light":"라이트","settings.theme.dark":"다크","settings.palette":"테마 색상","settings.palette.forest":"포레스트","settings.palette.ocean":"오션","settings.palette.violet":"바이올렛","settings.palette.sunset":"선셋","settings.palette.rose":"로즈","settings.palette.mono":"모노","settings.skin":"대화 카드","settings.skin.soft":"소프트","settings.skin.elevated":"입체","settings.skin.outline":"아웃라인","settings.skin.compact":"컴팩트","settings.skin.terminal":"터미널","settings.skin.flat":"플랫","settings.sessionTextSize":"일반 세션 글자 크기","settings.conversationTextSize":"대화모드 글자 크기","settings.textSize.small":"작게 · 13px","settings.textSize.medium":"보통 · 14px","settings.textSize.comfortable":"약간 크게 · 15px","settings.textSize.large":"크게 · 16px","settings.saved":"설정을 저장했습니다.","settings.saveFailed":"설정을 저장하지 못했습니다.",
  "snapshot.title":"스냅샷","snapshot.body":"검증된 복구 사본을 실시간 데이터와 런타임 롤백 파일에서 분리해 관리합니다.","snapshot.total":"관리 중인 용량","snapshot.active":"활성 스냅샷","snapshot.trashCount":"휴지통","snapshot.lastAutomatic":"마지막 자동 스냅샷","snapshot.degraded":"스냅샷 저장소 확인 필요","snapshot.activeTab":"활성","snapshot.trashTab":"휴지통","snapshot.errorTab":"확인 필요","snapshot.legacyTab":"기존 백업 조사","snapshot.kind.database":"데이터베이스 스냅샷","snapshot.kind.legacy":"기존 스냅샷","snapshot.verified":"검증됨","snapshot.unverified":"미검증","snapshot.pin":"고정","snapshot.unpin":"고정 해제","snapshot.moveTrash":"휴지통으로","snapshot.untrash":"휴지통에서 복원","snapshot.purge":"영구 삭제","snapshot.trashConfirm":"이 스냅샷을 휴지통으로 옮길까요? 30일 동안 복원할 수 있습니다.","snapshot.purgeConfirm":"영구 삭제는 되돌릴 수 없습니다. 계속하려면 {confirmation}을 입력하세요.","snapshot.protected":"보호됨","snapshot.files":"파일 {count}개","snapshot.empty":"이 구역에 스냅샷이 없습니다.","snapshot.scanLegacy":"기존 백업 조사","snapshot.scanning":"조사 중…","snapshot.legacyBody":"기존 백업을 확인한 뒤 선택한 항목만 관리 저장소로 명시적으로 통합합니다.","snapshot.legacyCount":"기존 항목 {count}개","snapshot.legacyReadOnly":"통합을 누르기 전에는 아무것도 이동하지 않습니다","snapshot.runtimeExcluded":"Claude 런타임 롤백 파일은 런타임 업데이트가 사용 중이므로 제외합니다.","snapshot.import":"통합","snapshot.importConfirm":"{name}을 관리 스냅샷 저장소로 이동할까요? 내용은 보존되지만 기존 위치는 변경됩니다.",
  "create.newTask":"새 작업","create.newConversation":"새 대화","create.newReview":"새 검토","create.sessionType":"세션 종류","create.single":"단독 작업","create.review":"검토","create.conversation":"대화","create.chooseWorkspace":"작업공간을 골라주세요","create.noWorkspaceOnDevice":"등록된 작업공간 없음","create.deviceOffline":"{device}에 연결할 수 없어 시작할 수 없습니다. 장치를 켜거나 다른 작업공간을 골라주세요.","create.workLocation":"작업 위치","create.loadingLocations":"작업 위치를 불러오는 중…","create.loadingLocationsBody":"준비되는 동안 요청과 실행 옵션을 먼저 설정할 수 있습니다.","create.locationLoadFailed":"작업 위치를 불러오지 못했습니다.","create.engine":"엔진","create.reviewTarget":"검토 대상과 기준","create.reviewPlaceholder":"검토할 결과물과 중점적으로 볼 기준을 입력하세요.","create.requestPlaceholder":"수행할 작업을 구체적으로 입력하세요.",
  "error.title":"오류가 발생했습니다.","error.generic":"문제가 발생했습니다. 다시 시도해 주세요.","error.requestTimeout":"요청 시간이 초과되었습니다. 다시 시도해 주세요.","error.WORKSPACE_NOT_FOUND":"작업공간을 찾을 수 없습니다.","error.WORKSPACE_HOST_MISMATCH":"고른 작업공간은 이 장치에 없습니다. 작업 위치를 다시 골라주세요.","error.LOCALE_SAVE_FAILED":"언어 설정을 저장하지 못했습니다.","error.details":"오류 상세","error.code":"오류 코드: {code}",
  "a11y.closeDialog":"대화상자 닫기","a11y.openSettings":"설정 열기","a11y.openSearch":"검색 열기","a11y.copy":"클립보드에 복사","a11y.avatarSettings":"아바타 설정","a11y.providerStatus":"{provider} 상태","a11y.copyContent":"내용 복사",
  "format.justNow":"방금 전","format.minutesAgo":"{count}분 전","format.hoursAgo":"{count}시간 전","format.daysAgo":"{count}일 전","format.bytes":"{count}바이트",
  "setup.title":"Claudex Workhouse 설정","setup.next":"다음","setup.complete":"설정 완료","setup.openSettings":"설정 열기","form.required":"필수 항목입니다.","form.invalid":"올바른 값을 입력하세요.","attachment.add":"첨부 추가","attachment.remove":"첨부 제거","attachment.hint":"스크린샷 붙여넣기 또는 파일 첨부","attachment.uploading":"업로드 중…","attachment.limit":"첨부는 최대 5개까지 가능합니다.","context.label":"컨텍스트","context.compacting":"컨텍스트 정리 중","context.compacted":"컨텍스트 정리됨","context.pending":"컨텍스트 확인 대기","context.noData":"아직 사용량 데이터가 없습니다","context.afterFirstResponse":"첫 응답 후 공급자 값을 표시합니다","context.compactNow":"지금 정리","context.responseInProgress":"응답 중","context.nextResponseRefresh":"다음 응답 후 사용량 갱신","context.sessionQuota":"컨텍스트 창","context.sessionQuotaBadge":"컨텍스트 {value}%","context.sessionUsed":"사용 {count}","context.sessionLimit":"전체 {count}","context.sessionRemaining":"남음 {count}","context.toneWarning":"여유 부족","context.toneCritical":"한계 임박","status.online":"온라인","status.offline":"오프라인","status.connected":"연결됨","status.disconnected":"연결 필요","status.checking":"확인 중…","status.unavailable":"사용할 수 없음",
  "event.message":"메시지","event.error":"오류","event.internal":"기타 내부 이벤트","event.progress":"진행 로그","event.task":"작업 이벤트","event.task_started":"작업 시작","event.turn_started":"Turn 시작","event.message_delta":"응답 생성 중","event.message_completed":"답변","event.command_started":"명령 실행","event.command_output":"명령 출력","event.command_completed":"명령 완료","event.file_change_started":"파일 변경","event.file_change_completed":"파일 변경 완료","event.tool_started":"도구 실행","event.tool_progress":"도구 진행","event.tool_completed":"도구 완료","event.agent_started":"병렬 에이전트 시작","event.agent_progress":"병렬 에이전트 진행","event.agent_completed":"병렬 에이전트 완료","event.agent_failed":"병렬 에이전트 실패","event.approval_required":"승인 대기","event.approval_resolved":"승인 처리","event.user_input_required":"사용자 입력 대기","event.user_input_resolved":"사용자 입력 전달","event.context_compaction":"컨텍스트 정리","event.task_completed":"완료","event.task_failed":"실패","event.task_stopped":"중지됨"
,"form.userChoiceNeeded":"사용자 선택 필요","form.question":"질문 {count}","form.questionProgress":"질문 {current}/{total} · {answered}/{total} 선택 완료","form.previousQuestion":"이전","form.nextQuestion":"다음 질문","form.other":"직접 입력","form.submitting":"전달 중…","form.submitSelection":"선택 제출","approval.title":"승인 요청","approval.command":"명령 실행 승인","approval.file":"파일 변경 승인","approval.risk.low":"낮음","approval.risk.medium":"중간","approval.risk.high":"높음","approval.risk.veryHigh":"매우 높음","approval.decline":"거절","approval.session":"이 세션 동안","approval.once":"한 번 허용","workspace.files":"파일","workspace.fileSearch":"현재 폴더 검색","workspace.fileList":"파일 목록","workspace.copyPath":"경로 복사","workspace.copyCode":"코드 복사","workspace.selectAll":"전체 선택","workspace.copySelection":"선택 영역 복사","workspace.copyCodeFailed":"복사 실패","workspace.folder":"폴더","workspace.sensitive":"민감 정보가 포함될 수 있는 파일입니다.","workspace.sensitiveBody":"내용은 아직 서버에서 전달하지 않았습니다.","workspace.openSensitive":"위험을 확인하고 열기","workspace.binary":"바이너리 파일은 메타데이터만 표시합니다.","workspace.loadNext":"다음 부분 불러오기","workspace.selectFile":"파일 또는 diff를 선택하세요.","workspace.noChanges":"변경 내용이 없습니다.",
  "a11y.providerAvatar":"{provider} 아바타","a11y.toggleCollapse":"접기·펼치기","collaboration.round":"{count}라운드","collaboration.reminderInjected":"성격 리마인드 주입","collaboration.responseTimedOut":"응답 시간이 초과되었습니다.","collaboration.providerOutputUnavailable":"공급자 작업은 끝났지만 표시할 응답을 가져오지 못했습니다.","collaboration.waitingProvider":"공급자 결과를 기다리고 있습니다.","collaboration.publicProcess":"{provider} 공개 과정","task.pendingId":"task 대기 중","session.newProviderSession":"새 실제 세션","session.capabilityCheck":"capability 확인","session.openProviderSession":"실제 세션 열기",
  "setup.description":"설정 파일을 직접 편집하지 않고 첫 작업까지 확인합니다.","setup.checking":"설치 상태를 확인하는 중…","setup.stage.data":"데이터 디렉터리","setup.stage.admin":"관리자 접근","setup.stage.host":"로컬 실행 호스트","setup.stage.runtime":"Claude·Codex runtime","setup.stage.provider":"공급자 연결","setup.stage.root":"Workspace Root","setup.stage.project":"첫 Project","setup.stage.workspace":"Workspace 생성·Git clone","setup.stage.test":"테스트 작업","setup.stage.access":"원격 접근 선택","setup.serverTitle":"서버 기본 상태","setup.serverBody":"데이터 디렉터리와 local 실행 호스트는 자동 생성됩니다. 외부 공개 전에는 반드시 Access 인증을 구성하세요.","setup.runtimeTitle":"Runtime과 공급자","setup.runtimeBody":"공식 runtime 설치와 계정 상태를 확인합니다. 상태 확인 실패만으로 기존 API key·환경변수 실행을 막지는 않습니다.","setup.openProviderSettings":"공급자·Runtime 설정 열기","setup.workspaceTitle":"프로젝트와 작업공간","setup.workspaceBody":"허용된 Workspace Root 아래에서 기존 폴더 등록, 빈 폴더 생성, Git init 또는 clone을 진행하세요.","setup.openWorkspaceSettings":"호스트·작업공간 설정 열기","setup.testTitle":"테스트 작업","setup.testBody":"읽기 전용 권한으로 짧은 테스트 작업을 실행해 공급자와 이벤트 스트림을 확인하세요.","setup.createTest":"새 테스트 작업 만들기","setup.accessTitle":"접근 방식","setup.access.local":"로컬 네트워크","setup.access.proxy":"고급 reverse proxy","setup.accessBody":"Cloudflare는 선택 사항입니다. 단, 외부 노출에는 인증 경계가 반드시 필요합니다.","setup.confirmNext":"확인하고 다음",
  "chain.title":"작업 체인","chain.original":"원본","chain.linked":"연결","chain.summary":"세션 {sessions}개 · 호스트 {hosts}대","chain.defaultPermission":"기본 권한","chain.collapseBranches":"다른 분기 접기","chain.moreBranches":"다른 분기 {count}개","avatar.agentStatus":"에이전트 상태","avatar.coding":"코딩 중…","avatar.needsCheck":"확인이 필요해요","avatar.completed":"완료!","avatar.failed":"실패했어요…","avatar.expandStatus":"아바타 상태 펼치기","avatar.collapseStatus":"아바타 상태 접기","avatar.finishMoving":"이동 완료","avatar.move":"이동","avatar.size":"크기 · {size}","avatar.headerSize":"상단 크기 · {size}","avatar.noticeSize":"알림 크기 · {size}","avatar.size.small":"소","avatar.size.medium":"중","avatar.size.large":"대","avatar.pinFloating":"플로팅 고정 · {state}","avatar.mode.mcpTitle":"모델이 감정 도구 호출 (문맥 판단)","avatar.mode.catchTitle":"입력 키워드 즉시 감지 (0토큰)","avatar.mode.catch":"캐칭","avatar.outfitGroup.v5":"치비 V5","avatar.outfitGroup.classic":"기본","avatar.outfitVariant.chan":"쨩","avatar.outfitVariant.kun":"군","avatar.changeCostume":"복장","avatar.costumeFor":"{name} 복장 고르기","avatar.outfitTwin":"쨩·군 선택","avatar.costume.default":"기본","avatar.costume.dress":"드레스","avatar.costume.formal":"귀공자","avatar.costume.swimsuit":"수영복","avatar.costume.pajamas":"잠옷","avatar.costume.towel":"타올","avatar.resetPosition":"원위치",
  "conversation.user":"사용자","collaboration.defaultCodexNickname":"지삐쨩","collaboration.defaultClaudeNickname":"클쨩","collaboration.role.independentReview":"독립 검토","collaboration.role.crossCheck":"상대 지적 재검증","collaboration.role.synthesis":"최종 통합 정리","collaboration.role.finalEdit":"최종 수정","collaboration.role.sequentialReview":"기존 순차 검토","collaboration.role.firstConversationalist":"첫 대화자","collaboration.role.conversationalist":"대화자","collaboration.role.firstReviewer":"첫 검토자","collaboration.role.reviewer":"검토자","collaboration.role.firstSpeaker":"첫 발언자","collaboration.role.debater":"토론자","collaboration.role.primary":"주 모델","collaboration.role.assistant":"보조","collaboration.permission.write":"수정 가능","collaboration.permission.plan":"계획","collaboration.reminder.both":"둘 다","collaboration.reminder.recorded":"대상 기록됨","collaboration.cancelConversationConfirm":"Claude와 Codex의 현재 실행을 모두 중지합니다. 완료된 대화 내용은 보존됩니다.","collaboration.cancelConfirm":"협업 전체를 중지할까요? 완료된 결과는 보존됩니다.","collaboration.mode.conversation":"대화 · {flow}","collaboration.flow.guided":"사용자 참여","collaboration.flow.automatic":"자동 진행","collaboration.mode.independentReview":"독립검토","collaboration.mode.deepCrossReview":"심층 교차검토","collaboration.mode.crossReview":"교차검토","collaboration.step.independentReview":"독립검토 중","collaboration.step.crossCheck":"상호 재검증 중","collaboration.step.synthesis":"최종 정리 중","collaboration.waitingUserInput":"{user} 입력 대기…","collaboration.reminder.label":"성격 리마인드","collaboration.reminder.targets":"성격 리마인드 대상","collaboration.reminder.codexOnly":"Codex만","collaboration.reminder.claudeOnly":"Claude만","collaboration.reminder.once":"다음 전송에 한 번만 적용됩니다.","collaboration.sendNextRound":"다음 라운드 전송","collaboration.participantCount":"{count}명","collaboration.roundProgress":"{current}/{max}라운드","collaboration.length.compact":"간결하게","collaboration.length.rich":"풍부하게","collaboration.relay.crossCheck":"{provider}이 상대 지적 재검증","collaboration.relay.synthesis":"{provider}이 합의점과 이견 정리","collaboration.relay.nextSpeaker":"{provider}에게 다음 발언 전달","collaboration.relay.independent":"다른 모델의 독립검토","collaboration.relay.nextParticipant":"다음 참가자 실행","collaboration.sequentialResponse":"순차 응답","collaboration.conclusion.title":"재검증 결론 비교","collaboration.conclusion.body":"추가 종합 없이 두 모델의 결론을 그대로 표시합니다.","collaboration.conclusion.waiting":"재검증 결론을 기다리고 있습니다.","collaboration.inputLocked":"모델 응답 중에는 {user} 입력이 잠깁니다.","collaboration.stopAll":"협업 전체 중지","collaboration.resumeAfterCheck":"실제 작업 상태 확인 후 재개","collaboration.useCompletedOnly":"완료된 결과만 사용","collaboration.relayPrimary":"원 세션에 전달","collaboration.closeDetails":"상세 닫기","collaboration.pinBubble":"말풍선 고정","collaboration.unpinBubble":"말풍선 고정 해제","collaboration.duplicateData":"실시간 항목을 표시하는 중 중복 데이터가 감지되었습니다. 화면을 다시 불러옵니다.","task.status.starting":"시작 중","task.status.partial":"일부 완료","task.status.cancelled":"취소됨","task.status.archived":"보관됨","task.status.timed-out":"시간 초과"
,"permission.fullAccessConfirm":"완전 자동은 작업공간 밖의 파일·네트워크·명령까지 제한 없이 실행할 수 있습니다. 계속할까요?","attachment.download":"파일 다운로드","queue.removeUncertainConfirm":"전달 여부 기록을 제거할까요? Provider 세션을 먼저 확인하는 것을 권장합니다.","queue.sendNowActiveConfirm":"현재 응답을 중지하고 이 메시지를 바로 삽입할까요?","queue.sendNowConfirm":"이 메시지를 지금 실행할까요?","queue.retryDuplicateConfirm":"이미 전달됐을 가능성이 있어 중복 실행될 수 있습니다. 그래도 다시 보낼까요?","queue.retryFailedConfirm":"실패한 메시지를 다시 대기열에 넣을까요?","queue.resolveSentConfirm":"Provider 세션에서 이 입력이 전달된 것을 확인했나요? 전달됨으로 처리하면 자동 실행되지 않습니다.","queue.editInput":"대기 입력 편집","queue.expandInput":"입력 전체 보기","queue.collapseInput":"입력 접기","queue.dispatching":"삽입 중","queue.deliveryUncertain":"전달 여부 확인 필요","queue.markSent":"전달됨 처리","queue.sendAgain":"다시 보내기",
  "handoff.title":"작업 인계","handoff.description":"동일 세션을 옮기지 않고 대상 호스트에서 새 세션을 만듭니다.","handoff.steps":"인계 단계","handoff.step.target":"1 대상","handoff.step.review":"2 문서 검토","handoff.step.execute":"3 검증·실행","handoff.targetHost":"대상 실행 호스트","handoff.targetWorkspace":"대상 작업공간","handoff.targetProvider":"대상 공급자","handoff.kind":"인계 종류","handoff.kind.continue":"작업 계속 · 쓰기","handoff.kind.review":"읽기 전용 검토","handoff.kind.reviewReturn":"수정 후 반환","handoff.purpose":"작업 목적","handoff.completed":"완료한 작업","handoff.tests":"테스트 결과","handoff.remaining":"남은 작업","handoff.warnings":"주의사항","handoff.lastDecision":"마지막 결정","handoff.includePatch":"미커밋 diff를 patch로 첨부 (자동 적용 안 함)","handoff.createDocument":"인계 문서 만들기","handoff.documentContent":"handoff.md 내용","handoff.validate":"대상 검증","handoff.ready":"인계 준비 완료","handoff.blocked":"인계가 차단되었습니다","handoff.targetCommit":"대상 commit","handoff.targetStatus":"대상 상태","handoff.dirty":"변경 있음","handoff.scope":"실행하면 대상에서 새 세션을 만들며, 원본·대상 링크와 WorkChain을 기록합니다. patch는 적용하지 않습니다.","handoff.backDocument":"문서로 돌아가기","handoff.creatingSession":"새 세션 생성 중","handoff.execute":"새 세션 생성 및 인계",
  "emotion.neutral":"차분하게","emotion.happy":"기쁘게","emotion.embarrassed":"쑥스럽게","emotion.sad":"아쉬워하며","emotion.angry":"날카롭게","emotion.surprised":"놀라며","emotion.love":"애정을 담아","emotion.smug":"자신 있게","emotion.confused":"고민하며","emotion.crying":"울먹이며","emotion.excited":"신나게","emotion.proud":"뿌듯하게","emotion.scared":"조심스럽게","emotion.sleepy":"느긋하게","emotion.thinking":"생각하며","emotion.tired":"지친 듯","emotion.dead":"녹초가 되어","emotion.disappointed":"못마땅해하며","emotion.disgusted":"질색하며","emotion.facepalm":"어이없어하며","emotion.laughing":"웃으며","emotion.nervous":"긴장하며","emotion.pout":"토라진 듯","emotion.speechless":"말문이 막힌 듯","emotion.wink":"장난스럽게","emotion.chu":"뽀뽀로 애정 표현","emotion.gift":"선물하듯","emotion.execute":"실행하며","emotion.coding":"코딩하며","emotion.building":"만들며","emotion.reading":"읽으며","emotion.searching":"찾아보며"
,"notification.taskCompleted":"작업이 완료되었습니다.","notification.checkTask":"작업 상태를 확인하세요.","avatar.recentSession":"{provider} 최근 세션: {title} · {status}","avatar.noRecentSession":"{provider} 최근 세션 없음","avatar.statusAndRecent":"{provider} 상태 및 최근 세션","avatar.avatarAndSessions":"{provider} 아바타 및 세션","avatar.providerSessions":"{provider} 세션","avatar.selectToOpen":"눌러서 이동","session.unregisteredProject":"미등록 프로젝트","session.recentCompleted":"최근 완료","avatar.automaticNotices":"자동 에이전트 상태 알림","avatar.pinnedNotice":"{provider} 고정 상태 알림","avatar.speech.acting":"작업중","avatar.speech.waiting-user":"응답 대기"
,"common.changed":"변경됨","conversation.agentName":"에이전트 {id}","process.group.command":"명령 실행","process.group.file":"파일 수정","process.group.tool":"도구 실행","process.group.hook":"내부 훅","process.group.usage":"사용량 갱신","process.group.internal":"기타 내부 이벤트","process.fileCount":"{count}개 파일","process.fileChanged":"{target}{others} 수정{stats}","process.otherFiles":" 외 {count}개","quota.weekly":"주간","quota.fiveHours":"5시간","quota.fiveHourAllowance":"5시간 할당량","quota.fiveHourAllowanceBadge":"5시간 할당량 {value}%","quota.label":"할당량","quota.usage":"{label} 사용률 {value}%","quota.updated":"할당량 정보 갱신됨","quota.belowResolution":"측정 해상도 이하","quota.observedDuringConversation":"이 대화 관측","quota.currentAccount":"현재 계정","context.usageUpdated":"컨텍스트 사용량 갱신됨","session.statusChanged":"세션 상태 · {status}","process.commandRan":"명령 실행됨","process.toolRan":"도구 실행됨","context.compactedSentence":"컨텍스트가 정리되었습니다.","conversation.parallelAgent":"병렬 에이전트","conversation.parallelAgentProgress":"병렬 에이전트 진행","conversation.codexRecord":"Codex 기록 항목: {type}"
,"quota.title":"사용량","quota.noData":"사용량 데이터 없음","quota.rateLimited":"조회 제한 중 · 작업 실행과 무관하며 잠시 후 갱신됩니다","quota.unavailable":"공급자에서 사용량을 확인할 수 없습니다","quota.partial":"표시되지 않은 한도는 공급자가 현재 제공하지 않습니다","provider.deepseek":"DeepSeek","provider.ollama":"Ollama","provider.deepseekApiHelp":"DeepSeek API · 서버 환경변수의 API 키를 사용합니다.","provider.ollamaUnavailable":"Ollama 서버에서 모델 목록을 읽지 못했습니다. 서버 주소와 실행 상태를 확인하세요.","provider.connectionRequired":"공급자 연결이 필요합니다","provider.connectionRequiredBody":"터미널에서 직접 로그인하거나 설정에서 공식 로그인을 시작할 수 있습니다.","provider.connectionSettings":"연결 설정","bulk.selected":"{count}개 선택","bulk.selectPage":"현재 페이지 전체 선택","bulk.unselectPage":"현재 페이지 선택 해제","bulk.description":"여러 세션을 한 번에 영구 삭제할 수 있습니다.","bulk.deleteMultiple":"여러 개 삭제","pagination.label":"페이지","pagination.previousBlock":"이전 페이지 묶음","pagination.nextBlock":"다음 페이지 묶음",
  "display.avatars":"아바타 표시","display.avatarsBody":"최상단 Codex·Claude 아이콘","display.statusBubbles":"상태 말풍선","display.statusBubblesBody":"상단 작업 상태 카드와 배지","display.autoCollapse":"아바타 상태 자동 접기","display.autoCollapseBody":"상단 상태 카드를 일정 시간 뒤 접기","display.collapseDelay":"자동 접기 시간","display.collapseDelayBody":"다시 펼치거나 새 상태가 오면 타이머 재시작","format.seconds":"{count}초","display.noticeShape":"알림 카드 모양","display.noticeShapeBody":"이 기기에서 플로팅 상태 카드의 배치","display.noticeShape.auto":"자동 (화면에 맞춤)","display.noticeShape.wide":"가로형","display.noticeShape.card":"정사각형","display.scrollButton":"스크롤 이동 버튼 자동 전환","conversation.openInput":"입력","nav.moreActions":"추가 작업","display.immersiveScroll":"휴대폰 몰입 읽기","display.immersiveScrollBody":"스크롤 중 제목과 입력창을 숨김 · 화면을 누르면 즉시 복귀","display.scrollButtonBody":"위치와 이동 방향에 맞는 버튼 하나만 표시","display.collapseProcess":"완료 후 과정 접기","display.collapseProcessBody":"최종 결과만 기본 노출","display.enterToSend":"Enter로 전송","display.enterToSendBody":"Shift+Enter로 줄바꿈 · 한글 조합 중에는 전송하지 않음","display.rememberLast":"마지막 실행 설정 기억","display.rememberLastBody":"새 작업 설정을 다음 작업에 사용","display.hidePaths":"로컬 경로 가리기","display.hidePathsBody":"세션·Workspace·진단·오류의 절대 경로만 축약합니다. 토큰과 credential은 항상 가립니다.","display.completionNotifications":"완료 알림","display.completionNotificationsBody":"백그라운드 브라우저 알림","display.approvalNotifications":"승인 요청 알림","display.approvalNotificationsBody":"상세 화면에서만 승인 가능 · {state}","display.failureNotifications":"작업 실패 알림","display.failureNotificationsBody":"민감하지 않은 짧은 문구만 전송","display.hostOfflineNotifications":"호스트 오프라인 알림","display.defaultOff":"기본 꺼짐","display.handoffNotifications":"인계 결과 알림","display.handoffNotificationsBody":"대상 세션으로 이동","display.vibration":"진동 피드백","display.vibrationBody":"완료·실패 시 모바일 진동","display.quietHours":"조용한 시간","display.quietHoursBody":"둘 다 비우면 사용하지 않음","display.quietStart":"조용한 시간 시작","display.quietEnd":"조용한 시간 종료","display.disableAllNotifications":"모든 기기 알림 해제"
,"git.title":"Git","git.connected":"연결됨","git.notConnected":"연결 안 됨","git.repository":"저장소","git.branch":"Branch","git.remote":"Remote","git.fetch":"Fetch","git.pull":"Pull","git.push":"Push","git.commit":"Commit","git.clone":"Clone","git.changes":"변경 내용","git.staged":"Staged","git.untracked":"Untracked","git.conflicts":"충돌","git.ahead":"Ahead","git.behind":"Behind","git.connectGitHub":"GitHub 연결","git.disconnectGitHub":"Claudex Workhouse 연결 해제","git.createBranch":"Branch 생성","git.switchBranch":"Branch 전환","git.publishBranch":"Branch 게시","git.refresh":"다시 확인","git.notRepository":"이 Workspace는 아직 Git 저장소가 아닙니다.","git.init":"Git 저장소 초기화","git.log":"Git 로그","git.settings":"Git 설정","git.identity":"Git 사용자 정보","git.githubRepos":"GitHub 저장소","git.noChanges":"변경 내용이 없습니다.","git.message":"Commit message","git.stage":"Stage","git.unstage":"Unstage","git.commitPush":"Commit & Push","git.remotes":"Remote 목록","git.addRemote":"Remote 연결","git.operationDone":"Git 작업을 완료했습니다.","git.hostAuthRetained":"host의 gh 인증은 유지됩니다.","git.private":"Private","git.public":"Public","git.all":"전체","git.search":"검색","git.loading":"확인 중…","git.detached":"detached HEAD","git.lastCommit":"마지막 commit","git.lastFetch":"마지막 fetch","git.strategy":"Pull 방식","git.dirtyPull":"변경사항이 있어 Pull을 차단했습니다. 먼저 Commit하거나 명시적으로 stash하세요.","git.protectedPushConfirm":"보호된 branch에 push하면 공유되는 원격 상태가 변경됩니다. 계속할까요?","git.publishConfirm":"현재 branch {branch}를 origin에 게시하고 upstream으로 설정할까요?","git.forcePushConfirm":"원격 branch 이력을 덮어쓸 수 있습니다. force-with-lease로 push할까요?","git.abortConfirm":"현재 {operation} 작업을 중단하고 시작 전 상태로 되돌릴까요?"
,"git.polishGitMore":"원격 작업 더 보기"
,"git.polishGitViews":"Git 보기"
,"git.polishGitLog":"로그"
,"git.polishGitSelected":"{count}개 선택"
,"git.polishGitOperation":"{operation} 진행 중 · 충돌 파일 {count}개"
,"git.polishGitConflictHint":"충돌을 해결하고 Stage한 뒤 계속을 누르거나 작업을 중단하세요."
,"git.polishGitSelectDiff":"파일을 선택하면 변경 내용을 볼 수 있습니다."
,"git.optionalBranch":"Branch (선택)","git.cloneEmptyOnly":"이 Workspace 폴더가 비어 있을 때만 Clone할 수 있습니다.","git.selectPath":"{path} 선택","git.selectAll":"전체 선택"
,"common.name":"이름","common.description":"설명","common.update":"업데이트","status.disabled":"비활성"
,"host.executionHosts":"실행 호스트","host.authStorageBody":"Provider 인증은 각 호스트의 OS 사용자별로 저장됩니다.","host.connectDesktop":"데스크톱 연결","host.diagnostics":"진단","host.rename":"이름 변경","host.rotateCredential":"Credential 교체","host.enable":"활성화","host.disable":"비활성화","host.disconnect":"연결 해제"
,"host.runtimeUnavailable":"런타임 확인 불가","host.statusUnavailable":"상태 확인 불가","host.nativeSandbox":"Native Sandbox","host.sandbox.native":"Native Workspace Sandbox","host.sandbox.trusted":"신뢰 호스트 자동 실행","host.sandbox.disabled":"자동 실행 비활성","host.sandbox.notChecked":"확인 안 됨","host.reprobe":"다시 확인","host.trustedAutoActivate":"신뢰 호스트 자동 실행 켜기","host.trustedAutoRevoke":"신뢰 호스트 자동 실행 끄기","host.copyDiagnostics":"진단 복사"
,"host.trustedAutoConfirm":"이 호스트는 OS 수준에서 Workspace 경계를 강제할 수 없습니다. Claudex Workhouse를 실행하는 OS 사용자의 권한으로 명령이 실행될 수 있습니다. 신뢰 호스트 자동 실행을 켤까요?","host.trustedAutoEnabled":"신뢰 호스트 자동 실행을 켰습니다. Sandbox 없음 상태를 명시적으로 표시합니다.","host.trustedAutoDisabled":"신뢰 호스트 자동 실행을 껐습니다.","host.sandboxReprobed":"Native Workspace Sandbox를 다시 확인했습니다."
,"host.pairing.enterCode":"데스크톱에 이 코드를 입력하세요","host.pairing.connected":"데스크톱이 연결되었습니다","host.pairing.expired":"페어링 코드가 만료되었습니다","host.pairing.regenerate":"새 코드 만들기","host.pairing.downloadWindows":"Windows Worker 다운로드","host.pairing.copyCode":"코드 복사","host.pairing.advancedCli":"고급 · CLI로 연결","host.pairing.copyCommand":"명령 복사"
,"host.revokeConfirm":"{name} 연결을 해제할까요? 파일과 세션 기록은 유지됩니다.","host.displayName":"표시 이름","host.rotateCredentialConfirm":"{name}의 Worker credential을 교체할까요? 연결은 새 credential로 갱신됩니다.","host.credentialRotated":"Worker credential을 교체했습니다.","host.disableConfirm":"호스트 {name}를 비활성화할까요?","host.enableConfirm":"호스트 {name}를 다시 활성화할까요?"
,"host.projects":"프로젝트","host.projectsBody":"작업공간을 묶고 기본 실행 순서를 관리합니다.","host.newProject":"새 프로젝트","host.createProject":"프로젝트 만들기","host.slug":"slug","host.slugUnavailable":"이미 사용 중이거나 시스템이 예약한 slug입니다.","host.workspacePipeline":"Workspace 파이프라인","host.workspacePipelineBody":"이 프로젝트에서 우선 탐색할 Workspace 순서대로 선택합니다.","host.moveUp":"{name} 위로 이동","host.moveDown":"{name} 아래로 이동","host.noPipelineWorkspace":"이 프로젝트에 등록된 Workspace가 없습니다.","host.systemLocked":"시스템 항목","host.editNamed":"{name} 편집","host.removeNamed":"{name} 제거","host.projectUpdated":"프로젝트와 Workspace 파이프라인을 저장했습니다.","host.projectArchiveConfirm":"프로젝트 {name}와 Workspace 등록을 제거할까요? 실제 폴더와 파일은 유지됩니다.","host.projectArchived":"프로젝트와 Workspace 등록을 제거했습니다."
,"host.registeredCount":"{count}개 등록","host.newWorkspace":"새 Workspace","host.root":"Root","host.creationMethod":"생성 방식","host.creation.existing":"기존 폴더 등록","host.creation.empty":"빈 폴더 만들기","host.creation.clone":"Git 저장소 Clone","host.folderName":"폴더 이름","host.selectFolder":"폴더 선택","host.toRoot":"Root로 이동","host.currentFolder":"현재 폴더","host.loadFolder":"폴더 불러오기","host.searchGitHub":"GitHub 저장소 검색","host.githubList":"저장소 목록 불러오기","host.githubRepository":"GitHub 저장소","host.selectRepository":"저장소 선택","host.gitUrl":"Git URL","host.gitUrlPlaceholder":"HTTPS 또는 SSH 저장소 URL","host.optionalBranch":"Branch (선택)","host.shallowClone":"Shallow clone","host.defaultBranch":"기본 Branch","host.createReadme":"README 만들기","host.processing":"처리 중…","host.register":"등록","host.countSuffix":"개","host.noWorkspaces":"등록된 Workspace가 없습니다."
,"host.workspaceUnregisterConfirm":"Workspace ‘{name}’ 등록을 해제할까요?\n\n실제 폴더와 파일은 유지됩니다.","host.workspaceUnregistered":"Workspace 등록을 해제했습니다. 실제 폴더와 파일은 유지됩니다.","host.worktreeFolderName":"격리 Worktree 폴더 이름","host.worktreeBranch":"새 Branch 이름 (비우면 detached)","host.isolated":"격리","host.worktreeCreated":"격리 Git Worktree를 만들었습니다.","host.workspaceRoot":"Workspace Root","host.registeredPath":"등록 경로","host.folderTree":"폴더 트리","host.browseFromRoot":"Root에서 탐색","host.selectThisFolder":"이 폴더 선택","host.pathHelp":"폴더 트리를 탐색해 다른 등록 경로를 선택할 수 있습니다.","host.saveNamed":"{name} 저장","host.changedFiles":"변경 파일 {count}개","host.viewFiles":"{name} 파일 보기","host.checkGit":"{name} Git 상태 확인","host.createWorktree":"{name}에서 Worktree 만들기","host.deleteWorkspace":"{name} Workspace 등록 해제"
,"host.workspacePathChangeConfirm":"Workspace 등록 경로를 바꿀까요? 폴더를 이동하거나 삭제하지 않습니다.","host.workspacePathUpdated":"Workspace 이름과 등록 경로를 저장했습니다.","host.workspaceNameUpdated":"Workspace 이름을 저장했습니다."
,"git.shallowClone":"Shallow clone","git.noUpstream":"upstream 없음","git.fastForwardOnly":"fast-forward only","git.forceWithLease":"Force with lease","git.continue":"계속","git.abort":"중단","git.merged":"병합됨","git.checkout":"Checkout","git.deleteLocalBranchConfirm":"Local branch {name}를 삭제합니다.","git.removeRemoteConfirm":"Remote {name} 연결 정보를 삭제할까요? 원격 저장소 자체는 삭제되지 않습니다."
,"execution.native-sandbox":"Workspace 격리","execution.isolated-worker":"격리 Worker","execution.trusted-host":"신뢰 호스트 · Sandbox 없음","execution.full-access":"전체 권한","execution.blocked":"실행 차단","execution.read-only":"읽기 전용","execution.confirmation":"확인 후 실행"
,"session.untitled":"제목 없는 세션","session.untitledCodex":"제목 없는 Codex 세션","session.takeControlConfirm":"외부 Codex 프로세스가 종료된 것을 확인하고 공식 resume로 새 Claudex Workhouse 프로세스를 시작할까요?","session.expandTitle":"세션 제목 펼치기","session.collapseTitle":"세션 제목 접기","session.copyThreadId":"스레드 ID 복사","session.thread":"스레드","session.fork":"분기","session.changeModelPermission":"모델·권한 변경","session.modelPermissionSettings":"모델 및 권한 설정","session.modelUnknown":"모델 확인되지 않음","session.following":"Follow 중","session.externalOwnershipBody":"외부 프로세스의 소유권과 중지 권한은 유지됩니다.","session.stopFollowing":"Follow 해제","session.followSafely":"안전하게 Follow","session.takeControl":"제어권 인계","session.takeControlAfterExit":"외부 프로세스 종료 후 공식 resume로 새 프로세스를 생성할 수 있습니다.","session.workspaceUnavailableFollowup":"이 세션의 작업 폴더를 확인할 수 없어 이어쓸 수 없습니다."
,"session.deleteFilesWarning":"프로젝트 파일 변경과 Git 커밋은 되돌아가지 않습니다.",
"session.rowMenu":"세션 메뉴","session.rowMenuFor":"{title} 작업 메뉴","session.restartElsewhere":"다른 위치에서 다시 시작","session.restartElsewhereBody":"같은 요청으로 새 작업 창을 열고 작업 위치만 바꿉니다.","session.restartFrom":"원래 위치: {place}. 새로 시작할 위치를 골라주세요.","session.restartNoRequest":"이 세션의 처음 요청을 찾지 못했어요.","session.restartReplaceDraft":"새 작업 창에 쓰던 글이 있어요. 이 세션의 요청으로 바꿀까요?","session.deleteAsk":"이 세션을 삭제할까요?","session.deleteRunningAsk":"아직 실행 중일 수 있어요. 중지하고 삭제할까요?","session.stopAndDelete":"중지하고 삭제","session.deleteKeepsFiles":"세션 기록만 지워요. 작업 폴더의 파일과 결과물은 그대로 남습니다.","session.deleteMovedOrigin":"다른 컴퓨터로 이동하기 전의 원래 세션 기록과 보관된 이전 대화도 함께 삭제됩니다.","session.deleteDeviceAway":"{device}에 연결되어 있지 않아요. 목록에서 먼저 지우고, 다시 연결되면 그 장치의 기록도 정리해요.","session.deleted":"“{title}” 삭제함","error.SESSION_STOP_FAILED":"세션을 중지하지 못해서 삭제하지 않았어요.","error.SESSION_UNDO_EXPIRED":"이미 지워져서 되돌릴 수 없어요.","error.SESSION_ALREADY_DELETED":"이미 삭제한 세션이에요.","error.SESSION_NOT_FOUND":"세션을 찾을 수 없어요."
,"bulk.cannotDeleteRunning":"실행 중인 세션은 삭제할 수 없습니다.","bulk.cannotDelete":"영구 삭제할 수 없는 세션입니다.","bulk.deletingProgress":"{current} / {total} 삭제 중","bulk.deleteResult":"{deleted}개 삭제, {failed}개 실패: {details}","bulk.deleteCodexTitle":"Codex 세션 {count}개 영구 삭제","bulk.moreCount":"외 {count}개","bulk.deleteBody":"선택한 세션 기록은 복구할 수 없습니다. 분기 스레드는 유지됩니다.","bulk.deleteAcknowledge":"위 내용을 확인했으며 선택한 세션 기록을 영구 삭제합니다.","bulk.deleteCount":"{count}개 영구 삭제"
,"conversation.loadingHistory":"이전 대화 불러오는 중","conversation.hideHistory":"이전 대화 숨기기","conversation.showHistory":"이전 대화 표시","conversation.expandInput":"입력 전체 보기","conversation.collapseInput":"입력 접기","conversation.editInput":"입력 수정","conversation.editInputLabel":"수정할 입력","conversation.editInputReplace":"고쳐서 다시 보내기","conversation.editInputBranch":"새 분기로 보내기","conversation.editInputBusy":"답변이 끝나거나 중지하면 보낼 수 있습니다. 지금 미리 고쳐 둘 수 있습니다.","conversation.editInputNotice":"다시 보내면 이 입력부터 뒤의 대화가 고친 내용으로 바뀝니다. 새 분기로 보내면 원래 세션은 그대로 두고 이 지점에서 새 세션을 만듭니다. 에이전트가 이미 바꾼 파일은 어느 쪽이든 되돌아가지 않습니다.","error.REWIND_FIRST_INPUT_UNSUPPORTED":"Claude 세션의 첫 입력은 제자리에서 바꿀 수 없습니다. 새 분기로 보내세요.","error.REWIND_TARGET_NOT_FOUND":"수정할 입력을 현재 대화에서 찾지 못했습니다. 대화를 새로고침한 뒤 다시 시도하세요.","error.REWIND_REMOTE_UNSUPPORTED":"이 PC의 Worker를 업데이트해야 입력을 수정할 수 있습니다.","conversation.loadFullOutput":"전체 출력 보기 · {size}","conversation.loadingFullOutput":"전체 출력 불러오는 중","conversation.historyWithCurrent":"현재 작업과 직전 완료 출력 {count}턴을 함께 표시합니다.","conversation.currentOnly":"현재 작업만 표시합니다.","conversation.moreHistory":"이전 대화 더 보기","conversation.loadEarlierTurns":"이전 대화 {count}턴 불러오기","conversation.loadEarlierAll":"이전 대화 불러오기","conversation.loadingEarlier":"불러오는 중","conversation.earlierLimitReached":"안전 상한에 도달했습니다.","conversation.queueSend":"대기열에 추가","conversation.followupQueuedPlaceholder":"후속 요청","conversation.threadFollowupPlaceholder":"후속 요청"
,"handoff.newSessionTitle":"다른 호스트 또는 공급자로 새 세션을 만들어 인계","assist.title":"다른 모델에 한 번 읽기 전용 검토 요청","assist.runningTitle":"현재까지의 대화 스냅샷을 다른 모델에 검토 요청","assist.noWorkspace":"검증된 작업공간이 없어 보조 검토를 시작할 수 없습니다.","assist.requestReview":"{name}에게 검토 요청","assist.chooseReviewer":"검토 모델 선택","assist.dialogTitle":"보조 검토 모델 선택","assist.body":"선택한 모델의 새 실제 세션을 읽기 전용으로 한 번 실행합니다. 결과는 원 세션에 자동 전달되지 않습니다.","assist.runningBody":"선택한 모델의 새 실제 세션을 읽기 전용으로 실행하고 현재까지의 대화 스냅샷을 전달합니다. 결과는 원 세션에 자동 전달되지 않습니다.","assist.request":"요청","assist.requesting":"요청 중…","assist.start":"보조 세션 시작","targetPicker.company":"모델 회사","targetPicker.loading":"사용 가능한 모델을 불러오는 중…","targetPicker.localOnly":"이 공급자는 현재 로컬 호스트에서만 실행할 수 있습니다.","targetPicker.hostUnsupported":"선택한 실행 호스트가 이 공급자의 새 작업 생성을 지원하지 않습니다.","targetPicker.noModels":"글로벌 설정에서 활성화된 모델이 없습니다.","targetPicker.sameProviderUnavailable":"현재 세션과 같은 공급자는 선택할 수 없습니다.","targetPicker.sameProviderWarning":"같은 공급자의 새 독립 세션입니다. 더 독립적인 검토가 필요하면 다른 회사나 다른 모델을 선택하세요.","targetPicker.permissionDerived":"권한은 요청 종류와 원 세션의 실행 정책에서 안전하게 결정됩니다."
,"permission.fullAccessAcknowledge":"작업공간 밖을 포함한 제한 없는 실행을 승인합니다.","workspace.activeRequestUnchanged":"현재 요청은 기존 작업공간에서 계속되고, 선택한 프로젝트는 다음 요청부터 적용됩니다.","workspace.resumeNextRequest":"세션 기록은 유지되고 다음 요청부터 선택한 작업공간에서 재개됩니다."
,"quota.reset":"사용량 초기화 · {label}","quota.resetSoon":"곧 리셋","quota.resetDays":"{days}일 {hours}시간 후 리셋","quota.resetHours":"{hours}시간 {minutes}분 후 리셋","quota.resetMinutes":"{minutes}분 후 리셋"
,"common.default":"기본","common.add":"추가","common.allow":"허가","common.disallow":"비허가","common.refreshStatus":"상태 새로고침","common.totalTimeoutMinutes":"전체 timeout (분)","common.unavailable":"확인 불가"
,"auth.codeRequired":"인증 코드 필요","auth.inProgress":"로그인 진행 중","auth.connectionRequired":"연결 필요","auth.runtimeUnavailable":"런타임 없음","auth.longLivedTokenActive":"장기 토큰 사용 중","auth.longLivedTokenPlan":"장기 토큰 (CLAUDE_CODE_OAUTH_TOKEN)","auth.longLivedTokenHint":"무인 서버에서는 '장기 토큰(1년)으로 연결'을 권장합니다. 일반 로그인은 최대 유지 기간이 지나면 갑자기 만료됩니다.","auth.apiKeyOverrideWarning":"ANTHROPIC_API_KEY가 함께 설정되어 있어 claude -p 실행 시 구독·장기 토큰보다 API 키가 우선 적용됩니다.","auth.reloginRequired":"재로그인 필요","auth.reloginRequiredBody":"기존 Claude 로그인이 최대 유지 기간에 도달해 만료되었습니다. 아래에서 다시 로그인하거나, 무인 실행용 장기 토큰(1년)으로 연결해 주세요.","auth.lastAuthenticatedToday":"마지막 인증 오늘","auth.lastAuthenticatedDaysAgo":"마지막 인증 {days}일 전","auth.statusDisconnected":"인증 상태 연결이 끊겼습니다. 공급자 상태를 다시 확인해 주세요.","auth.chatGptAccount":"ChatGPT 계정","auth.claudeAccount":"Claude 계정","auth.logoutConfirm":"{name} 계정 연결을 해제할까요?\n\n{warning}","auth.logoutCodexWarning":"동일한 OS 사용자로 실행되는 다른 Codex CLI 또는 확장 세션에도 영향을 줄 수 있습니다.","auth.logoutClaudeWarning":"동일한 OS 사용자로 실행되는 다른 Claude Code CLI 또는 확장 세션에도 영향을 줄 수 있습니다.","auth.openOpenAI":"OpenAI 로그인 페이지 열기","auth.openAnthropic":"Anthropic 로그인 페이지 열기","auth.oneTimeCode":"일회용 코드","auth.copyCode":"코드 복사","auth.claudeCode":"Claude 인증 코드","auth.officialPageCode":"공식 페이지에서 받은 코드","auth.submitCode":"코드 전달","auth.cancelLogin":"로그인 취소","auth.reconnect":"다시 연결","auth.connectCodex":"Codex 계정 연결","auth.browserLogin":"브라우저 로그인","auth.connectClaudeSubscription":"Claude 구독으로 연결","auth.connectConsole":"Console로 연결","auth.connectSso":"조직 SSO로 연결","auth.logout":"로그아웃"
,"auth.startingBody":"공식 로그인 페이지를 준비하고 있습니다.","auth.verifyingBody":"코드를 전달했습니다. 공급자 연결을 확인하고 있습니다…","auth.connectedSuccess":"{name} 인증이 완료되었습니다. 이제 작업을 시작할 수 있습니다.","auth.inlineTitle":"{name} 계정 연결","auth.preparingPage":"로그인 페이지를 준비하고 있습니다…","auth.inlineBody":"이 화면을 벗어나지 않고 연결한 뒤 작성한 요청을 그대로 시작할 수 있습니다.","auth.readyToCreate":"인증 완료 · 작성한 요청을 바로 시작할 수 있습니다.","auth.sessionInterruptedTitle":"공급자 인증이 만료되어 작업이 중단되었습니다.","auth.sessionInterruptedBody":"이 세션에서 다시 인증한 뒤 원래 요청을 새 작업으로 이어갈 수 있습니다.","auth.retryOriginalTask":"원래 요청으로 새 작업 만들기"
,"auth.error.device_code_unsupported":"조직 정책 또는 계정에서 디바이스 코드 로그인을 지원하지 않습니다.","auth.error.auth_url_invalid":"공식 로그인 페이지를 확인할 수 없습니다.","auth.error.auth_url_rejected":"공식 Anthropic 로그인 주소가 아니어서 차단했습니다.","auth.error.auth_timeout":"인증 프로세스가 시간 초과되었습니다.","auth.error.provider_timeout":"공급자 runtime 응답이 시간 초과되었습니다.","auth.error.runtime_unavailable":"공급자 runtime과 통신할 수 없습니다.","auth.error.provider_unavailable":"공급자 runtime과 통신할 수 없습니다.","auth.error.provider_rejected":"로그인이 완료되지 않았거나 공급자가 거부했습니다.","auth.error.final_verification_failed":"로그인 완료 후 최종 연결 상태를 확인하지 못했습니다.","auth.error.login_process_failed":"Claude 로그인 프로세스가 정상 완료되지 않았습니다.","auth.error.unsupported_output":"현재 버전의 인증 출력 형식을 인식할 수 없습니다.","auth.error.process_identity_mismatch":"인증 프로세스의 실행 환경이 서버와 일치하지 않습니다.","auth.error.unknown":"공급자 인증을 완료하지 못했습니다."
,"settings.unsavedCloseConfirm":"저장하지 않은 설정 변경사항이 있습니다. 닫을까요?","settings.closeTitle":"변경사항 저장?","settings.closeBody":"닫기 전에 저장할까요?","settings.saveClose":"저장","settings.discardClose":"버리기","settings.keepEditing":"취소","settings.notifications":"알림 설정","settings.globalSaved":"글로벌 설정을 저장했습니다.","settings.globalSavedPushSkipped":"글로벌 설정을 저장했습니다. 이 브라우저에서 알림 권한이 완료되지 않아 푸시 전송 설정은 그대로 둡니다.","settings.unsavedChanges":"저장하지 않은 변경사항이 있습니다.","settings.allSaved":"모든 변경사항이 저장되었습니다.","notification.disableAllConfirm":"모든 브라우저의 Web Push 구독을 해제할까요?","display.pathSettings":"경로 표시 설정"
,"billing.settings":"유료 크레딧 정책","billing.loadFailed":"유료 크레딧 정책을 불러오지 못했습니다.","billing.allowPaidCredits":"유료 크레딧 자동 사용 허용","billing.allowPaidCreditsBody":"포함 할당량이 소진되면 연결된 공급자 계정에서 유료 크레딧을 사용할 수 있을 때 묻지 않고 계속합니다.","billing.providerAccountNote":"Claudex Workhouse의 실행 허용 정책입니다. 크레딧을 구매하거나 공급자 결제를 활성화하지는 않습니다.","billing.promptTitle":"{provider} 포함 할당량을 모두 사용했습니다","billing.promptBody":"공급자 계정에 유료 크레딧이 설정되어 있다면 이 요청을 계속할까요?","billing.promptUnknownTitle":"{provider} 포함 할당량을 확인할 수 없습니다","billing.promptUnknownBody":"할당량 상태가 확인되지 않아 유료 사용 가능성이 있습니다. 그래도 이 요청을 계속할까요?","billing.promptNote":"처리되는 토큰에는 비용이 발생할 수 있으며 Claudex Workhouse는 공급자 잔액을 보장하지 않습니다.","billing.useOnce":"이번만 사용","billing.alwaysUse":"항상 허용","billing.cancelled":"유료 크레딧 사용을 취소했습니다.","billing.retryFailed":"유료 크레딧 승인 후 요청을 다시 실행하지 못했습니다."
,"claudeExecution.settings":"Claude Code 실행 설정","claudeExecution.loadFailed":"Claude Code 실행 설정을 불러오지 못했습니다.","claudeExecution.switchModelsOnFlag":"차단된 메시지에서 모델 자동 전환","claudeExecution.switchModelsOnFlagBody":"읽기 전용을 포함한 모든 권한 모드에서 Fable 안전 조치가 메시지를 차단하면 같은 대화의 지원되는 대체 모델로 자동 전환합니다.","claudeExecution.nextTurnNote":"Claudex Workhouse에서 시작하는 다음 Claude 요청부터 적용됩니다. 사용자 Claude Code 설정 파일은 변경하지 않습니다."
,"applicationUpdate.title":"Claudex Workhouse 업데이트","applicationUpdate.separate":"애플리케이션 업데이트는 Provider 런타임 업데이트와 별도로 적용됩니다.","applicationUpdate.installed":"설치 버전 {version}","applicationUpdate.method":"설치 방식: {method}","applicationUpdate.signature":"{key} · SHA {hash}","applicationUpdate.target":"Stable 대상 {version}","applicationUpdate.blocked":"활성 작업 {count}개 때문에 차단되었습니다.","applicationUpdate.snapshotRestart":"먼저 검증된 데이터 스냅샷을 만듭니다. 적용 중 서비스가 재시작됩니다.","applicationUpdate.sourceCheckout":"업데이트 요청을 접수했습니다. 소스 체크아웃을 릴리스 태그로 앞으로 감고 다시 빌드한 뒤 서비스가 재시작됩니다. 진행 기록은 logs/application-update-source.log에 남습니다.","applicationUpdate.confirm":"Claudex Workhouse {current} → {target} 업데이트를 적용할까요?\n\n활성 작업은 0개입니다. 검증된 스냅샷을 만든 뒤 서비스가 잠시 중단됩니다.","applicationUpdate.applying":"업데이트 준비 중…","applicationUpdate.restart":"업데이트 요청을 접수했습니다. host updater 적용 후 서비스가 재시작됩니다.","applicationUpdate.available":"사용 가능한 Claudex Workhouse 업데이트가 있습니다.","applicationUpdate.check":"본체 업데이트 확인","applicationUpdate.notUpdatable":"이 설치본은 서명된 업데이터가 관리하지 않습니다. 설치한 방식 그대로 업데이트하세요.","applicationUpdate.current":"Claudex Workhouse가 최신 버전입니다.","applicationUpdate.recent":"최근 업데이트 {source} → {target}: {state}","runtime.title":"런타임","runtime.updateAvailable":"사용 가능한 업데이트가 있습니다.","runtime.upToDate":"모두 최신 버전입니다.","runtime.currentVersion":"현재 버전","runtime.latestVersion":"최신 버전","runtime.updateConfirm":"{name} {current} → {latest} 업데이트를 실행할까요?\n실행 중인 작업은 중단되지 않습니다.","runtime.updating":"{name} 업데이트 중…","runtime.updated":"{name} 업데이트가 완료됐습니다.","runtime.updatingShort":"업데이트 중…","runtime.independentInstall":"독립 설치본 · 실행 중 작업은 업데이트의 영향을 받지 않음","runtime.checkUpdates":"업데이트 확인","runtime.latest":"최신 {version}","runtime.checkFailed":"업데이트 확인 실패","runtime.managedOfficial":"관리형 공식 독립 설치본","runtime.managementUnknown":"관리 정보 없음","runtime.badge.managed":"관리형","runtime.badge.external":"외부 설치","runtime.badge.api":"API 연결","runtime.externalInstalled":"외부에 설치된 CLI를 사용합니다.","runtime.externalVersionUnavailable":"실행 파일은 찾았지만 버전을 확인하지 못했습니다.","runtime.externalMissing":"실행 파일을 찾지 못했습니다.","runtime.externalBody":"Workhouse가 설치·업데이트를 관리하지 않습니다. 직접 설치해 주세요.","runtime.apiConfigured":"API 키가 설정되어 있습니다.","runtime.apiMissing":"API 키가 설정되지 않았습니다.","runtime.apiBody":"Claude Code 런타임을 공유합니다. 연결은 API 설정에서 관리합니다."
,"diagnostic.system":"시스템 진단","diagnostic.safeReport":"경로·이메일·토큰·prompt를 제외한 안전한 보고서","diagnostic.running":"진단 중","diagnostic.run":"진단 실행","diagnostic.copyReport":"진단 보고서 복사"
,"provider.noneConnected":"연결된 프로바이더가 없습니다","provider.noneConnectedBody":"새 세션을 시작하려면 설정 · 계정에서 프로바이더를 연결하세요. 기존 세션은 세션 목록에서 계속 열 수 있습니다.","provider.openConnections":"연결 설정 열기","provider.connectionChecking":"연결 상태를 확인하는 중입니다…","provider.connections":"공급자 연결","provider.connectionScope":"공급자 연결은 Claudex Workhouse 설치 전체에 적용됩니다. 여러 웹 사용자가 각자의 Claude 또는 Codex 계정을 연결하는 기능은 지원하지 않습니다.","provider.connectionNotVerified":"공급자 계정 연결이 확인되지 않았습니다. 터미널·환경변수 인증이 이미 구성됐다면 기존처럼 실행할 수 있습니다.","provider.codexSettings":"Codex 설정","provider.claudeSettings":"Claude 설정","provider.codexExecutionSettings":"Codex 실행 설정","provider.claudeExecutionSettings":"Claude Code 실행 설정"
,"execution.defaults":"기본 실행","execution.defaultAgent":"기본 에이전트","execution.provider-native":"Provider 격리","execution.provider-tool-restricted":"Provider 읽기 도구 · OS Sandbox 없음","execution.provider-native-no-sandbox":"Provider 자동 · OS Sandbox 없음","automation.level":"자동화 수준"
,"model.globalLoadFailed":"글로벌 모델 목록을 불러오지 못했습니다.","model.invalidId":"모델 ID 형식을 확인해 주세요.","model.default":"모델 기본","model.label":"모델","model.defaultLabel":"기본 모델","model.reasoningEffort":"추론 강도","model.speed":"속도","model.fastUsage":"Fast · 1.5× 사용량","model.globalList":"글로벌 모델 목록","model.globalListBody":"각 Provider에서 후보를 불러온 뒤 사용할 모델만 체크하세요. 글로벌 설정을 저장하면 체크하지 않은 모델은 모든 작업·대화·위임 모델 선택 목록에서 제외됩니다.","model.codexModels":"Codex 모델","model.claudeModels":"Claude 모델","model.load":"모델 불러오기","model.loading":"받는 중","model.discoveredOne":"{provider}에 새 모델 {model}이 추가됐어요.","model.discoveredMany":"{provider}에 새 모델 {count}개가 추가됐어요.","model.discoveredAction":"눌러서 모델 목록 확인","model.custom":"사용자 지정","model.customValidated":"검증됨 · 사용자 지정","model.codexRuntime":"Codex 런타임","model.claudeRuntime":"Claude 런타임","model.codexCustomId":"Codex 사용자 지정 모델 ID","model.claudeCustomId":"Claude 사용자 지정 모델 ID","model.customId":"사용자 지정 모델 ID","model.codexDisplayName":"Codex 표시 이름","model.claudeDisplayName":"Claude 표시 이름","model.displayNameOptional":"표시 이름 (선택)","model.validate":"실제 검증","model.validating":"검증 중","model.selectedDefault":"선택 모델의 기본값","model.codexDefaults":"Codex 기본값","model.claudeDefaults":"Claude 기본값","model.saveGlobalCodex":"글로벌 Codex 모델 목록을 저장해 주세요.","model.catalogDelayTitle":"Claude 모델 필터링 지연","model.catalogDelayBody":"현재 모델 선택을 유지합니다. Claudex Workhouse가 임의로 Opus로 바꾸지 않습니다.","model.catalogSelectionHeldTitle":"Claude 모델 선택 유지","model.catalogSelectionHeldBody":"런타임 목록에서 {models}을 확인하지 못했지만 자동 변경하지 않았습니다.","model.catalogRetry":"다시 확인","model.catalogFallbackState":"대체 목록 · 선택 유지"
,"delegation.settings":"위임 실행 설정","delegation.loadFailed":"위임 실행 설정을 불러오지 못했습니다.","delegation.toOtherProvider":"다른 Provider에게 위임","delegation.body":"대화에서 Claude 또는 Codex를 지정해 리뷰·작업을 맡길 때의 기본 실행 방식입니다. ‘일회성 CLI’나 ‘별도 세션’을 직접 말하면 해당 요청이 우선합니다.","delegation.loading":"위임 실행 설정을 불러오는 중…","delegation.launchMode":"실행 방식","delegation.managed":"관리 세션","delegation.directCli":"일회성 CLI","delegation.managedBody":"관리 세션은 Claudex Workhouse에 별도로 표시되고 재개할 수 있으며, 선택한 모델과 추론 강도가 세션에 고정됩니다.","delegation.codexBody":"설치된 Codex 카탈로그에서 지원하는 조합만 저장됩니다. 빈 값은 해당 런타임 기본값을 사용합니다."
,"character.settings":"캐릭터 설정","character.claudeOutfit":"Claude 외형","character.nicknameRequired":"Provider 애칭을 입력해 주세요.","character.loadFailed":"캐릭터 설정을 불러오지 못했습니다.","character.byProvider":"Provider별 캐릭터","character.scopeBody":"생성 시점의 설정을 세션에 고정합니다. 말투는 권한·승인·도구 사용·작업 정확도를 바꾸지 않습니다.","character.loading":"캐릭터 설정을 불러오는 중…","character.defaultFemale":"여성 캐릭터 기본","character.nickname":"애칭","character.toneLabel":"캐릭터 톤","character.conversationOnly":"대화 모드 전용","character.conversationOnlyBody":"해제하면 이후 단독·독립검토·교차검토·Assist에도 적용","character.customTone":"사용자 정의 톤","character.avatarOutfit":"아바타 외형","character.installedAssetsOnly":"서버에 설치된 감정 에셋만 표시합니다.","character.emotionIntensity":"감정 표현","character.emotion.subtle":"절제","character.emotion.natural":"자연스럽게","character.emotion.expressive":"풍부하게","character.codexTone":"Codex 톤","character.claudeTone":"Claude 톤","character.samePresetAsGlobal":"글로벌과 동일한 프리셋","character.avatarDisplay":"아바타 표시","character.avatarDisplayBody":"모든 화면의 캐릭터 이미지를 한 번에 업무용 이름 마크로 바꿉니다.","character.avatarDisplay.character":"캐릭터 이미지","character.avatarDisplay.nameMark":"업무용 이름 마크"
,"character.tone.default":"기본","character.tone.playful-school-friend":"장난기 많은 학원물 친구","character.tone.baby-talk-cutesy":"뜌따이","character.tone.flirty-friend":"플러팅하는 여사친","character.tone.coy-affection":"요망 모드","character.tone.tsundere":"츤데레","character.tone.sharp-tongue":"새침한 독설","character.tone.mesugaki-brat":"메스가키","character.tone.aristocratic-ojosama":"귀족 영애","character.tone.contempt-roleplay":"경멸 모드","character.tone.lewd-guardian-comedy":"음란마귀","character.tone.secretary":"비서 모드","character.tone.whale-girl":"고래 소녀","character.tone.custom":"사용자 설정"
,"error.TONE_SESSION_REQUIRED":"톤을 바꿀 세션을 먼저 열어 주세요.","error.TONE_CUSTOM_EMPTY":"글로벌 캐릭터 설정에서 사용자 설정 톤을 먼저 적어 주세요.","error.TONE_CONFLICT":"다른 화면에서 세션 톤이 바뀌었습니다. 새로고침 후 다시 선택해 주세요.","character.toneTarget":"대상: {title}","character.toneChooseSession":"톤을 바꿀 세션을 먼저 열어 주세요.","character.toneNextTurn":"다음 요청부터 적용됩니다. 진행 중인 응답은 바뀌지 않습니다.","character.toneCards":"캐릭터 톤 선택","character.toneFavorite":"빠른 전환에 고정","character.toneUnfavorite":"빠른 전환에서 빼기","character.toneFavoriteCount":"빠른 전환 {count}/{max}","character.toneFavoritesFull":"빠른 전환은 {max}개까지입니다. 하나를 빼고 고정하세요.","character.toneQuickTitle":"톤 빠른 전환","character.toneQuickEmpty":"고정한 톤이 없습니다. 전체 톤에서 별을 눌러 고정하세요.","character.toneQuickSlotEmpty":"빈 칸","character.toneScope":"적용 범위","character.toneScopeOnce":"한 번만","character.toneScopeSession":"이 세션 계속","character.toneShowAll":"전체 톤 보기","character.toneHideAll":"전체 톤 접기","character.toneReset":"기본으로 돌리기","character.toneCurrent":"현재: {tone}","character.toneCurrentDefault":"현재: 기본 톤","character.toneCustomEmpty":"사용자 설정 톤이 비어 있습니다. 캐릭터 설정에서 먼저 적어 주세요."
,"workspace.localFolder":"로컬 폴더","workspace.resumeNextRequestWithHandoff":"세션 기록은 유지되고 다음 요청부터 선택한 작업공간에서 재개됩니다. 다른 호스트로 바꾸려면 작업 인계를 사용하세요."
,"session.notFoundInTasks":"{provider} 세션을 현재 작업 목록에서 찾을 수 없습니다.","session.takeControlOwnedConfirm":"외부 프로세스가 종료된 것을 확인하고, 공식 resume로 Claudex Workhouse 소유의 새 프로세스를 시작할까요? 기존 프로세스의 소유권은 변경하지 않습니다.","session.externalOwnershipNoTakeover":"외부 프로세스의 소유권과 중지 권한은 가져오지 않습니다."
,"host.trustedAutoTaskConfirm":"이 호스트에서는 Workspace Sandbox를 사용할 수 없습니다.\n\n신뢰 호스트 자동 실행을 활성화하면 ‘자동’ 작업이 생성되지만, Workspace 경계는 OS 수준으로 강제되지 않고 Claudex Workhouse 서비스 사용자 권한으로 명령이 실행됩니다. 이 설정을 활성화하고 작업을 생성할까요?","host.trustedAutoTaskRequired":"자동 실행을 사용하려면 글로벌 설정 → 서버 및 Worker에서 ‘신뢰 호스트 자동 실행’을 활성화하거나 다른 자동화 수준을 선택하세요."
,"bulk.cannotDeleteRunningConversation":"실행 중인 대화는 삭제할 수 없습니다.","bulk.runningUnavailable":"실행 중 · 선택 불가","bulk.scopeAll":"전체 탭","bulk.scopeLinked":"연결","bulk.scopeClaude":"Claude","bulk.deleteProviderTitle":"{scope} 세션 {count}개 영구 삭제","bulk.deleteProviderBody":"선택한 공급자 세션 기록과 Claudex Workhouse 작업 기록은 복구할 수 없습니다.","bulk.deleteConversationTitle":"대화 세션 {count}개 영구 삭제","bulk.deleteConversationBody":"선택한 Claudex Workhouse 대화 기록과 연결된 Codex·Claude 세션은 복구할 수 없습니다.","bulk.deleteConversationAcknowledge":"위 내용을 확인했으며 대화와 연결 세션을 영구 삭제합니다.","bulk.deleteCollaborationWorkTitle":"협업 작업 {count}개 영구 삭제","bulk.deleteCollaborationWorkBody":"선택한 협업 기록과 그 안의 실제 공급자 작업 세션은 복구할 수 없습니다.","bulk.deleteCollaborationWorkAcknowledge":"위 내용을 확인했으며 협업 작업과 실제 작업 세션을 영구 삭제합니다."
,"collaboration.mode.conversationShort":"대화","collaboration.mode.legacyReview":"기존 순차 검토","collaboration.mode.unknown":"협업","collaboration.preview.independent":"서로의 의견을 보지 않는 독립검토","collaboration.preview.crossReview":"{depth}교차검토 · 예상 {count}회 호출","collaboration.depth.deepPrefix":"심층 ","collaboration.preview.legacyReview":"이전 버전에서 생성된 순차 검토","collaboration.preview.conversation":"대화 · {flow} · 친구 수다 · {round}/{max}라운드","collaboration.deleteLinkedWarning":"삭제 시 연결된 공급자 세션도 함께 삭제됩니다","collaboration.linked":"대화 연결"
,"conversation.userDefault":"사용자","conversation.userNickname":"사용자 호칭","conversation.userNicknameBody":"모델이 대화 속 사용자를 부를 때 사용할 이름입니다. 기본값은 사용자입니다.","conversation.participants":"참가자","conversation.readOnlyBody":"대화 모드 참가자는 항상 읽기 전용입니다. 아래 리뷰 도구를 켜도 파일 수정 권한은 부여되지 않습니다.","conversation.reviewTools":"코드·파일 리뷰 도구","conversation.reviewToolsBody":"필요할 때만 켜세요. 참가 모델이 선택한 작업공간에서 파일 검색·읽기와 Git 상태·diff·log 확인을 수행합니다. 파일 수정·커밋·푸시는 허용하지 않습니다.","conversation.flow":"진행","conversation.modelUserCall":"모델의 사용자 호출","conversation.modelUserCallPolicy":"자동 대화 사용자 호출 정책","conversation.modelUserCallBody":"비허가는 예정된 모든 턴이 끝날 때까지 모델의 조기 사용자 호출을 무시합니다. 허가하면 모델이 라운드 경계에서 사용자를 호출할 수 있습니다.","conversation.length":"대화 길이","conversation.lengthBody":"간결하게: 1–2문장 · 이모션 1회 / 풍부하게: 2–4문장 · 감정 전환 시 2–3회","conversation.newTone":"새 대화 캐릭터 톤","conversation.useGlobalTone":"글로벌 설정 그대로","conversation.chooseSessionTone":"이번 세션에서 선택","conversation.currentGlobalTone":"현재 글로벌 설정: {providers}. 같은 톤 프리셋 정의를 사용합니다.","conversation.maxRounds":"최대 라운드","conversation.maxRoundsPerModel":"모델별 최대 라운드","conversation.unlimited":"무제한","conversation.unlimitedCostWarning":"사용량과 비용이 계속 증가할 수 있습니다.","conversation.unlimitedLimitBody":"모델별 100회 안전 상한과 전체 8시간 제한이 적용됩니다.","conversation.unlimitedAcknowledge":"위험을 이해했으며 무제한 대화를 시작합니다.","conversation.turnCount":"{count}턴","conversation.followupPlaceholder":"후속 요청","conversation.untitled":"제목 없는 대화"
,"create.firstResponder":"첫 응답자","create.finalPrimary":"최종 정리 주 모델","create.firstDisplay":"첫 표시 모델","create.conversationParticipantsBody":"참가자는 같은 작업공간의 독립 세션으로 대화합니다.","create.reviewParticipantsBody":"Claude와 Codex가 선택한 원본을 검토합니다. 완전 자동 모델은 상호작용 확인에 필요한 관련 작업공간도 조사할 수 있습니다."
,"review.method":"검토 방식","review.needsTwoConnected":"교차·병렬 리뷰에는 연결된 프로바이더가 두 개 이상 필요합니다.","review.participantsBody":"검토에 참여할 모델을 2개 이상 선택하세요. 각 모델이 독립 검토한 뒤 서로의 결론을 교차 검증합니다.","review.independentBody":"선택한 모델들이 서로의 의견을 보지 않고 각각 검토합니다.","review.crossBody":"먼저 독립적으로 검토한 뒤 서로의 지적을 재검증합니다.","review.depth":"교차검토 깊이","review.basic":"기본","review.deep":"심층","review.basicBody":"독립검토 1회 + 상호 재검증 1회","review.deepBody":"독립검토 1회 + 상호 재검증 2회","review.finalization":"최종 정리","review.primaryTitle":"주 모델이 통합 정리·수정","review.primaryBody":"합의점과 이견을 정리하고 검증된 수정을 적용할 수 있습니다.","review.sideBySideTitle":"두 결론을 나란히 표시","review.sideBySideBody":"추가 모델 호출이나 파일 수정 없이 결론을 비교합니다.","review.rawTitle":"원문 유지","review.rawBody":"별도 정리나 파일 수정 없이 모든 검토 원문을 보존합니다.","review.applyFixes":"검토 후 주 모델이 검증된 수정과 테스트를 수행","review.readOnlyFixWarning":"주 모델이 읽기 전용이라 수정할 수 없습니다. 자동·확인 후 실행·완전 자동 중 하나를 선택하세요.","review.primaryFixesLast":"마지막에 주 모델만 수정합니다","review.resultsOnly":"검토 결과만 작성합니다","review.executionSummary":"독립·교차 검증 중에는 수정하지 않고, {result} · 예상 호출 {count}회","review.fullAutoExternalBody":"완전 자동 참가자는 sandbox 없이 관련 작업공간과 경로를 조사할 수 있습니다. 주 모델은 검증된 상호작용 수정에 필요한 외부 경로도 변경하고 경로와 이유를 보고합니다.","review.fullAutoWorkspaceBody":"완전 자동 참가자는 sandbox 없이 관련 작업공간과 경로를 조사할 수 있습니다. 주 모델이 완전 자동이 아니면 수정 범위는 선택한 작업공간으로 제한됩니다.","review.fullAutoAcknowledge":"Codex/Claude 검토에서 샌드박스 없이 명령을 실행하는 풀오토 위험을 확인했습니다."
,"permission.fullAutoRiskAcknowledge":"샌드박스 없이 명령을 실행하는 풀오토 위험을 확인했습니다.","task.copyId":"작업 ID 복사","task.label":"작업","task.stopOnlyConfirm":"이 작업만 중지할까요?","task.waitingOutput":"출력 대기 중"
,"handoff.received":"이 세션은 다른 작업에서 인계받았습니다.","handoff.sourceSession":"원본 세션 {id}","handoff.openSource":"원본 세션 열기","handoff.connectedTask":"이 작업은 다른 세션과 연결되어 있습니다.","handoff.workChainBody":"작업 체인에서 인계·검토 관계를 확인할 수 있습니다.","handoff.viewWorkChain":"작업 체인 보기","handoff.workChain":"작업 체인"
,"assist.otherRunningTitle":"현재까지의 대화 스냅샷을 상대 모델에게 한 번 읽기 전용으로 요청","assist.otherTitle":"상대 모델에게 한 번 보조 의견 요청","assist.askOpinion":"{name}에게 의견 묻기","assist.reviewOnce":"{name} 보조 검토 1회","assist.opinionOnce":"{name} 보조 의견 1회","assist.opinionDialogTitle":"{name} · Codex 보조 의견","assist.otherBody":"상대 공급자의 새 실제 세션을 읽기 전용으로 한 번 실행합니다. 결과는 자동으로 원 세션에 전달되지 않습니다.","assist.otherRunningBody":"상대 공급자의 새 실제 세션을 읽기 전용으로 한 번 실행하고 현재까지의 대화 스냅샷을 전달합니다. 결과는 자동으로 원 세션에 전달되지 않습니다."
,"common.email":"이메일","git.credentialsBody":"Git/GitHub 자격 증명은 실행 호스트에 저장됩니다. 토큰 입력값은 연결할 때 한 번만 전달하며 Claudex Workhouse DB에 저장하지 않습니다.","git.tokenTitle":"개인 액세스 토큰으로 연결","git.tokenBody":"토큰 소유 계정을 먼저 확인한 뒤 이 호스트의 GitHub CLI 자격 증명 저장소에 연결합니다.","git.tokenConnectedStatus":"토큰 연결됨","git.tokenConnectedAccount":"{username} · {protocol} · 이 호스트에서 사용 중","git.noAccessibleRepos":"이 토큰으로 조회되는 저장소가 없습니다.","git.repoAccessHint":"연결은 정상입니다. GitHub 계정에 저장소가 없거나 토큰의 저장소 접근 범위에 포함되지 않은 경우 목록이 비어 보입니다.","git.tokenGuideTitle":"토큰 발급 순서","git.tokenGuideStep1":"아래 버튼으로 GitHub 토큰 생성 페이지를 엽니다.","git.tokenGuideStep2":"이름은 Claudex Workhouse처럼 알아보기 쉽게 적고 만료일을 선택합니다.","git.tokenGuideStep3":"Classic 토큰에서 <code>repo</code>, <code>read:org</code>, <code>gist</code> 권한을 선택합니다.","git.tokenGuideStep4":"토큰을 생성해 즉시 복사한 뒤 아래 입력칸에 한 번만 붙여넣습니다.","git.createClassicToken":"GitHub에서 토큰 만들기","git.tokenOfficialGuide":"공식 발급 설명","git.fineGrainedCaution":"이 GitHub CLI 저장 방식은 Classic PAT와 위 세 권한을 기준으로 합니다. Fine-grained PAT는 저장소 범위 때문에 일부 목록·Git 작업이 제한될 수 있습니다. 필요한 기간만 설정하고 토큰을 다른 곳에 공유하지 마세요.","git.expectedUsername":"예상 GitHub 사용자명","git.usernamePlaceholder":"예: octocat","git.personalAccessToken":"개인 액세스 토큰","git.tokenPlaceholder":"토큰 붙여넣기","git.protocol":"Git 프로토콜","git.protocolHttps":"HTTPS","git.protocolSsh":"SSH","git.connectWithToken":"토큰으로 연결","git.updateToken":"토큰 갱신","git.tokenConnecting":"확인·연결 중…","git.tokenStorageNote":"토큰은 화면·응답·감사 로그·Claudex Workhouse DB에 저장하지 않습니다. GitHub CLI가 OS 자격 증명 저장소를 사용하며, 저장소가 없으면 호스트 파일로 대체할 수 있습니다.","git.tokenLocalOnly":"원격 호스트의 토큰은 해당 Desktop Worker의 로컬 설정 화면에서 입력해야 합니다.","git.tokenConnected":"GitHub 계정 {username}을 연결했습니다.","git.notInstalled":"설치되지 않음","git.keyCount":"키 {count}개","git.noLoadedKey":"불러온 키 없음","error.REQUEST_TIMEOUT":"요청 시간이 초과되었습니다. 다시 시도해 주세요. ({seconds}초)"
,"workspace.viewTabs":"Workspace 보기","workspace.viewerLayout":"뷰어 배치","workspace.layoutWindow":"기본 창","workspace.layoutColumns":"좌우 반반","workspace.layoutRows":"위아래 반반","workspace.layoutFullscreen":"전체 화면","embeddedApp.reload":"새로고침","embeddedApp.openNewTab":"새 탭에서 열기","embeddedApp.loading":"{name} 불러오는 중…","embeddedApp.unavailable":"{name}에 연결하지 못했습니다","embeddedApp.unavailableBody":"서버에서 앱이 실행 중인지 확인한 뒤 다시 시도하세요.","embeddedApp.frameTitle":"{name} 앱 화면","workspace.reverseColumns":"세션과 뷰어 좌우 바꾸기","workspace.reverseRows":"세션과 뷰어 위아래 바꾸기","workspace.expandFileList":"파일 목록 펼치기","workspace.collapseFileList":"파일 목록 접기","workspace.lineWrap":"자동 줄바꿈","workspace.openFile":"파일 열기","workspace.filePathUnresolved":"이전 기록의 파일 경로를 안전하게 확인할 수 없습니다.","workspace.notFound":"작업공간을 찾을 수 없습니다.","workspace.relatedSessions":"관련 세션","workspace.sourceSession":"원본 세션","workspace.editorActiveSessions":"이 작업공간에서 세션 {count}개가 작업 중","workspace.editorUnsaved":"저장되지 않음","workspace.editorDiscardConfirm":"저장하지 않은 파일 변경을 버릴까요?","workspace.editorPathUnavailable":"파일 경로를 확인할 수 없습니다.","workspace.editorConflictTitle":"편집 중 파일이 변경됐습니다","workspace.editorConflictBody":"편집 시작본, 디스크 최신본과 내 초안을 비교한 뒤 선택하세요.","workspace.editorBase":"편집 시작본","workspace.editorLatest":"디스크 최신본","workspace.editorMine":"내 편집본","workspace.editorLatestChanged":"최신본 변경 줄 {count}개","workspace.editorMineChanged":"내 변경 줄 {count}개","workspace.editorUseLatest":"최신본 사용","workspace.editorManualMerge":"직접 합치기","workspace.editorOverwriteMine":"내 편집본으로 덮어쓰기"
,"quota.retrying":"자동으로 다시 시도합니다"
,"host.unregisterWorkspace":"등록 해제","host.claudexWorkhouseWorkspaceLocked":"Claudex Workhouse 작업공간 · 수정 불가"
,"runtime.autoUpdate":"자동 업데이트","runtime.autoUpdateBody":"업데이트 발견 시 이 런타임을 자동으로 설치합니다.","runtime.autoUpdateUnavailable":"관리형 독립 설치본에서만 사용할 수 있습니다.","runtime.autoUpdateEnabled":"{name} 자동 업데이트를 켰습니다.","runtime.autoUpdateDisabled":"{name} 자동 업데이트를 껐습니다.","runtime.toastAvailable":"{name} 새 업데이트가 있어요.","runtime.toastAvailableDetail":"{version} 버전을 사용할 수 있습니다.","runtime.toastCompleted":"{name} 자동 업데이트 완료!","runtime.toastCompletedDetail":"{version} 버전이 적용됐습니다.","runtime.toastFailed":"{name} 자동 업데이트에 실패했어요.","runtime.toastFailedDetail":"{version} 업데이트를 다시 확인해 주세요."
,"model.catalogCheckingTitle":"Claude 모델 필터 확인 중…","model.catalogCheckingBody":"Claude Code 모델 선택기 응답을 기다리는 중입니다. 응답 후 사용 가능 목록 필터와 자동 대체를 적용합니다.","model.catalogTransitionTitle":"필터링으로 Claude 모델 자동 변경","model.catalogTransitionBody":"새 런타임 목록에서 이전 선택이 제외되어 변경했습니다: {models}.","model.catalogTransitionFallbackBody":"Claude 모델 선택기 응답이 지연되거나 실패해 대체 목록으로 변경했습니다: {models}.","model.catalogFallbackBody":"Claude 모델 선택기 응답이 지연되거나 실패했습니다. 대체 모델 목록으로 표시·필터링 중입니다.","model.catalogFallbackFilteredState":"대체 목록 · 필터 적용"
,"collaboration.manageParticipants":"대화 모델 관리","collaboration.participantsNow":"현재 대화 모델","collaboration.eject":"퇴출","collaboration.load":"불러오기","collaboration.ejectModel":"{provider} 대화에서 퇴출","collaboration.loadModel":"{provider} 대화로 불러오기","collaboration.ejectConfirm":"{provider}을(를) 대화에서 퇴출할까요? 이전 발언과 실제 공급자 세션은 보존됩니다.","collaboration.changeParticipantsWhenWaiting":"현재 응답이 끝난 뒤 모델을 바꿀 수 있습니다."
,"attachment.promptInstruction":"[첨부 파일 — 필요 시 파일 도구로 읽어 참고할 것]","model.standard":"일반","model.fast":"빠르게","approval.provider":"공급자","approval.access":"접근 권한","approval.ttl":"남은 시간","context.tokens":"{count} 토큰","tokens.outputExact":"총 {count} 토큰","tokens.outputEstimated":"총 약 {count} 토큰","tokens.outputReasoning":"추론 토큰 {count}개 포함","workspace.viewer":"뷰어","workspace.editor":"수정기","workspace.diff":"변경 비교","workspace.diffRemoved":"삭제","workspace.diffAdded":"추가","workspace.editorChangedLines":"변경된 줄 {count}개","workspace.editorPosition":"{line}행, {column}열","git.merge":"병합","git.rebase":"리베이스","git.clean":"변경 없음","git.githubCli":"GitHub CLI","git.credentialHelper":"자격 증명 도우미","git.sshAgent":"SSH 에이전트","session.source.direct":"직접 실행","session.ownership.externalCx":"외부 cx","session.ownership.externalCodex":"외부 Codex","chain.relation.resume":"재개","chain.relation.handoff":"인계","chain.relation.review":"검토","chain.relation.review-return":"검토 후 반환","execution.compatibility":"호환 실행","status.connecting":"연결 중…","status.degraded":"성능 저하","status.unknown":"알 수 없음","collaboration.draft":"초안","collaboration.starting":"시작 중","collaboration.waiting-user":"사용자 응답 대기","collaboration.waiting-approval":"승인 대기","collaboration.failed":"실패","collaboration.cancel-requested":"취소 요청됨","collaboration.cancelled":"취소됨","collaboration.stop-unconfirmed":"중지 확인 필요","collaboration.archived":"보관됨","collaboration.queued":"대기열","collaboration.timed-out":"시간 초과","task.status.draft":"초안","task.status.cancel-requested":"취소 요청됨","task.status.stop-unconfirmed":"중지 확인 필요","task.status.waiting-approval":"승인 대기","task.status.waiting-user":"사용자 응답 대기","assist.defaultActivePrompt":"진행 중인 {provider} 세션의 현재 스냅샷을 읽기 전용으로 검토해 주세요.\n\n{content}","assist.defaultCompletedPrompt":"{provider} 작업 결과를 읽기 전용으로 검토해 주세요.\n\n{content}","assist.sessionTitle":"{title} · 보조 검토"
,"build.running":"빌드 중","build.completed":"빌드 완료","build.failed":"빌드 실패","build.logs":"빌드 로그","build.exitCode":"종료 코드 {code}","build.lessThanSecond":"1초 미만","build.seconds":"{count}초","build.minutes":"{count}분 {seconds}초","build.phase.preparing":"빌드 준비","build.phase.typeChecking":"타입 검사","build.phase.compiling":"컴파일","build.phase.bundling":"번들 생성","build.phase.packaging":"패키징","build.phase.finalizing":"마무리"
,"settings.infrastructure":"서버 및 Worker"
,"workspace.managementBody":"Project, Workspace Root, 등록 경로와 로컬·원격 작업 위치를 관리합니다.","workspace.executionLocation":"실행 위치"
,"infrastructure.title":"서버 및 실행 장치","infrastructure.body":"서버 정보, Worker 연결, 진단과 지원되는 설치 계획을 관리합니다.","infrastructure.mainServer":"메인 서버","infrastructure.role.mainServer":"메인 서버","infrastructure.role.worker":"Worker"
,"infrastructure.connection.online":"온라인","infrastructure.connection.offline":"오프라인","infrastructure.connection.connecting":"연결 중","infrastructure.connection.unknown":"연결 상태 알 수 없음","infrastructure.connection.disabled":"비활성화"
,"infrastructure.health.healthy":"정상","infrastructure.health.warning":"주의","infrastructure.health.failed":"실패","infrastructure.health.unknown":"건강 상태 알 수 없음"
,"infrastructure.check.passed":"통과","infrastructure.check.warning":"주의","infrastructure.check.failed":"실패","infrastructure.check.skipped":"건너뜀"
,"infrastructure.healthCheck.server.process":"Claudex 서버 프로세스","infrastructure.healthCheck.server.http-health":"HTTP health endpoint","infrastructure.healthCheck.database.ping":"SQLite 접근","infrastructure.healthCheck.database.quick-check":"SQLite quick_check","infrastructure.healthCheck.database.worker":"SQLite Worker","infrastructure.healthCheck.storage.data-writable":"데이터 디렉터리 쓰기","infrastructure.healthCheck.storage.spool-writable":"NDJSON spool 쓰기","infrastructure.healthCheck.storage.free":"남은 저장공간","infrastructure.healthCheck.server.version":"현재 버전","infrastructure.healthCheck.server.install-method":"설치 방식","infrastructure.healthCheck.server.internal-url":"내부 URL","infrastructure.healthCheck.server.external-url":"외부 URL","infrastructure.healthCheck.server.external-connectivity":"외부 HTTP health endpoint","infrastructure.healthCheck.server.external-sse":"외부 SSE 연결 계층","infrastructure.healthCheck.server.external-websocket":"외부 Worker WebSocket endpoint","infrastructure.healthCheck.transport.sse":"내부 SSE 연결 계층","infrastructure.healthCheck.transport.websocket":"내부 Worker WebSocket endpoint","infrastructure.healthCheck.server.owner-claim":"서버 관리자 등록","infrastructure.healthCheck.worker.local":"로컬 Worker 역할","infrastructure.healthCheck.workspace.access":"Workspace 접근","infrastructure.healthCheck.worker.connection":"Worker 연결","infrastructure.healthCheck.worker.protocol":"Worker protocol version","infrastructure.healthCheck.worker.version":"Worker 버전","infrastructure.healthCheck.worker.platform":"운영체제와 아키텍처","infrastructure.healthCheck.runtime.claude":"Claude Code 실행 파일","infrastructure.healthCheck.runtime.codex":"Codex 실행 파일","infrastructure.healthCheck.provider.claude.auth":"Claude 인증","infrastructure.healthCheck.provider.codex.auth":"Codex 인증","infrastructure.healthCheck.tool.git":"Git","infrastructure.healthCheck.tool.github-cli":"GitHub CLI","infrastructure.healthCheck.worker.spool":"Worker event spool","infrastructure.healthCheck.worker.storage.free":"Worker 남은 저장공간","infrastructure.healthCheck.worker.recent-tasks":"최근 작업 실패","infrastructure.healthCheck.worker.execution-ready":"실행 가능 상태"
,"infrastructure.checkSummary.passed":"검사를 정상적으로 통과했습니다.","infrastructure.checkSummary.warning":"확인이 필요한 항목입니다. 상세 내용과 해결 방법을 확인하세요.","infrastructure.checkSummary.failed":"검사에 실패했습니다. 상세 내용과 해결 방법을 확인하세요.","infrastructure.checkSummary.skipped":"적용 대상이 아니거나 검사를 실행하지 못했습니다."
,"infrastructure.remediation.retry":"다시 확인","infrastructure.remediation.restart-service":"서비스 다시 시작","infrastructure.remediation.rediscover-binary":"실행 파일 다시 찾기","infrastructure.remediation.open-settings":"설정 열기","infrastructure.remediation.documentation":"도움말 열기"
,"infrastructure.operatingSystem":"운영체제","infrastructure.architecture":"아키텍처","infrastructure.architecture.x64":"x64","infrastructure.architecture.arm64":"arm64","infrastructure.appVersion":"앱 버전","infrastructure.installMethod":"설치 방식","infrastructure.internalAddress":"내부 주소","infrastructure.externalAddress":"외부 주소","infrastructure.notConfigured":"설정하지 않음","infrastructure.serverUnavailable":"메인 서버 정보를 확인할 수 없습니다."
,"infrastructure.executionDevices":"실행 장치","infrastructure.executionDevicesBody":"각 호스트의 연결 상태와 건강 상태를 나누어 표시합니다.","infrastructure.noExecutionDevices":"등록된 실행 장치가 없습니다.","infrastructure.addDevice":"장치 추가","infrastructure.connectWorker":"실행 Worker 연결","infrastructure.connectWorkerBody":"Windows 또는 Linux Worker용 일회용 코드를 생성합니다.","infrastructure.installServer":"새 메인 서버 설치","infrastructure.installServerBody":"NAS 또는 Linux용 검증된 Docker Compose 계획을 생성합니다. 현재 서버가 새 서버를 원격 제어하지 않습니다.","infrastructure.workerPlatform":"Worker 플랫폼","infrastructure.platform.windows":"Windows","infrastructure.platform.linux":"Linux","infrastructure.windowsWorkerBody":"현재 사용자로 실행되는 portable Worker를 다운로드한 뒤 일회용 코드로 연결합니다.","infrastructure.linuxWorkerBody":"현재 사용자로 portable Worker를 실행합니다. root 권한이 필요하지 않습니다.","infrastructure.createPairing":"10분 pairing code 생성","infrastructure.workerCommand":"Worker 연결 명령","infrastructure.linuxCommand":"Linux Worker 명령"
,"infrastructure.platform":"플랫폼","infrastructure.platform.synology":"Synology DSM","infrastructure.platform.qnap":"QNAP","infrastructure.platform.docker-nas":"Docker NAS","infrastructure.dataPath":"데이터 위치","infrastructure.publicAccess":"외부 접속","infrastructure.publicAccess.local":"로컬 네트워크만","infrastructure.publicAccess.cloudflare":"기존 Cloudflare Tunnel","infrastructure.publicAccess.tailscale":"기존 Tailscale","infrastructure.publicAccess.custom":"직접 설정한 도메인·역방향 프록시","infrastructure.localWorkerRole":"이 서버를 Worker로도 사용","infrastructure.localWorkerRoleBody":"Workspace 권한을 바꾸지 않고 NAS 또는 Linux 호스트에서 Provider runtime을 실행할 수 있습니다.","infrastructure.advanced":"고급 설정","infrastructure.port":"내부 포트","infrastructure.autoDetect":"자동 감지","infrastructure.generatePlan":"설치 계획 생성","infrastructure.generatingPlan":"설치 계획 생성 중…","infrastructure.planReady":"설치 계획 준비 완료","infrastructure.generatedFiles":"생성 파일","infrastructure.installCommand":"한 번 실행할 설치 명령","infrastructure.downloadBundle":"설치 꾸러미 다운로드","infrastructure.imageDigest":"이미지 digest","infrastructure.artifactDigest":"artifact digest","infrastructure.manifestSignature":"manifest 서명","infrastructure.noRemoteAdmin":"Docker socket, SSH 비밀번호 또는 관리자 비밀번호가 필요하지 않습니다.","infrastructure.releaseMetadataRequired":"이 서버에 공식 서명 릴리스 정보가 설정되지 않았습니다. 설치 꾸러미를 생성하기 전에 릴리스 manifest를 설정하세요."
,"infrastructure.runDiagnostics":"진단 실행","infrastructure.diagnosing":"진단 중…","infrastructure.diagnosticResults":"진단 결과","infrastructure.noDiagnosticChecks":"진단 결과에 검사 항목이 없습니다.","infrastructure.lastDiagnostic":"최근 진단","infrastructure.downloadFile":"{name} 다운로드","infrastructure.sha256":"SHA-256","infrastructure.signingFingerprint":"서명 키 fingerprint","infrastructure.downloadSupportBundle":"안전한 진단 꾸러미 다운로드","infrastructure.supportBundlePreparing":"안전한 진단 꾸러미 준비 중…","infrastructure.supportBundleReady":"자격증명, 계정 식별자, 절대 경로를 제외한 안전한 진단 꾸러미를 다운로드했습니다.","infrastructure.supportBundleInvalid":"서버가 잘못된 진단 꾸러미를 반환했습니다."
,"infrastructure.targetServerOrigin":"대상 서버 접속 주소","infrastructure.targetServerOriginPlaceholder":"http://192.168.0.10:8787","infrastructure.serverOriginHelp.local-only":"관리자 등록에 사용할 휴대폰이나 브라우저가 접근할 수 있는 LAN 주소와 선택한 포트를 입력하세요.","infrastructure.serverOriginHelp.cloudflare-existing":"기존 Cloudflare Tunnel의 HTTPS 공개 주소를 입력하세요.","infrastructure.serverOriginHelp.tailscale-existing":"접근 가능한 HTTPS Tailscale MagicDNS, .ts.net 또는 tailnet IP 주소를 입력하세요.","infrastructure.serverOriginHelp.custom-reverse-proxy":"도메인이나 역방향 프록시에서 새 서버로 연결한 HTTPS 주소를 입력하세요.","infrastructure.serverOriginRequired":"새 서버의 관리자 등록 페이지를 열 주소를 입력하세요.","infrastructure.serverOriginInvalid":"자격증명, 경로, query, fragment가 없는 하나의 HTTP(S) origin을 입력하세요.","infrastructure.serverOriginReachable":"loopback 또는 wildcard 주소는 관리자 등록에 사용할 장치에서 접근할 수 없습니다.","infrastructure.serverOriginHttps":"이 외부 접속 방식에는 HTTPS 대상 주소가 필요합니다.","infrastructure.serverOriginPrivateHttp":"일반 HTTP는 사설 LAN hostname이나 주소에만 사용할 수 있습니다."
,"ownerClaim.title":"이 Workhouse의 관리자 설정","ownerClaim.body":"처음 한 번만 사용할 기기를 관리자로 등록하면 됩니다.","ownerClaim.localBody":"다른 기기에서 관리하려면 QR 코드나 연결 주소를 사용하세요.","ownerClaim.thisDeviceTitle":"이 PC에서 계속하기","ownerClaim.thisDeviceBody":"지금 사용 중인 브라우저를 관리자로 등록하고 초기 설정을 계속합니다.","ownerClaim.continueThisDevice":"이 PC를 관리자로 등록하고 계속","ownerClaim.otherDeviceTitle":"다른 기기에서 관리하려면","ownerClaim.otherDeviceBody":"관리할 휴대폰이나 다른 PC에서 QR 코드를 스캔하거나 아래 연결 주소를 여세요.","ownerClaim.technicalDetails":"서버 확인 정보","ownerClaim.scanning":"관리자 설정 확인 중…","ownerClaim.expiresIn":"등록 링크 유효 시간 {time}","ownerClaim.fingerprint":"서버 확인 코드","ownerClaim.copyLink":"연결 주소 복사","ownerClaim.renew":"새 등록 링크 만들기","ownerClaim.renewing":"새 등록 링크 만드는 중…","ownerClaim.completing":"관리자로 등록하는 중…","ownerClaim.complete":"관리자 설정 완료","ownerClaim.expired":"등록 시간이 만료되었습니다. 새 등록 링크를 만들어 주세요.","ownerClaim.mismatch":"서버 확인 코드가 등록 정보와 일치하지 않습니다.","ownerClaim.invalidLink":"관리자 등록 주소가 잘못되었거나 필요한 정보가 없습니다.","ownerClaim.localOnly":"서버가 설치된 PC에서 Workhouse를 열어 관리자 설정을 시작하세요.","ownerClaim.ready":"Claudex Workhouse 준비 완료"
,"infrastructure.temp.title":"임시 저장소","infrastructure.temp.body":"이 Workhouse 서비스 계정이 만든 임시 파일을 확인하고 안전하게 정리합니다.","infrastructure.temp.used":"사용 중","infrastructure.temp.serviceOwned":"서비스 소유","infrastructure.temp.safeToDelete":"삭제 가능","infrastructure.temp.free":"여유 공간","infrastructure.temp.usage":"임시 파일시스템 사용량","infrastructure.temp.deleteSelected":"선택 삭제 ({count})","infrastructure.temp.emptySafe":"안전하게 tmp 비우기","infrastructure.temp.deleting":"삭제 중…","infrastructure.temp.safety":"서비스 계정 소유의 일반 파일과 디렉터리만 삭제합니다. 사용 중이거나 최근 변경된 항목, 다른 파일시스템, 특수 파일, 다른 사용자 소유 항목은 보호합니다.","infrastructure.temp.select":"{name} 선택","infrastructure.temp.kind.file":"파일","infrastructure.temp.kind.directory":"디렉터리","infrastructure.temp.kind.other":"특수 파일","infrastructure.temp.deletable":"삭제 가능","infrastructure.temp.blocked.different-owner":"다른 사용자 소유","infrastructure.temp.blocked.special-file":"특수 파일","infrastructure.temp.blocked.recent":"최근 변경됨","infrastructure.temp.blocked.open":"사용 중","infrastructure.temp.blocked.cross-device":"마운트된 저장소","infrastructure.temp.blocked.scan-limit":"항목 수 초과","infrastructure.temp.blocked.protected":"보호됨","infrastructure.temp.noLinkedSession":"일치하는 세션 기록 없음","infrastructure.temp.empty":"임시 항목이 없습니다.","infrastructure.temp.linkageNote":"관련 세션은 로컬 작업 기록 {count}개와 최근 이벤트에서 찾은 참고 정보이며, 파일 소유권을 뜻하지 않습니다.","infrastructure.temp.scanning":"임시 저장소 확인 중…","infrastructure.temp.deleteConfirm":"임시 항목 {count}개({size})를 삭제할까요? 되돌릴 수 없습니다.","infrastructure.temp.deleted":"{count}개를 삭제해 {size}를 확보했습니다.","infrastructure.temp.deletedPartial":"{count}개를 삭제해 {size}를 확보했지만 {failed}개는 삭제하지 못했습니다."
,"infrastructure.temp.managedPath":"관리 경로","infrastructure.temp.managedPaths":"관리 중인 런타임 경로","infrastructure.temp.rootCount":"런타임 경로 {count}개","infrastructure.temp.protected":"보호됨","infrastructure.temp.workhouseRuntime":"Workhouse 런타임","infrastructure.temp.workspaceRuntime":"작업공간 런타임","infrastructure.temp.automaticPolicy":"작업 종료 후 {taskRetention}, 기타 임시파일 {retention} 보존 · {interval}마다 정리 · 최대 {max}","infrastructure.temp.scan":"임시 저장소 검사","infrastructure.temp.rescan":"다시 검사","infrastructure.temp.notScanned":"아직 검사하지 않았습니다. 임시 세션 파일을 확인할 때만 검사를 시작하세요.","infrastructure.temp.stale":"캐시된 결과입니다. 현재 용량을 기준으로 작업하기 전에 다시 검사하세요.","infrastructure.temp.safetyRecognized":"등록된 로컬 작업공간과 연결된 프로세스가 선언한 전용 런타임 경로만 관리합니다. 사용 중, 최근 변경, 마운트, 특수 파일, 다른 사용자 항목은 보호하며 시스템 공용 TMP에서는 식별된 산출물만 삭제할 수 있습니다.","infrastructure.temp.blocked.unrecognized":"세션 파일로 식별되지 않음","infrastructure.temp.deleteAllRecognized":"삭제 가능한 세션 파일 모두 삭제"
,"vscode.contextTitle":"VS Code 문맥","vscode.contextSummary":"선택 {selection}자 · 진단 {diagnostics}개","vscode.workspaceNotFound":"VS Code Workspace가 Workhouse에 등록되어 있지 않습니다: {path}"
,"preset.syncConflict":"이 기기와 서버의 프리셋 값이 다릅니다.","preset.syncConflictBody":"서버 {server}개 · 이 기기 {local}개 · 병합 미리보기 {merged}개","preset.mergeDropped":"한도 때문에 {count}개는 병합에서 제외됩니다.","preset.mergeDeleted":"이전 동기화 후 삭제된 {count}개는 병합에서 제외됩니다.","preset.mergeDropConfirm":"프리셋 한도 때문에 {count}개가 제외됩니다. 계속할까요?","preset.limitReached":"사용자 프리셋은 최대 {count}개까지 저장할 수 있습니다.","preset.promptTooLong":"프리셋 요청은 최대 {count}자까지 저장할 수 있습니다.","preset.syncRetryLater":"최근 동기화가 실패했습니다. 잠시 후 다시 시도합니다.","preset.serverRecovered":"손상된 서버 프리셋에서 유효한 항목만 복구했습니다.","preset.useServer":"서버 값 사용","preset.mergeSave":"병합 후 저장","preset.title":"요청 프리셋","rev3Composer.attachMenu":"첨부 메뉴","rev3Composer.attachFile":"파일 · 스크린샷 첨부","rev3Composer.attachCloud":"클라우드에서 가져오기","polishCreate.disconnectedPrompt":"프로바이더 연결 후 요청을 입력할 수 있습니다…","preset.saveCurrent":"프리셋 저장","preset.namePrompt":"프리셋 이름","preset.delete":"{name} 삭제","recommend.title":"추천 설정","recommend.code":"코드 변경 요청으로 판단했습니다","recommend.review":"독립 검증 요청으로 판단했습니다","recommend.explanation":"설명·문서 작업으로 판단했습니다","recommend.default":"일반 작업으로 판단했습니다","recommend.apply":"추천 적용"
,"managedSchedule.list":"예약된 위임 작업","managedSchedule.startAt":"시작 예정","managedSchedule.requestedBy":"요청 세션","managedSchedule.startNow":"지금 시작","managedSchedule.cancel":"예약 취소","managedSchedule.retry":"다시 시도","managedSchedule.dismiss":"지우기","managedSchedule.startNowConfirm":"예약된 위임 작업을 지금 시작할까요?","managedSchedule.cancelConfirm":"이 예약을 취소할까요? 시작되지 않은 작업은 실행되지 않습니다.","managedSchedule.status.scheduled":"예약됨","managedSchedule.status.starting":"시작 중","managedSchedule.status.failed":"시작 실패","quotaReservation.list":"한도 회복 대기 작업","quotaReservation.retry":"다시 대기","quotaReservation.startNow":"지금 시작","quotaReservation.afterReset":"한도 초기화 후 시작","quotaReservation.cancel":"예약 취소","quotaReservation.currentUsage":"현재 사용률","quotaReservation.startNowConfirm":"예약 작업을 지금 시작할까요? 현재 유료 크레딧 규칙은 그대로 적용됩니다.","quotaReservation.nextCheck":"예상 확인","quotaReservation.lastCheck":"최근 한도 확인","quotaReservation.status.waiting-quota":"한도 대기","quotaReservation.status.claiming":"실행 선점 중","quotaReservation.status.starting":"시작 중","quotaReservation.status.started":"시작됨","quotaReservation.status.cancelled":"취소됨","quotaReservation.status.failed":"실패"
,"quick.title":"즉시 작업","quick.advanced":"상세 설정","quick.run":"바로 시작"
,"session.controls":"작업 메뉴","session.expandControls":"작업 메뉴 펼치기","session.collapseControls":"작업 메뉴 접기"
,"outcome.title":"결과 요약","outcome.completed":"완료 요약","outcome.failed":"작업이 멈춘 이유","outcome.aiSummary":"AI 요약 · 모델 자기보고","outcome.files":"변경 파일","outcome.images":"생성·변경 이미지","outcome.openImage":"이미지 크게 보기: {file}","outcome.tests":"검증 결과","outcome.noFiles":"기록에서 파일 변경 근거를 찾지 못했습니다.","outcome.noTests":"테스트·빌드 실행 근거가 없습니다.","outcome.check.passed":"확인된 성공","outcome.check.failed":"확인된 실패","outcome.check.running":"실행 중","outcome.check.unverified":"완료 · 성공 여부 미확인","outcome.show":"결과 요약 보기","outcome.hide":"결과 요약 숨기기","outcome.viewDetails":"전체 결과 보기","outcome.hideDetails":"결과 접기","outcome.badgeCompleted":"완료","outcome.badgeSummary":"결과 요약","outcome.badgeFailed":"실패"
,"display.userInputNotifications":"사용자 답변 요청 알림","display.userInputNotificationsBody":"에이전트가 질문하고 답을 기다릴 때 알립니다"
,"conclusion.title":"대화 결론 Markdown","conclusion.body":"첫 화자가 초안하고 둘째 화자가 대조·보완합니다.","conclusion.twoProviders":"검토된 결론을 만들려면 provider 두 개를 불러오세요.","conclusion.create":"Markdown 생성","conclusion.creating":"초안·보완 중…","conclusion.ready":"생성됨: {path}","conclusion.confirm":"{path}에 새 파일을 만들까요? 기존 파일은 덮어쓰지 않습니다.","conclusion.view":"뷰어로 보기","conclusion.download":"다운로드","conclusion.delete":"파일 삭제","conclusion.deleting":"삭제 중…","conclusion.deleteConfirm":"{path} 파일을 삭제할까요? 워크스페이스에서 제거되며 Workhouse에서는 복구할 수 없습니다.","conclusion.manage":"결론 문서 {count}개","conclusion.managerTitle":"생성된 결론 문서","conclusion.managerCount":"{count}개 관리 중","conclusion.managerEmpty":"관리 중인 결론 문서가 없습니다.","conclusion.managerSource":"대화 {id} · {status}","conclusion.deleteManagedConfirm":"‘{title}’에서 생성한 {path} 파일을 삭제할까요? 워크스페이스에서 제거되며 Workhouse에서는 복구할 수 없습니다.","conclusion.requestAtCreation":"종료 후 결론 Markdown 남기기","conclusion.path":"결론 파일 상대 경로","conclusion.pathPlaceholder":"docs/conversation-conclusion.md","conclusion.creationBody":"대화 종료 후 별도 확인을 거쳐 새 파일만 생성합니다."
,"htmlPreview.source":"소스",
"htmlPreview.preview":"미리보기",
"htmlPreview.controls":"HTML 미리보기 제어",
"htmlPreview.run":"원본 그대로",
"htmlPreview.safe":"안전 브라우저",
"htmlPreview.imagesOn":"외부 자원 켜짐",
"htmlPreview.imagesOff":"외부 자원 꺼짐",
"htmlPreview.desktop":"데스크톱",
"htmlPreview.mobile":"모바일 360px",
"htmlPreview.light":"밝은 캔버스",
"htmlPreview.dark":"어두운 캔버스",
"htmlPreview.openNewWindow":"새 창으로 열기",
"htmlPreview.reload":"새로 읽기",
"htmlPreview.loading":"HTML을 읽는 중…",
"htmlPreview.processing":"격리된 미리보기를 만드는 중…",
"htmlPreview.diagnostics":"호환성 변경 내역",
"htmlPreview.summary":"태그 {tags}개 · 속성 {attributes}개 · CSS {css}개 · 자원 {resources}개",
"htmlPreview.noChanges":"감지된 호환성 변경이 없습니다.",
"htmlPreview.externalWarning":"이 옵션을 켜면 페이지가 외부 HTTPS 서버의 이미지·글꼴·스크립트를 불러올 수 있고, 그 서버에 접속 IP가 전달될 수 있습니다.",
"htmlPreview.sensitiveConfirm":"민감할 수 있는 HTML 파일을 격리 미리보기로 열까요?",
"htmlPreview.iframeTitle":"{name} · {mode} 미리보기"
,"recovery.title":"중단된 작업 이어서 실행","recovery.body":"Worker 소멸이 확인된 기존 세션을 같은 작업공간에서 재개할 수 있습니다.","recovery.action":"이어서 실행","recovery.confirmTitle":"작업 재개 확인","recovery.prompt":"재개 요청","recovery.noFallback":"공식 Provider resume이 실패해도 새 세션으로 자동 대체하지 않습니다.","recovery.permissionDowngraded":"현재 호스트 기능에 맞춰 권한이 {from}에서 {to}(으)로 낮아집니다.","recovery.confirm":"확인하고 재개","recovery.starting":"재개 중…","recovery.inProgress":"이미 복구 요청을 처리하고 있습니다.","recovery.failed":"이전 Provider 실행 여부를 확인할 수 없어 복구가 차단되었습니다. 재시도 전에 Provider 상태를 확인하세요.","recovery.threadAdvanced":"이 thread에 더 최근 작업이 있어 이전 중단 지점은 다시 실행할 수 없습니다.","recovery.hostUnavailable":"원래 실행 호스트를 사용할 수 없습니다.","recovery.workspaceUnavailable":"원래 Workspace 경계를 확인할 수 없습니다.","recovery.permissionUnavailable":"이 호스트에서는 원래 권한을 안전하게 복원할 수 없습니다."
,"error.RATE_LIMITED":"요청이 많아 잠시 멈췄습니다. {seconds}초 뒤에 다시 시도해 주세요.","error.RATE_LIMITED_SOON":"요청이 많아 잠시 멈췄습니다. 잠시 뒤에 다시 시도해 주세요.","error.TRANSIENT_GATEWAY":"서버 연결이 잠시 불안정합니다. 자동 재시도 후에도 응답하지 않았습니다.","error.INVALID_API_RESPONSE":"서버에서 올바른 응답을 받지 못했습니다. 잠시 후 다시 시도해 주세요.","error.RUNTIME_INSTALL_FAILED":"공급자 런타임 설치에 실패했습니다: {detail}"
,"historySearch.codexFallback":"Codex 공식 검색 연결이 준비되지 않아 캐시된 Codex 제목과 Workhouse 작업 결과를 표시합니다.","historySearch.timing":"응답 {response}ms · 서버 검색 {server}ms","historySearch.placeholder":"전체 작업 검색 · 제목·요청·결과·오류","historySearch.title":"전체 이력 검색","historySearch.provider":"Provider","historySearch.status":"상태","historySearch.from":"시작일","historySearch.to":"종료일","historySearch.searching":"저장된 이력을 검색하는 중…","historySearch.empty":"일치하는 저장 작업이 없습니다.","historySearch.rangeEmpty":"현재 검색 구간에는 일치 항목이 없습니다. 더 오래된 이력을 계속 검색할 수 있습니다.","historySearch.continue":"오래된 이력 계속 검색","historySearch.more":"더 보기","historySearch.source.workhouse":"Workhouse 작업","historySearch.source.codex":"캐시된 Codex 세션","historySearch.field.title":"제목","historySearch.field.prompt":"사용자 요청","historySearch.field.result":"최종 결과","historySearch.field.error":"오류","historySearch.field.provider":"Provider 검색 결과"
,"pr.title":"Pull Request 만들기","pr.action":"PR 만들기","pr.loading":"GitHub와 현재 branch 상태를 확인하는 중…","pr.branchState":"현재 {branch} → 기준 {base}","pr.pushState":"upstream {upstream} · 앞섬 {ahead} · 뒤처짐 {behind}","pr.none":"없음","pr.dirtyWarning":"커밋되지 않은 변경은 PR에 포함되지 않습니다.","pr.pushRequired":"현재 branch를 upstream에 먼저 push해야 합니다.","pr.prTitle":"제목","pr.base":"기준 branch","pr.body":"본문","pr.draft":"Draft PR로 만들기","pr.confirmCreate":"지금 GitHub에 PR을 실제로 생성합니다.","pr.create":"PR 생성","pr.open":"PR 열기"
,"tokens.answerExact":"답변 {count}","tokens.answerEstimated":"답변 약 {count}","tokens.turnDetails":"이번 턴","tokens.billable":"실사용","tokens.output":"출력","tokens.approximate":"약 {count}","tokens.inputPart":"입력 {count}","tokens.outputPart":"출력 {count}","tokens.reasoningPart":"추론 {count}","tokens.cacheReuse":"캐시 {count} 재사용","tokens.cacheReuseSaved":"캐시 {count} 재사용 · {percent}% 절감","tokens.cacheWritePart":"캐시 쓰기 {count}","tokens.requestCount":"내부 요청 {count}회","tokens.totalProcessed":"총 처리량 {count}","tokens.totalProcessedInline":"총 {count}","tokens.processedUnavailable":"입력·캐시 토큰은 공급자가 제공하지 않았습니다."
,"conversation.sceneCount":"감정 장면 {count}개","conversation.turnDetails":"턴 세부 정보","conversation.turnAutoCollapse":"대화 턴 자동 접기","conversation.turnCollapseOff":"사용 안 함","conversation.turnCollapseMobile":"모바일에서만","conversation.turnCollapsePrevious":"완료된 이전 턴","conversation.flowAutomatic":"자동 진행","conversation.flowGuided":"직접 진행","conversation.handoffAria":"대화가 {provider}에게 전달되었습니다.","conversation.progressControls":"대화 진행 제어","conversation.finishConversation":"대화 종료","conversation.intervene":"직접 개입","conversation.directInterventionPlaceholder":"대화에 직접 개입할 내용을 입력하세요…","session.providerSession":"Provider 세션","session.capability":"기능","workspace.copyId":"Workspace ID 복사","common.createdAt":"생성 시각","common.error":"오류"
,"conversation.currentGlobalPreset":"현재 글로벌 프리셋","conversation.sessionTonePreset":"이번 세션 프리셋"
,"settings.about":"정보 및 라이선스","about.title":"정보 및 라이선스","about.loadFailed":"법적 고지 정보를 불러오지 못했습니다.","about.copyright":"Copyright © {year} {holder}","about.license":"라이선스","about.licenseSummary":"Claudex Workhouse는 {license} 라이선스를 사용합니다.","about.localizedLicenseGuide":"한국어 라이선스 안내","about.originalProject":"원본 프로젝트","about.originalRepository":"공식 원본 저장소","about.distributionStatus":"배포 상태","about.distributor":"수정·배포 주체","about.version":"빌드 버전","about.commit":"Commit","about.sourceThisVersion":"현재 버전의 소스 코드","about.modifiedNotice":"공식 Claudex Workhouse 릴리스가 아닌 수정 또는 비공식 배포판입니다.","about.status.official":"공식","about.status.modified":"수정본","about.status.unofficial":"비공식"
,"avatar.line.thinking":"음... 생각 중이에요","avatar.status.thinking":"생각 중."
,"avatar.line.thinking_2":"뭔가 떠오를 것 같은데...","avatar.status.thinking_2":"생각 중.."
,"avatar.line.thinking_3":"으음... 이건 좀 고민되네요","avatar.status.thinking_3":"생각 중..."
,"avatar.line.coding":"코드 수정 중이에요","avatar.status.coding":"코딩 중."
,"avatar.line.coding_2":"열심히 쓰는 중...!","avatar.status.coding_2":"코딩 중.."
,"avatar.line.coding_3":"수정 사항을 다시 확인 중이에요","avatar.status.coding_3":"코딩 중..."
,"avatar.line.building":"명령을 실행 중이에요","avatar.status.building":"실행 중."
,"avatar.line.building_2":"결과를 기다리는 중...","avatar.status.building_2":"실행 중.."
,"avatar.line.building_3":"출력을 확인하고 있어요","avatar.status.building_3":"실행 중..."
,"avatar.line.reading":"꼼꼼히 읽는 중이에요","avatar.status.reading":"읽는 중."
,"avatar.line.reading_2":"자료를 살펴보고 있어요","avatar.status.reading_2":"읽는 중.."
,"avatar.line.reading_3":"관련 내용을 확인 중이에요","avatar.status.reading_3":"읽는 중..."
,"avatar.line.searching":"어디 있을까...?","avatar.status.searching":"조사 중."
,"avatar.line.searching_2":"관련 위치를 찾는 중이에요","avatar.status.searching_2":"조사 중.."
,"avatar.line.searching_3":"조금 더 확인해 볼게요","avatar.status.searching_3":"조사 중..."
,"avatar.line.happy":"다 됐어요","avatar.status.happy":"완료!"
,"avatar.line.proud":"해냈어요!","avatar.status.proud":"완료!"
,"avatar.line.disappointed":"아쉬워요...","avatar.status.disappointed":"실패"
,"avatar.line.neutral":"","avatar.status.neutral":""
,"avatar.match.neutral":"편안하게 있을게요.","avatar.match.happy":"기분 좋아요!","avatar.match.embarrassed":"부끄럽게..."
,"avatar.match.sad":"조금 슬퍼요...","avatar.match.angry":"으잉~!","avatar.match.surprised":"헉!","avatar.match.love":"꼬옥~ 💕"
,"avatar.match.smug":"후훗, 제법이죠?","avatar.match.confused":"어라...?","avatar.match.crying":"으엉ㅠ","avatar.match.excited":"와아~! 🎉"
,"avatar.match.proud":"해냈어요!","avatar.match.scared":"무서워요...","avatar.match.sleepy":"쿨쿨...","avatar.match.thinking":"음... 생각 중이에요."
,"avatar.match.thinking_2":"뭔가 떠오를 것 같은데...","avatar.match.thinking_3":"으음... 이건 좀 고민되네요."
,"avatar.match.tired":"조금 지쳤어요...","avatar.match.dead":"영혼이 빠져나갔어요...","avatar.match.disappointed":"아쉬워요..."
,"avatar.match.disgusted":"으으... 싫어요.","avatar.match.facepalm":"아이고...","avatar.match.laughing":"푸하핫!","avatar.match.nervous":"두근두근..."
,"avatar.match.pout":"흥!","avatar.match.speechless":"할 말을 잃었어요...","avatar.match.wink":"윙크~ 😉","avatar.match.chu":"쪼옥~ 💕","avatar.match.gift":"선물이에요~ 🎁"
,"avatar.match.coding":"코드 수정 중이에요.","avatar.match.coding_2":"열심히 쓰는 중...!","avatar.match.coding_3":"수정 사항을 다시 확인 중이에요."
,"avatar.match.building":"명령을 실행 중이에요.","avatar.match.building_2":"결과를 기다리는 중...","avatar.match.building_3":"출력을 확인하고 있어요."
,"avatar.match.execute":"실행할게요!","avatar.match.reading":"꼼꼼히 읽는 중이에요.","avatar.match.reading_2":"자료를 살펴보고 있어요."
,"avatar.match.reading_3":"관련 내용을 확인 중이에요.","avatar.match.searching":"어디 있을까...?","avatar.match.searching_2":"관련 위치를 찾는 중이에요."
,"avatar.match.searching_3":"조금 더 확인해 볼게요."
,"session.effort.default":"기본 (CLI 설정)"
,"preset.builtin.fix.label":"버그 수정"
,"preset.builtin.fix.prompt":"원인을 재현하고 근본 원인을 수정한 뒤 관련 테스트를 실행해 주세요."
,"preset.builtin.review.label":"검토"
,"preset.builtin.review.prompt":"현재 변경을 읽기 전용으로 검토하고 심각도순으로 문제와 근거를 정리해 주세요."
,"preset.builtin.test.label":"테스트 실행"
,"preset.builtin.test.prompt":"관련 테스트를 실행하고 실패 원인을 분석해 주세요. 요청하지 않은 코드는 변경하지 마세요."
,"task.outcome.noSummary":"최종 결과 설명이 없습니다."
,"task.failure.timeout.reason":"작업 제한 시간을 초과했습니다.","task.failure.timeout.action":"같은 세션에서 범위를 줄여 다시 시도하세요."
,"task.failure.auth.reason":"Provider 인증이 필요하거나 만료되었습니다.","task.failure.auth.action":"Provider 연결을 갱신한 뒤 원래 작업을 다시 시도하세요."
,"task.failure.hostOffline.reason":"실행 호스트와 연결이 끊겼습니다.","task.failure.hostOffline.action":"호스트 연결을 확인한 뒤 같은 세션을 재개하세요."
,"task.failure.outputUnavailable.reason":"Provider 실행은 끝났지만 최종 출력을 확인하지 못했습니다.","task.failure.outputUnavailable.action":"Provider 세션을 확인하거나 마지막 요청을 다시 보내세요."
,"task.failure.unknown.reason":"작업이 완료되지 않았습니다.","task.failure.unknown.action":"오류 세부 정보를 확인한 뒤 같은 세션에서 후속 요청을 보내세요."
,"infrastructure.summary.storage.unreported":"남은 저장공간을 보고하지 않았습니다."
,"infrastructure.summary.storage.critical":"작업과 데이터베이스를 안전하게 운영할 저장공간이 부족합니다."
,"infrastructure.summary.storage.criticalSqlite":"작업과 SQLite를 안전하게 운영할 저장공간이 부족합니다."
,"infrastructure.summary.storage.low":"남은 저장공간이 권장 기준보다 적습니다."
,"infrastructure.summary.storage.ok":"사용 가능한 저장공간이 충분합니다."
,"infrastructure.summary.storage.unknown":"남은 저장공간을 확인하지 못했습니다."
,"infrastructure.summary.auth.connected":"{provider} 인증이 연결되어 있습니다."
,"infrastructure.summary.auth.required":"{provider} 인증이 필요합니다."
,"infrastructure.summary.auth.runtimeUnavailable":"Provider 실행 환경을 사용할 수 없어 인증을 확인하지 못했습니다."
,"infrastructure.summary.auth.unknown":"Provider 인증 상태를 확인하지 못했습니다."
,"infrastructure.summary.server.notHealthy":"서버 프로세스가 정상 상태를 보고하지 않았습니다."
,"infrastructure.summary.server.running":"서버 프로세스가 실행 중입니다."
,"infrastructure.summary.server.unknown":"서버 프로세스 상태를 확인하지 못했습니다."
,"infrastructure.summary.server.diagnosticRunning":"진단을 실행한 서버 프로세스가 동작 중입니다."
,"infrastructure.summary.database.responded":"SQLite 요청에 응답했습니다."
,"infrastructure.summary.database.failed":"SQLite 요청에 실패했습니다."
,"infrastructure.summary.database.unknown":"SQLite 상태를 확인하지 못했습니다."
,"infrastructure.summary.dbWorker.unavailable":"SQLite Worker를 사용할 수 없습니다."
,"infrastructure.summary.dbWorker.recovering":"SQLite Worker가 복구 중입니다."
,"infrastructure.summary.dbWorker.queueHigh":"SQLite 요청 대기열 사용량이 높습니다."
,"infrastructure.summary.dbWorker.ok":"SQLite Worker가 요청을 처리할 수 있습니다."
,"infrastructure.summary.quickCheck.ok":"SQLite quick_check가 정상입니다."
,"infrastructure.summary.quickCheck.failed":"SQLite quick_check를 통과하지 못했습니다."
,"infrastructure.summary.sse.failed":"SSE 연결 상태가 실패로 보고되었습니다."
,"infrastructure.summary.sse.atLimit":"SSE 연결 수가 서버 제한에 도달했습니다."
,"infrastructure.summary.sse.nearLimit":"SSE 연결 수가 서버 제한에 가깝습니다."
,"infrastructure.summary.sse.ok":"SSE 연결 계층이 정상 상태입니다."
,"infrastructure.summary.sse.unreported":"현재 진단에서 SSE 상태를 보고하지 않았습니다."
,"infrastructure.summary.websocket.unreported":"현재 진단에서 WebSocket endpoint 상태를 보고하지 않았습니다."
,"infrastructure.summary.websocket.failed":"Worker WebSocket endpoint 확인에 실패했습니다."
,"infrastructure.summary.websocket.ok":"Worker WebSocket endpoint가 요청을 받을 수 있습니다."
,"infrastructure.summary.websocket.unknown":"Worker WebSocket endpoint 상태를 확인하지 못했습니다."
,"infrastructure.summary.transport.cloudflareAccess":"Cloudflare Access로 보호되어 익명 진단을 완료하지 못했습니다."
,"infrastructure.summary.transport.failed":"확인에 실패했습니다."
,"infrastructure.summary.transport.atLimit":"연결 수가 서버 제한에 도달했습니다."
,"infrastructure.summary.transport.nearLimit":"연결 수가 서버 제한에 가깝습니다."
,"infrastructure.summary.transport.ok":"정상 상태입니다."
,"infrastructure.summary.transport.unreported":"상태가 입력되지 않았습니다."
,"infrastructure.summary.localWorker.ok":"메인 서버에서 로컬 Worker 역할을 사용할 수 있습니다."
,"infrastructure.summary.localWorker.offline":"로컬 Worker 역할이 오프라인입니다."
,"infrastructure.summary.localWorker.unreported":"로컬 Worker 역할 상태가 보고되지 않았습니다."
,"infrastructure.summary.localWorker.disabled":"이 메인 서버는 로컬 Worker 역할을 사용하지 않습니다."
,"infrastructure.summary.localWorker.unavailable":"로컬 Worker 역할을 현재 사용할 수 없습니다."
,"infrastructure.summary.localWorker.enabled":"이 메인 서버에서 로컬 Worker 역할을 사용합니다."
,"infrastructure.summary.workspace.inaccessible":"등록된 Workspace 경로에 접근할 수 없습니다."
,"infrastructure.summary.workspace.rootsAvailable":"{count}개의 Workspace Root를 사용할 수 있습니다."
,"infrastructure.summary.workspace.accessible":"Workspace 경로에 접근할 수 있습니다."
,"infrastructure.summary.workspace.unknown":"등록된 Workspace Root가 없거나 접근 상태를 확인하지 못했습니다."
,"infrastructure.summary.tool.available":"{name}을(를) 사용할 수 있습니다."
,"infrastructure.summary.tool.missing":"{name}을(를) 찾지 못했습니다."
,"infrastructure.summary.tool.unreported":"{name} 상태를 Worker가 보고하지 않았습니다."
,"infrastructure.summary.runtime.claude.found":"Claude Code 실행 파일을 찾았습니다."
,"infrastructure.summary.runtime.claude.missing":"Claude Code 실행 파일을 찾지 못했습니다."
,"infrastructure.summary.runtime.claude.unknown":"Claude Code 실행 파일 상태를 확인하지 못했습니다."
,"infrastructure.summary.runtime.codex.found":"Codex 실행 파일을 찾았습니다."
,"infrastructure.summary.runtime.codex.missing":"Codex 실행 파일을 찾지 못했습니다."
,"infrastructure.summary.runtime.codex.unknown":"Codex 실행 파일 상태를 확인하지 못했습니다."
,"infrastructure.summary.workerConnection.online":"Worker가 중앙 서버에 연결되어 있습니다."
,"infrastructure.summary.workerConnection.connecting":"Worker가 중앙 서버에 연결하는 중입니다."
,"infrastructure.summary.workerConnection.offline":"Worker가 중앙 서버에 연결되어 있지 않습니다."
,"infrastructure.summary.workerConnection.unknown":"Worker 연결 상태를 확인하지 못했습니다."
,"infrastructure.summary.workerProtocol.localSkip":"로컬 Worker에는 원격 protocol 검사가 필요하지 않습니다."
,"infrastructure.summary.workerProtocol.unreported":"Worker가 protocol version을 보고하지 않았습니다."
,"infrastructure.summary.workerProtocol.mismatch":"Worker와 서버의 protocol version이 일치하지 않습니다."
,"infrastructure.summary.workerProtocol.match":"Worker와 서버의 protocol version이 일치합니다."
,"infrastructure.summary.workerVersion.known":"Worker 버전이 확인되었습니다."
,"infrastructure.summary.workerVersion.localSkip":"로컬 Worker는 서버 버전을 사용합니다."
,"infrastructure.summary.workerVersion.unreported":"Worker 버전이 보고되지 않았습니다."
,"infrastructure.summary.workerPlatform.known":"Worker 플랫폼 정보가 확인되었습니다."
,"infrastructure.summary.workerPlatform.incomplete":"Worker 플랫폼 정보가 완전하지 않습니다."
,"infrastructure.summary.spool.unreported":"Worker가 event spool 상태를 보고하지 않았습니다."
,"infrastructure.summary.spool.unavailable":"Worker event spool을 사용할 수 없습니다."
,"infrastructure.summary.spool.ok":"Worker event spool에 기록할 수 있습니다."
,"infrastructure.summary.spool.unknown":"Worker event spool 상태를 확인하지 못했습니다."
,"infrastructure.summary.recentTasks.failed":"Worker가 보고한 작업 중 {count}개가 실패 상태입니다."
,"infrastructure.summary.recentTasks.none":"Worker가 보고한 작업에 실패 상태가 없습니다."
,"infrastructure.summary.recentTasks.unreported":"Worker가 최근 작업 상태를 보고하지 않았습니다."
,"infrastructure.summary.executionReady.noConnection":"Worker 연결이 없어 작업을 실행할 수 없습니다."
,"infrastructure.summary.executionReady.noWorkspace":"Workspace에 접근할 수 없어 작업을 실행할 수 없습니다."
,"infrastructure.summary.executionReady.noRuntime":"Claude Code와 Codex 실행 파일을 모두 찾지 못했습니다."
,"infrastructure.summary.executionReady.ok":"Worker가 작업을 실행할 수 있습니다."
,"infrastructure.summary.executionReady.unknown":"Worker 실행 가능 여부를 완전히 확인하지 못했습니다."
,"infrastructure.summary.httpHealth.ok":"서버의 HTTP health endpoint가 응답했습니다."
,"infrastructure.summary.httpHealth.failed":"서버 프로세스에서 HTTP health endpoint를 확인하지 못했습니다."
,"infrastructure.summary.dataWritable.ok":"데이터 디렉터리에 안전한 임시 파일을 기록할 수 있습니다."
,"infrastructure.summary.dataWritable.failed":"데이터 디렉터리에 기록할 수 없습니다."
,"infrastructure.summary.spoolWritable.ok":"NDJSON spool 경로에 안전한 임시 파일을 기록할 수 있습니다."
,"infrastructure.summary.spoolWritable.failed":"NDJSON spool 경로에 기록할 수 없습니다."
,"infrastructure.summary.version.known":"서버 버전이 확인되었습니다."
,"infrastructure.summary.version.unknown":"서버 버전을 확인하지 못했습니다."
,"infrastructure.summary.installMethod.known":"서버 설치 방식이 확인되었습니다."
,"infrastructure.summary.installMethod.unknown":"서버 설치 방식을 확인하지 못했습니다."
,"infrastructure.summary.internalUrl.ok":"서버 내부 주소 형식이 올바릅니다."
,"infrastructure.summary.internalUrl.invalid":"서버 내부 주소가 없거나 올바른 HTTP(S) URL이 아닙니다."
,"infrastructure.summary.externalUrl.ok":"설정된 외부 주소 형식이 올바릅니다."
,"infrastructure.summary.externalUrl.insecure":"외부 주소가 HTTPS를 사용하지 않습니다."
,"infrastructure.summary.externalUrl.invalid":"설정된 외부 주소가 올바른 HTTP(S) URL이 아닙니다."
,"infrastructure.summary.externalUrl.localOnly":"로컬 네트워크 전용으로 외부 주소를 사용하지 않습니다."
,"infrastructure.summary.external.localOnlySkip":"로컬 네트워크 전용이므로 검사를 건너뜁니다."
,"infrastructure.summary.external.noUrlSkip":"유효한 외부 URL이 없어 검사하지 못했습니다."
,"infrastructure.summary.ownerClaim.claimed":"서버 관리자 등록이 완료되었습니다."
,"infrastructure.summary.ownerClaim.notRequired":"현재 구성에는 관리자 등록이 필요하지 않습니다."
,"infrastructure.summary.ownerClaim.pending":"서버 관리자 등록이 아직 완료되지 않았습니다."
,"infrastructure.summary.ownerClaim.expired":"관리자 등록 링크가 만료되었습니다."
,"infrastructure.summary.ownerClaim.unreported":"관리자 등록 상태를 확인할 수 없습니다."
,"infrastructure.remediationLabel.storageTroubleshooting":"저장공간 문제 해결 보기"
,"infrastructure.remediationLabel.storageManagement":"저장공간 관리 보기"
,"infrastructure.remediationLabel.rediscoverBinary":"실행 파일 다시 찾기"
,"infrastructure.remediationLabel.openProviderConnections":"Provider 연결 열기"
,"infrastructure.remediationLabel.rerunDiagnostics":"진단 다시 실행"
,"infrastructure.remediationLabel.restartService":"서비스 다시 시작"
,"infrastructure.remediationLabel.recheckConnection":"연결 다시 확인"
,"infrastructure.remediationLabel.openWorkspaceSettings":"Workspace 설정 열기"
,"infrastructure.remediationLabel.restartWorker":"Worker 프로세스 다시 시작"
,"infrastructure.remediationLabel.workerCompatibility":"Worker 호환성 안내"
,"infrastructure.remediationLabel.workerUpdate":"Worker 업데이트 안내"
,"infrastructure.remediationLabel.openDeviceSettings":"장치 설정 열기"
,"infrastructure.remediationLabel.taskFailureDiagnostics":"작업 실패 진단 보기"
,"infrastructure.remediationLabel.openOwnerClaim":"관리자 등록 열기"
,"infrastructure.remediationLabel.newOwnerClaim":"새 등록 링크 만들기"
,"infrastructure.remediationLabel.sqliteRecovery":"SQLite 복구 안내"
,"infrastructure.remediationLabel.dataPathPermissions":"데이터 경로 권한 확인"
,"infrastructure.remediationLabel.spoolPathPermissions":"spool 경로 권한 확인"
,"infrastructure.remediationLabel.releaseNotes":"릴리스 정보 보기"
,"infrastructure.remediationLabel.installationGuide":"설치 방식 확인"
,"infrastructure.remediationLabel.openConnectionSettings":"연결 설정 열기"
,"infrastructure.remediationLabel.openExternalAccessSettings":"외부 접속 설정 열기"
,"infrastructure.remediationLabel.cloudflareAccessGuide":"Cloudflare Access 연결 안내"
,"infrastructure.remediationLabel.installGuide":"설치 안내 보기"
,"error.CLAUDE_LOGIN_METHOD_UNSUPPORTED":"지원하지 않는 Claude 로그인 방식입니다."
,"error.CODEX_LOGIN_METHOD_UNSUPPORTED":"지원하지 않는 Codex 로그인 방식입니다."
,"error.QUEUE_REQUIRES_OWNED_SESSION":"Claudex Workhouse가 소유한 확인된 세션만 메시지를 대기시킬 수 있습니다."
,"error.QUEUE_SOURCE_SESSION_NOT_FOUND":"대기열의 원본 세션을 찾을 수 없습니다."
,"error.RESERVATION_COMMIT_FAILED":"생성된 작업의 예약 상태를 확정하지 못했습니다."
,"error.RESERVATION_PERMISSION_MISMATCH":"예약된 실행 권한 스냅샷이 요청과 일치하지 않습니다."
,"error.RESERVATION_STATE_CHANGED":"예약 상태가 변경되어 실행을 시작하지 않았습니다."
,"error.RESERVATION_NOT_FOUND":"예약을 찾을 수 없습니다."
,"error.RESERVATION_NOT_RETRYABLE":"실패했고 실행이 확인되지 않은 예약만 다시 대기시킬 수 있습니다."
,"error.RESERVATION_NOT_WAITING_CANCEL":"대기 중인 예약만 취소할 수 있습니다."
,"error.RESERVATION_NOT_WAITING_START":"대기 중인 예약만 지금 시작할 수 있습니다."
,"error.QUEUED_MESSAGE_NOT_FOUND":"대기 중인 메시지를 찾을 수 없습니다."
,"error.QUEUED_MESSAGE_NOT_RETRYABLE":"실패했거나 전달이 불확실한 메시지만 다시 보낼 수 있습니다."
,"error.QUEUED_MESSAGE_NOT_RESOLVABLE":"전달이 불확실한 메시지만 수동 완료 처리할 수 있습니다."
,"error.QUEUED_MESSAGE_STATE_CHANGED":"대기 메시지 상태가 이미 변경되었습니다."
,"error.QUEUED_MESSAGE_NOT_EDITABLE":"대기 중인 메시지만 편집할 수 있습니다."
,"error.QUEUED_MESSAGE_NOT_SENDABLE":"대기 중인 메시지만 바로 삽입할 수 있습니다."
,"error.QUEUED_MESSAGE_IN_FLIGHT":"이미 실행 중인 대기 메시지는 제거할 수 없습니다."
,"error.SESSION_MESSAGE_IN_PROGRESS":"이 세션의 다른 메시지를 처리 중입니다."
,"error.SESSION_TASK_STILL_RUNNING":"같은 세션의 다른 작업이 아직 실행 중입니다."
,"error.SESSION_STILL_ACTIVE":"현재 요청이 끝난 뒤 다음 요청을 보내세요."
,"error.SESSION_LOCATION_BUSY":"실행 중이거나 상태를 확인할 수 없는 세션은 프로젝트를 변경할 수 없습니다."
,"error.SESSION_HOST_CHANGE_REQUIRES_HANDOFF":"세션 안에서는 실행 호스트를 변경할 수 없습니다. 다른 호스트는 작업 인계를 사용하세요."
,"error.REMOTE_SESSION_PROJECT_CHANGE":"원격 세션의 프로젝트 변경은 해당 작업 화면에서 수행하세요."
,"error.COMPACT_REQUIRES_IDLE":"응답이 끝난 뒤 컨텍스트를 정리할 수 있습니다."
,"error.TASK_RECOVERY_NOT_ELIGIBLE":"이 작업은 안전하게 이어서 실행할 수 있는 복구 후보가 아닙니다."
,"error.TASK_RECOVERY_IN_PROGRESS":"이 작업의 복구를 이미 시작했습니다."
,"error.TASK_RECOVERY_ALREADY_DECIDED":"이 작업의 복구 시도는 이미 종료되었습니다."
,"model.validation.timeout":"검증 요청 시간이 초과되었습니다."
,"model.validation.runtimeSuccess":"실제 런타임이 이 모델을 정상적으로 사용했습니다."
,"model.validation.runtimeCatalog":"공식 런타임 모델 목록에서 확인했습니다."
,"error.AUTH_ALREADY_RUNNING":"해당 공급자의 로그인이 이미 진행 중입니다."
,"error.AUTH_LOGOUT_WHILE_RUNNING":"로그인 진행 중에는 로그아웃할 수 없습니다."
,"error.AUTH_LIMIT":"동시에 진행할 수 있는 인증 수를 초과했습니다."
,"error.AUTH_URL_INVALID":"공식 로그인 페이지를 확인할 수 없습니다."
,"error.AUTH_CODE_NOT_EXPECTED":"인증 코드를 받을 수 없는 상태입니다."
,"error.AUTH_NONCE_INVALID":"인증 입력 nonce가 올바르지 않습니다."
,"error.AUTH_CODE_INVALID":"인증 코드 형식이 올바르지 않습니다."
,"error.AUTH_PROCESS_EXITED":"Claude 인증 프로세스가 종료되었습니다."
,"error.AUTH_ATTEMPT_FINISHED":"이미 종료된 인증 시도입니다."
,"error.AUTH_ATTEMPT_NOT_FOUND":"인증 시도를 찾을 수 없습니다."
,"error.AUTH_TIMEOUT":"Claude 로그아웃을 완료하지 못했습니다."
,"error.LOGOUT_FAILED":"Claude 로그아웃을 완료하지 못했습니다."
,"error.RUNTIME_UNAVAILABLE":"Codex runtime과 통신할 수 없습니다."
,"error.AUTOMATION_LEVEL_UNSUPPORTED":"Claude 확인 후 실행은 승인 응답 연결을 준비 중입니다."
,"error.WORKER_TIMEOUT":"Worker 응답 시간이 초과됐습니다."
,"error.WORKER_ATTACHMENTS_UNSUPPORTED":"이 PC의 Worker가 첨부파일을 받을 수 없는 버전입니다. Worker를 업데이트한 뒤 다시 보내세요."
,"error.ATTACHMENT_TRANSFER_FAILED":"첨부파일을 PC로 보내지 못했습니다. 작업은 시작되지 않았으니 다시 보내세요."
,"job.minutes":"{count}분","job.progress":"빌드 진행","job.copy":"파일 복사","job.build":"빌드","job.unity":"유니티","job.toolBuild":"{tool} 빌드","job.completed":"{name} 완료","job.failed":"{name} 실패","job.left":"약 {time} 남음","job.saved":"NAS보다 {time} 빠름","job.showLine":"마지막 로그 보기","job.hideLine":"마지막 로그 접기","job.stage.prepare":"준비","job.stage.il2cpp":"IL2CPP 변환","job.stage.compile":"컴파일","job.stage.package":"묶기","job.stage.sign":"서명","job.stage.image":"이미지 단계","job.stage.gradle":"Gradle","job.stage.transfer":"파일 보내기","job.stage.bundle":"번들 생성","job.stage.test":"시험","job.stage.work":"진행 중","server.title":"서버 상태","server.name":"서버","server.panel":"서버와 PC 상태","server.showCard":"홈에 서버 카드 표시","server.showCardBody":"Workhouse가 도는 컴퓨터의 CPU, RAM, 저장 공간","server.showChip":"위쪽 칩에 서버 표시","server.showChipBody":"CPU와 RAM이 보이고, 누르면 저장 공간까지 열립니다","device.freeOf":"{free} 남음 / {size}","device.title":"PC 상태","device.name":"PC","device.reading":"상태를 읽는 중…","device.on":"켜짐","device.offline":"연결 안 됨","device.lastSeen":"마지막 확인 {time}","device.unreadable":"상태를 읽지 못했습니다","device.offlineBody":"꺼져 있거나 절전 중입니다. 30초마다 다시 확인합니다.","device.justRead":"방금 읽음","device.readAgo":"{count}초 전에 읽음","device.upDays":"{days}일 {hours}시간째","device.upHours":"{hours}시간 {minutes}분째","device.upMinutes":"{minutes}분째","device.cores":"{count}코어","device.integrated":"내장 {name}","device.free":"{size} 남음","device.jobs":"지금 도는 작업","device.drives":"드라이브","device.drivesLow":"부족 {count}개","device.network":"네트워크","device.down":"받는 속도","device.up":"보내는 속도","device.wake":"깨우기","device.sleep":"재우기","device.power.wakeBusy":"깨우는 중… {count}초 (최대 3분)","device.power.checking":"재워도 되는지 확인하는 중… {count}초","device.power.requesting":"PC의 답을 기다리는 중… {count}초","device.power.confirm":"PC를 재울까요?\n\n작업이나 빌드가 돌고 있으면 재우지 않습니다.","device.power.unset":"전원 설정이 없습니다","device.power.practice":"연습 모드","device.power.awake":"PC가 켜져 있고 응답합니다.","device.power.wakeNoAnswer":"3분 동안 PC가 응답하지 않았습니다. 전원이 완전히 꺼졌거나 네트워크 깨우기가 막혀 있을 수 있습니다.","device.power.wakeUnreadable":"PC는 응답하지만 3분 동안 상태를 읽지 못했습니다. PC에 로그인되어 있는지 확인하세요.","device.power.sendFailed":"깨우기 신호를 보내지 못했습니다.","device.power.accepted":"PC가 절전 요청을 받았습니다. 잠들면 카드가 ‘연결 안 됨’으로 바뀝니다.","device.power.dryRun":"연습 모드라서 PC를 재우지 않았습니다. PC는 계속 켜져 있습니다.","device.power.pcRefused":"PC가 거부했습니다. 재우지 않았습니다.","device.power.noAnswer":"PC의 감시 프로그램이 답하지 않았습니다. 재우지 못했습니다.","device.power.lost":"요청 중에 연결이 끊겼습니다. 잠들었는지는 알 수 없습니다.","device.power.pcError":"PC가 요청을 처리하지 못했습니다.","device.power.offline":"PC에 연결되지 않아 재우지 않았습니다.","device.power.unreadable":"PC 상태를 읽지 못해 재우지 않았습니다.","device.power.workerUnknown":"PC Worker가 연결되지 않아 작업 중인지 알 수 없습니다. 재우지 않았습니다.","device.power.tasks":"PC에서 Workhouse 작업 {count}개가 끝나지 않아 재우지 않았습니다.","device.power.build":"PC에서 빌드가 돌고 있어 재우지 않았습니다.","device.power.sshWork":"다른 SSH 접속이 PC를 쓰고 있어 재우지 않았습니다.","device.power.sshUnknown":"PC에서 도는 작업을 확인하지 못해 재우지 않았습니다.","device.power.failed":"요청을 처리하지 못했습니다.","device.power.busy":"이미 처리 중이거나 방금 끝난 요청이 있습니다. 잠시 뒤 다시 누르세요.","device.showCard":"홈에 PC 카드 표시","device.showCardBody":"화면에 보일 때만 PC 상태를 읽습니다","device.showChip":"위쪽에 PC 칩 표시","device.showChipBody":"누르면 PC 상태가 열립니다","device.connectFirst":"아래에서 PC 연결을 먼저 저장하세요","device.connection":"PC 연결","device.sshHost":"SSH 이름","device.command":"상태 명령","device.commandBody":"PC에서 상태를 JSON으로 출력하는 명령","device.sshConfig":"SSH 설정 파일","device.sshConfigBody":"서버에 있는 파일의 절대 경로. 비우면 기본 설정을 씁니다","device.host":"같은 PC의 Worker","device.hostAuto":"이름으로 찾기","device.hostBody":"이 Worker의 빌드를 PC 카드에 함께 표시합니다","device.missingGpu":"빠져 있는 외장 GPU","device.missingGpuBody":"외장 GPU가 없는 동안 작게 표시합니다"
,"error.WORKER_COMMAND_FAILED":"Worker 명령을 완료하지 못했습니다."
,"model.runtimeDefault":"기본값"
,"vscode.none":"없음"
,"vscode.selectedCode":"선택한 코드"
,"vscode.defaultRequest":"선택한 위치를 검토하고 필요한 변경을 수행해 주세요."
,"vscode.context":"VS Code 문맥"
,"vscode.file":"파일"
,"vscode.range":"선택 범위"
,"vscode.language":"언어"
,"vscode.diagnostics":"진단"
,"error.WINDOWS_PROVIDER_DISCOVERY_PENDING":"Windows Provider 세션 탐색이 아직 준비되지 않았습니다."
,"error.PROVIDER_CAPABILITY_UNAVAILABLE":"이 Provider는 현재 호스트에서 실행할 수 없습니다. 런타임 설치와 로그인 상태를 확인하세요."
,"error.PROVIDER_SESSION_DISCOVERY_UNSUPPORTED":"이 Provider는 외부 세션 저장소를 제공하지 않아 세션 탐색을 지원하지 않습니다."
,"error.PROVIDER_SESSION_OPERATION_UNSUPPORTED":"이 Provider는 해당 세션 작업을 지원하지 않습니다."
,"error.PROVIDER_UNSUPPORTED":"지원하지 않는 Provider입니다."
,"error.LOCAL_WORKER_OFFLINE":"로컬 Provider Worker가 오프라인입니다. Worker를 시작한 뒤 다시 시도하세요."
,"error.SNAPSHOT_UNAVAILABLE":"스냅샷 저장소를 사용할 수 없습니다."
,"error.OWNER_CLAIM_REQUIRED":"관리 API를 사용하기 전에 1회성 소유권 등록을 완료하세요."
,"error.REMOTE_MARKDOWN_UNAVAILABLE":"대화 Markdown 생성은 현재 로컬 실행 호스트에서만 가능합니다."
,"error.HOST_NOT_FOUND":"실행 호스트를 찾을 수 없습니다."
,"error.RELEASE_METADATA_REQUIRED":"신뢰할 수 있는 릴리스 메타데이터가 설정되지 않았습니다."
,"error.RELEASE_METADATA_INVALID":"신뢰할 수 있는 릴리스 메타데이터 검증에 실패했습니다."
,"infrastructure.platform.linuxWsl":"Linux / WSL"
,"infrastructure.noWorkerPackage":"패키지 없음"
,"infrastructure.workerPackageMissing":"이 버전에는 {platform} {architecture}용 Worker 패키지가 없습니다."
,"infrastructure.workerPackageAlternatives":"설치할 수 있는 패키지: {packages}"
,"error.WORKER_UNSUPPORTED":"이 버전에는 {platform} {architecture}용 Worker 패키지가 없습니다. 다른 플랫폼을 선택하세요."
,"error.PROVIDER_RUNTIME_NOT_FOUND":"이 기기에서 {runtime} 실행 파일을 찾지 못했습니다. 찾아본 곳: {searched}. 설치 명령: {install} — 설치하고 로그인한 뒤 다시 시도하세요. 다른 곳에 설치했다면 Worker의 config.json에서 {setting}에 전체 경로를 적고 Worker를 다시 시작하세요."
,"error.WORKER_PACKAGE_METADATA_REQUIRED":"신뢰할 수 있는 Worker 패키지 메타데이터가 설정되지 않았습니다."
,"error.WORKER_PACKAGE_METADATA_INVALID":"신뢰할 수 있는 Worker 패키지 메타데이터 검증에 실패했습니다."
,"error.WORKER_PACKAGE_ARTIFACT_INVALID":"로컬 Windows Worker 패키지가 신뢰할 수 있는 릴리스 메타데이터와 일치하지 않습니다."
,"error.HEALTH_PROBE_LOCAL_ONLY":"SSE 상태 점검은 loopback에서만 사용할 수 있습니다."
,"error.OWNER_CLAIM_LOCAL_ONLY":"관리자 등록 정보는 서버가 실행 중인 PC에서만 확인할 수 있습니다."
,"error.DEPLOYMENT_PLAN_INVALID":"이 릴리스는 Windows arm64 Worker를 지원하지 않습니다."
,"error.PROMPT_PRESETS_STALE":"다른 기기에서 프리셋이 변경되었습니다. 새로고침한 뒤 병합된 값을 확인하세요."
,"error.SNAPSHOT_CONFIRMATION_MISMATCH":"영구 삭제 확인 문구가 일치하지 않습니다."
,"error.WINDOWS_PROVIDER_LOGIN_EXTERNAL":"공식 CLI에서 Provider 로그인을 완료한 뒤 상태를 새로고침하세요."
,"error.PROVIDER_PLATFORM_UNSUPPORTED":"{provider} Provider는 아직 Windows 서버에서 실행할 수 없습니다."
,"error.SHARE_TARGET_EXPIRED":"공유된 내용이 만료되었거나 이미 열렸습니다."
,"error.PLATFORM_UNSUPPORTED":"Provider 실행 파일 선택은 Windows 또는 원격 Worker 호스트가 필요합니다."
,"error.GITHUB_LOGIN_ON_HOST_REQUIRED":"Desktop Worker 호스트에서 직접 GitHub CLI 로그인을 시작한 뒤 연결을 다시 확인하세요."
,"error.GITHUB_TOKEN_LOCAL_ONLY":"GitHub 토큰은 해당 호스트의 Desktop Worker 로컬 설정에서만 입력하세요."
,"error.SOURCE_TASK_WORKSPACE_MISMATCH":"원본 작업이 이 작업공간에 속하지 않습니다."
,"error.WORKSPACE_FILE_EDIT_TOO_LARGE":"편집한 파일이 256 KiB 제한을 초과했습니다."
,"error.HOST_OFFLINE":"PC가 꺼져 있거나 연결이 끊겨 있습니다."
,"error.WORKER_FILES_UNSUPPORTED":"이 PC의 Worker가 파일을 보낼 수 없는 옛 버전입니다. Worker를 업데이트한 뒤 다시 시도하세요."
,"error.WORKER_FILE_INVALID":"PC에서 받은 파일 내용이 올바르지 않습니다. 다시 시도하세요."
,"error.WORKSPACE_FILE_NOT_FOUND":"파일이 없습니다. 옮겨졌거나 지워졌을 수 있습니다."
,"error.WORKSPACE_FILE_UNREADABLE":"이 파일을 읽을 권한이 없습니다."
,"error.WORKSPACE_FILE_SYMLINK":"심볼릭 링크로 연결된 파일은 열 수 없습니다."
,"error.WORKSPACE_FILE_PATH_ESCAPE":"작업공간 밖의 파일은 열 수 없습니다."
,"error.WORKSPACE_FILE_EXPECTED":"폴더가 아닌 파일만 열 수 있습니다."
,"error.INVALID_WORKSPACE_FILE_PATH":"작업공간 안의 파일 경로가 아닙니다."
,"error.WORKSPACE_IMAGE_PREVIEW_TOO_LARGE":"이미지가 비어 있거나 20 MiB보다 커서 미리 볼 수 없습니다."
,"error.WORKSPACE_IMAGE_PREVIEW_UNSUPPORTED":"PNG, JPEG, GIF, WebP, AVIF 이미지가 아니거나 파일이 손상되었습니다."
,"error.HTML_PREVIEW_INVALID_UTF8":"UTF-8로 저장된 HTML만 미리 볼 수 있습니다."
,"error.HTML_PREVIEW_SENSITIVE_CONFIRMATION_REQUIRED":"민감한 파일은 확인한 뒤에만 미리 볼 수 있습니다."
,"error.FILE_REQUESTS_LIMITED":"짧은 시간에 파일을 너무 많이 열었습니다. 1분쯤 뒤에 다시 시도하세요."
,"conversation.imageFailed":"이미지를 표시할 수 없습니다. {reason}"
,"error.PR_TASK_NOT_COMPLETED":"Pull request는 작업이 완료된 뒤에 사용할 수 있습니다."
,"error.PR_WORKSPACE_REQUIRED":"이 작업에는 Workspace가 없습니다."
,"error.PR_CREATE_IN_PROGRESS":"이 작업의 pull request 생성이 이미 진행 중입니다."
,"error.ENOTDIR":"Workspace가 디렉터리가 아닙니다."
,"error.CONTROL_HANDOFF_REQUIRED":"외부 세션은 컨텍스트 정리 전에 명시적인 제어권 인계가 필요합니다."
,"error.APPROVAL_UNSUPPORTED":"이 Claude 런타임은 대화형 승인 응답 채널을 제공하지 않습니다."
,"error.USER_INPUT_UNSUPPORTED":"이 Provider는 구조화된 사용자 입력 응답 채널을 제공하지 않습니다."
,"error.TASK_RECOVERY_SOURCE_ACTIVE":"원본 작업은 더 이상 복구할 수 없습니다."
,"error.TASK_RECOVERY_SOURCE_ADVANCED":"복구를 시작하기 전에 원본 스레드가 진행되었습니다."
,"error.MODEL_NOT_ENABLED":"{provider} 모델이 글로벌 모델 카탈로그에서 활성화되어 있지 않습니다: {model}"
,"error.HTML_PREVIEW_TOO_LARGE":"HTML 미리보기가 {limit} 제한을 초과했습니다."
,"quota.observedSevenDays":"관측된 API 사용량 · 최근 7일","quota.observedTokens":"입력 {input} · 출력 {output} 토큰","quota.observedTasks":"측정 작업 {count}개","quota.accountLimitsUnavailable":"공급자가 계정 할당량 API를 제공하지 않습니다.","quota.prepaidLimits":"이 공급자는 세션·주간 한도 대신 선불 크레딧 잔액을 표시합니다.","quota.balance":"남은 잔액","quota.balanceSplit":"충전 {toppedUp} · 무료 {granted}","quota.balanceDepleted":"잔액이 모두 소진되었습니다. 충전해야 요청을 계속 보낼 수 있습니다.","model.providerDefaults":"{provider} 기본값","model.providerModels":"{provider} 모델","model.providerRuntime":"{provider} 런타임"
,"quota.resetCredits":"사용량 리셋권","quota.resetCreditsCount":"{count}장","quota.resetCreditsNone":"보유한 리셋권이 없습니다.","quota.resetCreditExpires":"{date}까지 · {days}일 남음","quota.resetCreditExpiresToday":"{date}까지 · 오늘 만료","quota.resetCreditNoExpiry":"만료 없음","quota.resetCreditWaiting":"지금은 사용 불가","quota.resetCreditsMore":"외 {count}장","quota.resetCreditsRedeemHint":"여기서는 표시만 합니다. 사용은 각 공식 앱에서 하세요."
,"quota.resetCreditShort":"{date} 만료 · D-{days}","quota.resetCreditShortToday":"{date} 오늘 만료","quota.resetCreditsProvider":"{provider} 리셋권 {count}장 · {expiry}","quota.resetCreditsNearest":"가장 빠른 만료: {expiry}"
,"quota.resetCreditsUrgent":"{count}장 곧 만료","quota.resetCreditsUrgentDetail":"{count}장이 3일 안에 만료됩니다"
,"antigravityExecution.backend":"Gemini 실행 방식","antigravityExecution.body":"같은 Gemini 아바타와 대화 UI에서 Antigravity 에이전트 또는 Vertex 직접 응답 엔진을 선택합니다. 기존 세션은 시작할 때의 방식을 유지합니다.","antigravityExecution.consumer":"Antigravity","antigravityExecution.vertex":"Vertex API","antigravityExecution.project":"Google Cloud 프로젝트 ID","antigravityExecution.location":"Vertex 리전","antigravityExecution.locationHelp":"글로벌에서 429가 잦으면 미국(us 다중 리전)을 쓰세요. 직접 입력에는 us-central1 같은 단일 리전 이름을 넣습니다.","antigravityExecution.locationCustom":"직접 입력","antigravityExecution.locationUs":"미국","antigravityExecution.locationGlobal":"글로벌","antigravityExecution.credentialsPath":"서비스 계정 키 파일 경로","antigravityExecution.projectPlaceholder":"my-google-cloud-project","antigravityExecution.locationPlaceholder":"us-central1","antigravityExecution.credentialsPlaceholder":"/path/to/service-account.json","antigravityExecution.credentialsUpload":"서비스 계정 JSON","antigravityExecution.credentialsConfigured":"안전하게 저장된 서비스 계정 JSON을 사용 중입니다.","antigravityExecution.credentialsChoose":"JSON 파일 선택","antigravityExecution.credentialsReplace":"JSON 교체","antigravityExecution.credentialsUploading":"JSON 저장 중","antigravityExecution.credentialsUploaded":"{type} 인증 JSON 저장됨 · 연결 확인을 시작했습니다","antigravityExecution.credentialsSize":"인증 JSON 파일은 1 MiB 이하여야 합니다","antigravityExecution.credentialsHelp":"Google Cloud 서비스 계정 키 JSON을 업로드하세요. Workhouse가 비공개 파일 권한으로 저장하고 Vertex API를 직접 호출합니다.","antigravityExecution.connectCloud":"Google Cloud 연결","antigravityExecution.applyTest":"적용 후 Vertex 확인","antigravityExecution.testing":"Vertex 확인 중","antigravityExecution.testSuccess":"Vertex 연결됨 · 모델 {count}개","antigravityExecution.testFailed":"Vertex API에 연결하지 못했습니다.","antigravityExecution.loadFailed":"Gemini 실행 설정을 불러오지 못했습니다.","antigravityExecution.createConsumer":"Antigravity 개인 계정 할당량","antigravityExecution.createVertex":"Vertex API · {project} · {location}","antigravityExecution.quotaUnavailable":"Vertex 비용과 할당량은 Google Cloud에서 관리됩니다.","antigravityExecution.accountManaged":"Vertex 모드는 OAuth 로그인 대신 실행 기본값에 업로드한 서비스 계정 키로 연결합니다. 같은 Gemini 아바타와 감정 표현을 유지합니다.","antigravityExecution.vertexQuotaTitle":"Vertex 동적 공유 할당량","antigravityExecution.vertexQuotaScope":"{project} · {location}","antigravityExecution.vertexQuotaBody":"Gemini 2.5 PayGo는 고정 5시간·주간 퍼센트 대신 동적 공유 용량을 사용합니다. 429는 리셋 대기형 소진이 아니라 일시적인 공유 용량 혼잡입니다.","antigravityExecution.creditsUrlPlaceholder":"https://console.cloud.google.com/billing/.../credits/all","antigravityExecution.creditsUrl":"Google Cloud 크레딧 페이지","antigravityExecution.creditsUrlHelp":"Billing의 Credits 페이지 주소를 저장해 크레딧 카드에서 바로 엽니다.","antigravityExecution.vertexCreditTitle":"Google Cloud 크레딧","antigravityExecution.vertexCreditBody":"Vertex 사용료는 Google Cloud 결제 크레딧에서 차감됩니다. Google은 남은 프로모션 크레딧을 공개 API로 제공하지 않아 정확한 잔액은 Billing에서 확인해야 합니다.","antigravityExecution.vertexAgent":"Vertex Agent","antigravityExecution.consumerBody":"Antigravity는 개인 Google 계정으로 agy 에이전트를 실행하며 자체 코딩 도구와 할당량을 사용합니다.","antigravityExecution.vertexBody":"Vertex Direct는 Vertex REST API로 직접 응답합니다. 파일·셸 도구가 없는 응답 전용 엔진입니다.","antigravityExecution.vertexAgentBody":"Vertex Agent는 같은 Vertex 프로젝트로 공식 Gemini CLI를 실행합니다. 파일·편집·검색 도구를 사용할 수 있고 사용료는 Google Cloud에 청구됩니다. 에이전트 턴은 직접 응답보다 토큰을 더 많이 사용합니다.","antigravityExecution.createVertexAgent":"Vertex Agent · Gemini CLI · {project} · {location}","antigravityExecution.geminiCliStatus":"Gemini CLI: {state} · {version}","antigravityExecution.geminiCliReady":"준비됨","antigravityExecution.geminiCliMissing":"미설치","antigravityExecution.geminiCliScope":"Vertex 프로젝트 {project} · {location}","antigravityExecution.geminiCliRipgrep":"ripgrep이 없어 내장 검색 도구로 대체됩니다. 검색이 느려집니다.","antigravityExecution.geminiCliInstall":"Workhouse 호스트에서 scripts/install-gemini-cli.mjs로 설치하세요.","antigravityExecution.geminiCliShellNote":"작업 공간 쓰기는 파일 편집만 자동 실행합니다. 셸 명령은 전체 권한 프로필이 필요합니다.","antigravityExecution.vertexCreditOpen":"Google Cloud Billing에서 잔액 보기"
,"vertexSearch.label":"Google 검색 그라운딩","vertexSearch.sourcesLabel":"Google 검색","vertexSearch.source":"출처 {index}","vertexSearch.suggestions":"Google 검색 추천 검색어","vertexSearch.off":"끔","vertexSearch.auto":"자동","vertexSearch.always":"항상","vertexSearch.retentionNotice":"기본값은 끔입니다. 검색을 켜면 Google Search 그라운딩의 데이터 보관 정책이 적용됩니다.","vertexSearch.nextTurnNotice":"변경 사항은 다음 발화부터 적용되며 후속 발화와 분기에 상속됩니다."
,"settings.artifacts":"산출물 정리","artifacts.title":"작업공간 산출물","artifacts.body":"Workhouse가 기록한 산출물을 작업공간별로 확인하고 식별된 임시 저장소를 정리합니다.","artifacts.boundaryTitle":"기록된 산출물만 정확한 관리 대상입니다","artifacts.boundaryBody":"Workhouse가 발급한 런타임 경로 밖의 파일, 이전의 미기록 산출물, Docker 레이어와 원격 Worker 파일은 표시되지 않을 수 있습니다. 목록이 비어 있어도 작업공간이 완전히 깨끗하다는 뜻은 아닙니다.","artifacts.recorded":"기록됨","artifacts.present":"현재 존재","artifacts.missing":"디스크에서 없음","artifacts.changed":"신원 변경","artifacts.items":"개","artifacts.empty":"아직 기록된 산출물이 없습니다.","artifacts.status.present":"존재함","artifacts.status.missing-on-disk":"디스크에서 없음","artifacts.status.identity-changed":"보호됨 · 신원 변경"
,"artifacts.showMissing":"사라진 기록 보기 ({count})","artifacts.hideMissing":"사라진 기록 숨기기","artifacts.collapsedHint":"필요한 작업공간만 펼쳐서 확인하세요.","artifacts.selectAll":"삭제 가능 모두 선택 ({count})","artifacts.clearSelection":"선택 해제","artifacts.cleanOld":"오래된 항목 정리 ({count})"
,"common.next":"다음","externalAccess.title":"외부 접속","externalAccess.body":"임의 명령을 허용하지 않고 원격 접속 상태를 감지·설정·검증합니다.","externalAccess.configure":"설정","externalAccess.currentMode":"현재 보호 방식","externalAccess.address":"접속 주소","externalAccess.step":"{total}단계 중 {current}","externalAccess.choose":"접속 방식 선택","externalAccess.local":"로컬 네트워크","externalAccess.localBody":"이 컴퓨터 또는 신뢰하는 LAN 안에서만 접속합니다.","externalAccess.tailscaleBody":"로그인한 tailnet 사용자만 HTTPS로 접속합니다.","externalAccess.cloudflareBody":"Cloudflare Access로 보호된 인터넷 hostname을 사용합니다.","externalAccess.detect":"설치 및 상태 감지","externalAccess.detected":"감지 결과","externalAccess.installation":"설치","externalAccess.installed":"설치됨","externalAccess.notInstalled":"설치되지 않음","externalAccess.service":"서비스","externalAccess.running":"실행 중","externalAccess.stopped":"중지됨","externalAccess.login":"로그인","externalAccess.loggedIn":"로그인됨","externalAccess.loginRequired":"로그인 필요","externalAccess.state":"상태","externalAccess.input":"필요한 설정값","externalAccess.localReady":"외부 서비스 설정을 변경하지 않습니다.","externalAccess.hostname":"외부 hostname","externalAccess.allowedEmail":"허용 이메일 (정확히 일치)","externalAccess.runMode":"cloudflared 실행 방식","externalAccess.existing":"기존 Tunnel 검증","externalAccess.hostService":"호스트 서비스","externalAccess.teamDomain":"Access 팀 도메인","externalAccess.audience":"Access audience","externalAccess.token":"Tunnel token","externalAccess.tokenHelp":"토큰은 브라우저로 다시 보내거나 DB에 저장하지 않습니다. 관리 모드는 0600 token-file을 만듭니다.","externalAccess.review":"변경 내용 확인","externalAccess.plan":"실행 전 변경 계획","externalAccess.exposure":"공개 범위:","externalAccess.authBoundary":"인증 경계:","externalAccess.restart":"재시작:","externalAccess.approve":"승인하고 적용","externalAccess.applying":"설정 적용 중","externalAccess.tests":"연결 시험","externalAccess.testAgain":"다시 검사","externalAccess.complete":"외부 접속 준비 완료","externalAccess.open":"이 기기에서 열기","externalAccess.qrAlt":"Workhouse 외부 주소 QR 코드"
,"setup.access.current":"현재 구성 유지","setup.access.openWizard":"외부 접속 마법사 열기"
,"externalAccess.state.not_detected":"감지되지 않음","externalAccess.state.installed":"설치됨","externalAccess.state.service_stopped":"서비스 중지됨","externalAccess.state.authentication_required":"로그인 필요","externalAccess.state.connected":"연결됨","externalAccess.state.configured":"구성됨","externalAccess.state.planning":"계획 생성 중","externalAccess.state.awaiting_approval":"승인 대기","externalAccess.state.applying":"적용 중","externalAccess.state.testing":"시험 중","externalAccess.state.healthy":"정상","externalAccess.state.degraded":"확인 필요","externalAccess.state.misconfigured":"구성 불일치","externalAccess.state.permission_required":"관리자 승인 필요","externalAccess.state.unsupported_version":"지원하지 않는 버전","externalAccess.state.external_action_required":"외부 작업 필요","externalAccess.state.interrupted":"중단됨","externalAccess.state.rolling_back":"되돌리는 중","externalAccess.state.failed":"실패"
,"externalAccess.rollback":"되돌리기 계획 만들기","externalAccess.remove":"구성 제거 또는 변경","externalAccess.provider.tailscale":"Tailscale","externalAccess.provider.cloudflare":"Cloudflare Access","externalAccess.hostnamePlaceholder.tailscale":"device.tailnet.ts.net","externalAccess.hostnamePlaceholder.cloudflare":"workhouse.example.com","externalAccess.sidecar":"Docker sidecar","externalAccess.teamDomainPlaceholder":"https://team.cloudflareaccess.com","externalAccess.commands":"검토할 명령","externalAccess.commandAutomatic":"승인 후 Workhouse가 이 고정 명령을 실행합니다.","externalAccess.commandOperator":"운영자가 내용을 확인한 뒤 이 명령을 실행합니다.","externalAccess.adminRequired":"관리자 승인"
,"workspace.instructions":"지침","workspace.instructionsFor":"{name} 지침","workspace.instructionsBody":"새 작업에 리비전 스냅샷으로 적용하고 세션 지침으로 유지합니다.","workspace.instructionsEnabled":"Workspace 지침 사용","workspace.instructionAgentEditable":"에이전트 편집 허용","workspace.instructionEditedByAgent":"에이전트가 수정함","workspace.instructionSources":"지침 출처","workspace.sourceManaged":"관리 텍스트","workspace.sourceRepository":"저장소 문서","workspace.sourceCombined":"관리 텍스트 + 저장소","workspace.restartPolicy":"재시작 안내","workspace.restartNever":"요청하지 않음","workspace.restartRuntime":"런타임 변경 후 요청","workspace.restartAlways":"항상 요청","workspace.executionMode":"에이전트 완료 안내","workspace.executeInstruct":"필요 작업을 보고","workspace.executeConfirm":"미승인 작업 전 확인","workspace.executeAutoSafe":"승인된 안전 작업 수행","workspace.instructionMarkdown":"관리 Markdown","workspace.instructionPlaceholder":"예: 서버 코드를 바꾸면 빌드 후 재시작하고 변경 동작을 직접 확인한다.","workspace.requireCheck":"정적 검사","workspace.requireTest":"테스트","workspace.requireBuild":"빌드","workspace.requireDirectVerification":"동작 직접 확인","workspace.policyGuidanceOnly":"이 설정은 에이전트 지침입니다. Workhouse가 검사·빌드·재시작을 자동 실행하거나 완료를 증명하지는 않습니다.","workspace.instructionRevision":"리비전 {revision}","workspace.instructionsSaved":"Workspace 지침을 저장했습니다. 새 세션부터 이 리비전을 사용합니다."
,"proton.title":"Proton Drive","proton.body":"이 서버의 공식 Proton Drive CLI를 연결하고 완료된 작업에서 선택한 산출물을 업로드합니다.","proton.connected":"연결됨","proton.loginRequired":"로그인 필요","proton.incompatible":"이 호스트와 CLI가 호환되지 않음","proton.notInstalled":"CLI 설치 안 됨","proton.unavailable":"CLI 사용 불가","proton.cliHint":"Workhouse 서버에 공식 Proton Drive CLI를 설치하세요.","proton.login":"로그인","proton.logout":"로그아웃","proton.logoutConfirm":"이 서버의 Proton Drive에서 로그아웃할까요?","proton.downloadCli":"공식 CLI 다운로드","proton.loginRunning":"브라우저 로그인을 기다리는 중…","proton.loginCompleted":"로그인 완료","proton.loginFailed":"로그인 실패","proton.openLogin":"Proton 로그인 열기","proton.enable":"Proton 업로드 사용","proton.enableBody":"완료된 로컬 작업에서 명시적으로 확인한 업로드만 허용합니다.","proton.remoteRoot":"원격 기본 폴더","proton.maxSize":"최대 업로드 크기","proton.verify":"원격 존재 확인","proton.verifyBody":"업로드 후 정확한 원격 경로를 조회합니다. 원격 체크섬 비교는 아닙니다.","proton.manualOnly":"항상 명시적인 확인 필요","proton.manualOnlyBody":"작업 완료만으로 자동 업로드하지 않으며 공개 공유 링크도 만들지 않습니다.","proton.saved":"Proton Drive 설정을 저장했습니다.","proton.history":"최근 업로드","proton.noUploads":"기록된 Proton 업로드가 없습니다.","proton.uploadAction":"Proton에 업로드","proton.uploadTitle":"Proton Drive 업로드","proton.uploadCompleted":"업로드 완료","proton.source":"원본","proton.size":"크기","proton.destination":"대상","proton.confirmBody":"위 스테이징 파일과 체크섬을 Proton Drive로 전송합니다.","proton.confirmUpload":"업로드 확인","proton.uploading":"업로드 중…","proton.workspaceFile":"Workspace 상대 파일","proton.workspaceOnly":"이 완료 작업의 로컬 Workspace 내부 일반 파일만 선택할 수 있습니다.","proton.reviewUpload":"업로드 검토","proton.preparing":"준비 중…","proton.status.prepared":"준비됨","proton.status.running":"업로드 중","proton.status.verifying":"확인 중","proton.status.completed":"완료","proton.status.failed":"실패","proton.status.cancelled":"취소됨","proton.status.delivery-uncertain":"확인 필요"
,"common.done":"완료","conversation.toneGlobalGroup":"기본값","conversation.toneSessionGroup":"이번 세션에서만","conversation.toneGlobalCurrent":"현재: {tone}","conversation.toneOverride":"이 세션만","conversation.toneCustomPlaceholder":"이 세션에서 쓸 말투를 직접 적어주세요.","conversation.toneSheetTitle":"{name} 말투","create.summaryExpand":"모두 보기","create.saySingle":"{provider}[이가] {workspace}에서 {automation}[으로] {mode}","create.sayReview":"{participants}[이가] {workspace}[을를] {method}하고, {primary}[이가] {finish}","create.sayConversation":"{first}[이가] 먼저 말하고 {others}[와과] {flow}[으로], 모델당 {turns}까지 · {automation}","create.sayFinishFix":"수정까지 적용","create.sayFinishReport":"결과만 정리","create.runPlan":"실행 계획","create.dangerBand":"이 작업은 되돌릴 수 없는 변경을 만들 수 있습니다.","create.turnLimitHint":"숫자를 눌러 바로 고칠 수 있습니다. 1–100.","create.optional":"선택","create.sectionOptions":"선택 사항","create.sectionProgress":"진행","create.permissionSection":"권한","create.hardToUndo":"되돌리기 어려움","create.participantCount":"{count}명","create.firstResponderBadge":"첫 응답","create.finalPrimaryBadge":"최종 정리"
,"create.sectionEngine":"실행 모델"
,"conversation.toneScopeGlobal":"글로벌"
,"build.historyMore":"완료된 빌드 {count}개 더"
,"proton.attach":"Proton Drive에서 첨부","proton.pickerTitle":"Proton Drive","proton.pickerBody":"서버가 직접 받아오므로 브라우저 업로드 용량 제한을 받지 않습니다.","proton.empty":"이 폴더에는 파일이 없습니다.","proton.importing":"가져오는 중…","proton.up":"상위 폴더","proton.enableFirst":"글로벌 설정에서 Proton Drive를 먼저 켜세요."
,"mcp.settingsTab":"외부 MCP","mcp.title":"외부 MCP 서버","mcp.body":"원격 HTTP MCP 서버를 연결하고 역할별로 필요한 도구만 노출합니다.","mcp.add":"서버 추가","mcp.priorityBody":"활성 서버의 용도가 겹치면 목록의 첫 서버를 사용합니다. 우선순위는 서버 순서로 조정하세요.","mcp.moveUp":"서버 위로 이동","mcp.moveDown":"서버 아래로 이동","mcp.remoteOnly":"HTTPS 주소 전용","mcp.remoteOnlyBody":"원격 서버는 HTTPS여야 하며 HTTP는 localhost에서만 허용합니다. 타사 서버 코드는 설치하거나 배포물에 포함하지 않습니다.","mcp.grokUnsupported":"Grok은 지원하지 않음","mcp.grokUnsupportedBody":"현재 Grok 실행기는 MCP 서버 설정을 받을 수 없습니다. 이 서버들은 지원되는 Provider에만 적용됩니다.","mcp.unnamed":"새 MCP 서버","mcp.enabled":"사용","mcp.disabled":"사용 안 함","mcp.name":"이름","mcp.namePlaceholder":"예: Tavily 검색","mcp.url":"MCP 주소","mcp.urlPlaceholder":"https://mcp.example.com/mcp","mcp.roles":"용도","mcp.role.default-search":"기본 검색","mcp.role.semantic-search":"의미 검색","mcp.role.crawl":"사이트 크롤링","mcp.role.url-read":"URL 읽기","mcp.readOnly":"이 서버가 읽기 전용 도구만 제공함을 확인합니다","mcp.readOnlyBody":"운영자의 필수 확인입니다. Workhouse는 타사 도구 구현을 검사하거나 쓰기 도구를 기술적으로 차단할 수 없습니다.","mcp.secret":"Bearer 토큰","mcp.secretConfigured":"비밀값 저장됨","mcp.secretClear":"저장된 토큰 삭제","mcp.secretReplace":"저장된 값 유지 · 교체할 때만 입력","mcp.secretEnter":"인증이 필요한 서버에서만 입력","mcp.secretBody":"비밀값은 저장할 때만 전송하며 이 입력란으로 다시 불러오지 않습니다.","mcp.empty":"등록된 외부 MCP 서버가 없습니다.","mcp.validation":"모든 서버에 이름, HTTPS 주소(또는 localhost HTTP), 한 개 이상의 용도를 입력하세요.","mcp.saved":"외부 MCP 설정을 저장했습니다."
,"setup.stage.server":"서버","setup.stage.providers":"Provider","setup.stage.workspaceSimple":"작업 폴더","setup.stage.done":"준비 완료","setup.notInstalled":"미설치","setup.loginRequired":"로그인 필요","setup.available":"사용 가능","setup.needsCheck":"확인 필요","setup.installProvider":"{name} 설치","setup.installing":"설치 중…","setup.installFailed":"설치하지 못했습니다.","setup.openLogin":"공식 로그인 열기","setup.testStarting":"테스트 시작 중…","setup.testRunning":"첫 응답을 기다리는 중…","setup.testFailed":"테스트 작업이 실패했습니다. 상세 내용을 확인하고 다시 시도하세요.","setup.doneTitle":"첫 작업에 성공했습니다","setup.doneBody":"설정이 끝났습니다. 이제 Claude Code 또는 Codex에게 자연어로 작업을 요청할 수 있습니다.","setup.continueReady":"사용 가능한 Provider로 계속","setup.later":"나중에 하기","setup.laterBody":"자동 표시를 끕니다. 글로벌 설정에서 언제든 다시 열 수 있습니다.","setup.closeAndHide":"첫 설정을 닫고 자동 표시 끄기","setup.settingsTitle":"첫 설정 패널","setup.showOnStartup":"설정 완료 전 자동으로 표시","setup.showOnStartupBody":"새로고침하거나 다시 접속할 때 미완료 첫 설정 패널을 엽니다. 꺼도 설정 진행 상황은 유지됩니다.","setup.openNow":"첫 설정 패널 지금 열기","setup.autoShowEnabled":"첫 설정 패널 자동 표시를 켰습니다.","setup.autoShowDisabled":"첫 설정 패널 자동 표시를 껐습니다."
,"collaborationBoard.automation.title":"자동 진행","collaborationBoard.automation.start":"자동 진행 시작","collaborationBoard.automation.retry":"단계 다시 시도","collaborationBoard.automation.pause":"현재 단계 후 멈춤","collaborationBoard.automation.stopping":"현재 단계 후 멈추는 중","collaborationBoard.automation.resume":"자동 진행 계속","collaborationBoard.automation.approve":"승인하고 완료","collaborationBoard.automation.revise":"수정 요청","collaborationBoard.automation.stopAfter":"중단 지점","collaborationBoard.automation.stop.none":"승인까지 계속","collaborationBoard.automation.stop.work":"작업 후","collaborationBoard.automation.stop.review":"검토 후","collaborationBoard.automation.round":"{count}차","collaborationBoard.automation.state.idle":"수동","collaborationBoard.automation.state.running":"진행 중","collaborationBoard.automation.state.stopping":"중단 대기","collaborationBoard.automation.state.paused":"멈춤","collaborationBoard.automation.state.blocked":"확인 필요","collaborationBoard.automation.stage.work":"작업","collaborationBoard.automation.stage.review":"검토","collaborationBoard.automation.stage.revision":"수정","collaborationBoard.automation.stage.approval":"승인","collaborationBoard.event.automation_started":"자동 진행 시작","collaborationBoard.event.automation_stop_requested":"단계 후 중단 요청","collaborationBoard.event.automation_paused":"자동 진행 멈춤","collaborationBoard.event.automation_resumed":"자동 진행 재개","collaborationBoard.event.automation_session_recovered":"연결 세션 복구","collaborationBoard.event.automation_dispatch":"단계 실행 요청","collaborationBoard.event.automation_stage_started":"자동 단계 시작","collaborationBoard.event.automation_stage_report":"단계 보고서","collaborationBoard.event.automation_blocked":"자동 진행 확인 필요","collaborationBoard.event.automation_advanced":"다음 단계로 이동","collaborationBoard.event.automation_approval_required":"사용자 승인 필요","collaborationBoard.event.automation_approved":"자동 진행 승인","collaborationBoard.event.automation_revision_requested":"수정 요청","collaborationBoard.automation.reason.decisionRequired":"작업을 끝내려면 승인하거나 수정을 요청하세요.","collaborationBoard.automation.reason.waitingUser":"연결 세션이 응답을 기다립니다.","collaborationBoard.automation.reason.waitingApproval":"연결 세션이 도구 승인을 기다립니다.","collaborationBoard.automation.reason.userPause":"현재 단계 후 자동 진행을 멈췄습니다.","collaborationBoard.automation.reason.stopPoint":"설정한 중단 지점에 도달했습니다.","collaborationBoard.automation.reason.executionSettings":"구현자 추론 설정이 작업 시작 경로에서 거절되었습니다. 수정 후 다시 시도하세요.","collaborationBoard.automation.reason.dispatchFailed":"다음 세션을 시작하지 못했습니다.","collaborationBoard.automation.startNeedsWorkspace":"자동 진행 전에 작업공간을 지정하세요.","collaborationBoard.event.automation_dispatch_failed":"자동 단계 실행 실패","collaborationBoard.collaborationWaitingUser":"검토 협업 세션이 응답을 기다립니다. 해당 세션을 열어 이어가세요.","collaborationBoard.collaborationWaitingApproval":"검토 협업 세션이 승인을 기다립니다. 해당 세션을 열어 이어가세요.","collaborationBoard.openCollaborationSession":"검토 세션 열기"
,"session.effort.ultra":"울트라","status.badge.running":"실행 중","status.badge.attention":"확인 필요","status.badge.delayed":"응답 지연","status.badge.failed":"실패","status.badge.completed":"완료","settings.inheritsGlobal":"↳ 전역 기본값 따름"
,"settings.group.personal":"개인","settings.group.agents":"에이전트","settings.page.agents":"에이전트별 설정","settings.group.environment":"작업 환경","settings.group.integrations":"연동","settings.group.admin":"관리","settings.page.general":"일반·화면","settings.page.notifications":"알림","settings.page.policy":"실행 정책","settings.page.workspace":"작업공간·프로젝트","settings.page.hosts":"호스트·Worker","settings.page.git":"Git","settings.page.mcp":"MCP 서버","settings.page.participants":"외부 참여자","settings.page.storage":"저장소·Proton Drive","settings.page.access":"접근·보안","settings.page.system":"시스템·업데이트","settings.page.about":"정보·라이선스","settings.page.general.body":"언어, 화면, 읽기 크기, 에이전트 표시 방식.","settings.page.notifications.body":"어떤 이벤트를 알릴지, 어떻게 전달할지.","settings.page.policy.body":"새 작업이 시작할 때 쓰는 전역 기본값입니다. 에이전트별 값은 각 에이전트 페이지에 있습니다.","settings.page.access.body":"최근 이 서버에 접속한 주체와 외부 공개 방식.","settings.page.storage.body":"기록된 산출물, 로컬 스냅샷, Proton Drive 업로드.","settings.page.system.body":"첫 설정, 진단, 애플리케이션·런타임 업데이트.","settings.searchPlaceholder":"설정 검색","settings.searchEmpty":"“{query}”와 일치하는 설정이 없습니다.","settings.navLabel":"설정 항목","settings.backToList":"전체 설정","settings.changedCount":"저장하지 않은 변경 {count}개","settings.revert":"되돌리기","settings.close":"설정 닫기","settings.providerTab.defaults":"실행 기본값","settings.providerTab.account":"계정·연결","settings.providerTab.character":"캐릭터","settings.providerTab.runtime":"런타임","settings.providerTab.delegation":"위임","settings.provider.reconnect":"다시 연결","settings.provider.runtimeVersion":"런타임 {version}","settings.provider.runtimeUnknown":"런타임 버전 미확인","settings.provider.apiProvider":"API 공급자","settings.provider.notConnected":"연결 안 됨","settings.provider.pageBody":"{name}의 기본값·계정·캐릭터·런타임·위임을 한곳에서 관리합니다.","settings.section.language":"언어","settings.section.appearance":"화면","settings.section.accent":"강조 색","settings.section.accentBody":"강조 색과 대화 카드 스타일입니다. 어떤 선택에서도 바탕은 중립색을 유지합니다.","settings.section.agentDisplay":"에이전트 표시","settings.section.reading":"읽기","settings.section.behavior":"동작","settings.notifications.events":"이벤트","settings.notifications.delivery":"전달 방식","policy.defaultEffort":"기본 추론 강도","policy.defaultAutomation":"기본 자동화 수준","policy.defaultAgentNote":"아래 추론 강도와 자동화 수준은 기본 에이전트({name})에 적용됩니다. 에이전트별 값은 각 에이전트 페이지에서 바꿉니다.","policy.delegationTitle":"위임 규칙","storage.sections":"저장소 항목","access.securityNote":"공급자 로그인은 각 에이전트 페이지의 계정·연결 탭에 있습니다.","workspace.rowMenu":"{name} 추가 작업","settings.provider.modelListNote":"여기서 켠 모델이 새 작업 작성기의 선택지가 됩니다.","settings.provider.delegationCompatible":"{name}은(는) 실행 기본값의 모델과 추론 강도로 위임 작업을 받습니다.","settings.system.runtimeSummary":"관리형 CLI 런타임입니다. 에이전트별 런타임 카드는 각 에이전트 페이지에 있습니다.","settings.executionDefaultsLoadFailed":"서버 실행 기본값을 불러오지 못했습니다. 새로고침 후 저장하세요.","settings.executionDefaultsUnavailable":"저장된 실행 기본 모델을 사용할 수 없습니다. 실행 기본값에서 활성 모델을 직접 선택하세요. 자동으로 다른 모델을 사용하지 않습니다."
,"nav.sidebar":"사이드바","nav.agents":"에이전트","nav.more":"더보기","nav.newTask":"새 작업","palette.open":"검색 · 명령","palette.title":"명령 팔레트","palette.placeholder":"이동, 새 작업, 설정, 최근 세션…","palette.empty":"일치하는 명령이 없습니다.","palette.group.navigate":"이동","palette.group.newTask":"새 작업","palette.group.settings":"설정","palette.group.recent":"최근 세션","palette.newTaskWith":"{name}로 새 작업","palette.openSettingsPage":"설정 › {name}","sidebar.workspaceCount":"작업공간 {count}개","sidebar.quota":"사용량","sidebar.agentIdle":"대기","sessions.viewTab.all":"전체","sessions.viewTab.active":"실행 중","sessions.viewTab.waiting":"확인 필요","sessions.viewTab.failed":"실패","sessions.viewTab.collaboration":"협업","sessions.filter":"필터","sessions.filterStatus":"상태","sessions.agentFilter":"에이전트","sessions.searchPlaceholder":"세션 검색","sessions.searchHistory":"전체 기록 검색","sessions.clearFilters":"필터 지우기","sessions.removeFilter":"{label} 필터 제거","sessions.group.running":"실행 중","sessions.group.today":"오늘","sessions.group.yesterday":"어제","sessions.group.earlier":"이전","bulk.select":"선택","palette.shortcut":"⌘K","palette.escape":"Esc"
,"create.composerSentence":"{agent}[이가] {workspace}에서 {automation}","create.agentToken":"에이전트·모델","create.start":"작업 시작","create.submitShortcut":"⌘Enter","create.advanced":"고급","create.branch":"브랜치","create.branchHelp":"작업공간의 현재 Git 브랜치를 따릅니다. 새 작업에서는 바꿀 수 없습니다.","create.planFirstHelp":"먼저 계획을 세운 뒤 읽기 전용으로 진행합니다.","home.summaryLine":"{running}개 작업 실행 중 · {waiting}개 확인 필요","home.kpi.running":"실행 중","home.kpi.completedToday":"오늘 완료","home.kpi.uncommitted":"미커밋 파일","home.kpi.workers":"Worker 온라인","home.needsAttention":"확인 필요","home.noAttention":"확인이 필요한 작업이 없습니다.","home.workspaceClean":"변경 없음","home.noWorkspaces":"등록된 작업공간이 없습니다.","home.newTaskIn":"이 작업공간에서 새 작업","home.open":"열기"
,"session.changedFilesChip":"변경 파일 {count}","session.panelOpen":"세션 목록 열기","session.panelClose":"세션 목록 닫기","session.panelLabel":"세션 목록","session.panelShowAll":"전체 목록에서 보기 ({count})","session.panelOnListPage":"세션 화면에는 이미 목록이 있어요"
,"avatar.slotLabel":"{provider}: {state} — 진행 중·최근 작업 보기","avatar.state.running":"작업 중","avatar.state.waiting":"입력·승인 대기","avatar.state.failed":"실패","avatar.state.done":"완료","avatar.state.stopped":"중지됨","avatar.state.idle":"쉬는 중","avatar.state.unseen":"확인하지 않은 결과","avatar.activeRow":"작업 중인 에이전트","avatar.pile":"쉬는 에이전트","avatar.moreActive":"작업 중인 에이전트 {count}명 더 보기","avatar.pop.agents":"에이전트","avatar.pop.inProgress":"진행 중","avatar.pop.noneInProgress":"진행 중인 작업이 없습니다.","avatar.pop.noneRecent":"최근 작업이 없습니다.","avatar.pop.recent":"최근 작업","avatar.pop.settings":"아바타 설정"
,"claudeBilling.title":"결제 방식","claudeBilling.body":"Claude 작업을 구독 한도로 실행할지, Console 조직의 API 키(월간 API 크레딧)로 실행할지 고릅니다.","claudeBilling.useApi":"API 크레딧으로 실행","claudeBilling.useApiBody":"켜면 다음 Claude 요청부터 구독 대신 API 키로 과금됩니다. Max·Team 월간 크레딧을 받은 Console 조직의 키를 쓰세요.","claudeBilling.apiKey":"Anthropic API 키","claudeBilling.apiKeyReplace":"저장된 키 {hint} · 바꾸려면 새 키 입력","claudeBilling.apiKeyHelp":"키는 이 서버에만 저장되고 다시 표시되지 않습니다.","claudeBilling.apiKeyRequired":"API 크레딧으로 바꾸려면 먼저 API 키를 저장하세요.","claudeBilling.saveKey":"키 저장","claudeBilling.saveAndSwitch":"저장하고 전환","claudeBilling.clearKey":"키 삭제","claudeBilling.savedApi":"API 크레딧으로 실행합니다. 다음 Claude 요청부터 적용됩니다.","claudeBilling.savedSubscription":"구독으로 실행합니다. 다음 Claude 요청부터 적용됩니다.","claudeBilling.remaining":"남은 크레딧(추정)","claudeBilling.spent":"이번 주기 사용액","claudeBilling.spentSummary":"{since}부터 {spent} / {total} 사용 · 실행 {runs}회","claudeBilling.monthlyCredit":"월 크레딧(USD)","claudeBilling.resetDay":"갱신일(매월)","claudeBilling.saveCycle":"주기 저장","claudeBilling.cycleInvalid":"월 크레딧은 0 이상, 갱신일은 1~31 사이여야 합니다.","claudeBilling.estimateNote":"남은 크레딧 = 월 크레딧 − 이번 주기 사용액입니다. Anthropic은 크레딧 잔액을 알려 주는 API를 제공하지 않아 직접 계산하며, 구매한 추가 크레딧은 포함되지 않습니다.","claudeBilling.openConsole":"Console 결제 화면 열기","claudeBilling.environmentKey":"실행 환경에 ANTHROPIC_API_KEY 또는 ANTHROPIC_AUTH_TOKEN이 있어 구독 모드에서도 API로 과금될 수 있습니다.","claudeBilling.scopeNote":"이 서버에서 실행하는 Claude 작업에만 적용됩니다. 원격 실행 호스트와 대화형 Claude Code는 바뀌지 않습니다."
,"claudeBilling.spentSummaryOrganization":"{since}부터 조직 전체 {spent} / {total} 사용","claudeBilling.sourceOrganization":"Console 조직의 실제 사용액(Admin API 비용 보고서, 약 5분 지연) 기준입니다.","claudeBilling.sourceLocal":"Workhouse가 API 모드로 실행한 작업 비용만 합산한 값입니다. 정확히 보려면 Admin 키를 등록하세요.","claudeBilling.sourceFallback":"조직 사용액을 읽지 못해 Workhouse 실행분으로 대신 계산했습니다. Admin 키를 확인하세요.","claudeBilling.adminKey":"Admin API 키(선택)","claudeBilling.adminKeyHelp":"Console › 설정 › Admin keys에서 만든 sk-ant-admin 키를 넣으면 조직 전체의 실제 사용액을 읽어 옵니다. 작업 실행에는 쓰이지 않습니다.","claudeBilling.quotaSpent":"이번 주기 {spent} / {total} 사용","claudeBilling.quotaCycle":"월 크레딧","claudeBilling.toggleLabel":"API 크레딧","claudeBilling.toggleNeedsKey":"설정 › Claude › 계정에서 API 키를 먼저 저장하세요.","claudeBilling.toggleOnTitle":"다음 메시지부터 API 크레딧으로 과금됩니다. 모든 Claude 세션에 적용됩니다.","claudeBilling.toggleOffTitle":"다음 메시지부터 구독 한도를 씁니다. 모든 Claude 세션에 적용됩니다."
,"codexBilling.title":"결제 방식","codexBilling.body":"Codex 작업을 ChatGPT 요금제 한도로 실행할지, OpenAI Platform 조직의 API 키(월간 API 크레딧)로 실행할지 고릅니다.","codexBilling.useApi":"API 크레딧으로 실행","codexBilling.useApiBody":"켜면 다음 Codex 요청부터 ChatGPT 요금제 대신 API 키로 과금됩니다. 월간 API 크레딧을 받은 Platform 조직의 키를 쓰세요.","codexBilling.apiKey":"OpenAI API 키","codexBilling.apiKeyReplace":"저장된 키 {hint} · 바꾸려면 새 키 입력","codexBilling.apiKeyHelp":"키는 이 서버에만 저장되고 다시 표시되지 않습니다. ChatGPT 로그인은 그대로 둡니다.","codexBilling.apiKeyRequired":"API 크레딧으로 바꾸려면 먼저 API 키를 저장하세요.","codexBilling.saveKey":"키 저장","codexBilling.saveAndSwitch":"저장하고 전환","codexBilling.clearKey":"키 삭제","codexBilling.savedApi":"API 크레딧으로 실행합니다. 다음 Codex 요청부터 적용됩니다.","codexBilling.savedSubscription":"ChatGPT 요금제로 실행합니다. 다음 Codex 요청부터 적용됩니다.","codexBilling.remaining":"남은 크레딧(추정)","codexBilling.spent":"이번 주기 사용액","codexBilling.spentSummary":"{since}부터 {spent} / {total} 사용 · 실행 {runs}회","codexBilling.monthlyCredit":"월 크레딧(USD)","codexBilling.resetDay":"갱신일(매월)","codexBilling.saveCycle":"주기 저장","codexBilling.cycleInvalid":"월 크레딧은 0 이상, 갱신일은 1~31 사이여야 합니다.","codexBilling.rateInput":"입력 $/1M","codexBilling.rateCached":"캐시 입력 $/1M","codexBilling.rateOutput":"출력 $/1M","codexBilling.ratesHelp":"자체 추정에 쓰는 100만 토큰당 가격입니다. 쓰는 모델의 가격으로 맞추세요. 기본값은 임시값입니다. 우선 처리(빠른 모드) 실행은 2배로 계산합니다.","codexBilling.ratesInvalid":"가격은 0 이상이어야 합니다.","codexBilling.saveRates":"가격 저장","codexBilling.estimateNote":"남은 크레딧 = 월 크레딧 − 이번 주기 사용액입니다. OpenAI는 크레딧 잔액을 알려 주는 API가 없어 직접 계산합니다. 정확한 값은 Platform 결제 화면에서 확인하세요.","codexBilling.openConsole":"Platform 결제 화면 열기","codexBilling.scopeNote":"이 서버에서 실행하는 Codex 작업에만 적용됩니다. 원격 실행 호스트와 Codex CLI·IDE는 바뀌지 않습니다.","codexBilling.spentSummaryOrganization":"{since}부터 조직 전체 {spent} / {total} 사용","codexBilling.sourceOrganization":"Platform 조직의 실제 사용액(Admin API 비용, 몇 분 지연될 수 있음) 기준입니다.","codexBilling.sourceLocal":"Workhouse가 API 모드로 실행한 작업만 아래 가격으로 합산한 값입니다. 정확히 보려면 Admin 키를 등록하세요.","codexBilling.sourceFallback":"조직 사용액을 읽지 못해 Workhouse 실행분으로 대신 계산했습니다. Admin 키를 확인하세요.","codexBilling.adminKey":"Admin API 키(선택)","codexBilling.adminKeyHelp":"Platform › Organization › Admin keys에서 만든 sk-admin 키를 넣으면 조직 전체의 실제 사용액을 읽어 옵니다. 작업 실행에는 쓰이지 않습니다.","codexBilling.toggleNeedsKey":"설정 › Codex › 계정에서 API 키를 먼저 저장하세요.","codexBilling.toggleOnTitle":"다음 메시지부터 Codex가 API 크레딧으로 과금됩니다. 모든 Codex 세션에 적용됩니다.","codexBilling.toggleOffTitle":"다음 메시지부터 ChatGPT 요금제 한도를 씁니다. 모든 Codex 세션에 적용됩니다."

,"speedCost.claude":"빠른 모드는 같은 Opus 모델을 최대 2.5배 빠르게 돌리는 대신 단가가 일반의 2배입니다(Opus 5.5 기준 입력 $8·출력 $40/MTok). 대화 중간에 켜면 지금까지의 대화 전체를 빠른 모드 단가로 한 번 다시 읽습니다.","speedCost.claudeSubscription":"구독으로 실행하면 플랜 한도가 아니라 사용량 크레딧(추가 결제)에서 바로 빠집니다. 사용량 크레딧이 꺼져 있으면 동작하지 않습니다.","speedCost.claudeApi":"API 크레딧에서 2배 속도로 빠집니다. Console 조직에 빠른 모드 권한이 없으면 일반 속도로 다시 실행됩니다.","speedCost.claudeEstimate":"예상: 이번 주기 API 실행 평균 {standard}/회 → 빠른 모드 약 {fast}/회","speedCost.claudeEstimateNone":"예상: 같은 작업을 일반 속도로 돌릴 때 비용의 약 2배","speedCost.codex":"빠름은 약 1.5배 빠른 대신 구독 한도를 일반의 2.5배(구매 크레딧은 2배) 속도로 소모합니다. API 키로 실행하면 API 우선 처리 단가가 적용됩니다.","speedCost.codexEstimate":"예상: 같은 작업량 기준 한도를 약 1.7배 더 씁니다.","auth.connectLongLivedToken":"장기 토큰(1년)으로 연결","auth.error.token_not_found":"토큰을 읽지 못했습니다.","auth.error.token_invalid_bearer":"발급된 토큰으로 Claude를 실행하지 못했습니다(401 Invalid bearer token). 토큰은 활성화하지 않았습니다. CLI 쪽 알려진 문제일 수 있으니 일반 로그인을 계속 쓰거나 나중에 다시 검증해 주세요.","auth.error.token_verification_failed":"토큰은 저장했지만 확인 실행에 실패해 아직 사용하지 않습니다. 잠시 뒤 '다시 검증'을 눌러 주세요.","auth.error.token_store_failed":"토큰을 안전하게 저장하지 못했습니다.","auth.error.long_lived_token_invalid":"장기 토큰 만료/무효 — 재발급 필요","claudeToken.inUse":"장기 토큰 사용 중","claudeToken.stored":"장기 토큰 저장됨 (사용 안 함)","claudeToken.expiresOn":"만료 {date}","claudeToken.estimated":"추정","claudeToken.expiryUnknown":"만료일 알 수 없음","claudeToken.expired":"만료됨 — 재발급 필요","claudeToken.invalid":"장기 토큰 만료/무효 — 재발급 필요","claudeToken.unverified":"검증 안 됨 — 다시 검증 필요","claudeToken.verifyFailed":"검증 실패 — 다시 검증 필요","claudeToken.sourceApp":"앱에서 발급","claudeToken.sourceEnv":"환경변수 CLAUDE_CODE_OAUTH_TOKEN","claudeToken.activeCredential":"현재 실행 자격증명: {name}","claudeToken.credentialAppToken":"장기 토큰(앱 발급)","claudeToken.credentialEnvToken":"장기 토큰(환경변수)","claudeToken.credentialLogin":"일반 로그인","claudeToken.credentialApiKey":"API 키(크레딧 결제)","claudeToken.preference":"인증 우선순위","claudeToken.preferToken":"장기 토큰 우선","claudeToken.preferLogin":"일반 로그인 우선","claudeToken.verify":"다시 검증","claudeToken.verifying":"검증 중…","claudeToken.verifyOk":"장기 토큰으로 Claude 실행을 확인했습니다.","claudeToken.delete":"장기 토큰 삭제","claudeToken.deleteConfirm":"저장된 장기 토큰을 삭제하고 일반 로그인으로 돌아갈까요?\n\n로컬에서만 삭제됩니다. 서버 쪽 토큰을 폐기하려면 claude.ai 계정 설정에서 해제하세요.","claudeToken.deleteNotice":"로컬에서만 삭제됩니다. 서버 쪽 토큰을 폐기하려면 claude.ai 계정 설정에서 해제하세요.","claudeToken.deleted":"장기 토큰을 삭제했습니다.","claudeToken.issuedAtLabel":"발급일","claudeToken.issuedAtSave":"발급일 저장","claudeToken.issuedAtHelp":"앱이 발급하지 않은 토큰이라 발급일을 모릅니다. 발급일을 넣으면 1년 기준으로 만료일을 추정합니다.","claudeToken.bannerSoon":"Claude 장기 토큰이 {date}에 만료됩니다 ({dday}).","claudeToken.bannerExpired":"Claude 장기 토큰이 만료되었습니다. 재발급이 필요합니다.","claudeToken.bannerInvalid":"Claude 장기 토큰이 만료되었거나 무효합니다. 재발급이 필요합니다.","claudeToken.bannerAction":"계정 탭 열기","claudeToken.reissueRequired":"재발급 필요","activity.lastSeconds":"마지막 활동 {seconds}초 전","activity.lastMinutes":"마지막 활동 {minutes}분 {seconds}초 전","activity.lastHours":"마지막 활동 {hours}시간 {minutes}분 전","activity.stalled":"응답 없음","activity.stalledDetail":"{time} 동안 provider 이벤트, 출력, 파일 변경이 없었어요.","activity.keepWaiting":"계속 기다리기","activity.abnormalExit":"비정상 종료","activity.abnormalExitDetail":"작업 프로세스가 결과 없이 종료됐어요.","activity.stallThreshold":"응답 없음 알림 기준","activity.thresholdMinutes":"{minutes}분","activity.otherActivity":"기타 활동","task.stopActiveConfirm":"작업이 활발히 진행 중입니다. 정말 중지할까요?",
  "nav.files": "파일",
  "panel.turn": "차례별",
  "panel.mine": "내 차례",
  "panel.live": "실행 중",
  "panel.recent": "최근",
  "home.askTitle": "무엇을 맡길까요?",
  "home.askPlaceholder": "할 일을 적어 주세요",
  "home.askAgent": "맡길 에이전트",
  "home.askWorkspace": "작업공간 선택",
  "home.askOptions": "모델과 권한 바꾸기",
  "home.replaceCreateDraft": "새 작업 창에 작성 중인 초안이 있어요. 홈에 입력한 내용으로 바꿀까요?",
  "home.providerDisconnected": "선택한 {provider} 연결이 끊겨 실행하지 않았습니다. 연결 상태를 확인하거나 다른 에이전트를 선택해 주세요.",
  "home.markRead": "모두 읽음",
  "home.turnWaiting": "답을 기다려요",
  "home.turnFailed": "실패로 멈췄어요",
  "home.turnNew": "새 결과",
  "home.turnClear": "지금 답할 일이 없습니다.",
  "home.openFilesIn": "{name} 파일 보기",
  "workspace.layoutPage": "화면에 맞춰 보기",
  "workspace.askLines": "{range}줄 고쳐 달라고 하기",
  "model.often": "자주 쓰는 조합",
  "connection.lost": "연결이 끊겼어요, 다시 연결 중",
  "connection.verifying": "전송됐는지 확인하는 중",
  "connection.reload": "새로고침",
  "fatal.title": "화면에 오류가 생겼어요",
  "fatal.copy": "복사",
  "fatal.copied": "복사했어요",
  "fatal.copyFailed": "복사하지 못했어요",
  "fatal.reload": "새로고침",
  "fatal.close": "닫기",
  "error.NETWORK_UNREACHABLE": "서버에 연결하지 못했어요. 연결되면 다시 시도해 주세요.",
  "error.REQUEST_NOT_DELIVERED": "연결이 끊겨 서버에 들어가지 않았어요. 쓰던 글은 그대로 있으니 다시 보내 주세요.",
  "error.REQUEST_OUTCOME_UNKNOWN": "서버에 들어갔는지 확인하지 못했어요. 두 번 들어가지 않게 세션을 먼저 확인한 뒤 다시 보내 주세요.",
  "error.REQUEST_DELIVERED": "요청은 서버에 들어갔지만 결과를 받지 못했어요. 새로고침해서 확인해 주세요.",
  "error.REQUEST_ABANDONED": "연결이 끊긴 뒤 늦게 도착한 요청이라 실행하지 않았어요.",
  "runOnPc.title": "PC에서 작업",
  "runOnPc.running": "{target}로 옮기는 중",
  "runOnPc.done": "{target}에서 시작했어요",
  "runOnPc.asking": "{target}에서 시작하지 못했어요",
  "runOnPc.uncertain": "{target}에서 시작됐는지 확인하지 못했어요",
  "runOnPc.step.waking": "PC 깨우기",
  "runOnPc.step.connecting": "PC Worker 접속 확인",
  "runOnPc.step.checking": "두 폴더 비교",
  "runOnPc.step.copying": "파일 복사",
  "runOnPc.step.starting": "{target}에서 시작",
  "runOnPc.stay": "{source}에서 하기",
  "runOnPc.retry": "다시 시도",
  "runOnPc.lookAgain": "다시 확인",
  "runOnPc.hide": "닫고 기다리기",
  "runOnPc.open": "세션 열기",
  "runOnPc.waiting": "답을 기다리는 PC 작업",
  "runOnPc.more": "외 {count}개",
  "runOnPc.copied": "파일 {count}개를 맞췄어요.",
  "runOnPc.excluded": "비밀 파일로 보여 복사하지 않은 파일 {count}개",
  "runOnPc.truncated": "대화가 길어 오래된 부분은 AI에게 넘기지 못했어요.",
  "runOnPc.fromNext": "바꾸면 다음 요청부터 적용됩니다.",
  "runOnPc.nextOnPc": "다음 요청부터 PC에서 이어 갑니다.",
  "runOnPc.nextOnServer": "다음 요청부터 서버에서 이어 갑니다.",
  "runOnPc.reason.noDevice": "설정에서 PC Worker를 먼저 연결해 주세요.",
  "runOnPc.reason.provider": "Claude, Codex, Antigravity만 PC에서 작업할 수 있어요.",
  "runOnPc.reason.asleep": "PC가 꺼져 있고 깨우기 설정이 없어요.",
  "runOnPc.reason.session": "Workhouse에서 시작한 세션만 옮길 수 있어요.",
  "runOnPc.movedTo": "여기부터 {target}에서 이어짐",
  "runOnPc.earlierCut": "더 오래된 대화는 원래 세션에 남아 있어요",
  "runOnPc.code.NO_DEVICE": "연결된 PC가 없어요.",
  "runOnPc.code.WAKE_FAILED": "PC를 깨우지 못했어요.",
  "runOnPc.code.WAKE_UNCONFIGURED": "PC가 꺼져 있고 깨우기 설정이 없어요.",
  "runOnPc.code.DEVICE_BUSY": "PC가 다른 전원 요청을 처리하고 있어요. 잠시 뒤 다시 시도해 주세요.",
  "runOnPc.code.WORKER_OFFLINE": "PC Worker가 접속하지 않았어요.",
  "runOnPc.code.WORKER_OUTDATED": "PC Worker를 업데이트해야 폴더를 옮길 수 있어요.",
  "runOnPc.code.PROVIDER_UNAVAILABLE": "PC에서 이 AI를 실행할 수 없어요. 설치와 로그인을 확인해 주세요.",
  "runOnPc.code.CHANGED_SINCE": "옮기는 동안 파일이 바뀌었어요.",
  "runOnPc.code.SOURCE_BUSY": "{source}의 같은 폴더에서 다른 세션이 작업 중이에요.",
  "runOnPc.code.TARGET_BUSY": "{target}의 같은 폴더에서 다른 세션이 작업 중이에요.",
  "runOnPc.code.START_FAILED": "세션을 시작하지 못했어요.",
  "runOnPc.code.START_UNKNOWN": "시작 요청의 답을 받지 못했어요. 두 곳에서 함께 돌지 않도록, 확인될 때까지 세션을 멈춰 둡니다.",
  "runOnPc.code.INTERRUPTED": "서버가 다시 시작되어 중단됐어요.",
  "runOnPc.code.MESSAGE_GONE": "대기 중이던 메시지가 지워졌어요.",
  "runOnPc.code.MESSAGE_BLOCKED": "앞선 메시지의 전달 여부가 아직 확인되지 않았어요. 대기열에서 먼저 정해 주세요.",
  "runOnPc.code.FAILED": "옮기는 중 문제가 생겼어요.",
  "error.SESSION_MOVED": "이 세션은 다른 기기로 옮겨졌어요. 옮겨진 세션에서 이어서 요청해 주세요.",
  "error.SESSION_MOVING": "이 세션을 다른 기기로 옮기는 중이에요.",
  "error.DEVICE_RUN_STATE": "지금은 그렇게 할 수 없어요.",
  "error.RUN_ON_PC_NODEVICE": "연결된 PC가 없어요.",
  "error.RUN_ON_PC_PROVIDER": "Claude, Codex, Antigravity만 PC에서 작업할 수 있어요.",
  "error.RUN_ON_PC_SESSION": "Workhouse에서 시작한 세션만 옮길 수 있어요.",
  "session.codeChanges": "코드 변경 {count}개",
  "session.existingFiles": "기존 파일 {count}개",
  "session.existingFilesDetail": "AI 작업의 변경 기록에 없거나 코드가 아닌 파일입니다. 정리 대상이 아니며 그대로 둡니다.",
  "session.noCodeChanges": "AI가 바꾼 코드 파일이 없습니다.",
  "home.reclaimable": "정리하면 {size}",
  "leftovers.title": "작업 폴더 정리",
  "leftovers.body": "AI가 만든 백업·로그는 작업 폴더, APK 같은 결과물은 완성본 폴더에 모읍니다. 모든 작업공간에 자동으로 적용됩니다.",
  "leftovers.reclaimable": "정리하면 비는 용량 {size}",
  "leftovers.auto": "7일 지난 폴더 자동 삭제",
  "leftovers.autoBody": "작업 폴더와 오래된 완성본만 지웁니다. 지금 버전과 바로 전 버전, 원래 폴더의 파일은 지우지 않습니다.",
  "leftovers.autoOn": "자동 삭제가 켜져 있습니다.",
  "leftovers.autoOff": "목록만 만들고 아무것도 지우지 않습니다.",
  "leftovers.autoConfirm": "7일 동안 쓰지 않은 작업 폴더와 오래된 완성본을 자동으로 지울까요? 지운 파일은 되돌릴 수 없습니다.",
  "leftovers.notChecked": "아직 확인 전",
  "leftovers.offline": "연결 안 됨",
  "leftovers.unsupported": "PC Worker 업데이트 필요",
  "leftovers.failed": "확인하지 못함",
  "leftovers.checking": "확인 중…",
  "leftovers.planned": "정리 대상 {count}개",
  "leftovers.plannedNone": "지금 정리할 폴더가 없습니다.",
  "leftovers.kept": "남겨 두는 폴더 {count}개",
  "leftovers.existing": "기존 파일 {count}개 · {size}",
  "leftovers.existingPartial": "기존 파일 {count}개 이상 · {size} 이상",
  "leftovers.existingGit": "원래 폴더에 있던 커밋 안 된 파일입니다. 목록만 보여 주고 옮기거나 지우지 않습니다.",
  "leftovers.existingNames": "Git이 아닌 폴더라 이름으로 찾은 백업·압축·설치·로그 파일입니다. 옮기거나 지우지 않습니다.",
  "leftovers.files": "{count}개",
  "leftovers.reason.unknownSource": "출처를 모름",
  "leftovers.reason.keptVersion": "지금 또는 바로 전 버전",
  "leftovers.reason.active": "작업이 쓰는 중이거나 기다리는 중",
  "leftovers.reason.recent": "7일이 안 지남",
  "leftovers.reason.link": "다른 곳과 연결됨",
  "leftovers.reason.unverified": "안전한지 확인하지 못함",
  "runOnPc.reason.onDevice": "이미 PC에 있는 작업공간이에요.",
  "runOnPc.reason.outdated": "PC Worker를 업데이트하면 쓸 수 있어요.",
  "runOnPc.createBody": "폴더를 PC로 복사하고, 요청이 끝날 때마다 바뀐 파일을 서버로 가져와요.",
  "runOnPc.folder": "옮길 폴더",
  "runOnPc.wholeWorkspace": "작업공간 전체",
  "runOnPc.folderChange": "폴더 고르기",
  "runOnPc.folderDone": "이 폴더로",
  "runOnPc.folderUp": "위 폴더",
  "runOnPc.folderLooking": "어느 폴더인지 찾는 중",
  "runOnPc.folderNone": "아직 고르지 않음",
  "runOnPc.folderAsk": "어느 폴더에서 할까요?",
  "runOnPc.folderFirst": "옮길 폴더를 먼저 골라 주세요.",
  "runOnPc.because.session": "이 세션이 고친 파일이 있어요",
  "runOnPc.because.used": "이 세션이 주로 작업한 폴더예요",
  "runOnPc.because.project": "요청에 나온 프로젝트의 폴더예요",
  "runOnPc.folderServer": "라이브 반영이나 업로드처럼 서버에서 해야 하는 일로 보여요. PC에서 하려면 폴더를 골라 주세요.",
  "runOnPc.fresh": "최신 버전을 받아 새 폴더에서 시작",
  "runOnPc.always": "이 작업공간은 항상 PC에서",
  "runOnPc.folderLater": "요청을 쓰면 폴더를 찾아요",
  "runOnPc.folderStays": "서버에서 시작해요",
  "runOnPc.staysHint": "라이브 반영이나 업로드처럼 서버에서 할 일로 보여요. PC에서 하려면 폴더를 골라 주세요.",
  "runOnPc.folderAskStarts": "고르면 바로 시작해요.",
  "runOnPc.staysNote": "서버에서 할 일로 보여 서버에서 시작했어요.",
  "runOnPc.because.workspace": "작업공간 전체가 한 프로젝트예요",
  "runOnPc.homeMark": "PC",
  "runOnPc.homeAlways": "새 세션을 PC에서 시작해요. 폴더를 알 수 없으면 먼저 물어봐요.",
  "pcProjects.alwaysBody": "폴더가 분명하면 묻지 않고 시작하고, 모를 때만 물어봐요. 서버에 남길 일은 서버에서 해요.",
  "runOnPc.previewTogether": "작업할 폴더: {names}",
  "runOnPc.previewReads": "읽기용으로 함께 보내는 폴더: {names}",
  "runOnPc.aside": "PC에 남아 있던 변경 {count}개를 따로 보관했어요. 서버로 올리지 않았고 지우지도 않았어요.",
  "runOnPc.asideSeen": "확인했어요",
  "pcProjects.joins": "다른 프로젝트 폴더와 함께 보내기 (예: 표지 작업)",
  "pcProjects.fresh": "최신 버전을 받아 새 폴더에서 시작",
  "pcProjects.freshLabel": "버튼 문구",
  "pcProjects.freshPrefix": "새 폴더 이름의 앞부분 (뒤에 날짜가 붙어요)",
  "pcProjects.freshCommand": "받아 오는 스크립트 (작업공간 안의 .js, .cjs, .mjs와 인자)",
  "pcProjects.title": "PC 작업 프로젝트",
  "pcProjects.body": "요청에 나온 이름으로 폴더를 찾아요. 두 번 직접 고른 폴더와 이름은 자동으로 기억해요.",
  "pcProjects.workspace": "작업공간",
  "pcProjects.name": "이름",
  "pcProjects.aliases": "별명",
  "pcProjects.folders": "고치는 폴더 (첫 줄이 기본)",
  "pcProjects.reads": "읽기만 하는 폴더",
  "pcProjects.copies": "사본 (자동으로 고르지 않음)",
  "pcProjects.ask": "항상 물어보기",
  "pcProjects.perLine": "한 줄에 하나씩",
  "pcProjects.serverWords": "서버에 남길 일의 문구",
  "pcProjects.add": "프로젝트 추가",
  "pcProjects.remove": "지우기",
  "pcProjects.save": "저장",
  "pcProjects.saved": "저장했어요.",
  "pcProjects.empty": "아직 프로젝트가 없어요.",
  "pcProjects.new": "새 프로젝트",
  "runOnPc.because.request": "요청에 나온 폴더예요",
  "runOnPc.because.recent": "최근에 PC에서 작업했어요",
  "runOnPc.previewHeld": "큰 파일 {count}개({size})는 목록만 보내고, 작업에 필요할 때 가져와요.",
  "runOnPc.heldNow": "큰 파일 {count}개({size})는 서버에만 있어요. PC 작업이 필요할 때 가져와요.",
  "runOnPc.sendWhole": "큰 파일도 모두 보내기",
  "runOnPc.folderEmpty": "하위 폴더가 없어요",
  "runOnPc.counting": "파일 수와 용량을 세는 중",
  "runOnPc.previewSize": "파일 {files}개 · {size}",
  "runOnPc.previewChanged": "바뀐 파일만 복사해요.",
  "runOnPc.previewSecrets": "비밀 파일이라 빼는 것: {names}",
  "runOnPc.previewService": "서비스 데이터라 빼는 것: {names}",
  "runOnPc.comparing": "파일을 비교하는 중",
  "followup.sending": "보내는 중이에요.",
  "followup.sendingShort": "보내는 중",
  "followup.sendingToPc": "PC로 보내는 중이에요. 먼저 파일을 맞춰서 1분쯤 걸릴 수 있어요.",
  "followup.syncing": "PC와 파일을 맞추는 중이에요. 끝나면 바로 시작해요.",
  "followup.syncingCount": "PC와 파일을 맞추는 중이에요. 끝나면 바로 시작해요. 파일 {files}/{total}개",
  "followup.queueing": "대기열에 넣는 중이에요.",
  "followup.verifying": "연결이 끊겨서 도착했는지 확인하는 중이에요. 글은 그대로 있어요.",
  "followup.checking": "앞서 보낸 글이 도착했는지 확인하는 중이에요. 끝나면 보낼 수 있어요.",
  "followup.busyElsewhere": "다른 동작을 처리하는 중이에요. 끝나면 보낼 수 있어요.",
  "followup.failed": "보내지 못했어요.",
  "followup.notReady": "세션이 아직 시작하는 중이에요. 잠시 뒤 다시 눌러 주세요.",
  "followup.queueBusy": "대기열이 다른 메시지를 처리하는 중이에요. 잠시 뒤 다시 눌러 주세요.",
  "followup.stopping": "중지하는 중",
  "runOnPc.progress": "{percent}% · 파일 {files}/{totalFiles}개 · {size}/{totalSize}",
  "runOnPc.resumes": "취소하거나 끊겨도 다음에 이어서 복사해요.",
  "runOnPc.returnAsks": "PC에서 돌아온 파일을 확인해 주세요",
  "runOnPc.conflictBody": "양쪽에서 바뀐 파일 {count}개예요. 남길 쪽을 골라 주세요.",
  "runOnPc.conflictMore": "화면에 다 못 담은 {count}개는 '모두' 버튼으로 고른 쪽을 따라요.",
  "runOnPc.sideServer": "서버",
  "runOnPc.sidePc": "PC",
  "runOnPc.allServer": "모두 서버 것",
  "runOnPc.allPc": "모두 PC 것",
  "runOnPc.versionDeleted": "지워짐",
  "runOnPc.keptWeek": "바뀌기 전 파일은 7일 동안 보관해요.",
  "runOnPc.applyChoices": "고른 대로 맞추기",
  "runOnPc.deletedServer": "서버에서 파일 {count}개가 지워졌어요. PC에서도 지울까요?",
  "runOnPc.deletedPc": "PC에서 파일 {count}개가 지워졌어요. 서버에서도 지울까요?",
  "runOnPc.deletedApply": "똑같이 지우기",
  "runOnPc.deletedRestore": "파일 되살리기",
  "runOnPc.folders": "PC로 옮긴 폴더",
  "runOnPc.foldersBody": "'PC에서 작업'을 켜면 폴더가 자동으로 생겨요. 비밀 파일, 빌드 결과, .git은 복사하지 않아요.",
  "runOnPc.foldersNoDevice": "위에서 PC Worker를 먼저 골라 주세요.",
  "runOnPc.stateOnPc": "PC에서 작업 중이라 서버 폴더는 잠겨 있어요.",
  "runOnPc.stateOffline": "PC와 연결이 끊겼어요.",
  "runOnPc.stateLeft": "아직 가져오지 못한 파일 {count}개. 연결되면 이어서 가져와요.",
  "runOnPc.stateLeftUnknown": "PC에 남은 변경은 연결되면 확인해요.",
  "runOnPc.stateReleased": "서버에서 작업할 수 있어요. PC의 변경은 연결되면 비교해요.",
  "runOnPc.stateEqual": "마지막으로 맞춘 때: {time}",
  "runOnPc.stateNever": "아직 복사하지 않았어요.",
  "runOnPc.lastReturned": "마지막으로 가져온 때: {time}",
  "runOnPc.release": "서버에서 작업 허용",
  "runOnPc.releaseBody": "기다리지 않고 서버에서 작업할 때만 누르세요. 양쪽에서 바뀐 파일은 나중에 물어봐요.",
  "runOnPc.syncNow": "지금 맞추기",
  "runOnPc.forget": "연결 지우기",
  "runOnPc.history": "옮긴 기록",
  "runOnPc.historyCounts": "복사 {copied}, 삭제 {removed}",
  "runOnPc.undo": "되돌리기",
  "runOnPc.undoneMark": "되돌림",
  "runOnPc.undone": "파일 {count}개를 되돌렸어요.",
  "runOnPc.undoneLeft": "그 뒤에 또 바뀌어 그대로 둔 파일: {names}",
  "runOnPc.general": "일반 PC 작업공간",
  "runOnPc.generalBody": "서버 폴더와 상관없는 새 작업을 PC에서 할 때 써요.",
  "runOnPc.generalMake": "만들기",
  "runOnPc.generalName": "PC 작업",
  "runOnPc.generalDone": "준비됐어요: {path}",
  "runOnPc.code.CONFLICT": "양쪽에서 같은 파일이 바뀌어 멈췄어요. 아무것도 덮어쓰지 않았어요.",
  "runOnPc.code.MANY_DELETED": "한쪽에서 파일이 많이 지워져 멈췄어요.",
  "runOnPc.code.BLOCKED": "링크나 다른 종류의 파일이 있어 쓸 수 없는 자리가 있어요.",
  "runOnPc.code.NO_SPACE": "디스크 공간이 모자라요.",
  "runOnPc.code.NOT_WRITABLE": "쓰기 권한이 없는 폴더나 파일이 있어요.",
  "runOnPc.code.SPACE_TAKEN": "PC의 workhouse 폴더에 다른 파일이 있어 쓰지 않았어요. 폴더 이름을 바꾸거나 비워 주세요.",
  "runOnPc.code.FOLDER_GONE": "폴더가 없어졌어요.",
  "runOnPc.code.FOLDER_LIVE": "지금 쓰이는 서비스의 폴더라 옮길 수 없어요. 하위 폴더를 골라 주세요.",
  "runOnPc.code.FOLDER_CONTAINER": "컨테이너가 이 폴더에 데이터를 쓰고 있어 옮길 수 없어요. 상위 폴더도 안 돼요. 다른 폴더를 골라 주세요.",
  "runOnPc.code.FOLDER_DOCKER_DENIED": "도커를 볼 권한이 없어, 쓰이는 폴더인지 확인할 수 없어요. 안전을 위해 옮기지 않아요. 서버 계정에 도커 권한을 주세요.",
  "runOnPc.code.FOLDER_DOCKER_UNKNOWN": "도커 목록을 확인하지 못해, 쓰이는 폴더인지 알 수 없어요. 안전을 위해 옮기지 않아요. 도커 상태를 확인해 주세요.",
  "runOnPc.unreadPc": "PC에서 읽지 못해 양쪽 모두 그대로 둔 것: {names}",
  "runOnPc.unreadServer": "서버에서 읽지 못해 양쪽 모두 그대로 둔 것: {names}",
  "runOnPc.previewReadBy": "컨테이너({names})가 이 폴더를 읽어요. 돌아온 파일이 바로 반영돼요.",
  "runOnPc.code.FOLDER_NOT_ALLOWED": "링크이거나 비밀 폴더라 옮길 수 없어요.",
  "runOnPc.code.FOLDER_NOT_FOUND": "이 폴더의 PC 연결이 지워졌어요.",
  "runOnPc.code.PROVIDER_SIGNED_OUT": "PC에서 이 AI에 로그인되어 있지 않아요. PC에서 로그인한 뒤 다시 시도해 주세요.",
  "error.RUN_ON_PC_ONDEVICE": "이미 PC에 있는 작업공간이에요.",
  "error.RUN_ON_PC_OUTDATED": "PC Worker를 업데이트해야 해요.",
  "error.RUN_ON_PC_ASK": "어느 폴더인지 알 수 없어 아직 시작하지 않았어요. 폴더를 골라 주세요.",
  "error.RUN_ON_PC_STAYS": "서버에서 할 일로 보여 PC에서 시작하지 않았어요.",
  "error.FOLDER_ON_PC": "PC에서 작업 중인 폴더예요: {name}. 끝나면 자동으로 열려요. 급하면 설정의 'PC로 옮긴 폴더'에서 풀 수 있어요.",
  "error.FOLDER_SYNCING": "파일을 아직 맞추는 중이에요. 잠시 뒤 다시 보내 주세요.",
  "error.FOLDER_QUESTION": "양쪽에서 바뀐 파일이 있어요. 설정의 'PC로 옮긴 폴더'에서 먼저 골라 주세요.",
  "error.FOLDER_SERVER_BUSY": "서버의 같은 폴더에서 다른 세션이 작업 중이에요.",
  "error.FOLDER_BUSY": "이 폴더에서 작업 중인 세션이 있어요.",
  "error.FOLDER_NOT_FOUND": "이 폴더의 PC 연결이 지워졌어요.",
  "error.FOLDER_NOT_ALLOWED": "링크이거나 비밀 폴더라 옮길 수 없어요.",
  "error.FOLDER_GONE": "폴더가 없어졌어요.",
  "error.FOLDER_LIVE": "지금 쓰이는 서비스의 폴더라 옮길 수 없어요. 하위 폴더를 골라 주세요.",
  "error.FOLDER_CONTAINER": "컨테이너({name})가 {path}에 데이터를 쓰고 있어 옮길 수 없어요. 다른 폴더를 골라 주세요.",
  "error.FOLDER_DOCKER_DENIED": "도커를 볼 권한이 없어, 쓰이는 폴더인지 확인할 수 없어요. 안전을 위해 옮기지 않아요. 서버 계정에 도커 권한을 주세요.",
  "error.FOLDER_DOCKER_UNKNOWN": "도커 목록을 확인하지 못해, 쓰이는 폴더인지 알 수 없어요. 안전을 위해 옮기지 않아요. 도커 상태를 확인해 주세요.",
  "error.FOLDER_NO_QUESTION": "이미 정리된 질문이에요.",
  "error.FOLDER_CHOICE_MISSING": "모든 파일에서 남길 쪽을 골라 주세요.",
  "error.FOLDER_UNDO_GONE": "보관 기간이 지났거나 이미 되돌렸어요.",
  "error.FOLDER_CHANGED_SINCE": "맞추는 동안 파일이 바뀌었어요. 다시 보내 주세요.",
  "error.FOLDER_NO_SPACE": "디스크 공간이 모자라요.",
  "error.FOLDER_NOT_WRITABLE": "쓰기 권한이 없는 파일이 있어요: {files}",
  "error.FOLDER_BLOCKED": "링크가 있어 쓸 수 없는 자리가 있어요: {files}",
  "error.FOLDER_FAILED": "파일을 맞추지 못했어요. 다시 시도해 주세요.",
  "error.SPACE_TAKEN": "PC의 workhouse 폴더에 다른 파일이 있어 쓰지 않았어요.",
  "error.ANTIGRAVITY_CLOUD_REMOTE": "Google Cloud로 쓰는 Antigravity는 서버에서만 돼요. 설정에서 계정 방식으로 바꾸면 PC에서도 돼요.",
  "runOnPc.forgetBody": "파일은 양쪽에 그대로 남아요. 하지만 이 폴더의 PC 세션은 더 이상 서버로 옮길 수 없어요. 연결을 지울까요?",
  "turnBreak.interrupted": "연결이 끊겨 멈췄어요",
  "turnBreak.interruptedDetail": "여기까지 받은 내용이에요. 이어 하기를 누르면 같은 대화에서 계속해요.",
  "turnBreak.disconnected": "PC 연결을 기다리고 있어요",
  "turnBreak.disconnectedDetail": "작업은 PC에서 계속될 수 있어요. 다시 연결되면 빠진 부분까지 채워요.",
  "turnBreak.receiving": "남은 답변을 받고 있어요",
  "turnBreak.receivingDetail": "작업은 끝났고, 답변이 아직 다 오지 않았어요.",
  "recovery.continueBody": "남은 작업을 같은 대화에서 이어서 해요.",
  "recovery.continue": "이어 하기"
} satisfies Record<TranslationKey, string>;
