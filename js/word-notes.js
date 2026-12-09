// ==================== 单词笔记系统 ====================
// 为每个单词提供详细笔记：例句、记忆方法、词根词缀、易错点、标签、关联词
const WordNotes = {
    // 获取单词笔记（从 word 对象读取）
    get(wordIndex) {
        const w = AppState.wordList[wordIndex];
        if (!w) return null;
        if (!w.notes) w.notes = {};
        return w.notes;
    },

    // 保存笔记
    save(wordIndex, notes) {
        const w = AppState.wordList[wordIndex];
        if (!w) return false;
        w.notes = { ...notes };
        w.notesUpdatedAt = new Date().toISOString();
        return Utils.saveToLocalStorage();
    },

    // 是否有笔记内容
    hasNotes(word) {
        if (!word || !word.notes) return false;
        const n = word.notes;
        return !!(n.examples?.length || n.memMethod || n.roots || n.errorNotes || n.tags?.length || n.confusable?.length);
    },

    // 打开笔记弹窗
    open(wordIndex) {
        this.currentIndex = wordIndex;
        const w = AppState.wordList[wordIndex];
        if (!w) return;
        const notes = this.get(wordIndex);

        const modal = document.getElementById('wordNotesModal');
        if (!modal) return;

        document.getElementById('wnWord').textContent = w.word;
        document.getElementById('wnTranslation').textContent = w.translation;
        document.getElementById('wnPhonetic').textContent = w.phonetic ? `/${w.phonetic}/` : '';

        document.getElementById('wnMemMethod').value = notes.memMethod || '';
        document.getElementById('wnRoots').value = notes.roots || '';
        document.getElementById('wnErrorNotes').value = notes.errorNotes || '';
        document.getElementById('wnTags').value = (notes.tags || []).join(', ');

        this.renderExamples(notes.examples || []);
        this.renderConfusable(wordIndex);

        modal.classList.add('active');
        document.getElementById('wnMemMethod').focus();
    },

    close() {
        const modal = document.getElementById('wordNotesModal');
        if (modal) modal.classList.remove('active');
        this.currentIndex = null;
    },

    renderExamples(examples) {
        const list = document.getElementById('wnExampleList');
        if (!list) return;
        list.innerHTML = '';
        examples.forEach((ex, i) => {
            const item = document.createElement('div');
            item.className = 'wn-example-item';
            item.innerHTML = `
                <div class="wn-example-text">
                    <input class="wn-example-en" type="text" placeholder="英文例句..." value="${Utils.escapeHtml(ex.en || '')}" data-idx="${i}">
                    <input class="wn-example-cn" type="text" placeholder="中文翻译（选填）..." value="${Utils.escapeHtml(ex.cn || '')}" data-idx="${i}">
                    ${ex.source ? `<small class="wn-example-source">📄 ${Utils.escapeHtml(ex.source)}</small>` : ''}
                </div>
                <button class="wn-example-del btn btn-small" data-idx="${i}" title="删除例句">×</button>
            `;
            list.appendChild(item);
        });
        // 删除按钮
        list.querySelectorAll('.wn-example-del').forEach(btn => {
            btn.onclick = () => {
                const idx = parseInt(btn.dataset.idx);
                const notes = this.get(this.currentIndex);
                notes.examples.splice(idx, 1);
                this.save(this.currentIndex, notes);
                this.renderExamples(notes.examples);
            };
        });
    },

    addExample() {
        const notes = this.get(this.currentIndex);
        if (!notes.examples) notes.examples = [];
        notes.examples.push({ en: '', cn: '' });
        this.save(this.currentIndex, notes);
        this.renderExamples(notes.examples);
        // 聚焦新例句
        const inputs = document.querySelectorAll('.wn-example-en');
        if (inputs.length) inputs[inputs.length - 1].focus();
    },

    // 保存当前弹窗内所有字段
    saveAll() {
        if (this.currentIndex === null || this.currentIndex === undefined) return;
        const notes = this.get(this.currentIndex) || {};

        // 收集例句
        const enInputs = document.querySelectorAll('.wn-example-en');
        const cnInputs = document.querySelectorAll('.wn-example-cn');
        const examples = [];
        enInputs.forEach((inp, i) => {
            const en = inp.value.trim();
            const cn = cnInputs[i] ? cnInputs[i].value.trim() : '';
            const existing = (notes.examples || [])[i] || {};
            if (en) examples.push({ en, cn, source: existing.source || '' });
        });
        notes.examples = examples;
        notes.memMethod = document.getElementById('wnMemMethod').value.trim();
        notes.roots = document.getElementById('wnRoots').value.trim();
        notes.errorNotes = document.getElementById('wnErrorNotes').value.trim();
        const tagsRaw = document.getElementById('wnTags').value.trim();
        notes.tags = tagsRaw ? tagsRaw.split(/[,，]+/).map(t => t.trim()).filter(Boolean) : [];

        this.save(this.currentIndex, notes);
        // 刷新单词列表里的笔记指示器
        WordManager.renderWordList(WordManager.currentFilter);
        Utils.showNotification('笔记已保存 📝', 'success');
        this.close();
    },

    // 渲染易混/关联词区域
    renderConfusable(wordIndex) {
        const w = AppState.wordList[wordIndex];
        const container = document.getElementById('wnConfusableList');
        if (!container) return;
        const links = (w.notes && w.notes.confusable) || [];
        container.innerHTML = '';

        links.forEach((link, i) => {
            const related = AppState.wordList.find(x => x.word.toLowerCase() === link.word.toLowerCase());
            const row = document.createElement('div');
            row.className = 'wn-link-row';
            row.innerHTML = `
                <span class="wn-link-badge wn-link-${link.type}">${this.linkTypeLabel(link.type)}</span>
                <span class="wn-link-word">${Utils.escapeHtml(link.word)}</span>
                ${related ? `<span class="wn-link-trans">${Utils.escapeHtml(related.translation)}</span>` : ''}
                <button class="wn-link-del btn btn-small" data-i="${i}">×</button>
            `;
            container.appendChild(row);
        });

        container.querySelectorAll('.wn-link-del').forEach(btn => {
            btn.onclick = () => {
                const notes = this.get(wordIndex);
                if (!notes.confusable) return;
                notes.confusable.splice(parseInt(btn.dataset.i), 1);
                this.save(wordIndex, notes);
                this.renderConfusable(wordIndex);
            };
        });
    },

    addConfusable() {
        const wordInput = document.getElementById('wnConfusableWord');
        const typeSelect = document.getElementById('wnConfusableType');
        if (!wordInput || !typeSelect) return;
        const word = wordInput.value.trim();
        const type = typeSelect.value;
        if (!word) { Utils.showNotification('请输入要关联的单词', 'warning'); return; }
        const notes = this.get(this.currentIndex);
        if (!notes.confusable) notes.confusable = [];
        if (notes.confusable.some(l => l.word.toLowerCase() === word.toLowerCase())) {
            Utils.showNotification('该词已关联', 'warning'); return;
        }
        notes.confusable.push({ word, type });
        this.save(this.currentIndex, notes);
        this.renderConfusable(this.currentIndex);
        wordInput.value = '';
        Utils.showNotification('关联已添加', 'success');
    },

    linkTypeLabel(type) {
        return { confusable: '易混', synonym: '同义', antonym: '反义', derivative: '派生词', related: '相关' }[type] || type;
    },

    // 在单词列表项里判断是否应显示笔记角标
    hasNotesBadge(word) {
        return this.hasNotes(word);
    },

    // 初始化
    init() {
        // 创建模态框
        const modal = document.createElement('div');
        modal.id = 'wordNotesModal';
        modal.className = 'modal word-notes-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.innerHTML = `
        <div class="modal-content wn-modal-content">
            <div class="wn-header">
                <div class="wn-header-word">
                    <span class="wn-word-title" id="wnWord"></span>
                    <span class="wn-phonetic" id="wnPhonetic"></span>
                </div>
                <div class="wn-translation-line" id="wnTranslation"></div>
                <button class="modal-close-btn" id="wnCloseBtn" type="button" aria-label="关闭">×</button>
            </div>

            <div class="wn-tabs">
                <button class="wn-tab active" data-tab="notes">📝 笔记</button>
                <button class="wn-tab" data-tab="links">🔗 关联词</button>
            </div>

            <div class="wn-panel active" id="wn-tab-notes">
                <div class="wn-section">
                    <label class="wn-label">💡 记忆方法 / 联想</label>
                    <textarea id="wnMemMethod" class="wn-textarea" rows="2" placeholder="如：用联想法记忆，imagine → image（图像）→ 想象..."></textarea>
                </div>
                <div class="wn-section">
                    <label class="wn-label">🔤 词根词缀 / 构词</label>
                    <textarea id="wnRoots" class="wn-textarea" rows="2" placeholder="如：re-（再次）+ view（看）→ review（复习）..."></textarea>
                </div>
                <div class="wn-section">
                    <label class="wn-label">⚠️ 易错点</label>
                    <textarea id="wnErrorNotes" class="wn-textarea" rows="2" placeholder="如：注意 affect（动词）和 effect（名词）的区别..."></textarea>
                </div>
                <div class="wn-section">
                    <label class="wn-label">📌 标签</label>
                    <input id="wnTags" type="text" class="wn-input" placeholder="如：动词, 四级必背, 熟词僻义（逗号分隔）">
                </div>
                <div class="wn-section">
                    <div class="wn-section-header">
                        <label class="wn-label">📖 例句</label>
                        <button class="btn btn-small btn-primary" id="wnAddExampleBtn" type="button">+ 添加例句</button>
                    </div>
                    <div id="wnExampleList" class="wn-example-list"></div>
                </div>
            </div>

            <div class="wn-panel" id="wn-tab-links">
                <p class="wn-hint">将本词与易混词、同义词、反义词或派生词关联，便于对比记忆。</p>
                <div class="wn-add-link-row">
                    <input id="wnConfusableWord" type="text" class="wn-input" placeholder="输入要关联的单词..." autocomplete="off" spellcheck="false">
                    <select id="wnConfusableType" class="wn-select">
                        <option value="confusable">易混</option>
                        <option value="synonym">同义</option>
                        <option value="antonym">反义</option>
                        <option value="derivative">派生词</option>
                        <option value="related">相关</option>
                    </select>
                    <button class="btn btn-small btn-primary" id="wnAddLinkBtn" type="button">关联</button>
                </div>
                <div id="wnConfusableList" class="wn-links-list"></div>
            </div>

            <div class="wn-actions">
                <button class="btn btn-secondary" id="wnCancelBtn" type="button">取消</button>
                <button class="btn btn-primary" id="wnSaveBtn" type="button">💾 保存笔记</button>
            </div>
        </div>`;
        document.body.appendChild(modal);

        // 绑事件
        document.getElementById('wnCloseBtn').onclick = () => this.close();
        document.getElementById('wnCancelBtn').onclick = () => this.close();
        document.getElementById('wnSaveBtn').onclick = () => this.saveAll();
        document.getElementById('wnAddExampleBtn').onclick = () => this.addExample();
        document.getElementById('wnAddLinkBtn').onclick = () => this.addConfusable();

        // 回车关联
        document.getElementById('wnConfusableWord').addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); this.addConfusable(); }
        });

        // Tab切换
        modal.querySelectorAll('.wn-tab').forEach(btn => {
            btn.onclick = () => {
                modal.querySelectorAll('.wn-tab').forEach(b => b.classList.remove('active'));
                modal.querySelectorAll('.wn-panel').forEach(p => p.classList.remove('active'));
                btn.classList.add('active');
                const panel = document.getElementById(`wn-tab-${btn.dataset.tab}`);
                if (panel) panel.classList.add('active');
            };
        });

        // 点击遮罩关闭
        modal.addEventListener('click', e => { if (e.target === modal) this.close(); });

        // Escape关闭
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && modal.classList.contains('active')) {
                e.stopImmediatePropagation(); this.close();
            }
        }, true);

        // 在单词列表里添加"笔记"按钮 - 通过 patch word manager
        this._patchWordManager();
    },

    _patchWordManager() {
        // 在 renderWordItemHtml 和 createWordItem 里注入笔记按钮
        const origHtml = WordManager.renderWordItemHtml.bind(WordManager);
        WordManager.renderWordItemHtml = (word, index, ...args) => {
            let html = origHtml(word, index, ...args);
            const hasNote = WordNotes.hasNotesBadge(word);
            const badge = hasNote ? ' <span class="wn-badge" title="有笔记">📝</span>' : '';
            const noteBtn = `<button class="word-action-btn notes-btn" title="编辑笔记">📝</button>`;
            html = html.replace(/<div class="word-actions">/, `<div class="word-actions">`);
            html = html.replace('class="word-action-btn delete-btn"', 'class="word-action-btn delete-btn"');
            // Insert notes button before delete button
            html = html.replace(
                /<button class="word-action-btn delete-btn"/,
                `${noteBtn}<button class="word-action-btn delete-btn"`
            );
            // Add badge after word text
            if (hasNote) {
                html = html.replace(
                    /(<div class="word-text">)(.*?)(<\/div>)/,
                    `$1$2 ${badge}$3`
                );
            }
            return html;
        };

        const origCreate = WordManager.createWordItem.bind(WordManager);
        WordManager.createWordItem = (word, index, ...args) => {
            const item = origCreate(word, index, ...args);
            const hasNote = WordNotes.hasNotesBadge(word);
            // Insert notes button
            const actionsDiv = item.querySelector('.word-actions');
            const deleteBtn = actionsDiv?.querySelector('.delete-btn');
            if (actionsDiv && deleteBtn) {
                const noteBtn = document.createElement('button');
                noteBtn.className = 'word-action-btn notes-btn';
                noteBtn.title = '编辑笔记';
                noteBtn.textContent = '📝';
                actionsDiv.insertBefore(noteBtn, deleteBtn);
            }
            if (hasNote) {
                const wordTextEl = item.querySelector('.word-text');
                if (wordTextEl) {
                    const badge = document.createElement('span');
                    badge.className = 'wn-badge';
                    badge.title = '有笔记';
                    badge.textContent = '·';
                    wordTextEl.appendChild(badge);
                }
            }
            return item;
        };

        // Patch click handler
        const origBindEvents = WordManager.bindWordItemEvents.bind(WordManager);
        WordManager.bindWordItemEvents = () => {
            origBindEvents();
            const container = DOM.wordListContainer;
            if (!container) return;
            container.addEventListener('click', (e) => {
                const btn = e.target.closest('.notes-btn');
                if (!btn) return;
                e.stopPropagation();
                const item = btn.closest('.word-item');
                if (!item) return;
                const idx = parseInt(item.dataset.index);
                if (!isNaN(idx)) WordNotes.open(idx);
            });
            container.addEventListener('touchstart', (e) => {
                const btn = e.target.closest('.notes-btn');
                if (!btn) return;
                e.preventDefault();
                e.stopPropagation();
                const item = btn.closest('.word-item');
                if (!item) return;
                const idx = parseInt(item.dataset.index);
                if (!isNaN(idx)) WordNotes.open(idx);
            }, { passive: false });
        };

        // Also handle virtual list
        const origVLClick = WordManager.handleVirtualListItemClick?.bind(WordManager);
        if (origVLClick) {
            WordManager.handleVirtualListItemClick = (word, index, e) => {
                const noteBtn = e.target.closest('.notes-btn');
                if (noteBtn) {
                    WordManager._ensureIndexMap();
                    const realIndex = WordManager._indexMap[word.word + '|' + word.translation] ?? index;
                    WordNotes.open(realIndex);
                    return;
                }
                origVLClick(word, index, e);
            };
        }
    }
};

document.addEventListener('DOMContentLoaded', () => WordNotes.init());
