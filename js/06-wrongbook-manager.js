// ==================== 错题本管理器 ====================
const WrongBookManager = {
    // 虚拟列表状态
    virtualList: null,
    useVirtualList: false,

    // 初始化
    init() {
        if (typeof VirtualList !== 'undefined') {
            VirtualList.init();
        }
    },

    // 更新错题本统计
    updateWrongBookStats() {
        const total = AppState.wrongWordsBook.length;
        const review = AppState.wrongWordsBook.filter(w => !w.mastered).length;
        const mastered = AppState.wrongWordsBook.filter(w => w.mastered).length;
        
        if (DOM.wrongWordsTotal) DOM.wrongWordsTotal.textContent = total;
        if (DOM.wrongWordsReview) DOM.wrongWordsReview.textContent = review;
        if (DOM.wrongWordsMastered) DOM.wrongWordsMastered.textContent = mastered;
        
        this.renderWrongAnalysis();
    },
    
    // 渲染错题列表
    renderWrongWordsList() {
                if (!DOM.wrongWordsList) return;
        DOM.wrongWordsList.classList.toggle("is-empty", AppState.wrongWordsBook.length === 0);
        
        if (AppState.wrongWordsBook.length === 0) {
            this.destroyVirtualList();
            DOM.wrongWordsList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📖</div>
                    <div class="empty-state-text">暂无错题记录</div>
                    <div class="empty-state-subtext">开始练习单词，错题会自动记录在这里</div>
                </div>
            `;
            return;
        }
        
        const sortedWords = [...AppState.wrongWordsBook].sort((a, b) => {
            if (a.mastered !== b.mastered) return a.mastered ? 1 : -1;
            return new Date(b.lastWrongTime) - new Date(a.lastWrongTime);
        });

        this.useVirtualList = typeof VirtualList !== 'undefined' && 
                             VirtualList.shouldUseVirtualList(sortedWords.length);

        if (this.useVirtualList) {
            this.renderWithVirtualList(sortedWords);
        } else {
            this.renderWithRegularList(sortedWords);
        }
    },

    // 使用普通列表渲染错题
    renderWithRegularList(sortedWords) {
        this.destroyVirtualList();
                if (!DOM.wrongWordsList) return;
        
        const fragment = document.createDocumentFragment();
        
        sortedWords.forEach((word) => {
            const originalIndex = AppState.wrongWordsBook.findIndex(w => 
                w.word === word.word && w.translation === word.translation
            );
            const item = this.createWrongWordItem(word, originalIndex >= 0 ? originalIndex : 0);
            fragment.appendChild(item);
        });
        
        DOM.wrongWordsList.innerHTML = '';
        DOM.wrongWordsList.appendChild(fragment);
        
        this.bindWrongWordEvents();
    },

    // 使用虚拟列表渲染错题
    renderWithVirtualList(sortedWords) {
        if (!this.virtualList) {
            this.virtualList = VirtualList.create('wrongWordsList', {
                itemHeight: 80,
                bufferItems: 3,
                renderItem: (word, index, allItems) => {
                    return this.renderWrongWordItemHtml(word, index);
                },
                onItemClick: (word, index, e, allItems) => {
                    this.handleVirtualListItemClick(word, index, e);
                }
            });
        }

        if (this.virtualList) {
            VirtualList.setItems(this.virtualList, sortedWords, sortedWords);
        }
    },

    // 创建错题项DOM元素
    createWrongWordItem(word, index) {
        const statusClass = word.mastered ? 'mastered' : 'review';
        const statusText = word.mastered ? '已掌握' : '待复习';
        
        const item = document.createElement('div');
        item.className = `wrong-word-item ${word.mastered ? 'mastered' : ''}`;
        item.dataset.index = index;
        item.innerHTML = `
            <input type="checkbox" class="wrong-word-checkbox" data-index="${index}">
            <div class="wrong-word-content">
                <div class="wrong-word-text">
                    ${Utils.escapeHtml(word.word)}
                    <span style="color: var(--secondary-color); font-size: 12px;">→</span>
                    ${Utils.escapeHtml(word.translation)}
                    <span class="wrong-word-status ${statusClass}">${statusText}</span>
                </div>
                <div class="wrong-word-translation">
                    最近错误答案: ${Utils.escapeHtml(word.lastWrongAnswer || '无')}
                </div>
                <div class="wrong-word-stats">
                    <span>错误次数: ${word.wrongCount}</span>
                    <span>最近: ${new Date(word.lastWrongTime).toLocaleDateString()}</span>
                </div>
            </div>
            <div class="wrong-word-actions">
                <button class="btn btn-primary btn-small wrong-dict-btn" data-index="${index}" title="查词典">
                    📖 详情
                </button>
                <button class="btn btn-success btn-small mark-mastered-btn" data-index="${index}">
                    ${word.mastered ? '取消' : '掌握'}
                </button>
                <button class="btn btn-danger btn-small remove-wrong-btn" data-index="${index}">
                    移除
                </button>
            </div>
        `;
        
        return item;
    },

    // 渲染错题项HTML（用于虚拟列表）
    renderWrongWordItemHtml(word, index) {
        const statusClass = word.mastered ? 'mastered' : 'review';
        const statusText = word.mastered ? '已掌握' : '待复习';

        return `
            <div class="wrong-word-item ${word.mastered ? 'mastered' : ''}" data-index="${index}">
                <input type="checkbox" class="wrong-word-checkbox" data-index="${index}">
                <div class="wrong-word-content">
                    <div class="wrong-word-text">
                        ${Utils.escapeHtml(word.word)}
                        <span style="color: var(--secondary-color); font-size: 12px;">→</span>
                        ${Utils.escapeHtml(word.translation)}
                        <span class="wrong-word-status ${statusClass}">${statusText}</span>
                    </div>
                    <div class="wrong-word-translation">
                        最近错误答案: ${Utils.escapeHtml(word.lastWrongAnswer || '无')}
                    </div>
                    <div class="wrong-word-stats">
                        <span>错误次数: ${word.wrongCount}</span>
                        <span>最近: ${new Date(word.lastWrongTime).toLocaleDateString()}</span>
                    </div>
                </div>
                <div class="wrong-word-actions">
                    <button class="btn btn-primary btn-small wrong-dict-btn" data-index="${index}" title="查词典">
                        📖 详情
                    </button>
                    <button class="btn btn-success btn-small mark-mastered-btn" data-index="${index}">
                        ${word.mastered ? '取消' : '掌握'}
                    </button>
                    <button class="btn btn-danger btn-small remove-wrong-btn" data-index="${index}">
                        移除
                    </button>
                </div>
            </div>
        `;
    },

    // 处理虚拟列表项点击
    handleVirtualListItemClick(word, index, e) {
        const sortedWords = [...AppState.wrongWordsBook].sort((a, b) => {
            if (a.mastered !== b.mastered) return a.mastered ? 1 : -1;
            return new Date(b.lastWrongTime) - new Date(a.lastWrongTime);
        });

        const originalIndex = AppState.wrongWordsBook.findIndex(w => 
            w.word === word.word && w.translation === word.translation
        );

        if (e.target.closest('.mark-mastered-btn')) {
            this.toggleWordMastered(originalIndex);
        } else if (e.target.closest('.remove-wrong-btn')) {
            this.removeWrongWord(originalIndex);
        } else if (e.target.closest('.wrong-dict-btn') || e.target.closest('.wrong-word-text')) {
            this.switchToDictionary(word.word);
        }
    },

    // 销毁虚拟列表
    destroyVirtualList() {
        if (this.virtualList && typeof VirtualList !== 'undefined') {
            VirtualList.destroy(this.virtualList);
            this.virtualList = null;
        }
    },
    
    // 绑定错题事件
    bindWrongWordEvents() {
        document.querySelectorAll('.mark-mastered-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const index = parseInt(this.dataset.index);
                WrongBookManager.toggleWordMastered(index);
            });
        });
        
        document.querySelectorAll('.remove-wrong-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const index = parseInt(this.dataset.index);
                WrongBookManager.removeWrongWord(index);
            });
        });
        
        document.querySelectorAll('.wrong-dict-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const word = WrongBookManager._getWordByIndex(parseInt(this.dataset.index));
                if (word) WrongBookManager.switchToDictionary(word.word);
            });
        });
        
        document.querySelectorAll('.wrong-word-checkbox').forEach(checkbox => {
            checkbox.addEventListener('change', this.updateWrongBookUI);
        });
    },
    
    // 切换单词掌握状态
    toggleWordMastered(index) {
        if (index >= 0 && index < AppState.wrongWordsBook.length) {
            AppState.wrongWordsBook[index].mastered = !AppState.wrongWordsBook[index].mastered;
            AppState.wrongWordsBook[index].lastUpdateTime = new Date().toISOString();
            
            Utils.saveToLocalStorage();
            this.updateWrongBookStats();
            this.renderWrongWordsList();
            
            const word = AppState.wrongWordsBook[index];
            const action = word.mastered ? '已标记为掌握' : '已取消掌握';
            Utils.showNotification(`${word.word} ${action}`, 'success');
        }
    },
    
    // 移除错题
    removeWrongWord(index) {
        if (index >= 0 && index < AppState.wrongWordsBook.length) {
            const word = AppState.wrongWordsBook[index].word;
            AppState.wrongWordsBook.splice(index, 1);
            
            Utils.saveToLocalStorage();
            this.updateWrongBookStats();
            this.renderWrongWordsList();
            
            Utils.showNotification(`已移除错题: ${word}`, 'success');
        }
    },
    
    // 清除已掌握的错题
    clearMasteredWrongWords() {
        const masteredCount = AppState.wrongWordsBook.filter(w => w.mastered).length;
        if (masteredCount === 0) {
            Utils.showNotification('没有已掌握的错题', 'info');
            return;
        }
        
        if (!confirm(`确定要清除 ${masteredCount} 个已掌握的错题吗？`)) {
            return;
        }
        
        AppState.wrongWordsBook = AppState.wrongWordsBook.filter(w => !w.mastered);
        Utils.saveToLocalStorage();
        this.updateWrongBookStats();
        this.renderWrongWordsList();
        
        Utils.showNotification(`已清除 ${masteredCount} 个已掌握的错题`, 'success');
    },
    
    // 导出错题
    exportWrongWords() {
        if (AppState.wrongWordsBook.length === 0) {
            Utils.showNotification('没有错题可以导出', 'warning');
            return;
        }
        
        AppState.currentExportType = 'wrong';
        AppState.currentExportSource = 'wrong';
        
        const defaultName = Utils.generateDefaultFilename('wrong');
                if (DOM.exportFilename) {
            DOM.exportFilename.value = defaultName;
        }
        
        if (DOM.exportModal) {
            DOM.exportModal.classList.add('active');
        }
    },
    
    // 记录错题
    recordWrongWord(word, userAnswer, direction) {
        // 查找是否已存在该错题
        let wrongWord = AppState.wrongWordsBook.find(w => 
            w.word === word.word && w.translation === word.translation
        );
        
        if (wrongWord) {
            // 更新现有记录
            wrongWord.wrongCount++;
            wrongWord.lastWrongTime = new Date().toISOString();
            wrongWord.lastWrongAnswer = userAnswer;
            wrongWord.direction = direction;
            wrongWord.mastered = false;
        } else {
            // 创建新记录
            wrongWord = {
                word: word.word,
                translation: word.translation,
                wrongCount: 1,
                firstWrongTime: new Date().toISOString(),
                lastWrongTime: new Date().toISOString(),
                lastWrongAnswer: userAnswer,
                direction: direction,
                mastered: false
            };
            AppState.wrongWordsBook.push(wrongWord);
        }
        
        Utils.saveToLocalStorage();
        this.updateWrongBookStats();
        
        // 如果当前在错题本标签页，刷新显示
        const wrongBookTab = document.querySelector('.tab-link[data-tab="wrong-book"]');
        if (wrongBookTab && wrongBookTab.classList.contains('active')) {
            this.renderWrongWordsList();
        }
    },
    
    // 更新错题本UI
    updateWrongBookUI() {
        // 可以在这里添加批量操作逻辑
    },

    // 错题归类分析
    renderWrongAnalysis() {
        const container = DOM.wrongAnalysisContainer;
        if (!container) return;

        const words = AppState.wrongWordsBook;
        if (words.length === 0) {
            container.innerHTML = '<div style="text-align: center; padding: 15px; color: var(--text-secondary);">暂无数据</div>';
            return;
        }

        // 按错误次数排序
        const sorted = [...words].sort((a, b) => (b.wrongCount || 1) - (a.wrongCount || 1));
        const topWrong = sorted.slice(0, 5);

        // 统计
        const mastered = words.filter(w => w.mastered).length;
        const notMastered = words.length - mastered;

        let html = `<div style="display: grid; gap: 8px;">`;

        // 概况
        html += `<div style="display: flex; gap: 15px; flex-wrap: wrap; padding-bottom: 10px; border-bottom: 1px solid var(--border-color); margin-bottom: 10px;">
`;
        html += `<span style="font-size: 13px;">⏱ 待复习 <strong>${notMastered}</strong></span>`;
        html += `<span style="font-size: 13px;">✅ 已掌握 <strong>${mastered}</strong></span>`;
        html += `<span style="font-size: 13px;">📊 掌握率 <strong>${words.length > 0 ? Math.round(mastered/words.length*100) : 0}%</strong></span>`;
        html += `</div>
`;

        // 高频错词 Top 5
        if (topWrong.length > 0) {
            html += '<div style="margin-bottom: 6px; font-size: 13px; font-weight: 600;">🔴 最高频错词</div>';
            topWrong.forEach((w, i) => {
                const count = w.wrongCount || 1;
                const barW = Math.min(count / (topWrong[0].wrongCount || 1) * 100, 100);
                html += `<div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px; font-size: 12px;">
                    <span style="min-width: 80px; overflow: hidden; text-overflow: ellipsis;">${Utils.escapeHtml(w.word)}</span>
                    <div style="flex: 1; height: 12px; background: var(--border-color); border-radius: 6px; overflow: hidden;">
                        <div style="width: ${barW}%; height: 100%; background: #f44336; border-radius: 6px; opacity: ${1 - i * 0.15}; min-width: 4px;"></div>
                    </div>
                    <span style="min-width: 30px; text-align: right; color: var(--text-secondary);">${count}次</span>
                </div>`;
            });
        }

        html += '</div>';
        container.innerHTML = html;
    },

    // 从索引获取错题单词对象
    _getWordByIndex(index) {
        if (index >= 0 && index < AppState.wrongWordsBook.length) {
            return AppState.wrongWordsBook[index];
        }
        return null;
    },

    // 切换到词典页面查询单词
    switchToDictionary(word) {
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
    }
};