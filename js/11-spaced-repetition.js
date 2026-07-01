// ==================== 间隔重复算法 (SM-2) ====================
// 基于 SuperMemo SM-2 算法，优化版

const SpacedRepetition = {
    // 默认参数
    defaults: {
        minEaseFactor: 1.3,        // 最低难度系数
        maxEaseFactor: 3.0,        // 最高难度系数
        defaultEaseFactor: 2.5,    // 初始难度系数
        maxReviewPerDay: 50,       // 每日最大复习量
        dueThreshold: 0.1          // 提前到的阈值(天)
    },

    // 为所有单词初始化复习数据
    initReviewData(wordList) {
        let updated = 0;
        wordList.forEach((word, index) => {
            if (!word.reviewData) {
                word.reviewData = {
                    easeFactor: this.defaults.defaultEaseFactor,
                    interval: 0,
                    repetitions: 0,       // 连续正确次数
                    lastReviewDate: null,  // ISO date string or null
                    nextReviewDate: null,
                    correctCount: 0,
                    incorrectCount: 0,
                    streak: 0,            // 连续正确
                    longestStreak: 0
                };
                updated++;
            }
        });
        return updated;
    },

    // 回答后更新复习数据
    // @param {Object} word - 单词对象
    // @param {string} quality - 'perfect' | 'correct' | 'hard' | 'wrong'
    processAnswer(word, quality) {
        const data = word.reviewData;
        if (!data) return;

        const qualityMap = {
            'perfect': 5,   // 完美回忆
            'correct': 3,   // 回忆正确但有些困难
            'hard': 2,      // 回忆错误，但想起来后觉得简单
            'wrong': 1      // 回忆完全错误
        };

        const q = qualityMap[quality] || 3;
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // 更新计数
        if (q >= 3) {
            data.correctCount++;
            data.repetitions++;
            data.streak++;
            if (data.streak > data.longestStreak) data.longestStreak = data.streak;
        } else {
            data.incorrectCount++;
            data.streak = 0;

            // SM-2: 答错则重置重复次数
            if (q < 3) {
                data.repetitions = 0;
            }
        }

        // SM-2: 计算新的难度系数（仅在 q >= 3 时更新，避免EF过快下降）
        if (q >= 3) {
            const newEF = data.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
            data.easeFactor = Math.max(this.defaults.minEaseFactor, 
                                        Math.min(this.defaults.maxEaseFactor, newEF));
        }

        // SM-2: 计算新的间隔（严格执行标准）
        if (data.repetitions === 0) {
            // 答错或初次：1天
            data.interval = 1;
        } else if (data.repetitions === 1) {
            // I(2) = 6 天
            data.interval = 6;
        } else {
            // I(n) = I(n-1) * EF
            data.interval = Math.max(1, Math.round(data.interval * data.easeFactor));
        }

        data.lastReviewDate = today.toISOString().split('T')[0];

        // 计算下次复习日
        const nextDate = new Date(today);
        nextDate.setDate(nextDate.getDate() + data.interval);
        data.nextReviewDate = nextDate.toISOString().split('T')[0];

        // 更新掌握状态
        word.learned = data.streak >= 3 && data.interval >= 7;
        
        // 标记词频/难度层级
        word.masteryLevel = this.getMasteryLevel(data);
    },

    // 获取掌握等级
    getMasteryLevel(data) {
        if (!data || data.interval === 0) return 0;
        if (data.interval >= 180) return 5;   // 半年一级，相当于牢记
        if (data.interval >= 60) return 4;    // 两个月
        if (data.interval >= 21) return 3;    // 三周
        if (data.interval >= 7) return 2;     // 一周
        if (data.interval >= 1) return 1;     // 刚认识
        return 0;
    },

    // 获取今天到期的复习单词
    getDueWords(wordList) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayStr = today.toISOString().split('T')[0];

        return wordList.filter(word => {
            if (!word.reviewData) return false;
            const nextReview = word.reviewData.nextReviewDate;
            if (!nextReview) return true; // 从未复习过的优先
            
            // 判断是否到期（包括提前一点）
            const reviewDate = new Date(nextReview + 'T00:00:00');
            const diffMs = reviewDate - today;
            const diffDays = diffMs / (1000 * 60 * 60 * 24);
            
            // 提前 dueThreshold 天也算到期
            return diffDays <= this.defaults.dueThreshold;
        });
    },

    // 获取学习建议列表：优先排序
    getPriorityWords(wordList, limit = 20) {
        const dueWords = this.getDueWords(wordList);
        
        // 按到期紧急程度排序：最近到期的优先
        dueWords.sort((a, b) => {
            const aDate = a.reviewData.nextReviewDate || '2000-01-01';
            const bDate = b.reviewData.nextReviewDate || '2000-01-01';
            return aDate.localeCompare(bDate);
        });

        // 如果到期的少于限制，补充新词
        if (dueWords.length < limit) {
            const newWords = wordList.filter(w => 
                !w.reviewData || !w.reviewData.lastReviewDate
            );
            const shuffleNew = [...newWords].sort(() => Math.random() - 0.5);
            return [...dueWords, ...shuffleNew].slice(0, limit);
        }

        return dueWords.slice(0, limit);
    },

    // 生成统计报告
    getStats(wordList) {
        const total = wordList.length;
        let neverReviewed = 0;
        let dueToday = 0;
        let learning = 0;      // 掌握级别1-2
        let reviewed = 0;      // 掌握级别3-4
        let mastered = 0;      // 掌握级别5

        wordList.forEach(w => {
            const data = w.reviewData;
            if (!data || !data.lastReviewDate) {
                neverReviewed++;
                return;
            }
            const level = this.getMasteryLevel(data);
            if (level >= 5) mastered++;
            else if (level >= 3) reviewed++;
            else learning++;

            if (data.nextReviewDate) {
                const today = new Date().toISOString().split('T')[0];
                if (data.nextReviewDate <= today) dueToday++;
            }
        });

        return { total, neverReviewed, dueToday, learning, reviewed, mastered };
    }
};