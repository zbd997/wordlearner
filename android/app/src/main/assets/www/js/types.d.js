// ==================== 类型定义 ====================
// 为关键数据结构的类型定义（JSDoc风格，支持VS Code智能提示）

/**
 * 单词数据对象
 * @typedef {Object} Word
 * @property {string} word - 英文单词
 * @property {string} translation - 中文翻译
 * @property {boolean} selected - 是否选中
 * @property {boolean} learned - 是否已学习
 * @property {string|null} lastReviewed - 最后复习时间（ISO日期字符串
 * @property {number} reviewCount - 复习次数
 * @property {string} createdAt - 创建时间（ISO日期字符串
 * @property {string=} phonetic - 音标
 */

/**
 * 分组对象
 * @typedef {Object} Group
 * @property {number} id - 分组ID
 * @property {string} name - 分组名称
 * @property {number[]} wordIndexes - 单词索引数组
 * @property {string} createdAt - 创建时间
 */

/**
 * 错题记录对象
 * @typedef {Object} WrongWord
 * @property {string} word - 英文单词
 * @property {string} translation - 中文翻译
 * @property {number} wrongCount - 错误次数
 * @property {string} firstWrongTime - 首次错误时间
 * @property {string} lastWrongTime - 最后错误时间
 * @property {string} lastWrongAnswer - 最后错误答案
 * @property {string} direction - 练习方向
 * @property {boolean} mastered - 是否已掌握
 */

/**
 * 练习统计
 * @typedef {Object} PracticeStats
 * @property {number} correct - 正确数
 * @property {number} incorrect - 错误数
 * @property {number} total - 总数
 * @property {Word[]} wrongWords - 错误单词列表
 */

/**
 * 应用状态对象
 * @typedef {Object} AppState
 * @property {Word[]} wordList - 单词列表
 * @property {Group[]} groups - 分组列表
 * @property {WrongWord[]} wrongWordsBook - 错题本
 * @property {Object[]} learningHistory - 学习历史
 * @property {Word[]} practiceWords - 当前练习单词
 * @property {number} currentWordIndex - 当前单词索引
 * @property {PracticeStats} practiceStats - 练习统计
 * @property {string} currentPracticeDirection - 练习方向
 * @property {string} currentTheme - 当前主题
 */

/**
 * 虚拟列表配置
 * @typedef {Object} VirtualListConfig
 * @property {number} itemHeight - 每项高度
 * @property {number} visibleItems - 可见项数
 * @property {number} bufferItems - 缓冲区项数
 * @property {Function} renderItem - 渲染项函数
 * @property {Function} onItemClick - 点击项函数
 */

// 模块声明（为了代码提示
const Types = {
    // 常量定义
    PRACTICE_DIRECTIONS: {
        EN_TO_ZH: 'en2zh',
        ZH_TO_EN: 'zh2en',
        MIXED: 'mixed'
    },
    
    PRACTICE_MODES: {
        INPUT: 'input',
        CHOICE: 'choice'
    },
    
    VOICE_ENGINES: {
        BROWSER: 'browser',
        YOUDAO: 'youdao',
        GOOGLE: 'google'
    },
    
    THEMES: {
        LIGHT: 'light',
        DARK: 'dark'
    }
};
