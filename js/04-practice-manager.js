// ==================== 练习管理器 ====================
const PracticeManager = {
    // 开始练习
    startPractice(reviewQueue = null) {
        if (reviewQueue) {
            this.startWords(reviewQueue, reviewQueue.length);
            return;
        }
        const scope = DOM.practiceScope.value;
        let selectedWords = [];

        if (scope === 'group') {
            const groupId = parseInt(DOM.practiceGroupSelect.value);
            const group = AppState.groups.find(g => g.id === groupId);
            if (!group || group.wordIndexes.length === 0) {
                Utils.showNotification('该分组没有单词', 'warning');
                return;
            }

            // 获取分组所有单词
            selectedWords = group.wordIndexes.map(i => AppState.wordList[i]).filter(w => w);

            // 检查"排除已掌握"选项
            const excludeMastered = DOM.excludeMastered?.checked;
            if (excludeMastered) {
                const originalCount = selectedWords.length;
                selectedWords = selectedWords.filter(w => !w.learned);
                if (selectedWords.length === 0) {
                    Utils.showNotification('排除已掌握后没有单词', 'warning');
                    return;
                }
                if (selectedWords.length < originalCount) {
                    Utils.showNotification(`已排除 ${originalCount - selectedWords.length} 个已掌握单词`, 'info');
                }
            }
        } else if (scope === 'wrong') {
            selectedWords = this.getWrongPracticeWords();
            if (selectedWords.length === 0) {
                Utils.showNotification('错题本没有需要复习的单词', 'info');
                return;
            }
        } else if (scope === 'sr-due') {
            selectedWords = this.getSpacedReviewWords();
            if (selectedWords.length === 0) {
                Utils.showNotification('间隔复习没有待复习单词', 'info');
                return;
            }
        } else if (scope === 'small-group') {
            const groupId = parseInt(DOM.practiceGroupSelect.value);
            const group = AppState.groups.find(g => g.id === groupId);
            if (!group || group.wordIndexes.length === 0) {
                Utils.showNotification('该分组没有单词', 'warning');
                return;
            }
            const smallGroupId = DOM.practiceSmallGroupSelect?.value;
            if (smallGroupId) {
                const smallGroupWords = SmallGroupManager.getSmallGroupWords(groupId, smallGroupId);
                if (!smallGroupWords || smallGroupWords.length === 0) {
                    Utils.showNotification('该小分组没有单词', 'warning');
                    return;
                }
                selectedWords = [...smallGroupWords];
            } else {
                // “整个分组”是合法选择，未选择具体小分组时练习大分组全部词条。
                selectedWords = group.wordIndexes.map(i => AppState.wordList[i]).filter(Boolean);
            }
            const excludeMastered = DOM.excludeMastered?.checked;
            if (excludeMastered) {
                const originalCount = selectedWords.length;
                selectedWords = selectedWords.filter(w => !w.learned);
                if (selectedWords.length === 0) {
                    Utils.showNotification('排除已掌握后没有单词', 'warning');
                    return;
                }
                if (selectedWords.length < originalCount) {
                    Utils.showNotification(`已排除 ${originalCount - selectedWords.length} 个已掌握单词`, 'info');
                }
            }
        } else if (scope === 'all') {
            selectedWords = [...AppState.wordList];
        } else {
            selectedWords = AppState.wordList.filter(w => w.selected);
            if (selectedWords.length === 0) selectedWords = [...AppState.wordList];
        }

        if (selectedWords.length === 0) {
            Utils.showNotification('没有更多单词了', 'warning');
            return;
        }

        const practiceCount = Math.max(1, Math.min(parseInt(DOM.practiceCount.value) || 10, selectedWords.length));
        this.startWords(selectedWords, practiceCount);
    },

    getWrongPracticeWords() {
        return AppState.wrongWordsBook.filter(word => !word.mastered)
            .map(word => AppState.wordList.find(entry => entry.word === word.word && entry.translation === word.translation))
            .filter(Boolean);
    },

    getSpacedReviewWords() {
        if (typeof SpacedRepetition === 'undefined') return AppState.wordList.filter(word => word.selected);
        const dueWords = SpacedRepetition.getDueWords(AppState.wordList);
        return dueWords.length ? dueWords : SpacedRepetition.getPriorityWords(AppState.wordList, 30);
    },

    startWords(selectedWords, practiceCount) {
        AppState.practiceWords = [...selectedWords];

        const practiceOrder = DOM.practiceOrder?.value || 'sequential';
        if (practiceOrder === 'random') {
            AppState.practiceWords = this.shuffleArray(AppState.practiceWords).slice(0, practiceCount);
        } else if (AppState.practiceWords.length > practiceCount) {
            AppState.practiceWords = AppState.practiceWords.slice(0, practiceCount);
        }

        AppState.currentWordIndex = 0;
        AppState.practiceStats = {
            correct: 0,
            incorrect: 0,
            total: AppState.practiceWords.length,
            wrongWords: [],
            consecutiveCorrect: 0,
            longestStreak: 0,
            startTime: Date.now(),
            newWordsCount: 0,
            reviewWordsCount: 0,
            reviewCorrect: 0,
            reviewIncorrect: 0
        };

        AppState.currentPracticeDirection = DOM.practiceDirection.value;
        this.startPracticeSession();
    },

    // 设置练习模式
    practiceWrongWords() {
        const wrongWords = AppState.wrongWordsBook.filter(w => !w.mastered);

        if (wrongWords.length === 0) {
            Utils.showNotification('错题本没有需要复习的单词', 'info');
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
            wrongWords: [],
            consecutiveCorrect: 0,
            longestStreak: 0,
            startTime: Date.now(),
            newWordsCount: 0,
            reviewWordsCount: 0,
            reviewCorrect: 0,
            reviewIncorrect: 0
        };

        AppState.currentPracticeDirection = 'mixed';
        DOM.practiceDirection.value = 'mixed';

        this.startPracticeSession();
    },

    // 随机练习（别名）
    randomPractice() {
        if (AppState.wordList.length === 0) {
            Utils.showNotification('单词列表为空', 'warning');
            return;
        }

        const practiceCount = parseInt(DOM.practiceCount.value) || 10;

        AppState.practiceWords = this.shuffleArray([...AppState.wordList])
            .slice(0, Math.min(practiceCount, AppState.wordList.length));
        AppState.currentWordIndex = 0;
        AppState.practiceStats = {
            correct: 0,
            incorrect: 0,
            total: AppState.practiceWords.length,
            wrongWords: [],
            consecutiveCorrect: 0,
            longestStreak: 0,
            startTime: Date.now(),
            newWordsCount: 0,
            reviewWordsCount: 0,
            reviewCorrect: 0,
            reviewIncorrect: 0
        };

        AppState.currentPracticeDirection = DOM.practiceDirection.value;

        this.startPracticeSession();
    },

    // // 只练错题（入口）
    practiceWrongOnly() {
        this.practiceWrongWords();
    },

    // 随机练习（用户入口）
    startRandomPractice() {
        this.randomPractice();
    },

    // 閹垫挷璐￠弫鎵矋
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

        // // 恢复全局快捷键上下文
        if (typeof KeyboardShortcuts !== 'undefined' && KeyboardShortcuts.setContext) {
            KeyboardShortcuts.setContext('practice');
        }

        this._cancelAutoAdvance();
        AppState.practiceStats.skipped = 0;
        this.updatePracticeStats();
        this.showCurrentWord();
        
        DOM.answerInput.focus();
        
        // 移动端键盘适配：键盘弹起时确保输入框可见
        if (window.visualViewport) {
            this._viewportHandler = () => {
                if (DOM.answerInput && DOM.practiceModal) {
                    const inputRect = DOM.answerInput.getBoundingClientRect();
                    const vpBottom = window.visualViewport.height;
                    if (inputRect.bottom > vpBottom) {
                        DOM.answerInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                }
            };
            window.visualViewport.addEventListener('resize', this._viewportHandler);
        }
    },

    // 閸氼垰濮╃拋鈩冩閸?
    startTimer() {
        if (AppState.timerInterval) {
            clearInterval(AppState.timerInterval);
            AppState.timerInterval = null;
        }

        const enableTimer = DOM.enableTimer.checked;
        if (enableTimer) {
            const timerDuration = parseInt(DOM.timerDuration.value) || 30;
            AppState.remainingTime = timerDuration;
            if (DOM.timerDisplay) {
                DOM.timerDisplay.textContent = AppState.remainingTime;
                DOM.timerDisplay.className = 'timer';
            }
            if (DOM.timerContainer) DOM.timerContainer.style.display = 'block';

            AppState.timerInterval = setInterval(() => {
                AppState.remainingTime--;
                if (DOM.timerDisplay) DOM.timerDisplay.textContent = AppState.remainingTime;

                if (AppState.remainingTime <= 10) {
                    if (DOM.timerDisplay) DOM.timerDisplay.className = 'timer danger';
                } else if (AppState.remainingTime <= 20) {
                    if (DOM.timerDisplay) DOM.timerDisplay.className = 'timer warning';
                } else {
                    if (DOM.timerDisplay) DOM.timerDisplay.className = 'timer';
                }

                if (AppState.remainingTime <= 0) {
                    clearInterval(AppState.timerInterval);
                    AppState.timerInterval = null;
                    this.onTimerExpired();
                }
            }, 1000);
        } else {
                        if (DOM.timerContainer) DOM.timerContainer.style.display = 'none';
        }
    },

    // 计时器到期处理
    onTimerExpired() {
        if (DOM.nextWordBtn?.style.display === 'block') {
            this.nextWord();
            return;
        }
        const userAnswer = DOM.answerInput?.style.display !== 'none' && DOM.answerInput?.value.trim();
        if (userAnswer) {
            this.checkAnswer();
        } else {
            this.skipWord();
            Utils.showNotification('计时结束，已跳过此词', 'warning');
        }
    },

    // // 设置练习方向和提示信息
    _setupDirectionAndHint(word, practiceMode) {
        // // 拼写模式 - 调用拼写检查
        if (practiceMode === 'spelling') {
            AppState.currentPracticeDirection = 'zh2en';
        }
        // 听写模式 - 强制 zh2en（听英文写英文）
        if (practiceMode === 'dictation') {
            AppState.currentPracticeDirection = 'zh2en';
        }

        const spellingHintEl = DOM.spellingHint;

        if (practiceMode === 'dictation') {
            // 听写模式：不显示单词，显示听写提示
            if (DOM.currentWord) DOM.currentWord.textContent = '🎧 听写中...';
            if (DOM.currentWord) DOM.currentWord.style.fontSize = '18px';
            if (DOM.currentWord) DOM.currentWord.style.opacity = '0.7';
            DOM.practiceHint.textContent = '🎧 听英文，输入你听到的英文单词';
            if (spellingHintEl) spellingHintEl.style.display = 'none';
            return; // 听写模式提前返回，避免被下面 direction 分支覆盖显示
        } else if (AppState.currentPracticeDirection === 'en2zh') {
            DOM.currentWord.textContent = word.word;
            DOM.practiceHint.textContent = practiceMode === 'choice' ? '选择正确的中文释义' : (practiceMode === 'dictation' ? '🎧 听写，输入中文翻译' : '输入中文翻译');
            if (spellingHintEl) spellingHintEl.style.display = 'none';
        } else if (AppState.currentPracticeDirection === 'zh2en') {
            DOM.currentWord.textContent = word.translation;
            if (practiceMode === 'spelling' && spellingHintEl) {
                DOM.practiceHint.textContent = '请根据提示拼写英文单词';
                spellingHintEl.innerHTML = this.getSpellingHint(word.word);
                spellingHintEl.style.display = 'block';
            } else {
                DOM.practiceHint.textContent = practiceMode === 'choice' ? '选择正确的英文单词' : (practiceMode === 'dictation' ? '🎧 听写，输入英文单词' : '输入英文单词');
                if (spellingHintEl) spellingHintEl.style.display = 'none';
            }
        } else {
            const isEnglishToChinese = Math.random() > 0.5;
            if (isEnglishToChinese) {
                DOM.currentWord.textContent = word.word;
                DOM.practiceHint.textContent = practiceMode === 'choice' ? '选择正确的中文释义' : (practiceMode === 'dictation' ? '🎧 听写，输入中文翻译' : '输入中文翻译');
                AppState.practiceWords[AppState.currentWordIndex].currentDirection = 'en2zh';
            } else {
                DOM.currentWord.textContent = word.translation;
                DOM.practiceHint.textContent = practiceMode === 'choice' ? '选择正确的英文单词' : (practiceMode === 'dictation' ? '🎧 听写，输入英文单词' : '输入英文单词');
                AppState.practiceWords[AppState.currentWordIndex].currentDirection = 'zh2en';
            }
        }
    },

    // 设置练习UI显示（题目/进度/反馈区域）
    _setupPracticeUI(practiceMode, word) {
        DOM.feedback.textContent = '';
        DOM.feedback.className = 'feedback';

        // 切换不同练习模式前重置所有模式专属区域，避免残留上一个模式的 UI。
        if (DOM.flashcardContainer) DOM.flashcardContainer.style.display = 'none';
        if (DOM.flashcardVoiceRow) DOM.flashcardVoiceRow.style.display = 'none';
        if (DOM.dictationArea) DOM.dictationArea.style.display = 'none';
        if (DOM.currentWord) {
            DOM.currentWord.style.display = '';
            DOM.currentWord.style.fontSize = '';
            DOM.currentWord.style.opacity = '';
        }
        if (DOM.voiceBtn) DOM.voiceBtn.style.display = '';

        if (DOM.markAsNotMasteredContainer) {
            DOM.markAsNotMasteredContainer.style.display = 'none';
        }

                                                                if (DOM.nextWordBtn) DOM.nextWordBtn.style.display = 'none';
        if (DOM.manualJudgment) DOM.manualJudgment.style.display = 'none';
        if (DOM.checkAnswerBtn) DOM.checkAnswerBtn.style.display = 'inline-block';
        if (DOM.showAnswerBtn) DOM.showAnswerBtn.style.display = 'inline-block';

        if (practiceMode === 'choice') {
            if (DOM.answerInput) DOM.answerInput.style.display = 'none';
            if (DOM.inputModeButtons) DOM.inputModeButtons.style.display = 'none';
            if (DOM.choiceModeButtons) DOM.choiceModeButtons.style.display = 'flex';
            if (DOM.choiceOptionsContainer) DOM.choiceOptionsContainer.style.display = 'block';

            if (typeof ChoicePracticeManager !== 'undefined') {
                const direction = AppState.currentPracticeDirection === 'mixed' ?
                    (AppState.practiceWords[AppState.currentWordIndex].currentDirection || 'en2zh') :
                    AppState.currentPracticeDirection;
                ChoicePracticeManager.displayChoiceOptions(word, direction);
            }

            const helpLetterBtn2 = DOM.helpLetterBtn;
            if (helpLetterBtn2) helpLetterBtn2.style.display = 'none';
        } else if (practiceMode === 'spelling') {
            if (DOM.answerInput) DOM.answerInput.style.display = 'block';
            DOM.answerInput.value = '';
            if (DOM.answerInput) DOM.answerInput.focus();
            if (DOM.inputModeButtons) DOM.inputModeButtons.style.display = 'flex';
            if (DOM.choiceModeButtons) DOM.choiceModeButtons.style.display = 'none';
            if (DOM.choiceOptionsContainer) DOM.choiceOptionsContainer.style.display = 'none';

            if (DOM.skipBtn) DOM.skipBtn.style.display = 'inline-block';
            // 拼写模式隐藏发音按钮（部分Android WebView发音有兼容问题）
            if (DOM.voiceBtn) DOM.voiceBtn.style.display = 'none';

            const helpLetterBtn2 = DOM.helpLetterBtn;
            if (helpLetterBtn2) helpLetterBtn2.style.display = 'inline-block';
        } else if (practiceMode === 'flashcard') {
            if (DOM.answerInput) DOM.answerInput.style.display = 'none';
            if (DOM.inputModeButtons) DOM.inputModeButtons.style.display = 'none';
            if (DOM.choiceModeButtons) DOM.choiceModeButtons.style.display = 'none';
            if (DOM.choiceOptionsContainer) DOM.choiceOptionsContainer.style.display = 'none';
            const helpLetterBtn2 = DOM.helpLetterBtn;
            if (helpLetterBtn2) helpLetterBtn2.style.display = 'none';

            if (DOM.skipBtn) DOM.skipBtn.style.display = 'none';

            if (DOM.checkAnswerBtn) DOM.checkAnswerBtn.style.display = 'none';
            if (DOM.showAnswerBtn) DOM.showAnswerBtn.style.display = 'none';

            this.renderFlashcard(word);
        } else if (practiceMode === 'dictation') {
            if (DOM.answerInput) DOM.answerInput.style.display = 'block';
            DOM.answerInput.value = '';
            if (DOM.answerInput) DOM.answerInput.focus();
            if (DOM.inputModeButtons) DOM.inputModeButtons.style.display = 'flex';
            if (DOM.choiceModeButtons) DOM.choiceModeButtons.style.display = 'none';
            if (DOM.choiceOptionsContainer) DOM.choiceOptionsContainer.style.display = 'none';

            // 隐藏单词显示，显示听写区域
            if (DOM.currentWord) DOM.currentWord.style.display = 'none';
            if (DOM.dictationArea) DOM.dictationArea.style.display = 'block';

            if (DOM.skipBtn) DOM.skipBtn.style.display = 'inline-block';

            const helpLetterBtn2 = DOM.helpLetterBtn;
            if (helpLetterBtn2) helpLetterBtn2.style.display = 'none';
        } else {
            if (DOM.answerInput) DOM.answerInput.style.display = 'block';
            DOM.answerInput.value = '';
            if (DOM.answerInput) DOM.answerInput.focus();
            if (DOM.inputModeButtons) DOM.inputModeButtons.style.display = 'flex';
            if (DOM.choiceModeButtons) DOM.choiceModeButtons.style.display = 'none';
            if (DOM.choiceOptionsContainer) DOM.choiceOptionsContainer.style.display = 'none';

                        if (DOM.skipBtn) DOM.skipBtn.style.display = 'inline-block';

            const helpLetterBtn2 = DOM.helpLetterBtn;
            if (helpLetterBtn2) helpLetterBtn2.style.display = 'none';
        }
    },

    // 显示当前单词
    getCurrentWord() {
        if (AppState.practiceWords && AppState.currentWordIndex < AppState.practiceWords.length) {
            return AppState.practiceWords[AppState.currentWordIndex];
        }
        return null;
    },

    showCurrentWord() {
        // 清理之前的语音计时器
        if (this._speakTimeout) {
            clearTimeout(this._speakTimeout);
            this._speakTimeout = null;
        }

        // 停止之前的音频播放
        if (typeof VoiceManager !== 'undefined') {
            VoiceManager.stopAllAudio();
        }

        // 重置拼写状态
        this._resetSpellingState();

        if (AppState.currentWordIndex < AppState.practiceWords.length) {
            const word = AppState.practiceWords[AppState.currentWordIndex];
            const practiceMode = DOM.practiceMode?.value || 'input';

            // 设置练习方向和提示
            this._setupDirectionAndHint(word, practiceMode);

            // 刷新练习UI
            this._setupPracticeUI(practiceMode, word);

            // 若该单词已有学习笔记，提供折叠式快速回顾入口
            this._renderNotePeek(word);

            // 重置计时器
            this.startTimer();
            const isLastWord = AppState.currentWordIndex === AppState.practiceWords.length - 1;
            const skipLabel = isLastWord ? '跳过并结算' : '跳过此词';
            if (DOM.skipBtn) DOM.skipBtn.textContent = skipLabel;
            if (DOM.choiceSkipBtn) DOM.choiceSkipBtn.textContent = skipLabel;

            this.updatePracticeProgress();

            // 获取语音和模式设置
            const enableVoice = DOM.enableVoice.checked;
            const mode = DOM.practiceMode?.value || 'input';
            const shouldSpeak = enableVoice && mode !== 'spelling' && (
                mode === 'dictation' ||
                mode === 'flashcard' ||
                AppState.currentPracticeDirection === 'en2zh'
            );
            if (shouldSpeak) {
                // 听写模式：立即播放（不走 setTimeout，避免丢失用户手势）
                if (mode === 'dictation') {
                    if (typeof VoiceManager !== 'undefined') {
                        VoiceManager.speakCurrentWord();
                    }
                } else {
                    this._speakTimeout = setTimeout(() => {
                        if (typeof VoiceManager !== 'undefined') {
                            VoiceManager.speakCurrentWord();
                        }
                    }, 300);
                }
            }
        } else {
            this.endPractice();
        }
    },

    // ==================== 拼写模式相关方法 ====================

    // 重置拼写状态
    _resetSpellingState() {
        this._spellingRevealedCount = 1;
    },

    // // 拼写模式 - 已揭示字母数
    _spellingRevealedCount: 1,

    // 练习时快速查看或速记该单词的学习笔记（默认折叠，不剧透答案、不中断练习）
    _renderNotePeek(word) {
        const el = document.getElementById('practiceNotePeek');
        if (!el) return;
        el.open = false;
        if (!word || !word.word || typeof StudyNotes === 'undefined') {
            el.hidden = true;
            el.innerHTML = '';
            return;
        }
        const found = typeof StudyNotes.findNoteForWord === 'function' ? StudyNotes.findNoteForWord(word) : null;
        const note = found?.note;
        const esc = text => Utils.escapeHtml(String(text ?? ''));
        const rows = [];
        if (note) {
            if (note.memo) rows.push(`<div class="pnp-row"><strong>💡 记忆方法：</strong><span>${esc(note.memo)}</span></div>`);
            if (note.roots) rows.push(`<div class="pnp-row"><strong>🌱 词根词缀：</strong><span>${esc(note.roots)}</span></div>`);
            if (note.errorNotes) rows.push(`<div class="pnp-row pnp-warn"><strong>⚠️ 易错点：</strong><span>${esc(note.errorNotes)}</span></div>`);
            if (note.example) {
                rows.push(`<div class="pnp-row"><strong>💬 例句：</strong><span>${esc(note.example)}${note.exampleTranslation ? `<br><small>${esc(note.exampleTranslation)}</small>` : ''}</span></div>`);
            }
            if (note.tags) rows.push(`<div class="pnp-row"><strong>🏷️ 标签：</strong><span>${esc(note.tags)}</span></div>`);
        }
        const summaryText = rows.length
            ? '📝 查看 / 补充我的学习笔记（点击展开）'
            : '📝 为此词速记一条笔记（不中断练习）';
        el.innerHTML = `
            <summary>${summaryText}</summary>
            <div class="pnp-body">
                ${rows.join('')}
                <div class="pnp-quick-form">
                    <input type="text" id="pnpQuickMemo" class="pnp-quick-input" maxlength="400" placeholder="${note?.memo ? '更新记忆方法或联想…' : '写下联想、词根或易错点…'}" value="${esc(note?.memo || '')}" autocomplete="off">
                    <button type="button" id="pnpQuickSave" class="btn btn-primary btn-small">💾 保存</button>
                </div>
            </div>
        `;
        el.hidden = false;

        const saveQuickNote = () => {
            const input = document.getElementById('pnpQuickMemo');
            const memo = (input?.value || '').trim();
            if (!memo) {
                Utils.showNotification('请先输入记忆笔记内容', 'info');
                return;
            }
            const key = found?.key || (word.id != null ? 'word:' + word.id : 'note:' + StudyNotes.uid());
            const ok = StudyNotes.commit('练习中速记 ' + word.word, () => {
                const prev = StudyNotes.state.notes[key] || {};
                StudyNotes.state.notes[key] = {
                    ...prev,
                    id: prev.id || StudyNotes.uid(),
                    word: prev.word || word.word,
                    phonetic: prev.phonetic || word.phonetic || '',
                    translation: prev.translation || word.translation || '',
                    memo,
                    updatedAt: new Date().toISOString()
                };
            });
            if (ok) {
                Utils.showNotification('学习笔记已保存 📝', 'success');
                this._renderNotePeek(word);
                const reopened = document.getElementById('practiceNotePeek');
                if (reopened) reopened.open = true;
            }
        };

        document.getElementById('pnpQuickSave')?.addEventListener('click', saveQuickNote);
        document.getElementById('pnpQuickMemo')?.addEventListener('keydown', e => {
            e.stopPropagation();
            if (e.key === 'Enter') {
                e.preventDefault();
                saveQuickNote();
            }
        });
    },

    // 获取拼写提示（已揭示字母 + 下划线占位）
    getSpellingHint(word) {
        if (!word || word.length === 0) return '';
        const revealed = Math.min(this._spellingRevealedCount, word.length);
        let html = '';
        for (let i = 0; i < word.length; i++) {
            if (i < revealed) {
                html += `<span style="color: var(--accent-color, #4A90D9); font-weight: bold; font-size: 1.3em;">${word[i]}</span>`;
            } else {
                html += `<span style="color: var(--text-secondary, #888); font-size: 1.3em;">_</span>`;
            }
        }
        html += ` <span style="color: var(--text-secondary, #888); font-size: 0.8em; margin-left: 8px;">(${word.length} 个字母)</span>`;
        return html;
    },

    // 拼写模式 - 检查拼写答案
    checkSpelling() {
        const word = AppState.practiceWords[AppState.currentWordIndex];
        const userAnswer = DOM.answerInput.value.trim();

        if (!userAnswer) {
            Utils.showNotification('请输入答案', 'warning');
            return;
        }

        const correct = word.word;
        const user = userAnswer.trim();

        // 闁劕鐡уВ宥夌彯娴滎喖顕В?
        let resultHtml = '';
        let allCorrect = true;
        const maxLen = Math.max(correct.length, user.length);

        for (let i = 0; i < maxLen; i++) {
            if (i >= user.length) {
                resultHtml += `<span style="color: #e74c3c; font-weight: bold; text-decoration: underline;">${correct[i]}</span>`;
                allCorrect = false;
            } else if (i >= correct.length) {
                resultHtml += `<span style="color: #e67e22; text-decoration: line-through;">${user[i]}</span>`;
                allCorrect = false;
            } else if (user[i].toLowerCase() === correct[i].toLowerCase()) {
                resultHtml += `<span style="color: #27ae60; font-weight: bold;">${correct[i]}</span>`;
            } else {
                resultHtml += `<span style="color: #e74c3c; font-weight: bold;">${correct[i]}</span>`;
                allCorrect = false;
            }
        }

        DOM.feedback.innerHTML = `拼写结果: ${resultHtml}`;
        DOM.feedback.className = allCorrect ? 'feedback correct' : 'feedback incorrect';

        // 比较用户答案和正确答案
        const userDirection = AppState.currentPracticeDirection === 'en2zh' ? 'en2zh' : (AppState.currentPracticeDirection === 'zh2en' ? 'zh2en' : (word.currentDirection || 'en2zh'));
        this.recordAnswerResult(allCorrect, userAnswer, correct, word, userDirection);

        // 闁俺绻冮崥搴㈢闂勩倕鍑￠幓顓犮仛
        if (allCorrect) {
            this._spellingRevealedCount = 1;
        }
    },

    // 閹绘劗銇氭稉瀣╃娑擃亜鐡уВ?
    helpNextLetter() {
        const word = AppState.practiceWords[AppState.currentWordIndex];
        if (!word || !word.word) return;

        this._spellingRevealedCount = (this._spellingRevealedCount) + 1;

        if (this._spellingRevealedCount >= word.word.length) {
            Utils.showNotification('所有字母已显示，即将自动填入', 'info');
            // 完成当前词 - 进入答案
            DOM.answerInput.value = word.word;
        }

        const spellingHintEl = DOM.spellingHint;
        if (spellingHintEl) {
            spellingHintEl.innerHTML = this.getSpellingHint(word.word);
        }
    },

    // ==================== 检查答案 ====================

    checkAnswer() {
        const practiceMode = DOM.practiceMode?.value || 'input';

        // 拼写模式 - 调用拼写检查
        if (practiceMode === 'spelling') {
            this.checkSpelling();
            return;
        }

        const userAnswer = DOM.answerInput.value.trim();
        if (!userAnswer) {
            Utils.showNotification('请输入答案', 'warning');
            return;
        }

        const word = AppState.practiceWords[AppState.currentWordIndex];
        let correctAnswer, userDirection;

        // 听写模式：强制对英文答案
        if (practiceMode === 'dictation') {
            correctAnswer = word.word;
            userDirection = 'zh2en';
        } else if (AppState.currentPracticeDirection === 'en2zh') {
            correctAnswer = word.translation;
            userDirection = 'en2zh';
        } else if (AppState.currentPracticeDirection === 'zh2en') {
            correctAnswer = word.word;
            userDirection = 'zh2en';
        } else {
            userDirection = word.currentDirection || 'en2zh';
            correctAnswer = userDirection === 'en2zh' ? word.translation : word.word;
        }

        // 继续下一题
        const isCorrect = userAnswer.toLowerCase() === correctAnswer.toLowerCase();

        this.recordAnswerResult(isCorrect, userAnswer, correctAnswer, word, userDirection);
    },

    // 濡紕纭﹂崠褰掑帳缁犳纭?
    fuzzyMatch(userAnswer, correctAnswer) {
        const user = userAnswer.toLowerCase().replace(/\s+/g, ' ').trim();
        const correct = correctAnswer.toLowerCase().replace(/\s+/g, ' ').trim();

        if (user === correct) return true;

        const cleanUser = user.replace(/[(){}.,?!;,)]/g, '').trim();
        const cleanCorrect = correct.replace(/[(){}.,?!;,)]/g, '').trim();

        if (cleanUser === cleanCorrect) return true;

        if (user.includes(correct) || correct.includes(user)) return true;

        const userWords = user.split(/[ ;,)]+/g).filter(w => w.length > 0);
        const correctWords = correct.split(/[ ;,)]+/g).filter(w => w.length > 0);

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

    // 标记答案面板（标记正确/错误按钮）
    recordAnswerResult(isCorrect, userAnswer, correctAnswer, word, direction) {
        word.lastReviewed = new Date().toISOString();
        word.reviewCount = (word.reviewCount || 0) + 1;

        // === 标记正确/错误 ===
        if (typeof SpacedRepetition !== 'undefined' && word.reviewData) {
            // 更新wordList中的学习状态
            const originalWord = AppState.wordList.find(w =>
                w.word === word.word && w.translation === word.translation
            );
            if (originalWord && originalWord.reviewData) {
                const quality = isCorrect ? 'correct' : 'wrong';
                SpacedRepetition.processAnswer(originalWord, quality);
            }
        }

                if (isCorrect) {
            AppState.practiceStats.correct++;
            AppState.practiceStats.consecutiveCorrect++;
            if (AppState.practiceStats.consecutiveCorrect > AppState.practiceStats.longestStreak) {
                AppState.practiceStats.longestStreak = AppState.practiceStats.consecutiveCorrect;
            }

            // Track new vs review words
            if (word.learned || word.reviewCount > 1) {
                AppState.practiceStats.reviewWordsCount++;
                AppState.practiceStats.reviewCorrect++;
            } else {
                AppState.practiceStats.newWordsCount++;
            }

            // // 构建SR复习时间字符串
            let nextReviewStr = '';
            if (typeof SpacedRepetition !== 'undefined' && word.reviewData) {
                const originalWord = AppState.wordList.find(w =>
                    w.word === word.word && w.translation === word.translation
                );
                if (originalWord && originalWord.reviewData) {
                    const interval = originalWord.reviewData.interval;
                    nextReviewStr = `<br><small>将在 ${interval} 天后复习</small>`;
                }
            }

            DOM.feedback.innerHTML = `✅ 回答正确!${nextReviewStr}`;
            DOM.feedback.className = 'feedback correct';
            word.learned = true;

            // 显示"标记为未掌握"按钮
                        if (DOM.markAsNotMasteredContainer) {
                DOM.markAsNotMasteredContainer.style.display = 'block';
            }

            if (DOM.manualJudgment) DOM.manualJudgment.style.display = 'none';
        } else {
            AppState.practiceStats.incorrect++;
            AppState.practiceStats.consecutiveCorrect = 0;

            if (word.learned || word.reviewCount > 1) {
                AppState.practiceStats.reviewIncorrect++;
            }

            // 构建SR复习时间字符串（答错时）
            let nextReviewStr = '<br><small>将在 1 天后复习</small>';
            if (typeof SpacedRepetition !== 'undefined' && word.reviewData) {
                const originalWord = AppState.wordList.find(w =>
                    w.word === word.word && w.translation === word.translation
                );
                if (originalWord && originalWord.reviewData) {
                    nextReviewStr = `<br><small>将在 ${originalWord.reviewData.interval} 天后复习</small>`;
                }
            }

            DOM.feedback.innerHTML = `
                ✗ 回答错误<br>
                <small>正确答案:${Utils.escapeHtml(correctAnswer)}</small>
                ${nextReviewStr}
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

            if (DOM.manualJudgment) DOM.manualJudgment.style.display = 'flex';
        }

                                        if (DOM.nextWordBtn) DOM.nextWordBtn.style.display = 'block';
        if (DOM.checkAnswerBtn) DOM.checkAnswerBtn.style.display = 'none';
        if (DOM.showAnswerBtn) DOM.showAnswerBtn.style.display = 'none';
        if (DOM.skipBtn) DOM.skipBtn.style.display = 'none';

        this.updatePracticeStats();
        Utils.saveToLocalStorage();
    },

    // 显示答案
    showAnswer() {
        const word = AppState.practiceWords[AppState.currentWordIndex];
        const practiceMode = DOM.practiceMode?.value || 'input';
        let correctAnswer;

        // 听写模式：强制显示英文
        if (practiceMode === 'dictation') {
            correctAnswer = word.word;
        } else if (AppState.currentPracticeDirection === 'en2zh') {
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

    // 娑撳绔存稉顏勫礋鐠?
    nextWord() {
        if (!DOM.practiceModal.classList.contains('active') || !this.getCurrentWord()) return;
        this._cancelAutoAdvance();
        AppState.currentWordIndex++;
        this.showCurrentWord();
    },

    skipWord() {
        if (!DOM.practiceModal.classList.contains('active') || !this.getCurrentWord()) return;
        AppState.practiceStats.skipped++;
        AppState.practiceStats.consecutiveCorrect = 0;
        this.nextWord();
    },

    // 结束练习
    endPractice() {
        if (!DOM.practiceModal.classList.contains('active')) return;
        if (AppState.timerInterval) {
            clearInterval(AppState.timerInterval);
            AppState.timerInterval = null;
        }

        if (this._speakTimeout) {
            clearTimeout(this._speakTimeout);
            this._speakTimeout = null;
        }

        // 移动端键盘适配清理
        if (this._viewportHandler && window.visualViewport) {
            window.visualViewport.removeEventListener('resize', this._viewportHandler);
            this._viewportHandler = null;
        }

        if (typeof VoiceManager !== 'undefined') {
            VoiceManager.stopAllAudio();
        }

        this._cancelAutoAdvance();

        // 恢复全局快捷键上下文
        if (typeof KeyboardShortcuts !== 'undefined' && KeyboardShortcuts.setContext) {
            KeyboardShortcuts.setContext('global');
        }

        // 恢复听写模式下的显示
        if (DOM.dictationArea) DOM.dictationArea.style.display = 'none';
        if (DOM.currentWord) {
            DOM.currentWord.style.display = '';
            DOM.currentWord.style.fontSize = '';
            DOM.currentWord.style.opacity = '';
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
            skipped: AppState.practiceStats.skipped,
            accuracy: accuracy,
            direction: AppState.currentPracticeDirection
        };

        AppState.learningHistory.unshift(session);
        if (AppState.learningHistory.length > 50) {
            AppState.learningHistory = AppState.learningHistory.slice(0, 50);
        }

        this.showResultModal(session);

        // 结果弹窗先显示。统计、趋势图和本地存储可能遍历数千个词条，
        // 放到下一帧空闲时间执行，避免点击结束后界面冻结。
        const refreshAfterPractice = () => {
            if (typeof WordManager !== 'undefined' && WordManager.updateSRStats) {
                WordManager.updateSRStats();
            }
            Utils.saveToLocalStorage();
            if (typeof drawTrendChart !== 'undefined') drawTrendChart();
            if (typeof updateStreakDisplay !== 'undefined') updateStreakDisplay();
            if (typeof NotificationManager !== 'undefined') NotificationManager.checkDueWords();
            if (typeof updateStatistics !== 'undefined') updateStatistics();
            if (typeof HistoryManager !== 'undefined') HistoryManager.renderHistory();
        };
        if (typeof requestIdleCallback === 'function') {
            requestIdleCallback(refreshAfterPractice, { timeout: 500 });
        } else {
            setTimeout(refreshAfterPractice, 0);
        }
    },

    // 显示结果弹窗
    showResultModal(session) {
        DOM.finalCorrect.textContent = session.correct;
        DOM.finalIncorrect.textContent = session.incorrect;
        DOM.finalAccuracy.textContent = `${session.accuracy}%`;
        const skippedSummary = document.getElementById('finalSkippedSummary');
        skippedSummary.hidden = !session.skipped;
        skippedSummary.textContent = session.skipped ? `已跳过 ${session.skipped} 题` : '';

        // 结果图标根据正确率变化
        const resultIcon = document.querySelector('.result-icon');
        if (resultIcon) {
            const acc = session.accuracy;
            if (acc >= 95) resultIcon.textContent = '🏆';
            else if (acc >= 80) resultIcon.textContent = '🌟';
            else if (acc >= 60) resultIcon.textContent = '👍';
            else if (acc > 0) resultIcon.textContent = '💪';
            else resultIcon.textContent = '😅';
        }

        const total = session.correct + session.incorrect;
        if (DOM.finalTotal) DOM.finalTotal.textContent = total;
        if (DOM.finalCorrectCount) DOM.finalCorrectCount.textContent = session.correct;
        if (DOM.finalIncorrectCount) DOM.finalIncorrectCount.textContent = session.incorrect;

        // SVG 环形动画
        const ringFill = DOM.resultRingFill;
        if (ringFill) {
            const circumference = 339.292; // 2 * PI * 54
            const offset = circumference - (session.accuracy / 100) * circumference;
            setTimeout(() => {
                ringFill.style.strokeDashoffset = offset;
                // 颜色根据正确率变化
                if (session.accuracy >= 80) ringFill.style.stroke = 'var(--success-color)';
                else if (session.accuracy >= 50) ringFill.style.stroke = 'var(--warning-color)';
                else ringFill.style.stroke = 'var(--danger-color)';
            }, 100);
            // 初始为灰色
            ringFill.style.strokeDashoffset = circumference;
            ringFill.style.stroke = 'var(--border-color)';
        }
        // 兼容旧代码中的 resultAccuracyBar 引用
        if (DOM.resultAccuracyBar) {
            DOM.resultAccuracyBar.style.width = `${session.accuracy}%`;
        }

        // 最长连续正确
        const streak = AppState.practiceStats.longestStreak || 0;
        if (DOM.finalLongestStreak) DOM.finalLongestStreak.textContent = streak;

        // 用时计算
        const startTime = AppState.practiceStats.startTime;
        let durationSeconds = 0;
        if (startTime) {
            durationSeconds = Math.floor((Date.now() - startTime) / 1000);
        }
        const minutes = Math.floor(durationSeconds / 60);
        const seconds = durationSeconds % 60;
        if (DOM.finalDuration) {
            DOM.finalDuration.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
        }

        // 掌握度变化
        const newWords = AppState.practiceStats.newWordsCount || 0;
        const reviewWords = AppState.practiceStats.reviewWordsCount || 0;
        const reviewCorrect = AppState.practiceStats.reviewCorrect || 0;
        const reviewIncorrect = AppState.practiceStats.reviewIncorrect || 0;
        const reviewTotal = reviewCorrect + reviewIncorrect;
        const reviewAccuracy = reviewTotal > 0 ? Math.round((reviewCorrect / reviewTotal) * 100) : 0;

        if (DOM.finalNewWords) DOM.finalNewWords.textContent = newWords;
        if (DOM.finalReviewWords) DOM.finalReviewWords.textContent = reviewWords;
        if (DOM.finalReviewAccuracy) DOM.finalReviewAccuracy.textContent = `${reviewAccuracy}%`;
        if (DOM.resultMasterySection) {
            DOM.resultMasterySection.style.display = (newWords > 0 || reviewWords > 0) ? 'block' : 'none';
        }

        // 错题列表
        const wrongWords = AppState.practiceStats.wrongWords;
        if (DOM.finalWrongCount) DOM.finalWrongCount.textContent = wrongWords.length;

        if (wrongWords.length === 0) {
            DOM.resultWrongWordsList.innerHTML = '<div class="result-wrong-empty">没有更多错词 🎉</div>';
        } else {
            let html = '';
            wrongWords.forEach((item, index) => {
                const directionText = item.direction === 'en2zh' ? '英译中' : '中译英';
                const autoText = item.autoJudgedWrong ? '(自动判定)' : '(手动判定)';
                html += `
                    <div class="result-wrong-item" data-index="${index}">
                        <div class="result-wrong-item-top">
                            <div class="result-wrong-item-word"><strong>${Utils.escapeHtml(item.word)}</strong> — ${Utils.escapeHtml(item.translation)}</div>
                            <button type="button" class="btn btn-secondary btn-small result-wrong-note-btn" data-note-index="${index}" title="为该错词记学习笔记">📝 记笔记</button>
                        </div>
                        <div class="result-wrong-item-answer">你的答案：${Utils.escapeHtml(item.userAnswer)} <span class="result-wrong-item-meta">${directionText} ${autoText}</span></div>
                    </div>
                `;
            });
            DOM.resultWrongWordsList.innerHTML = html;

            // 错词一键跳转记笔记
            DOM.resultWrongWordsList.querySelectorAll('.result-wrong-note-btn').forEach(btn => {
                btn.addEventListener('click', e => {
                    e.stopPropagation();
                    const idx = parseInt(btn.dataset.noteIndex, 10);
                    const wrongItem = wrongWords[idx];
                    if (wrongItem && typeof StudyNotes !== 'undefined') {
                        DOM.resultModal.classList.remove('active');
                        document.body.style.overflow = '';
                        const matched = AppState.wordList.find(w => w.word.toLowerCase() === wrongItem.word.toLowerCase());
                        StudyNotes.open();
                        StudyNotes.openVocabularyWord(matched || { word: wrongItem.word, translation: wrongItem.translation });
                    }
                });
            });

            // 点击错词复习 - 将错词加入练习队列
            DOM.resultWrongWordsList.querySelectorAll('.result-wrong-item').forEach(el => {
                el.addEventListener('click', () => {
                    const index = parseInt(el.dataset.index);
                    const wrongItem = wrongWords[index];
                    if (wrongItem) {
                        // 关闭结果弹窗，直接进入该错词的复习模式
                        DOM.resultModal.classList.remove('active');
                        AppState.practiceWords = [{
                            word: wrongItem.word,
                            translation: wrongItem.translation,
                            selected: true,
                            learned: false,
                            currentDirection: wrongItem.direction
                        }];
                        AppState.currentWordIndex = 0;
                        AppState.practiceStats = {
                            correct: 0,
                            incorrect: 0,
                            total: 1,
                            wrongWords: [],
                            consecutiveCorrect: 0,
                            longestStreak: 0,
                            startTime: Date.now(),
                            newWordsCount: 0,
                            reviewWordsCount: 0,
                            reviewCorrect: 0,
                            reviewIncorrect: 0
                        };
                        AppState.currentPracticeDirection = 'mixed';
                        this.startPracticeSession();
                    }
                });
            });
        }

        DOM.resultModal.classList.add('active');
    },

    // 重新开始练习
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
                wrongWords: [],
                consecutiveCorrect: 0,
                longestStreak: 0,
                startTime: Date.now(),
                newWordsCount: 0,
                reviewWordsCount: 0,
                reviewCorrect: 0,
                reviewIncorrect: 0
            };

            AppState.currentPracticeDirection = 'mixed';
            DOM.practiceDirection.value = 'mixed';

            this.startPracticeSession();
        } else {
            Utils.showNotification('错题本没有需要复习的单词', 'info');
        }
    },

    // 开始新练习（重置）
    startNewPractice() {
        DOM.resultModal.classList.remove('active');
        this.startPractice();
    },

    // 标记答案为正确/错误
    markAnswerAs(isCorrect) {
        const word = AppState.practiceWords[AppState.currentWordIndex];
        const userAnswer = DOM.answerInput.value.trim();
        const direction = AppState.currentPracticeDirection === 'mixed' ?
            (word.currentDirection || 'en2zh') :
            AppState.currentPracticeDirection;

        if (isCorrect) {
            // // 错误时 - 添加到wrongWords列表
            const existingWrongIndex = AppState.practiceStats.wrongWords.findIndex(w =>
                w.word === word.word && w.translation === word.translation
            );
            if (existingWrongIndex !== -1) {
                AppState.practiceStats.incorrect = Math.max(0, AppState.practiceStats.incorrect - 1);
                AppState.practiceStats.correct++;
                AppState.practiceStats.wrongWords.splice(existingWrongIndex, 1);
            }

            AppState.practiceStats.consecutiveCorrect++;
            if (AppState.practiceStats.consecutiveCorrect > AppState.practiceStats.longestStreak) {
                AppState.practiceStats.longestStreak = AppState.practiceStats.consecutiveCorrect;
            }

            DOM.feedback.textContent = '✅ 已标记为掌握';
            DOM.feedback.className = 'feedback correct';
            word.learned = true;

            // 显示标记为掌握反馈
            if (typeof WrongBookManager !== 'undefined') {
                const wrongWordIndex = AppState.wrongWordsBook.findIndex(w =>
                    w.word === word.word && w.translation === word.translation
                );
                if (wrongWordIndex !== -1) {
                    WrongBookManager.toggleWordMastered(wrongWordIndex);
                }
            }

            Utils.showNotification('已标记为掌握', 'success');
        } else {
            // 错误时 - 添加到wrongWords列表
            const existingWrongIndex = AppState.practiceStats.wrongWords.findIndex(w =>
                w.word === word.word && w.translation === word.translation
            );
            if (existingWrongIndex === -1) {
                AppState.practiceStats.correct = Math.max(0, AppState.practiceStats.correct - 1);
                AppState.practiceStats.incorrect++;
                AppState.practiceStats.wrongWords.push({
                    word: word.word,
                    translation: word.translation,
                    userAnswer: userAnswer || '(跳过)',
                    autoJudgedWrong: false
                });
            }

            AppState.practiceStats.consecutiveCorrect = 0;

            DOM.feedback.textContent = '❌ 已标记为未掌握';
            DOM.feedback.className = 'feedback incorrect';
            word.learned = false;

            // 濞ｈ濮為崚浼存晩妫版ɑ婀?
            if (typeof WrongBookManager !== 'undefined') {
                WrongBookManager.recordWrongWord(word, userAnswer || '(跳过)', direction);
            }

            Utils.showNotification('已标记为未掌握', 'warning');
        }

        if (DOM.nextWordBtn) DOM.nextWordBtn.style.display = 'block';
        if (DOM.skipBtn) DOM.skipBtn.style.display = 'none';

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

    // 更新练习进度条
    updatePracticeProgress() {
        const progress = ((AppState.currentWordIndex) / AppState.practiceWords.length) * 100;
        const progressBar = DOM.practiceProgress;
        if (progressBar) {
            progressBar.style.width = `${progress}%`;
        }
    },

    // 标记为未掌握（SR复习时使用）
    markAsNotMastered() {
        const word = AppState.practiceWords[AppState.currentWordIndex];
        const direction = AppState.currentPracticeDirection === 'mixed' ?
            (word.currentDirection || 'en2zh') :
            AppState.currentPracticeDirection;

        // 标记单词为未学习
        word.learned = false;

        // 添加到错题列表
        const existingWrongIndex = AppState.practiceStats.wrongWords.findIndex(w =>
            w.word === word.word && w.translation === word.translation
        );
        if (existingWrongIndex === -1) {
            AppState.practiceStats.correct = Math.max(0, AppState.practiceStats.correct - 1);
            AppState.practiceStats.incorrect++;
            AppState.practiceStats.wrongWords.push({
                word: word.word,
                translation: word.translation,
                userAnswer: DOM.answerInput.value.trim() || '(跳过)',
                direction: direction,
                autoJudgedWrong: false
            });
        }

        // 更新练习反馈UI
        DOM.feedback.innerHTML = '✅ 已标记为未掌握';
        DOM.feedback.className = 'feedback incorrect';

        // 隐藏"标记为未掌握"按钮
                if (DOM.markAsNotMasteredContainer) {
            DOM.markAsNotMasteredContainer.style.display = 'none';
        }

        // 濞ｈ濮為崚浼存晩妫版ɑ婀?
        if (typeof WrongBookManager !== 'undefined') {
            WrongBookManager.recordWrongWord(word, DOM.answerInput.value.trim() || '(跳过)', direction);
        }

        this.updatePracticeStats();
        Utils.saveToLocalStorage();

        Utils.showNotification('已标记为未掌握，已添加到错题本', 'warning');
    },

    // ==================== 闪卡模式 ====================

    renderFlashcard(word) {
        const container = DOM.flashcardContainer;
        const card = DOM.flashcard;
        const wordEl = DOM.flashcardWord;
        const translationEl = DOM.flashcardTranslation;
        const buttons = DOM.flashcardButtons;
        const progressEl = DOM.flashcardProgress;
        const currentWordEl = DOM.currentWord;

        if (!container || !card) return;

        container.style.display = 'block';
        if (currentWordEl) currentWordEl.style.display = 'none';
        if (buttons) buttons.style.display = 'none';
        if (progressEl) {
            const total = AppState.practiceWords?.length || 0;
            const current = (AppState.currentWordIndex ?? 0) + 1;
            progressEl.textContent = `📇 第 ${current}/${total} 张 — 已答: ${AppState.practiceStats.totalAnswered || 0}`;
        }

        // 确保卡片不在翻转状态与无残余拖拽位移
        card.classList.remove('flipped');
        card.style.transform = '';
        card.style.transition = '';

        let swipeBadge = card.querySelector('.flashcard-swipe-badge');
        if (!swipeBadge) {
            swipeBadge = document.createElement('div');
            swipeBadge.className = 'flashcard-swipe-badge';
            card.prepend(swipeBadge);
        }
        swipeBadge.className = 'flashcard-swipe-badge';
        swipeBadge.textContent = '';

        let frontPhonetic = card.querySelector('#flashcardPhonetic');
        if (!frontPhonetic) {
            frontPhonetic = document.createElement('div');
            frontPhonetic.id = 'flashcardPhonetic';
            frontPhonetic.className = 'flashcard-phonetic';
            wordEl.after(frontPhonetic);
        }

        let backNote = card.querySelector('#flashcardBackNote');
        if (!backNote) {
            backNote = document.createElement('div');
            backNote.id = 'flashcardBackNote';
            backNote.className = 'flashcard-back-note';
            translationEl.after(backNote);
        }

        const direction = AppState.currentPracticeDirection === 'zh2en' ? 'zh2en' : 'en2zh';
        const foundNote = typeof StudyNotes !== 'undefined' && typeof StudyNotes.findNoteForWord === 'function'
            ? StudyNotes.findNoteForWord(word) : null;
        const noteObj = foundNote?.note;

        if (direction === 'en2zh') {
            wordEl.textContent = word.word;
            frontPhonetic.textContent = word.phonetic || noteObj?.phonetic || '';
            frontPhonetic.style.display = frontPhonetic.textContent ? 'block' : 'none';
            translationEl.textContent = word.translation;
            if (DOM.practiceHint) DOM.practiceHint.textContent = '🃏 闪卡模式 — 翻卡看释义与笔记，或右滑记得 / 左滑忘了';
        } else {
            wordEl.textContent = word.translation;
            frontPhonetic.textContent = '';
            frontPhonetic.style.display = 'none';
            translationEl.textContent = word.phonetic ? `${word.word}  ${word.phonetic}` : word.word;
            if (DOM.practiceHint) DOM.practiceHint.textContent = '🃏 闪卡模式 — 翻卡看英文与笔记，或右滑记得 / 左滑忘了';
        }

        if (noteObj && (noteObj.memo || noteObj.example)) {
            const parts = [];
            if (noteObj.memo) parts.push(`💡 ${noteObj.memo}`);
            if (noteObj.example) parts.push(`💬 ${noteObj.example}`);
            backNote.textContent = parts.join('\n');
            backNote.style.display = 'block';
        } else {
            backNote.textContent = '';
            backNote.style.display = 'none';
        }

        this._bindFlashcardGestures(card, swipeBadge);
        this._bindFlashcardKeys();

        // 卡片点击翻转（CSS 3D 动画）
        card.onclick = (e) => {
            if (e.target.closest('button')) return; // 按钮点击不翻卡
            if (this._flashcardJustSwiped) { this._flashcardJustSwiped = false; return; }
            const isFlipped = card.classList.contains('flipped');
            if (!isFlipped) {
                card.classList.add('flipped');
                if (buttons) buttons.style.display = 'flex';
            } else {
                card.classList.remove('flipped');
                if (buttons) buttons.style.display = 'none';
            }
        };

        // 闪卡朗读按钮显示
        const voiceRow = DOM.flashcardVoiceRow;
        if (voiceRow) voiceRow.style.display = 'block';
    },

    _bindFlashcardGestures(card, swipeBadge) {
        if (card.dataset.swipeBound === '1') return;
        card.dataset.swipeBound = '1';
        let startX = 0, startY = 0, dx = 0, dy = 0, active = false;

        const onStart = (x, y) => {
            startX = x; startY = y; dx = 0; dy = 0; active = true;
            card.style.transition = 'none';
        };
        const onMove = (x, y) => {
            if (!active) return;
            dx = x - startX;
            dy = y - startY;
            if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
            const rot = Math.max(-12, Math.min(12, dx * 0.05));
            card.style.transform = `translate3d(${dx * 0.45}px, ${Math.min(20, dy * 0.25)}px, 0) rotate(${rot}deg)`;
            const badge = card.querySelector('.flashcard-swipe-badge');
            if (!badge) return;
            if (dx > 50) { badge.textContent = '✓ 记得'; badge.className = 'flashcard-swipe-badge is-know'; }
            else if (dx < -50) { badge.textContent = '✗ 忘了'; badge.className = 'flashcard-swipe-badge is-dont'; }
            else if (dy < -50 && Math.abs(dy) > Math.abs(dx)) { badge.textContent = '? 模糊'; badge.className = 'flashcard-swipe-badge is-half'; }
            else { badge.textContent = ''; badge.className = 'flashcard-swipe-badge'; }
        };
        const onEnd = () => {
            if (!active) return;
            active = false;
            card.style.transition = 'transform 0.2s ease';
            card.style.transform = '';
            const badge = card.querySelector('.flashcard-swipe-badge');
            if (badge) { badge.textContent = ''; badge.className = 'flashcard-swipe-badge'; }
            if (dx > 75) {
                this._flashcardJustSwiped = true;
                this.flashcardResult('know');
            } else if (dx < -75) {
                this._flashcardJustSwiped = true;
                this.flashcardResult('dontknow');
            } else if (dy < -65 && Math.abs(dy) > Math.abs(dx)) {
                this._flashcardJustSwiped = true;
                this.flashcardResult('half');
            }
        };

        card.addEventListener('touchstart', e => {
            if (e.touches.length === 1) onStart(e.touches[0].clientX, e.touches[0].clientY);
        }, { passive: true });
        card.addEventListener('touchmove', e => {
            if (e.touches.length === 1) onMove(e.touches[0].clientX, e.touches[0].clientY);
        }, { passive: true });
        card.addEventListener('touchend', onEnd, { passive: true });
        card.addEventListener('touchcancel', onEnd, { passive: true });
    },

    _bindFlashcardKeys() {
        if (this._flashcardKeysBound) return;
        this._flashcardKeysBound = true;
        document.addEventListener('keydown', e => {
            if (!DOM.practiceModal?.classList.contains('active')) return;
            if (DOM.flashcardContainer?.style.display === 'none') return;
            const activeEl = document.activeElement;
            const tag = activeEl?.tagName;
            if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && activeEl.offsetParent !== null) return;
            if (!DOM.flashcard?.classList.contains('flipped')) return;
            if (e.key === '1') { e.preventDefault(); this.flashcardResult('know'); }
            else if (e.key === '2') { e.preventDefault(); this.flashcardResult('half'); }
            else if (e.key === '3') { e.preventDefault(); this.flashcardResult('dontknow'); }
        });
    },

    flashcardResult(knowledgeLevel) {
        // knowledgeLevel: 'know' | 'half' | 'dontknow'
        const word = AppState.practiceWords[AppState.currentWordIndex];
        const direction = AppState.currentPracticeDirection === 'zh2en' ? 'zh2en' : 'en2zh';

        let isCorrect, label;
        if (knowledgeLevel === 'know') {
            isCorrect = true;
            label = '记住了';
        } else if (knowledgeLevel === 'half') {
            isCorrect = false;
            label = '模糊';
        } else {
            isCorrect = false;
            label = '没记住';
        }

        this.recordAnswerResult(isCorrect, label, word.translation, word, direction);

        const container = DOM.flashcardContainer;
        if (container) container.style.display = 'none';
        const voiceRow = DOM.flashcardVoiceRow;
        if (voiceRow) voiceRow.style.display = 'none';

        const currentWordEl = DOM.currentWord;
        if (currentWordEl) currentWordEl.style.display = '';

        DOM.answerInput.value = '';
        DOM.feedback.textContent = '';
        DOM.feedback.className = 'feedback';

        if (knowledgeLevel === 'know') {
            DOM.feedback.innerHTML = '✅ 记住了';
            DOM.feedback.className = 'feedback correct';
            this._scheduleAutoAdvance();
        } else if (knowledgeLevel === 'half') {
            DOM.feedback.innerHTML = '🤔 模糊';
            DOM.feedback.className = 'feedback incorrect';
        } else {
            DOM.feedback.innerHTML = '❌ 没记住';
            DOM.feedback.className = 'feedback incorrect';
        }

        if (DOM.nextWordBtn) DOM.nextWordBtn.style.display = 'block';

        this.updatePracticeStats();
        Utils.saveToLocalStorage();
    },

    // ==================== 自动下一词 ====================
    _autoAdvanceTimer: null,

    _cancelAutoAdvance() {
        if (this._autoAdvanceTimer) {
            clearTimeout(this._autoAdvanceTimer);
            this._autoAdvanceTimer = null;
        }
    },

    _scheduleAutoAdvance() {
        this._cancelAutoAdvance();
        if (!DOM.enableAutoAdvance?.checked) return;
        if (AppState.currentWordIndex >= AppState.practiceWords.length - 1) return;
        const delay = parseFloat(DOM.autoAdvanceDelay?.value) || 1.5;

        this._autoAdvanceTimer = setTimeout(() => {
            this._autoAdvanceTimer = null;
            this.nextWord();
        }, delay * 1000);
    }
};
