// ==================== 错题本管理器 ====================
const WrongBookManager = {
    // 虚拟列表状态
    virtualList: null,
    useVirtualList: false,
    // 弹窗虚拟列表
    modalVirtualList: null,
    modalUseVirtualList: false,

    // 初始化
    init() {
        if (typeof VirtualList !== 'undefined') {
            VirtualList.init();
        }
    },

    // 打开错题本弹窗
    openWrongBookModal() {
        const modal = document.getElementById('wrongBookModal');
        if (modal) {
            this.updateWrongBookModalStats();
            this.renderWrongBookModalList();
            modal.classList.add('active');
        }
    },

    // 关闭错题本弹窗
    closeWrongBookModal() {
        const modal = document.getElementById('wrongBookModal');
        if (modal) {
            modal.classList.remove('active');
        }
        this.destroyModalVirtualList();
    },

    // 更新错题本弹窗统计
    updateWrongBookModalStats() {
        const total = AppState.wrongWordsBook.length;
        const review = AppState.wrongWordsBook.filter(w => !w.mastered).length;
        const mastered = AppState.wrongWordsBook.filter(w => w.mastered).length;

        const modalTotal = document.getElementById('wrongBookModalTotal');
        const modalReview = document.getElementById('wrongBookModalReview');
        const modalMastered = document.getElementById('wrongBookModalMastered');

        if (modalTotal) modalTotal.textContent = total;
        if (modalReview) modalReview.textContent = review;
        if (modalMastered) modalMastered.textContent = mastered;
    },

    // 渲染错题本弹窗列表
    renderWrongBookModalList() {
        const wrongWordsList = document.getElementById('wrongBookModalWordsList');
        if (!wrongWordsList) return;

        if (AppState.wrongWordsBook.length === 0) {
            this.destroyModalVirtualList();
            wrongWordsList.innerHTML = `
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

        this.modalUseVirtualList = typeof VirtualList !== 'undefined' && 
                             VirtualList.shouldUseVirtualList(sortedWords.length);

        if (this.modalUseVirtualList) {
            this.renderModalWithVirtualList(sortedWords);
        } else {
            this.renderModalWithRegularList(sortedWords);
        }
    },

    // 使用普通列表渲染错题弹窗
    renderModalWithRegularList(sortedWords) {
        this.destroyModalVirtualList();
        const wrongWordsList = document.getElementById('wrongBookModalWordsList');
        if (!wrongWordsList) return;

        const fragment = document.createDocumentFragment();

        sortedWords.forEach((word, index) => {
            const item = this.createModalWrongWordItem(word, index);
            fragment.appendChild(item);
        });

        wrongWordsList.innerHTML = '';
        wrongWordsList.appendChild(fragment);

        this.bindModalWrongWordEvents();
    },

    // 使用虚拟列表渲染错题弹窗
    renderModalWithVirtualList(sortedWords) {
        if (!this.modalVirtualList) {
            this.modalVirtualList = VirtualList.create('wrongBookModalWordsList', {
                itemHeight: 80,
                bufferItems: 3,
                renderItem: (word, index, allItems) => {
                    return this.renderWrongWordItemHtml(word, index);
                },
                onItemClick: (word, index, e, allItems) => {
                    this.handleModalVirtualListItemClick(word, index, e);
                }
            });
        }

        if (this.modalVirtualList) {
            VirtualList.setItems(this.modalVirtualList, sortedWords, sortedWords);
        }
    },

    // 创建弹窗错题项DOM元素
    createModalWrongWordItem(word, index) {
        const statusClass = word.mastered ? 'mastered' : 'review';
        const statusText = word.mastered ? '已掌握' : '待复习';

        const item = document.createElement('div');
        item.className = `wrong-word-item ${word.mastered ? 'mastered' : ''}`;
        item.dataset.index = index;
        item.innerHTML = `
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
                <button class="btn btn-success btn-small modal-mark-mastered-btn" data-index="${index}">
                    ${word.mastered ? '取消' : '掌握'}
                </button>
                <button class="btn btn-danger btn-small modal-remove-wrong-btn" data-index="${index}">
                    移除
                </button>
            </div>
        `;

        return item;
    },

    // 处理弹窗虚拟列表项点击
    handleModalVirtualListItemClick(word, index, e) {
        const sortedWords = [...AppState.wrongWordsBook].sort((a, b) => {
            if (a.mastered !== b.mastered) return a.mastered ? 1 : -1;
            return new Date(b.lastWrongTime) - new Date(a.lastWrongTime);
        });

        const originalIndex = AppState.wrongWordsBook.findIndex(w => 
            w.word === word.word && w.translation === word.translation
        );

        if (e.target.closest('.modal-mark-mastered-btn')) {
            this.toggleWordMastered(originalIndex);
        } else if (e.target.closest('.modal-remove-wrong-btn')) {
            this.removeWrongWord(originalIndex);
        }
    },

    // 绑定弹窗错题事件
    bindModalWrongWordEvents() {
        document.querySelectorAll('.modal-mark-mastered-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const index = parseInt(this.dataset.index);
                WrongBookManager.toggleWordMastered(index);
            });
        });

        document.querySelectorAll('.modal-remove-wrong-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const index = parseInt(this.dataset.index);
                WrongBookManager.removeWrongWord(index);
            });
        });
    },

    // 销毁弹窗虚拟列表
    destroyModalVirtualList() {
        if (this.modalVirtualList && typeof VirtualList !== 'undefined') {
            VirtualList.destroy(this.modalVirtualList);
            this.modalVirtualList = null;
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

        // 同时更新弹窗统计
        this.updateWrongBookModalStats();
    },

    // 渲染错题列表
    renderWrongWordsList() {
        const wrongWordsList = document.getElementById('wrongWordsList');
        if (!wrongWordsList) return;

        if (AppState.wrongWordsBook.length === 0) {
            this.destroyVirtualList();
            wrongWordsList.innerHTML = `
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
        const wrongWordsList = document.getElementById('wrongWordsList');
        if (!wrongWordsList) return;

        const fragment = document.createDocumentFragment();

        sortedWords.forEach((word, index) => {
            const item = this.createWrongWordItem(word, index);
            fragment.appendChild(item);
        });

        wrongWordsList.innerHTML = '';
        wrongWordsList.appendChild(fragment);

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
            // 同时更新弹窗
            const modal = document.getElementById('wrongBookModal');
            if (modal && modal.classList.contains('active')) {
                this.renderWrongBookModalList();
            }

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
            // 同时更新弹窗
            const modal = document.getElementById('wrongBookModal');
            if (modal && modal.classList.contains('active')) {
                this.renderWrongBookModalList();
            }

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
        // 同时更新弹窗
        const modal = document.getElementById('wrongBookModal');
        if (modal && modal.classList.contains('active')) {
            this.renderWrongBookModalList();
        }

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
        const exportFilename = document.getElementById('exportFilename');
        if (exportFilename) {
            exportFilename.value = defaultName;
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

        // 如果当前在错题本弹窗，刷新显示
        const modal = document.getElementById('wrongBookModal');
        if (modal && modal.classList.contains('active')) {
            this.renderWrongBookModalList();
        }
    },

    // 更新错题本UI
    updateWrongBookUI() {
        // 可以在这里添加批量操作逻辑
    }
};