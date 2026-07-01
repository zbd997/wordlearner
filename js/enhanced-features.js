// ==================== 词典管理器 ====================
const DictionaryManager = {
    async searchWord(word) {
        const resultDiv = DOM.dictionaryResult;
        if (!word.trim()) {
            resultDiv.innerHTML = '<div style="text-align: center; padding: 20px; color: var(--warning-color);">请输入要查询的单词</div>';
            return;
        }

        // 记录搜索历史
        this.recordSearch(word.trim());

        try {
            const freeDictResult = await this.searchFreeDictionary(word);
            if (freeDictResult) {
                this.renderResult(freeDictResult);
                return;
            }

            this.showYoudaoWeb(word);
        } catch (error) {
            this.showYoudaoWeb(word);
        }
    },

    async searchFreeDictionary(word) {
        try {
            const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.trim())}`);
            if (!response.ok) return null;

            const data = await response.json();
            if (data && data.length > 0) {
                const entry = data[0];
                const definitions = [];

                if (entry.meanings) {
                    entry.meanings.forEach(meaning => {
                        const pos = meaning.partOfSpeech;
                        if (meaning.definitions && meaning.definitions.length > 0) {
                            meaning.definitions.slice(0, 3).forEach(def => {
                                definitions.push({ pos: pos, meaning: def.definition });
                            });
                        }
                    });
                }

                return {
                    word: entry.word,
                    phonetic: entry.phonetic || (entry.phonetics && entry.phonetics[0] ? entry.phonetics[0].text : ''),
                    definitions: definitions.slice(0, 6)
                };
            }
        } catch (e) {
        }
        return null;
    },

    showYoudaoWeb(word) {
        const resultDiv = DOM.dictionaryResult;
        resultDiv.innerHTML = `
            <div style="text-align: center; padding: 20px;">
                <div style="font-size: 48px; margin-bottom: 15px;">📖</div>
                <h3 style="margin-bottom: 10px;">${word}</h3>
                <p style="color: var(--text-secondary); margin-bottom: 20px;">点击下方按钮在词典中查看详细释义</p>
                <div style="display: flex; flex-direction: column; gap: 10px;">
                    <a href="https://dict.youdao.com/result?word=${encodeURIComponent(word)}&lang=en" 
                       target="_blank" 
                       class="btn btn-primary" 
                       style="text-decoration: none;">
                        🔤 有道词典
                    </a>
                    <a href="https://www.google.com/search?q=${encodeURIComponent(word)}+meaning" 
                       target="_blank" 
                       class="btn btn-secondary" 
                       style="text-decoration: none;">
                        🔍 Google搜索
                    </a>
                </div>
            </div>
        `;
    },

    renderResult(result) {
        const resultDiv = DOM.dictionaryResult;
        let html = '<div class="dictionary-result">';
        html += `<div class="dictionary-word">${Utils.escapeHtml(result.word)}</div>`;

        if (result.phonetic) {
            html += `<div class="dictionary-phonetic">${Utils.escapeHtml(result.phonetic)}</div>`;
        }

        if (result.definitions && result.definitions.length > 0) {
            html += '<div class="dictionary-definitions">';
            result.definitions.forEach(def => {
                html += '<div class="dictionary-definition">';
                if (def.pos) {
                    html += `<span class="dictionary-pos">${Utils.escapeHtml(def.pos)}</span>`;
                }
                html += `<span class="dictionary-meaning">${Utils.escapeHtml(def.meaning)}</span>`;
                html += '</div>';
            });
            html += '</div>';
        }

        html += `
            <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid var(--border-color);">
                <p style="font-size: 13px; color: var(--text-secondary); margin-bottom: 10px;">更多资源：</p>
                <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                    <a href="https://dict.youdao.com/result?word=${encodeURIComponent(result.word)}&lang=en" 
                       target="_blank" 
                       class="btn btn-small" 
                       style="text-decoration: none; font-size: 12px; padding: 6px 12px;">
                        有道词典
                    </a>
                    <button class="btn btn-small btn-success dict-add-btn" 
                            data-word="${Utils.escapeHtml(result.word)}" 
                            data-meaning="${Utils.escapeHtml((result.definitions?.[0]?.meaning || ''))}" 
                            style="font-size: 12px; padding: 6px 12px;">
                        ➕ 加入单词列表
                    </button>
                </div>
            </div>
        `;
        html += '</div>';
        resultDiv.innerHTML = html;
    },

    init() {
        // 词典功能已经在main.js中绑定
        this.loadSearchHistory();

        // 搜索结果的"加入单词列表"按钮事件委托
        const resultDiv = DOM.dictionaryResult;
        if (resultDiv) {
            resultDiv.addEventListener('click', (e) => {
                const btn = e.target.closest('.dict-add-btn');
                if (btn) {
                    const word = btn.getAttribute('data-word');
                    const meaning = btn.getAttribute('data-meaning') || '';
                    this.addToWordList(word, meaning);
                }
            });
        }
    },

    // 添加到单词列表
    addToWordList(word, translation) {
        if (!word) {
            Utils.showNotification('无效的单词', 'error');
            return;
        }

        const exists = AppState.wordList.some(w => w.word.toLowerCase() === word.toLowerCase());
        if (exists) {
            Utils.showNotification(`"${word}" 已在单词列表中`, 'warning');
            return;
        }

        const newWord = {
            word: word,
            translation: translation || '待补充释义',
            phonetic: '',
            selected: true,
            learned: false,
            lastReviewed: null,
            reviewCount: 0,
            createdAt: new Date().toISOString()
        };

        AppState.wordList.push(newWord);
        Utils.saveToLocalStorage();

        if (typeof WordManager !== 'undefined') WordManager.renderWordList();
        if (typeof updateStatistics !== 'undefined') updateStatistics();
        if (typeof updatePracticeCountMax !== 'undefined') updatePracticeCountMax();

        this.recordSearch(word);
        Utils.showNotification(`已添加 "${word}" 到单词列表 ✅`, 'success');
    },

    // ===== 搜索历史 =====
    searchHistory: [],

    recordSearch(word) {
        if (!word) return;
        this.searchHistory = this.searchHistory.filter(s => s.toLowerCase() !== word.toLowerCase());
        this.searchHistory.unshift(word);
        if (this.searchHistory.length > 20) this.searchHistory = this.searchHistory.slice(0, 20);
        try { localStorage.setItem('dictSearchHistory', JSON.stringify(this.searchHistory)); } catch (e) {}
        this.updateSearchHistoryUI();
    },

    loadSearchHistory() {
        try {
            const saved = localStorage.getItem('dictSearchHistory');
            if (saved) this.searchHistory = JSON.parse(saved);
        } catch (e) { this.searchHistory = []; }
        this.updateSearchHistoryUI();
    },

    updateSearchHistoryUI() {
        const historyEl = DOM.dictSearchHistory;
        if (!historyEl) return;
        if (this.searchHistory.length === 0) {
            historyEl.style.display = 'none';
            return;
        }
        historyEl.style.display = 'block';
        historyEl.innerHTML = '<div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 6px;">📋 搜索历史</div>' +
            this.searchHistory.map(w =>
                `<span style="display: inline-block; padding: 3px 10px; margin: 2px; background: var(--border-color); border-radius: 12px; font-size: 12px; cursor: pointer; color: var(--text-color);" onclick="DOM.dictInput.value='${Utils.escapeHtml(w)}';DOM.dictSearchBtn.click();">${Utils.escapeHtml(w)}</span>`
            ).join('') +
            '<span style="display: inline-block; padding: 3px 10px; margin: 2px; font-size: 11px; cursor: pointer; color: var(--text-secondary);" onclick="DictionaryManager.clearSearchHistory()">✕ 清除</span>';
    },

    clearSearchHistory() {
        this.searchHistory = [];
        try { localStorage.removeItem('dictSearchHistory'); } catch (e) {}
        this.updateSearchHistoryUI();
    }
};

// 搜索高亮工具
function highlightText(text, query) {
    if (!query || !query.trim()) return Utils.escapeHtml(text);
    const escaped = Utils.escapeHtml(text);
    const q = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${q})`, 'gi');
    return escaped.replace(regex, '<mark class="search-highlight">$1</mark>');
}

