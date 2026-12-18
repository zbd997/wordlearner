// ==================== 单词管理器 ====================
const WordManager = {
    // 虚拟列表状态
    virtualList: null,
    useVirtualList: false,
    currentFilter: '',
    _indexMap: null,

    // 构建单词→索引的映射（O(n) 一次重建）
    _ensureIndexMap() {
        if (this._indexMap) return;
        this._indexMap = Object.create(null);
        AppState.wordList.forEach((w, i) => {
            this._indexMap[w.word + '|' + w.translation] = i;
        });
    },

    // 标记索引映射失效
    _markIndexMapDirty() {
        this._indexMap = null;
    },

    // 初始化
    init() {
        if (typeof VirtualList !== 'undefined') {
            VirtualList.init();
        }
    },

    // 解析单词(升级版:支持 Markdown、AI 提取、传统格式)
    async parseWords() {
        const text = DOM.wordInput.value.trim();
        const validation = Utils.validateInput(text, 'word');

        if (!validation.valid) {
            Utils.showNotification(validation.message, 'warning');
            return;
        }

        const spinner = DOM.loadingSpinner;
        if (spinner) spinner.style.display = 'block';

        try {
            let newWords = [];

            // === 智能格式检测 ===
            // 1. 先用 SmartImporter 检测是否 Markdown 或英文段落
            if (typeof SmartImporter !== 'undefined') {
                const smartResult = SmartImporter.smartParse(text);

                if (smartResult && smartResult.length > 0) {
                    // Markdown 解析成功
                    newWords = smartResult;
                    Utils.showNotification(`Markdown 格式解析: ${newWords.length} 个单词`, 'info');
                } else if (smartResult === null && SmartImporter.isEnglishParagraph(text)) {
                    // 检测到英文段落,走 AI 提取
                    Utils.showNotification('检测到英文段落,正在智能提取单词...', 'info');
                    const extracted = await SmartImporter.aiExtractWords(text);
                    if (extracted && extracted.length > 0) {
                        newWords = extracted;
                        Utils.showNotification(`AI 提取完成: ${newWords.length} 个候选单词(释义需后续查询补充)`, 'info');
                    }
                }
            }

            // 2. 如果智能解析没出结果,回退到传统格式解析
            if (newWords.length === 0) {
                const format = document.querySelector('input[name="parse-format"]:checked')?.value || 'auto';
                const lines = text.split('\n');

                for (let i = 0; i < lines.length; i++) {
                    const line = lines[i].trim();
                    if (!line || line.startsWith('//')) {
                        continue;
                    }

                    const parsedWords = this.parseLine(line, format);
                    if (parsedWords && parsedWords.length > 0) {
                        newWords.push(...parsedWords);
                    }
                }
            }

            if (newWords.length === 0) {
                throw new Error('未找到有效的单词格式。试试:英文单词 + 释义,Markdown 格式,或直接粘贴英文文章');
            }

            // 去重
            const uniqueWords = this.removeDuplicates(newWords);

            // === 初始化间隔重复数据 ===
            if (typeof SpacedRepetition !== 'undefined') {
                SpacedRepetition.initReviewData(uniqueWords);
            }

            AppState.wordList = uniqueWords;
            this._markIndexMapDirty();
            this.renderWordList();
            Utils.saveToLocalStorage();

            const resultDiv = DOM.parseResult;
            if (resultDiv) {
                                if (DOM.wordCount) DOM.wordCount.textContent = uniqueWords.length;
                resultDiv.style.display = 'block';
            }

            // === 更新间隔重复统计 ===
            if (typeof SpacedRepetition !== 'undefined') {
                this.updateSRStats();
            }

            if (typeof updateStatistics !== 'undefined') {
                updateStatistics();
            }
            if (typeof updatePracticeCountMax !== 'undefined') {
                updatePracticeCountMax();
            }

            Utils.showNotification(`成功解析 ${uniqueWords.length} 个单词`, 'success');

        } catch (error) {
            console.error('解析单词失败:', error);
            Utils.showNotification(error.message || '解析失败,请检查输入格式', 'error');
        } finally {
            if (spinner) spinner.style.display = 'none';
        }
    },

    // 间隔重复统计
    updateSRStats() {
        if (typeof SpacedRepetition === 'undefined') return;
        const stats = SpacedRepetition.getStats(AppState.wordList);
        
        // 更新新的卡片容器（v0.04）
                                if (DOM.srDueCount) DOM.srDueCount.textContent = stats.dueToday;
        if (DOM.srLearnedCount) DOM.srLearnedCount.textContent = stats.mastered;
        if (DOM.srLearningCount) DOM.srLearningCount.textContent = stats.learning;
        
        // 兼容旧版面板
        const srBar = DOM.srProgressBar;
                if (srBar && DOM.srStats) {
            const masteredPct = stats.total > 0 ? Math.round(stats.mastered / stats.total * 100) : 0;
            const reviewedPct = stats.total > 0 ? Math.round((stats.mastered + stats.reviewed) / stats.total * 100) : 0;
            srBar.style.width = `${reviewedPct}%`;
            DOM.srStats.innerHTML = `
                📝 总词 ${stats.total} | 🔴 待复习 ${stats.dueToday} | 🟡 学习中 ${stats.learning}
                | 🟢 已复习 ${stats.reviewed} | ⭐ 已牢记 ${stats.mastered} (${masteredPct}%)
            `;
        }

        // SR排期可视化：未来7天复习量
        this.renderSRSchedule();
    },

    // 渲染SR排期图
    renderSRSchedule() {
        const container = DOM.srScheduleChart;
        if (!container) return;

        const today = Utils.formatDateKey();
        const days = ['今天', '明天', '+2天', '+3天', '+4天', '+5天', '+6天'];
        const maxVal = 5; // 最小值防止除以0
        
        // 计算每天到期数
        const counts = days.map((_, offset) => {
            const date = new Date();
            date.setDate(date.getDate() + offset);
            const dateStr = Utils.formatDateKey(date);
            return AppState.wordList.filter(w => {
                const rd = w.reviewData && w.reviewData.nextReviewDate;
                return rd && rd <= dateStr && rd >= today;
            }).length;
        });
        
        const maxCount = Math.max(...counts, maxVal);
        
        let html = '<div style="display: flex; gap: 4px; align-items: flex-end; height: 70px; padding: 8px 0;">';
        counts.forEach((count, i) => {
            const h = Math.max((count / maxCount) * 50, 4);
            const color = i === 0 ? '#f44336' : (count > maxCount * 0.5 ? '#ff9800' : '#4caf50');
            html += `<div style="flex: 1; display: flex; flex-direction: column; align-items: center;">`;
            html += `<span style="font-size: 10px; color: var(--text-secondary);">${count}</span>`;
            html += `<div style="width: 100%; height: ${h}px; background: ${color}; border-radius: 3px 3px 0 0; opacity: ${i === 0 ? 1 : 0.7}; min-height: 3px;"></div>`;
            html += `<span style="font-size: 9px; color: var(--text-secondary); margin-top: 2px;">${days[i]}</span>`;
            html += '</div>';
        });
        html += '</div>';
        container.innerHTML = html;
    },

    // 解析单行
    parseLine(line, format) {
        const words = [];

        if (format === 'column' || (format === 'auto' && this.hasMultipleColumns(line))) {
            return this.parseColumnFormat(line);
        } else if (format === 'csv') {
            return this.parseCSVFormat(line);
        } else {
            return this.parseLineFormat(line);
        }
    },

    // 检查是否多列格式
    hasMultipleColumns(line) {
        return /\s{4,}/.test(line);
    },

    // 解析多列格式
    parseColumnFormat(line) {
        const words = [];
        const columns = line.split(/\s{3,}/);

        for (const column of columns) {
            const trimmed = column.trim();
            if (trimmed) {
                const wordData = this.extractWordPair(trimmed);
                if (wordData) {
                    words.push(wordData);
                }
            }
        }

        if (words.length <= 1) {
            return this.parseSmartColumnFormat(line);
        }

        return words;
    },

    // 智能解析多列格式
    parseSmartColumnFormat(line) {
        const words = [];
        const processedLine = line.replace(/\s{2,}/g, ' |SPLIT| ');
        const parts = processedLine.split(' |SPLIT| ');

        for (const part of parts) {
            const trimmed = part.trim();
            if (trimmed) {
                const wordData = this.extractWordPair(trimmed);
                if (wordData) {
                    words.push(wordData);
                }
            }
        }

        return words;
    },

    // 解析CSV格式
    parseCSVFormat(line) {
        const words = [];
        const parts = line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/);

        if (parts.length >= 2) {
            for (let i = 0; i < parts.length; i += 2) {
                if (i + 1 < parts.length) {
                    const word = parts[i].trim().replace(/^"|"$/g, '');
                    const translation = parts[i + 1].trim().replace(/^"|"$/g, '');

                    if (word && translation) {
                        words.push(this.createWordData(word, translation));
                    }
                }
            }
        } else {
            return this.parseLineFormat(line);
        }

        return words;
    },

    // 解析每行一个单词对
    parseLineFormat(line) {
        const words = [];
        const wordData = this.extractWordPair(line);

        if (wordData) {
            words.push(wordData);
        }

        return words;
    },

    // 提取单词对
    extractWordPair(text) {
        text = text.replace(/\s+/g, ' ').trim();

        // 尝试找到第一个中文字符
        const chineseCharIndex = this.findFirstChineseChar(text);

        if (chineseCharIndex !== -1) {
            let wordEndIndex = chineseCharIndex;
            while (wordEndIndex > 0 &&
                   text[wordEndIndex - 1] !== ' ' &&
                   !this.isChineseChar(text[wordEndIndex - 1])) {
                wordEndIndex--;
            }

            const word = text.substring(0, wordEndIndex).trim();
            const translation = text.substring(wordEndIndex).trim();

            if (word && translation) {
                return this.createWordData(word, translation);
            }
        }

        // 尝试按常见分隔符分割
        const separators = [' - ', ' : ', ' \t ', '   ', '  '];
        for (const separator of separators) {
            const index = text.indexOf(separator);
            if (index !== -1) {
                const word = text.substring(0, index).trim();
                const translation = text.substring(index + separator.length).trim();

                if (word && translation) {
                    return this.createWordData(word, translation);
                }
            }
        }

        // 尝试按最后一个空格分割
        const lastSpaceIndex = text.lastIndexOf(' ');
        if (lastSpaceIndex > 0) {
            const word = text.substring(0, lastSpaceIndex).trim();
            const translation = text.substring(lastSpaceIndex + 1).trim();

            if (word && translation && this.containsEnglish(word) &&
                (this.containsChinese(translation) || translation.length > 0)) {
                return this.createWordData(word, translation);
            }
        }

        // 尝试按第一个空格分割
        const firstSpaceIndex = text.indexOf(' ');
        if (firstSpaceIndex > 0) {
            const word = text.substring(0, firstSpaceIndex).trim();
            const translation = text.substring(firstSpaceIndex + 1).trim();

            if (word && translation) {
                return this.createWordData(word, translation);
            }
        }

        return null;
    },

    // 创建单词数据
    createWordData(word, translation) {
        return {
            word: word,
            translation: translation,
            selected: true,
            learned: false,
            lastReviewed: null,
            reviewCount: 0,
            createdAt: new Date().toISOString()
        };
    },

    // 去重
    removeDuplicates(words) {
        const seen = new Set();
        return words.filter(word => {
            const key = `${word.word.toLowerCase()}|${word.translation.toLowerCase()}`;
            if (seen.has(key)) {
                return false;
            }
            seen.add(key);
            return true;
        });
    },

    // 辅助函数
    findFirstChineseChar(text) {
        for (let i = 0; i < text.length; i++) {
            if (this.isChineseChar(text[i])) {
                return i;
            }
        }
        return -1;
    },

    isChineseChar(char) {
        const charCode = char.charCodeAt(0);
        return (charCode >= 0x4E00 && charCode <= 0x9FFF) ||
               (charCode >= 0x3400 && charCode <= 0x4DBF);
    },

    containsEnglish(text) {
        return /[a-zA-Z]/.test(text);
    },

    containsChinese(text) {
        return /[\u4e00-\u9fff]/.test(text);
    },

    // 渲染单词列表
    renderWordList(filter = '') {
        if (!DOM.wordListContainer) return;

        this.currentFilter = filter;

        if (AppState.wordList.length === 0) {
            this.destroyVirtualList();
            DOM.wordListContainer.innerHTML = `
                <div style="text-align: center; padding: 30px; color: var(--text-secondary);">
                    <div style="font-size: 36px; margin-bottom: 15px;">📚</div>
                    <p>暂无单词,请先输入或导入单词</p>
                </div>
            `;
            return;
        }

        const filteredWords = filter ?
            AppState.wordList.filter(w =>
                w.word.toLowerCase().includes(filter.toLowerCase()) ||
                w.translation.toLowerCase().includes(filter.toLowerCase())
            ) : AppState.wordList;

        if (filteredWords.length === 0) {
            this.destroyVirtualList();
            DOM.wordListContainer.innerHTML = `
                <div style="text-align: center; padding: 30px; color: var(--text-secondary);">
                    <div style="font-size: 36px; margin-bottom: 15px;">🔍</div>
                    <p>未找到匹配的单词</p>
                </div>
            `;
            return;
        }

        // 判断是否使用虚拟列表
        this.useVirtualList = typeof VirtualList !== 'undefined' &&
                             VirtualList.shouldUseVirtualList(filteredWords.length);

        if (this.useVirtualList) {
            this.renderWithVirtualList(filteredWords);
        } else {
            this.renderWithRegularList(filteredWords);
        }
    },

    // 使用普通列表渲染
    renderWithRegularList(filteredWords) {
        this.destroyVirtualList();

        const fragment = document.createDocumentFragment();

        filteredWords.forEach((word, index) => {
            this._ensureIndexMap();
            const itemIndex = this._indexMap[word.word + '|' + word.translation] ?? index;

            const item = this.createWordItem(word, itemIndex);
            fragment.appendChild(item);
        });

        DOM.wordListContainer.innerHTML = '';
        DOM.wordListContainer.appendChild(fragment);

        this.bindWordItemEvents();
    },

    // 使用虚拟列表渲染
    renderWithVirtualList(filteredWords) {
        if (!this.virtualList) {
            this.virtualList = VirtualList.create('wordListContainer', {
                itemHeight: 60,
                bufferItems: 5,
                renderItem: (word, index, allItems) => {
                    return this.renderWordItemHtml(word, index);
                },
                onItemClick: (word, index, e, allItems) => {
                    this.handleVirtualListItemClick(word, index, e);
                },
                onAfterItemRender: (itemEl, word, index) => {
                    // 给虚拟列表中每个操作按钮单独绑 touchstart
                    // 绕过 Android WebView touchstart e.target.closest() 不稳定的问题
                    itemEl.querySelectorAll('.word-action-btn').forEach(btn => {
                        btn.addEventListener('touchstart', (e) => {
                            e.stopPropagation();
                            const actionBtn = e.currentTarget;
                            const w = AppState.practiceWords ?
                                AppState.practiceWords[AppState.currentWordIndex] : word;
                            if (actionBtn.classList.contains('speak-btn') && typeof VoiceManager !== 'undefined') {
                                VoiceManager.speak(word.word);
                            } else if (actionBtn.classList.contains('dict-btn')) {
                                this.switchToDictionaryAndSearch(word.word);
                            } else if (actionBtn.classList.contains('edit-btn')) {
                                this._ensureIndexMap();
                                const idx = this._indexMap[word.word + '|' + word.translation] ?? index;
                                this.openEditModal(idx);
                            } else if (actionBtn.classList.contains('delete-btn')) {
                                this._ensureIndexMap();
                                const idx = this._indexMap[word.word + '|' + word.translation] ?? index;
                                this.deleteWord(idx);
                            }
                        }, { passive: true });
                    });
                }
            });
        }

        if (this.virtualList) {
            VirtualList.setItems(this.virtualList, AppState.wordList, filteredWords);
        }
    },

    // 创建单词项DOM元素
    createWordItem(word, index) {
        const item = document.createElement('div');
        item.className = `word-item ${word.selected ? 'selected' : ''}`;
        item.dataset.index = index;

        const phoneticDisplay = word.phonetic ?
            `<div class="word-phonetic">${Utils.escapeHtml(word.phonetic)}</div>` : '';

        const hasNote = typeof StudyNotes !== 'undefined' && typeof StudyNotes.findNoteForWord === 'function' && !!StudyNotes.findNoteForWord(word);
        item.innerHTML = `
            <input type="checkbox" class="word-checkbox" ${word.selected ? 'checked' : ''}>
            <div class="word-content">
                <div class="word-text">${Utils.escapeHtml(word.word)}${hasNote ? ' <span class="word-has-note-dot" title="已有学习笔记">📝</span>' : ''}</div>
                ${phoneticDisplay}
                <div class="word-translation">${Utils.escapeHtml(word.translation)}</div>
            </div>
            <div class="word-actions">
                <button class="word-action-btn speak-btn" title="朗读">🔊</button>
                <button class="word-action-btn note-btn${hasNote ? ' has-note' : ''}" title="${hasNote ? '查看/编辑学习笔记' : '记学习笔记'}">📝</button>
                <button class="word-action-btn dict-btn" title="查词典">📖</button>
                <button class="word-action-btn edit-btn" title="编辑">✏️</button>
                <button class="word-action-btn delete-btn" title="删除">🗑️</button>
            </div>
        `;

        return item;
    },

    // 渲染单词项HTML(用于虚拟列表)
    renderWordItemHtml(word, index) {
        this._ensureIndexMap();
        const itemIndex = this._indexMap[word.word + '|' + word.translation] ?? index;
        const selectedClass = word.selected ? 'selected' : '';
        const checkedAttr = word.selected ? 'checked' : '';
        const phoneticDisplay = word.phonetic ?
            `<div class="word-phonetic">${Utils.escapeHtml(word.phonetic)}</div>` : '';

        const hasNote = typeof StudyNotes !== 'undefined' && typeof StudyNotes.findNoteForWord === 'function' && !!StudyNotes.findNoteForWord(word);
        return `
            <div class="word-item ${selectedClass}" data-index="${itemIndex}">
                <input type="checkbox" class="word-checkbox" ${checkedAttr}>
                <div class="word-content">
                    <div class="word-text">${Utils.escapeHtml(word.word)}${hasNote ? ' <span class="word-has-note-dot" title="已有学习笔记">📝</span>' : ''}</div>
                    ${phoneticDisplay}
                    <div class="word-translation">${Utils.escapeHtml(word.translation)}</div>
                </div>
                <div class="word-actions">
                    <button class="word-action-btn speak-btn" title="朗读">🔊</button>
                    <button class="word-action-btn note-btn${hasNote ? ' has-note' : ''}" title="${hasNote ? '查看/编辑学习笔记' : '记学习笔记'}">📝</button>
                    <button class="word-action-btn dict-btn" title="查词典">📖</button>
                    <button class="word-action-btn edit-btn" title="编辑">✏️</button>
                    <button class="word-action-btn delete-btn" title="删除">🗑️</button>
                </div>
            </div>
        `;
    },

    // 处理虚拟列表项点击
    handleVirtualListItemClick(word, index, e) {
        if (e.target.closest('.word-actions')) {
            this._ensureIndexMap();
            const itemIndex = this._indexMap[word.word + '|' + word.translation] ?? index;

            const actionBtn = e.target.closest('.word-action-btn');
            if (actionBtn) {
                if (actionBtn.classList.contains('speak-btn')) {
                    if (typeof VoiceManager !== 'undefined') {
                        VoiceManager.speak(word.word);
                    }
                } else if (actionBtn.classList.contains('note-btn')) {
                    if (typeof StudyNotes !== 'undefined') {
                        StudyNotes.open();
                        StudyNotes.openVocabularyWord(word);
                    }
                } else if (actionBtn.classList.contains('dict-btn')) {
                    this.switchToDictionaryAndSearch(word.word);
                } else if (actionBtn.classList.contains('edit-btn')) {
                    this.openEditModal(itemIndex);
                } else if (actionBtn.classList.contains('delete-btn')) {
                    this.deleteWord(itemIndex);
                }
            }
            return;
        }

        this._ensureIndexMap();
        const realIndex = this._indexMap[word.word + '|' + word.translation];
        if (realIndex !== undefined) {
            AppState.wordList[realIndex].selected = !AppState.wordList[realIndex].selected;

            const checkbox = e.target.closest('.virtual-list-item')?.querySelector('.word-checkbox');
            const wordItem = e.target.closest('.word-item');
            if (checkbox) {
                checkbox.checked = AppState.wordList[realIndex].selected;
            }
            if (wordItem) {
                wordItem.classList.toggle('selected');
            }

            Utils.saveToLocalStorage();
            if (typeof updateStatistics !== 'undefined') updateStatistics();
            if (typeof updatePracticeCountMax !== 'undefined') updatePracticeCountMax();
        }
    },

    // 切换到词典并搜索
    switchToDictionaryAndSearch(word) {
        const tabBtns = document.querySelectorAll('.tab-btn, .tab-link');
        tabBtns.forEach(btn => {
            if (btn.getAttribute('data-tab') === 'dictionary') {
                btn.click();
            }
        });
        setTimeout(() => {
                        if (DOM.dictInput) {
                DOM.dictInput.value = word;
                if (typeof DictionaryManager !== 'undefined') {
                    DictionaryManager.searchWord(word);
                }
            }
        }, 100);
    },

    // 打开编辑模态框
    openEditModal(index) {
        if (index < 0 || index >= AppState.wordList.length) return;

        AppState.editingWordIndex = index;
        AppState.editingGroupId = null;

                                if (DOM.editWordModal && DOM.editWordInput && DOM.editTranslationInput) {
            DOM.editWordInput.value = AppState.wordList[index].word;
            const phoneticInput = document.getElementById('editPhoneticInput');
            if (phoneticInput) phoneticInput.value = AppState.wordList[index].phonetic || '';
            DOM.editTranslationInput.value = AppState.wordList[index].translation;
            if (DOM.editWordModal) DOM.editWordModal.classList.add('active');
        }
    },

    // 删除单词
    deleteWord(index) {
        if (index < 0 || index >= AppState.wordList.length) return;

        if (confirm(`确定要删除单词 "${AppState.wordList[index].word}" 吗?`)) {
            AppState.wordList.splice(index, 1);
            this._markIndexMapDirty();
            AppState.groups.forEach(group => {
                group.wordIndexes = group.wordIndexes.filter(i => i !== index);
                group.wordIndexes = group.wordIndexes.map(i => i > index ? i - 1 : i);
            });
            this.renderWordList(this.currentFilter);
            Utils.saveToLocalStorage();
            if (typeof updateStatistics !== 'undefined') updateStatistics();
            if (typeof updatePracticeCountMax !== 'undefined') updatePracticeCountMax();
            if (typeof GroupManager !== 'undefined') {
                GroupManager.renderGroupsList();
                GroupManager.updateGroupSelections();
            }
        }
    },

    // 销毁虚拟列表
    destroyVirtualList() {
        if (this.virtualList && typeof VirtualList !== 'undefined') {
            VirtualList.destroy(this.virtualList);
            this.virtualList = null;
        }
    },

    // 绑定单词项事件（事件委托，避免每项单独绑事件）
    bindWordItemEvents() {
        const container = DOM.wordListContainer;
        if (!container) return;

        // 移除旧委托（防止重复绑）
        container.removeEventListener('click', this._delegatedClick);
        container.removeEventListener('change', this._delegatedChange);
        container.removeEventListener('touchstart', this._delegatedTouchstart);

        this._delegatedClick = (e) => {
            const item = e.target.closest('.word-item');
            if (!item) return;

            // 虚拟列表有自己的点击处理，避免双重处理
            if (item.closest('.virtual-list-item')) return;

            const wordIndex = parseInt(item.dataset.index);
            if (isNaN(wordIndex) || wordIndex >= AppState.wordList.length) return;

            // 操作按钮（按 class 匹配）
            const actionBtn = e.target.closest('.word-action-btn');
            if (actionBtn) {
                e.stopPropagation();
                if (actionBtn.classList.contains('speak-btn') && typeof VoiceManager !== 'undefined') {
                    VoiceManager.speak(AppState.wordList[wordIndex].word);
                } else if (actionBtn.classList.contains('note-btn')) {
                    e.stopPropagation();
                    if (typeof StudyNotes !== 'undefined') {
                        StudyNotes.open();
                        StudyNotes.openVocabularyWord(AppState.wordList[wordIndex]);
                    }
                } else if (actionBtn.classList.contains('dict-btn')) {
                    e.stopPropagation();
                    this.switchToDictionaryAndSearch(AppState.wordList[wordIndex].word);
                } else if (actionBtn.classList.contains('edit-btn')) {
                    e.stopPropagation();
                    this.openEditModal(wordIndex);
                } else if (actionBtn.classList.contains('delete-btn')) {
                    e.stopPropagation();
                    this.deleteWord(wordIndex);
                }
                return;
            }

            // 点击单词项选中/取消
            if (e.target.closest('.word-actions')) return;
            if (e.target.type === 'checkbox') return;

            const checkbox = item.querySelector('.word-checkbox');
            if (checkbox) {
                AppState.wordList[wordIndex].selected = !checkbox.checked;
                checkbox.checked = !checkbox.checked;
                item.classList.toggle('selected');
                Utils.saveToLocalStorage();
                if (typeof updateStatistics !== 'undefined') updateStatistics();
                if (typeof updatePracticeCountMax !== 'undefined') updatePracticeCountMax();
            }
        };

        this._delegatedChange = (e) => {
            const checkbox = e.target.closest('.word-checkbox');
            if (!checkbox) return;
            e.stopPropagation();
            const item = checkbox.closest('.word-item');
            if (!item) return;
            const wordIndex = parseInt(item.dataset.index);
            if (!isNaN(wordIndex) && wordIndex < AppState.wordList.length) {
                AppState.wordList[wordIndex].selected = checkbox.checked;
                item.classList.toggle('selected');
                Utils.saveToLocalStorage();
                if (typeof updateStatistics !== 'undefined') updateStatistics();
                if (typeof updatePracticeCountMax !== 'undefined') updatePracticeCountMax();
            }
        };

        container.addEventListener('click', this._delegatedClick);

        // touchstart 委托（Android WebView 兼容：click 有时不响应）
        this._delegatedTouchstart = (e) => {
            const item = e.target.closest('.word-item');
            // 虚拟列表自己处理
            if (!item || item.closest('.virtual-list-item')) return;
            const actionBtn = e.target.closest('.word-action-btn');
            if (!actionBtn) return;
            e.preventDefault();
            const wordIndex = parseInt(item.dataset.index);
            if (isNaN(wordIndex) || wordIndex >= AppState.wordList.length) return;
            if (actionBtn.classList.contains('speak-btn') && typeof VoiceManager !== 'undefined') {
                VoiceManager.speak(AppState.wordList[wordIndex].word);
            } else if (actionBtn.classList.contains('dict-btn')) {
                this.switchToDictionaryAndSearch(AppState.wordList[wordIndex].word);
            } else if (actionBtn.classList.contains('edit-btn')) {
                this.openEditModal(wordIndex);
            } else if (actionBtn.classList.contains('delete-btn')) {
                this.deleteWord(wordIndex);
            }
        };
        container.addEventListener('touchstart', this._delegatedTouchstart, { passive: false });
        container.addEventListener('change', this._delegatedChange);
    },

    // 加载示例文本
    loadExampleText() {
        const exampleText = `deliver 递送                    thrive 兴旺;茁壮成长                polish 润色;改进
undertake 承担                 available 可获得的             latter 后者
file 归档                      practical 实用的               fulfill 履行
perceive 感知                  accumulate 积累                multiply 增加
at hand 在手边                 in addition (to) 除...之外       last but not least 最后但同样重要的是
lead to 导致                   make a point of doing sth.
特意做某事 make the most of 充分利用
take down 记下                 work out 想出                 be involved in 参与
in other words 换句话说        under pressure 在压力下        pay off 取得成功
point out 指出                 compromise 妥协                economic 经济的
impress 给人印象               contribution 贡献              employ 雇佣
promote 提倡;促进             deliberately 故意地            financial 财务的
steer 引导                     demonstrate 演示               frame 框架;拟订,制定
self-induced 自我诱发的`;

        DOM.wordInput.value = exampleText;
        Utils.showNotification('已加载示例文本', 'success');
    },

    // 清空输入
    clearInput() {
        DOM.wordInput.value = '';
        const resultDiv = DOM.parseResult;
        if (resultDiv) resultDiv.style.display = 'none';
        Utils.showNotification('已清空输入', 'info');
    }
};
