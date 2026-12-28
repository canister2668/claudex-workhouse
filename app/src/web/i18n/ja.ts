import type { TranslationKey } from "./en";

export const ja = {
  "panel.project": "プロジェクト別",
  "panel.status": "状態別",
  "panel.favorites": "お気に入り",
  "panel.pin": "お気に入りに追加",
  "panel.unpin": "お気に入りから削除",
  "panel.unread": "未読",
  "panel.workspaces": "ワークスペース",
  "panel.allWorkspaces": "すべて",
  "panel.hiddenWorkspaces": "隠れたワークスペース {count}件",
  "panel.hiddenWorkspacesNew": "隠れたワークスペース {count}件、新しい結果あり",
  "panel.pinWorkspace": "ワークスペースを先頭に固定",
  "panel.unpinWorkspace": "ワークスペースの固定を解除",
  "panel.showMore": "さらに {count} 件",
  "panel.markAllRead": "{count}件をすべて既読にする",
  "panel.markedRead": "{count}件を既読にしました",
  "panel.undo": "元に戻す",
  "rev4Composer.full": "フル",
  "rev4Composer.sendOptions": "送信方法",
  "rev4Composer.sendPlan": "計画してから実行",
  "rev4Composer.queueHint": "現在のタスクが終わり次第、順番に実行します。",
  "rev4Composer.modelCount": "モデル {count} 件",
  "rev4Composer.conversationPlaceholder": "参加モデルと話し合うテーマを入力してください…",
  "home.inProgress": "進行中",
  "sessions.allTypes": "すべてのセッション",
  "sessions.soloSessions": "単独セッション",
  "sessions.appliedCount": "フィルター {count} 件を適用中",
  "sessions.resetApplied": "リセット",
  "sessions.providerFilter": "プロバイダー",
  "sessions.collabFilter": "協業・連携",
  "sessions.shortRunning": "実行",
  "sessions.shortWaiting": "確認",
  "sessions.noResults": "表示するセッションはありません",
  "sessions.emptyHint": "フィルターをリセットするか、新しいタスクを開始してください。",
  "sessions.loadingHint": "ローカル・リモートホストの状態を同期しています。",
  "sessions.resetFilters": "フィルターをリセット",
  "accessActivity.title":"最近の認証済み接続 IP",
  "accessActivity.refresh":"更新",
  "accessActivity.description":"直近5分間の認証済みリクエストをアカウント・IP・ブラウザー別に表示し、30秒ごとに更新します。ログインセッション一覧ではありません。非アクティブな接続は消え、サーバー再起動で初期化されます。プロキシの申告 IP は未検証です。",
  "accessActivity.loading":"読み込み中…",
  "accessActivity.empty":"最近の接続はありません。",
  "accessActivity.current":"現在の接続グループ",
  "accessActivity.reported":"プロキシ申告 IP（未検証）",
  "accessActivity.peer":"サーバーが観測した接続 IP",
  "accessActivity.lastSeen":"最終アクティビティ",
  "accessActivity.firstSeen":"初回観測",
  "accessActivity.unknownBrowser":"不明なブラウザー",

  "auth.antigravityMark":"GE",
  "auth.antigravityCli":"Gemini · Antigravity (agy) · Google アカウント",
  "auth.antigravityConnectionBody":"Workhouse 内で Google にログインします。永続セッションは公式 agy CLI が分離されたローカルプロファイルに保存します。",
  "auth.copyAntigravityLogin":"ログインコマンドをコピー",
  "auth.antigravityRefresh":"接続を確認",
  "auth.deepseekMark":"DS",
  "auth.deepseekApi":"DeepSeek API · サーバー保管キー",
  "auth.deepseekConnectionBody":"DeepSeek API キーとエンドポイントをこのサーバーのローカル設定に保存します。",
  "auth.copyDeepseekConfig":"API キー設定をコピー",
  "auth.ollamaMark":"OL",
  "auth.ollamaRuntime":"Ollama Cloud · リモート API",
  "auth.ollamaConnectionBody":"Ollama Cloud API のアドレスと ollama.com で発行した API キーを保存します。",
  "auth.copyOllamaConfig":"Ollama 設定をコピー",
  "auth.connectionRefresh":"接続を確認",
  "auth.deepseekBaseUrl":"DeepSeek API エンドポイント",
  "auth.deepseekApiKey":"DeepSeek API キー",
  "auth.ollamaBaseUrl":"Ollama Cloud API URL",
  "auth.ollamaToken":"Ollama Cloud API キー",
  "auth.secretStored":"保存済みの値を維持・変更時のみ入力",
  "auth.secretEnter":"値を入力",
  "auth.deepseekSecretHelp":"キーはブラウザーに再表示せず、Workhouse サーバー内だけに保存します。",
  "auth.ollamaSecretHelp":"ollama.com API キーはサーバーの非公開設定ファイルにのみ保存されます。",
  "auth.saveConnection":"接続情報を保存",
  "auth.connectionSaved":"{name} の接続情報を保存しました。",
  "auth.antigravityAccount":"Google OAuth アカウント",
  "auth.openGoogle":"Google ログインページを開く",
  "auth.openXai":"xAI ログインページを開く",
  "auth.antigravityCode":"Google 認証コード",
  "auth.connectAntigravity":"Google で接続",
  "auth.connectGrok":"Google アカウントで Grok に接続",
  "auth.grokCli":"Grok CLI · grok.com アカウント",
  "provider.grok":"Grok",
  "provider.grokUnavailable":"Grok CLI からモデル一覧を取得できませんでした。ログインと実行状態を確認してください。",
  "auth.logoutAntigravityWarning":"分離された Workhouse プロファイルに公式 agy が保存したセッションを削除します。",
  "provider.antigravity":"Gemini",
  "provider.antigravityUnavailable":"Antigravity から Gemini モデル一覧を取得できませんでした。Workhouse ホストに agy をインストールし、Google ログインを完了してください。",
  "conversation.myInput":"自分の入力",
  "session.current":"現在のセッション",
  "common.status":"状態",
  "common.normal":"正常",
  "workspace.label":"ワークスペース",
  "session.provider":"Provider",
  "session.worker":"Worker",
  "session.gitWorkspaceDirty":"ワークスペースの未コミット変更 {count}件",
  "session.gitWorkspaceDirtyUnknown":"ワークスペースに未コミット変更あり",
  "session.gitProviderUncommitted":"{provider} 未コミット {count}件",
  "session.gitUnpushed":"未プッシュのコミット {count}件",
  "session.gitWorkspaceScope":"ワークスペース全体のGit状態です。他のセッションの変更を含む場合があります。",
  "session.gitWorkspaceOverview":"ワークスペースのGit状態",
  "session.gitWorkspaceExpand":"ワークスペースのGit詳細を展開",
  "session.gitWorkspaceCollapse":"ワークスペースのGit詳細を折りたたむ",
  "session.gitObserved":"このタスクに関連 {count}件",
  "session.gitObservedSummary":"タスクファイル {count}件・未コミット {uncommitted}件",
  "session.gitObservedFiles":"このタスクで確認したファイル",
  "session.gitFileUncommitted":"現在未コミット",
  "session.gitFileHistorical":"タスク履歴",
  "session.gitCapturedCommit":"タスク完了時のHEAD {sha}",
  "session.gitObservedCaveat":"ファイル変更イベントに基づく一覧のため、イベントがない変更は含まれない場合があります。",
  "session.gitFilesMore":"他 {count} 件",
  "infrastructure.temp.workspaceManaged":"管理ワークスペース",
  "brand.name":"Claudex Workhouse","brand.subtitle":"GPT・Claude作業管理所","brand.shortName":"Claudex",
  "language.label":"Language","language.option.ko":"한국어","language.option.en":"English","language.option.ja":"日本語","language.saving":"言語を保存中…","language.saved":"言語を保存しました。","language.saveFailed":"言語を保存できなかったため、以前の言語に戻しました。",
  "common.save":"保存","common.saving":"保存中…","common.cancel":"キャンセル","common.close":"閉じる","common.delete":"削除","common.retry":"再試行","common.loading":"読み込み中…","common.confirm":"確認","common.back":"戻る","common.send":"送信","common.search":"検索","common.refresh":"更新","common.settings":"設定","common.create":"作成","common.stop":"停止","common.resume":"再開","common.copy":"コピー","common.copied":"コピー済み","common.edit":"編集","common.none":"なし","common.unknown":"不明","common.all":"すべて","common.on":"オン","common.off":"オフ","common.yes":"はい","common.no":"いいえ","common.more":"さらに表示","common.optional":"任意","common.notAvailable":"利用不可","common.clear":"クリア",
  "collaborationBoard.branchPlaceholder":"feature/collaboration-board","collaborationBoard.globalDefaultsHelp":"グローバル実行デフォルトを使用します","collaborationBoard.reviewReadOnly":"レビューセッションは安全のため読み取り専用で実行されます。","collaborationBoard.reviewRolesRequired":"異なる実装者とレビュー担当を先に選択してください。",
  "collaborationBoard.promoteTitle":"永続タスクとして管理","collaborationBoard.promoteBody":"このセッションと後続作業をコラボレーションボードで管理します。","collaborationBoard.addToBoard":"ボードに追加",
  "collaborationBoard.event.chain_promoted":"実行チェーンをボードに昇格","collaborationBoard.event.work_started":"作業セッションを開始","collaborationBoard.event.review_started":"レビューを依頼","collaborationBoard.event.revision_started":"修正セッションを開始","collaborationBoard.event.resume_started":"セッションを再開","collaborationBoard.event.card_archived":"カードをアーカイブ","collaborationBoard.event.card_reopened":"カードを再開",
  "nav.primary":"メイン画面",
  "nav.home":"ホーム",
  "nav.tasks":"タスク",
  "nav.sessions":"セッション",
  "nav.workspaces":"ワークスペース",
  "nav.collaboration":"コラボレーション",
  "nav.settings":"設定",
  "nav.all":"すべて",
  "nav.conversation":"会話",
  "nav.collaborationWork":"共同作業",
  "collaborationBoard.kicker":"永続タスク","collaborationBoard.title":"コラボレーションボード","collaborationBoard.description":"実際のProviderセッションをつなぎ、計画・実装・レビュー・復旧を管理します。","collaborationBoard.newCard":"新しい作業カード","collaborationBoard.newTitle":"作業カードを作成","collaborationBoard.editTitle":"作業カードを編集","collaborationBoard.viewAll":"ボード全体を表示","collaborationBoard.boardView":"ボード表示","collaborationBoard.searchPlaceholder":"タイトル・説明・ワークスペース・ブランチ・連携セッションを検索","collaborationBoard.empty":"コラボレーションボードのカードはまだありません。","collaborationBoard.emptyColumn":"この状態のカードはありません。","collaborationBoard.openCard":"{title}を開く","collaborationBoard.attention":"要確認","collaborationBoard.runningAbove":"上で実行中","collaborationBoard.activeSessions":"実行中 {count}件","collaborationBoard.linkedSessions":"連携セッション {count}件","collaborationBoard.quickCreateBody":"人が管理する永続タスクを作成","collaborationBoard.field.title":"タイトル","collaborationBoard.field.description":"説明","collaborationBoard.field.priority":"優先度","collaborationBoard.field.branch":"対象ブランチ","collaborationBoard.roles":"役割","collaborationBoard.role.implementer":"実装者","collaborationBoard.role.reviewer":"レビュー担当","collaborationBoard.role.secondaryReviewer":"補助レビュー担当","collaborationBoard.defaultModel":"標準モデル","collaborationBoard.lastActivity":"最終アクティビティ","collaborationBoard.sessions":"連携セッション","collaborationBoard.timeline":"アクティビティ","collaborationBoard.noDescription":"説明なし","collaborationBoard.noSessions":"連携されたセッションはまだありません。","collaborationBoard.noEvents":"記録されたアクティビティはまだありません。","collaborationBoard.showMore":"他{count}件を表示","collaborationBoard.showLess":"折りたたむ","collaborationBoard.archiveCompleted":"完了カードを整理","collaborationBoard.archiveCompletedConfirm":"完了カード{count}件をアーカイブしますか？アーカイブ表示から再開できます。","collaborationBoard.attachSession":"既存セッションを連携","collaborationBoard.taskSession":"タスクセッション","collaborationBoard.reviewSession":"コラボレーションセッション","collaborationBoard.sessionId":"セッションID","collaborationBoard.chooseSession":"接続するセッションを選択","collaborationBoard.collaboration":"コラボレーション","collaborationBoard.startWork":"新しい作業セッション","collaborationBoard.requestReview":"レビューを依頼","collaborationBoard.startRevision":"修正セッション","collaborationBoard.complete":"完了にする","collaborationBoard.reopen":"再開","collaborationBoard.archive":"アーカイブ","collaborationBoard.archived":"アーカイブ済み","collaborationBoard.openLinkedCard":"ボードカードを開く","collaborationBoard.actionStarted":"セッション開始を要求しました。","collaborationBoard.status.queued":"待機","collaborationBoard.status.in_progress":"作業中","collaborationBoard.status.review":"レビュー","collaborationBoard.status.approval":"承認待ち","collaborationBoard.status.completed":"完了","collaborationBoard.priority.low":"低","collaborationBoard.priority.normal":"通常","collaborationBoard.priority.high":"高","collaborationBoard.priority.urgent":"緊急","collaborationBoard.event.card_created":"カードを作成","collaborationBoard.event.card_updated":"カードを更新","collaborationBoard.event.status_changed":"状態を変更","collaborationBoard.event.session_attached":"セッションを連携","collaborationBoard.event.task_started":"作業セッションを開始","collaborationBoard.event.task_completed":"作業セッションが完了","collaborationBoard.event.task_failed":"作業セッションが失敗","collaborationBoard.event.collaboration_started":"レビューセッションを開始","collaborationBoard.event.collaboration_completed":"レビューセッションが完了","collaborationBoard.event.archived":"カードをアーカイブ","collaborationBoard.event.reopened":"カードを再開",
  "nav.linked":"リンク済み",
  "nav.linkedSessions":"リンク済みセッション",
  "home.connectProviderHint":"設定・アカウントで接続すると、新しいセッションを開始できます。",
  "home.addRemoteHost":"リモートホストを追加",
  "home.heartbeatPending":"ハートビート待ち",
  "home.viewAll":"すべて表示",
  "home.boardEmptyHint":"継続して管理する作業カードを作成し、セッションを紐付けます。",
  "home.createBoardCard":"カードを作成",
  "overview.eyebrow":"WORKHOUSE OVERVIEW","overview.title":"今動いている作業を明確に","overview.subtitle":"進行中のタスクと実行ホストの状態をひと目で確認できます。","overview.allSessions":"すべてのセッション","overview.active":"LIVE WORK","overview.activeTitle":"実行中のタスク","overview.activeCount":"{count}件アクティブ","overview.waitingActivity":"次のアクティビティ信号を待機中","overview.noActive":"現在実行中のタスクはありません","overview.noActiveBody":"新しいタスクを作成するか、すべてのセッションから以前の結果を確認できます。","overview.infrastructure":"INFRASTRUCTURE","overview.workers":"Worker状態","overview.noWorkers":"登録済みの実行ホストはありません。","overview.history":"HISTORY","overview.recent":"最近完了","overview.noRecent":"最近完了したタスクはありません。","overview.quickCreate":"クイックスタート","overview.createBody":"Codex、Claude、またはコラボレーションタスクを開始",
  "visibility.workerConnected":"Worker接続正常","visibility.workerUnavailable":"Worker接続の確認が必要","visibility.summary":"{activity}・最新イベント {time}",
  "overview.justUpdated":"たった今更新","overview.heartbeat":"heartbeat {time}","overview.hostActive":"{count}件のタスクを実行中","overview.hostIdle":"待機中","overview.newCodex":"新しいCodexタスク","overview.newCodexBody":"実装・修正","overview.newClaude":"新しいClaudeタスク","overview.newClaudeBody":"分析・レビュー","overview.startReview":"コラボレーション開始","overview.startReviewBody":"クロスレビュー","overview.connectWorker":"Worker接続","overview.connectWorkerBody":"新しいホスト","overview.diagnoseHost":"ホスト診断",
  "liveness.phase.reasoning":"推論中","liveness.phase.acting":"作業実行中","liveness.phase.waiting-approval":"承認待ち","liveness.phase.waiting-user":"ユーザー応答待ち","liveness.phase.queued":"キュー待ち","liveness.phase.idle":"待機中","liveness.phase.completed":"完了","liveness.phase.failed":"失敗","liveness.phase.stopped":"停止済み","liveness.transport.connected":"接続正常","liveness.transport.degraded":"リアルタイム接続遅延","liveness.transport.lost":"リアルタイム接続の確認が必要","liveness.freshness.fresh":"作業中","liveness.freshness.quiet":"静かに作業中","liveness.freshness.stale":"応答遅延","liveness.freshness.dead":"タスク状態の確認が必要","liveness.secondsAgo":"{seconds}秒前","polishDetail.details": "詳細",
  "polishDetail.quota": "割当量 {value}%",
  "polishDetail.retryThread": "スレッドIDは保存されています。同じスレッドで再試行できます。",
  "liveness.durationSeconds":"{seconds}秒","liveness.durationMinutes":"{minutes}分{seconds}秒","liveness.durationHours":"{hours}時間{minutes}分","progress.stage.starting":"作業を準備中","progress.stage.queued":"キューで待機中","progress.stage.thinking":"分析中","progress.stage.working":"作業進行中","progress.stage.command":"コマンド実行中","progress.stage.file":"ファイルを確認・編集中","progress.stage.tool":"ツール実行中","progress.stage.response":"応答を作成中","progress.stage.approval":"承認待ち","progress.stage.decision":"ユーザー応答待ち","progress.elapsed":"{time} 経過","progress.quiet":"しばらく新しいイベントなし","progress.heartbeatLabel":"作業進行中 · {stage} · {elapsed}","liveness.activity.acting":"作業実行中","liveness.activity.reasoning":"推論中","liveness.activity.approval":"承認が必要","liveness.activity.decision":"ユーザーの判断が必要","liveness.activity.file":"ファイル変更を反映中","liveness.activity.command":"コマンド実行中","liveness.activity.tool":"ツール実行中","liveness.activity.response":"結果を整理中","liveness.activity.completed":"作業完了","liveness.activity.failed":"作業失敗","liveness.activity.internal":"内部イベント","liveness.plan.label":"計画","liveness.plan.open":"計画全体を見る","liveness.plan.close":"計画を閉じる","liveness.expandCard":"ライブ詳細を表示","liveness.decisionResolved":"決定を記録済み","liveness.metric.commands":"コマンド","liveness.metric.files":"ファイル変更","liveness.metric.tools":"ツール呼び出し","liveness.metric.events":"イベント","liveness.metric.context":"コンテキスト","fanout.title":"並列エージェント","fanout.running":"{count} 実行中","fanout.waiting":"{count} 待機","fanout.failed":"{count} 失敗","fanout.completed":"{count} 完了","fanout.badge":"並列 {running}/{total}","fanout.badgeWaiting":"並列 {running}/{total} · 待機 {waiting}","fanout.collapse":"折りたたむ","fanout.expand":"展開","fanout.more":"他 {count} 件を表示","fanout.waitingAgent":"{name} が待機中 · 確認が必要です","fanout.openWaitingAgent":"確認","fanout.rest":"+{count}","fanout.lanes":"レーン","fanout.lanesClose":"レーンを閉じる","fanout.details":"エージェント詳細","fanout.detailsClose":"詳細を閉じる","fanout.waitingTag":"承認","fanout.failedTag":"失敗","fanout.totalDuration":"合計 {duration}",
  "task.create":"タスクを作成","task.creating":"作成中…","task.stop":"タスクを停止","task.resume":"タスクを再開","task.empty":"タスクはまだありません。","task.loading":"タスクを読み込み中…","task.emptyConversation":"表示する会話はありません。","task.emptyCollaborationWork":"表示する共同作業はありません。","task.emptyLinked":"表示するリンク済みセッションはありません。","task.emptyVisible":"表示するタスクはありません。","task.untitled":"無題のセッション","task.count.one":"タスク {count}件","task.count.other":"タスク {count}件","task.status.pending":"保留中","task.status.queued":"キュー待ち","task.status.running":"実行中","task.status.waiting":"待機中","task.status.completed":"完了","task.status.failed":"失敗","task.status.stopped":"停止済み","task.status.unknown":"不明",
  "session.title":"セッション","session.rename":"セッション名を変更","session.settings":"次のリクエスト設定","session.recent":"最近のセッション","session.active":"進行中","session.completed":"完了","session.delete":"セッションを削除","session.noResults":"該当するセッションはありません。","session.source":"ソース","session.owner":"所有者","session.model":"モデル","session.reasoning":"推論の強度","session.speed":"速度","session.fastUsage":"Fast・使用量1.5倍",
  "session.source.unknown":"ソース不明","session.ownership.claudexWorkhouse":"Claudex Workhouse所有","session.ownership.external":"外部セッション","session.ownership.unknown":"所有権不明","session.permission.workspace":"ワークスペース","session.permission.workspaceWrite":"ワークスペースを編集","session.permission.unknown":"権限不明","session.effort.minimal":"最小","session.effort.low":"低","session.effort.medium":"中","session.effort.high":"高","session.effort.xhigh":"非常に高い","session.effort.max":"最大","session.live":"ライブ","session.delayed":"遅延","session.history":"履歴","session.idPending":"未確定","session.timeUnknown":"時刻不明",
  "session.filters":"セッション詳細フィルター","session.engineFilter":"エンジンフィルター","session.statusFilter":"状態フィルター","session.project":"プロジェクト","session.host":"ホスト","session.workspace":"ワークスペース","session.archived":"アーカイブ","session.workChain":"作業チェーン","session.allFolders":"すべてのフォルダー","session.allFoldersDescription":"登録済みプロジェクト外のローカルセッションフォルダーも表示","session.searchPlaceholder":"タイトル・リクエスト・プロジェクトから全セッションを検索","session.filterApplying":"フィルターを適用中…","session.filterDebouncing":"検索を準備中…","session.filterKeepingRows":"最新の結果が届くまで現在の一覧を維持します。","session.filterDelayed":"フィルターの応答が遅れています。古い応答は画面に反映しません。","session.filterDebounceReason":"検索入力の確定を0.3秒待機中・{filters}","session.filterRequestReason":"Codexセッションを取得し条件を適用中・{filters}","session.filterDelayedReason":"Codexセッション同期とメタデータフィルターの応答待ち・{filters}。古い応答は無視します。",
  "permission.readOnly":"読み取り専用","permission.automatic":"自動実行","permission.confirm":"実行前に確認","permission.fullAccess":"フルアクセス","permission.level":"自動化レベル","permission.label":"権限","permission.unrestrictedDescription":"制限なしのファイル編集とコマンド実行を許可します。","permission.fullAccessWarning":"サンドボックスなしでコマンドを実行するリスクを確認しました。",
  "permission.fullAccessDescription":"制限なしで自動的に進行","permission.automaticDescription":"ワークスペース内は自動、境界を越える場合は確認","permission.confirmDescription":"安全な読み取り以外のコマンドは事前に確認","permission.readOnlyDescription":"読み取りと調査のみ許可","permission.claudeConfirmUnavailable":"Claudeでは確認モードをまだ利用できません。","workMode.label":"作業モード","workMode.default":"すぐに実行","workMode.defaultDescription":"リクエストをすぐに実行します。","workMode.plan":"計画を先に","workMode.planDescription":"実行前に計画を整理します。",
  "workspace.current":"現在のワークスペース","workspace.nextRequest":"次のリクエストの作業場所","workspace.applyNextRequest":"次のリクエストから適用","workspace.noWorkspace":"ワークスペースなし","workspace.noRegistered":"この実行ホストに登録されたワークスペースはありません。","workspace.selector":"ワークスペース選択","workspace.externalAccess.title":"関連する外部作業を許可","workspace.externalAccess.description":"有効にすると、現在のワークスペースを維持したまま、リクエストに必要な登録済みプロジェクトや外部ファイルを特定し、読み取り、作成、変更します。対象が曖昧な場合や、削除・システム領域の変更など危険な操作の場合のみ確認します。","workspace.externalAccess.warningTitle":"関連する外部作業を許可しますか？","workspace.externalAccess.warningBody":"有効にすると、自動実行が現在のワークスペース外にある関連プロジェクトやファイルを読み取り、作成、変更できるようになります。操作は Claudex Workhouse を実行している OS ユーザーの権限で行われる場合があります。信頼できる個人環境でのみ有効にしてください。","workspace.externalAccess.accept":"リスクを理解して有効にする",
  "conversation.userInput":"ユーザー入力","conversation.addRounds":"{count}ターン追加","conversation.autoContinue":"{count}ターン自動進行","conversation.roundCount.one":"{count}ターン","conversation.roundCount.other":"{count}ターン","conversation.retryFailedTurn":"失敗したターンを再試行","conversation.requestProviderAgain":"応答を再リクエスト","conversation.send":"送信","conversation.inProgress":"会話進行中","conversation.complete":"会話完了","conversation.partial":"一部完了","conversation.request":"リクエスト","conversation.start":"会話を開始","conversation.starting":"開始中…","conversation.continue":"会話を続ける","conversation.inputPlaceholder":"メッセージを入力…","conversation.empty":"会話メッセージはまだありません。","conversation.process":"処理過程","conversation.result":"最終結果","conversation.finalAnswer":"最終回答","conversation.copyDiff":"diffをコピー","conversation.copyCommand":"コマンドをコピー","conversation.command":"コマンド実行","conversation.file":"ファイル","conversation.image":"画像","conversation.fileChange":"ファイル変更","conversation.contextCompacted":"コンテキストを整理しました","conversation.contextAutoCompacted":"コンテキストを自動整理しました",
  "conversation.continuation":"自動会話を続ける",
  "conversation.editingFile":"{file}を編集中","conversation.runningCommand":"コマンドを実行中","conversation.runningTool":"{tool}を実行中","conversation.writingResponse":"応答を作成中","conversation.checkingResult":"結果を確認中","conversation.thinking":"考え中","conversation.workInProgress":"{agent}が作業中","conversation.workComplete":"作業完了","conversation.workFinished":"作業が完了しました","conversation.completedFileCount":"変更ファイル {count}件","conversation.validationPassedCount":"検証成功 {count}件","conversation.validationFailedCount":"検証失敗 {count}件","conversation.workCount":"{count}件の作業","conversation.changedFiles":"このセッションで変更されたファイル","conversation.agents":"エージェント","conversation.allAgentsComplete":"すべて完了","conversation.agentRunningCount":"{count}件実行中","conversation.waitingForActivity":"アクティビティ待ち","conversation.instruction":"指示","conversation.waitingForDetails":"詳細なアクティビティイベントを待っています。","conversation.scrollTop":"一番上へ","conversation.scrollBottom":"一番下へ","conversation.newEvents":"新しいイベント",
  "conversation.connectionLive":"接続正常","conversation.connectionDelayed":"接続遅延","conversation.lastEvent":"最新イベント {time}","conversation.activityVisibility":"リアルタイム作業表示","conversation.activitySignal":"最新アクティビティ信号","conversation.activityReset":"新しいイベントごとにリセット","conversation.eventCount":"イベント {count}件","conversation.viewWorkDetails":"作業詳細を表示","conversation.commandCount":"コマンド {count}","conversation.fileCount":"ファイル変更 {count}","conversation.toolCount":"ツール {count}","conversation.internalCount":"内部イベント {count}",
  "collaboration.running":"会話進行中","collaboration.completed":"会話完了","collaboration.partial":"一部完了","collaboration.title":"コラボレーション","collaboration.startReview":"レビューを開始","collaboration.startAssist":"補助セッションを開始","collaboration.requesting":"リクエスト中…","collaboration.timeline":"コラボレーションタイムライン","collaboration.queue":"メッセージキュー","collaboration.queueEmpty":"メッセージキューは空です。","collaboration.turnCount":"{count}ターン",
  "queue.title":"キュー","queue.collapse":"キューを折りたたむ","queue.expand":"キューを展開","queue.empty":"キューは空です。","queue.pending":"待機中","queue.processing":"処理中",
  "settings.title":"設定","settings.account":"アカウント","settings.defaults":"実行の既定値","settings.defaults.general":"共通","settings.defaults.sections":"実行の既定値の項目","settings.display.sections":"表示・通知の項目","settings.storage.title":"ストレージ","settings.storage.sections":"ストレージの項目","settings.account.sections":"アカウントの項目","settings.display.screen":"表示","settings.characters":"会話・キャラクター","settings.workspace":"ワークスペース","settings.git":"Git","settings.storage":"ローカルSnapshot","settings.display":"表示・通知","settings.system":"システム","settings.theme":"明るさ","settings.theme.auto":"システム設定","settings.theme.light":"ライト","settings.theme.dark":"ダーク","settings.palette":"テーマカラー","settings.palette.forest":"フォレスト","settings.palette.ocean":"オーシャン","settings.palette.violet":"バイオレット","settings.palette.sunset":"サンセット","settings.palette.rose":"ローズ","settings.palette.mono":"モノ","settings.skin":"会話カード","settings.skin.soft":"ソフト","settings.skin.elevated":"立体","settings.skin.outline":"アウトライン","settings.skin.compact":"コンパクト","settings.skin.terminal":"ターミナル","settings.skin.flat":"フラット","settings.sessionTextSize":"通常セッションの文字サイズ","settings.conversationTextSize":"会話モードの文字サイズ","settings.textSize.small":"小 · 13px","settings.textSize.medium":"標準 · 14px","settings.textSize.comfortable":"やや大 · 15px","settings.textSize.large":"大 · 16px","settings.saved":"設定を保存しました。","settings.saveFailed":"設定を保存できませんでした。",
  "snapshot.title":"スナップショット","snapshot.body":"検証済みの復旧コピーをライブデータとランタイムのロールバックファイルから分離して管理します。","snapshot.total":"管理中の容量","snapshot.active":"有効なスナップショット","snapshot.trashCount":"ゴミ箱","snapshot.lastAutomatic":"最後の自動スナップショット","snapshot.degraded":"スナップショットストレージの確認が必要です","snapshot.activeTab":"有効","snapshot.trashTab":"ゴミ箱","snapshot.errorTab":"確認が必要","snapshot.legacyTab":"旧バックアップ調査","snapshot.kind.database":"データベーススナップショット","snapshot.kind.legacy":"旧スナップショット","snapshot.verified":"検証済み","snapshot.unverified":"未検証","snapshot.pin":"固定","snapshot.unpin":"固定解除","snapshot.moveTrash":"ゴミ箱へ移動","snapshot.untrash":"ゴミ箱から復元","snapshot.purge":"完全に削除","snapshot.trashConfirm":"このスナップショットをゴミ箱へ移動しますか？30日間は復元できます。","snapshot.purgeConfirm":"完全削除は元に戻せません。続行するには{confirmation}と入力してください。","snapshot.protected":"保護済み","snapshot.files":"{count}ファイル","snapshot.empty":"このセクションにスナップショットはありません。","snapshot.scanLegacy":"旧バックアップを調査","snapshot.scanning":"調査中…","snapshot.legacyBody":"旧バックアップを確認し、選択した項目だけを管理ストレージへ明示的に統合します。","snapshot.legacyCount":"旧項目{count}件","snapshot.legacyReadOnly":"統合を選ぶまで何も移動しません","snapshot.runtimeExcluded":"Claudeランタイムのロールバックファイルはランタイム更新で使用中のため除外します。","snapshot.import":"統合","snapshot.importConfirm":"{name}を管理スナップショットストレージへ移動しますか？内容は保持されますが旧位置は変わります。",
  "create.newTask":"新しいタスク","create.newConversation":"新しい会話","create.newReview":"新しいレビュー","create.sessionType":"セッション種類","create.single":"単独タスク","create.review":"レビュー","create.conversation":"会話","create.chooseWorkspace":"作業スペースを選んでください","create.noWorkspaceOnDevice":"登録された作業スペースなし","create.deviceOffline":"{device}に接続できないため開始できません。デバイスを起動するか、別の作業スペースを選んでください。","create.workLocation":"作業場所","create.loadingLocations":"作業場所を読み込んでいます…","create.loadingLocationsBody":"準備中でも依頼内容と実行オプションを先に設定できます。","create.locationLoadFailed":"作業場所を読み込めませんでした。","create.engine":"エンジン","create.reviewTarget":"レビュー対象と基準","create.reviewPlaceholder":"レビューする成果物と重点的に確認する基準を入力してください。","create.requestPlaceholder":"実行するタスクを具体的に入力してください。",
  "error.title":"エラーが発生しました。","error.generic":"問題が発生しました。もう一度お試しください。","error.requestTimeout":"リクエストがタイムアウトしました。もう一度お試しください。","error.WORKSPACE_NOT_FOUND":"ワークスペースが見つかりません。","error.WORKSPACE_HOST_MISMATCH":"選んだ作業スペースはこのデバイスにありません。作業場所を選び直してください。","error.LOCALE_SAVE_FAILED":"言語設定を保存できませんでした。","error.details":"エラー詳細","error.code":"エラーコード: {code}",
  "a11y.closeDialog":"ダイアログを閉じる","a11y.openSettings":"設定を開く","a11y.openSearch":"検索を開く","a11y.copy":"クリップボードにコピー","a11y.avatarSettings":"アバター設定","a11y.providerStatus":"{provider}の状態","a11y.copyContent":"内容をコピー",
  "format.justNow":"たった今","format.minutesAgo":"{count}分前","format.hoursAgo":"{count}時間前","format.daysAgo":"{count}日前","format.bytes":"{count}バイト",
  "setup.title":"Claudex Workhouse をセットアップ","setup.next":"次へ","setup.complete":"セットアップ完了","setup.openSettings":"設定を開く","form.required":"必須項目です。","form.invalid":"有効な値を入力してください。","attachment.add":"添付を追加","attachment.remove":"添付を削除","attachment.hint":"スクリーンショットを貼り付けるかファイルを添付","attachment.uploading":"アップロード中…","attachment.limit":"添付できるファイルは最大5件です。","context.label":"コンテキスト","context.compacting":"コンテキストを整理中","context.compacted":"コンテキスト整理済み","context.pending":"コンテキストデータ待ち","context.noData":"使用量データはまだありません","context.afterFirstResponse":"最初の応答後にProviderの値を表示します","context.compactNow":"今すぐ整理","context.responseInProgress":"応答中","context.nextResponseRefresh":"次の応答後に使用量を更新","context.sessionQuota":"コンテキストウィンドウ","context.sessionQuotaBadge":"コンテキスト {value}%","context.sessionUsed":"使用 {count}","context.sessionLimit":"全体 {count}","context.sessionRemaining":"残り {count}","context.toneWarning":"余裕わずか","context.toneCritical":"上限間近","status.online":"オンライン","status.offline":"オフライン","status.connected":"接続済み","status.disconnected":"接続が必要","status.checking":"確認中…","status.unavailable":"利用不可",
  "event.message":"メッセージ","event.error":"エラー","event.internal":"内部イベント","event.progress":"進行ログ","event.task":"タスクイベント","event.task_started":"タスク開始","event.turn_started":"ターン開始","event.message_delta":"応答を生成中","event.message_completed":"回答","event.command_started":"コマンド実行","event.command_output":"コマンド出力","event.command_completed":"コマンド完了","event.file_change_started":"ファイル変更","event.file_change_completed":"ファイル変更完了","event.tool_started":"ツール実行","event.tool_progress":"ツール進行","event.tool_completed":"ツール完了","event.agent_started":"並列エージェント開始","event.agent_progress":"並列エージェント進行","event.agent_completed":"並列エージェント完了","event.agent_failed":"並列エージェント失敗","event.approval_required":"承認待ち","event.approval_resolved":"承認処理済み","event.user_input_required":"ユーザー入力待ち","event.user_input_resolved":"ユーザー入力を送信済み","event.context_compaction":"コンテキスト整理","event.task_completed":"完了","event.task_failed":"失敗","event.task_stopped":"停止済み"
,"form.userChoiceNeeded":"ユーザーの選択が必要","form.question":"質問 {count}","form.questionProgress":"質問 {current}/{total}・{answered}/{total}回答済み","form.previousQuestion":"前へ","form.nextQuestion":"次の質問","form.other":"直接入力","form.submitting":"送信中…","form.submitSelection":"選択を送信","approval.title":"承認リクエスト","approval.command":"コマンド実行を承認","approval.file":"ファイル変更を承認","approval.risk.low":"低","approval.risk.medium":"中","approval.risk.high":"高","approval.risk.veryHigh":"非常に高い","approval.decline":"拒否","approval.session":"このセッション中","approval.once":"一度だけ許可","workspace.files":"ファイル","workspace.fileSearch":"現在のフォルダーを検索","workspace.fileList":"ファイル一覧","workspace.copyPath":"パスをコピー","workspace.copyCode":"コードをコピー","workspace.selectAll":"すべて選択","workspace.copySelection":"選択範囲をコピー","workspace.copyCodeFailed":"コピー失敗","workspace.folder":"フォルダー","workspace.sensitive":"機密情報を含む可能性があるファイルです。","workspace.sensitiveBody":"内容はまだサーバーから送信されていません。","workspace.openSensitive":"リスクを理解して開く","workspace.binary":"バイナリファイルはメタデータのみ表示します。","workspace.loadNext":"次の部分を読み込む","workspace.selectFile":"ファイルまたはdiffを選択してください。","workspace.noChanges":"変更はありません。",
  "a11y.providerAvatar":"{provider}のアバター","a11y.toggleCollapse":"折りたたむ・展開する","collaboration.round":"{count}ラウンド","collaboration.reminderInjected":"性格リマインダーを適用","collaboration.responseTimedOut":"応答がタイムアウトしました。","collaboration.providerOutputUnavailable":"プロバイダーのタスクは完了しましたが、表示できる応答を取得できませんでした。","collaboration.waitingProvider":"プロバイダーの応答を待っています。","collaboration.publicProcess":"{provider}の公開プロセス","task.pendingId":"task 待機中","session.newProviderSession":"新しい実セッション","session.capabilityCheck":"capability確認","session.openProviderSession":"実セッションを開く",
  "setup.description":"設定ファイルを直接編集せず、最初のタスクまで確認します。","setup.checking":"セットアップ状態を確認中…","setup.stage.data":"データディレクトリ","setup.stage.admin":"管理者アクセス","setup.stage.host":"ローカル実行ホスト","setup.stage.runtime":"Claude・Codex runtime","setup.stage.provider":"プロバイダー接続","setup.stage.root":"Workspace Root","setup.stage.project":"最初のProject","setup.stage.workspace":"Workspace作成・Git clone","setup.stage.test":"テストタスク","setup.stage.access":"リモートアクセス","setup.serverTitle":"サーバー基本状態","setup.serverBody":"データディレクトリとlocal実行ホストは自動作成されます。外部公開前に必ずAccess認証を設定してください。","setup.runtimeTitle":"Runtimeとプロバイダー","setup.runtimeBody":"公式runtimeのインストールとアカウント状態を確認します。状態確認の失敗だけで既存のAPI key・環境変数による実行を妨げません。","setup.openProviderSettings":"プロバイダー・Runtime設定を開く","setup.workspaceTitle":"プロジェクトとワークスペース","setup.workspaceBody":"許可されたWorkspace Root内で既存フォルダーの登録、空フォルダーの作成、Git initまたはcloneを行います。","setup.openWorkspaceSettings":"ホスト・ワークスペース設定を開く","setup.testTitle":"テストタスク","setup.testBody":"短い読み取り専用タスクを実行し、プロバイダーとイベントストリームを確認します。","setup.createTest":"テストタスクを作成","setup.accessTitle":"アクセス方法","setup.access.local":"ローカルネットワーク","setup.access.proxy":"高度なreverse proxy","setup.accessBody":"Cloudflareは任意ですが、外部公開には必ず認証境界が必要です。","setup.confirmNext":"確認して次へ",
  "chain.title":"作業チェーン","chain.original":"元","chain.linked":"リンク","chain.summary":"セッション{sessions}件・ホスト{hosts}台","chain.defaultPermission":"既定の権限","chain.collapseBranches":"他の分岐を閉じる","chain.moreBranches":"他の分岐{count}件","avatar.agentStatus":"エージェント状態","avatar.coding":"コーディング中…","avatar.needsCheck":"確認が必要です","avatar.completed":"完了！","avatar.failed":"失敗しました…","avatar.expandStatus":"アバター状態を展開","avatar.collapseStatus":"アバター状態を折りたたむ","avatar.finishMoving":"移動完了","avatar.move":"移動","avatar.size":"サイズ・{size}","avatar.headerSize":"ヘッダーサイズ・{size}","avatar.noticeSize":"通知サイズ・{size}","avatar.size.small":"小","avatar.size.medium":"中","avatar.size.large":"大","avatar.pinFloating":"フローティング固定・{state}","avatar.mode.mcpTitle":"モデルが文脈に応じて感情ツールを呼び出す","avatar.mode.catchTitle":"入力キーワードを即時検出（0トークン）","avatar.mode.catch":"検出","avatar.outfitGroup.v5":"ちびキャラ V5","avatar.outfitGroup.classic":"クラシック","avatar.outfitVariant.chan":"ちゃん","avatar.outfitVariant.kun":"くん","avatar.changeCostume":"衣装","avatar.costumeFor":"{name}の衣装を選ぶ","avatar.outfitTwin":"ちゃん・くんを選ぶ","avatar.costume.default":"基本","avatar.costume.dress":"ドレス","avatar.costume.formal":"貴公子","avatar.costume.swimsuit":"水着","avatar.costume.pajamas":"パジャマ","avatar.costume.towel":"タオル","avatar.resetPosition":"位置をリセット",
  "conversation.user":"ユーザー","collaboration.defaultCodexNickname":"Codexエージェント","collaboration.defaultClaudeNickname":"Claudeエージェント","collaboration.role.independentReview":"独立レビュー","collaboration.role.crossCheck":"相手の指摘を再検証","collaboration.role.synthesis":"最終統合","collaboration.role.finalEdit":"最終修正","collaboration.role.sequentialReview":"従来の順次レビュー","collaboration.role.firstConversationalist":"最初の会話者","collaboration.role.conversationalist":"会話者","collaboration.role.firstReviewer":"最初のレビュー担当","collaboration.role.reviewer":"レビュー担当","collaboration.role.firstSpeaker":"最初の発言者","collaboration.role.debater":"討論者","collaboration.role.primary":"主モデル","collaboration.role.assistant":"補助","collaboration.permission.write":"編集可能","collaboration.permission.plan":"計画","collaboration.reminder.both":"両方","collaboration.reminder.recorded":"対象を記録済み","collaboration.cancelConversationConfirm":"ClaudeとCodexの現在の実行をすべて停止します。完了した会話内容は保持されます。","collaboration.cancelConfirm":"コラボレーション全体を停止しますか？完了した結果は保持されます。","collaboration.mode.conversation":"会話・{flow}","collaboration.flow.guided":"ユーザー参加","collaboration.flow.automatic":"自動進行","collaboration.mode.independentReview":"独立レビュー","collaboration.mode.deepCrossReview":"詳細クロスレビュー","collaboration.mode.crossReview":"クロスレビュー","collaboration.step.independentReview":"独立レビュー中","collaboration.step.crossCheck":"相互再検証中","collaboration.step.synthesis":"最終整理中","collaboration.waitingUserInput":"{user}の入力待ち…","collaboration.reminder.label":"性格リマインダー","collaboration.reminder.targets":"性格リマインダーの対象","collaboration.reminder.codexOnly":"Codexのみ","collaboration.reminder.claudeOnly":"Claudeのみ","collaboration.reminder.once":"次回の送信に一度だけ適用されます。","collaboration.sendNextRound":"次のラウンドを送信","collaboration.participantCount":"{count}人","collaboration.roundProgress":"{current}/{max}ラウンド","collaboration.length.compact":"簡潔","collaboration.length.rich":"詳細","collaboration.relay.crossCheck":"{provider}が相手の指摘を再検証","collaboration.relay.synthesis":"{provider}が合意点と相違点を整理","collaboration.relay.nextSpeaker":"{provider}に次の発言を渡す","collaboration.relay.independent":"別モデルの独立レビュー","collaboration.relay.nextParticipant":"次の参加者を実行","collaboration.sequentialResponse":"順次応答","collaboration.conclusion.title":"再検証結論の比較","collaboration.conclusion.body":"追加の統合を行わず、両モデルの結論をそのまま表示します。","collaboration.conclusion.waiting":"再検証の結論を待っています。","collaboration.inputLocked":"モデルの応答中は{user}の入力がロックされます。","collaboration.stopAll":"コラボレーションを停止","collaboration.resumeAfterCheck":"実際のタスク状態を確認して再開","collaboration.useCompletedOnly":"完了した結果のみ使用","collaboration.relayPrimary":"元のセッションに送信","collaboration.closeDetails":"詳細を閉じる","collaboration.pinBubble":"吹き出しを固定","collaboration.unpinBubble":"吹き出しの固定を解除","collaboration.duplicateData":"ライブ項目の表示中に重複データが検出されました。画面を再読み込みします。","task.status.starting":"開始中","task.status.partial":"一部完了","task.status.cancelled":"キャンセル済み","task.status.archived":"アーカイブ済み","task.status.timed-out":"タイムアウト"
,"permission.fullAccessConfirm":"完全自動では、ワークスペース外のファイル・ネットワーク・コマンドを制限なく実行できます。続行しますか？","attachment.download":"ファイルをダウンロード","queue.removeUncertainConfirm":"配信記録を削除しますか？先にProviderセッションを確認することを推奨します。","queue.sendNowActiveConfirm":"現在の応答を停止して、このメッセージをすぐに挿入しますか？","queue.sendNowConfirm":"このメッセージを今すぐ実行しますか？","queue.retryDuplicateConfirm":"すでに配信済みで重複実行される可能性があります。それでも再送しますか？","queue.retryFailedConfirm":"失敗したメッセージをキューに戻しますか？","queue.resolveSentConfirm":"Providerセッションでこの入力が配信されたことを確認しましたか？配信済みにすると自動実行されません。","queue.editInput":"待機中の入力を編集","queue.expandInput":"入力全体を表示","queue.collapseInput":"入力を折りたたむ","queue.dispatching":"挿入中","queue.deliveryUncertain":"配信確認が必要","queue.markSent":"配信済みにする","queue.sendAgain":"再送",
  "handoff.title":"タスク引き継ぎ","handoff.description":"同じセッションを移動せず、対象ホストで新しいセッションを作成します。","handoff.steps":"引き継ぎ手順","handoff.step.target":"1 対象","handoff.step.review":"2 文書確認","handoff.step.execute":"3 検証・実行","handoff.targetHost":"対象実行ホスト","handoff.targetWorkspace":"対象ワークスペース","handoff.targetProvider":"対象プロバイダー","handoff.kind":"引き継ぎ種類","handoff.kind.continue":"作業継続・書き込み","handoff.kind.review":"読み取り専用レビュー","handoff.kind.reviewReturn":"修正後に返却","handoff.purpose":"作業目的","handoff.completed":"完了した作業","handoff.tests":"テスト結果","handoff.remaining":"残りの作業","handoff.warnings":"注意事項","handoff.lastDecision":"最後の決定","handoff.includePatch":"未コミットdiffをpatchとして添付（自動適用しない）","handoff.createDocument":"引き継ぎ文書を作成","handoff.documentContent":"handoff.mdの内容","handoff.validate":"対象を検証","handoff.ready":"引き継ぎ準備完了","handoff.blocked":"引き継ぎがブロックされました","handoff.targetCommit":"対象commit","handoff.targetStatus":"対象状態","handoff.dirty":"変更あり","handoff.scope":"実行すると対象に新しいセッションを作成し、元・対象のリンクとWorkChainを記録します。patchは適用しません。","handoff.backDocument":"文書に戻る","handoff.creatingSession":"新しいセッションを作成中","handoff.execute":"セッションを作成して引き継ぐ",
  "emotion.neutral":"穏やかに","emotion.happy":"嬉しそうに","emotion.embarrassed":"照れながら","emotion.sad":"残念そうに","emotion.angry":"鋭く","emotion.surprised":"驚いて","emotion.love":"愛情を込めて","emotion.smug":"自信を持って","emotion.confused":"悩みながら","emotion.crying":"涙ぐみながら","emotion.excited":"楽しそうに","emotion.proud":"誇らしげに","emotion.scared":"慎重に","emotion.sleepy":"のんびり","emotion.thinking":"考えながら","emotion.tired":"疲れた様子で","emotion.dead":"疲れ果てて","emotion.disappointed":"不満そうに","emotion.disgusted":"嫌悪して","emotion.facepalm":"あきれながら","emotion.laughing":"笑いながら","emotion.nervous":"緊張して","emotion.pout":"すねた様子で","emotion.speechless":"言葉を失って","emotion.wink":"いたずらっぽく","emotion.chu":"キスで愛情表現","emotion.gift":"贈り物のように","emotion.execute":"実行しながら","emotion.coding":"コーディングしながら","emotion.building":"作りながら","emotion.reading":"読みながら","emotion.searching":"探しながら"
,"notification.taskCompleted":"タスクが完了しました。","notification.checkTask":"タスクの状態を確認してください。","avatar.recentSession":"{provider}の最近のセッション: {title}・{status}","avatar.noRecentSession":"最近の{provider}セッションなし","avatar.statusAndRecent":"{provider}の状態と最近のセッション","avatar.avatarAndSessions":"{provider}のアバターとセッション","avatar.providerSessions":"{provider}セッション","avatar.selectToOpen":"選択して移動","session.unregisteredProject":"未登録プロジェクト","session.recentCompleted":"最近完了","avatar.automaticNotices":"自動エージェント状態通知","avatar.pinnedNotice":"固定された{provider}状態通知","avatar.speech.acting":"作業中","avatar.speech.waiting-user":"応答待ち"
,"common.changed":"変更済み","conversation.agentName":"エージェント {id}","process.group.command":"コマンド実行","process.group.file":"ファイル編集","process.group.tool":"ツール実行","process.group.hook":"内部フック","process.group.usage":"使用量更新","process.group.internal":"その他の内部イベント","process.fileCount":"{count}ファイル","process.fileChanged":"{target}{others}を編集{stats}","process.otherFiles":"ほか{count}件","quota.weekly":"週間","quota.fiveHours":"5時間","quota.fiveHourAllowance":"5時間割り当て","quota.fiveHourAllowanceBadge":"5時間割り当て {value}%","quota.label":"割り当て","quota.usage":"{label}使用率 {value}%","quota.updated":"割り当て情報を更新","quota.belowResolution":"表示精度未満","quota.observedDuringConversation":"この会話で観測","quota.currentAccount":"現在のアカウント","context.usageUpdated":"コンテキスト使用量を更新","session.statusChanged":"セッション状態・{status}","process.commandRan":"コマンドを実行","process.toolRan":"ツールを実行","context.compactedSentence":"コンテキストを整理しました。","conversation.parallelAgent":"並列エージェント","conversation.parallelAgentProgress":"並列エージェント進行","conversation.codexRecord":"Codex記録項目: {type}"
,"quota.title":"使用量","quota.noData":"使用量データなし","quota.rateLimited":"照会制限中・タスク実行には影響せず、しばらくすると更新されます","quota.unavailable":"プロバイダーから使用量を取得できません","quota.partial":"表示されていない制限は現在プロバイダーが提供していません","provider.deepseek":"DeepSeek","provider.ollama":"Ollama","provider.deepseekApiHelp":"DeepSeek API · サーバー環境変数の API キーを使用します。","provider.ollamaUnavailable":"Ollama サーバーからモデル一覧を取得できませんでした。サーバーアドレスと実行状態を確認してください。","provider.connectionRequired":"プロバイダー接続が必要です","provider.connectionRequiredBody":"ターミナルから直接ログインするか、設定で公式ログインを開始できます。","provider.connectionSettings":"接続設定","bulk.selected":"{count}件選択","bulk.selectPage":"現在のページをすべて選択","bulk.unselectPage":"現在のページの選択を解除","bulk.description":"複数のセッションをまとめて完全削除できます。","bulk.deleteMultiple":"複数削除","pagination.label":"ページ","pagination.previousBlock":"前のページグループ","pagination.nextBlock":"次のページグループ",
  "display.avatars":"アバターを表示","display.avatarsBody":"ヘッダーのCodex・Claudeアイコン","display.statusBubbles":"状態の吹き出し","display.statusBubblesBody":"ヘッダーのタスク状態カードとバッジ","display.autoCollapse":"アバター状態を自動で閉じる","display.autoCollapseBody":"一定時間後にヘッダーの状態カードを閉じる","display.collapseDelay":"自動で閉じるまでの時間","display.collapseDelayBody":"再度開くか新しい状態が届くとタイマーを再開","format.seconds":"{count}秒","display.noticeShape":"通知カードの形","display.noticeShapeBody":"この端末でのフローティング状態カードの配置","display.noticeShape.auto":"自動（画面に合わせる）","display.noticeShape.wide":"横型","display.noticeShape.card":"正方形","display.scrollButton":"スクロールボタンを自動切替","conversation.openInput":"入力","nav.moreActions":"その他の操作","display.immersiveScroll":"スマートフォンの没入読書","display.immersiveScrollBody":"スクロール中は見出しと入力欄を隠す · タップで即座に復帰","display.scrollButtonBody":"位置と移動方向に合うボタンを一つだけ表示","display.collapseProcess":"完了後にプロセスを閉じる","display.collapseProcessBody":"最終結果のみを既定で表示","display.enterToSend":"Enterで送信","display.enterToSendBody":"Shift+Enterで改行・文字変換中は送信しない","display.rememberLast":"前回の実行設定を記憶","display.rememberLastBody":"新しいタスクの設定を次のタスクにも使用","display.hidePaths":"ローカルパスを隠す","display.hidePathsBody":"セッション・Workspace・診断・エラーの絶対パスのみ短縮します。トークンとcredentialは常に隠します。","display.completionNotifications":"完了通知","display.completionNotificationsBody":"バックグラウンドのブラウザー通知","display.approvalNotifications":"承認リクエスト通知","display.approvalNotificationsBody":"詳細画面からのみ承認可能・{state}","display.failureNotifications":"タスク失敗通知","display.failureNotificationsBody":"機密性のない短い文のみ送信","display.hostOfflineNotifications":"ホストオフライン通知","display.defaultOff":"既定ではオフ","display.handoffNotifications":"引き継ぎ結果通知","display.handoffNotificationsBody":"対象セッションへ移動","display.vibration":"振動フィードバック","display.vibrationBody":"完了・失敗時にモバイル端末を振動","display.quietHours":"サイレント時間","display.quietHoursBody":"両方を空にすると無効","display.quietStart":"サイレント時間の開始","display.quietEnd":"サイレント時間の終了","display.disableAllNotifications":"すべての端末の通知を解除"
,"git.title":"Git","git.connected":"接続済み","git.notConnected":"未接続","git.repository":"リポジトリ","git.branch":"Branch","git.remote":"Remote","git.fetch":"Fetch","git.pull":"Pull","git.push":"Push","git.commit":"Commit","git.clone":"Clone","git.changes":"変更内容","git.staged":"Staged","git.untracked":"Untracked","git.conflicts":"競合","git.ahead":"Ahead","git.behind":"Behind","git.connectGitHub":"GitHubに接続","git.disconnectGitHub":"Claudex Workhouseとの接続を解除","git.createBranch":"Branchを作成","git.switchBranch":"Branchを切り替え","git.publishBranch":"Branchを公開","git.refresh":"再確認","git.notRepository":"このWorkspaceはまだGitリポジトリではありません。","git.init":"Gitリポジトリを初期化","git.log":"Gitログ","git.settings":"Git設定","git.identity":"Gitユーザー情報","git.githubRepos":"GitHubリポジトリ","git.noChanges":"変更はありません。","git.message":"Commit message","git.stage":"Stage","git.unstage":"Unstage","git.commitPush":"Commit & Push","git.remotes":"Remote一覧","git.addRemote":"Remoteを接続","git.operationDone":"Git操作が完了しました。","git.hostAuthRetained":"hostのgh認証は維持されます。","git.private":"Private","git.public":"Public","git.all":"すべて","git.search":"検索","git.loading":"確認中…","git.detached":"detached HEAD","git.lastCommit":"最新commit","git.lastFetch":"最新fetch","git.strategy":"Pull方式","git.dirtyPull":"変更があるためPullを停止しました。先にCommitするか、明示的にstashしてください。","git.protectedPushConfirm":"保護されたbranchへのpushは共有リモート状態を変更します。続行しますか？","git.publishConfirm":"現在のbranch {branch}をoriginに公開し、upstreamに設定しますか？","git.forcePushConfirm":"リモートbranchの履歴を上書きする可能性があります。force-with-leaseでpushしますか？","git.abortConfirm":"現在の{operation}操作を中止し、開始前の状態に戻しますか？"
,"git.polishGitMore":"リモート操作を表示"
,"git.polishGitViews":"Git ビュー"
,"git.polishGitLog":"ログ"
,"git.polishGitSelected":"{count} 件選択"
,"git.polishGitOperation":"{operation} 進行中 · 競合ファイル {count} 件"
,"git.polishGitConflictHint":"競合を解決してステージした後で続行するか、操作を中止してください。"
,"git.polishGitSelectDiff":"ファイルを選択して変更内容を表示します。"
,"git.optionalBranch":"Branch（任意）","git.cloneEmptyOnly":"このWorkspaceフォルダーが空の場合のみCloneできます。","git.selectPath":"{path}を選択","git.selectAll":"すべて選択"
,"common.name":"名前","common.description":"説明","common.update":"更新","status.disabled":"無効"
,"host.executionHosts":"実行ホスト","host.authStorageBody":"Provider認証は各ホストのOSユーザーごとに保存されます。","host.connectDesktop":"デスクトップを接続","host.diagnostics":"診断","host.rename":"名前を変更","host.rotateCredential":"Credentialを更新","host.enable":"有効化","host.disable":"無効化","host.disconnect":"接続解除"
,"host.runtimeUnavailable":"ランタイムを確認できません","host.statusUnavailable":"状態を確認できません","host.nativeSandbox":"Native Sandbox","host.sandbox.native":"Native Workspace Sandbox","host.sandbox.trusted":"信頼済みホストの自動実行","host.sandbox.disabled":"自動実行は無効","host.sandbox.notChecked":"未確認","host.reprobe":"再確認","host.trustedAutoActivate":"信頼済みホストの自動実行を有効化","host.trustedAutoRevoke":"信頼済みホストの自動実行を無効化","host.copyDiagnostics":"診断をコピー"
,"host.trustedAutoConfirm":"このホストではOSレベルでWorkspace境界を強制できません。Claudex Workhouseを実行しているOSユーザーの権限でコマンドが実行される場合があります。信頼済みホストの自動実行を有効にしますか？","host.trustedAutoEnabled":"信頼済みホストの自動実行を有効にしました。Sandboxなしの状態を明示します。","host.trustedAutoDisabled":"信頼済みホストの自動実行を無効にしました。","host.sandboxReprobed":"Native Workspace Sandboxを再確認しました。"
,"host.pairing.enterCode":"デスクトップにこのコードを入力してください","host.pairing.connected":"デスクトップに接続しました","host.pairing.expired":"ペアリングコードの有効期限が切れました","host.pairing.regenerate":"新しいコードを生成","host.pairing.downloadWindows":"Windows Workerをダウンロード","host.pairing.copyCode":"コードをコピー","host.pairing.advancedCli":"詳細・CLIで接続","host.pairing.copyCommand":"コマンドをコピー"
,"host.revokeConfirm":"{name}との接続を解除しますか？ファイルとセッション記録は維持されます。","host.displayName":"表示名","host.rotateCredentialConfirm":"{name}のWorker credentialを更新しますか？接続は新しいcredentialに更新されます。","host.credentialRotated":"Worker credentialを更新しました。","host.disableConfirm":"ホスト{name}を無効にしますか？","host.enableConfirm":"ホスト{name}を再度有効にしますか？"
,"host.projects":"プロジェクト","host.projectsBody":"Workspaceをグループ化し、既定の実行順を管理します。","host.newProject":"新規プロジェクト","host.createProject":"プロジェクトを作成","host.slug":"slug","host.slugUnavailable":"使用中またはシステム予約済みのslugです。","host.workspacePipeline":"Workspaceパイプライン","host.workspacePipelineBody":"このプロジェクトで優先するWorkspaceを順に選択します。","host.moveUp":"{name}を上へ移動","host.moveDown":"{name}を下へ移動","host.noPipelineWorkspace":"このプロジェクトに登録されたWorkspaceはありません。","host.systemLocked":"システム項目","host.editNamed":"{name}を編集","host.removeNamed":"{name}を削除","host.projectUpdated":"プロジェクトとWorkspaceパイプラインを保存しました。","host.projectArchiveConfirm":"プロジェクト{name}とWorkspace登録を削除しますか？実際のフォルダーとファイルは維持されます。","host.projectArchived":"プロジェクトとWorkspace登録を削除しました。"
,"host.registeredCount":"{count}件登録","host.newWorkspace":"新規Workspace","host.root":"Root","host.creationMethod":"作成方法","host.creation.existing":"既存フォルダーを登録","host.creation.empty":"空のフォルダーを作成","host.creation.clone":"GitリポジトリをClone","host.folderName":"フォルダー名","host.selectFolder":"フォルダーを選択","host.toRoot":"Rootへ移動","host.currentFolder":"現在のフォルダー","host.loadFolder":"フォルダーを読み込む","host.searchGitHub":"GitHubリポジトリを検索","host.githubList":"リポジトリ一覧を読み込む","host.githubRepository":"GitHubリポジトリ","host.selectRepository":"リポジトリを選択","host.gitUrl":"Git URL","host.gitUrlPlaceholder":"HTTPSまたはSSHリポジトリURL","host.optionalBranch":"Branch（任意）","host.shallowClone":"Shallow clone","host.defaultBranch":"既定のBranch","host.createReadme":"READMEを作成","host.processing":"処理中…","host.register":"登録","host.countSuffix":"件","host.noWorkspaces":"登録済みWorkspaceはありません。"
,"host.workspaceUnregisterConfirm":"Workspace「{name}」の登録を解除しますか？\n\n実際のフォルダーとファイルは維持されます。","host.workspaceUnregistered":"Workspaceの登録を解除しました。実際のフォルダーとファイルは維持されます。","host.worktreeFolderName":"分離Worktreeのフォルダー名","host.worktreeBranch":"新しいBranch名（空欄ならdetached）","host.isolated":"分離","host.worktreeCreated":"分離Git Worktreeを作成しました。","host.workspaceRoot":"Workspace Root","host.registeredPath":"登録パス","host.folderTree":"フォルダーツリー","host.browseFromRoot":"Rootから参照","host.selectThisFolder":"このフォルダーを選択","host.pathHelp":"フォルダーツリーから別の登録パスを選択できます。","host.saveNamed":"{name}を保存","host.changedFiles":"変更ファイル{count}件","host.viewFiles":"{name}のファイルを表示","host.checkGit":"{name}のGit状態を確認","host.createWorktree":"{name}からWorktreeを作成","host.deleteWorkspace":"{name}のWorkspace登録を解除"
,"host.workspacePathChangeConfirm":"Workspace登録パスを変更しますか？フォルダーの移動や削除は行いません。","host.workspacePathUpdated":"Workspace名と登録パスを保存しました。","host.workspaceNameUpdated":"Workspace名を保存しました。"
,"git.shallowClone":"Shallow clone","git.noUpstream":"upstreamなし","git.fastForwardOnly":"fast-forward only","git.forceWithLease":"Force with lease","git.continue":"続行","git.abort":"中止","git.merged":"マージ済み","git.checkout":"Checkout","git.deleteLocalBranchConfirm":"ローカルbranch {name}を削除します。","git.removeRemoteConfirm":"Remote {name}の接続情報を削除しますか？リモートリポジトリ自体は削除されません。"
,"execution.native-sandbox":"Workspace分離","execution.isolated-worker":"分離Worker","execution.trusted-host":"信頼済みホスト・Sandboxなし","execution.full-access":"フルアクセス","execution.blocked":"実行をブロック","execution.read-only":"読み取り専用","execution.confirmation":"実行前に確認"
,"session.untitled":"無題のセッション","session.untitledCodex":"無題のCodexセッション","session.takeControlConfirm":"外部Codexプロセスが終了したことを確認し、公式resumeで新しいClaudex Workhouseプロセスを開始しますか？","session.expandTitle":"セッションタイトルを展開","session.collapseTitle":"セッションタイトルを閉じる","session.copyThreadId":"thread IDをコピー","session.thread":"thread","session.fork":"分岐","session.changeModelPermission":"モデル・権限を変更","session.modelPermissionSettings":"モデルと権限の設定","session.modelUnknown":"モデルを確認できません","session.following":"Follow中","session.externalOwnershipBody":"外部プロセスの所有権と停止権限は維持されます。","session.stopFollowing":"Followを解除","session.followSafely":"安全にFollow","session.takeControl":"制御を引き継ぐ","session.takeControlAfterExit":"外部プロセス終了後、公式resumeで新しいプロセスを作成できます。","session.workspaceUnavailableFollowup":"このセッションの作業フォルダーを確認できないため、続行できません。"
,"session.deleteFilesWarning":"プロジェクトファイルの変更とGit commitは元に戻りません。",
"session.rowMenu":"セッションメニュー","session.rowMenuFor":"{title}のタスクメニュー","session.restartElsewhere":"別の場所でやり直す","session.restartElsewhereBody":"同じ依頼で新しいタスク画面を開き、作業場所だけを変えます。","session.restartFrom":"元の場所：{place}。新しく始める場所を選んでください。","session.restartNoRequest":"このセッションの最初の依頼が見つかりませんでした。","session.restartReplaceDraft":"新しいタスク画面に書きかけの文があります。このセッションの依頼に置き換えますか？","session.deleteAsk":"このセッションを削除しますか？","session.deleteRunningAsk":"まだ実行中の可能性があります。停止して削除しますか？","session.stopAndDelete":"停止して削除","session.deleteKeepsFiles":"セッションの記録だけを削除します。作業フォルダーのファイルと成果物は残ります。","session.deleteMovedOrigin":"別のコンピューターへ移動する前の元のセッション記録と保存された以前の会話もあわせて削除されます。","session.deleteDeviceAway":"{device}に接続していません。先に一覧から消し、再接続後にその端末の記録も整理します。","session.deleted":"「{title}」を削除しました","error.SESSION_STOP_FAILED":"セッションを停止できなかったため、削除していません。","error.SESSION_UNDO_EXPIRED":"すでに削除済みのため元に戻せません。","error.SESSION_ALREADY_DELETED":"すでに削除したセッションです。","error.SESSION_NOT_FOUND":"セッションが見つかりません。"
,"bulk.cannotDeleteRunning":"実行中のセッションは削除できません。","bulk.cannotDelete":"完全削除できないセッションです。","bulk.deletingProgress":"{current} / {total}を削除中","bulk.deleteResult":"{deleted}件削除、{failed}件失敗：{details}","bulk.deleteCodexTitle":"Codexセッション{count}件を完全削除","bulk.moreCount":"ほか{count}件","bulk.deleteBody":"選択したセッション記録は復元できません。分岐threadは維持されます。","bulk.deleteAcknowledge":"上記を確認し、選択したセッション記録を完全に削除します。","bulk.deleteCount":"{count}件を完全削除"
,"conversation.loadingHistory":"以前の会話を読み込み中","conversation.hideHistory":"以前の会話を非表示","conversation.showHistory":"以前の会話を表示","conversation.expandInput":"入力全体を表示","conversation.collapseInput":"入力を折りたたむ","conversation.editInput":"入力を編集","conversation.editInputLabel":"編集する入力","conversation.editInputReplace":"編集して再送信","conversation.editInputBranch":"新しい分岐で送信","conversation.editInputBusy":"回答が終わるか停止すると送信できます。先に編集しておくことができます。","conversation.editInputNotice":"再送信すると、この入力以降の会話が編集した内容に置き換わります。新しい分岐で送信すると元のセッションはそのままで、この時点から新しいセッションを作ります。どちらの場合も、エージェントがすでに変更したファイルは元に戻りません。","error.REWIND_FIRST_INPUT_UNSUPPORTED":"Claude セッションの最初の入力はその場で置き換えられません。新しい分岐で送信してください。","error.REWIND_TARGET_NOT_FOUND":"編集する入力が現在の会話に見つかりません。会話を再読み込みしてからもう一度お試しください。","error.REWIND_REMOTE_UNSUPPORTED":"この端末の Worker を更新すると、入力を編集できます。","conversation.loadFullOutput":"出力全体を表示 · {size}","conversation.loadingFullOutput":"出力全体を読み込み中","conversation.historyWithCurrent":"現在のタスクと直前の完了出力{count}ターンを表示します。","conversation.currentOnly":"現在のタスクのみ表示します。","conversation.moreHistory":"以前の会話をさらに表示","conversation.loadEarlierTurns":"以前の会話{count}ターンを読み込む","conversation.loadEarlierAll":"以前の会話を読み込む","conversation.loadingEarlier":"読み込み中","conversation.earlierLimitReached":"安全上限に達しました。","conversation.queueSend":"キューに追加","conversation.followupQueuedPlaceholder":"追加リクエスト","conversation.threadFollowupPlaceholder":"追加リクエスト"
,"handoff.newSessionTitle":"別のホストまたはプロバイダーで新しいセッションを作成して引き継ぐ","assist.title":"別のモデルに一度だけ読み取り専用レビューを依頼","assist.runningTitle":"これまでの会話スナップショットを別のモデルにレビュー依頼","assist.noWorkspace":"検証済みWorkspaceがないため補助レビューを開始できません。","assist.requestReview":"{name}にレビューを依頼","assist.chooseReviewer":"レビューモデルを選択","assist.dialogTitle":"補助レビューモデルを選択","assist.body":"選択したモデルの新しい実セッションを読み取り専用で一度実行します。結果は元のセッションへ自動送信されません。","assist.runningBody":"選択したモデルの新しい実セッションを読み取り専用で実行し、これまでの会話スナップショットを渡します。結果は元のセッションへ自動送信されません。","assist.request":"リクエスト","assist.requesting":"リクエスト中…","assist.start":"補助セッションを開始","targetPicker.company":"モデル会社","targetPicker.loading":"利用可能なモデルを読み込み中…","targetPicker.localOnly":"このプロバイダーは現在ローカルホストでのみ実行できます。","targetPicker.hostUnsupported":"選択した実行ホストはこのプロバイダーの新規タスク作成に対応していません。","targetPicker.noModels":"グローバル設定で有効なモデルがありません。","targetPicker.sameProviderUnavailable":"元のセッションと同じプロバイダーは選択できません。","targetPicker.sameProviderWarning":"同じプロバイダーの新しい独立セッションです。より独立したレビューには別の会社またはモデルを選択してください。","targetPicker.permissionDerived":"権限はリクエスト種別と元のセッションの実行ポリシーから安全に決定されます。"
,"permission.fullAccessAcknowledge":"Workspace外を含む無制限の実行を承認します。","workspace.activeRequestUnchanged":"現在のリクエストは既存Workspaceで続行し、選択したプロジェクトは次のリクエストから適用されます。","workspace.resumeNextRequest":"セッション記録を維持し、次のリクエストから選択したWorkspaceで再開します。"
,"quota.reset":"使用量リセット · {label}","quota.resetSoon":"まもなくリセット","quota.resetDays":"{days}日{hours}時間後にリセット","quota.resetHours":"{hours}時間{minutes}分後にリセット","quota.resetMinutes":"{minutes}分後にリセット"
,"common.default":"既定","common.add":"追加","common.allow":"許可","common.disallow":"不許可","common.refreshStatus":"状態を更新","common.totalTimeoutMinutes":"全体timeout（分）","common.unavailable":"確認できません"
,"auth.codeRequired":"認証コードが必要","auth.inProgress":"ログイン中","auth.connectionRequired":"接続が必要","auth.runtimeUnavailable":"ランタイムなし","auth.longLivedTokenActive":"長期トークンを使用中","auth.longLivedTokenPlan":"長期トークン (CLAUDE_CODE_OAUTH_TOKEN)","auth.longLivedTokenHint":"無人サーバーでは「長期トークン(1年)で接続」を推奨します。通常ログインは最大保持期間を過ぎると期限切れになります。","auth.apiKeyOverrideWarning":"ANTHROPIC_API_KEYも設定されているため、claude -p実行時はサブスクリプションや長期トークンよりAPIキーが優先されます。","auth.reloginRequired":"再ログインが必要","auth.reloginRequiredBody":"既存のClaudeログインが有効期限に達し、更新できません。下から再ログインするか、無人実行向けに長期トークン(1年)で接続してください。","auth.lastAuthenticatedToday":"最終認証 今日","auth.lastAuthenticatedDaysAgo":"最終認証 {days}日前","auth.statusDisconnected":"認証状態の接続が切れました。プロバイダー状態を再確認してください。","auth.chatGptAccount":"ChatGPTアカウント","auth.claudeAccount":"Claudeアカウント","auth.logoutConfirm":"{name}アカウントの接続を解除しますか？\n\n{warning}","auth.logoutCodexWarning":"同じOSユーザーで実行中の他のCodex CLIや拡張セッションにも影響する場合があります。","auth.logoutClaudeWarning":"同じOSユーザーで実行中の他のClaude Code CLIや拡張セッションにも影響する場合があります。","auth.openOpenAI":"OpenAIログインページを開く","auth.openAnthropic":"Anthropicログインページを開く","auth.oneTimeCode":"ワンタイムコード","auth.copyCode":"コードをコピー","auth.claudeCode":"Claude認証コード","auth.officialPageCode":"公式ページで取得したコード","auth.submitCode":"コードを送信","auth.cancelLogin":"ログインをキャンセル","auth.reconnect":"再接続","auth.connectCodex":"Codexアカウントを接続","auth.browserLogin":"ブラウザーログイン","auth.connectClaudeSubscription":"Claudeサブスクリプションで接続","auth.connectConsole":"Consoleで接続","auth.connectSso":"組織SSOで接続","auth.logout":"ログアウト"
,"auth.startingBody":"公式ログインページを準備しています。","auth.verifyingBody":"コードを送信しました。プロバイダー接続を確認しています…","auth.connectedSuccess":"{name}の認証が完了しました。タスクを開始できます。","auth.inlineTitle":"{name}アカウント接続","auth.preparingPage":"ログインページを準備しています…","auth.inlineBody":"この入力画面を離れずに接続し、作成済みのリクエストをそのまま開始できます。","auth.readyToCreate":"認証完了・作成済みのリクエストを開始できます。","auth.sessionInterruptedTitle":"プロバイダー認証の期限切れによりタスクが中断されました。","auth.sessionInterruptedBody":"このセッションで再認証し、元のリクエストを新しいタスクとして続けられます。","auth.retryOriginalTask":"元のリクエストから新しいタスクを作成"
,"auth.error.device_code_unsupported":"組織ポリシーまたはアカウントがデバイスコードログインに対応していません。","auth.error.auth_url_invalid":"公式ログインページを確認できません。","auth.error.auth_url_rejected":"公式AnthropicログインURLではないためブロックしました。","auth.error.auth_timeout":"認証プロセスがタイムアウトしました。","auth.error.provider_timeout":"プロバイダーruntimeの応答がタイムアウトしました。","auth.error.runtime_unavailable":"プロバイダーruntimeと通信できません。","auth.error.provider_unavailable":"プロバイダーruntimeと通信できません。","auth.error.provider_rejected":"ログインが完了していないか、プロバイダーに拒否されました。","auth.error.final_verification_failed":"ログイン後の最終接続状態を確認できませんでした。","auth.error.login_process_failed":"Claudeログインプロセスが正常に完了しませんでした。","auth.error.unsupported_output":"現在のバージョンでは認証出力形式を認識できません。","auth.error.process_identity_mismatch":"認証プロセスの実行環境がサーバーと一致しません。","auth.error.unknown":"プロバイダー認証を完了できませんでした。"
,"settings.unsavedCloseConfirm":"保存していない設定変更があります。閉じますか？","settings.closeTitle":"変更を保存？","settings.closeBody":"閉じる前に保存しますか？","settings.saveClose":"保存","settings.discardClose":"破棄","settings.keepEditing":"キャンセル","settings.notifications":"通知設定","settings.globalSaved":"グローバル設定を保存しました。","settings.globalSavedPushSkipped":"グローバル設定を保存しました。このブラウザーで通知の許可が完了しなかったため、プッシュ配信は変更していません。","settings.unsavedChanges":"保存していない変更があります。","settings.allSaved":"すべての変更を保存しました。","notification.disableAllConfirm":"すべてのブラウザーのWeb Push購読を解除しますか？","display.pathSettings":"パス表示設定"
,"billing.settings":"有料クレジットポリシー","billing.loadFailed":"有料クレジットポリシーを読み込めませんでした。","billing.allowPaidCredits":"有料クレジットを自動的に許可","billing.allowPaidCreditsBody":"含まれる利用枠を使い切った場合、接続先アカウントで有料クレジットを利用できれば確認せず続行します。","billing.providerAccountNote":"Claudex Workhouseの実行許可のみを制御します。クレジットの購入やプロバイダー課金の有効化は行いません。","billing.promptTitle":"{provider}の利用枠を使い切りました","billing.promptBody":"プロバイダーアカウントで有料クレジットが有効なら、このリクエストを続行しますか？","billing.promptUnknownTitle":"{provider}の利用枠を確認できません","billing.promptUnknownBody":"利用枠の状態を確認できないため、有料利用になる可能性があります。続行しますか？","billing.promptNote":"処理されたトークンには料金が発生する場合があり、Claudex Workhouseは残高を保証できません。","billing.useOnce":"今回のみ使用","billing.alwaysUse":"常に許可","billing.cancelled":"有料クレジットの使用をキャンセルしました。","billing.retryFailed":"有料クレジット承認後にリクエストを再実行できませんでした。"
,"claudeExecution.settings":"Claude Code実行設定","claudeExecution.loadFailed":"Claude Code実行設定を読み込めませんでした。","claudeExecution.switchModelsOnFlag":"ブロックされたメッセージでモデルを自動切替","claudeExecution.switchModelsOnFlagBody":"読み取り専用を含むすべての権限モードで、Fableの安全対策がメッセージをブロックした場合、同じ会話の対応する代替モデルへ自動的に切り替えます。","claudeExecution.nextTurnNote":"Claudex Workhouseから開始する次のClaudeリクエストから適用されます。ユーザーのClaude Code設定ファイルは変更しません。"
,"applicationUpdate.title":"Claudex Workhouseの更新","applicationUpdate.separate":"アプリケーション更新はProvider runtime更新とは別に適用されます。","applicationUpdate.installed":"インストール済み {version}","applicationUpdate.method":"インストール方式: {method}","applicationUpdate.signature":"{key} · SHA {hash}","applicationUpdate.target":"Stable対象 {version}","applicationUpdate.blocked":"{count}件の実行中作業によりブロックされています。","applicationUpdate.snapshotRestart":"最初に検証済みデータsnapshotを作成します。適用中にserviceが再起動します。","applicationUpdate.sourceCheckout":"更新リクエストを受け付けました。ソースチェックアウトをリリースタグへ早送りし、再ビルドしてからサービスを再起動します。進行状況は logs/application-update-source.log に記録されます。","applicationUpdate.confirm":"Claudex Workhouseを{current}から{target}へ更新しますか？\n\n実行中タスクは0件です。検証済みsnapshotを作成後、serviceが一時停止します。","applicationUpdate.applying":"更新を準備中…","applicationUpdate.restart":"更新要求を受け付けました。host updaterの適用後にserviceが再起動します。","applicationUpdate.available":"Claudex Workhouseの更新を利用できます。","applicationUpdate.check":"本体の更新を確認","applicationUpdate.notUpdatable":"このインストールは署名済みアップデーターの管理対象ではありません。インストールした方法で更新してください。","applicationUpdate.current":"Claudex Workhouseは最新です。","applicationUpdate.recent":"直近の更新 {source} → {target}: {state}","runtime.title":"ランタイム","runtime.updateAvailable":"利用可能な更新があります。","runtime.upToDate":"すべて最新です。","runtime.currentVersion":"現在のバージョン","runtime.latestVersion":"最新バージョン","runtime.updateConfirm":"{name}を{current}から{latest}へ更新しますか？\n実行中のタスクは中断されません。","runtime.updating":"{name}を更新中…","runtime.updated":"{name}を更新しました。","runtime.updatingShort":"更新中…","runtime.independentInstall":"独立インストール・実行中タスクは更新の影響を受けません","runtime.checkUpdates":"更新を確認","runtime.latest":"最新{version}","runtime.checkFailed":"更新確認に失敗","runtime.managedOfficial":"管理対象の公式独立インストール","runtime.managementUnknown":"管理情報なし","runtime.badge.managed":"管理対象","runtime.badge.external":"外部インストール","runtime.badge.api":"API接続","runtime.externalInstalled":"外部にインストールされたCLIを使用します。","runtime.externalVersionUnavailable":"実行ファイルは見つかりましたが、バージョンを取得できませんでした。","runtime.externalMissing":"実行ファイルが見つかりません。","runtime.externalBody":"Workhouseはこのランタイムのインストールと更新を管理しません。手動でインストールしてください。","runtime.apiConfigured":"APIキーが設定されています。","runtime.apiMissing":"APIキーが設定されていません。","runtime.apiBody":"Claude Codeランタイムを共有します。接続はAPI設定で管理します。"
,"diagnostic.system":"システム診断","diagnostic.safeReport":"パス・メール・トークン・promptを除外した安全なレポート","diagnostic.running":"診断中","diagnostic.run":"診断を実行","diagnostic.copyReport":"診断レポートをコピー"
,"provider.noneConnected":"接続済みのプロバイダーがありません","provider.noneConnectedBody":"新しいセッションを開始するには、設定・アカウントでプロバイダーを接続してください。既存のセッションはセッション一覧から引き続き開けます。","provider.openConnections":"接続設定を開く","provider.connectionChecking":"接続状態を確認しています…","provider.connections":"プロバイダー接続","provider.connectionScope":"プロバイダー接続はClaudex Workhouse全体に適用されます。Webユーザーごとに別のClaudeまたはCodexアカウントを接続する機能には対応していません。","provider.connectionNotVerified":"プロバイダーアカウントの接続を確認できません。ターミナルや環境変数の認証が設定済みなら従来どおり実行できます。","provider.codexSettings":"Codex設定","provider.claudeSettings":"Claude設定","provider.codexExecutionSettings":"Codex実行設定","provider.claudeExecutionSettings":"Claude Code実行設定"
,"execution.defaults":"実行の既定値","execution.defaultAgent":"既定のエージェント","execution.provider-native":"Provider分離","execution.provider-tool-restricted":"Provider読み取りツール・OS Sandboxなし","execution.provider-native-no-sandbox":"Provider自動・OS Sandboxなし","automation.level":"自動化レベル"
,"model.globalLoadFailed":"グローバルモデル一覧を読み込めませんでした。","model.invalidId":"モデルIDの形式を確認してください。","model.default":"モデル既定値","model.label":"モデル","model.defaultLabel":"既定のモデル","model.reasoningEffort":"推論強度","model.speed":"速度","model.fastUsage":"Fast・使用量1.5倍","model.globalList":"グローバルモデル一覧","model.globalListBody":"各Providerから候補を読み込み、使用するモデルだけを選択してください。グローバル設定を保存すると、未選択モデルはすべてのタスク・会話・委任のモデル選択から除外されます。","model.codexModels":"Codexモデル","model.claudeModels":"Claudeモデル","model.load":"モデルを読み込む","model.loading":"読み込み中","model.discoveredOne":"{provider} に新しいモデル {model} が追加されました。","model.discoveredMany":"{provider} に新しいモデルが {count} 件追加されました。","model.discoveredAction":"モデル一覧を開く","model.custom":"カスタム","model.customValidated":"検証済み・カスタム","model.codexRuntime":"Codexランタイム","model.claudeRuntime":"Claudeランタイム","model.codexCustomId":"CodexカスタムモデルID","model.claudeCustomId":"ClaudeカスタムモデルID","model.customId":"カスタムモデルID","model.codexDisplayName":"Codex表示名","model.claudeDisplayName":"Claude表示名","model.displayNameOptional":"表示名（任意）","model.validate":"実際に検証","model.validating":"検証中","model.selectedDefault":"選択モデルの既定値","model.codexDefaults":"Codexの既定値","model.claudeDefaults":"Claudeの既定値","model.saveGlobalCodex":"グローバルCodexモデル一覧を保存してください。","model.catalogDelayTitle":"Claudeモデルのフィルタリング遅延","model.catalogDelayBody":"現在のモデル選択を維持します。Claudex Workhouseが自動でOpusへ切り替えることはありません。","model.catalogSelectionHeldTitle":"Claudeモデルの選択を維持","model.catalogSelectionHeldBody":"ランタイム一覧に{models}がありませんが、自動変更はしていません。","model.catalogRetry":"再確認","model.catalogFallbackState":"代替一覧・選択維持"
,"delegation.settings":"委任実行設定","delegation.loadFailed":"委任実行設定を読み込めませんでした。","delegation.toOtherProvider":"別のProviderへ委任","delegation.body":"会話でClaudeまたはCodexを指定してレビューや作業を依頼する場合の既定実行方式です。「一回限りのCLI」や「別セッション」を明示した場合はその指定が優先されます。","delegation.loading":"委任実行設定を読み込み中…","delegation.launchMode":"実行方式","delegation.managed":"管理セッション","delegation.directCli":"一回限りのCLI","delegation.managedBody":"管理セッションはClaudex Workhouseに個別表示され、再開でき、選択したモデルと推論強度が固定されます。","delegation.codexBody":"インストール済みCodexカタログが対応する組み合わせのみ保存されます。空欄はランタイムの既定値を使います。"
,"character.settings":"キャラクター設定","character.claudeOutfit":"Claude外見","character.nicknameRequired":"各Providerのニックネームを入力してください。","character.loadFailed":"キャラクター設定を読み込めませんでした。","character.byProvider":"Provider別キャラクター","character.scopeBody":"作成時の設定をセッションに固定します。話し方は権限・承認・ツール使用・タスク精度を変更しません。","character.loading":"キャラクター設定を読み込み中…","character.defaultFemale":"女性キャラクター既定値","character.nickname":"ニックネーム","character.toneLabel":"キャラクタートーン","character.conversationOnly":"会話モードのみ","character.conversationOnlyBody":"無効にすると今後の単独・独立レビュー・クロスレビュー・Assistにも適用","character.customTone":"カスタムトーン","character.avatarOutfit":"アバター外見","character.installedAssetsOnly":"サーバーにインストールされた感情アセットのみ表示します。","character.emotionIntensity":"感情表現","character.emotion.subtle":"控えめ","character.emotion.natural":"自然","character.emotion.expressive":"豊か","character.codexTone":"Codexトーン","character.claudeTone":"Claudeトーン","character.samePresetAsGlobal":"グローバルと同じプリセット","character.avatarDisplay":"アバター表示","character.avatarDisplayBody":"すべての画面のキャラクター画像を業務用ネームマークへ一括で切り替えます。","character.avatarDisplay.character":"キャラクター画像","character.avatarDisplay.nameMark":"業務用ネームマーク"
,"character.tone.default":"既定","character.tone.playful-school-friend":"遊び好きな学園の友人","character.tone.baby-talk-cutesy":"幼稚園児ごっこ","character.tone.flirty-friend":"小悪魔な女友達","character.tone.coy-affection":"思わせぶり","character.tone.tsundere":"ツンデレ","character.tone.sharp-tongue":"辛口","character.tone.mesugaki-brat":"メスガキ","character.tone.aristocratic-ojosama":"お嬢様","character.tone.contempt-roleplay":"軽蔑ロールプレイ","character.tone.lewd-guardian-comedy":"淫魔ガーディアンコメディ","character.tone.secretary":"秘書","character.tone.whale-girl":"クジラ少女","character.tone.custom":"カスタム"
,"error.TONE_SESSION_REQUIRED":"口調を変更するセッションを先に開いてください。","error.TONE_CUSTOM_EMPTY":"グローバルのキャラクター設定でカスタム口調を先に保存してください。","error.TONE_CONFLICT":"別の画面で口調が変更されました。再読み込みして選び直してください。","character.toneTarget":"対象: {title}","character.toneChooseSession":"口調を変更するセッションを先に開いてください。","character.toneNextTurn":"次のリクエストから適用されます。進行中の応答は変わりません。","character.toneCards":"キャラクタートーンを選択","character.toneFavorite":"クイック切替に固定","character.toneUnfavorite":"クイック切替から外す","character.toneFavoriteCount":"クイック切替 {count}/{max}","character.toneFavoritesFull":"クイック切替は{max}個までです。1つ外してから固定してください。","character.toneQuickTitle":"トーンのクイック切替","character.toneQuickEmpty":"固定したトーンがありません。全トーンで星を押して固定してください。","character.toneQuickSlotEmpty":"空き","character.toneScope":"適用範囲","character.toneScopeOnce":"1回だけ","character.toneScopeSession":"このセッション中","character.toneShowAll":"全トーンを表示","character.toneHideAll":"全トーンを閉じる","character.toneReset":"既定に戻す","character.toneCurrent":"現在: {tone}","character.toneCurrentDefault":"現在: 既定のトーン","character.toneCustomEmpty":"カスタムトーンが空です。先にキャラクター設定で入力してください。"
,"workspace.localFolder":"ローカルフォルダー","workspace.resumeNextRequestWithHandoff":"セッション記録を維持し、次のリクエストから選択したWorkspaceで再開します。別のホストへ変更する場合はタスク引き継ぎを使用してください。"
,"session.notFoundInTasks":"{provider}セッションが現在のタスク一覧に見つかりません。","session.takeControlOwnedConfirm":"外部プロセスが終了したことを確認し、公式resumeでClaudex Workhouse所有の新しいプロセスを開始しますか？既存プロセスの所有権は変更しません。","session.externalOwnershipNoTakeover":"外部プロセスの所有権と停止権限は引き継ぎません。"
,"host.trustedAutoTaskConfirm":"このホストではWorkspace Sandboxを使用できません。\n\n信頼済みホストの自動実行を有効にすると「自動」タスクが作成されますが、Workspace境界はOSレベルで強制されず、Claudex Workhouseサービスユーザーの権限でコマンドが実行されます。有効にしてタスクを作成しますか？","host.trustedAutoTaskRequired":"自動実行を使うには、グローバル設定 → サーバーとWorkerで「信頼済みホストの自動実行」を有効にするか、別の自動化レベルを選択してください。"
,"bulk.cannotDeleteRunningConversation":"実行中の会話は削除できません。","bulk.runningUnavailable":"実行中・選択不可","bulk.scopeAll":"すべてのタブ","bulk.scopeLinked":"リンク済み","bulk.scopeClaude":"Claude","bulk.deleteProviderTitle":"{scope}セッション{count}件を完全削除","bulk.deleteProviderBody":"選択したプロバイダーセッション記録とClaudex Workhouseタスク記録は復元できません。","bulk.deleteConversationTitle":"会話セッション{count}件を完全削除","bulk.deleteConversationBody":"選択したClaudex Workhouse会話記録とリンクされたCodex・Claudeセッションは復元できません。","bulk.deleteConversationAcknowledge":"上記を確認し、会話とリンクされたセッションを完全削除します。","bulk.deleteCollaborationWorkTitle":"共同作業{count}件を完全削除","bulk.deleteCollaborationWorkBody":"選択した共同作業記録とその配下のプロバイダー作業セッションは復元できません。","bulk.deleteCollaborationWorkAcknowledge":"上記を確認し、共同作業とプロバイダー作業セッションを完全削除します。"
,"collaboration.mode.conversationShort":"会話","collaboration.mode.legacyReview":"従来の順次レビュー","collaboration.mode.unknown":"コラボレーション","collaboration.preview.independent":"互いの意見を見ない独立レビュー","collaboration.preview.crossReview":"{depth}クロスレビュー・約{count}回呼び出し","collaboration.depth.deepPrefix":"詳細 ","collaboration.preview.legacyReview":"以前のバージョンで作成された順次レビュー","collaboration.preview.conversation":"会話・{flow}・友人同士・{round}/{max}ラウンド","collaboration.deleteLinkedWarning":"削除時にリンクされたProviderセッションも削除されます","collaboration.linked":"会話リンク"
,"conversation.userDefault":"ユーザー","conversation.userNickname":"ユーザーの呼び名","conversation.userNicknameBody":"モデルが会話内でユーザーを呼ぶ名前です。既定値はユーザーです。","conversation.participants":"参加者","conversation.readOnlyBody":"会話モードの参加者は常に読み取り専用です。下のレビューツールを有効にしてもファイル書き込み権限は付与されません。","conversation.reviewTools":"コード・ファイルレビュー用ツール","conversation.reviewToolsBody":"必要な場合のみ有効にしてください。参加モデルは選択したワークスペースでファイル検索・読み取りとGitのstatus・diff・log確認を行えます。ファイル編集・commit・pushは許可されません。","conversation.flow":"進行","conversation.modelUserCall":"モデルからユーザーを呼ぶ","conversation.modelUserCallPolicy":"自動会話のユーザー呼び出しポリシー","conversation.modelUserCallBody":"不許可では予定された全ターン終了まで早期のユーザー呼び出しを無視します。許可するとラウンド境界でユーザーを呼べます。","conversation.length":"会話の長さ","conversation.lengthBody":"簡潔：1〜2文・感情1回 / 詳細：2〜4文・感情変化時2〜3回","conversation.newTone":"新しい会話のキャラクタートーン","conversation.useGlobalTone":"グローバル設定のまま","conversation.chooseSessionTone":"このセッションで選択","conversation.currentGlobalTone":"現在のグローバル設定：{providers}。同じトーンプリセット定義を使用します。","conversation.maxRounds":"最大ラウンド","conversation.maxRoundsPerModel":"モデルごとの最大ラウンド","conversation.unlimited":"無制限","conversation.unlimitedCostWarning":"使用量と費用が増え続ける場合があります。","conversation.unlimitedLimitBody":"モデルごとに100回の安全上限と全体8時間の制限が適用されます。","conversation.unlimitedAcknowledge":"リスクを理解し、無制限会話を開始します。","conversation.turnCount":"{count}ターン","conversation.followupPlaceholder":"追加リクエスト","conversation.untitled":"無題の会話"
,"create.firstResponder":"最初の応答者","create.finalPrimary":"最終整理の主モデル","create.firstDisplay":"最初に表示するモデル","create.conversationParticipantsBody":"参加者は同じWorkspaceの独立セッションで会話します。","create.reviewParticipantsBody":"ClaudeとCodexが選択した原文をレビューします。フル自動モデルは相互作用の確認に必要な関連Workspaceも調査できます。"
,"review.method":"レビュー方式","review.needsTwoConnected":"クロス・並列レビューには接続済みプロバイダーが2つ以上必要です。","review.participantsBody":"レビューに参加するモデルを2つ以上選択してください。各モデルが独立してレビューした後、互いの結論を相互検証します。","review.independentBody":"選択したモデルが互いの意見を見ずに個別レビューします。","review.crossBody":"最初に独立レビューし、その後互いの指摘を再検証します。","review.depth":"クロスレビューの深さ","review.basic":"基本","review.deep":"詳細","review.basicBody":"独立レビュー1回 + 相互再検証1回","review.deepBody":"独立レビュー1回 + 相互再検証2回","review.finalization":"最終整理","review.primaryTitle":"主モデルが統合整理・修正","review.primaryBody":"合意点と相違点を整理し、検証済みの修正を適用できます。","review.sideBySideTitle":"2つの結論を並べて表示","review.sideBySideBody":"追加モデル呼び出しやファイル変更なしで結論を比較します。","review.rawTitle":"原文を維持","review.rawBody":"別の整理やファイル変更なしですべてのレビュー原文を保存します。","review.applyFixes":"レビュー後に主モデルが検証済みの修正とテストを実行","review.readOnlyFixWarning":"主モデルが読み取り専用のため修正できません。自動・実行前に確認・フル自動のいずれかを選択してください。","review.primaryFixesLast":"最後に主モデルのみ修正します","review.resultsOnly":"レビュー結果のみ作成します","review.executionSummary":"独立・クロス検証中は変更せず、{result}・約{count}回呼び出し","review.fullAutoExternalBody":"フル自動の参加者はsandboxなしで関連Workspaceとパスを調査できます。主モデルは検証済みの相互作用修正に必要な外部パスも変更し、パスと理由を報告します。","review.fullAutoWorkspaceBody":"フル自動の参加者はsandboxなしで関連Workspaceとパスを調査できます。主モデルがフル自動でなければ変更範囲は選択したWorkspaceに限定されます。","review.fullAutoAcknowledge":"Codex/Claudeレビューでsandboxなしにコマンドを実行するフル自動のリスクを確認しました。"
,"permission.fullAutoRiskAcknowledge":"sandboxなしでコマンドを実行するフル自動のリスクを確認しました。","task.copyId":"タスクIDをコピー","task.label":"タスク","task.stopOnlyConfirm":"このタスクのみ停止しますか？","task.waitingOutput":"出力待ち"
,"handoff.received":"このセッションは別のタスクから引き継がれました。","handoff.sourceSession":"元のセッション{id}","handoff.openSource":"元のセッションを開く","handoff.connectedTask":"このタスクは別のセッションとリンクされています。","handoff.workChainBody":"WorkChainで引き継ぎ・レビュー関係を確認できます。","handoff.viewWorkChain":"WorkChainを表示","handoff.workChain":"WorkChain"
,"assist.otherRunningTitle":"これまでの会話スナップショットを相手モデルに一度だけ読み取り専用で依頼","assist.otherTitle":"相手モデルに一度だけ補助意見を依頼","assist.askOpinion":"{name}に意見を聞く","assist.reviewOnce":"{name}補助レビュー1回","assist.opinionOnce":"{name}補助意見1回","assist.opinionDialogTitle":"{name}・Codex補助意見","assist.otherBody":"相手プロバイダーの新しい実セッションを読み取り専用で一度実行します。結果は元のセッションへ自動送信されません。","assist.otherRunningBody":"相手プロバイダーの新しい実セッションを読み取り専用で一度実行し、これまでの会話スナップショットを渡します。結果は元のセッションへ自動送信されません。"
,"common.email":"メール","git.credentialsBody":"Git/GitHub資格情報は各実行ホストに保存されます。入力したトークンは接続時に一度だけ渡され、Claudex Workhouse DBには保存されません。","git.tokenTitle":"Personal Access Tokenで接続","git.tokenBody":"トークンの所有アカウントを先に確認し、このホストのGitHub CLI資格情報ストアへ接続します。","git.tokenConnectedStatus":"トークン接続済み","git.tokenConnectedAccount":"{username}・{protocol}・このホストで使用中","git.noAccessibleRepos":"このトークンで表示できるリポジトリはありません。","git.repoAccessHint":"接続は正常です。アカウントにリポジトリがない場合や、トークンのリポジトリアクセス範囲に含まれていない場合は一覧が空になります。","git.tokenGuideTitle":"トークン発行手順","git.tokenGuideStep1":"下のボタンからGitHubのトークン作成ページを開きます。","git.tokenGuideStep2":"Claudex Workhouseなど分かりやすい名前を付け、有効期限を選択します。","git.tokenGuideStep3":"Classicトークンで<code>repo</code>、<code>read:org</code>、<code>gist</code>のscopeを選択します。","git.tokenGuideStep4":"トークンを生成してすぐにコピーし、下の入力欄へ一度だけ貼り付けます。","git.createClassicToken":"GitHubでトークンを作成","git.tokenOfficialGuide":"公式発行ガイド","git.fineGrainedCaution":"このGitHub CLI保存方式は、上記3つのscopeを持つClassic PATを基準にしています。Fine-grained PATはリソース範囲によりリポジトリ一覧やGit操作が制限される場合があります。必要最短の有効期限を設定し、トークンを他所へ共有しないでください。","git.expectedUsername":"想定GitHubユーザー名","git.usernamePlaceholder":"例：octocat","git.personalAccessToken":"Personal Access Token","git.tokenPlaceholder":"トークンを貼り付け","git.protocol":"Gitプロトコル","git.protocolHttps":"HTTPS","git.protocolSsh":"SSH","git.connectWithToken":"トークンで接続","git.updateToken":"トークンを更新","git.tokenConnecting":"確認・接続中…","git.tokenStorageNote":"トークンは画面、応答、監査ログ、Claudex Workhouse DBに保存されません。GitHub CLIはOS資格情報ストアを使用し、利用できない場合はホストファイルへフォールバックすることがあります。","git.tokenLocalOnly":"リモートホストのトークンは、そのDesktop Workerのローカル設定画面で入力してください。","git.tokenConnected":"GitHubアカウント{username}を接続しました。","git.notInstalled":"未インストール","git.keyCount":"キー{count}個","git.noLoadedKey":"読み込み済みキーなし","error.REQUEST_TIMEOUT":"リクエストがタイムアウトしました。再試行してください。（{seconds}秒）"
,"workspace.viewTabs":"Workspace表示","workspace.viewerLayout":"ビューアー配置","workspace.layoutWindow":"通常ウィンドウ","workspace.layoutColumns":"左右に分割","workspace.layoutRows":"上下に分割","workspace.layoutFullscreen":"全画面","embeddedApp.reload":"再読み込み","embeddedApp.openNewTab":"新しいタブで開く","embeddedApp.loading":"{name}を読み込み中…","embeddedApp.unavailable":"{name}に接続できません","embeddedApp.unavailableBody":"サーバーでアプリが動作しているか確認してから、もう一度お試しください。","embeddedApp.frameTitle":"{name}アプリ画面","workspace.reverseColumns":"セッションとビューアーの左右を入れ替え","workspace.reverseRows":"セッションとビューアーの上下を入れ替え","workspace.expandFileList":"ファイル一覧を展開","workspace.collapseFileList":"ファイル一覧を折りたたむ","workspace.lineWrap":"自動折り返し","workspace.openFile":"ファイルを開く","workspace.filePathUnresolved":"この履歴のファイルパスは安全に解決できません。","workspace.notFound":"ワークスペースが見つかりません。","workspace.relatedSessions":"関連セッション","workspace.sourceSession":"元のセッション","workspace.editorActiveSessions":"このワークスペースで{count}件のセッションが作業中","workspace.editorUnsaved":"未保存","workspace.editorDiscardConfirm":"未保存のファイル変更を破棄しますか？","workspace.editorPathUnavailable":"ファイルパスを確認できません。","workspace.editorConflictTitle":"編集中にファイルが変更されました","workspace.editorConflictBody":"編集開始時、ディスクの最新版、自分の下書きを比較して選択してください。","workspace.editorBase":"編集開始時","workspace.editorLatest":"ディスクの最新版","workspace.editorMine":"自分の下書き","workspace.editorLatestChanged":"最新版の変更行: {count}","workspace.editorMineChanged":"自分の変更行: {count}","workspace.editorUseLatest":"最新版を使用","workspace.editorManualMerge":"手動でマージ","workspace.editorOverwriteMine":"自分の下書きで上書き"
,"quota.retrying":"自動的に再試行します"
,"host.unregisterWorkspace":"登録解除","host.claudexWorkhouseWorkspaceLocked":"Claudex Workhouse Workspace・変更不可"
,"runtime.autoUpdate":"自動更新","runtime.autoUpdateBody":"更新が見つかったら、このランタイムを自動的にインストールします。","runtime.autoUpdateUnavailable":"管理対象の独立インストールでのみ利用できます。","runtime.autoUpdateEnabled":"{name}の自動更新を有効にしました。","runtime.autoUpdateDisabled":"{name}の自動更新を無効にしました。","runtime.toastAvailable":"{name}の新しい更新があります。","runtime.toastAvailableDetail":"バージョン{version}を利用できます。","runtime.toastCompleted":"{name}の自動更新が完了しました！","runtime.toastCompletedDetail":"バージョン{version}を適用しました。","runtime.toastFailed":"{name}の自動更新に失敗しました。","runtime.toastFailedDetail":"{version}の更新をもう一度確認してください。"
,"model.catalogCheckingTitle":"Claudeモデルフィルターを確認中…","model.catalogCheckingBody":"Claude Codeのモデル選択画面からの応答待ちです。応答後に利用可能モデルのフィルターと自動切替を適用します。","model.catalogTransitionTitle":"フィルターによりClaudeモデルを自動変更","model.catalogTransitionBody":"新しいランタイム一覧から以前の選択が除外されたため変更しました：{models}。","model.catalogTransitionFallbackBody":"Claudeモデル選択画面の応答遅延または失敗により、代替一覧で変更しました：{models}。","model.catalogFallbackBody":"Claudeモデル選択画面の応答が遅延または失敗しました。代替モデル一覧で表示・フィルター中です。","model.catalogFallbackFilteredState":"代替一覧・フィルター適用"
,"collaboration.manageParticipants":"会話モデルを管理","collaboration.participantsNow":"現在の会話モデル","collaboration.eject":"退出","collaboration.load":"呼び戻す","collaboration.ejectModel":"{provider}を会話から退出させる","collaboration.loadModel":"{provider}を会話に呼び戻す","collaboration.ejectConfirm":"{provider}を会話から退出させますか？以前の発言とProviderセッションは保持されます。","collaboration.changeParticipantsWhenWaiting":"現在の応答が終わるとモデルを変更できます。"
,"attachment.promptInstruction":"[添付ファイル — 必要に応じてファイルツールで読み取って参照すること]","model.standard":"標準","model.fast":"高速","approval.provider":"プロバイダー","approval.access":"アクセス権","approval.ttl":"残り時間","context.tokens":"{count}トークン","tokens.outputExact":"合計 {count}トークン","tokens.outputEstimated":"合計 約{count}トークン","tokens.outputReasoning":"推論トークン {count}を含む","workspace.viewer":"ビューア","workspace.editor":"エディター","workspace.diff":"差分","workspace.diffRemoved":"削除","workspace.diffAdded":"追加","workspace.editorChangedLines":"変更行: {count}","workspace.editorPosition":"{line}行、{column}列","git.merge":"マージ","git.rebase":"リベース","git.clean":"変更なし","git.githubCli":"GitHub CLI","git.credentialHelper":"資格情報ヘルパー","git.sshAgent":"SSHエージェント","session.source.direct":"直接実行","session.ownership.externalCx":"外部cx","session.ownership.externalCodex":"外部Codex","chain.relation.resume":"再開","chain.relation.handoff":"引き継ぎ","chain.relation.review":"レビュー","chain.relation.review-return":"レビュー後に返却","execution.compatibility":"互換実行","status.connecting":"接続中…","status.degraded":"性能低下","status.unknown":"不明","collaboration.draft":"下書き","collaboration.starting":"開始中","collaboration.waiting-user":"ユーザー応答待ち","collaboration.waiting-approval":"承認待ち","collaboration.failed":"失敗","collaboration.cancel-requested":"キャンセル要求済み","collaboration.cancelled":"キャンセル済み","collaboration.stop-unconfirmed":"停止未確認","collaboration.archived":"アーカイブ済み","collaboration.queued":"キュー待ち","collaboration.timed-out":"タイムアウト","task.status.draft":"下書き","task.status.cancel-requested":"キャンセル要求済み","task.status.stop-unconfirmed":"停止未確認","task.status.waiting-approval":"承認待ち","task.status.waiting-user":"ユーザー応答待ち","assist.defaultActivePrompt":"進行中の{provider}セッションの現在のスナップショットを読み取り専用でレビューしてください。\n\n{content}","assist.defaultCompletedPrompt":"{provider}のタスク結果を読み取り専用でレビューしてください。\n\n{content}","assist.sessionTitle":"{title}・補助レビュー"
,"build.running":"ビルド中","build.completed":"ビルド完了","build.failed":"ビルド失敗","build.logs":"ビルドログ","build.exitCode":"終了コード {code}","build.lessThanSecond":"1秒未満","build.seconds":"{count}秒","build.minutes":"{count}分 {seconds}秒","build.phase.preparing":"ビルド準備","build.phase.typeChecking":"型チェック","build.phase.compiling":"コンパイル","build.phase.bundling":"バンドル生成","build.phase.packaging":"パッケージング","build.phase.finalizing":"最終処理"
,"settings.infrastructure":"サーバーとWorker"
,"workspace.managementBody":"プロジェクト、Workspace Root、登録パス、ローカル・リモートの作業場所を管理します。","workspace.executionLocation":"実行場所"
,"infrastructure.title":"サーバーと実行デバイス","infrastructure.body":"サーバー情報、Worker接続、診断、対応するインストールプランを管理します。","infrastructure.mainServer":"メインサーバー","infrastructure.role.mainServer":"メインサーバー","infrastructure.role.worker":"Worker"
,"infrastructure.connection.online":"オンライン","infrastructure.connection.offline":"オフライン","infrastructure.connection.connecting":"接続中","infrastructure.connection.unknown":"接続状態不明","infrastructure.connection.disabled":"無効"
,"infrastructure.health.healthy":"正常","infrastructure.health.warning":"注意","infrastructure.health.failed":"失敗","infrastructure.health.unknown":"状態不明"
,"infrastructure.check.passed":"合格","infrastructure.check.warning":"注意","infrastructure.check.failed":"失敗","infrastructure.check.skipped":"スキップ"
,"infrastructure.healthCheck.server.process":"Claudexサーバープロセス","infrastructure.healthCheck.server.http-health":"HTTP health endpoint","infrastructure.healthCheck.database.ping":"SQLiteアクセス","infrastructure.healthCheck.database.quick-check":"SQLite quick_check","infrastructure.healthCheck.database.worker":"SQLite Worker","infrastructure.healthCheck.storage.data-writable":"データディレクトリ書き込み","infrastructure.healthCheck.storage.spool-writable":"NDJSON spool書き込み","infrastructure.healthCheck.storage.free":"空き容量","infrastructure.healthCheck.server.version":"現在のバージョン","infrastructure.healthCheck.server.install-method":"インストール方式","infrastructure.healthCheck.server.internal-url":"内部URL","infrastructure.healthCheck.server.external-url":"外部URL","infrastructure.healthCheck.server.external-connectivity":"外部HTTP health endpoint","infrastructure.healthCheck.server.external-sse":"外部SSEトランスポート","infrastructure.healthCheck.server.external-websocket":"外部Worker WebSocket endpoint","infrastructure.healthCheck.transport.sse":"内部SSEトランスポート","infrastructure.healthCheck.transport.websocket":"内部Worker WebSocket endpoint","infrastructure.healthCheck.server.owner-claim":"サーバー管理者登録","infrastructure.healthCheck.worker.local":"ローカルWorkerロール","infrastructure.healthCheck.workspace.access":"Workspaceアクセス","infrastructure.healthCheck.worker.connection":"Worker接続","infrastructure.healthCheck.worker.protocol":"Worker protocol version","infrastructure.healthCheck.worker.version":"Workerバージョン","infrastructure.healthCheck.worker.platform":"OSとアーキテクチャ","infrastructure.healthCheck.runtime.claude":"Claude Code実行ファイル","infrastructure.healthCheck.runtime.codex":"Codex実行ファイル","infrastructure.healthCheck.provider.claude.auth":"Claude認証","infrastructure.healthCheck.provider.codex.auth":"Codex認証","infrastructure.healthCheck.tool.git":"Git","infrastructure.healthCheck.tool.github-cli":"GitHub CLI","infrastructure.healthCheck.worker.spool":"Worker event spool","infrastructure.healthCheck.worker.storage.free":"Workerの空き容量","infrastructure.healthCheck.worker.recent-tasks":"最近のタスク失敗","infrastructure.healthCheck.worker.execution-ready":"実行可能状態"
,"infrastructure.checkSummary.passed":"この検査は正常に完了しました。","infrastructure.checkSummary.warning":"確認が必要です。詳細と推奨アクションを確認してください。","infrastructure.checkSummary.failed":"検査に失敗しました。詳細と推奨アクションを確認してください。","infrastructure.checkSummary.skipped":"対象外、または検査を実行できませんでした。"
,"infrastructure.remediation.retry":"再確認","infrastructure.remediation.restart-service":"サービスを再起動","infrastructure.remediation.rediscover-binary":"実行ファイルを再検索","infrastructure.remediation.open-settings":"設定を開く","infrastructure.remediation.documentation":"ヘルプを開く"
,"infrastructure.operatingSystem":"OS","infrastructure.architecture":"アーキテクチャ","infrastructure.architecture.x64":"x64","infrastructure.architecture.arm64":"arm64","infrastructure.appVersion":"アプリバージョン","infrastructure.installMethod":"インストール方式","infrastructure.internalAddress":"内部アドレス","infrastructure.externalAddress":"外部アドレス","infrastructure.notConfigured":"未設定","infrastructure.serverUnavailable":"メインサーバー情報を取得できません。"
,"infrastructure.executionDevices":"実行デバイス","infrastructure.executionDevicesBody":"各ホストの接続状態と健康状態を分けて表示します。","infrastructure.noExecutionDevices":"実行デバイスが登録されていません。","infrastructure.addDevice":"デバイスを追加","infrastructure.connectWorker":"実行Workerを接続","infrastructure.connectWorkerBody":"WindowsまたはLinux Worker用の一度限りのコードを生成します。","infrastructure.installServer":"新しいメインサーバーをインストール","infrastructure.installServerBody":"NASまたはLinux用の検証済みDocker Composeプランを生成します。このサーバーが新しいサーバーを遠隔操作することはありません。","infrastructure.workerPlatform":"Workerプラットフォーム","infrastructure.platform.windows":"Windows","infrastructure.platform.linux":"Linux","infrastructure.windowsWorkerBody":"現在のユーザーで動作するportable Workerをダウンロードし、一度限りのコードで接続します。","infrastructure.linuxWorkerBody":"現在のユーザーとしてportable Workerを実行します。root権限は不要です。","infrastructure.createPairing":"10分間有効なペアリングコードを生成","infrastructure.workerCommand":"Worker接続コマンド","infrastructure.linuxCommand":"Linux Workerコマンド"
,"infrastructure.platform":"プラットフォーム","infrastructure.platform.synology":"Synology DSM","infrastructure.platform.qnap":"QNAP","infrastructure.platform.docker-nas":"Docker NAS","infrastructure.dataPath":"データ保存先","infrastructure.publicAccess":"外部アクセス","infrastructure.publicAccess.local":"ローカルネットワークのみ","infrastructure.publicAccess.cloudflare":"既存のCloudflare Tunnel","infrastructure.publicAccess.tailscale":"既存のTailscale","infrastructure.publicAccess.custom":"独自ドメインまたはリバースプロキシ","infrastructure.localWorkerRole":"このサーバーをWorkerとしても使用","infrastructure.localWorkerRoleBody":"Workspace権限を変更せず、NASまたはLinuxホストでProvider runtimeを実行できます。","infrastructure.advanced":"詳細設定","infrastructure.port":"内部ポート","infrastructure.autoDetect":"自動検出","infrastructure.generatePlan":"インストールプランを生成","infrastructure.generatingPlan":"プラン生成中…","infrastructure.planReady":"インストールプランの準備完了","infrastructure.generatedFiles":"生成ファイル","infrastructure.installCommand":"一度だけ実行するインストールコマンド","infrastructure.downloadBundle":"インストールバンドルをダウンロード","infrastructure.imageDigest":"イメージdigest","infrastructure.artifactDigest":"artifact digest","infrastructure.manifestSignature":"manifest署名","infrastructure.noRemoteAdmin":"Docker socket、SSHパスワード、管理者パスワードは不要です。","infrastructure.releaseMetadataRequired":"公式の署名済みリリースメタデータがこのサーバーに設定されていません。インストールバンドルを生成する前にリリースmanifestを設定してください。"
,"infrastructure.runDiagnostics":"診断を実行","infrastructure.diagnosing":"診断中…","infrastructure.diagnosticResults":"診断結果","infrastructure.noDiagnosticChecks":"診断結果に検査項目がありません。","infrastructure.lastDiagnostic":"最終診断","infrastructure.downloadFile":"{name}をダウンロード","infrastructure.sha256":"SHA-256","infrastructure.signingFingerprint":"署名鍵fingerprint","infrastructure.downloadSupportBundle":"安全な診断バンドルをダウンロード","infrastructure.supportBundlePreparing":"安全な診断バンドルを準備中…","infrastructure.supportBundleReady":"資格情報、アカウント識別子、絶対パスを除外した安全な診断バンドルをダウンロードしました。","infrastructure.supportBundleInvalid":"サーバーから無効な診断バンドルが返されました。"
,"infrastructure.targetServerOrigin":"対象サーバーのアクセス先","infrastructure.targetServerOriginPlaceholder":"http://192.168.0.10:8787","infrastructure.serverOriginHelp.local-only":"管理者登録に使用するスマートフォンやブラウザーから到達できるLANアドレスと選択したポートを入力してください。","infrastructure.serverOriginHelp.cloudflare-existing":"既存のCloudflare TunnelのHTTPS公開originを入力してください。","infrastructure.serverOriginHelp.tailscale-existing":"到達可能なHTTPSのTailscale MagicDNS、.ts.net、またはtailnet IPのoriginを入力してください。","infrastructure.serverOriginHelp.custom-reverse-proxy":"ドメインまたはリバースプロキシから新しいサーバーへ接続済みのHTTPS originを入力してください。","infrastructure.serverOriginRequired":"新しいサーバーの管理者登録ページを開くアドレスを入力してください。","infrastructure.serverOriginInvalid":"資格情報、パス、query、fragmentを含まないHTTP(S) originを1つ入力してください。","infrastructure.serverOriginReachable":"loopbackまたはwildcardアドレスには、管理者登録に使用するデバイスから到達できません。","infrastructure.serverOriginHttps":"この外部アクセス方式にはHTTPSの対象アドレスが必要です。","infrastructure.serverOriginPrivateHttp":"通常のHTTPはプライベートLANのhostnameまたはアドレスでのみ使用できます。"
,"ownerClaim.title":"このWorkhouseの管理者設定","ownerClaim.body":"管理に使用するデバイスを登録します。この操作は最初の一度だけ必要です。","ownerClaim.localBody":"別のデバイスで管理する場合は、QRコードまたは接続先を使用してください。","ownerClaim.thisDeviceTitle":"このPCで続ける","ownerClaim.thisDeviceBody":"現在のブラウザーを管理者として登録し、初期設定を続けます。","ownerClaim.continueThisDevice":"このPCを管理者として登録して続ける","ownerClaim.otherDeviceTitle":"別のデバイスで管理する","ownerClaim.otherDeviceBody":"管理に使用するスマートフォンまたは別のPCでQRコードをスキャンするか、下の接続先を開いてください。","ownerClaim.technicalDetails":"サーバー確認情報","ownerClaim.scanning":"管理者設定を確認中…","ownerClaim.expiresIn":"登録リンクの有効時間 {time}","ownerClaim.fingerprint":"サーバー確認コード","ownerClaim.copyLink":"接続先をコピー","ownerClaim.renew":"新しい登録リンクを作成","ownerClaim.renewing":"新しい登録リンクを作成中…","ownerClaim.completing":"管理者として登録中…","ownerClaim.complete":"管理者設定が完了しました","ownerClaim.expired":"登録時間が終了しました。新しい登録リンクを作成してください。","ownerClaim.mismatch":"サーバー確認コードが登録情報と一致しません。","ownerClaim.invalidLink":"管理者登録の接続先が無効か、必要な情報が不足しています。","ownerClaim.localOnly":"サーバーをインストールしたPCでWorkhouseを開き、管理者設定を開始してください。","ownerClaim.ready":"Claudex Workhouseの準備ができました"
,"infrastructure.temp.title":"一時ストレージ","infrastructure.temp.body":"このWorkhouseサービスアカウントが所有する一時ファイルを確認し、安全に削除します。","infrastructure.temp.used":"使用中","infrastructure.temp.serviceOwned":"サービス所有","infrastructure.temp.safeToDelete":"削除可能","infrastructure.temp.free":"空き容量","infrastructure.temp.usage":"一時ファイルシステム使用量","infrastructure.temp.deleteSelected":"選択項目を削除（{count}）","infrastructure.temp.emptySafe":"安全にtmpを空にする","infrastructure.temp.deleting":"削除中…","infrastructure.temp.safety":"サービスアカウント所有の通常ファイルとディレクトリだけを削除できます。使用中、最近変更、別ファイルシステム、特殊ファイル、他ユーザー所有の項目は保護されます。","infrastructure.temp.select":"{name}を選択","infrastructure.temp.kind.file":"ファイル","infrastructure.temp.kind.directory":"ディレクトリ","infrastructure.temp.kind.other":"特殊ファイル","infrastructure.temp.deletable":"削除可能","infrastructure.temp.blocked.different-owner":"他の所有者","infrastructure.temp.blocked.special-file":"特殊ファイル","infrastructure.temp.blocked.recent":"最近変更済み","infrastructure.temp.blocked.open":"使用中","infrastructure.temp.blocked.cross-device":"マウント済みストレージ","infrastructure.temp.blocked.scan-limit":"項目数超過","infrastructure.temp.blocked.protected":"保護済み","infrastructure.temp.noLinkedSession":"一致するセッション記録なし","infrastructure.temp.empty":"一時項目はありません。","infrastructure.temp.linkageNote":"関連セッションはローカルタスク記録{count}件と最近のイベントから照合した参考情報であり、ファイル所有権を示すものではありません。","infrastructure.temp.scanning":"一時ストレージを確認中…","infrastructure.temp.deleteConfirm":"一時項目{count}件（{size}）を削除しますか？この操作は元に戻せません。","infrastructure.temp.deleted":"{count}件を削除し、{size}を解放しました。","infrastructure.temp.deletedPartial":"{count}件を削除し、{size}を解放しましたが、{failed}件は削除できませんでした。"
,"infrastructure.temp.managedPath":"管理パス","infrastructure.temp.managedPaths":"管理中のランタイムパス","infrastructure.temp.rootCount":"ランタイムパス {count}件","infrastructure.temp.protected":"保護済み","infrastructure.temp.workhouseRuntime":"Workhouseランタイム","infrastructure.temp.workspaceRuntime":"ワークスペースランタイム","infrastructure.temp.automaticPolicy":"完了タスクは{taskRetention}、その他の一時ファイルは{retention}保持 · {interval}ごとに整理 · 最大{max}","infrastructure.temp.scan":"一時ストレージを検査","infrastructure.temp.rescan":"再検査","infrastructure.temp.notScanned":"まだ検査されていません。一時セッションファイルを確認する必要があるときだけ検査を開始してください。","infrastructure.temp.stale":"これはキャッシュされた結果です。現在の容量を基準に操作する前に再検査してください。","infrastructure.temp.safetyRecognized":"登録済みのローカルワークスペースに接続されたプロセスが宣言した専用ランタイムパスのみ管理します。使用中、最近変更、マウント、特殊ファイル、他ユーザーの項目は保護し、システム共有TMPでは識別済み成果物のみ削除できます。","infrastructure.temp.blocked.unrecognized":"セッション成果物として未識別","infrastructure.temp.deleteAllRecognized":"削除可能なセッション成果物をすべて削除"
,"vscode.contextTitle":"VS Codeコンテキスト","vscode.contextSummary":"選択{selection}文字 · 診断{diagnostics}件","vscode.workspaceNotFound":"VS Code WorkspaceがWorkhouseに登録されていません: {path}"
,"preset.syncConflict":"この端末とサーバーのプリセットが異なります。","preset.syncConflictBody":"サーバー {server}件・この端末 {local}件・マージ後 {merged}件","preset.mergeDropped":"上限のため{count}件はマージから除外されます。","preset.mergeDeleted":"前回同期後に削除された{count}件はマージから除外されます。","preset.mergeDropConfirm":"プリセット上限のため{count}件が除外されます。続行しますか？","preset.limitReached":"カスタムプリセットは最大{count}件まで保存できます。","preset.promptTooLong":"プリセットの依頼文は最大{count}文字まで保存できます。","preset.syncRetryLater":"直前の同期に失敗しました。しばらくして再試行します。","preset.serverRecovered":"破損したサーバープリセットから有効な項目だけを復旧しました。","preset.useServer":"サーバー値を使用","preset.mergeSave":"マージして保存","preset.title":"依頼プリセット","rev3Composer.attachMenu":"添付メニュー","rev3Composer.attachFile":"ファイル・スクリーンショットを添付","rev3Composer.attachCloud":"クラウドから取り込む","polishCreate.disconnectedPrompt":"プロバイダーを接続すると依頼を入力できます…","preset.saveCurrent":"プリセットを保存","preset.namePrompt":"プリセット名","preset.delete":"{name}を削除","recommend.title":"推奨設定","recommend.code":"コード変更の依頼","recommend.review":"独立検証の依頼","recommend.explanation":"説明・文書タスク","recommend.default":"一般タスク","recommend.apply":"適用"
,"managedSchedule.list":"予約された委任タスク","managedSchedule.startAt":"開始予定","managedSchedule.requestedBy":"依頼元","managedSchedule.startNow":"今すぐ開始","managedSchedule.cancel":"予約を取り消す","managedSchedule.retry":"再試行","managedSchedule.dismiss":"消去","managedSchedule.startNowConfirm":"この予約された委任タスクを今すぐ開始しますか？","managedSchedule.cancelConfirm":"この予約を取り消しますか？タスクは実行されません。","managedSchedule.status.scheduled":"予約済み","managedSchedule.status.starting":"開始中","managedSchedule.status.failed":"開始失敗","quotaReservation.list":"クォータ回復待ちタスク","quotaReservation.retry":"もう一度待つ","quotaReservation.startNow":"今すぐ開始","quotaReservation.afterReset":"クォータリセット後に開始","quotaReservation.cancel":"予約をキャンセル","quotaReservation.currentUsage":"現在の使用率","quotaReservation.startNowConfirm":"予約タスクを今すぐ開始しますか？現在の有料クレジット規則は引き続き適用されます。","quotaReservation.nextCheck":"確認予定","quotaReservation.lastCheck":"最終クォータ確認","quotaReservation.status.waiting-quota":"クォータ待ち","quotaReservation.status.claiming":"取得中","quotaReservation.status.starting":"開始中","quotaReservation.status.started":"開始済み","quotaReservation.status.cancelled":"キャンセル済み","quotaReservation.status.failed":"失敗"
,"quick.title":"クイックタスク","quick.advanced":"詳細設定","quick.run":"すぐ開始"
,"session.controls":"タスクメニュー","session.expandControls":"タスク操作を表示","session.collapseControls":"タスク操作を閉じる"
,"outcome.title":"結果サマリー","outcome.completed":"完了サマリー","outcome.failed":"停止した理由","outcome.aiSummary":"AI要約・モデルの自己報告","outcome.files":"変更ファイル","outcome.images":"生成・変更された画像","outcome.openImage":"画像を開く: {file}","outcome.tests":"検証結果","outcome.noFiles":"ファイル変更の記録はありません。","outcome.noTests":"テスト・ビルド実行の記録はありません。","outcome.check.passed":"成功を確認済み","outcome.check.failed":"失敗を確認済み","outcome.check.running":"実行中","outcome.check.unverified":"完了・成功は未確認","outcome.show":"結果サマリーを表示","outcome.hide":"結果サマリーを隠す","outcome.viewDetails":"すべての結果を見る","outcome.hideDetails":"結果を閉じる","outcome.badgeCompleted":"完了","outcome.badgeSummary":"結果サマリー","outcome.badgeFailed":"失敗"
,"display.userInputNotifications":"ユーザー回答通知","display.userInputNotificationsBody":"エージェントが質問し、回答を待っているときに通知します"
,"conclusion.title":"会話結論Markdown","conclusion.body":"最初の話者が下書きし、次の話者が照合・修正します。","conclusion.twoProviders":"レビュー済み結論には2つのProviderが必要です。","conclusion.create":"Markdownを作成","conclusion.creating":"下書き・修正中…","conclusion.ready":"作成済み: {path}","conclusion.confirm":"{path}に新しいファイルを作成しますか？既存ファイルは上書きしません。","conclusion.view":"ビューアーで開く","conclusion.download":"ダウンロード","conclusion.delete":"ファイルを削除","conclusion.deleting":"削除中…","conclusion.deleteConfirm":"{path}を削除しますか？Workspaceから削除され、Workhouseからは復元できません。","conclusion.manage":"結論文書 {count}件","conclusion.managerTitle":"生成済み結論文書","conclusion.managerCount":"{count}件を管理中","conclusion.managerEmpty":"管理中の結論文書はありません。","conclusion.managerSource":"会話 {id}・{status}","conclusion.deleteManagedConfirm":"‘{title}’で生成した{path}を削除しますか？Workspaceから削除され、Workhouseからは復元できません。","conclusion.requestAtCreation":"終了後に結論Markdownを残す","conclusion.path":"結論ファイルの相対パス","conclusion.pathPlaceholder":"docs/conversation-conclusion.md","conclusion.creationBody":"会話終了後、別途確認して既存ファイルを上書きせず新規作成します。"
,"htmlPreview.source":"ソース",
"htmlPreview.preview":"プレビュー",
"htmlPreview.controls":"HTMLプレビュー操作",
"htmlPreview.run":"そのまま表示",
"htmlPreview.safe":"安全ブラウザー",
"htmlPreview.imagesOn":"外部リソース オン",
"htmlPreview.imagesOff":"外部リソース オフ",
"htmlPreview.desktop":"デスクトップ",
"htmlPreview.mobile":"モバイル360px",
"htmlPreview.light":"明るいキャンバス",
"htmlPreview.dark":"暗いキャンバス",
"htmlPreview.openNewWindow":"新しいウィンドウで開く",
"htmlPreview.reload":"再読み込み",
"htmlPreview.loading":"HTMLを読み込み中…",
"htmlPreview.processing":"隔離プレビューを作成中…",
"htmlPreview.diagnostics":"互換性の変更",
"htmlPreview.summary":"タグ {tags}・属性 {attributes}・CSS {css}・リソース {resources}",
"htmlPreview.noChanges":"互換性の変更は検出されませんでした。",
"htmlPreview.externalWarning":"ページが外部HTTPSサーバーの画像・フォント・スクリプトを読み込み、そのサーバーにIPアドレスが送信される場合があります。",
"htmlPreview.sensitiveConfirm":"機密性のあるHTMLを隔離プレビューで開きますか？",
"htmlPreview.iframeTitle":"{name}・{mode}プレビュー"
,"recovery.title":"中断したタスクを再開","recovery.body":"Worker消失が確認された既存セッションを同じWorkspaceで再開できます。","recovery.action":"続きから実行","recovery.confirmTitle":"タスク再開の確認","recovery.prompt":"再開リクエスト","recovery.noFallback":"公式Provider resumeが失敗しても新規セッションへ自動的に置き換えません。","recovery.permissionDowngraded":"現在のホスト機能により権限が{from}から{to}へ下がります。","recovery.confirm":"確認して再開","recovery.starting":"再開中…","recovery.inProgress":"復旧リクエストを処理中です。","recovery.failed":"以前のProvider起動を確認できないため復旧を停止しました。再試行前にProviderを確認してください。","recovery.threadAdvanced":"このthreadには新しいタスクがあるため、以前の中断地点は再開できません。","recovery.hostUnavailable":"元の実行ホストを利用できません。","recovery.workspaceUnavailable":"元のWorkspace境界を確認できません。","recovery.permissionUnavailable":"このホストでは元の権限を安全に復元できません。"
,"error.RATE_LIMITED":"リクエストが多いため一時停止しました。{seconds}秒後にもう一度お試しください。","error.RATE_LIMITED_SOON":"リクエストが多いため一時停止しました。しばらくしてからもう一度お試しください。","error.TRANSIENT_GATEWAY":"サーバー接続が一時的に不安定で、自動再試行後も応答しませんでした。","error.INVALID_API_RESPONSE":"サーバーから正しい応答を受信できませんでした。しばらくしてから再試行してください。","error.RUNTIME_INSTALL_FAILED":"プロバイダーランタイムのインストールに失敗しました: {detail}"
,"historySearch.codexFallback":"Codex公式検索の接続が準備されていないため、キャッシュ済みタイトルとWorkhouseタスク結果を表示します。","historySearch.timing":"応答 {response}ms・サーバー検索 {server}ms","historySearch.placeholder":"タイトル・リクエスト・結果・エラーからタスクを検索","historySearch.title":"全履歴検索","historySearch.provider":"Provider","historySearch.status":"状態","historySearch.from":"開始日","historySearch.to":"終了日","historySearch.searching":"保存履歴を検索中…","historySearch.empty":"一致する保存タスクはありません。","historySearch.rangeEmpty":"現在の検索範囲には一致がありません。より古い履歴を続けて検索できます。","historySearch.continue":"古い履歴を検索","historySearch.more":"さらに表示","historySearch.source.workhouse":"Workhouse タスク","historySearch.source.codex":"キャッシュ済みCodexセッション","historySearch.field.title":"タイトル","historySearch.field.prompt":"ユーザー要求","historySearch.field.result":"最終結果","historySearch.field.error":"エラー","historySearch.field.provider":"Provider 検索結果"
,"pr.title":"Pull Requestを作成","pr.action":"PRを作成","pr.loading":"GitHubと現在のbranchを確認中…","pr.branchState":"現在 {branch} → base {base}","pr.pushState":"upstream {upstream}・ahead {ahead}・behind {behind}","pr.none":"なし","pr.dirtyWarning":"未コミットの変更はPRに含まれません。","pr.pushRequired":"現在のbranchをupstreamへ先にpushしてください。","pr.prTitle":"タイトル","pr.base":"Base branch","pr.body":"本文","pr.draft":"Draft PRとして作成","pr.confirmCreate":"今すぐGitHubにPRを作成します。","pr.create":"PR作成","pr.open":"PRを開く"
,"tokens.answerExact":"回答 {count}","tokens.answerEstimated":"回答 約{count}","tokens.turnDetails":"今回のターン","tokens.billable":"実消費","tokens.output":"出力","tokens.approximate":"約{count}","tokens.inputPart":"入力 {count}","tokens.outputPart":"出力 {count}","tokens.reasoningPart":"推論 {count}","tokens.cacheReuse":"キャッシュ {count} 再利用","tokens.cacheReuseSaved":"キャッシュ {count} 再利用・{percent}% 削減","tokens.cacheWritePart":"キャッシュ書込 {count}","tokens.requestCount":"内部リクエスト {count}回","tokens.totalProcessed":"総処理量 {count}","tokens.totalProcessedInline":"合計 {count}","tokens.processedUnavailable":"入力・キャッシュトークンはプロバイダーから提供されていません。"
,"conversation.sceneCount":"感情シーン {count}件","conversation.turnDetails":"ターン詳細","conversation.turnAutoCollapse":"会話ターンの自動折りたたみ","conversation.turnCollapseOff":"使用しない","conversation.turnCollapseMobile":"モバイルのみ","conversation.turnCollapsePrevious":"完了した以前のターン","conversation.flowAutomatic":"自動進行","conversation.flowGuided":"手動進行","conversation.handoffAria":"会話が{provider}に渡されました。","conversation.progressControls":"会話進行コントロール","conversation.finishConversation":"会話を終了","conversation.intervene":"直接介入","conversation.directInterventionPlaceholder":"会話に直接介入する内容を入力してください…","session.providerSession":"Providerセッション","session.capability":"機能","workspace.copyId":"Workspace IDをコピー","common.createdAt":"作成時刻","common.error":"エラー"
,"conversation.currentGlobalPreset":"現在のグローバルプリセット","conversation.sessionTonePreset":"このセッションのプリセット"
,"settings.about":"情報とライセンス","about.title":"情報とライセンス","about.loadFailed":"法的通知情報を読み込めませんでした。","about.copyright":"Copyright © {year} {holder}","about.license":"ライセンス","about.licenseSummary":"Claudex Workhouse は {license} でライセンスされています。","about.localizedLicenseGuide":"日本語ライセンス案内","about.originalProject":"元のプロジェクト","about.originalRepository":"公式リポジトリ","about.distributionStatus":"配布状態","about.distributor":"変更者・配布者","about.version":"ビルドバージョン","about.commit":"Commit","about.sourceThisVersion":"このバージョンのソースコード","about.modifiedNotice":"公式Claudex Workhouseリリースではない、変更版または非公式配布です。","about.status.official":"公式","about.status.modified":"変更版","about.status.unofficial":"非公式"
,"avatar.line.thinking":"うーん…考え中です","avatar.status.thinking":"考え中."
,"avatar.line.thinking_2":"何か思いつきそう…","avatar.status.thinking_2":"考え中.."
,"avatar.line.thinking_3":"うーん…これは悩みますね","avatar.status.thinking_3":"考え中..."
,"avatar.line.coding":"コードを修正中です","avatar.status.coding":"コーディング中."
,"avatar.line.coding_2":"せっせと書いています…!","avatar.status.coding_2":"コーディング中.."
,"avatar.line.coding_3":"修正内容を再確認中です","avatar.status.coding_3":"コーディング中..."
,"avatar.line.building":"コマンドを実行中です","avatar.status.building":"実行中."
,"avatar.line.building_2":"結果を待っています…","avatar.status.building_2":"実行中.."
,"avatar.line.building_3":"出力を確認しています","avatar.status.building_3":"実行中..."
,"avatar.line.reading":"じっくり読んでいます","avatar.status.reading":"読み込み中."
,"avatar.line.reading_2":"資料を見ています","avatar.status.reading_2":"読み込み中.."
,"avatar.line.reading_3":"関連する内容を確認中です","avatar.status.reading_3":"読み込み中..."
,"avatar.line.searching":"どこにあるかな…?","avatar.status.searching":"調査中."
,"avatar.line.searching_2":"関連する場所を探しています","avatar.status.searching_2":"調査中.."
,"avatar.line.searching_3":"もう少し確認してみますね","avatar.status.searching_3":"調査中..."
,"avatar.line.happy":"できました","avatar.status.happy":"完了!"
,"avatar.line.proud":"やりました!","avatar.status.proud":"完了!"
,"avatar.line.disappointed":"残念です…","avatar.status.disappointed":"失敗"
,"avatar.line.neutral":"","avatar.status.neutral":""
,"avatar.match.neutral":"のんびりしています。","avatar.match.happy":"いい気分です!","avatar.match.embarrassed":"恥ずかしいです…"
,"avatar.match.sad":"少し悲しいです…","avatar.match.angry":"むー!","avatar.match.surprised":"えっ!","avatar.match.love":"ぎゅー〜 💕"
,"avatar.match.smug":"ふふん、なかなかでしょう?","avatar.match.confused":"あれ…?","avatar.match.crying":"うぇーん","avatar.match.excited":"わあ〜! 🎉"
,"avatar.match.proud":"やりました!","avatar.match.scared":"怖いです…","avatar.match.sleepy":"すやすや…","avatar.match.thinking":"うーん…考え中です。"
,"avatar.match.thinking_2":"何か思いつきそう…","avatar.match.thinking_3":"うーん…これは悩みますね。"
,"avatar.match.tired":"少し疲れました…","avatar.match.dead":"魂が抜けました…","avatar.match.disappointed":"残念です…"
,"avatar.match.disgusted":"うう…いやです。","avatar.match.facepalm":"やれやれ…","avatar.match.laughing":"あはは!","avatar.match.nervous":"どきどき…"
,"avatar.match.pout":"ふんっ!","avatar.match.speechless":"言葉を失いました…","avatar.match.wink":"ウィンク〜 😉","avatar.match.chu":"ちゅっ〜 💕","avatar.match.gift":"プレゼントです〜 🎁"
,"avatar.match.coding":"コードを修正中です。","avatar.match.coding_2":"せっせと書いています…!","avatar.match.coding_3":"修正内容を再確認中です。"
,"avatar.match.building":"コマンドを実行中です。","avatar.match.building_2":"結果を待っています…","avatar.match.building_3":"出力を確認しています。"
,"avatar.match.execute":"実行しますね!","avatar.match.reading":"じっくり読んでいます。","avatar.match.reading_2":"資料を見ています。"
,"avatar.match.reading_3":"関連する内容を確認中です。","avatar.match.searching":"どこにあるかな…?","avatar.match.searching_2":"関連する場所を探しています。"
,"avatar.match.searching_3":"もう少し確認してみますね。"
,"session.effort.default":"デフォルト (CLI 設定)"
,"preset.builtin.fix.label":"バグ修正"
,"preset.builtin.fix.prompt":"原因を再現し、根本原因を修正したうえで関連するテストを実行してください。"
,"preset.builtin.review.label":"レビュー"
,"preset.builtin.review.prompt":"現在の変更を読み取り専用でレビューし、深刻度の高い順に問題と根拠をまとめてください。"
,"preset.builtin.test.label":"テスト実行"
,"preset.builtin.test.prompt":"関連するテストを実行し、失敗の原因を分析してください。依頼されていないコードは変更しないでください。"
,"task.outcome.noSummary":"最終結果の説明がありません。"
,"task.failure.timeout.reason":"タスクが制限時間を超えました。","task.failure.timeout.action":"範囲を狭めて同じセッションで再試行してください。"
,"task.failure.auth.reason":"プロバイダーの認証が必要か、有効期限が切れています。","task.failure.auth.action":"プロバイダー接続を更新してから元のタスクを再試行してください。"
,"task.failure.hostOffline.reason":"実行ホストとの接続が切れました。","task.failure.hostOffline.action":"ホスト接続を確認してから同じセッションを再開してください。"
,"task.failure.outputUnavailable.reason":"プロバイダーの実行は終わりましたが、最終出力を確認できませんでした。","task.failure.outputUnavailable.action":"プロバイダーのセッションを確認するか、最後のリクエストを送り直してください。"
,"task.failure.unknown.reason":"タスクが完了しませんでした。","task.failure.unknown.action":"エラーの詳細を確認してから、同じセッションでフォローアップを送ってください。"
,"infrastructure.summary.storage.unreported":"空き容量が報告されませんでした。"
,"infrastructure.summary.storage.critical":"タスクとデータベースを安全に運用するための空き容量が足りません。"
,"infrastructure.summary.storage.criticalSqlite":"タスクとSQLiteを安全に運用するための空き容量が足りません。"
,"infrastructure.summary.storage.low":"空き容量が推奨値を下回っています。"
,"infrastructure.summary.storage.ok":"十分な空き容量があります。"
,"infrastructure.summary.storage.unknown":"空き容量を確認できませんでした。"
,"infrastructure.summary.auth.connected":"{provider}の認証が接続されています。"
,"infrastructure.summary.auth.required":"{provider}の認証が必要です。"
,"infrastructure.summary.auth.runtimeUnavailable":"プロバイダーの実行環境が利用できないため、認証を確認できませんでした。"
,"infrastructure.summary.auth.unknown":"プロバイダーの認証状態を確認できませんでした。"
,"infrastructure.summary.server.notHealthy":"サーバープロセスが正常な状態を報告しませんでした。"
,"infrastructure.summary.server.running":"サーバープロセスが実行中です。"
,"infrastructure.summary.server.unknown":"サーバープロセスの状態を確認できませんでした。"
,"infrastructure.summary.server.diagnosticRunning":"この診断を実行しているサーバープロセスは稼働しています。"
,"infrastructure.summary.database.responded":"SQLiteがリクエストに応答しました。"
,"infrastructure.summary.database.failed":"SQLiteのリクエストに失敗しました。"
,"infrastructure.summary.database.unknown":"SQLiteの状態を確認できませんでした。"
,"infrastructure.summary.dbWorker.unavailable":"SQLite Workerを利用できません。"
,"infrastructure.summary.dbWorker.recovering":"SQLite Workerが復旧中です。"
,"infrastructure.summary.dbWorker.queueHigh":"SQLiteのリクエストキューの使用量が高くなっています。"
,"infrastructure.summary.dbWorker.ok":"SQLite Workerがリクエストを処理できます。"
,"infrastructure.summary.quickCheck.ok":"SQLiteのquick_checkは正常です。"
,"infrastructure.summary.quickCheck.failed":"SQLiteのquick_checkを通過できませんでした。"
,"infrastructure.summary.sse.failed":"SSE接続の状態が失敗として報告されました。"
,"infrastructure.summary.sse.atLimit":"SSE接続数がサーバーの上限に達しました。"
,"infrastructure.summary.sse.nearLimit":"SSE接続数がサーバーの上限に近づいています。"
,"infrastructure.summary.sse.ok":"SSE接続層は正常です。"
,"infrastructure.summary.sse.unreported":"今回の診断ではSSEの状態が報告されませんでした。"
,"infrastructure.summary.websocket.unreported":"今回の診断ではWebSocket endpointの状態が報告されませんでした。"
,"infrastructure.summary.websocket.failed":"Worker WebSocket endpointの確認に失敗しました。"
,"infrastructure.summary.websocket.ok":"Worker WebSocket endpointがリクエストを受け付けられます。"
,"infrastructure.summary.websocket.unknown":"Worker WebSocket endpointの状態を確認できませんでした。"
,"infrastructure.summary.transport.cloudflareAccess":"Cloudflare Accessで保護されているため、匿名の診断を完了できませんでした。"
,"infrastructure.summary.transport.failed":"確認に失敗しました。"
,"infrastructure.summary.transport.atLimit":"接続数がサーバーの上限に達しました。"
,"infrastructure.summary.transport.nearLimit":"接続数がサーバーの上限に近づいています。"
,"infrastructure.summary.transport.ok":"正常です。"
,"infrastructure.summary.transport.unreported":"状態が入力されていません。"
,"infrastructure.summary.localWorker.ok":"メインサーバーでローカルWorkerの役割を利用できます。"
,"infrastructure.summary.localWorker.offline":"ローカルWorkerの役割がオフラインです。"
,"infrastructure.summary.localWorker.unreported":"ローカルWorkerの役割の状態が報告されませんでした。"
,"infrastructure.summary.localWorker.disabled":"このメインサーバーはローカルWorkerの役割を使用しません。"
,"infrastructure.summary.localWorker.unavailable":"ローカルWorkerの役割は現在利用できません。"
,"infrastructure.summary.localWorker.enabled":"このメインサーバーでローカルWorkerの役割を使用します。"
,"infrastructure.summary.workspace.inaccessible":"登録されたWorkspaceのパスにアクセスできません。"
,"infrastructure.summary.workspace.rootsAvailable":"{count}件のWorkspace Rootを利用できます。"
,"infrastructure.summary.workspace.accessible":"Workspaceのパスにアクセスできます。"
,"infrastructure.summary.workspace.unknown":"登録されたWorkspace Rootがないか、アクセス状態を確認できませんでした。"
,"infrastructure.summary.tool.available":"{name}を利用できます。"
,"infrastructure.summary.tool.missing":"{name}が見つかりませんでした。"
,"infrastructure.summary.tool.unreported":"Workerが{name}の状態を報告しませんでした。"
,"infrastructure.summary.runtime.claude.found":"Claude Codeの実行ファイルが見つかりました。"
,"infrastructure.summary.runtime.claude.missing":"Claude Codeの実行ファイルが見つかりませんでした。"
,"infrastructure.summary.runtime.claude.unknown":"Claude Codeの実行ファイルの状態を確認できませんでした。"
,"infrastructure.summary.runtime.codex.found":"Codexの実行ファイルが見つかりました。"
,"infrastructure.summary.runtime.codex.missing":"Codexの実行ファイルが見つかりませんでした。"
,"infrastructure.summary.runtime.codex.unknown":"Codexの実行ファイルの状態を確認できませんでした。"
,"infrastructure.summary.workerConnection.online":"Workerが中央サーバーに接続されています。"
,"infrastructure.summary.workerConnection.connecting":"Workerが中央サーバーに接続中です。"
,"infrastructure.summary.workerConnection.offline":"Workerが中央サーバーに接続されていません。"
,"infrastructure.summary.workerConnection.unknown":"Workerの接続状態を確認できませんでした。"
,"infrastructure.summary.workerProtocol.localSkip":"ローカルWorkerにはリモートprotocolの検査は不要です。"
,"infrastructure.summary.workerProtocol.unreported":"Workerがprotocol versionを報告しませんでした。"
,"infrastructure.summary.workerProtocol.mismatch":"Workerとサーバーのprotocol versionが一致しません。"
,"infrastructure.summary.workerProtocol.match":"Workerとサーバーのprotocol versionが一致します。"
,"infrastructure.summary.workerVersion.known":"Workerのバージョンを確認しました。"
,"infrastructure.summary.workerVersion.localSkip":"ローカルWorkerはサーバーのバージョンを使用します。"
,"infrastructure.summary.workerVersion.unreported":"Workerのバージョンが報告されませんでした。"
,"infrastructure.summary.workerPlatform.known":"Workerのプラットフォーム情報を確認しました。"
,"infrastructure.summary.workerPlatform.incomplete":"Workerのプラットフォーム情報が不完全です。"
,"infrastructure.summary.spool.unreported":"Workerがevent spoolの状態を報告しませんでした。"
,"infrastructure.summary.spool.unavailable":"Worker event spoolを利用できません。"
,"infrastructure.summary.spool.ok":"Worker event spoolに書き込めます。"
,"infrastructure.summary.spool.unknown":"Worker event spoolの状態を確認できませんでした。"
,"infrastructure.summary.recentTasks.failed":"Workerが報告したタスクのうち{count}件が失敗状態です。"
,"infrastructure.summary.recentTasks.none":"Workerが報告したタスクに失敗状態はありません。"
,"infrastructure.summary.recentTasks.unreported":"Workerが最近のタスク状態を報告しませんでした。"
,"infrastructure.summary.executionReady.noConnection":"Workerが接続されていないためタスクを実行できません。"
,"infrastructure.summary.executionReady.noWorkspace":"Workspaceにアクセスできないためタスクを実行できません。"
,"infrastructure.summary.executionReady.noRuntime":"Claude CodeとCodexの実行ファイルがどちらも見つかりませんでした。"
,"infrastructure.summary.executionReady.ok":"Workerがタスクを実行できます。"
,"infrastructure.summary.executionReady.unknown":"Workerの実行可否を完全には確認できませんでした。"
,"infrastructure.summary.httpHealth.ok":"サーバーのHTTP health endpointが応答しました。"
,"infrastructure.summary.httpHealth.failed":"サーバープロセスがHTTP health endpointを確認できませんでした。"
,"infrastructure.summary.dataWritable.ok":"データディレクトリに安全な一時ファイルを書き込めます。"
,"infrastructure.summary.dataWritable.failed":"データディレクトリに書き込めません。"
,"infrastructure.summary.spoolWritable.ok":"NDJSON spoolのパスに安全な一時ファイルを書き込めます。"
,"infrastructure.summary.spoolWritable.failed":"NDJSON spoolのパスに書き込めません。"
,"infrastructure.summary.version.known":"サーバーのバージョンを確認しました。"
,"infrastructure.summary.version.unknown":"サーバーのバージョンを確認できませんでした。"
,"infrastructure.summary.installMethod.known":"サーバーのインストール方法を確認しました。"
,"infrastructure.summary.installMethod.unknown":"サーバーのインストール方法を確認できませんでした。"
,"infrastructure.summary.internalUrl.ok":"サーバーの内部アドレスの形式は正しいです。"
,"infrastructure.summary.internalUrl.invalid":"サーバーの内部アドレスがないか、有効なHTTP(S) URLではありません。"
,"infrastructure.summary.externalUrl.ok":"設定された外部アドレスの形式は正しいです。"
,"infrastructure.summary.externalUrl.insecure":"外部アドレスがHTTPSを使用していません。"
,"infrastructure.summary.externalUrl.invalid":"設定された外部アドレスが有効なHTTP(S) URLではありません。"
,"infrastructure.summary.externalUrl.localOnly":"ローカルネットワーク専用のため外部アドレスを使用しません。"
,"infrastructure.summary.external.localOnlySkip":"ローカルネットワーク専用のため検査をスキップします。"
,"infrastructure.summary.external.noUrlSkip":"有効な外部URLがないため検査できませんでした。"
,"infrastructure.summary.ownerClaim.claimed":"サーバー管理者の登録が完了しました。"
,"infrastructure.summary.ownerClaim.notRequired":"現在の構成では管理者登録は不要です。"
,"infrastructure.summary.ownerClaim.pending":"サーバー管理者の登録がまだ完了していません。"
,"infrastructure.summary.ownerClaim.expired":"管理者登録リンクの有効期限が切れました。"
,"infrastructure.summary.ownerClaim.unreported":"管理者登録の状態を確認できません。"
,"infrastructure.remediationLabel.storageTroubleshooting":"ストレージのトラブルシューティングを見る"
,"infrastructure.remediationLabel.storageManagement":"ストレージ管理を見る"
,"infrastructure.remediationLabel.rediscoverBinary":"実行ファイルを再検出する"
,"infrastructure.remediationLabel.openProviderConnections":"プロバイダー接続を開く"
,"infrastructure.remediationLabel.rerunDiagnostics":"診断を再実行する"
,"infrastructure.remediationLabel.restartService":"サービスを再起動する"
,"infrastructure.remediationLabel.recheckConnection":"接続を再確認する"
,"infrastructure.remediationLabel.openWorkspaceSettings":"Workspace設定を開く"
,"infrastructure.remediationLabel.restartWorker":"Workerプロセスを再起動する"
,"infrastructure.remediationLabel.workerCompatibility":"Workerの互換性ガイド"
,"infrastructure.remediationLabel.workerUpdate":"Workerの更新ガイド"
,"infrastructure.remediationLabel.openDeviceSettings":"デバイス設定を開く"
,"infrastructure.remediationLabel.taskFailureDiagnostics":"タスク失敗の診断を見る"
,"infrastructure.remediationLabel.openOwnerClaim":"管理者登録を開く"
,"infrastructure.remediationLabel.newOwnerClaim":"新しい登録リンクを作成"
,"infrastructure.remediationLabel.sqliteRecovery":"SQLite復旧ガイド"
,"infrastructure.remediationLabel.dataPathPermissions":"データパスの権限を確認する"
,"infrastructure.remediationLabel.spoolPathPermissions":"spoolパスの権限を確認する"
,"infrastructure.remediationLabel.releaseNotes":"リリース情報を見る"
,"infrastructure.remediationLabel.installationGuide":"インストール方法を確認する"
,"infrastructure.remediationLabel.openConnectionSettings":"接続設定を開く"
,"infrastructure.remediationLabel.openExternalAccessSettings":"外部アクセス設定を開く"
,"infrastructure.remediationLabel.cloudflareAccessGuide":"Cloudflare Access接続ガイド"
,"infrastructure.remediationLabel.installGuide":"インストール手順を見る"
,"error.CLAUDE_LOGIN_METHOD_UNSUPPORTED":"サポートされていないClaudeのログイン方式です。"
,"error.CODEX_LOGIN_METHOD_UNSUPPORTED":"サポートされていないCodexのログイン方式です。"
,"error.QUEUE_REQUIRES_OWNED_SESSION":"Claudex Workhouseが所有する確認済みのセッションのみメッセージをキューに入れられます。"
,"error.QUEUE_SOURCE_SESSION_NOT_FOUND":"キューの元となるセッションが見つかりませんでした。"
,"error.RESERVATION_COMMIT_FAILED":"作成したタスクの予約状態を確定できませんでした。"
,"error.RESERVATION_PERMISSION_MISMATCH":"予約された実行権限のスナップショットがリクエストと一致しません。"
,"error.RESERVATION_STATE_CHANGED":"予約状態が変更されたため実行を開始しませんでした。"
,"error.RESERVATION_NOT_FOUND":"予約が見つかりませんでした。"
,"error.RESERVATION_NOT_RETRYABLE":"失敗し、実行が確認されていない予約のみ再度キューに入れられます。"
,"error.RESERVATION_NOT_WAITING_CANCEL":"待機中の予約のみ取り消せます。"
,"error.RESERVATION_NOT_WAITING_START":"待機中の予約のみ今すぐ開始できます。"
,"error.QUEUED_MESSAGE_NOT_FOUND":"キューにあるメッセージが見つかりませんでした。"
,"error.QUEUED_MESSAGE_NOT_RETRYABLE":"失敗した、または送達が不確実なメッセージのみ再送できます。"
,"error.QUEUED_MESSAGE_NOT_RESOLVABLE":"送達が不確実なメッセージのみ手動で完了にできます。"
,"error.QUEUED_MESSAGE_STATE_CHANGED":"キューにあるメッセージの状態はすでに変更されています。"
,"error.QUEUED_MESSAGE_NOT_EDITABLE":"キューにあるメッセージのみ編集できます。"
,"error.QUEUED_MESSAGE_NOT_SENDABLE":"キューにあるメッセージのみすぐに送信できます。"
,"error.QUEUED_MESSAGE_IN_FLIGHT":"すでに実行中のキューメッセージは削除できません。"
,"error.SESSION_MESSAGE_IN_PROGRESS":"このセッションの別のメッセージを処理中です。"
,"error.SESSION_TASK_STILL_RUNNING":"同じセッションの別のタスクがまだ実行中です。"
,"error.SESSION_STILL_ACTIVE":"現在のリクエストが終わってから次のリクエストを送ってください。"
,"error.SESSION_LOCATION_BUSY":"実行中、または状態を確認できないセッションはプロジェクトを変更できません。"
,"error.SESSION_HOST_CHANGE_REQUIRES_HANDOFF":"セッション内では実行ホストを変更できません。別のホストには引き継ぎを使用してください。"
,"error.REMOTE_SESSION_PROJECT_CHANGE":"リモートセッションのプロジェクト変更は該当タスクの画面で行ってください。"
,"error.COMPACT_REQUIRES_IDLE":"応答が終わってからコンテキストを整理できます。"
,"error.TASK_RECOVERY_NOT_ELIGIBLE":"このタスクは安全に再開できる復旧候補ではありません。"
,"error.TASK_RECOVERY_IN_PROGRESS":"このタスクの復旧はすでに開始されています。"
,"error.TASK_RECOVERY_ALREADY_DECIDED":"このタスクの復旧試行はすでに終了しています。"
,"model.validation.timeout":"検証リクエストがタイムアウトしました。"
,"model.validation.runtimeSuccess":"実際のランタイムがこのモデルを正常に使用しました。"
,"model.validation.runtimeCatalog":"公式のランタイムモデル一覧で確認しました。"
,"error.AUTH_ALREADY_RUNNING":"このプロバイダーのログインはすでに進行中です。"
,"error.AUTH_LOGOUT_WHILE_RUNNING":"ログインの進行中はログアウトできません。"
,"error.AUTH_LIMIT":"同時に実行できる認証数を超えました。"
,"error.AUTH_URL_INVALID":"公式のログインページを確認できませんでした。"
,"error.AUTH_CODE_NOT_EXPECTED":"認証コードを受け付けられる状態ではありません。"
,"error.AUTH_NONCE_INVALID":"認証入力のnonceが正しくありません。"
,"error.AUTH_CODE_INVALID":"認証コードの形式が正しくありません。"
,"error.AUTH_PROCESS_EXITED":"Claudeの認証プロセスが終了しました。"
,"error.AUTH_ATTEMPT_FINISHED":"すでに終了した認証試行です。"
,"error.AUTH_ATTEMPT_NOT_FOUND":"認証試行が見つかりませんでした。"
,"error.AUTH_TIMEOUT":"Claudeのログアウトを完了できませんでした。"
,"error.LOGOUT_FAILED":"Claudeのログアウトを完了できませんでした。"
,"error.RUNTIME_UNAVAILABLE":"Codex runtimeと通信できませんでした。"
,"error.AUTOMATION_LEVEL_UNSUPPORTED":"Claudeの確認後実行は、承認応答の接続を準備中です。"
,"error.WORKER_TIMEOUT":"Workerの応答がタイムアウトしました。"
,"error.WORKER_ATTACHMENTS_UNSUPPORTED":"このデバイスのWorkerは添付ファイルを受信できないバージョンです。Workerを更新してから再送信してください。"
,"error.ATTACHMENT_TRANSFER_FAILED":"添付ファイルをデバイスに送信できませんでした。タスクは開始されていないため、再送信できます。"
,"job.minutes":"{count}分","job.progress":"ビルドの進行","job.copy":"ファイルのコピー","job.build":"ビルド","job.unity":"Unity","job.toolBuild":"{tool} ビルド","job.completed":"{name} 完了","job.failed":"{name} 失敗","job.left":"残り約{time}","job.saved":"NASより{time}短縮","job.showLine":"最後のログを表示","job.hideLine":"最後のログを閉じる","job.stage.prepare":"準備","job.stage.il2cpp":"IL2CPP変換","job.stage.compile":"コンパイル","job.stage.package":"パッケージ化","job.stage.sign":"署名","job.stage.image":"イメージ作成","job.stage.gradle":"Gradle","job.stage.transfer":"ファイル転送","job.stage.bundle":"バンドル作成","job.stage.test":"テスト","job.stage.work":"進行中","server.title":"サーバーの状態","server.name":"サーバー","server.panel":"サーバーとPCの状態","server.showCard":"ホームにサーバーカードを表示","server.showCardBody":"Workhouseが動作するコンピューターのCPU、RAM、ストレージ","server.showChip":"上部のチップにサーバーを表示","server.showChipBody":"CPUとRAMを表示し、押すとストレージも確認できます","device.freeOf":"空き{free} / {size}","device.title":"PCの状態","device.name":"PC","device.reading":"状態を読み取り中…","device.on":"オン","device.offline":"接続できません","device.lastSeen":"最終確認 {time}","device.unreadable":"状態を読み取れませんでした","device.offlineBody":"電源オフまたはスリープ中です。30秒ごとに再確認します。","device.justRead":"たった今","device.readAgo":"{count}秒前に取得","device.upDays":"稼働 {days}日{hours}時間","device.upHours":"稼働 {hours}時間{minutes}分","device.upMinutes":"稼働 {minutes}分","device.cores":"{count}コア","device.integrated":"内蔵 {name}","device.free":"空き {size}","device.jobs":"実行中の作業","device.drives":"ドライブ","device.drivesLow":"残り少ない {count}台","device.network":"ネットワーク","device.down":"受信速度","device.up":"送信速度","device.wake":"起動","device.sleep":"スリープ","device.power.wakeBusy":"起動中… {count}秒（最大3分）","device.power.checking":"スリープできるか確認中… {count}秒","device.power.requesting":"PCの応答を待っています… {count}秒","device.power.confirm":"PCをスリープさせますか？\n\n作業やビルドの実行中はスリープしません。","device.power.unset":"電源の設定がありません","device.power.practice":"練習モード","device.power.awake":"PCはオンで、応答しています。","device.power.wakeNoAnswer":"3分間PCから応答がありませんでした。電源が完全に切れているか、ネットワーク起動が無効な可能性があります。","device.power.wakeUnreadable":"PCは応答しますが、3分間状態を読み取れませんでした。PCにサインインしているか確認してください。","device.power.sendFailed":"起動信号を送信できませんでした。","device.power.accepted":"PCがスリープ要求を受け付けました。スリープするとカードが「接続できません」に変わります。","device.power.dryRun":"練習モードのため、PCはスリープしていません。オンのままです。","device.power.pcRefused":"PCが拒否しました。スリープしていません。","device.power.noAnswer":"PCの監視プログラムが応答しませんでした。スリープしていません。","device.power.lost":"要求中に接続が切れました。スリープしたかどうかは不明です。","device.power.pcError":"PCが要求を処理できませんでした。","device.power.offline":"PCに接続できないため、スリープを要求しませんでした。","device.power.unreadable":"PCの状態を読み取れないため、スリープさせませんでした。","device.power.workerUnknown":"PCのWorkerが未接続で作業中か確認できないため、スリープさせませんでした。","device.power.tasks":"PCで未完了のWorkhouse作業が{count}件あるため、スリープさせませんでした。","device.power.build":"PCでビルドが実行中のため、スリープさせませんでした。","device.power.sshWork":"別のSSH接続がPCを使用中のため、スリープさせませんでした。","device.power.sshUnknown":"PCで実行中の作業を確認できないため、スリープさせませんでした。","device.power.failed":"要求を処理できませんでした。","device.power.busy":"処理中、または終了直後の要求があります。少し待ってからもう一度押してください。","device.showCard":"ホームにPCカードを表示","device.showCardBody":"画面に表示中のときだけPCの状態を読み取ります","device.showChip":"上部にPCチップを表示","device.showChipBody":"オンにするとアバターの間隔が狭くなります。チップを押すとPCの状態が開きます","device.connectFirst":"先に下のPC接続を保存してください","device.connection":"PC接続","device.sshHost":"SSHホスト名","device.command":"状態コマンド","device.commandBody":"PCで状態をJSON出力するコマンド","device.sshConfig":"SSH設定ファイル","device.sshConfigBody":"サーバー上の絶対パス。空欄なら既定の設定を使います","device.host":"同じPCのWorker","device.hostAuto":"名前で自動判別","device.hostBody":"このWorkerのビルドをPCカードに表示します","device.missingGpu":"取り外し中の外部GPU","device.missingGpuBody":"外部GPUがない間、小さく表示します"
,"error.WORKER_COMMAND_FAILED":"Workerコマンドを完了できませんでした。"
,"model.runtimeDefault":"デフォルト"
,"vscode.none":"なし"
,"vscode.selectedCode":"選択したコード"
,"vscode.defaultRequest":"選択した箇所を確認し、必要な変更を行ってください。"
,"vscode.context":"VS Codeのコンテキスト"
,"vscode.file":"ファイル"
,"vscode.range":"選択範囲"
,"vscode.language":"言語"
,"vscode.diagnostics":"診断"
,"error.WINDOWS_PROVIDER_DISCOVERY_PENDING":"Windows Providerのセッション探索がまだ準備できていません。"
,"error.PROVIDER_CAPABILITY_UNAVAILABLE":"このProviderは現在のホストで実行できません。ランタイムのインストールとサインイン状態を確認してください。"
,"error.PROVIDER_SESSION_DISCOVERY_UNSUPPORTED":"このProviderは外部セッションストアを持たないため、セッション探索に対応していません。"
,"error.PROVIDER_SESSION_OPERATION_UNSUPPORTED":"このProviderはそのセッション操作に対応していません。"
,"error.PROVIDER_UNSUPPORTED":"サポートされていないProviderです。"
,"error.LOCAL_WORKER_OFFLINE":"ローカルProvider Workerがオフラインです。起動してから再試行してください。"
,"error.SNAPSHOT_UNAVAILABLE":"スナップショットの保存先を利用できません。"
,"error.OWNER_CLAIM_REQUIRED":"Workhouseの管理機能を使用する前に、管理者設定を完了してください。"
,"error.REMOTE_MARKDOWN_UNAVAILABLE":"会話のMarkdown作成は現在ローカル実行ホストでのみ利用できます。"
,"error.HOST_NOT_FOUND":"実行ホストが見つかりませんでした。"
,"error.RELEASE_METADATA_REQUIRED":"信頼できるリリースメタデータが設定されていません。"
,"error.RELEASE_METADATA_INVALID":"信頼できるリリースメタデータの検証に失敗しました。"
,"infrastructure.platform.linuxWsl":"Linux / WSL"
,"infrastructure.noWorkerPackage":"パッケージなし"
,"infrastructure.workerPackageMissing":"このバージョンには{platform} {architecture}用のWorkerパッケージがありません。"
,"infrastructure.workerPackageAlternatives":"インストールできるパッケージ: {packages}"
,"error.WORKER_UNSUPPORTED":"このバージョンには{platform} {architecture}用のWorkerパッケージがありません。別のプラットフォームを選択してください。"
,"error.PROVIDER_RUNTIME_NOT_FOUND":"このデバイスで{runtime}の実行ファイルが見つかりません。検索した場所: {searched}。インストールコマンド: {install} — インストールしてサインインした後、もう一度お試しください。別の場所にある場合は、Workerのconfig.jsonの{setting}にフルパスを設定してWorkerを再起動してください。"
,"error.WORKER_PACKAGE_METADATA_REQUIRED":"信頼できるWorkerパッケージのメタデータが設定されていません。"
,"error.WORKER_PACKAGE_METADATA_INVALID":"信頼できるWorkerパッケージのメタデータの検証に失敗しました。"
,"error.WORKER_PACKAGE_ARTIFACT_INVALID":"ローカルのWindows Workerパッケージが信頼できるリリースメタデータと一致しません。"
,"error.HEALTH_PROBE_LOCAL_ONLY":"SSEのヘルスチェックはループバック経由でのみ利用できます。"
,"error.OWNER_CLAIM_LOCAL_ONLY":"管理者登録情報はサーバーを実行しているPCでのみ確認できます。"
,"error.DEPLOYMENT_PLAN_INVALID":"このリリースはWindows arm64 Workerに対応していません。"
,"error.PROMPT_PRESETS_STALE":"他のデバイスでプリセットが変更されました。再読み込みして統合された値を確認してください。"
,"error.SNAPSHOT_CONFIRMATION_MISMATCH":"完全削除の確認文字列が一致しませんでした。"
,"error.WINDOWS_PROVIDER_LOGIN_EXTERNAL":"公式CLIでプロバイダーのログインを完了してから状態を更新してください。"
,"error.PROVIDER_PLATFORM_UNSUPPORTED":"{provider} プロバイダーはまだ Windows サーバーでは実行できません。"
,"error.SHARE_TARGET_EXPIRED":"共有された内容は期限切れか、すでに開かれています。"
,"error.PLATFORM_UNSUPPORTED":"プロバイダー実行ファイルの選択にはWindowsまたはリモートWorkerホストが必要です。"
,"error.GITHUB_LOGIN_ON_HOST_REQUIRED":"Desktop WorkerホストでGitHub CLIのログインを直接開始してから、接続を再確認してください。"
,"error.GITHUB_TOKEN_LOCAL_ONLY":"GitHubのトークンは、そのホストのDesktop Workerローカル設定でのみ入力してください。"
,"error.SOURCE_TASK_WORKSPACE_MISMATCH":"元のタスクはこのワークスペースに属していません。"
,"error.WORKSPACE_FILE_EDIT_TOO_LARGE":"編集したファイルが256 KiBの上限を超えています。"
,"error.HOST_OFFLINE":"PCの電源が切れているか、接続されていません。"
,"error.WORKER_FILES_UNSUPPORTED":"このPCのWorkerは古く、ファイルを送信できません。Workerを更新してからもう一度お試しください。"
,"error.WORKER_FILE_INVALID":"PCから受け取ったファイルが正しくありません。もう一度お試しください。"
,"error.WORKSPACE_FILE_NOT_FOUND":"ファイルがありません。移動または削除された可能性があります。"
,"error.WORKSPACE_FILE_UNREADABLE":"このファイルを読み取る権限がありません。"
,"error.WORKSPACE_FILE_SYMLINK":"シンボリックリンク先のファイルは開けません。"
,"error.WORKSPACE_FILE_PATH_ESCAPE":"ワークスペース外のファイルは開けません。"
,"error.WORKSPACE_FILE_EXPECTED":"フォルダーではなくファイルのみ開けます。"
,"error.INVALID_WORKSPACE_FILE_PATH":"ワークスペース内のファイルパスではありません。"
,"error.WORKSPACE_IMAGE_PREVIEW_TOO_LARGE":"画像が空か、20 MiBを超えているためプレビューできません。"
,"error.WORKSPACE_IMAGE_PREVIEW_UNSUPPORTED":"PNG、JPEG、GIF、WebP、AVIF画像ではないか、ファイルが破損しています。"
,"error.HTML_PREVIEW_INVALID_UTF8":"UTF-8で保存されたHTMLのみプレビューできます。"
,"error.HTML_PREVIEW_SENSITIVE_CONFIRMATION_REQUIRED":"機密ファイルは確認後にのみプレビューできます。"
,"error.FILE_REQUESTS_LIMITED":"短時間に多くのファイルを開きすぎました。1分ほど待ってからもう一度お試しください。"
,"conversation.imageFailed":"画像を表示できません。{reason}"
,"error.PR_TASK_NOT_COMPLETED":"Pull requestはタスクの完了後に利用できます。"
,"error.PR_WORKSPACE_REQUIRED":"このタスクにはWorkspaceがありません。"
,"error.PR_CREATE_IN_PROGRESS":"このタスクのpull request作成はすでに進行中です。"
,"error.ENOTDIR":"Workspaceがディレクトリではありません。"
,"error.CONTROL_HANDOFF_REQUIRED":"外部セッションはコンテキスト整理の前に明示的な制御の引き継ぎが必要です。"
,"error.APPROVAL_UNSUPPORTED":"このClaudeランタイムは対話的な承認応答チャネルを提供していません。"
,"error.USER_INPUT_UNSUPPORTED":"このプロバイダーは構造化されたユーザー入力の応答チャネルを提供していません。"
,"error.TASK_RECOVERY_SOURCE_ACTIVE":"元のタスクはもう復旧できません。"
,"error.TASK_RECOVERY_SOURCE_ADVANCED":"復旧を開始する前に元のスレッドが進行しました。"
,"error.MODEL_NOT_ENABLED":"{provider}のモデルがグローバルモデルカタログで有効になっていません: {model}"
,"error.HTML_PREVIEW_TOO_LARGE":"HTMLプレビューが{limit}の上限を超えました。"
,"quota.observedSevenDays":"観測された API 使用量・過去7日間","quota.observedTokens":"入力 {input}・出力 {output} トークン","quota.observedTasks":"測定タスク {count}件","quota.accountLimitsUnavailable":"プロバイダーはアカウント上限 API を提供していません。","quota.prepaidLimits":"このプロバイダーはセッション・週次上限ではなくプリペイド残高を表示します。","quota.balance":"残高","quota.balanceSplit":"チャージ {toppedUp}・付与 {granted}","quota.balanceDepleted":"残高がありません。チャージするとリクエストを再開できます。","model.providerDefaults":"{provider} のデフォルト","model.providerModels":"{provider} モデル","model.providerRuntime":"{provider} ランタイム"
,"quota.resetCredits":"使用量リセット権","quota.resetCreditsCount":"{count}枚","quota.resetCreditsNone":"リセット権はありません。","quota.resetCreditExpires":"{date}まで・残り{days}日","quota.resetCreditExpiresToday":"{date}まで・本日期限","quota.resetCreditNoExpiry":"期限なし","quota.resetCreditWaiting":"現在は使用できません","quota.resetCreditsMore":"ほか{count}枚","quota.resetCreditsRedeemHint":"ここでは表示のみです。使用は各公式アプリで行ってください。"
,"quota.resetCreditShort":"{date}期限・残り{days}日","quota.resetCreditShortToday":"{date} 本日期限","quota.resetCreditsProvider":"{provider} リセット権 {count}枚・{expiry}","quota.resetCreditsNearest":"最も早い期限: {expiry}"
,"quota.resetCreditsUrgent":"{count}枚まもなく期限","quota.resetCreditsUrgentDetail":"{count}枚が3日以内に期限切れ"
,"antigravityExecution.backend":"Gemini 実行方式","antigravityExecution.body":"同じ Gemini アバターと会話 UI で Antigravity エージェントまたは Vertex 直接応答エンジンを選択します。既存セッションは開始時の方式を維持します。","antigravityExecution.consumer":"Antigravity","antigravityExecution.vertex":"Vertex API","antigravityExecution.project":"Google Cloud プロジェクト ID","antigravityExecution.location":"Vertex リージョン","antigravityExecution.locationHelp":"グローバルで 429 が続く場合は米国（us マルチリージョン）を使用します。直接入力には us-central1 などの単一リージョン名を入れます。","antigravityExecution.locationCustom":"直接入力","antigravityExecution.locationUs":"米国","antigravityExecution.locationGlobal":"グローバル","antigravityExecution.credentialsPath":"サービスアカウントキーパス","antigravityExecution.projectPlaceholder":"my-google-cloud-project","antigravityExecution.locationPlaceholder":"us-central1","antigravityExecution.credentialsPlaceholder":"/path/to/service-account.json","antigravityExecution.credentialsUpload":"サービスアカウント JSON","antigravityExecution.credentialsConfigured":"安全に保存されたサービスアカウント JSON を使用中です。","antigravityExecution.credentialsChoose":"JSON ファイルを選択","antigravityExecution.credentialsReplace":"JSON を置換","antigravityExecution.credentialsUploading":"JSON を保存中","antigravityExecution.credentialsUploaded":"{type} 認証 JSON を保存・接続確認を開始しました","antigravityExecution.credentialsSize":"認証 JSON は 1 MiB 以下である必要があります","antigravityExecution.credentialsHelp":"Google Cloud サービスアカウントキー JSON をアップロードします。Workhouse が非公開で保存し Vertex API を直接呼び出します。","antigravityExecution.connectCloud":"Google Cloud に接続","antigravityExecution.applyTest":"適用して Vertex を確認","antigravityExecution.testing":"Vertex を確認中","antigravityExecution.testSuccess":"Vertex 接続済み・モデル {count}件","antigravityExecution.testFailed":"Vertex API に接続できませんでした。","antigravityExecution.loadFailed":"Gemini 実行設定を読み込めませんでした。","antigravityExecution.createConsumer":"個人 Antigravity クォータ","antigravityExecution.createVertex":"Vertex API・{project}・{location}","antigravityExecution.quotaUnavailable":"Vertex の費用とクォータは Google Cloud で管理されます。","antigravityExecution.accountManaged":"Vertex モードは OAuth の代わりに実行デフォルトでアップロードしたサービスアカウントキーを使用します。同じ Gemini アバターと感情表現を維持します。","antigravityExecution.vertexQuotaTitle":"Vertex 動的共有クォータ","antigravityExecution.vertexQuotaScope":"{project}・{location}","antigravityExecution.vertexQuotaBody":"Gemini 2.5 PayGo は固定の5時間・週間パーセントではなく動的共有容量を使用します。429 はリセット待ちの枯渇ではなく、一時的な共有容量の競合です。","antigravityExecution.creditsUrlPlaceholder":"https://console.cloud.google.com/billing/.../credits/all","antigravityExecution.creditsUrl":"Google Cloud クレジットページ","antigravityExecution.creditsUrlHelp":"Billing の Credits ページ URL を保存し、クレジットカードから直接開きます。","antigravityExecution.vertexCreditTitle":"Google Cloud クレジット","antigravityExecution.vertexCreditBody":"Vertex の料金は Google Cloud の請求クレジットから差し引かれます。Google は残りのプロモーションクレジットを公開 API で提供していないため、正確な残高は Billing で確認してください。","antigravityExecution.vertexAgent":"Vertex Agent","antigravityExecution.consumerBody":"Antigravity は個人の Google アカウントで agy エージェントを実行し、独自のコーディングツールとクォータを使用します。","antigravityExecution.vertexBody":"Vertex Direct は Vertex REST API で直接応答します。ファイルやシェルのツールを持たない応答専用エンジンです。","antigravityExecution.vertexAgentBody":"Vertex Agent は同じ Vertex プロジェクトで公式 Gemini CLI を実行します。ファイル・編集・検索ツールが使用でき、料金は Google Cloud に請求されます。エージェントのターンは直接応答よりトークンを多く消費します。","antigravityExecution.createVertexAgent":"Vertex Agent · Gemini CLI · {project} · {location}","antigravityExecution.geminiCliStatus":"Gemini CLI: {state} · {version}","antigravityExecution.geminiCliReady":"準備完了","antigravityExecution.geminiCliMissing":"未インストール","antigravityExecution.geminiCliScope":"Vertex プロジェクト {project} · {location}","antigravityExecution.geminiCliRipgrep":"ripgrep が無いため内蔵検索ツールにフォールバックします。検索が遅くなります。","antigravityExecution.geminiCliInstall":"Workhouse ホストで scripts/install-gemini-cli.mjs を実行してインストールしてください。","antigravityExecution.geminiCliShellNote":"ワークスペース書き込みはファイル編集のみ自動実行します。シェルコマンドにはフルアクセスプロファイルが必要です。","antigravityExecution.vertexCreditOpen":"Google Cloud Billing で残高を表示"
,"vertexSearch.label":"Google 検索グラウンディング","vertexSearch.sourcesLabel":"Google 検索","vertexSearch.source":"出典 {index}","vertexSearch.suggestions":"Google 検索の関連キーワード","vertexSearch.off":"オフ","vertexSearch.auto":"自動","vertexSearch.always":"常時","vertexSearch.retentionNotice":"既定値はオフです。検索を有効にすると Google Search グラウンディングのデータ保持条件が適用されます。","vertexSearch.nextTurnNotice":"変更は次の発話から適用され、後続発話とフォークに継承されます。"
,"settings.artifacts":"成果物と整理","artifacts.title":"ワークスペース成果物","artifacts.body":"Workhouse が記録した成果物をワークスペース別に確認し、識別済み一時ストレージを整理します。","artifacts.boundaryTitle":"記録済み成果物だけが確実な管理対象です","artifacts.boundaryBody":"Workhouse が発行したランタイムパス外のファイル、過去の未記録成果物、Docker レイヤー、リモート Worker のファイルは表示されない場合があります。空の一覧は完全に整理済みであることを意味しません。","artifacts.recorded":"記録済み","artifacts.present":"存在","artifacts.missing":"ディスクにない","artifacts.changed":"識別情報変更","artifacts.items":"件","artifacts.empty":"記録済み成果物はまだありません。","artifacts.status.present":"存在","artifacts.status.missing-on-disk":"ディスクにない","artifacts.status.identity-changed":"保護・識別情報変更"
,"artifacts.showMissing":"消失履歴を表示 ({count})","artifacts.hideMissing":"消失履歴を非表示","artifacts.collapsedHint":"必要なワークスペースだけ展開してください。","artifacts.selectAll":"削除可能をすべて選択 ({count})","artifacts.clearSelection":"選択解除","artifacts.cleanOld":"古い項目を整理 ({count})"
,"common.next":"次へ","externalAccess.title":"外部アクセス","externalAccess.body":"任意コマンドを許可せず、リモートアクセスを検出・設定・検証します。","externalAccess.configure":"設定","externalAccess.currentMode":"現在の保護方式","externalAccess.address":"アクセス URL","externalAccess.step":"{total} ステップ中 {current}","externalAccess.choose":"アクセス方式を選択","externalAccess.local":"ローカルネットワーク","externalAccess.localBody":"このコンピューターまたは信頼済み LAN 内だけで利用します。","externalAccess.tailscaleBody":"サインイン済み tailnet ユーザーだけが HTTPS で接続します。","externalAccess.cloudflareBody":"Cloudflare Access で保護されたインターネット hostname を使います。","externalAccess.detect":"インストールと状態を検出","externalAccess.detected":"検出結果","externalAccess.installation":"インストール","externalAccess.installed":"インストール済み","externalAccess.notInstalled":"未インストール","externalAccess.service":"サービス","externalAccess.running":"実行中","externalAccess.stopped":"停止","externalAccess.login":"ログイン","externalAccess.loggedIn":"ログイン済み","externalAccess.loginRequired":"ログインが必要","externalAccess.state":"状態","externalAccess.input":"必要な設定","externalAccess.localReady":"外部サービス設定は変更しません。","externalAccess.hostname":"外部 hostname","externalAccess.allowedEmail":"許可メール（完全一致）","externalAccess.runMode":"cloudflared 実行方式","externalAccess.existing":"既存 Tunnel を検証","externalAccess.hostService":"ホストサービス","externalAccess.teamDomain":"Access チームドメイン","externalAccess.audience":"Access audience","externalAccess.token":"Tunnel token","externalAccess.tokenHelp":"トークンはブラウザーへ返さず DB に保存しません。管理モードでは 0600 の token-file を作成します。","externalAccess.review":"変更を確認","externalAccess.plan":"適用前の変更計画","externalAccess.exposure":"公開範囲:","externalAccess.authBoundary":"認証境界:","externalAccess.restart":"再起動:","externalAccess.approve":"承認して適用","externalAccess.applying":"設定を適用中","externalAccess.tests":"接続テスト","externalAccess.testAgain":"再テスト","externalAccess.complete":"外部アクセスの準備完了","externalAccess.open":"この端末で開く","externalAccess.qrAlt":"Workhouse 外部 URL の QR コード"
,"setup.access.current":"現在の設定を維持","setup.access.openWizard":"外部アクセスウィザードを開く"
,"externalAccess.state.not_detected":"未検出","externalAccess.state.installed":"インストール済み","externalAccess.state.service_stopped":"サービス停止","externalAccess.state.authentication_required":"ログインが必要","externalAccess.state.connected":"接続済み","externalAccess.state.configured":"設定済み","externalAccess.state.planning":"計画作成中","externalAccess.state.awaiting_approval":"承認待ち","externalAccess.state.applying":"適用中","externalAccess.state.testing":"テスト中","externalAccess.state.healthy":"正常","externalAccess.state.degraded":"要確認","externalAccess.state.misconfigured":"設定不一致","externalAccess.state.permission_required":"管理者承認が必要","externalAccess.state.unsupported_version":"未対応バージョン","externalAccess.state.external_action_required":"外部操作が必要","externalAccess.state.interrupted":"中断","externalAccess.state.rolling_back":"ロールバック中","externalAccess.state.failed":"失敗"
,"externalAccess.rollback":"ロールバック計画を作成","externalAccess.remove":"設定を削除または変更","externalAccess.provider.tailscale":"Tailscale","externalAccess.provider.cloudflare":"Cloudflare Access","externalAccess.hostnamePlaceholder.tailscale":"device.tailnet.ts.net","externalAccess.hostnamePlaceholder.cloudflare":"workhouse.example.com","externalAccess.sidecar":"Docker sidecar","externalAccess.teamDomainPlaceholder":"https://team.cloudflareaccess.com","externalAccess.commands":"確認するコマンド","externalAccess.commandAutomatic":"承認後に Workhouse がこの固定コマンドを実行します。","externalAccess.commandOperator":"管理者が内容を確認してからこのコマンドを実行します。","externalAccess.adminRequired":"管理者の承認"
,"workspace.instructions":"指示","workspace.instructionsFor":"{name} の指示","workspace.instructionsBody":"新規作業にリビジョンスナップショットとして適用し、セッション指示として保持します。","workspace.instructionsEnabled":"Workspace 指示を有効化","workspace.instructionAgentEditable":"エージェント編集を許可","workspace.instructionEditedByAgent":"エージェントが編集","workspace.instructionSources":"指示ソース","workspace.sourceManaged":"管理テキスト","workspace.sourceRepository":"リポジトリ文書","workspace.sourceCombined":"管理テキスト + リポジトリ","workspace.restartPolicy":"再起動ガイダンス","workspace.restartNever":"要求しない","workspace.restartRuntime":"ランタイム変更後に要求","workspace.restartAlways":"常に要求","workspace.executionMode":"エージェント完了ガイダンス","workspace.executeInstruct":"必要な作業を報告","workspace.executeConfirm":"未承認作業の前に確認","workspace.executeAutoSafe":"承認済みの安全な作業を実行","workspace.instructionMarkdown":"管理 Markdown","workspace.instructionPlaceholder":"例: サーバーコード変更後はビルド、再起動、変更動作の直接確認を行う。","workspace.requireCheck":"静的チェック","workspace.requireTest":"テスト","workspace.requireBuild":"ビルド","workspace.requireDirectVerification":"動作の直接確認","workspace.policyGuidanceOnly":"これはエージェントへの指示です。Workhouse がチェック、ビルド、再起動を自動実行または証明するものではありません。","workspace.instructionRevision":"リビジョン {revision}","workspace.instructionsSaved":"Workspace 指示を保存しました。新しいセッションからこのリビジョンを使用します。"
,"proton.title":"Proton Drive","proton.body":"このサーバーの公式 Proton Drive CLI を接続し、完了したタスクから選択した成果物をアップロードします。","proton.connected":"接続済み","proton.loginRequired":"ログインが必要","proton.incompatible":"CLI はこのホストと互換性がありません","proton.notInstalled":"CLI 未インストール","proton.unavailable":"CLI を利用できません","proton.cliHint":"Workhouse サーバーに公式 Proton Drive CLI をインストールしてください。","proton.login":"ログイン","proton.logout":"ログアウト","proton.logoutConfirm":"このサーバーの Proton Drive からログアウトしますか？","proton.downloadCli":"公式 CLI をダウンロード","proton.loginRunning":"ブラウザログインを待機中…","proton.loginCompleted":"ログイン完了","proton.loginFailed":"ログイン失敗","proton.openLogin":"Proton ログインを開く","proton.enable":"Proton アップロードを有効化","proton.enableBody":"完了したローカルタスクから明示的に確認したアップロードのみ許可します。","proton.remoteRoot":"リモートルート","proton.maxSize":"最大アップロードサイズ","proton.verify":"リモート存在確認","proton.verifyBody":"アップロード後に正確なリモートパスを確認します。リモートチェックサム比較ではありません。","proton.manualOnly":"明示的な確認が常に必要","proton.manualOnlyBody":"タスク完了だけでは自動アップロードせず、公開共有リンクも作成しません。","proton.saved":"Proton Drive 設定を保存しました。","proton.history":"最近のアップロード","proton.noUploads":"記録された Proton アップロードはありません。","proton.uploadAction":"Proton にアップロード","proton.uploadTitle":"Proton Drive アップロード","proton.uploadCompleted":"アップロード完了","proton.source":"元ファイル","proton.size":"サイズ","proton.destination":"送信先","proton.confirmBody":"上記のステージングファイルとチェックサムを Proton Drive に送信します。","proton.confirmUpload":"アップロードを確認","proton.uploading":"アップロード中…","proton.workspaceFile":"Workspace 相対ファイル","proton.workspaceOnly":"この完了タスクのローカル Workspace 内の通常ファイルのみ選択できます。","proton.reviewUpload":"アップロードを確認","proton.preparing":"準備中…","proton.status.prepared":"準備済み","proton.status.running":"アップロード中","proton.status.verifying":"確認中","proton.status.completed":"完了","proton.status.failed":"失敗","proton.status.cancelled":"キャンセル","proton.status.delivery-uncertain":"要確認"
,"common.done":"完了","conversation.toneGlobalGroup":"既定値","conversation.toneSessionGroup":"このセッションのみ","conversation.toneGlobalCurrent":"現在: {tone}","conversation.toneOverride":"このセッションのみ","conversation.toneCustomPlaceholder":"このセッションで使う口調を直接書いてください。","conversation.toneSheetTitle":"{name} の口調","create.summaryExpand":"すべて表示","create.saySingle":"{provider} が {workspace} で {automation} として {mode}","create.sayReview":"{participants} が {workspace} を {method} し {primary} が {finish}","create.sayConversation":"{first} が先に話し {others} と {flow} で、モデルごとに {turns} まで · {automation}","create.sayFinishFix":"修正まで適用","create.sayFinishReport":"結果のみ整理","create.runPlan":"実行プラン","create.dangerBand":"この作業は取り消せない変更を生む可能性があります。","create.turnLimitHint":"数字をタップして直接入力できます。1〜100。","create.optional":"任意","create.sectionOptions":"任意設定","create.sectionProgress":"進行","create.permissionSection":"権限","create.hardToUndo":"取り消しが難しい","create.participantCount":"{count}名","create.firstResponderBadge":"最初の応答","create.finalPrimaryBadge":"最終整理"
,"create.sectionEngine":"実行モデル"
,"conversation.toneScopeGlobal":"グローバル"
,"build.historyMore":"完了したビルド あと {count} 件"
,"proton.attach":"Proton Drive から添付","proton.pickerTitle":"Proton Drive","proton.pickerBody":"サーバーが直接取得するため、ブラウザのアップロード上限は適用されません。","proton.empty":"このフォルダーにファイルはありません。","proton.importing":"取得中…","proton.up":"上の階層","proton.enableFirst":"グローバル設定で Proton Drive を先に有効にしてください。"
,"mcp.settingsTab":"外部 MCP","mcp.title":"外部 MCP サーバー","mcp.body":"リモート HTTP MCP サーバーを接続し、役割ごとに必要なツールだけを公開します。","mcp.add":"サーバーを追加","mcp.priorityBody":"有効なサーバーの用途が重なる場合、一覧の先頭を使用します。優先順位はサーバーの順序で調整します。","mcp.moveUp":"サーバーを上へ移動","mcp.moveDown":"サーバーを下へ移動","mcp.remoteOnly":"HTTPS エンドポイント専用","mcp.remoteOnlyBody":"リモートサーバーは HTTPS が必須で、HTTP は localhost のみ許可します。外部サーバーコードはインストールも同梱もしません。","mcp.grokUnsupported":"Grok は未対応","mcp.grokUnsupportedBody":"現在の Grok ランタイムは MCP サーバー設定を受け取れません。これらのサーバーは対応 Provider のみに適用されます。","mcp.unnamed":"新しい MCP サーバー","mcp.enabled":"有効","mcp.disabled":"無効","mcp.name":"名前","mcp.namePlaceholder":"例: Tavily Search","mcp.url":"MCP エンドポイント","mcp.urlPlaceholder":"https://mcp.example.com/mcp","mcp.roles":"用途","mcp.role.default-search":"標準検索","mcp.role.semantic-search":"セマンティック検索","mcp.role.crawl":"サイトクロール","mcp.role.url-read":"URL を読む","mcp.readOnly":"このサーバーが読み取り専用ツールのみを提供することを確認します","mcp.readOnlyBody":"運用者による必須確認です。Workhouse は外部ツールを検査したり、書き込みツールを技術的に遮断したりできません。","mcp.secret":"Bearer トークン","mcp.secretConfigured":"シークレット保存済み","mcp.secretClear":"保存済みトークンを削除","mcp.secretReplace":"保存値を維持 · 置き換える場合のみ入力","mcp.secretEnter":"認証が必要な場合のみ入力","mcp.secretBody":"シークレットは保存時だけ送信され、このフォームには再表示されません。","mcp.empty":"外部 MCP サーバーは登録されていません。","mcp.validation":"すべてのサーバーに名前、HTTPS エンドポイント（または localhost HTTP）、1つ以上の用途を入力してください。","mcp.saved":"外部 MCP 設定を保存しました。"
,"setup.stage.server":"サーバー","setup.stage.providers":"Provider","setup.stage.workspaceSimple":"作業フォルダー","setup.stage.done":"準備完了","setup.notInstalled":"未インストール","setup.loginRequired":"ログインが必要","setup.available":"利用可能","setup.needsCheck":"確認が必要","setup.installProvider":"{name}をインストール","setup.installing":"インストール中…","setup.installFailed":"インストールできませんでした。","setup.openLogin":"公式ログインを開く","setup.testStarting":"テスト開始中…","setup.testRunning":"最初の応答を待っています…","setup.testFailed":"テストタスクに失敗しました。詳細を確認して再試行してください。","setup.doneTitle":"最初のタスクに成功しました","setup.doneBody":"設定が完了しました。Claude CodeまたはCodexに自然言語で作業を依頼できます。","setup.continueReady":"利用可能なProviderで続行","setup.later":"後で行う","setup.laterBody":"自動表示をオフにします。グローバル設定からいつでも再表示できます。","setup.closeAndHide":"初期設定を閉じて自動表示をオフにする","setup.settingsTitle":"初期設定パネル","setup.showOnStartup":"設定完了まで自動表示","setup.showOnStartupBody":"更新または再ログイン時に未完了の設定パネルを開きます。オフにしても進行状況は保持されます。","setup.openNow":"初期設定パネルを今すぐ開く","setup.autoShowEnabled":"初期設定パネルの自動表示をオンにしました。","setup.autoShowDisabled":"初期設定パネルの自動表示をオフにしました。"
,"collaborationBoard.automation.title":"自動進行","collaborationBoard.automation.start":"自動進行を開始","collaborationBoard.automation.retry":"段階を再試行","collaborationBoard.automation.pause":"現在の段階後に停止","collaborationBoard.automation.stopping":"現在の段階後に停止中","collaborationBoard.automation.resume":"自動進行を続行","collaborationBoard.automation.approve":"承認して完了","collaborationBoard.automation.revise":"修正を依頼","collaborationBoard.automation.stopAfter":"停止ポイント","collaborationBoard.automation.stop.none":"承認まで続行","collaborationBoard.automation.stop.work":"作業後","collaborationBoard.automation.stop.review":"レビュー後","collaborationBoard.automation.round":"{count}回目","collaborationBoard.automation.state.idle":"手動","collaborationBoard.automation.state.running":"進行中","collaborationBoard.automation.state.stopping":"停止待ち","collaborationBoard.automation.state.paused":"一時停止","collaborationBoard.automation.state.blocked":"確認が必要","collaborationBoard.automation.stage.work":"作業","collaborationBoard.automation.stage.review":"レビュー","collaborationBoard.automation.stage.revision":"修正","collaborationBoard.automation.stage.approval":"承認","collaborationBoard.event.automation_started":"自動進行を開始","collaborationBoard.event.automation_stop_requested":"段階後の停止を要求","collaborationBoard.event.automation_paused":"自動進行を一時停止","collaborationBoard.event.automation_resumed":"自動進行を再開","collaborationBoard.event.automation_session_recovered":"連携セッションを復元","collaborationBoard.event.automation_dispatch":"段階を開始要求","collaborationBoard.event.automation_stage_started":"自動段階を開始","collaborationBoard.event.automation_stage_report":"段階レポート","collaborationBoard.event.automation_blocked":"自動進行に確認が必要","collaborationBoard.event.automation_advanced":"次の段階へ移動","collaborationBoard.event.automation_approval_required":"ユーザー承認が必要","collaborationBoard.event.automation_approved":"自動進行を承認","collaborationBoard.event.automation_revision_requested":"修正を依頼","collaborationBoard.automation.reason.decisionRequired":"完了するには承認するか修正を依頼してください。","collaborationBoard.automation.reason.waitingUser":"連携セッションが回答を待っています。","collaborationBoard.automation.reason.waitingApproval":"連携セッションがツール承認を待っています。","collaborationBoard.automation.reason.userPause":"この段階の後で自動進行を停止しました。","collaborationBoard.automation.reason.stopPoint":"設定した停止ポイントに到達しました。","collaborationBoard.automation.reason.executionSettings":"実装者の推論設定が作業開始経路で拒否されました。修正後に再試行してください。","collaborationBoard.automation.reason.dispatchFailed":"次のセッションを開始できませんでした。","collaborationBoard.automation.startNeedsWorkspace":"自動進行の前にワークスペースを指定してください。","collaborationBoard.event.automation_dispatch_failed":"自動段階の実行に失敗","collaborationBoard.collaborationWaitingUser":"レビュー協働セッションが回答を待っています。そのセッションを開いて続けてください。","collaborationBoard.collaborationWaitingApproval":"レビュー協働セッションが承認を待っています。そのセッションを開いて続けてください。","collaborationBoard.openCollaborationSession":"レビューセッションを開く"
,"session.effort.ultra":"ウルトラ","status.badge.running":"実行中","status.badge.attention":"確認が必要","status.badge.delayed":"応答遅延","status.badge.failed":"失敗","status.badge.completed":"完了","settings.inheritsGlobal":"↳ グローバル既定値に従う"
,"settings.group.personal":"個人","settings.group.agents":"エージェント","settings.page.agents":"エージェント別設定","settings.group.environment":"作業環境","settings.group.integrations":"連携","settings.group.admin":"管理","settings.page.general":"一般・表示","settings.page.notifications":"通知","settings.page.policy":"実行ポリシー","settings.page.workspace":"ワークスペース・プロジェクト","settings.page.hosts":"ホスト・Worker","settings.page.git":"Git","settings.page.mcp":"MCPサーバー","settings.page.participants":"外部参加者","settings.page.storage":"ストレージ・Proton Drive","settings.page.access":"アクセス・セキュリティ","settings.page.system":"システム・更新","settings.page.about":"情報・ライセンス","settings.page.general.body":"言語、表示、読みやすさ、エージェントの表示方法。","settings.page.notifications.body":"どのイベントを通知し、どう届けるか。","settings.page.policy.body":"新しいタスクが使うグローバル既定値です。エージェント別の値は各エージェントページにあります。","settings.page.access.body":"最近このサーバーに接続した主体と、外部公開の方法。","settings.page.storage.body":"記録された成果物、ローカルスナップショット、Proton Driveアップロード。","settings.page.system.body":"初期設定、診断、アプリケーションとランタイムの更新。","settings.searchPlaceholder":"設定を検索","settings.searchEmpty":"「{query}」に一致する設定はありません。","settings.navLabel":"設定項目","settings.backToList":"設定一覧","settings.changedCount":"未保存の変更 {count}件","settings.revert":"元に戻す","settings.close":"設定を閉じる","settings.providerTab.defaults":"実行既定値","settings.providerTab.account":"アカウント・接続","settings.providerTab.character":"キャラクター","settings.providerTab.runtime":"ランタイム","settings.providerTab.delegation":"委任","settings.provider.reconnect":"再接続","settings.provider.runtimeVersion":"ランタイム {version}","settings.provider.runtimeUnknown":"ランタイムのバージョン不明","settings.provider.apiProvider":"APIプロバイダー","settings.provider.notConnected":"未接続","settings.provider.pageBody":"{name} の既定値・アカウント・キャラクター・ランタイム・委任をここで管理します。","settings.section.language":"言語","settings.section.appearance":"表示","settings.section.accent":"アクセントカラー","settings.section.accentBody":"アクセントカラーと会話カードのスタイルです。どの選択でも背景は中立色のままです。","settings.section.agentDisplay":"エージェント表示","settings.section.reading":"読みやすさ","settings.section.behavior":"動作","settings.notifications.events":"イベント","settings.notifications.delivery":"配信方法","policy.defaultEffort":"既定の推論強度","policy.defaultAutomation":"既定の自動化レベル","policy.defaultAgentNote":"以下の推論強度と自動化レベルは既定エージェント（{name}）に適用されます。エージェント別の値は各エージェントページで変更します。","policy.delegationTitle":"委任ルール","storage.sections":"ストレージ項目","access.securityNote":"プロバイダーのログインは各エージェントページの「アカウント・接続」タブにあります。","workspace.rowMenu":"{name} のその他の操作","settings.provider.modelListNote":"ここで有効にしたモデルがタスク作成画面の選択肢になります。","settings.provider.delegationCompatible":"{name} は実行既定値のモデルと推論強度で委任作業を受け取ります。","settings.system.runtimeSummary":"管理対象のCLIランタイムです。エージェント別のランタイムカードは各エージェントページにあります。","settings.executionDefaultsLoadFailed":"サーバーの実行既定値を読み込めませんでした。再読み込みしてから保存してください。","settings.executionDefaultsUnavailable":"保存された実行モデルは利用できません。実行既定値で有効なモデルを選択してください。別のモデルには自動変更しません。"
,"nav.sidebar":"サイドバー","nav.agents":"エージェント","nav.more":"その他","nav.newTask":"新しいタスク","palette.open":"検索 · コマンド","palette.title":"コマンドパレット","palette.placeholder":"移動、新しいタスク、設定、最近のセッション…","palette.empty":"一致するコマンドはありません。","palette.group.navigate":"移動","palette.group.newTask":"新しいタスク","palette.group.settings":"設定","palette.group.recent":"最近のセッション","palette.newTaskWith":"{name} で新しいタスク","palette.openSettingsPage":"設定 › {name}","sidebar.workspaceCount":"ワークスペース {count}件","sidebar.quota":"使用量","sidebar.agentIdle":"待機","sessions.viewTab.all":"すべて","sessions.viewTab.active":"実行中","sessions.viewTab.waiting":"確認が必要","sessions.viewTab.failed":"失敗","sessions.viewTab.collaboration":"協働","sessions.filter":"フィルター","sessions.filterStatus":"状態","sessions.agentFilter":"エージェント","sessions.searchPlaceholder":"セッションを検索","sessions.searchHistory":"全履歴を検索","sessions.clearFilters":"フィルターを解除","sessions.removeFilter":"{label} フィルターを解除","sessions.group.running":"実行中","sessions.group.today":"今日","sessions.group.yesterday":"昨日","sessions.group.earlier":"それ以前","bulk.select":"選択","palette.shortcut":"⌘K","palette.escape":"Esc"
,"create.composerSentence":"{agent}が{workspace}で{automation}","create.agentToken":"エージェント・モデル","create.start":"タスクを開始","create.submitShortcut":"⌘Enter","create.advanced":"詳細","create.branch":"ブランチ","create.branchHelp":"作業スペースの現在のGitブランチに従います。新しいタスクからは変更できません。","create.planFirstHelp":"先に計画を立て、読み取り専用で進めます。","home.summaryLine":"{running}件のタスクを実行中 · {waiting}件が確認待ち","home.kpi.running":"実行中","home.kpi.completedToday":"今日完了","home.kpi.uncommitted":"未コミットのファイル","home.kpi.workers":"オンラインの Worker","home.needsAttention":"確認が必要","home.noAttention":"確認が必要なタスクはありません。","home.workspaceClean":"変更なし","home.noWorkspaces":"登録された作業スペースがありません。","home.newTaskIn":"この作業スペースで新しいタスク","home.open":"開く"
,"session.changedFilesChip":"変更ファイル {count}","session.panelOpen":"セッション一覧を開く","session.panelClose":"セッション一覧を閉じる","session.panelLabel":"セッション一覧","session.panelShowAll":"一覧ですべて表示 ({count})","session.panelOnListPage":"セッション画面には一覧がすでにあります"
,"avatar.slotLabel":"{provider}: {state} — 進行中・最近のタスクを表示","avatar.state.running":"作業中","avatar.state.waiting":"入力・承認待ち","avatar.state.failed":"失敗","avatar.state.done":"完了","avatar.state.stopped":"停止済み","avatar.state.idle":"休憩中","avatar.state.unseen":"未確認の結果","avatar.activeRow":"作業中のエージェント","avatar.pile":"休憩中のエージェント","avatar.moreActive":"作業中のエージェントをあと{count}件表示","avatar.pop.agents":"エージェント","avatar.pop.inProgress":"進行中","avatar.pop.noneInProgress":"進行中のタスクはありません。","avatar.pop.noneRecent":"最近のタスクはありません。","avatar.pop.recent":"最近のタスク","avatar.pop.settings":"アバター設定"
,"claudeBilling.title":"課金方式","claudeBilling.body":"Claudeタスクをサブスクリプションの上限で実行するか、ConsoleのAPIキー(月間APIクレジット)で実行するかを選びます。","claudeBilling.useApi":"APIクレジットで実行","claudeBilling.useApiBody":"オンにすると、次のClaudeリクエストからサブスクリプションではなくAPIキーに課金されます。Max・Teamの月間クレジットを受け取るConsole組織のキーを使ってください。","claudeBilling.apiKey":"Anthropic APIキー","claudeBilling.apiKeyReplace":"保存済みキー {hint} · 置き換えるには新しいキーを入力","claudeBilling.apiKeyHelp":"キーはこのサーバーにのみ保存され、再表示されません。","claudeBilling.apiKeyRequired":"APIクレジットに切り替える前にAPIキーを保存してください。","claudeBilling.saveKey":"キーを保存","claudeBilling.saveAndSwitch":"保存して切り替え","claudeBilling.clearKey":"キーを削除","claudeBilling.savedApi":"APIクレジットで実行します。次のClaudeリクエストから適用されます。","claudeBilling.savedSubscription":"サブスクリプションで実行します。次のClaudeリクエストから適用されます。","claudeBilling.remaining":"残りクレジット(推定)","claudeBilling.spent":"今回の周期の使用額","claudeBilling.spentSummary":"{since}から {spent} / {total} 使用 · 実行 {runs}回","claudeBilling.monthlyCredit":"月間クレジット(USD)","claudeBilling.resetDay":"更新日(毎月)","claudeBilling.saveCycle":"周期を保存","claudeBilling.cycleInvalid":"月間クレジットは0以上、更新日は1〜31の範囲で指定してください。","claudeBilling.estimateNote":"残り = 月間クレジット − 今回の周期の使用額です。Anthropicにはクレジット残高を返すAPIがないため計算で求めます。購入した追加クレジットは含まれません。","claudeBilling.openConsole":"Consoleの請求画面を開く","claudeBilling.environmentKey":"サーバー環境にANTHROPIC_API_KEYまたはANTHROPIC_AUTH_TOKENがあるため、サブスクリプションモードでもAPIに課金される場合があります。","claudeBilling.scopeNote":"このサーバーで実行するClaudeタスクにのみ適用されます。リモート実行ホストと対話型Claude Codeは変わりません。"
,"claudeBilling.spentSummaryOrganization":"{since}から組織全体で {spent} / {total} 使用","claudeBilling.sourceOrganization":"Console組織の実際の使用額(Admin APIコストレポート、約5分遅れ)に基づきます。","claudeBilling.sourceLocal":"WorkhouseがAPIモードで実行したタスクの費用だけを合計した値です。正確な値にはAdminキーを登録してください。","claudeBilling.sourceFallback":"組織の使用額を読み取れなかったため、Workhouseの実行分で計算しました。Adminキーを確認してください。","claudeBilling.adminKey":"Admin APIキー(任意)","claudeBilling.adminKeyHelp":"Console › 設定 › Admin keysで作成したsk-ant-adminキーを入れると、組織全体の実際の使用額を読み取ります。タスクの実行には使いません。","claudeBilling.quotaSpent":"今回の周期 {spent} / {total} 使用","claudeBilling.quotaCycle":"月間クレジット","claudeBilling.toggleLabel":"APIクレジット","claudeBilling.toggleNeedsKey":"先に設定 › Claude › アカウントでAPIキーを保存してください。","claudeBilling.toggleOnTitle":"次のメッセージからAPIクレジットに課金されます。すべてのClaudeセッションに適用されます。","claudeBilling.toggleOffTitle":"次のメッセージからサブスクリプションの上限を使います。すべてのClaudeセッションに適用されます。"
,"codexBilling.title":"課金方式","codexBilling.body":"CodexタスクをChatGPTプランの上限で実行するか、OpenAI Platform組織のAPIキー(月間APIクレジット)で実行するかを選びます。","codexBilling.useApi":"APIクレジットで実行","codexBilling.useApiBody":"オンにすると、次のCodexリクエストからChatGPTプランではなくAPIキーに課金されます。月間APIクレジットを受け取るPlatform組織のキーを使ってください。","codexBilling.apiKey":"OpenAI APIキー","codexBilling.apiKeyReplace":"保存済みのキー {hint} · 置き換えるには新しいキーを入力","codexBilling.apiKeyHelp":"キーはこのサーバーにのみ保存され、再表示されません。ChatGPTのサインインはそのまま残ります。","codexBilling.apiKeyRequired":"APIクレジットに切り替える前にAPIキーを保存してください。","codexBilling.saveKey":"キーを保存","codexBilling.saveAndSwitch":"保存して切り替え","codexBilling.clearKey":"キーを削除","codexBilling.savedApi":"APIクレジットで実行します。次のCodexリクエストから適用されます。","codexBilling.savedSubscription":"ChatGPTプランで実行します。次のCodexリクエストから適用されます。","codexBilling.remaining":"残りクレジット(推定)","codexBilling.spent":"今期の使用額","codexBilling.spentSummary":"{since}から {spent} / {total} 使用 · 実行 {runs}回","codexBilling.monthlyCredit":"月間クレジット(USD)","codexBilling.resetDay":"更新日(毎月)","codexBilling.saveCycle":"周期を保存","codexBilling.cycleInvalid":"月間クレジットは0以上、更新日は1〜31の範囲で指定してください。","codexBilling.rateInput":"入力 $/1M","codexBilling.rateCached":"キャッシュ入力 $/1M","codexBilling.rateOutput":"出力 $/1M","codexBilling.ratesHelp":"ローカル推定に使う100万トークンあたりの価格です。使用するモデルの価格に合わせてください。既定値は仮の値です。優先処理(高速モード)の実行は2倍で計算します。","codexBilling.ratesInvalid":"価格は0以上で指定してください。","codexBilling.saveRates":"価格を保存","codexBilling.estimateNote":"残り = 月間クレジット − 今期の使用額です。OpenAIにはクレジット残高のAPIがないため、Workhouseが計算します。正確な値はPlatformの請求画面で確認してください。","codexBilling.openConsole":"Platformの請求画面を開く","codexBilling.scopeNote":"このサーバーで実行するCodexタスクにのみ適用されます。リモート実行ホストとCodex CLI・IDEは変わりません。","codexBilling.spentSummaryOrganization":"{since}から組織全体で {spent} / {total} 使用","codexBilling.sourceOrganization":"Platform組織の実際の使用額(Admin APIのコスト、数分遅れる場合あり)に基づきます。","codexBilling.sourceLocal":"WorkhouseがAPIモードで実行したタスクだけを下の価格で合算した値です。正確に見るにはAdminキーを登録してください。","codexBilling.sourceFallback":"組織の使用額を読み取れなかったため、Workhouseの実行分で代わりに計算しました。Adminキーを確認してください。","codexBilling.adminKey":"Admin APIキー(任意)","codexBilling.adminKeyHelp":"Platform › Organization › Admin keysで作成したsk-adminキーを入れると、組織全体の実際の使用額を読み取ります。タスクの実行には使われません。","codexBilling.toggleNeedsKey":"先に 設定 › Codex › アカウント でAPIキーを保存してください。","codexBilling.toggleOnTitle":"次のメッセージからCodexはAPIクレジットに課金されます。すべてのCodexセッションに適用されます。","codexBilling.toggleOffTitle":"次のメッセージからChatGPTプランの上限を使います。すべてのCodexセッションに適用されます。"

,"speedCost.claude":"高速モードは同じOpusモデルを最大2.5倍速く実行する代わりに、単価が標準の2倍になります(Opus 5.5で入力$8・出力$40/MTok)。会話の途中でオンにすると、それまでの会話全体を高速モードの単価で一度読み直します。","speedCost.claudeSubscription":"サブスクリプションでは、プランの利用枠ではなく利用クレジット(追加課金)から直接差し引かれます。利用クレジットがオフの場合は動作しません。","speedCost.claudeApi":"APIクレジットを2倍の速さで消費します。Console組織に高速モードの権限がない場合は標準速度で再実行されます。","speedCost.claudeEstimate":"見積もり:今回の周期のAPI実行は平均 {standard}/回 → 高速モードで約 {fast}/回","speedCost.claudeEstimateNone":"見積もり:同じ作業を標準速度で実行した場合の約2倍","speedCost.codex":"高速は約1.5倍速くなる代わりに、サブスクリプションの利用枠を標準の2.5倍(購入クレジットは2倍)の速さで消費します。APIキーで実行する場合はAPIの優先処理単価が適用されます。","speedCost.codexEstimate":"見積もり:同じ作業量で利用枠を約1.7倍多く使います。","auth.connectLongLivedToken":"長期トークン(1年)で接続","auth.error.token_not_found":"トークンを読み取れませんでした。","auth.error.token_invalid_bearer":"発行されたトークンでClaudeを実行できませんでした(401 Invalid bearer token)。トークンは有効化していません。CLIの既知の問題の可能性があるため、通常ログインを使い続けるか、後で再検証してください。","auth.error.token_verification_failed":"トークンは保存しましたが確認実行に失敗したため、まだ使用していません。しばらくしてから「再検証」を押してください。","auth.error.token_store_failed":"トークンを安全に保存できませんでした。","auth.error.long_lived_token_invalid":"長期トークンの期限切れ/無効 — 再発行が必要","claudeToken.inUse":"長期トークンを使用中","claudeToken.stored":"長期トークン保存済み(未使用)","claudeToken.expiresOn":"期限 {date}","claudeToken.estimated":"推定","claudeToken.expiryUnknown":"期限不明","claudeToken.expired":"期限切れ — 再発行が必要","claudeToken.invalid":"長期トークンの期限切れ/無効 — 再発行が必要","claudeToken.unverified":"未検証 — 再検証が必要","claudeToken.verifyFailed":"検証失敗 — 再検証が必要","claudeToken.sourceApp":"このアプリで発行","claudeToken.sourceEnv":"環境変数 CLAUDE_CODE_OAUTH_TOKEN","claudeToken.activeCredential":"現在の実行資格情報: {name}","claudeToken.credentialAppToken":"長期トークン(アプリ発行)","claudeToken.credentialEnvToken":"長期トークン(環境変数)","claudeToken.credentialLogin":"通常ログイン","claudeToken.credentialApiKey":"APIキー(クレジット課金)","claudeToken.preference":"認証の優先順位","claudeToken.preferToken":"長期トークン優先","claudeToken.preferLogin":"通常ログイン優先","claudeToken.verify":"再検証","claudeToken.verifying":"検証中…","claudeToken.verifyOk":"長期トークンでClaudeの実行を確認しました。","claudeToken.delete":"長期トークンを削除","claudeToken.deleteConfirm":"保存された長期トークンを削除して通常ログインに戻しますか?\n\nローカルでのみ削除されます。サーバー側のトークンを無効にするには、claude.aiのアカウント設定で解除してください。","claudeToken.deleteNotice":"ローカルでのみ削除されます。サーバー側のトークンを無効にするには、claude.aiのアカウント設定で解除してください。","claudeToken.deleted":"長期トークンを削除しました。","claudeToken.issuedAtLabel":"発行日","claudeToken.issuedAtSave":"発行日を保存","claudeToken.issuedAtHelp":"このアプリで発行していないため発行日が不明です。発行日を入力すると1年基準で期限を推定します。","claudeToken.bannerSoon":"Claudeの長期トークンは{date}に期限切れになります({dday})。","claudeToken.bannerExpired":"Claudeの長期トークンが期限切れです。再発行が必要です。","claudeToken.bannerInvalid":"Claudeの長期トークンが期限切れか無効です。再発行が必要です。","claudeToken.bannerAction":"アカウント設定を開く","claudeToken.reissueRequired":"再発行が必要","activity.lastSeconds":"最終アクティビティ {seconds}秒前","activity.lastMinutes":"最終アクティビティ {minutes}分{seconds}秒前","activity.lastHours":"最終アクティビティ {hours}時間{minutes}分前","activity.stalled":"応答なし","activity.stalledDetail":"{time}の間、プロバイダーのイベント・出力・ファイル変更がありません。","activity.keepWaiting":"待ち続ける","activity.abnormalExit":"異常終了","activity.abnormalExitDetail":"作業プロセスが結果なしで終了しました。","activity.stallThreshold":"応答なし通知までの時間","activity.thresholdMinutes":"{minutes}分","activity.otherActivity":"その他のアクティビティ","task.stopActiveConfirm":"タスクは活発に進行中です。本当に停止しますか？",
  "nav.files": "ファイル",
  "panel.turn": "順番別",
  "panel.mine": "あなたの番",
  "panel.live": "実行中",
  "panel.recent": "最近",
  "home.askTitle": "何を任せますか？",
  "home.askPlaceholder": "やることを書いてください",
  "home.askAgent": "任せるエージェント",
  "home.askWorkspace": "ワークスペースを選択",
  "home.askOptions": "モデルと権限を変更",
  "home.replaceCreateDraft": "新しいタスク画面に書きかけの下書きがあります。ホームで入力した内容に置き換えますか？",
  "home.providerDisconnected": "選択した{provider}の接続が切れたため開始しませんでした。別のエージェントへ自動切替は行っていません。接続を確認するか別のエージェントを選択してください。",
  "home.markRead": "すべて既読",
  "home.turnWaiting": "返答を待っています",
  "home.turnFailed": "失敗して止まりました",
  "home.turnNew": "新しい結果",
  "home.turnClear": "今、返答が必要なものはありません。",
  "home.openFilesIn": "{name}のファイルを見る",
  "workspace.layoutPage": "画面に合わせて表示",
  "workspace.askLines": "{range}行目の修正を頼む",
  "model.often": "よく使う組み合わせ",
  "connection.lost": "接続が切れました。再接続中",
  "connection.verifying": "送信できたか確認中",
  "connection.reload": "再読み込み",
  "fatal.title": "画面でエラーが発生しました",
  "fatal.copy": "コピー",
  "fatal.copied": "コピーしました",
  "fatal.copyFailed": "コピーできませんでした",
  "fatal.reload": "再読み込み",
  "fatal.close": "閉じる",
  "error.NETWORK_UNREACHABLE": "サーバーに接続できませんでした。接続が戻ったらもう一度お試しください。",
  "error.REQUEST_NOT_DELIVERED": "接続が切れ、サーバーに届いていません。入力した文章は残っているので、もう一度送信してください。",
  "error.REQUEST_OUTCOME_UNKNOWN": "サーバーに届いたか確認できませんでした。二重送信を避けるため、先にセッションを確認してください。",
  "error.REQUEST_DELIVERED": "リクエストは届きましたが、結果を受信できませんでした。再読み込みして確認してください。",
  "error.REQUEST_ABANDONED": "接続が切れた後に遅れて届いたため、実行しませんでした。",
  "runOnPc.title": "PCで作業",
  "runOnPc.running": "{target}へ移動中",
  "runOnPc.done": "{target}で開始しました",
  "runOnPc.asking": "{target}で開始できませんでした",
  "runOnPc.uncertain": "{target}で開始したか確認できません",
  "runOnPc.step.waking": "PCを起動",
  "runOnPc.step.connecting": "PC Workerへの接続を確認",
  "runOnPc.step.checking": "両方のフォルダーを比較",
  "runOnPc.step.copying": "ファイルをコピー",
  "runOnPc.step.starting": "{target}で開始",
  "runOnPc.stay": "{source}で実行",
  "runOnPc.retry": "再試行",
  "runOnPc.lookAgain": "再確認",
  "runOnPc.hide": "閉じて待つ",
  "runOnPc.open": "セッションを開く",
  "runOnPc.waiting": "回答を待つPC作業",
  "runOnPc.more": "ほか{count}件",
  "runOnPc.copied": "ファイル{count}件をそろえました。",
  "runOnPc.excluded": "機密の可能性があるためコピーしなかったファイル{count}件",
  "runOnPc.truncated": "会話が長いため、古い部分はAIに渡していません。",
  "runOnPc.fromNext": "変更は次のリクエストから適用されます。",
  "runOnPc.nextOnPc": "次のリクエストからPCで続けます。",
  "runOnPc.nextOnServer": "次のリクエストからサーバーで続けます。",
  "runOnPc.reason.noDevice": "先に設定でPC Workerを接続してください。",
  "runOnPc.reason.provider": "PCで作業できるのはClaude、Codex、Antigravityだけです。",
  "runOnPc.reason.asleep": "PCがオフで、起動の設定がありません。",
  "runOnPc.reason.session": "Workhouseで開始したセッションだけ移動できます。",
  "runOnPc.movedTo": "ここから{target}で継続",
  "runOnPc.earlierCut": "さらに古い会話は元のセッションに残っています",
  "runOnPc.code.NO_DEVICE": "接続されたPCがありません。",
  "runOnPc.code.WAKE_FAILED": "PCを起動できませんでした。",
  "runOnPc.code.WAKE_UNCONFIGURED": "PCがオフで、起動の設定がありません。",
  "runOnPc.code.DEVICE_BUSY": "PCが別の電源要求を処理中です。少し待って再試行してください。",
  "runOnPc.code.WORKER_OFFLINE": "PC Workerが接続しませんでした。",
  "runOnPc.code.WORKER_OUTDATED": "フォルダーを移すにはPC Workerの更新が必要です。",
  "runOnPc.code.PROVIDER_UNAVAILABLE": "PCでこのAIを実行できません。インストールとログインを確認してください。",
  "runOnPc.code.CHANGED_SINCE": "移動中にファイルが変更されました。",
  "runOnPc.code.SOURCE_BUSY": "{source}の同じフォルダーで別のセッションが作業中です。",
  "runOnPc.code.TARGET_BUSY": "{target}の同じフォルダーで別のセッションが作業中です。",
  "runOnPc.code.START_FAILED": "セッションを開始できませんでした。",
  "runOnPc.code.START_UNKNOWN": "開始要求への応答がありません。2か所で同時に動かないよう、確認できるまでセッションを止めます。",
  "runOnPc.code.INTERRUPTED": "サーバーが再起動したため中断しました。",
  "runOnPc.code.MESSAGE_GONE": "待機中のメッセージが削除されました。",
  "runOnPc.code.MESSAGE_BLOCKED": "前のメッセージが届いたか未確認です。先に待機列で決めてください。",
  "runOnPc.code.FAILED": "移動中に問題が発生しました。",
  "error.SESSION_MOVED": "このセッションは別のコンピューターに移動しました。移動先のセッションを使ってください。",
  "error.SESSION_MOVING": "このセッションを別のコンピューターに移動中です。",
  "error.DEVICE_RUN_STATE": "今はその操作ができません。",
  "error.RUN_ON_PC_NODEVICE": "接続されたPCがありません。",
  "error.RUN_ON_PC_PROVIDER": "PCで作業できるのはClaude、Codex、Antigravityだけです。",
  "error.RUN_ON_PC_SESSION": "Workhouseで開始したセッションだけ移動できます。",
  "session.codeChanges": "コード変更 {count}件",
  "session.existingFiles": "既存ファイル {count}件",
  "session.existingFilesDetail": "AI作業の変更記録にない、またはコードではないファイルです。整理の対象にせず、そのまま残します。",
  "session.noCodeChanges": "AIが変更したコードファイルはありません。",
  "home.reclaimable": "整理で{size}",
  "leftovers.title": "作業フォルダーの整理",
  "leftovers.body": "AIが作ったバックアップやログは作業フォルダー、APKなどの成果物は完成版フォルダーにまとめます。すべてのワークスペースに自動で適用されます。",
  "leftovers.reclaimable": "整理で空く容量 {size}",
  "leftovers.auto": "7日過ぎたフォルダーを自動削除",
  "leftovers.autoBody": "作業フォルダーと古い完成版だけを削除します。現在と直前のバージョン、元のフォルダーのファイルは削除しません。",
  "leftovers.autoOn": "自動削除はオンです。",
  "leftovers.autoOff": "一覧を作るだけで、何も削除しません。",
  "leftovers.autoConfirm": "7日間使っていない作業フォルダーと古い完成版を自動で削除しますか？削除したファイルは元に戻せません。",
  "leftovers.notChecked": "未確認",
  "leftovers.offline": "未接続",
  "leftovers.unsupported": "PC Workerの更新が必要",
  "leftovers.failed": "確認できませんでした",
  "leftovers.checking": "確認中…",
  "leftovers.planned": "整理対象 {count}件",
  "leftovers.plannedNone": "今整理するフォルダーはありません。",
  "leftovers.kept": "残すフォルダー {count}件",
  "leftovers.existing": "既存ファイル {count}件 · {size}",
  "leftovers.existingPartial": "既存ファイル {count}件以上 · {size}以上",
  "leftovers.existingGit": "元のフォルダーにあった未コミットのファイルです。一覧だけで、移動も削除もしません。",
  "leftovers.existingNames": "Gitではないフォルダーなので、名前で見つけたバックアップ・圧縮・インストール・ログのファイルです。移動も削除もしません。",
  "leftovers.files": "{count}件",
  "leftovers.reason.unknownSource": "出所不明",
  "leftovers.reason.keptVersion": "現在または直前のバージョン",
  "leftovers.reason.active": "作業が使用中または待機中",
  "leftovers.reason.recent": "7日経っていません",
  "leftovers.reason.link": "別の場所とつながっています",
  "leftovers.reason.unverified": "安全か確認できませんでした",
  "runOnPc.reason.onDevice": "すでにPCにあるワークスペースです。",
  "runOnPc.reason.outdated": "PC Workerを更新すると使えます。",
  "runOnPc.createBody": "フォルダーをPCへコピーし、リクエストが終わるたびに変更をサーバーへ戻します。",
  "runOnPc.folder": "移すフォルダー",
  "runOnPc.wholeWorkspace": "ワークスペース全体",
  "runOnPc.folderChange": "フォルダーを選ぶ",
  "runOnPc.folderDone": "このフォルダーにする",
  "runOnPc.folderUp": "上のフォルダー",
  "runOnPc.folderLooking": "フォルダーを探しています",
  "runOnPc.folderNone": "まだ選んでいません",
  "runOnPc.folderAsk": "どのフォルダーで作業しますか？",
  "runOnPc.folderFirst": "移すフォルダーを先に選んでください。",
  "runOnPc.because.session": "このセッションが変更したファイルがあります",
  "runOnPc.because.used": "このセッションが主に作業したフォルダーです",
  "runOnPc.because.project": "リクエストに出てきたプロジェクトのフォルダーです",
  "runOnPc.folderServer": "公開やアップロードなど、サーバーで行う作業のようです。PCで行うにはフォルダーを選んでください。",
  "runOnPc.fresh": "最新版を取得して新しいフォルダーで開始",
  "runOnPc.always": "このワークスペースは常にPCで",
  "runOnPc.folderLater": "依頼を書くとフォルダーを探します",
  "runOnPc.folderStays": "サーバーで開始します",
  "runOnPc.staysHint": "ライブ反映やアップロードなど、サーバーで行う作業のようです。PCで行うにはフォルダーを選んでください。",
  "runOnPc.folderAskStarts": "選ぶとすぐに開始します。",
  "runOnPc.staysNote": "サーバーで行う作業のようなので、サーバーで開始しました。",
  "runOnPc.because.workspace": "ワークスペース全体が1つのプロジェクトです",
  "runOnPc.homeMark": "PC",
  "runOnPc.homeAlways": "新しいセッションをPCで開始します。フォルダーが分からないときは先に確認します。",
  "pcProjects.alwaysBody": "フォルダーが明らかなら確認せずに開始し、分からないときだけ確認します。サーバーに残す作業はサーバーで行います。",
  "runOnPc.previewTogether": "作業するフォルダー: {names}",
  "runOnPc.previewReads": "読み取り用に一緒に送るフォルダー: {names}",
  "runOnPc.aside": "PCに残っていた変更{count}件を別に保管しました。サーバーには送らず、削除もしていません。",
  "runOnPc.asideSeen": "確認しました",
  "pcProjects.joins": "別のプロジェクトのフォルダーと一緒に送る（例: 表紙の作業）",
  "pcProjects.fresh": "最新版を取得して新しいフォルダーで開始",
  "pcProjects.freshLabel": "ボタンの文言",
  "pcProjects.freshPrefix": "新しいフォルダー名の先頭（後ろに日付が付きます）",
  "pcProjects.freshCommand": "取得するスクリプト（ワークスペース内の .js、.cjs、.mjs と引数）",
  "pcProjects.title": "PC作業のプロジェクト",
  "pcProjects.body": "リクエストに出てきた名前からフォルダーを探します。2回選んだフォルダーと名前は自動で覚えます。",
  "pcProjects.workspace": "ワークスペース",
  "pcProjects.name": "名前",
  "pcProjects.aliases": "別名",
  "pcProjects.folders": "変更するフォルダー（1行目が既定）",
  "pcProjects.reads": "読み取りだけのフォルダー",
  "pcProjects.copies": "コピー（自動では選びません）",
  "pcProjects.ask": "毎回確認する",
  "pcProjects.perLine": "1行に1つ",
  "pcProjects.serverWords": "サーバーに残す作業の語句",
  "pcProjects.add": "プロジェクトを追加",
  "pcProjects.remove": "削除",
  "pcProjects.save": "保存",
  "pcProjects.saved": "保存しました。",
  "pcProjects.empty": "プロジェクトはまだありません。",
  "pcProjects.new": "新しいプロジェクト",
  "runOnPc.because.request": "リクエストに出てきたフォルダーです",
  "runOnPc.because.recent": "最近PCで作業しました",
  "runOnPc.previewHeld": "大きなファイル{count}件（{size}）は一覧だけを送り、作業に必要なときに取り寄せます。",
  "runOnPc.heldNow": "大きなファイル{count}件（{size}）はサーバーにだけあります。PCの作業が必要なときに取り寄せます。",
  "runOnPc.sendWhole": "大きなファイルもすべて送る",
  "runOnPc.folderEmpty": "下位フォルダーはありません",
  "runOnPc.counting": "ファイル数と容量を確認中",
  "runOnPc.previewSize": "ファイル{files}件 · {size}",
  "runOnPc.previewChanged": "変更したファイルだけコピーします。",
  "runOnPc.previewSecrets": "機密のため除外: {names}",
  "runOnPc.previewService": "サービスのデータのため除外: {names}",
  "runOnPc.comparing": "ファイルを比較中",
  "followup.sending": "送信しています。",
  "followup.sendingShort": "送信中",
  "followup.sendingToPc": "PCへ送信しています。先にファイルをそろえるため、1分ほどかかることがあります。",
  "followup.syncing": "PCとファイルをそろえています。終わるとすぐに始まります。",
  "followup.syncingCount": "PCとファイルをそろえています。終わるとすぐに始まります。ファイル {files}/{total}件",
  "followup.queueing": "キューに追加しています。",
  "followup.verifying": "接続が切れたため、届いたか確認しています。入力した文はそのまま残っています。",
  "followup.checking": "前に送った文が届いたか確認しています。終わると送信できます。",
  "followup.busyElsewhere": "別の操作を処理しています。終わると送信できます。",
  "followup.failed": "送信できませんでした。",
  "followup.notReady": "セッションがまだ開始中です。少し待ってからもう一度押してください。",
  "followup.queueBusy": "キューが別のメッセージを処理しています。少し待ってからもう一度押してください。",
  "followup.stopping": "停止中",
  "runOnPc.progress": "{percent}% · ファイル{files}/{totalFiles}件 · {size}/{totalSize}",
  "runOnPc.resumes": "中断しても、次回は続きからコピーします。",
  "runOnPc.returnAsks": "PCから戻ったファイルを確認してください",
  "runOnPc.conflictBody": "両方で変更されたファイルが{count}件あります。残すほうを選んでください。",
  "runOnPc.conflictMore": "表示しきれない{count}件は「すべて」ボタンで選んだ側に従います。",
  "runOnPc.sideServer": "サーバー",
  "runOnPc.sidePc": "PC",
  "runOnPc.allServer": "すべてサーバー",
  "runOnPc.allPc": "すべてPC",
  "runOnPc.versionDeleted": "削除済み",
  "runOnPc.keptWeek": "置き換える前のファイルは7日間保管します。",
  "runOnPc.applyChoices": "選んだ内容で合わせる",
  "runOnPc.deletedServer": "サーバーでファイル{count}件が削除されました。PCでも削除しますか？",
  "runOnPc.deletedPc": "PCでファイル{count}件が削除されました。サーバーでも削除しますか？",
  "runOnPc.deletedApply": "同じように削除",
  "runOnPc.deletedRestore": "ファイルを復元",
  "runOnPc.folders": "PCへ移したフォルダー",
  "runOnPc.foldersBody": "「PCで作業」をオンにするとフォルダーが自動で作られます。機密ファイル、ビルド結果、.gitはコピーしません。",
  "runOnPc.foldersNoDevice": "先に上でPC Workerを選んでください。",
  "runOnPc.stateOnPc": "PCで作業中のため、サーバーのフォルダーはロックされています。",
  "runOnPc.stateOffline": "PCとの接続が切れています。",
  "runOnPc.stateLeft": "まだ戻っていないファイルが{count}件。接続すると続けます。",
  "runOnPc.stateLeftUnknown": "PCに残った変更は接続後に確認します。",
  "runOnPc.stateReleased": "サーバーで作業できます。PCの変更は接続後に比較します。",
  "runOnPc.stateEqual": "最後にそろえた時刻: {time}",
  "runOnPc.stateNever": "まだコピーしていません。",
  "runOnPc.lastReturned": "最後に戻した時刻: {time}",
  "runOnPc.release": "サーバーでの作業を許可",
  "runOnPc.releaseBody": "待たずにサーバーで作業するときだけ押してください。両方で変わったファイルは後で確認します。",
  "runOnPc.syncNow": "今すぐそろえる",
  "runOnPc.forget": "連携を解除",
  "runOnPc.history": "移動の記録",
  "runOnPc.historyCounts": "コピー{copied}、削除{removed}",
  "runOnPc.undo": "元に戻す",
  "runOnPc.undoneMark": "元に戻しました",
  "runOnPc.undone": "ファイル{count}件を元に戻しました。",
  "runOnPc.undoneLeft": "その後変更されたため残したファイル: {names}",
  "runOnPc.general": "一般のPCワークスペース",
  "runOnPc.generalBody": "サーバーのフォルダーと関係ない新しい作業をPCで行うときに使います。",
  "runOnPc.generalMake": "作成",
  "runOnPc.generalName": "PC作業",
  "runOnPc.generalDone": "準備できました: {path}",
  "runOnPc.code.CONFLICT": "両方で同じファイルが変更されたため止めました。何も上書きしていません。",
  "runOnPc.code.MANY_DELETED": "片方で多くのファイルが削除されたため止めました。",
  "runOnPc.code.BLOCKED": "リンクや別の種類のファイルがあり、書き込めない場所があります。",
  "runOnPc.code.NO_SPACE": "ディスクの空きが足りません。",
  "runOnPc.code.NOT_WRITABLE": "書き込み権限のないフォルダーかファイルがあります。",
  "runOnPc.code.SPACE_TAKEN": "PCのworkhouseフォルダーに別のファイルがあります。名前を変えるか空にしてください。",
  "runOnPc.code.FOLDER_GONE": "フォルダーがなくなりました。",
  "runOnPc.code.FOLDER_LIVE": "稼働中のサービスのフォルダーなので移せません。下位フォルダーを選んでください。",
  "runOnPc.code.FOLDER_CONTAINER": "コンテナーがデータを書き込むフォルダーのため、上位フォルダーも含めて移せません。別のフォルダーを選んでください。",
  "runOnPc.code.FOLDER_DOCKER_DENIED": "Dockerを確認する権限がなく、使用中か分からないため移しません。サーバーのアカウントにDockerの権限を付けてください。",
  "runOnPc.code.FOLDER_DOCKER_UNKNOWN": "Dockerの一覧を確認できず、使用中か分からないため移しません。Dockerの状態を確認してください。",
  "runOnPc.unreadPc": "PCで読み取れず、両方ともそのまま残したもの: {names}",
  "runOnPc.unreadServer": "サーバーで読み取れず、両方ともそのまま残したもの: {names}",
  "runOnPc.previewReadBy": "コンテナー{names}がこのフォルダーを読み込みます。戻ったファイルはすぐ反映されます。",
  "runOnPc.code.FOLDER_NOT_ALLOWED": "リンクか機密フォルダーのため移せません。",
  "runOnPc.code.FOLDER_NOT_FOUND": "このフォルダーのPC連携は解除されています。",
  "runOnPc.code.PROVIDER_SIGNED_OUT": "PCでこのAIにログインしていません。PCでログインしてから再試行してください。",
  "error.RUN_ON_PC_ONDEVICE": "すでにPCにあるワークスペースです。",
  "error.RUN_ON_PC_OUTDATED": "PC Workerの更新が必要です。",
  "error.RUN_ON_PC_ASK": "フォルダーが分からないため、まだ開始していません。フォルダーを選んでください。",
  "error.RUN_ON_PC_STAYS": "サーバーで行う作業のようなので、PCでは開始しませんでした。",
  "error.FOLDER_ON_PC": "PCで作業中のフォルダーです: {name}。終わると自動で開きます。急ぐ場合は設定の「PCへ移したフォルダー」で解除できます。",
  "error.FOLDER_SYNCING": "ファイルをそろえています。少し待って再送してください。",
  "error.FOLDER_QUESTION": "両方で変更されたファイルがあります。先に設定の「PCへ移したフォルダー」で選んでください。",
  "error.FOLDER_SERVER_BUSY": "サーバーの同じフォルダーで別のセッションが作業中です。",
  "error.FOLDER_BUSY": "このフォルダーで作業中のセッションがあります。",
  "error.FOLDER_NOT_FOUND": "このフォルダーのPC連携は解除されています。",
  "error.FOLDER_NOT_ALLOWED": "リンクか機密フォルダーのため移せません。",
  "error.FOLDER_GONE": "フォルダーがなくなりました。",
  "error.FOLDER_LIVE": "稼働中のサービスのフォルダーなので移せません。下位フォルダーを選んでください。",
  "error.FOLDER_CONTAINER": "コンテナー{name}が{path}にデータを書き込むため移せません。別のフォルダーを選んでください。",
  "error.FOLDER_DOCKER_DENIED": "Dockerを確認する権限がなく、使用中か分からないため移しません。サーバーのアカウントにDockerの権限を付けてください。",
  "error.FOLDER_DOCKER_UNKNOWN": "Dockerの一覧を確認できず、使用中か分からないため移しません。Dockerの状態を確認してください。",
  "error.FOLDER_NO_QUESTION": "すでに解決済みです。",
  "error.FOLDER_CHOICE_MISSING": "すべてのファイルで残すほうを選んでください。",
  "error.FOLDER_UNDO_GONE": "保管期間が過ぎたか、すでに元に戻しています。",
  "error.FOLDER_CHANGED_SINCE": "そろえている間にファイルが変わりました。再送してください。",
  "error.FOLDER_NO_SPACE": "ディスクの空きが足りません。",
  "error.FOLDER_NOT_WRITABLE": "書き込み権限のないファイルがあります: {files}",
  "error.FOLDER_BLOCKED": "リンクがあり書き込めない場所があります: {files}",
  "error.FOLDER_FAILED": "ファイルをそろえられませんでした。再試行してください。",
  "error.SPACE_TAKEN": "PCのworkhouseフォルダーに別のファイルがあります。",
  "error.ANTIGRAVITY_CLOUD_REMOTE": "Google Cloudを使うAntigravityはサーバーでのみ動きます。アカウント方式ならPCでも使えます。",
  "runOnPc.forgetBody": "ファイルは両方に残りますが、このフォルダーのPCセッションはサーバーへ移せなくなります。連携を解除しますか？",
  "turnBreak.interrupted": "接続が切れて止まりました",
  "turnBreak.interruptedDetail": "ここまで受け取った内容です。「続ける」を押すと同じ会話で再開します。",
  "turnBreak.disconnected": "PCの再接続を待っています",
  "turnBreak.disconnectedDetail": "作業はPCで続いている可能性があります。再接続後、抜けた部分も補います。",
  "turnBreak.receiving": "残りの回答を受信しています",
  "turnBreak.receivingDetail": "作業は終わりましたが、回答がまだ届ききっていません。",
  "recovery.continueBody": "残りの作業を同じ会話で続けます。",
  "recovery.continue": "続ける"
} satisfies Record<TranslationKey, string>;
