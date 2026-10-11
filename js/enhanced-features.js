// ==================== 词典管理器 ====================
const DictionaryManager = {
    cache: new Map(),
    activeController: null,
    async searchWord(word) {
        const resultDiv = DOM.dictionaryResult;
        word = word.trim();
        if (!word) {
            resultDiv.innerHTML = '<div style="text-align: center; padding: 20px; color: var(--warning-color);">请输入要查询的单词</div>';
            return;
        }

        // 记录搜索历史
        this.recordSearch(word.trim());

        const key = word.toLowerCase();
        if (this.cache.has(key)) {
            this.renderResult(this.cache.get(key), true);
            return;
        }

        // 当前词表已有释义时立即展示，避免用户等待在线接口。
        const localWord = AppState.wordList.find(item => String(item.word || '').toLowerCase() === key);
        if (localWord) this.renderLocalResult(localWord);
        else this.showLoading(word);

        try {
            if (this.activeController) this.activeController.abort();
            this.activeController = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const freeDictResult = await this.searchFreeDictionary(word);
            if (freeDictResult) {
                this.cache.set(key, freeDictResult);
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
            const timeout = setTimeout(() => this.activeController?.abort(), 6500);
            const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.trim())}`, {
                signal: this.activeController?.signal
            });
            clearTimeout(timeout);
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

    showLoading(word) {
        if (!DOM.dictionaryResult) return;
        DOM.dictionaryResult.innerHTML = `<div class="dictionary-loading"><span class="dictionary-spinner"></span><span>正在查询 “${Utils.escapeHtml(word)}”…</span></div>`;
    },

    renderLocalResult(word) {
        const resultDiv = DOM.dictionaryResult;
        if (!resultDiv) return;
        resultDiv.innerHTML = `<div class="dictionary-result"><div class="dictionary-word">${Utils.escapeHtml(word.word)}</div>
            ${word.phonetic ? `<div class="dictionary-phonetic">${Utils.escapeHtml(word.phonetic)}</div>` : ''}
            <div class="dictionary-definitions"><div class="dictionary-definition"><span class="dictionary-pos">词库</span><span class="dictionary-meaning">${Utils.escapeHtml(word.translation || '暂无释义')}</span></div></div>
            <p class="dictionary-source-hint">正在尝试获取在线词典的例句和音标…</p></div>`;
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
        html += '<div class="dictionary-source-hint">在线词典结果已缓存，下次查询将立即显示。</div></div>';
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
    // 单词列表由 WordManager 的虚拟列表统一渲染。旧版这里覆盖 renderWordList，
    // 会对 3500/托福词表一次性生成全部 DOM，是标签切换和滚动卡顿的主要原因。
    // 搜索高亮保留为独立工具，不再覆盖核心渲染器。
}
