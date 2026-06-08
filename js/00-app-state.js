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
        wrongWords: []
    },
    currentPracticeDirection: 'en2zh',
    currentExportType: 'selected',
    currentExportSource: 'words',
    
    // 计时器
    timerInterval: null,
    remainingTime: 30,
    
    // 分组管理
    currentGroupId: 1,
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
    currentVoiceEngine: 'browser',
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
    currentTheme: 'light'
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
    
    // 主题切换
    DOM.themeToggle = document.getElementById('themeToggle');
}
