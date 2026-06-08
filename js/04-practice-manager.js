// ==================== 练习管理器 ====================
const PracticeManager = {
    _domCache: null,

    _ensureDomCache() {
        if (!this._domCache) {
            this._domCache = {
                practiceScope: document.getElementById('practiceScope'),
                practiceGroupSelect: document.getElementById('practiceGroupSelect'),
                practiceSmallGroupSelect: document.getElementById('practiceSmallGroupSelect'),
                excludeMastered: document.getElementById('excludeMastered'),
                practiceCount: document.getElementById('practiceCount'),
                practiceDirection: document.getElementById('practiceDirection'),
                practiceMode: document.getElementById('practiceMode'),
                enableTimer: document.getElementById('enableTimer'),
                timerDuration: document.getElementById('timerDuration'),
                timerDisplay: document.getElementById('timerDisplay'),
                timerContainer: document.getElementById('timerContainer'),
                currentWord: DOM.currentWord,
                practiceHint: document.getElementById('practiceHint'),
                feedback: DOM.feedback,
                markAsNotMasteredContainer: document.getElementById('markAsNotMasteredContainer'),
                nextWordBtn: document.getElementById('nextWordBtn'),
                manualJudgment: document.getElementById('manualJudgment'),
                inputModeButtons: document.getElementById('inputModeButtons'),
                choiceModeButtons: document.getElementById('choiceModeButtons'),
                choiceOptionsContainer: document.getElementById('choiceOptionsContainer'),
                checkAnswerBtn: document.getElementById('checkAnswerBtn'),
                showAnswerBtn: document.getElementById('showAnswerBtn'),
                skipBtn: document.getElementById('skipBtn'),
                answerInput: DOM.answerInput,
                enableVoice: document.getElementById('enableVoice'),
                practiceProgress: document.getElementById('practiceProgress'),
                practiceCorrect: DOM.practiceCorrect,
                practiceIncorrect: DOM.practiceIncorrect,
                practiceRemaining: DOM.practiceRemaining,
                practiceAccuracy: DOM.practiceAccuracy,
                practiceModal: DOM.practiceModal,
                resultModal: DOM.resultModal,
                finalCorrect: DOM.finalCorrect,
                finalIncorrect: DOM.finalIncorrect,
                finalAccuracy: DOM.finalAccuracy,
                wrongWordsList: document.getElementById('wrongWordsList'),
                practiceCorrectEl: document.getElementById('practiceCorrect'),
                practiceIncorrectEl: document.getElementById('practiceIncorrect'),
                practiceRemainingEl: document.getElementById('practiceRemaining'),
                practiceAccuracyEl: document.getElementById('practiceAccuracy')
            };
        }
        return this._domCache;
    },

    _getDom(id) {
        const cache = this._ensureDomCache();
        if (cache[id]) return cache[id];
        
        const el = document.getElementById(id);
        if (el) cache[id] = el;
        return el;
    },

    // 开始练习
    startPractice() {
        const cache = this._ensureDomCache();
        const scope = cache.practiceScope?.value || '';
        let selectedWords = [];

        if (scope === 'group') {
            const groupId = parseInt(cache.practiceGroupSelect?.value || '0');
            const group = AppState.groups.find(g => g.id === groupId);
            if (!group || group.wordIndexes.length === 0) {
                Utils.showNotification('该分组没有单词', 'warning');
                return;
            }

            const smallGroupId = cache.practiceSmallGroupSelect?.value;
            if (smallGroupId) {
                const smallGroupWords = SmallGroupManager.getSmallGroupWords(groupId, smallGroupId);
                if (!smallGroupWords || smallGroupWords.length === 0) {
                    Utils.showNotification('该小分组没有单词', 'warning');
                    return;
                }
                selectedWords = [...smallGroupWords];
            } else {
                selectedWords = group.wordIndexes.map(i => AppState.wordList[i]).filter(w => w);
            }

            const excludeMastered = cache.excludeMastered?.checked;
            if (excludeMastered) {
                const originalCount = selectedWords.length;
                selectedWords = selectedWords.filter(w => !w.learned);
                if (selectedWords.length === 0) {
                    Utils.showNotification('该分组没有未掌握的单词', 'warning');
                    return;
                }
                if (selectedWords.length < originalCount) {
                    Utils.showNotification(`已排除 ${originalCount - selectedWords.length} 个已掌握单词`, 'info');
                }
            }
        } else if (scope === 'small-group') {
            const groupId = parseInt(cache.practiceGroupSelect?.value || '0');
            const smallGroupId = cache.practiceSmallGroupSelect?.value;

            if (!groupId) {
                Utils.showNotification('请先选择一个分组', 'warning');
                return;
            }

            if (!smallGroupId) {
                Utils.showNotification('请先选择一个小分组', 'warning');
                return;
            }

            const smallGroupWords = SmallGroupManager.getSmallGroupWords(groupId, smallGroupId);
            if (!smallGroupWords || smallGroupWords.length === 0) {
                Utils.showNotification('该小分组没有单词', 'warning');
                return;
            }

            selectedWords = [...smallGroupWords];

            const excludeMastered = cache.excludeMastered?.checked || document.getElementById('excludeMastered')?.checked;
            if (excludeMastered) {
                const originalCount = selectedWords.length;
                selectedWords = selectedWords.filter(w => !w.learned);
                if (selectedWords.length === 0) {
                    Utils.showNotification('该小分组没有未掌握的单词', 'warning');
                    return;
                }
                if (selectedWords.length < originalCount) {
                    Utils.showNotification(`已排除 ${originalCount - selectedWords.length} 个已掌握单词`, 'info');
                }
            }
        } else if (scope === 'wrong') {
            selectedWords = AppState.wrongWordsBook.filter(w => !w.mastered).map(w => AppState.wordList.find(aw => aw.word === w.word && aw.translation === w.translation)).filter(w => w);
            if (selectedWords.length === 0) {
                Utils.showNotification('没有需要复习的错题', 'info');
                return;
            }
        } else if (scope === 'all') {
            selectedWords = [...AppState.wordList];
        } else {
            selectedWords = AppState.wordList.filter(w => w.selected);
            if (selectedWords.length === 0) selectedWords = [...AppState.wordList];
        }

        if (selectedWords.length === 0) {
            Utils.showNotification('没有可练习的单词', 'warning');
            return;
        }

        const practiceCount = parseInt(cache.practiceCount?.value || '10') || 10;
        AppState.practiceWords = [...selectedWords];

        if (AppState.practiceWords.length > practiceCount) {
            AppState.practiceWords = this.shuffleArray(AppState.practiceWords).slice(0, practiceCount);
        }

        AppState.currentWordIndex = 0;
        AppState.practiceStats = {
            correct: 0,
            incorrect: 0,
            total: AppState.practiceWords.length,
            wrongWords: []
        };

        AppState.currentPracticeDirection = cache.practiceDirection?.value || 'mixed';
        this.startPracticeSession();
    },

    // 开始小分组练习（保留但不再使用，由上面的逻辑统一处理）
    startSmallGroupPractice(group) {
        if (!group || !group.words || group.words.length === 0) {
            Utils.showNotification('该分组没有单词', 'warning');
            return;
        }

        let selectedWords = [...group.words];

        // 检查是否需要排除已掌握的单词
        const excludeMastered = document.getElementById('excludeMastered')?.checked;
        if (excludeMastered) {
            const originalCount = selectedWords.length;
            selectedWords = selectedWords.filter(w => !w.learned);
            if (selectedWords.length === 0) {
                Utils.showNotification('该分组没有未掌握的单词', 'warning');
                return;
            }
            if (selectedWords.length < originalCount) {
                Utils.showNotification(`已排除 ${originalCount - selectedWords.length} 个已掌握单词`, 'info');
            }
        }

        if (selectedWords.length === 0) {
            Utils.showNotification('没有可练习的单词', 'warning');
            return;
        }

        const practiceCount = parseInt(document.getElementById('practiceCount').value) || Math.min(selectedWords.length, 10);
        AppState.practiceWords = [...selectedWords];

        if (AppState.practiceWords.length > practiceCount) {
            AppState.practiceWords = this.shuffleArray(AppState.practiceWords).slice(0, practiceCount);
        }

        AppState.currentWordIndex = 0;
        AppState.practiceStats = {
            correct: 0,
            incorrect: 0,
            total: AppState.practiceWords.length,
            wrongWords: []
        };

        AppState.currentPracticeDirection = document.getElementById('practiceDirection').value;
        AppState.currentSmallGroup = group;
        this.startPracticeSession();
    },
    
    // 练习错题
    practiceWrongWords() {
        const wrongWords = AppState.wrongWordsBook.filter(w => !w.mastered);
        
        if (wrongWords.length === 0) {
            Utils.showNotification('没有需要练习的错题', 'info');
            return;
        }
        
        AppState.practiceWords = wrongWords.map(w => ({
            word: w.word,
            translation: w.translation,
            selected: true,
            learned: false,
            isWrongWord: true,
            wrongWordData: w
        }));
        
        AppState.currentWordIndex = 0;
        AppState.practiceStats = {
            correct: 0,
            incorrect: 0,
            total: AppState.practiceWords.length,
            wrongWords: []
        };
        
        AppState.currentPracticeDirection = 'mixed';
        document.getElementById('practiceDirection').value = 'mixed';
        
        this.startPracticeSession();
    },
    
    // 开始随机练习
    randomPractice() {
        if (AppState.wordList.length === 0) {
            Utils.showNotification('请先添加单词', 'warning');
            return;
        }
        
        const practiceCount = parseInt(document.getElementById('practiceCount').value) || 10;
        
        AppState.practiceWords = this.shuffleArray([...AppState.wordList])
            .slice(0, Math.min(practiceCount, AppState.wordList.length));
        AppState.currentWordIndex = 0;
        AppState.practiceStats = {
            correct: 0,
            incorrect: 0,
            total: AppState.practiceWords.length,
            wrongWords: []
        };
        
        AppState.currentPracticeDirection = document.getElementById('practiceDirection').value;
        
        this.startPracticeSession();
    },
    
    // 只练习错题
    practiceWrongOnly() {
        this.practiceWrongWords();
    },
    
    // 开始随机练习（保留别名）
    startRandomPractice() {
        this.randomPractice();
    },
    
    // 打乱数组
    shuffleArray(array) {
        const newArray = [...array];
        for (let i = newArray.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
        }
        return newArray;
    },
    
    // 开始练习会话
    startPracticeSession() {
        const cache = this._ensureDomCache();
        cache.practiceModal.classList.add('active');
        document.body.style.overflow = 'hidden';
        
        this.startTimer();
        this.updatePracticeStats();
        this.showCurrentWord();
        cache.answerInput.focus();
    },
    
    // 启动计时器
    startTimer() {
        if (AppState.timerInterval) {
            clearInterval(AppState.timerInterval);
        }
        
        const cache = this._ensureDomCache();
        const enableTimer = cache.enableTimer?.checked;
        if (enableTimer) {
            const timerDuration = parseInt(cache.timerDuration?.value || '30') || 30;
            AppState.remainingTime = timerDuration;
            const timerDisplay = cache.timerDisplay;
            const timerContainer = cache.timerContainer;
            if (timerDisplay) timerDisplay.textContent = AppState.remainingTime;
            if (timerContainer) timerContainer.style.display = 'block';
            
            AppState.timerInterval = setInterval(() => {
                AppState.remainingTime--;
                if (timerDisplay) timerDisplay.textContent = AppState.remainingTime;
                
                if (AppState.remainingTime <= 10) {
                    if (timerDisplay) timerDisplay.className = 'timer danger';
                } else if (AppState.remainingTime <= 20) {
                    if (timerDisplay) timerDisplay.className = 'timer warning';
                } else {
                    if (timerDisplay) timerDisplay.className = 'timer';
                }
                
                if (AppState.remainingTime <= 0) {
                    clearInterval(AppState.timerInterval);
                    AppState.timerInterval = null;
                    this.onTimerExpired();
                }
            }, 1000);
        } else {
            const timerContainer = cache.timerContainer;
            if (timerContainer) timerContainer.style.display = 'none';
        }
    },
    
    // 计时器到期处理
    onTimerExpired() {
        const cache = this._ensureDomCache();
        const userAnswer = cache.answerInput.value.trim();
        if (userAnswer) {
            this.checkAnswer();
        } else {
            this.skipWord();
            Utils.showNotification('时间到！已自动跳过此题', 'warning');
        }
    },
    
    // 显示当前单词
    showCurrentWord() {
        if (AppState.currentWordIndex >= AppState.practiceWords.length) {
            this.endPractice();
            return;
        }

        const word = AppState.practiceWords[AppState.currentWordIndex];
        const cache = this._ensureDomCache();
        const practiceMode = cache.practiceMode?.value || 'input';
        
        let direction = AppState.currentPracticeDirection;
        if (direction === 'mixed') {
            const isEnglishToChinese = Math.random() > 0.5;
            if (isEnglishToChinese) {
                cache.currentWord.textContent = word.word;
                cache.practiceHint.textContent = practiceMode === 'choice' ? '请选择正确的中文翻译：' : '请输入中文翻译：';
                AppState.practiceWords[AppState.currentWordIndex].currentDirection = 'en2zh';
                direction = 'en2zh';
            } else {
                cache.currentWord.textContent = word.translation;
                cache.practiceHint.textContent = practiceMode === 'choice' ? '请选择正确的英文单词：' : '请输入英文单词：';
                AppState.practiceWords[AppState.currentWordIndex].currentDirection = 'zh2en';
                direction = 'zh2en';
            }
        } else if (direction === 'en2zh') {
            cache.currentWord.textContent = word.word;
            cache.practiceHint.textContent = practiceMode === 'choice' ? '请选择正确的中文翻译：' : '请输入中文翻译：';
        } else {
            cache.currentWord.textContent = word.translation;
            cache.practiceHint.textContent = practiceMode === 'choice' ? '请选择正确的英文单词：' : '请输入英文单词：';
        }
        
        cache.feedback.textContent = '';
        cache.feedback.className = 'feedback';
        
        if (cache.markAsNotMasteredContainer) {
            cache.markAsNotMasteredContainer.style.display = 'none';
        }
        
        if (cache.nextWordBtn) cache.nextWordBtn.style.display = 'none';
        if (cache.manualJudgment) cache.manualJudgment.style.display = 'none';
        if (cache.checkAnswerBtn) cache.checkAnswerBtn.style.display = 'inline-block';
        if (cache.showAnswerBtn) cache.showAnswerBtn.style.display = 'inline-block';
        
        if (practiceMode === 'choice') {
            cache.answerInput.style.display = 'none';
            if (cache.inputModeButtons) cache.inputModeButtons.style.display = 'none';
            if (cache.choiceModeButtons) cache.choiceModeButtons.style.display = 'flex';
            if (cache.choiceOptionsContainer) cache.choiceOptionsContainer.style.display = 'block';
            
            if (typeof ChoicePracticeManager !== 'undefined') {
                ChoicePracticeManager.displayChoiceOptions(word, direction);
            }
        } else {
            cache.answerInput.style.display = 'block';
            cache.answerInput.value = '';
            if (cache.inputModeButtons) cache.inputModeButtons.style.display = 'flex';
            if (cache.choiceModeButtons) cache.choiceModeButtons.style.display = 'none';
            if (cache.choiceOptionsContainer) cache.choiceOptionsContainer.style.display = 'none';
            
            if (cache.skipBtn) cache.skipBtn.style.display = 'inline-block';
        }
        
        if (AppState.timerInterval) {
            clearInterval(AppState.timerInterval);
            this.startTimer();
        }
        
        this.updatePracticeProgress();
        
        const enableVoice = cache.enableVoice?.checked;
        if (enableVoice && direction === 'en2zh') {
            setTimeout(() => {
                if (typeof VoiceManager !== 'undefined') {
                    VoiceManager.speakCurrentWord();
                }
            }, 300);
        }
    },
    
    // 检查答案
    checkAnswer() {
        const cache = this._ensureDomCache();
        const userAnswer = cache.answerInput.value.trim();
        if (!userAnswer) {
            Utils.showNotification('请输入答案', 'warning');
            return;
        }
        
        const word = AppState.practiceWords[AppState.currentWordIndex];
        let correctAnswer, userDirection;
        
        if (AppState.currentPracticeDirection === 'en2zh') {
            correctAnswer = word.translation;
            userDirection = 'en2zh';
        } else if (AppState.currentPracticeDirection === 'zh2en') {
            correctAnswer = word.word;
            userDirection = 'zh2en';
        } else {
            userDirection = word.currentDirection || 'en2zh';
            correctAnswer = userDirection === 'en2zh' ? word.translation : word.word;
        }
        
        const isCorrect = userAnswer.toLowerCase() === correctAnswer.toLowerCase();
        
        this.recordAnswerResult(isCorrect, userAnswer, correctAnswer, word, userDirection);
    },
    
    // 模糊匹配算法
    fuzzyMatch(userAnswer, correctAnswer) {
        const user = userAnswer.toLowerCase().replace(/\s+/g, ' ').trim();
        const correct = correctAnswer.toLowerCase().replace(/\s+/g, ' ').trim();
        
        if (user === correct) return true;
        
        const cleanUser = user.replace(/[\(\)\[\]\{\}\.\,\?\!;；，、]/g, '').trim();
        const cleanCorrect = correct.replace(/[\(\)\[\]\{\}\.\,\?\!;；，、]/g, '').trim();
        
        if (cleanUser === cleanCorrect) return true;
        
        if (user.includes(correct) || correct.includes(user)) return true;
        
        const userWords = user.split(/[ ;；，、]/).filter(w => w.length > 0);
        const correctWords = correct.split(/[ ;；，、]/).filter(w => w.length > 0);
        
        let matchCount = 0;
        for (const word of correctWords) {
            if (word.length > 1) {
                for (const uWord of userWords) {
                    if (uWord.includes(word) || word.includes(uWord)) {
                        matchCount++;
                        break;
                    }
                }
            }
        }
        
        if (correctWords.length > 0 && matchCount >= Math.max(1, correctWords.length * 0.5)) {
            return true;
        }
        
        return false;
    },
    
    // 记录答案结果
    recordAnswerResult(isCorrect, userAnswer, correctAnswer, word, direction) {
        word.lastReviewed = new Date().toISOString();
        word.reviewCount = (word.reviewCount || 0) + 1;
        
        const cache = this._ensureDomCache();
        const manualJudgment = cache.manualJudgment || document.getElementById('manualJudgment');
        
        if (isCorrect) {
            AppState.practiceStats.correct++;
            cache.feedback.textContent = '✓ 正确！';
            cache.feedback.className = 'feedback correct';
            word.learned = true;
            
            if (cache.markAsNotMasteredContainer) {
                cache.markAsNotMasteredContainer.style.display = 'block';
            }
            
            if (manualJudgment) manualJudgment.style.display = 'none';
        } else {
            AppState.practiceStats.incorrect++;
            cache.feedback.innerHTML = `
                ✗ 不正确<br>
                <small>参考答案：${Utils.escapeHtml(correctAnswer)}</small>
            `;
            cache.feedback.className = 'feedback incorrect';
            word.learned = false;
            
            AppState.practiceStats.wrongWords.push({
                word: word.word,
                translation: word.translation,
                userAnswer: userAnswer,
                direction: direction,
                autoJudgedWrong: true
            });
            
            if (typeof WrongBookManager !== 'undefined') {
                WrongBookManager.recordWrongWord(word, userAnswer, direction);
            }
            
            if (manualJudgment) manualJudgment.style.display = 'flex';
        }
        
        if (cache.nextWordBtn) cache.nextWordBtn.style.display = 'block';
        if (cache.checkAnswerBtn) cache.checkAnswerBtn.style.display = 'none';
        if (cache.showAnswerBtn) cache.showAnswerBtn.style.display = 'none';
        if (cache.skipBtn) cache.skipBtn.style.display = 'none';
        
        this.updatePracticeStats();
        Utils.saveToLocalStorage();
    },
    
    // 显示答案
    showAnswer() {
        const word = AppState.practiceWords[AppState.currentWordIndex];
        let correctAnswer;
        
        if (AppState.currentPracticeDirection === 'en2zh') {
            correctAnswer = word.translation;
        } else if (AppState.currentPracticeDirection === 'zh2en') {
            correctAnswer = word.word;
        } else {
            const userDirection = word.currentDirection || 'en2zh';
            correctAnswer = userDirection === 'en2zh' ? word.translation : word.word;
        }
        
        const cache = this._ensureDomCache();
        cache.answerInput.value = correctAnswer;
        cache.answerInput.focus();
    },
    
    // 下一个单词
    nextWord() {
        AppState.currentWordIndex++;
        this.showCurrentWord();
    },
    
    // 跳过单词
    skipWord() {
        const cache = this._ensureDomCache();
        const practiceMode = cache.practiceMode?.value || 'input';
        if (practiceMode === 'choice') {
            if (cache.choiceModeButtons) cache.choiceModeButtons.style.display = 'flex';
            if (cache.inputModeButtons) cache.inputModeButtons.style.display = 'none';
            if (cache.nextWordBtn) cache.nextWordBtn.style.display = 'none';
        }
        
        AppState.currentWordIndex++;
        this.showCurrentWord();
    },
    
    // 结束练习
    endPractice() {
        if (AppState.timerInterval) {
            clearInterval(AppState.timerInterval);
            AppState.timerInterval = null;
        }
        
        const cache = this._ensureDomCache();
        cache.practiceModal.classList.remove('active');
        document.body.style.overflow = 'auto';
        
        const totalAnswered = AppState.practiceStats.correct + AppState.practiceStats.incorrect;
        const accuracy = totalAnswered > 0 ? 
            Math.round((AppState.practiceStats.correct / totalAnswered) * 100) : 0;
            
        const session = {
            date: new Date().toISOString(),
            total: AppState.practiceStats.total,
            correct: AppState.practiceStats.correct,
            incorrect: AppState.practiceStats.incorrect,
            accuracy: accuracy,
            direction: AppState.currentPracticeDirection
        };
        
        AppState.learningHistory.unshift(session);
        if (AppState.learningHistory.length > 10) {
            AppState.learningHistory = AppState.learningHistory.slice(0, 10);
        }
        
        this.showResultModal(session);
        
        Utils.saveToLocalStorage();
        
        if (typeof updateStatistics !== 'undefined') {
            updateStatistics();
        }
        
        if (typeof HistoryManager !== 'undefined') {
            HistoryManager.renderHistory();
        }
    },
    
    // 显示结果模态框
    showResultModal(session) {
        DOM.finalCorrect.textContent = session.correct;
        DOM.finalIncorrect.textContent = session.incorrect;
        DOM.finalAccuracy.textContent = `${session.accuracy}%`;
        
        const wrongWordsList = document.getElementById('wrongWordsList');
        if (AppState.practiceStats.wrongWords.length === 0) {
            wrongWordsList.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 15px;">没有错误单词</p>';
        } else {
            let html = '';
            AppState.practiceStats.wrongWords.forEach((item, index) => {
                const directionText = item.direction === 'en2zh' ? '英译中' : '中译英';
                const autoText = item.autoJudgedWrong ? '(系统判错)' : '(手动判错)';
                html += `
                    <div style="padding: 6px; border-bottom: 1px solid var(--border-color); font-size: 13px;">
                        <div><strong>${Utils.escapeHtml(item.word)}</strong> → ${Utils.escapeHtml(item.translation)}</div>
                        <div style="color: var(--danger-color);">你的答案: ${Utils.escapeHtml(item.userAnswer)} (${directionText}) ${autoText}</div>
                    </div>
                `;
            });
            wrongWordsList.innerHTML = html;
        }
        
        DOM.resultModal.classList.add('active');
    },
    
    // 复习错题
    reviewWrongWords() {
        DOM.resultModal.classList.remove('active');
        
        if (AppState.practiceStats.wrongWords.length > 0) {
            AppState.practiceWords = [];
            AppState.practiceStats.wrongWords.forEach(w => {
                if (!AppState.practiceWords.some(pw => pw.word === w.word && pw.translation === w.translation)) {
                    AppState.practiceWords.push({
                        word: w.word,
                        translation: w.translation,
                        selected: true,
                        learned: false,
                        currentDirection: w.direction
                    });
                }
            });
            
            AppState.currentWordIndex = 0;
            AppState.practiceStats = {
                correct: 0,
                incorrect: 0,
                total: AppState.practiceWords.length,
                wrongWords: []
            };
            
            AppState.currentPracticeDirection = 'mixed';
            document.getElementById('practiceDirection').value = 'mixed';
            
            this.startPracticeSession();
        } else {
            Utils.showNotification('没有需要复习的错题', 'info');
        }
    },
    
    // 开始新的练习
    startNewPractice() {
        const cache = this._ensureDomCache();
        cache.resultModal.classList.remove('active');
        this.startPractice();
    },
    
    // 标记答案
    markAnswerAs(isCorrect) {
        const word = AppState.practiceWords[AppState.currentWordIndex];
        const cache = this._ensureDomCache();
        const userAnswer = cache.answerInput.value.trim();
        const direction = AppState.currentPracticeDirection === 'mixed' ? 
            (word.currentDirection || 'en2zh') : 
            AppState.currentPracticeDirection;
        
        if (isCorrect) {
            AppState.practiceStats.incorrect = Math.max(0, AppState.practiceStats.incorrect - 1);
            const existingWrongIndex = AppState.practiceStats.wrongWords.findIndex(w => 
                w.word === word.word && w.translation === word.translation
            );
            if (existingWrongIndex !== -1) {
                AppState.practiceStats.correct++;
                AppState.practiceStats.wrongWords.splice(existingWrongIndex, 1);
            }
            
            cache.feedback.textContent = '✓ 手动标记为正确！';
            cache.feedback.className = 'feedback correct';
            word.learned = true;
            
            if (typeof WrongBookManager !== 'undefined') {
                const wrongWordIndex = AppState.wrongWordsBook.findIndex(w =>
                    w.word === word.word && w.translation === word.translation
                );
                if (wrongWordIndex !== -1) {
                    WrongBookManager.toggleWordMastered(wrongWordIndex);
                }
            }
            
            Utils.showNotification('已手动标记为正确', 'success');
        } else {
            AppState.practiceStats.correct = Math.max(0, AppState.practiceStats.correct - 1);
            const existingWrongIndex = AppState.practiceStats.wrongWords.findIndex(w => 
                w.word === word.word && w.translation === word.translation
            );
            if (existingWrongIndex === -1) {
                AppState.practiceStats.incorrect++;
                AppState.practiceStats.wrongWords.push({
                    word: word.word,
                    translation: word.translation,
                    userAnswer: userAnswer || '未作答',
                    autoJudgedWrong: false
                });
            }
            
            cache.feedback.textContent = '✗ 手动标记为错误！';
            cache.feedback.className = 'feedback incorrect';
            word.learned = false;
            
            if (typeof WrongBookManager !== 'undefined') {
                WrongBookManager.recordWrongWord(word, userAnswer || '未作答', direction);
            }
            
            Utils.showNotification('已手动标记为错误', 'warning');
        }
        
        if (cache.nextWordBtn) cache.nextWordBtn.style.display = 'block';
        if (cache.skipBtn) cache.skipBtn.style.display = 'none';
        
        this.updatePracticeStats();
        Utils.saveToLocalStorage();
    },
    
    // 更新练习统计
    updatePracticeStats() {
        const cache = this._ensureDomCache();
        cache.practiceCorrect.textContent = AppState.practiceStats.correct;
        cache.practiceIncorrect.textContent = AppState.practiceStats.incorrect;
        cache.practiceRemaining.textContent = AppState.practiceWords.length - AppState.currentWordIndex - 1;
        
        const totalAnswered = AppState.practiceStats.correct + AppState.practiceStats.incorrect;
        const accuracy = totalAnswered > 0 ?
            Math.round((AppState.practiceStats.correct / totalAnswered) * 100) : 0;
        cache.practiceAccuracy.textContent = `${accuracy}%`;
    },
    
    // 更新练习进度
    updatePracticeProgress() {
        const progress = ((AppState.currentWordIndex) / AppState.practiceWords.length) * 100;
        const cache = this._ensureDomCache();
        if (cache.practiceProgress) {
            cache.practiceProgress.style.width = `${progress}%`;
        }
    },
    
    // 标记当前单词为未掌握
    markAsNotMastered() {
        const word = AppState.practiceWords[AppState.currentWordIndex];
        const cache = this._ensureDomCache();
        const direction = AppState.currentPracticeDirection === 'mixed' ? 
            (word.currentDirection || 'en2zh') : 
            AppState.currentPracticeDirection;
        
        word.learned = false;
        
        AppState.practiceStats.correct = Math.max(0, AppState.practiceStats.correct - 1);
        AppState.practiceStats.incorrect++;
        
        const existingWrongIndex = AppState.practiceStats.wrongWords.findIndex(w => 
            w.word === word.word && w.translation === word.translation
        );
        if (existingWrongIndex === -1) {
            AppState.practiceStats.wrongWords.push({
                word: word.word,
                translation: word.translation,
                userAnswer: cache.answerInput.value.trim() || '未作答',
                direction: direction,
                autoJudgedWrong: false
            });
        }
        
        cache.feedback.innerHTML = '✗ 已标记为未掌握！';
        cache.feedback.className = 'feedback incorrect';
        
        if (cache.markAsNotMasteredContainer) {
            cache.markAsNotMasteredContainer.style.display = 'none';
        }
        
        if (typeof WrongBookManager !== 'undefined') {
            WrongBookManager.recordWrongWord(word, cache.answerInput.value.trim() || '未作答', direction);
        }
        
        this.updatePracticeStats();
        Utils.saveToLocalStorage();
        
        Utils.showNotification('已标记为未掌握，已加入错题本', 'warning');
    }
};