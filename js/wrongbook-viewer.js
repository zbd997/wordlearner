// 错题本独立浏览台：支持手机默认卡片视图与电脑默认表格视图，直接使用错题记录，不向总词库复制数据。
const WrongBookViewer = {
    page: 1,
    pageSize: 100,
    viewMode: null,

    getEffectiveView() {
        if (this.viewMode === 'cards' || this.viewMode === 'table') return this.viewMode;
        return window.innerWidth <= 700 ? 'cards' : 'table';
    },

    init() {
        const modal = document.createElement('div');
        modal.id = 'wrongBookViewer';
        modal.className = 'word-workbench wrong-book-viewer';
        modal.hidden = true;
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'wrongViewerTitle');
        modal.innerHTML = `
            <div class="wb-heading">
                <div class="wb-title-block">
                    <h2 id="wrongViewerTitle">错题本 · 放大浏览</h2>
                    <small>查看错误次数、最近误答和复习状态，支持一键跳转记笔记</small>
                </div>
                <div class="wb-heading-actions">
                    <div class="wb-view-switch" role="group" aria-label="切换错题浏览视图">
                        <button type="button" data-wv-view="cards" aria-pressed="false">🃏 卡片</button>
                        <button type="button" data-wv-view="table" aria-pressed="true">📊 表格</button>
                    </div>
                    <button id="wrongViewerClose" type="button" class="btn btn-secondary btn-small">关闭 ×</button>
                </div>
            </div>
            <div class="wb-tools wrong-viewer-tools">
                <label>复习状态<select id="wrongViewerStatus"><option value="all">全部错题</option><option value="review">待复习</option><option value="mastered">已掌握</option></select></label>
                <label class="wv-search-field">搜索<input id="wrongViewerSearch" type="search" placeholder="单词、释义或最近错误答案"></label>
                <label>排序<select id="wrongViewerSort"><option value="recent">最近出错</option><option value="count">错误次数最多</option><option value="word">单词 A–Z</option></select></label>
            </div>
            <p id="wrongViewerSummary" aria-live="polite"></p>
            <div class="wb-table-scroll" tabindex="0" aria-label="错题浏览区域">
                <table class="wrong-viewer-table">
                    <thead>
                        <tr>
                            <th>序号</th>
                            <th>单词</th>
                            <th>释义</th>
                            <th>最近错误答案</th>
                            <th>错误次数</th>
                            <th>最近出错</th>
                            <th>复习状态</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody id="wrongViewerRows"></tbody>
                </table>
            </div>
            <div class="wb-footer">
                <div class="wb-pager">
                    <button id="wrongViewerPrev" type="button" class="btn btn-secondary btn-small">‹ 上一页</button>
                    <span id="wrongViewerPages"></span>
                    <button id="wrongViewerNext" type="button" class="btn btn-secondary btn-small">下一页 ›</button>
                </div>
                <div class="wb-footer-extra">
                    <label>每页<select id="wrongViewerSize"><option>50</option><option selected>100</option><option>200</option></select></label>
                </div>
            </div>
        `;
        document.body.append(modal);
        this.modal = modal;

        const button = document.createElement('button');
        button.id = 'expandWrongBookBtn';
        button.type = 'button';
        button.className = 'btn btn-primary btn-small';
        button.textContent = '⛶ 放大错题浏览';
        button.onclick = () => this.open();
        DOM.wrongWordsList.before(button);

        modal.querySelectorAll('[data-wv-view]').forEach(btn => {
            btn.onclick = () => {
                this.viewMode = btn.dataset.wvView;
                this.applyViewMode();
            };
        });

        document.getElementById('wrongViewerClose').onclick = () => this.close();
        ['wrongViewerStatus', 'wrongViewerSort'].forEach(id => {
            document.getElementById(id).onchange = () => { this.page = 1; this.render(); };
        });
        let timer;
        document.getElementById('wrongViewerSearch').oninput = () => {
            clearTimeout(timer);
            timer = setTimeout(() => { this.page = 1; this.render(); }, 120);
        };
        document.getElementById('wrongViewerPrev').onclick = () => { this.page--; this.render(); };
        document.getElementById('wrongViewerNext').onclick = () => { this.page++; this.render(); };
        document.getElementById('wrongViewerSize').onchange = e => { this.pageSize = Number(e.target.value); this.page = 1; this.render(); };

        document.getElementById('wrongViewerRows').onclick = e => {
            const action = e.target.closest('button[data-wrong-index]');
            if (!action) return;
            const index = Number(action.dataset.wrongIndex);
            const word = AppState.wrongWordsBook[index];
            if (!word) return;
            if (action.dataset.action === 'mastered') {
                WrongBookManager.toggleWordMastered(index);
                this.render();
            } else if (action.dataset.action === 'note') {
                if (typeof StudyNotes !== 'undefined') {
                    this.close();
                    StudyNotes.open();
                    StudyNotes.openVocabularyWord(word);
                }
            } else {
                VoiceManager.speak(word.word);
            }
        };

        document.addEventListener('keydown', e => {
            if (this.modal.hidden) return;
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopImmediatePropagation();
                this.close();
            }
        }, true);

        modal.addEventListener('keydown', e => {
            if (e.key !== 'Tab') return;
            const elements = [...modal.querySelectorAll('button,input,select,[tabindex="0"]')].filter(el => !el.disabled && el.getClientRects().length);
            const first = elements[0], last = elements[elements.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        });

        window.addEventListener('resize', () => {
            if (!this.modal.hidden && !this.viewMode) this.applyViewMode();
        });
    },

    applyViewMode() {
        const mode = this.getEffectiveView();
        this.modal.dataset.view = mode;
        this.modal.querySelectorAll('[data-wv-view]').forEach(btn => {
            const active = btn.dataset.wvView === mode;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-pressed', String(active));
        });
    },

    open() {
        this.returnFocus = document.activeElement;
        this.page = 1;
        this.viewMode = null;
        document.getElementById('wrongViewerStatus').value = 'all';
        document.getElementById('wrongViewerSearch').value = '';
        this.applyViewMode();
        this.render();
        this.modal.hidden = false;
        this.previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        document.getElementById('wrongViewerClose').focus();
    },

    close() {
        this.modal.hidden = true;
        document.body.style.overflow = this.previousOverflow || '';
        this.returnFocus?.focus();
    },

    render() {
        const status = document.getElementById('wrongViewerStatus').value;
        const query = document.getElementById('wrongViewerSearch').value.trim().toLowerCase();
        const sort = document.getElementById('wrongViewerSort').value;
        const rows = AppState.wrongWordsBook
            .map((word, index) => ({ word, index }))
            .filter(({ word: w }) =>
                (status === 'all' || (status === 'mastered' ? w.mastered : !w.mastered)) &&
                (!query || `${w.word} ${w.translation} ${w.lastWrongAnswer || ''}`.toLowerCase().includes(query))
            );
        rows.sort((a, b) =>
            sort === 'word' ? a.word.word.localeCompare(b.word.word) :
            sort === 'count' ? (b.word.wrongCount || 0) - (a.word.wrongCount || 0) :
            (Date.parse(b.word.lastWrongTime) || 0) - (Date.parse(a.word.lastWrongTime) || 0)
        );
        const pages = Math.max(1, Math.ceil(rows.length / this.pageSize));
        this.page = Math.max(1, Math.min(pages, this.page));
        const escape = text => Utils.escapeHtml(String(text ?? '')).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        document.getElementById('wrongViewerRows').innerHTML = rows
            .slice((this.page - 1) * this.pageSize, this.page * this.pageSize)
            .map(({ word: w, index }, i) => `
                <tr class="wv-row${w.mastered ? ' is-mastered' : ''}">
                    <td class="wv-cell-num">${(this.page - 1) * this.pageSize + i + 1}</td>
                    <td class="wv-cell-word wb-english">${escape(w.word)}</td>
                    <td class="wv-cell-trans">${escape(w.translation)}</td>
                    <td class="wv-cell-wrongans">${w.lastWrongAnswer ? `<span class="wv-wrong-chip">误答：${escape(w.lastWrongAnswer)}</span>` : '<span class="wb-muted">—</span>'}</td>
                    <td class="wv-cell-count"><span class="wv-count-badge">错 ${Number(w.wrongCount) || 0} 次</span></td>
                    <td class="wv-cell-time">${w.lastWrongTime ? escape(new Date(w.lastWrongTime).toLocaleDateString()) : '—'}</td>
                    <td class="wv-cell-status"><span class="wb-status-pill ${w.mastered ? 'is-learned' : 'is-reviewed'}">${w.mastered ? '已掌握' : '待复习'}</span></td>
                    <td class="wv-cell-actions">
                        <button type="button" class="wb-act-btn" data-wrong-index="${index}" data-action="mastered">${w.mastered ? '取消掌握' : '✓ 标记掌握'}</button>
                        <button type="button" class="wb-act-btn" data-wrong-index="${index}" data-action="speak">🔊 朗读</button>
                        <button type="button" class="wb-act-btn" data-wrong-index="${index}" data-action="note">📝 笔记</button>
                    </td>
                </tr>
            `).join('') || '<tr class="wv-empty-row"><td colspan="8"><div class="empty-state"><div class="empty-state-icon">📖</div><div class="empty-state-text">没有符合条件的错题</div><div class="empty-state-subtext">可切换筛选，或开始一组练习</div></div></td></tr>';
        this.modal.classList.toggle('viewer-empty', rows.length === 0);
        document.getElementById('wrongViewerSummary').textContent = `显示 ${rows.length} / ${AppState.wrongWordsBook.length} 条错题`;
        document.getElementById('wrongViewerPages').textContent = `第 ${this.page} / ${pages} 页`;
        document.getElementById('wrongViewerPrev').disabled = this.page <= 1;
        document.getElementById('wrongViewerNext').disabled = this.page >= pages;
    }
};
document.addEventListener('DOMContentLoaded', () => WrongBookViewer.init());
