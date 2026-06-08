// ==================== 练习管理器 ====================
const PracticeManager = {
    // 开始练习
    startPractice() {
        const scope = document.getElementById('practiceScope').value;
        let selectedWords = [];

        if (scope === 'group') {
            const groupId = parseInt(document.getElementById('practiceGroupSelect').value);
            const group = AppState.groups.find(g => g.id === groupId);
            if (!group || group.wordIndexes.length === 0) {
                Utils.showNotification('该分组没有单词', 'warning');
                return;
            }

            // 检查是否选择了小分组
            const smallGroupId = document.getElementById('practiceSmallGroupSelect')?.value;
            if (smallGroupId) {
                // 小分组练习
                const smallGroupWords = SmallGroupManager.getSmallGroupWords(groupId, smallGroupId);
                if (!smallGroupWords || smallGroupWords.length === 0) {
                    Utils.showNotification('该小分组没有单词', 'warning');
                    return;
                }
                selectedWords = [...smallGroupWords];
            } else {
                // 大分组练习
                selectedWords = group.wordIndexes.map(i => AppState.wordList[i]).filter(w => w);
            }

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

        const practiceCount = parseInt(document.getElementById('practiceCount').value) || 10;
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
        DOM.practiceModal.classList.add('active');
        document.body.style.overflow = 'hidden';
        
        this.startTimer();
        this.updatePracticeStats();
        this.showCurrentWord();
        DOM.answerInput.focus();
    },
    
    // 启动计时器
    startTimer() {
        if (AppState.timerInterval) {
            clearInterval(AppState.timerInterval);
        }
        
        const enableTimer = document.getElementById('enableTimer').checked;
        if (enableTimer) {
            const timerDuration = parseInt(document.getElementById('timerDuration').value) || 30;
            AppState.remainingTime = timerDuration;
            const timerDisplay = document.getElementById('timerDisplay');
            const timerContainer = document.getElementById('timerContainer');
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
            const timerContainer = document.getElementById('timerContainer');
            if (timerContainer) timerContainer.style.display = 'none';
        }
    },
    
    // 计时器到期处理
    onTimerExpired() {
        const userAnswer = DOM.answerInput.value.trim();
        if (userAnswer) {
            this.checkAnswer();
        } else {
            this.skipWord();
            Utils.showNotification('时间到！已自动跳过此题', 'warning');
        }
    },
    
    // 显示当前单词
    showCurrentWord() {
        if (AppState.currentWordIndex < AppState.practiceWords.length) {
            const word = AppState.practiceWords[AppState.currentWordIndex];
            const practiceMode = document.getElementById('practiceMode')?.value || 'input';
            
            if (AppState.currentPracticeDirection === 'en2zh') {
                DOM.currentWord.textContent = word.word;
                document.getElementById('practiceHint').textContent = practiceMode === 'choice' ? '请选择正确的中文翻译：' : '请输入中文翻译：';
            } else if (AppState.currentPracticeDirection === 'zh2en') {
                DOM.currentWord.textContent = word.translation;
                document.getElementById('practiceHint').textContent = practiceMode === 'choice' ? '请选择正确的英文单词：' : '请输入英文单词：';
            } else {
                const isEnglishToChinese = Math.random() > 0.5;
                if (isEnglishToChinese) {
                    DOM.currentWord.textContent = word.word;
                    document.getElementById('practiceHint').textContent = practiceMode === 'choice' ? '请选择正确的中文翻译：' : '请输入中文翻译：';
                    AppState.practiceWords[AppState.currentWordIndex].currentDirection = 'en2zh';
                } else {
                    DOM.currentWord.textContent = word.translation;
                    document.getElementById('practiceHint').textContent = practiceMode === 'choice' ? '请选择正确的英文单词：' : '请输入英文单词：';
                    AppState.practiceWords[AppState.currentWordIndex].currentDirection = 'zh2en';
                }
            }
            
            DOM.feedback.textContent = '';
            DOM.feedback.className = 'feedback';
            
            // 隐藏"标记为未掌握"按钮
            const markAsNotMasteredContainer = document.getElementById('markAsNotMasteredContainer');
            if (markAsNotMasteredContainer) {
                markAsNotMasteredContainer.style.display = 'none';
            }
            
            const nextWordBtn = document.getElementById('nextWordBtn');
            const manualJudgment = document.getElementById('manualJudgment');
            const inputModeButtons = document.getElementById('inputModeButtons');
            const choiceModeButtons = document.getElementById('choiceModeButtons');
            const choiceOptionsContainer = document.getElementById('choiceOptionsContainer');
            const checkAnswerBtn = document.getElementById('checkAnswerBtn');
            const showAnswerBtn = document.getElementById('showAnswerBtn');
            
            if (nextWordBtn) nextWordBtn.style.display = 'none';
            if (manualJudgment) manualJudgment.style.display = 'none';
            if (checkAnswerBtn) checkAnswerBtn.style.display = 'inline-block';
            if (showAnswerBtn) showAnswerBtn.style.display = 'inline-block';
            
            if (practiceMode === 'choice') {
                // 选择题模式
                DOM.answerInput.style.display = 'none';
                if (inputModeButtons) inputModeButtons.style.display = 'none';
                if (choiceModeButtons) choiceModeButtons.style.display = 'flex';
                if (choiceOptionsContainer) choiceOptionsContainer.style.display = 'block';
                
                // 显示选择题选项
                if (typeof ChoicePracticeManager !== 'undefined') {
                    const direction = AppState.currentPracticeDirection === 'mixed' ? 
                        (AppState.practiceWords[AppState.currentWordIndex].currentDirection || 'en2zh') :
                        AppState.currentPracticeDirection;
                    ChoicePracticeManager.displayChoiceOptions(word, direction);
                }
            } else {
                // 输入模式
                DOM.answerInput.style.display = 'block';
                DOM.answerInput.value = '';
                if (inputModeButtons) inputModeButtons.style.display = 'flex';
                if (choiceModeButtons) choiceModeButtons.style.display = 'none';
                if (choiceOptionsContainer) choiceOptionsContainer.style.display = 'none';
                
                const skipBtn = document.getElementById('skipBtn');
                if (skipBtn) skipBtn.style.display = 'inline-block';
            }
            
            if (AppState.timerInterval) {
                clearInterval(AppState.timerInterval);
                this.startTimer();
            }
            
            this.updatePracticeProgress();
            
            const enableVoice = document.getElementById('enableVoice').checked;
            if (enableVoice && AppState.currentPracticeDirection === 'en2zh') {
                setTimeout(() => {
                    if (typeof VoiceManager !== 'undefined') {
                        VoiceManager.speakCurrentWord();
                    }
                }, 300);
            }
        } else {
            this.endPractice();
        }
    },
    
    // 检查答案
    checkAnswer() {
        const userAnswer = DOM.answerInput.value.trim();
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
        
        // 简单匹配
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
        
        const manualJudgment = document.getElementById('manualJudgment');
        
        if (isCorrect) {
            AppState.practiceStats.correct++;
            DOM.feedback.textContent = '✓ 正确！';
            DOM.feedback.className = 'feedback correct';
            word.learned = true;
            
            // 显示"标记为未掌握"按钮
            const markAsNotMasteredContainer = document.getElementById('markAsNotMasteredContainer');
            if (markAsNotMasteredContainer) {
                markAsNotMasteredContainer.style.display = 'block';
            }
            
            if (manualJudgment) manualJudgment.style.display = 'none';
        } else {
            AppState.practiceStats.incorrect++;
            DOM.feedback.innerHTML = `
                ✗ 不正确<br>
                <small>参考答案：${Utils.escapeHtml(correctAnswer)}</small>
            `;
            DOM.feedback.className = 'feedback incorrect';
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
        
        const nextWordBtn = document.getElementById('nextWordBtn');
        const checkAnswerBtn = document.getElementById('checkAnswerBtn');
        const showAnswerBtn = document.getElementById('showAnswerBtn');
        const skipBtn = document.getElementById('skipBtn');
        
        if (nextWordBtn) nextWordBtn.style.display = 'block';
        if (checkAnswerBtn) checkAnswerBtn.style.display = 'none';
        if (showAnswerBtn) showAnswerBtn.style.display = 'none';
        if (skipBtn) skipBtn.style.display = 'none';
        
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
        
        DOM.answerInput.value = correctAnswer;
        DOM.answerInput.focus();
    },
    
    // 下一个单词
    nextWord() {
        const currentWord = AppState.practiceWords[AppState.currentWordIndex];
        const currentWordObj = AppState.wordList.find(w => 
            w.word === currentWord.word && w.translation === currentWord.translation);
        
        AppState.currentWordIndex++;
        this.showCurrentWord();
    },
    
    // 跳过单词
    skipWord() {
        const practiceMode = document.getElementById('practiceMode')?.value || 'input';
        if (practiceMode === 'choice') {
            // 在选择题模式下，重置界面
            const choiceModeButtons = document.getElementById('choiceModeButtons');
            const inputModeButtons = document.getElementById('inputModeButtons');
            const nextWordBtn = document.getElementById('nextWordBtn');
            const optionsContainer = document.getElementById('choiceOptionsContainer');
            
            if (choiceModeButtons) choiceModeButtons.style.display = 'flex';
            if (inputModeButtons) inputModeButtons.style.display = 'none';
            if (nextWordBtn) nextWordBtn.style.display = 'none';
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
        
        DOM.practiceModal.classList.remove('active');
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
        DOM.resultModal.classList.remove('active');
        this.startPractice();
    },
    
    // 标记答案
    markAnswerAs(isCorrect) {
        const word = AppState.practiceWords[AppState.currentWordIndex];
        const userAnswer = DOM.answerInput.value.trim();
        const direction = AppState.currentPracticeDirection === 'mixed' ? 
            (word.currentDirection || 'en2zh') : 
            AppState.currentPracticeDirection;
        
        if (isCorrect) {
            // 确保统计正确
            AppState.practiceStats.incorrect = Math.max(0, AppState.practiceStats.incorrect - 1);
            // 防止重复增加正确计数
            const existingWrongIndex = AppState.practiceStats.wrongWords.findIndex(w => 
                w.word === word.word && w.translation === word.translation
            );
            if (existingWrongIndex !== -1) {
                AppState.practiceStats.correct++;
                AppState.practiceStats.wrongWords.splice(existingWrongIndex, 1);
            }
            
            DOM.feedback.textContent = '✓ 手动标记为正确！';
            DOM.feedback.className = 'feedback correct';
            word.learned = true;
            
            // 从错题本中移除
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
            // 确保统计正确
            AppState.practiceStats.correct = Math.max(0, AppState.practiceStats.correct - 1);
            // 防止重复添加到错误列表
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
            
            DOM.feedback.textContent = '✗ 手动标记为错误！';
            DOM.feedback.className = 'feedback incorrect';
            word.learned = false;
            
            // 添加到错题本
            if (typeof WrongBookManager !== 'undefined') {
                WrongBookManager.recordWrongWord(word, userAnswer || '未作答', direction);
            }
            
            Utils.showNotification('已手动标记为错误', 'warning');
        }
        
        const nextWordBtn = document.getElementById('nextWordBtn');
        const skipBtn = document.getElementById('skipBtn');
        if (nextWordBtn) nextWordBtn.style.display = 'block';
        if (skipBtn) skipBtn.style.display = 'none';
        
        this.updatePracticeStats();
        Utils.saveToLocalStorage();
    },
    
    // 更新练习统计
    updatePracticeStats() {
        DOM.practiceCorrect.textContent = AppState.practiceStats.correct;
        DOM.practiceIncorrect.textContent = AppState.practiceStats.incorrect;
        DOM.practiceRemaining.textContent = AppState.practiceWords.length - AppState.currentWordIndex - 1;
        
        const totalAnswered = AppState.practiceStats.correct + AppState.practiceStats.incorrect;
        const accuracy = totalAnswered > 0 ?
            Math.round((AppState.practiceStats.correct / totalAnswered) * 100) : 0;
        DOM.practiceAccuracy.textContent = `${accuracy}%`;
    },
    
    // 更新练习进度
    updatePracticeProgress() {
        const progress = ((AppState.currentWordIndex) / AppState.practiceWords.length) * 100;
        const progressBar = document.getElementById('practiceProgress');
        if (progressBar) {
            progressBar.style.width = `${progress}%`;
        }
    },
    
    // 标记当前单词为未掌握
    markAsNotMastered() {
        const word = AppState.practiceWords[AppState.currentWordIndex];
        const direction = AppState.currentPracticeDirection === 'mixed' ? 
            (word.currentDirection || 'en2zh') : 
            AppState.currentPracticeDirection;
        
        // 将单词标记为未掌握
        word.learned = false;
        
        // 更新统计
        AppState.practiceStats.correct = Math.max(0, AppState.practiceStats.correct - 1);
        AppState.practiceStats.incorrect++;
        
        // 添加到错误列表
        const existingWrongIndex = AppState.practiceStats.wrongWords.findIndex(w => 
            w.word === word.word && w.translation === word.translation
        );
        if (existingWrongIndex === -1) {
            AppState.practiceStats.wrongWords.push({
                word: word.word,
                translation: word.translation,
                userAnswer: DOM.answerInput.value.trim() || '未作答',
                direction: direction,
                autoJudgedWrong: false
            });
        }
        
        // 更新反馈显示
        DOM.feedback.innerHTML = '✗ 已标记为未掌握！';
        DOM.feedback.className = 'feedback incorrect';
        
        // 隐藏"标记为未掌握"按钮
        const markAsNotMasteredContainer = document.getElementById('markAsNotMasteredContainer');
        if (markAsNotMasteredContainer) {
            markAsNotMasteredContainer.style.display = 'none';
        }
        
        // 添加到错题本
        if (typeof WrongBookManager !== 'undefined') {
            WrongBookManager.recordWrongWord(word, DOM.answerInput.value.trim() || '未作答', direction);
        }
        
        this.updatePracticeStats();
        Utils.saveToLocalStorage();
        
        Utils.showNotification('已标记为未掌握，已加入错题本', 'warning');
    }
};