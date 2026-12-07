// ==================== 应用状态和配置 ====================
const AppState = {
    // 单词数据
    wordList: [],
    groups: [],
    wrongWordsBook: [],
    learningHistory: [],
    
    // 练习状态
    practiceWords: [],
    currentWordIndex: 0,
    practiceStats: {
        correct: 0,
        incorrect: 0,
        total: 0,
        wrongWords: [],
        consecutiveCorrect: 0,
        longestStreak: 0,
        startTime: null,
        newWordsCount: 0,
        reviewWordsCount: 0,
        reviewCorrect: 0,
        reviewIncorrect: 0
    },
    currentPracticeDirection: 'en2zh',
    currentExportType: 'selected',
    currentExportSource: 'words',
    
    // 计时器
    timerInterval: null,
    remainingTime: 30,
    
    // 分组管理
    currentGroupId: 1,
    currentWordId: 1,
    managingGroupId: null,
    renamingGroupId: null,
    editingWordIndex: null,
    editingGroupId: null,
    
    // 语音系统
    voiceSupported: false,
    browserVoices: [],
    networkStatus: {
        online: navigator.onLine,
        youdao: false,
        google: false
    },
    currentVoiceEngine: 'youdao',
    voiceSettings: {
        browser: {
            rate: 1,
            pitch: 1,
            volume: 1,
            voice: null
        },
        youdao: {
            accent: '2',
            speed: 5
        },
        google: {
            lang: 'en-US',
            speed: 1
        }
    },
    
    // 主题
    currentTheme: 'light',
    
    // Toast通知（10处NotificationManager调用此方法，但它是懒挂接）
    showToast(msg, type) {
        if (typeof Utils !== 'undefined' && Utils.showNotification) {
            Utils.showNotification(msg, type);
        } else {
            // 降级
            console.log(`[toast] ${type}: ${msg}`);
        }
    }
};

// ==================== DOM元素引用 ====================
const DOM = {};