// ==================== 初始化增强功能 ====================
function initEnhancedFeatures() {
    // 增强单词列表搜索（带模糊搜索）
    const originalRender = WordManager.renderWordList;
    
    WordManager.renderWordList = function(searchQuery = '') {
        let wordsToShow = AppState.wordList;
        
        if (searchQuery && searchQuery.trim()) {
            const query = searchQuery.toLowerCase().trim();
            wordsToShow = AppState.wordList.filter(word => 
                word.word.toLowerCase().includes(query) || 
                word.translation.toLowerCase().includes(query)
            );
        }
        
        const wordListDiv = DOM.wordListContainer;
                if (DOM.wordCount) {
            DOM.wordCount.textContent = `${wordsToShow.length} 个单词`;
        }

        if (wordsToShow.length === 0) {
            wordListDiv.innerHTML = `
                <div style="text-align: center; padding: 30px; color: var(--text-secondary);">
                    <div style="font-size: 36px; margin-bottom: 15px;">📚</div>
                    <p>没有找到匹配的单词</p>
                </div>
            `;
            return;
        }

        wordListDiv.innerHTML = wordsToShow.map((word, idx) => {
            const originalIndex = AppState.wordList.indexOf(word);
            const indexToUse = originalIndex >= 0 ? originalIndex : idx;
            
            // 生成状态徽章HTML
            let statusBadge = '';
            if (word.learned) {
                statusBadge = '<span class="word-status-badge learned" title="已掌握">✓</span>';
            } else if (word.reviewCount && word.reviewCount > 0) {
                statusBadge = `<span class="word-status-badge reviewed" title="已练习 ${word.reviewCount} 次">${word.reviewCount}</span>`;
            }
            
            return `
                <div class="word-item ${word.selected ? 'selected' : ''}" data-index="${indexToUse}">
                    <input type="checkbox" class="word-checkbox" ${word.selected ? 'checked' : ''}>
                    <div class="word-content">
                        ${word.phonetic ? `<div class="word-phonetic">${word.phonetic}</div>` : ''}
                        <div class="word-text">
                            ${highlightText(word.word, searchQuery)}
                            ${statusBadge}
                        </div>
                        <div class="word-translation">${highlightText(word.translation, searchQuery)}</div>
                        ${word.lastReviewed ? `
                            <div class="word-last-reviewed" title="最后复习时间">
                                复习: ${new Date(word.lastReviewed).toLocaleDateString()}
                            </div>
                        ` : ''}
                    </div>
                    <div class="word-actions">
                        <button class="word-action-btn speak-btn" title="朗读">🔊</button>
                        <button class="word-action-btn dict-btn" title="查词典">📖</button>
                        <button class="word-action-btn edit-btn" title="编辑">✏️</button>
                        <button class="word-action-btn delete-btn" title="删除">🗑️</button>
                    </div>
                </div>
            `;
        }).join('');

        // 重新绑定事件
        wordListDiv.querySelectorAll('.word-item').forEach(item => {
            const itemIndex = parseInt(item.getAttribute('data-index'));
            
            const checkbox = item.querySelector('.word-checkbox');
            if (checkbox) {
                checkbox.addEventListener('change', (e) => {
                    e.stopPropagation();
                    if (AppState.wordList[itemIndex]) {
                        AppState.wordList[itemIndex].selected = checkbox.checked;
                        WordManager.renderWordList(searchQuery);
                        Utils.saveToLocalStorage();
                        updateStatistics();
                        updatePracticeCountMax();
                    }
                });
            }

            item.addEventListener('click', (e) => {
                if (e.target.closest('.word-actions')) return;
                if (AppState.wordList[itemIndex]) {
                    AppState.wordList[itemIndex].selected = !AppState.wordList[itemIndex].selected;
                    WordManager.renderWordList(searchQuery);
                    Utils.saveToLocalStorage();
                    updateStatistics();
                    updatePracticeCountMax();
                }
            });

            const speakBtn = item.querySelector('.speak-btn');
            if (speakBtn) {
                speakBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (typeof VoiceManager !== 'undefined' && AppState.wordList[itemIndex]) {
                        VoiceManager.speak(AppState.wordList[itemIndex].word);
                    }
                });
            }

            const dictBtn = item.querySelector('.dict-btn');
            if (dictBtn) {
                dictBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (AppState.wordList[itemIndex]) {
                        // 切换到词典标签页
                        if (typeof switchTab === 'function') {
                            switchTab('dictionary');
                        }
                        setTimeout(() => {
                                                        if (DOM.dictInput) {
                                DOM.dictInput.value = AppState.wordList[itemIndex].word;
                                DictionaryManager.searchWord(AppState.wordList[itemIndex].word);
                            }
                        }, 100);
                    }
                });
            }

            const editBtn = item.querySelector('.edit-btn');
            if (editBtn) {
                editBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    AppState.editingWordIndex = itemIndex;
                    AppState.editingGroupId = null;
                                                                                if (DOM.editWordInput && DOM.editTranslationInput && AppState.wordList[itemIndex]) {
                        DOM.editWordInput.value = AppState.wordList[itemIndex].word;
                        DOM.editTranslationInput.value = AppState.wordList[itemIndex].translation;
                        if (DOM.editWordModal) DOM.editWordModal.classList.add('active');
                    }
                });
            }

            const deleteBtn = item.querySelector('.delete-btn');
            if (deleteBtn) {
                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (AppState.wordList[itemIndex] && confirm(`确定要删除单词 "${AppState.wordList[itemIndex].word}" 吗？`)) {
                        AppState.wordList.splice(itemIndex, 1);
                        AppState.groups.forEach(group => {
                            group.wordIndexes = group.wordIndexes.filter(i => i !== itemIndex);
                            group.wordIndexes = group.wordIndexes.map(i => i > itemIndex ? i - 1 : i);
                        });
                        WordManager.renderWordList(searchQuery);
                        Utils.saveToLocalStorage();
                        updateStatistics();
                        updatePracticeCountMax();
                    }
                });
            }
        });
    };
}
