// ==================== 历史记录与学习洞察管理器 ====================
const HistoryManager = {
    // 渲染历史记录
    renderHistory() {
        const container = DOM.historyList;
        if (!container) return;

        if (AppState.learningHistory.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 15px; color: var(--text-secondary);">
                    暂无练习记录
                </div>
            `;
            this.renderInsights();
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
                <div style="font-weight: 600; color: var(--text-color); font-size: 14px;">${Utils.escapeHtml(date)}</div>
                <div style="color: var(--text-secondary); font-size: 12px;">
                    正确：${Number(session.correct) || 0} | 错误：${Number(session.incorrect) || 0} | 准确率：${Number(session.accuracy) || 0}% | ${directionText}
                </div>
                <button type="button" class="delete-history-btn" data-index="${index}" title="删除记录">
                    🗑️
                </button>
            `;

            fragment.appendChild(item);
        });

        container.innerHTML = '';
        container.appendChild(fragment);

        this.bindHistoryDeleteEvents();
        this.renderInsights();
    },

    // 绑定删除历史事件
    bindHistoryDeleteEvents() {
        document.querySelectorAll('.delete-history-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const index = parseInt(this.dataset.index, 10);
                HistoryManager.deleteHistory(index);
            });
        });
    },

    // 删除历史记录（统一使用自定义确认弹窗）
    async deleteHistory(index) {
        if (index < 0 || index >= AppState.learningHistory.length) return;
        const ok = typeof showConfirm === 'function'
            ? await showConfirm('确定要删除这条练习记录吗？')
            : confirm('确定要删除这条练习记录吗？');
        if (!ok) return;
        AppState.learningHistory.splice(index, 1);
        Utils.saveToLocalStorage();
        this.renderHistory();
        Utils.showNotification('已删除练习记录', 'success');
    },

    // 添加练习记录（保留最近 180 条以支撑 12 周热力图）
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

        if (AppState.learningHistory.length > 180) {
            AppState.learningHistory = AppState.learningHistory.slice(0, 180);
        }

        Utils.saveToLocalStorage();
        this.renderHistory();
    },

    // 渲染 12 周学习热力图 + 词组掌握度 + 高频顽固错词榜
    renderInsights() {
        this.renderHeatmap();
        this.renderGroupMastery();
        this.renderWeakWords();
    },

    renderHeatmap() {
        const host = document.getElementById('studyHeatmapContainer');
        if (!host) return;

        // 按本地日期汇总过去 84 天练习题数
        const countsByDate = new Map();
        (AppState.learningHistory || []).forEach(s => {
            if (!s?.date) return;
            const key = Utils.formatDateKey(new Date(s.date));
            if (!key) return;
            const n = Math.max(0, Number(s.correct) || 0) + Math.max(0, Number(s.incorrect) || 0);
            countsByDate.set(key, (countsByDate.get(key) || 0) + Math.max(1, n));
        });

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        // 84 天（12 列 × 7 天），最后一格为今天
        const start = new Date(today);
        start.setDate(today.getDate() - 83);

        let activeDays = 0;
        let totalQuestions = 0;
        let colsHtml = '';
        for (let col = 0; col < 12; col++) {
            let cells = '';
            for (let row = 0; row < 7; row++) {
                const d = new Date(start);
                d.setDate(start.getDate() + col * 7 + row);
                const key = Utils.formatDateKey(d);
                const count = countsByDate.get(key) || 0;
                if (count > 0) { activeDays++; totalQuestions += count; }
                const lv = count === 0 ? 0 : count < 10 ? 1 : count < 25 ? 2 : count < 50 ? 3 : 4;
                cells += `<div class="heatmap-cell lv-${lv}" title="${key}：练习 ${count} 题"></div>`;
            }
            colsHtml += `<div class="heatmap-col">${cells}</div>`;
        }

        host.innerHTML = `
            <div class="heatmap-grid" aria-label="近12周学习热力图">${colsHtml}</div>
            <div class="heatmap-footer">
                <span>近 12 周活跃 <strong>${activeDays}</strong> 天 · 累计 <strong>${totalQuestions}</strong> 题</span>
                <span class="heatmap-legend">少
                    <i class="heatmap-cell lv-0"></i>
                    <i class="heatmap-cell lv-1"></i>
                    <i class="heatmap-cell lv-2"></i>
                    <i class="heatmap-cell lv-3"></i>
                    <i class="heatmap-cell lv-4"></i>
                多</span>
            </div>
        `;
    },

    renderGroupMastery() {
        const host = document.getElementById('groupMasteryInsights');
        if (!host) return;
        const groups = (AppState.groups || []).filter(g => g.wordIndexes && g.wordIndexes.length > 0);
        if (!groups.length) {
            host.innerHTML = '';
            return;
        }
        const esc = t => Utils.escapeHtml(String(t ?? ''));
        const rows = groups.slice(0, 6).map(g => {
            const total = g.wordIndexes.length;
            const learned = g.wordIndexes.reduce((acc, idx) => acc + (AppState.wordList[idx]?.learned ? 1 : 0), 0);
            const pct = total ? Math.round((learned / total) * 100) : 0;
            return `
                <div class="insight-group-row">
                    <div class="insight-group-head">
                        <span>📚 ${esc(g.name)}</span>
                        <small>${learned} / ${total} (${pct}%)</small>
                    </div>
                    <div class="insight-bar-track"><div class="insight-bar-fill" style="width:${pct}%"></div></div>
                </div>
            `;
        }).join('');
        host.innerHTML = `<div style="font-size:13px;font-weight:700;color:var(--text-color);">📊 词组掌握进度</div><div class="insight-list">${rows}</div>`;
    },

    renderWeakWords() {
        const host = document.getElementById('weakWordsInsights');
        if (!host) return;
        const weak = (AppState.wrongWordsBook || [])
            .filter(w => !w.mastered)
            .sort((a, b) => (b.wrongCount || 0) - (a.wrongCount || 0))
            .slice(0, 8);
        if (!weak.length) {
            host.innerHTML = '';
            return;
        }
        const esc = t => Utils.escapeHtml(String(t ?? ''));
        host.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <span style="font-size:13px;font-weight:700;color:var(--text-color);">🎯 高频顽固错词 Top ${weak.length}</span>
                <button type="button" id="practiceWeakTopBtn" class="btn btn-warning btn-small">⚡ 强化这批错词</button>
            </div>
            <div class="insight-list">
                ${weak.map(w => `
                    <div class="weak-word-row">
                        <div class="weak-word-main">
                            <strong>${esc(w.word)}</strong>
                            <span>${esc((w.translation || '').slice(0, 26))}</span>
                        </div>
                        <span class="weak-word-badge">错 ${Number(w.wrongCount) || 1} 次</span>
                        <button type="button" class="btn btn-secondary btn-small weak-note-btn" data-weak-word="${esc(w.word).replace(/"/g, '&quot;')}">📝</button>
                    </div>
                `).join('')}
            </div>
        `;
        document.getElementById('practiceWeakTopBtn')?.addEventListener('click', () => {
            if (typeof PracticeManager !== 'undefined') {
                const list = weak.map(w => AppState.wordList.find(v => v.word.toLowerCase() === w.word.toLowerCase()) || {
                    word: w.word, translation: w.translation, phonetic: w.phonetic || '', selected: true, learned: false
                });
                PracticeManager.startPractice(list);
            }
        });
        host.querySelectorAll('.weak-note-btn').forEach(btn => {
            btn.onclick = () => {
                const target = btn.dataset.weakWord;
                const matched = AppState.wordList.find(v => v.word.toLowerCase() === target.toLowerCase()) || weak.find(x => x.word === target);
                if (matched && typeof StudyNotes !== 'undefined') {
                    StudyNotes.open();
                    StudyNotes.openVocabularyWord(matched);
                }
            };
        });
    }
};