// 初始化 DOM 元素引用（在 DOMContentLoaded 后调用）
function initDOM() {
    // 主要容器
    DOM.wordInput = document.getElementById('wordInput');
    DOM.wordListContainer = document.getElementById('wordListContainer');
    DOM.practiceModal = document.getElementById('practiceModal');
    
    // 模态框
    DOM.resultModal = document.getElementById('resultModal');
    DOM.exportModal = document.getElementById('exportModal');
    DOM.groupManageModal = document.getElementById('groupManageModal');
    DOM.renameGroupModal = document.getElementById('renameGroupModal');
    DOM.editWordModal = document.getElementById('editWordModal');
    
    // 音频
    DOM.audioPlayer = document.getElementById('audioPlayer');
    DOM.googleTTSFrame = document.getElementById('googleTTSFrame');
    
    // 计时器
    DOM.timerDisplay = document.getElementById('timerDisplay');
    DOM.timerContainer = document.getElementById('timerContainer');
    
    // 练习相关
    DOM.currentWord = document.getElementById('currentWord');
    DOM.answerInput = document.getElementById('answerInput');
    DOM.feedback = document.getElementById('feedback');
    DOM.practiceModal = document.getElementById('practiceModal');

    // 练习控制
    DOM.practiceMode = document.getElementById('practiceMode');
    DOM.practiceDirection = document.getElementById('practiceDirection');
    DOM.practiceOrder = document.getElementById('practiceOrder');
    DOM.practiceHint = document.getElementById('practiceHint');
    DOM.practiceScope = document.getElementById('practiceScope');
    DOM.practiceGroupSelect = document.getElementById('practiceGroupSelect');
    DOM.practiceSmallGroupSelect = document.getElementById('practiceSmallGroupSelect');
    DOM.practiceCount = document.getElementById('practiceCount');
    DOM.practiceCountMinus = document.getElementById('practiceCountMinus');
    DOM.practiceCountPlus = document.getElementById('practiceCountPlus');
    DOM.checkAnswerBtn = document.getElementById('checkAnswerBtn');
    DOM.showAnswerBtn = document.getElementById('showAnswerBtn');
    DOM.nextWordBtn = document.getElementById('nextWordBtn');
    DOM.skipBtn = document.getElementById('skipBtn');
    DOM.inputModeButtons = document.getElementById('inputModeButtons');
    DOM.choiceModeButtons = document.getElementById('choiceModeButtons');
    DOM.choiceOptionsContainer = document.getElementById('choiceOptionsContainer');
    DOM.helpLetterBtn = document.getElementById('helpLetterBtn');
    DOM.manualJudgment = document.getElementById('manualJudgment');
    DOM.markAsNotMasteredContainer = document.getElementById('markAsNotMasteredContainer');
    DOM.spellingHint = document.getElementById('spellingHint');
    DOM.practiceProgress = document.getElementById('practiceProgress');
    DOM.enableVoice = document.getElementById('enableVoice');
    DOM.enableTimer = document.getElementById('enableTimer');
    DOM.excludeMastered = document.getElementById('excludeMastered');
    DOM.wrongWordsList = document.getElementById('wrongWordsList');
    DOM.resultWrongWordsList = document.getElementById('resultWrongWordsList');
    DOM.timerDuration = document.getElementById('timerDuration');
    DOM.enableAutoAdvance = document.getElementById('enableAutoAdvance');
    DOM.autoAdvanceDelay = document.getElementById('autoAdvanceDelay');

    // 闪卡
    DOM.flashcardContainer = document.getElementById('flashcardContainer');
    DOM.flashcardFront = document.getElementById('flashcardFront');
    DOM.flashcardBack = document.getElementById('flashcardBack');
    DOM.flashcardButtons = document.getElementById('flashcardButtons');
    DOM.flashcardWord = document.getElementById('flashcardWord');
    DOM.flashcardTranslation = document.getElementById('flashcardTranslation');
    
    // 统计
    DOM.totalWords = document.getElementById('totalWords');
    DOM.selectedWords = document.getElementById('selectedWords');
    DOM.practiceWords = document.getElementById('practiceWords');
    
    // 错题本
    DOM.wrongWordsTotal = document.getElementById('wrongWordsTotal');
    DOM.wrongWordsReview = document.getElementById('wrongWordsReview');
    DOM.wrongWordsMastered = document.getElementById('wrongWordsMastered');
    
    // 练习统计
    DOM.practiceCorrect = document.getElementById('practiceCorrect');
    DOM.practiceIncorrect = document.getElementById('practiceIncorrect');
    DOM.practiceRemaining = document.getElementById('practiceRemaining');
    DOM.practiceAccuracy = document.getElementById('practiceAccuracy');
    
    // 最终统计
    DOM.finalCorrect = document.getElementById('finalCorrect');
    DOM.finalIncorrect = document.getElementById('finalIncorrect');
    DOM.finalAccuracy = document.getElementById('finalAccuracy');
    DOM.finalTotal = document.getElementById('finalTotal');
    DOM.finalCorrectCount = document.getElementById('finalCorrectCount');
    DOM.finalIncorrectCount = document.getElementById('finalIncorrectCount');
    DOM.finalLongestStreak = document.getElementById('finalLongestStreak');
    DOM.finalDuration = document.getElementById('finalDuration');
    DOM.finalNewWords = document.getElementById('finalNewWords');
    DOM.finalReviewWords = document.getElementById('finalReviewWords');
    DOM.finalReviewAccuracy = document.getElementById('finalReviewAccuracy');
    DOM.finalWrongCount = document.getElementById('finalWrongCount');
    DOM.resultAccuracyBar = document.getElementById('resultAccuracyBar');
    DOM.resultMasterySection = document.getElementById('resultMasterySection');
    DOM.resultWrongSection = document.getElementById('resultWrongSection');
    
    // 主题切换
    DOM.themeToggle = document.getElementById('themeToggle');
    DOM.appearanceToggle = document.getElementById('appearanceToggle');
    DOM.appearanceModal = document.getElementById('appearanceModal');
    DOM.closeAppearanceBtn = document.getElementById('closeAppearanceBtn');
    DOM.customBgColor = document.getElementById('customBgColor');
    DOM.customCardColor = document.getElementById('customCardColor');
    DOM.customStatColor = document.getElementById('customStatColor');
    DOM.customPracticeColor = document.getElementById('customPracticeColor');
    DOM.customCardOpacity = document.getElementById('customCardOpacity');
    DOM.customCardOpacityValue = document.getElementById('customCardOpacityValue');
    DOM.customBgImage = document.getElementById('customBgImage');
    DOM.customBgOpacity = document.getElementById('customBgOpacity');
    DOM.customBgOpacityValue = document.getElementById('customBgOpacityValue');
    DOM.customBgSize = document.getElementById('customBgSize');
    DOM.customBgRepeat = document.getElementById('customBgRepeat');
    DOM.customBgMotion = document.getElementById('customBgMotion');
    DOM.appearancePreview = document.getElementById('appearancePreview');
    DOM.resetAppearanceBtn = document.getElementById('resetAppearanceBtn');
    DOM.saveAppearanceBtn = document.getElementById('saveAppearanceBtn');
    
    // 键盘快捷键相关
    DOM.searchInput = document.getElementById('searchInput');
    DOM.startPracticeBtn = document.getElementById('startPracticeBtn');
    DOM.exportSelectedBtn = document.getElementById('exportSelectedBtn');
    DOM.voiceBtn = document.getElementById('voiceBtn');

    DOM.addSelectedToGroupBtn = document.getElementById('addSelectedToGroupBtn');
    DOM.backupFileInput = document.getElementById('backupFileInput');
    DOM.choiceSkipBtn = document.getElementById('choiceSkipBtn');
    DOM.choiceVoiceBtn = document.getElementById('choiceVoiceBtn');
    DOM.clearAllDataBtn = document.getElementById('clearAllDataBtn');
    DOM.clearBtn = document.getElementById('clearBtn');
    DOM.clearMasteredBtn = document.getElementById('clearMasteredBtn');
    DOM.clearSearchBtn = document.getElementById('clearSearchBtn');
    DOM.closeGroupManageBtn = document.getElementById('closeGroupManageBtn');
    DOM.closeGroupManageTopBtn = document.getElementById('closeGroupManageTopBtn');
    ['groupWorkspaceBody', 'groupContextLabel', 'showAllGroupWordsBtn', 'groupSearchInput',
     'clearGroupSearchBtn', 'groupViewSummary', 'groupPagination', 'practiceCurrentGroupBtn'].forEach(id => {
        DOM[id] = document.getElementById(id);
    });
    DOM.closeModalBtn = document.getElementById('closeModalBtn');
    DOM.createGroupBtn = document.getElementById('createGroupBtn');
    DOM.deselectAllBtn = document.getElementById('deselectAllBtn');
    DOM.dictInput = document.getElementById('dictInput');
    DOM.dictSearchBtn = document.getElementById('dictSearchBtn');
    DOM.editCancelBtn = document.getElementById('editCancelBtn');
    DOM.editWordForm = document.getElementById('editWordForm');
    DOM.endPracticeBtn = document.getElementById('endPracticeBtn');
    DOM.exportAllBtn = document.getElementById('exportAllBtn');
    DOM.exportBackupBtn = document.getElementById('exportBackupBtn');
    DOM.exportCancelBtn = document.getElementById('exportCancelBtn');
    DOM.exportConfirmBtn = document.getElementById('exportConfirmBtn');
    DOM.exportWrongBtn = document.getElementById('exportWrongBtn');
    DOM.fileInput = document.getElementById('fileInput');
    DOM.flashcard = document.getElementById('flashcard');
    DOM.flashcardDontKnowBtn = document.getElementById('flashcardDontKnowBtn');
    DOM.flashcardKnowBtn = document.getElementById('flashcardKnowBtn');
    DOM.flashcardHalfBtn = document.getElementById('flashcardHalfBtn');
    DOM.flashcardProgress = document.getElementById('flashcardProgress');
    DOM.flashcardVoiceRow = document.getElementById('flashcardVoiceRow');
    DOM.flashcardVoiceBtn = document.getElementById('flashcardVoiceBtn');
    DOM.dictationArea = document.getElementById('dictationArea');
    DOM.dictationWordDisplay = document.getElementById('dictationWordDisplay');
    DOM.dictationReplayBtn = document.getElementById('dictationReplayBtn');
    DOM.groupSelectionContainer = document.getElementById('groupSelectionContainer');
    DOM.importBackupBtn = document.getElementById('importBackupBtn');
    DOM.loadCET4Btn = document.getElementById('loadCET4Btn');
    DOM.loadCET6Btn = document.getElementById('loadCET6Btn');
    DOM.loadGaokaoBtn = document.getElementById('loadGaokaoBtn');
    DOM.loadKaoyanBtn = document.getElementById('loadKaoyanBtn');
    DOM.loadSatBtn = document.getElementById('loadSatBtn');
    DOM.loadToeflBtn = document.getElementById('loadToeflBtn');
    DOM.markAsNotMasteredBtn = document.getElementById('markAsNotMasteredBtn');
    DOM.markCorrectBtn = document.getElementById('markCorrectBtn');
    DOM.markIncorrectBtn = document.getElementById('markIncorrectBtn');
    DOM.newPracticeBtn = document.getElementById('newPracticeBtn');
    DOM.parseBtn = document.getElementById('parseBtn');
    DOM.practiceAllBtn = document.getElementById('practiceAllBtn');
    DOM.practiceWrongBtn = document.getElementById('practiceWrongBtn');
    DOM.practiceWrongOnlyBtn = document.getElementById('practiceWrongOnlyBtn');
    DOM.randomPracticeBtn = document.getElementById('randomPracticeBtn');
    DOM.removeSelectedWordsBtn = document.getElementById('removeSelectedWordsBtn');
    DOM.renameCancelBtn = document.getElementById('renameCancelBtn');
    DOM.renameConfirmBtn = document.getElementById('renameConfirmBtn');
    DOM.reviewWrongBtn = document.getElementById('reviewWrongBtn');
    DOM.selectAllBtn = document.getElementById('selectAllBtn');
    DOM.selectionProgress = document.getElementById('selectionProgress');
    DOM.resultRingFill = document.getElementById('resultRingFill');
    DOM.practiceDirectionOption = document.getElementById('practiceDirectionOption');
    DOM.appSplash = document.getElementById('app-splash');
    DOM.smallGroupSelectionContainer = document.getElementById('smallGroupSelectionContainer');
    DOM.srFilterDueBtn = document.getElementById('srFilterDueBtn');
    DOM.srResetBtn = document.getElementById('srResetBtn');
    DOM.streakContainer = document.getElementById('streakContainer');
    DOM.dailyGoalTarget = document.getElementById('dailyGoalTarget');
    DOM.dailyGoalProgress = document.getElementById('dailyGoalProgress');
    DOM.dailyGoalCount = document.getElementById('dailyGoalCount');
    DOM.dailyGoalStatus = document.getElementById('dailyGoalStatus');
    DOM.dailyGoalCaption = document.getElementById('dailyGoalCaption');
    DOM.dailyGoalPracticeBtn = document.getElementById('dailyGoalPracticeBtn');

    DOM.testVoiceBtn = document.getElementById('testVoiceBtn');
    DOM.trendChart = document.getElementById('trendChart');
    DOM.trendStats = document.getElementById('trendStats');







    DOM.backToSmallGroupsListBtn = document.getElementById('backToSmallGroupsListBtn');
    DOM.browserParams = document.getElementById('browser-params');
    DOM.browserPitch = document.getElementById('browser-pitch');
    DOM.browserRate = document.getElementById('browser-rate');
    DOM.browserVoices = document.getElementById('browser-voices');
    DOM.browserVoicesContainer = document.getElementById('browser-voices-container');
    DOM.browserVolume = document.getElementById('browser-volume');
    DOM.choiceOptions = document.getElementById('choiceOptions');
    DOM.dictSearchHistory = document.getElementById('dictSearchHistory');
    DOM.dictionaryResult = document.getElementById('dictionaryResult');
    DOM.editTranslationInput = document.getElementById('editTranslationInput');
    DOM.editWordInput = document.getElementById('editWordInput');
    DOM.exportFilename = document.getElementById('exportFilename');
    DOM.fileParseResult = document.getElementById('fileParseResult');
    DOM.fileWordCount = document.getElementById('fileWordCount');
    DOM.formatColumn = document.getElementById('format-column');
    DOM.formatCsv = document.getElementById('format-csv');
    DOM.generateSmallGroupsBtn = document.getElementById('generateSmallGroupsBtn');
    DOM.googleLang = document.getElementById('google-lang');
    DOM.googleParams = document.getElementById('google-params');
    DOM.googleSpeed = document.getElementById('google-speed');
    DOM.googleStatus = document.getElementById('google-status');
    DOM.groupDetailHeader = document.getElementById('groupDetailHeader');
    DOM.groupManageTitle = document.getElementById('groupManageTitle');
    DOM.groupSelect = document.getElementById('groupSelect');
    DOM.groupWordCount = document.getElementById('groupWordCount');
    DOM.groupWordsList = document.getElementById('groupWordsList');
    DOM.groupsGrid = document.getElementById('groupsGrid');
    DOM.historyList = document.getElementById('historyList');
    DOM.loadingSpinner = document.getElementById('loadingSpinner');
    DOM.newGroupName = document.getElementById('newGroupName');
    DOM.notificationContainer = document.getElementById('notificationContainer');
    DOM.notificationSettings = document.getElementById('notificationSettings');
    DOM.parseResult = document.getElementById('parseResult');
    DOM.renameGroupInput = document.getElementById('renameGroupInput');
    DOM.smallGroupMethodSelect = document.getElementById('smallGroupMethodSelect');
    DOM.smallGroupSettings = document.getElementById('smallGroupSettings');
    DOM.smallGroupSizeInput = document.getElementById('smallGroupSizeInput');
    DOM.smallGroupSizeWrapper = document.getElementById('smallGroupSizeWrapper');
    DOM.smallGroupsCardGrid = document.getElementById('smallGroupsCardGrid');
    DOM.srDueCount = document.getElementById('srDueCount');
    DOM.srLearnedCount = document.getElementById('srLearnedCount');
    DOM.srLearningCount = document.getElementById('srLearningCount');
    DOM.srProgressBar = document.getElementById('srProgressBar');
    DOM.srScheduleChart = document.getElementById('srScheduleChart');
    DOM.srStats = document.getElementById('srStats');
    DOM.toggleSmallGroupsBtn = document.getElementById('toggleSmallGroupsBtn');
    DOM.undoGenerateGroupsBtn = document.getElementById('undoGenerateGroupsBtn');
    DOM.wordCount = document.getElementById('wordCount');
    DOM.wrongAnalysisContainer = document.getElementById('wrongAnalysisContainer');
    DOM.youdaoAccent = document.getElementById('youdao-accent');
    DOM.youdaoParams = document.getElementById('youdao-params');
    DOM.youdaoSpeed = document.getElementById('youdao-speed');
    DOM.youdaoStatus = document.getElementById('youdao-status');

    // 确认弹窗
    DOM.confirmModal = document.getElementById('confirmModal');
    DOM.confirmModalText = document.getElementById('confirmModalText');
    DOM.confirmModalCancel = document.getElementById('confirmModalCancel');
    DOM.confirmModalOk = document.getElementById('confirmModalOk');

}
