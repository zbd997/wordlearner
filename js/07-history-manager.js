// ==================== 历史记录管理器 ====================
const HistoryManager = {
    // 渲染历史记录
    renderHistory() {
        const container = document.getElementById('historyList');
        if (!container) return;
        
        if (AppState.learningHistory.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 15px; color: var(--text-secondary);">
                    暂无练习记录
                </div>
            `;
            return;
        }
        
        const fragment = document.createDocumentFragment();
        
        AppState.learningHistory.forEach((session, index) => {
            const date = new Date(session.date).toLocaleString();
            const directionText = session.direction === 'en2zh' ? '英→中' : 
                                 session.direction === 'zh2en' ? '中→英' : '混合';
            
            const item = document.createElement('div');
            item.className = 'history-item';
            item.style.padding = '8px';
            item.style.borderBottom = '1px solid var(--border-color)';
            item.style.position = 'relative';
            item.innerHTML = `
                <div style="font-weight: 600; color: var(--text-color); font-size: 14px;">${date}</div>
                <div style="color: var(--text-secondary); font-size: 12px;">
                    正确：${session.correct} | 错误：${session.incorrect} | 准确率：${session.accuracy}% | ${directionText}
                </div>
                <button class="delete-history-btn" data-index="${index}" title="删除记录">
                    🗑️
                </button>
            `;
            
            fragment.appendChild(item);
        });
        
        container.innerHTML = '';
        container.appendChild(fragment);
        
        this.bindHistoryDeleteEvents();
    },
    
    // 绑定删除历史事件
    bindHistoryDeleteEvents() {
        document.querySelectorAll('.delete-history-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const index = parseInt(this.dataset.index);
                HistoryManager.deleteHistory(index);
            });
        });
    },
    
    // 删除历史记录
    deleteHistory(index) {
        if (index >= 0 && index < AppState.learningHistory.length) {
            if (confirm('确定要删除这条练习记录吗？')) {
                AppState.learningHistory.splice(index, 1);
                Utils.saveToLocalStorage();
                this.renderHistory();
                Utils.showNotification('已删除练习记录', 'success');
            }
        }
    },
    
    // 添加练习记录
    addHistory(correct, incorrect, direction) {
        const total = correct + incorrect;
        const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
        
        AppState.learningHistory.unshift({
            date: new Date().toISOString(),
            correct: correct,
            incorrect: incorrect,
            accuracy: accuracy,
            direction: direction
        });
        
        // 只保留最近50条记录
        if (AppState.learningHistory.length > 50) {
            AppState.learningHistory = AppState.learningHistory.slice(0, 50);
        }
        
        Utils.saveToLocalStorage();
        this.renderHistory();
    }
};