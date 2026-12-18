// ==================== 今日复习清单 + 收集箱 ====================
const DailyReview = {
    inboxKey: 'wordLearnerInbox',

    // ===== 收集箱 =====
    getInbox() {
        try { return JSON.parse(localStorage.getItem(this.inboxKey) || '[]'); }
        catch (e) { return []; }
    },
    saveInbox(list) {
        try { localStorage.setItem(this.inboxKey, JSON.stringify(list)); } catch (e) {}
    },
    addToInbox(text) {
        if (!text.trim()) return false;
        if (typeof StudyNotes === 'undefined') return false;
        const lines = text.split(/[\n；;]+/).map(l => l.trim()).filter(l => l.length > 0);
        let added = 0;
        lines.forEach(line => {
            const spIdx = line.search(/[\s,，、]/);
            const word = spIdx > 0 ? line.slice(0, spIdx).trim() : line;
            const translation = spIdx > 0 ? line.slice(spIdx + 1).trim() : '';
            const dup = StudyNotes.state.inbox.some(x => x.word && x.word.toLowerCase() === word.toLowerCase());
            if (!dup && word) {
                StudyNotes.commit('速记 ' + word, () => StudyNotes.state.inbox.unshift({
                    id: StudyNotes.uid(), word, translation, example: '',
                    source: 'quick-add', articleId: null, createdAt: new Date().toISOString()
                }));
                added++;
            }
        });
        this.renderInboxCount();
        return added;
    },
    processInboxItem(id) {
        // 把收集箱项目发送到单词列表
        const inbox = this.getInbox();
        const item = inbox.find(i => i.id === id);
        if (!item) return;
        // 尝试解析 "word translation" 格式
        const raw = item.raw.trim();
        let word = raw, translation = '';
        const spIdx = raw.search(/[\s,，、]/);
        if (spIdx > 0) {
            word = raw.slice(0, spIdx).trim();
            translation = raw.slice(spIdx + 1).trim();
        }
        if (!translation) translation = '待补充释义';
        const exists = AppState.wordList.some(w => w.word.toLowerCase() === word.toLowerCase());
        if (!exists) {
            const newWord = {
                word, translation, phonetic: '', selected: true, learned: false,
                reviewCount: 0, addedAt: new Date().toISOString(), source: 'inbox'
            };
            if (typeof SpacedRepetition !== 'undefined') SpacedRepetition.initReviewData([newWord]);
            AppState.wordList.push(newWord);
            Utils.saveToLocalStorage();
            if (typeof WordManager !== 'undefined') WordManager.renderWordList();
            if (typeof updateStatistics !== 'undefined') updateStatistics();
        }
        item.processed = true;
        this.saveInbox(inbox);
        this.renderInbox();
        Utils.showNotification(`"${word}" 已加入单词列表`, 'success');
    },
    removeInboxItem(id) {
        const inbox = this.getInbox().filter(i => i.id !== id);
        this.saveInbox(inbox);
        this.renderInbox();
        this.renderInboxCount();
    },
    clearProcessedInbox() {
        const inbox = this.getInbox().filter(i => !i.processed);
        this.saveInbox(inbox);
        this.renderInbox();
        this.renderInboxCount();
    },
    renderInboxCount() {
        const count = (typeof StudyNotes !== 'undefined')
            ? StudyNotes.state.inbox.filter(i => !i.processed).length
            : this.getInbox().filter(i => !i.processed).length;
        const badge = document.getElementById('inboxBadge');
        if (badge) {
            badge.textContent = count > 0 ? count : '';
            badge.style.display = count > 0 ? 'inline-flex' : 'none';
        }
        const tab = document.getElementById('todayInboxCount');
        if (tab) tab.textContent = count > 0 ? `(${count})` : '';
    },
    renderInbox() {
        const list = document.getElementById('inboxList');
        if (!list) return;
        const inbox = this.getInbox();
        const unprocessed = inbox.filter(i => !i.processed);
        const processed = inbox.filter(i => i.processed);
        if (inbox.length === 0) {
            list.innerHTML = `<div class="dr-empty"><div class="dr-empty-icon">📥</div><div>收集箱为空</div><div class="dr-empty-hint">遇到生词先用快捷入口存下来，之后再整理</div></div>`;
            return;
        }
        let html = '';
        if (unprocessed.length > 0) {
            html += `<div class="inbox-section-title">待处理 (${unprocessed.length})</div>`;
            unprocessed.forEach(item => {
                const timeAgo = this.timeAgo(item.addedAt);
                html += `<div class="inbox-item" data-id="${item.id}">
                    <div class="inbox-item-content">
                        <span class="inbox-item-raw">${Utils.escapeHtml(item.raw)}</span>
                        <span class="inbox-item-time">${timeAgo}</span>
                    </div>
                    <div class="inbox-item-actions">
                        <button class="btn btn-small btn-primary inbox-process-btn" data-id="${item.id}">加入词库</button>
                        <button class="btn btn-small btn-secondary inbox-edit-btn" data-id="${item.id}" data-raw="${Utils.escapeHtml(item.raw)}">编辑</button>
                        <button class="btn btn-small inbox-del-btn" data-id="${item.id}">×</button>
                    </div>
                </div>`;
            });
        }
        if (processed.length > 0) {
            html += `<div class="inbox-section-title" style="margin-top:12px;">已处理 (${processed.length}) <button class="btn btn-small" id="clearProcessedBtn">清除</button></div>`;
            processed.slice(0, 5).forEach(item => {
                html += `<div class="inbox-item inbox-item-done" data-id="${item.id}">
                    <span class="inbox-item-raw">✓ ${Utils.escapeHtml(item.raw)}</span>
                    <button class="btn btn-small inbox-del-btn" data-id="${item.id}">×</button>
                </div>`;
            });
        }
        list.innerHTML = html;

        list.querySelectorAll('.inbox-process-btn').forEach(btn => {
            btn.onclick = () => this.processInboxItem(parseFloat(btn.dataset.id));
        });
        list.querySelectorAll('.inbox-del-btn').forEach(btn => {
            btn.onclick = () => this.removeInboxItem(parseFloat(btn.dataset.id));
        });
        list.querySelectorAll('.inbox-edit-btn').forEach(btn => {
            btn.onclick = () => {
                const id = parseFloat(btn.dataset.id);
                const inbox = this.getInbox();
                const item = inbox.find(i => i.id === id);
                if (!item) return;
                const newVal = prompt('编辑：', item.raw);
                if (newVal === null) return;
                item.raw = newVal.trim();
                this.saveInbox(inbox);
                this.renderInbox();
            };
        });
        const clearBtn = document.getElementById('clearProcessedBtn');
        if (clearBtn) clearBtn.onclick = () => this.clearProcessedInbox();
    },
    timeAgo(isoStr) {
        const diff = Date.now() - new Date(isoStr).getTime();
        const mins = Math.floor(diff / 60000);
        if (mins < 1) return '刚刚';
        if (mins < 60) return `${mins}分钟前`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return `${hrs}小时前`;
        return `${Math.floor(hrs / 24)}天前`;
    },

    // ===== 今日复习清单 =====
    renderTodayReview() {
        const container = document.getElementById('todayReviewContainer');
        if (!container) return;

        const today = Utils.formatDateKey ? Utils.formatDateKey() : new Date().toISOString().slice(0, 10);
        const wordList = AppState.wordList;

        // SR到期词
        const srDue = wordList.filter(w => {
            if (!w.reviewData) return false;
            return w.reviewData.nextReviewDate && w.reviewData.nextReviewDate <= today;
        });

        // 最近错误词（错题本里未掌握的）
        const wrongWords = (AppState.wrongWordsBook || []).filter(w => !w.mastered);

        // 新词（未复习过的）
        const newWords = wordList.filter(w => !w.reviewCount && !w.learned).slice(0, 20);

        // 今日已练习数
        const todayDone = (AppState.learningHistory || []).reduce((s, h) => {
            if (h.date && h.date.startsWith(today)) return s + (h.correct || 0) + (h.incorrect || 0);
            return s;
        }, 0);

        // Build deduplicated review queue: srDue > wrong > new
        const queueMap = new Map();
        srDue.forEach(w => queueMap.set(w.word.toLowerCase(), w));
        wrongWords.forEach(entry => {
            const w = wordList.find(x => x.word.toLowerCase() === entry.word.toLowerCase());
            if (w && !queueMap.has(w.word.toLowerCase())) queueMap.set(w.word.toLowerCase(), w);
        });
        // Exclude from new: words already counted in srDue or wrong
        const newWordsFiltered = wordList.filter(w =>
            !w.reviewCount && !w.learned && !queueMap.has(w.word.toLowerCase())
        ).slice(0, 20);
        newWordsFiltered.forEach(w => queueMap.set(w.word.toLowerCase(), w));
        const reviewQueue = [...queueMap.values()];
        const totalReview = reviewQueue.length;
        this._todayReviewQueue = reviewQueue;

        let html = '';

        // 今日概况
        html += `<div class="dr-overview">
            <div class="dr-stat-row">
                <div class="dr-stat"><span class="dr-stat-num ${srDue.length > 0 ? 'dr-urgent' : ''}">${srDue.length}</span><span class="dr-stat-label">SR到期</span></div>
                <div class="dr-stat"><span class="dr-stat-num ${wrongWords.length > 0 ? 'dr-warn' : ''}">${wrongWords.length}</span><span class="dr-stat-label">待巩固错词</span></div>
                <div class="dr-stat"><span class="dr-stat-num">${newWords.length}</span><span class="dr-stat-label">新词可学</span></div>
                <div class="dr-stat"><span class="dr-stat-num dr-done">${todayDone}</span><span class="dr-stat-label">今日已练</span></div>
            </div>
        </div>`;

        // 快捷启动区域
        if (srDue.length > 0) {
            html += `<div class="dr-section">
                <div class="dr-section-header">
                    <span class="dr-section-icon">⏰</span>
                    <span class="dr-section-title">间隔复习到期 (${srDue.length}词)</span>
                    <button class="btn btn-small btn-primary dr-start-btn" data-mode="sr-due">立即复习</button>
                </div>
                <div class="dr-preview-words">${srDue.slice(0, 6).map(w => `<span class="dr-preview-chip">${Utils.escapeHtml(w.word)}</span>`).join('')}${srDue.length > 6 ? `<span class="dr-preview-more">+${srDue.length - 6}词</span>` : ''}</div>
            </div>`;
        }

        if (wrongWords.length > 0) {
            html += `<div class="dr-section">
                <div class="dr-section-header">
                    <span class="dr-section-icon">📖</span>
                    <span class="dr-section-title">错题待巩固 (${wrongWords.length}词)</span>
                    <button class="btn btn-small btn-warning dr-start-btn" data-mode="wrong">练习错题</button>
                </div>
                <div class="dr-preview-words">${wrongWords.slice(0, 6).map(w => `<span class="dr-preview-chip dr-chip-wrong">${Utils.escapeHtml(w.word)}</span>`).join('')}${wrongWords.length > 6 ? `<span class="dr-preview-more">+${wrongWords.length - 6}词</span>` : ''}</div>
            </div>`;
        }

        if (newWords.length > 0) {
            html += `<div class="dr-section">
                <div class="dr-section-header">
                    <span class="dr-section-icon">🌱</span>
                    <span class="dr-section-title">新词学习 (${newWords.length}词可学)</span>
                    <button class="btn btn-small btn-success dr-start-btn" data-mode="new">开始学习</button>
                </div>
                <div class="dr-preview-words">${newWords.slice(0, 6).map(w => `<span class="dr-preview-chip dr-chip-new">${Utils.escapeHtml(w.word)}</span>`).join('')}${newWords.length > 6 ? `<span class="dr-preview-more">+${newWords.length - 6}词</span>` : ''}</div>
            </div>`;
        }

        if (totalReview === 0) {
            html += `<div class="dr-empty"><div class="dr-empty-icon">🎉</div><div>今日任务全部完成！</div><div class="dr-empty-hint">可以继续学习新词，或休息一下。</div></div>`;
        }

        // 一键全部复习
        if (totalReview > 0) {
            html += `<div class="dr-all-btn-row">
                <button class="btn btn-primary dr-start-all-btn" id="drStartAllBtn">🚀 一键开始今日复习 (共${totalReview}词)</button>
            </div>`;
        }

        // 语境与笔记巩固入口
        const clozeCount = typeof StudyNotes !== 'undefined' && typeof StudyNotes.questions === 'function' ? StudyNotes.questions().length : 0;
        const spCount = typeof SentencePractice !== 'undefined' && typeof SentencePractice.getPool === 'function' ? SentencePractice.getPool().length : 0;
        html += `<div class="dr-section dr-context-card">
            <div class="dr-section-header">
                <span class="dr-section-icon">🌐</span>
                <span class="dr-section-title">语境与笔记巩固（${clozeCount} 挖空题 · ${spCount} 翻译句）</span>
            </div>
            <div class="dr-context-actions">
                <button type="button" class="btn btn-small btn-secondary" id="drOpenSentenceBtn">🌐 句子翻译练习</button>
                <button type="button" class="btn btn-small btn-secondary" id="drOpenClozeBtn">⚡ 笔记例句挖空</button>
                <button type="button" class="btn btn-small btn-secondary" id="drOpenAudioBtn">🎧 随身听词</button>
                <button type="button" class="btn btn-small btn-secondary" id="drOpenNotesBtn">📝 学习笔记</button>
            </div>
        </div>`;

        container.innerHTML = html;

        // 绑定按钮
        container.querySelectorAll('.dr-start-btn').forEach(btn => {
            btn.onclick = () => this.startReview(btn.dataset.mode);
        });
        const allBtn = document.getElementById('drStartAllBtn');
        if (allBtn) allBtn.onclick = () => this.startReview('all-today');
        document.getElementById('drOpenSentenceBtn')?.addEventListener('click', () => {
            if (typeof SentencePractice !== 'undefined') SentencePractice.openStudio();
        });
        document.getElementById('drOpenClozeBtn')?.addEventListener('click', () => this.generateNotePractice());
        document.getElementById('drOpenAudioBtn')?.addEventListener('click', () => {
            if (typeof AudioReview !== 'undefined') AudioReview.open(totalReview > 0 ? 'today' : null);
        });
        document.getElementById('drOpenNotesBtn')?.addEventListener('click', () => {
            if (typeof StudyNotes !== 'undefined') StudyNotes.open();
        });
    },

    startReview(mode) {
        if (mode === 'all-today') {
            const queue = this._todayReviewQueue;
            if (queue && queue.length > 0 && typeof PracticeManager !== 'undefined') {
                PracticeManager.startPractice(queue);
            }
            return;
        }
        // 切换到练习标签
        const practiceTab = document.querySelector('[data-tab="practice"]');
        if (practiceTab) practiceTab.click();
        setTimeout(() => {
            const scopeSelect = document.getElementById('practiceScope');
            if (!scopeSelect) return;
            if (mode === 'sr-due') {
                scopeSelect.value = 'sr-due';
            } else if (mode === 'wrong') {
                scopeSelect.value = 'wrong';
            } else if (mode === 'new') {
                scopeSelect.value = 'all';
            }
            scopeSelect.dispatchEvent(new Event('change'));
            const startBtn = document.getElementById('startPracticeBtn');
            if (startBtn) startBtn.click();
        }, 150);
    },

    // ===== 笔记生成练习 =====
    generateNotePractice() {
        if (typeof StudyNotes === 'undefined') return;
        const questions = StudyNotes.questions();
        if (!questions.length) {
            Utils.showNotification('笔记中暂无例句，先在单词笔记里添加例句', 'info');
            return;
        }
        StudyNotes.open();
        StudyNotes.pane('quiz');
        StudyNotes.startQuiz();
    },

    showClozeModal(word, ex, cloze) {
        const modal = document.getElementById('clozeModal');
        if (!modal) return;
        document.getElementById('clozeQuestion').textContent = cloze;
        document.getElementById('clozeTranslation').textContent = ex.cn || '';
        document.getElementById('clozeAnswer').value = '';
        document.getElementById('clozeFeedback').textContent = '';
        document.getElementById('clozeAnswer').dataset.answer = word.word;
        modal.classList.add('active');
        document.getElementById('clozeAnswer').focus();
    },

    checkCloze() {
        const input = document.getElementById('clozeAnswer');
        const feedback = document.getElementById('clozeFeedback');
        const answer = input.dataset.answer;
        const userAnswer = input.value.trim();
        if (!userAnswer) return;
        const correct = userAnswer.toLowerCase() === answer.toLowerCase();
        feedback.textContent = correct ? `✅ 正确！答案是 ${answer}` : `❌ 错误，正确答案是: ${answer}`;
        feedback.style.color = correct ? 'var(--success-color)' : 'var(--error-color)';
    },

    // ===== 全局搜索（跨词库 + 学习笔记 + 阅读原文） =====
    globalSearch(query) {
        if (!query.trim()) return [];
        const q = query.trim().toLowerCase();
        const results = [];
        const matchedWords = new Set();

        const notesMap = (typeof StudyNotes !== 'undefined' && StudyNotes.state && StudyNotes.state.notes)
            ? StudyNotes.state.notes : {};
        const noteByLower = new Map();
        Object.values(notesMap).forEach(n => {
            if (n && n.word) noteByLower.set(n.word.toLowerCase(), n);
        });

        // 1. 词库单词（连同关联 StudyNotes 内容一并检索）
        AppState.wordList.forEach((w, i) => {
            let score = 0;
            const lower = (w.word || '').toLowerCase();
            const linkedNote = noteByLower.get(lower);
            const matchWord = lower.includes(q);
            const matchTrans = (w.translation || '').toLowerCase().includes(q);
            const matchPhonetic = (w.phonetic || '').toLowerCase().includes(q);
            const matchLegacyNotes = w.notes ? JSON.stringify(w.notes).toLowerCase().includes(q) : false;
            const matchStudyNote = linkedNote ? [
                linkedNote.memo, linkedNote.roots, linkedNote.errorNotes,
                linkedNote.example, linkedNote.exampleTranslation, linkedNote.source,
                ...(linkedNote.tags || [])
            ].join(' ').toLowerCase().includes(q) : false;
            if (!matchWord && !matchTrans && !matchPhonetic && !matchLegacyNotes && !matchStudyNote) return;
            if (lower === q) score += 20;
            if (matchWord) score += 10;
            if (matchTrans) score += 5;
            if (matchPhonetic) score += 3;
            if (matchStudyNote || matchLegacyNotes) score += 4;
            const groups = AppState.groups.filter(g => g.wordIndexes.includes(i)).map(g => g.name);
            matchedWords.add(lower);
            results.push({
                type: 'word',
                word: w,
                index: i,
                hasNote: !!linkedNote,
                noteSnippet: linkedNote ? (linkedNote.memo || linkedNote.example || '') : '',
                score,
                groups
            });
        });

        // 2. 独立学习笔记（未在词库或单独存在于 StudyNotes）
        Object.values(notesMap).forEach(n => {
            if (!n || !n.word) return;
            const lower = n.word.toLowerCase();
            if (matchedWords.has(lower)) return;
            const haystack = [
                n.word, n.translation, n.phonetic, n.memo, n.roots,
                n.errorNotes, n.example, n.exampleTranslation, n.source,
                ...(n.tags || []),
                ...(n.extraExamples || []).map(x => `${x.text || ''} ${x.translation || ''}`)
            ].join(' ').toLowerCase();
            if (!haystack.includes(q)) return;
            let score = 4;
            if (lower.includes(q)) score += 9;
            if ((n.translation || '').toLowerCase().includes(q)) score += 5;
            results.push({
                type: 'note',
                noteId: n.id,
                word: { word: n.word, translation: n.translation || '', phonetic: n.phonetic || '' },
                noteSnippet: n.memo || n.example || '',
                tags: n.tags || [],
                score,
                groups: []
            });
        });

        // 3. 阅读原文
        const articles = (typeof StudyNotes !== 'undefined' && StudyNotes.state && Array.isArray(StudyNotes.state.articles))
            ? StudyNotes.state.articles : [];
        articles.forEach(a => {
            const titleHit = (a.title || '').toLowerCase().includes(q);
            const textHit = (a.text || '').toLowerCase().includes(q);
            if (!titleHit && !textHit) return;
            let snippet = '';
            if (textHit) {
                const idx = a.text.toLowerCase().indexOf(q);
                const start = Math.max(0, idx - 24);
                snippet = (start > 0 ? '…' : '') + a.text.slice(start, start + 88).replace(/\s+/g, ' ') + (start + 88 < a.text.length ? '…' : '');
            } else {
                snippet = (a.text || '').slice(0, 80).replace(/\s+/g, ' ');
            }
            results.push({
                type: 'article',
                articleId: a.id,
                title: a.title || '未命名原文',
                snippet,
                score: titleHit ? 7 : 3,
                groups: []
            });
        });

        return results.sort((a, b) => b.score - a.score);
    },

    renderGlobalSearch(query) {
        const container = document.getElementById('globalSearchResults');
        if (!container) return;
        if (!query.trim()) { container.innerHTML = ''; return; }
        const results = this.globalSearch(query);
        if (results.length === 0) {
            container.innerHTML = `<div class="gs-empty">未找到匹配的单词、笔记或原文</div>`;
            return;
        }
        container.innerHTML = results.slice(0, 50).map(r => {
            if (r.type === 'article') {
                return `
                <button type="button" class="gs-item gs-item-article" data-type="article" data-article-id="${Utils.escapeHtml(r.articleId)}">
                    <div class="gs-word"><span class="gs-type-badge gs-badge-article">原文</span> ${Utils.escapeHtml(r.title)}</div>
                    <div class="gs-trans">${Utils.escapeHtml(r.snippet)}</div>
                </button>`;
            }
            if (r.type === 'note') {
                return `
                <button type="button" class="gs-item gs-item-note" data-type="note" data-note-id="${Utils.escapeHtml(r.noteId)}">
                    <div class="gs-word"><span class="gs-type-badge gs-badge-note">笔记</span> ${Utils.escapeHtml(r.word.word)} ${r.word.phonetic ? `<span class="gs-phonetic">/${Utils.escapeHtml(r.word.phonetic)}/</span>` : ''}</div>
                    <div class="gs-trans">${Utils.escapeHtml(r.word.translation || r.noteSnippet || '查看学习笔记')}</div>
                    ${r.tags && r.tags.length ? `<div class="gs-groups">${r.tags.slice(0, 3).map(t => `<span class="gs-group-tag">#${Utils.escapeHtml(t)}</span>`).join('')}</div>` : ''}
                </button>`;
            }
            return `
            <button type="button" class="gs-item" data-type="word" data-index="${r.index}">
                <div class="gs-word">${Utils.escapeHtml(r.word.word)} ${r.word.phonetic ? `<span class="gs-phonetic">/${Utils.escapeHtml(r.word.phonetic)}/</span>` : ''} ${r.hasNote ? '<span class="gs-type-badge gs-badge-note">有笔记</span>' : ''}</div>
                <div class="gs-trans">${Utils.escapeHtml(r.word.translation)}</div>
                ${r.groups.length > 0 ? `<div class="gs-groups">${r.groups.map(g => `<span class="gs-group-tag">${Utils.escapeHtml(g)}</span>`).join('')}</div>` : ''}
            </button>`;
        }).join('');
        container.querySelectorAll('.gs-item').forEach(item => {
            item.onclick = () => {
                const type = item.dataset.type || 'word';
                if (typeof StudyNotes !== 'undefined') {
                    StudyNotes.open();
                    if (type === 'article') {
                        StudyNotes.pane('article');
                        StudyNotes.pickArticle(item.dataset.articleId);
                    } else if (type === 'note') {
                        StudyNotes.pane('notes');
                        StudyNotes.select(item.dataset.noteId);
                    } else {
                        const idx = parseInt(item.dataset.index, 10);
                        const word = AppState.wordList[idx];
                        if (word) StudyNotes.openVocabularyWord(word);
                    }
                }
                const panel = document.getElementById('globalSearchPanel');
                if (panel) panel.classList.remove('has-results');
                const input = document.getElementById('globalSearchInput');
                if (input) { input.value = ''; input.setAttribute('aria-expanded', 'false'); }
                container.innerHTML = '';
            };
        });
    },

    // ===== 原文记词 =====
    openContextReader() {
        const modal = document.getElementById('contextReaderModal');
        if (modal) modal.classList.add('active');
    },
    closeContextReader() {
        const modal = document.getElementById('contextReaderModal');
        if (modal) modal.classList.remove('active');
    },
    initContextReader() {
        const articleArea = document.getElementById('crArticle');
        if (!articleArea) return;
        // 选中文字后弹出添加按钮
        articleArea.addEventListener('mouseup', () => this.handleArticleSelection());
        articleArea.addEventListener('touchend', () => setTimeout(() => this.handleArticleSelection(), 100));
    },
    handleArticleSelection() {
        const sel = window.getSelection();
        const selectedText = sel ? sel.toString().trim() : '';
        const popup = document.getElementById('crSelectionPopup');
        if (!popup) return;
        if (!selectedText || selectedText.split(/\s+/).length > 5) {
            popup.style.display = 'none';
            return;
        }
        document.getElementById('crSelectedWord').value = selectedText;
        // 位置
        const range = sel.getRangeAt ? sel.getRangeAt(0) : null;
        const rect = range ? range.getBoundingClientRect() : null;
        if (rect) {
            popup.style.top = `${rect.bottom + window.scrollY + 8}px`;
            popup.style.left = `${Math.max(0, rect.left + window.scrollX)}px`;
        }
        popup.style.display = 'block';
    },
    addWordFromContext() {
        const word = document.getElementById('crSelectedWord').value.trim();
        const translation = document.getElementById('crTranslation').value.trim();
        const source = document.getElementById('crArticleTitle').value.trim();
        const articleArea = document.getElementById('crArticle');
        // 找原句
        const fullText = articleArea ? articleArea.value : '';
        let sourceSentence = '';
        const sentences = fullText.split(/[.!?\n]+/);
        for (const s of sentences) {
            if (s.toLowerCase().includes(word.toLowerCase())) {
                sourceSentence = s.trim();
                break;
            }
        }
        if (!word) return;
        // 加入词库（若不存在）
        const exists = AppState.wordList.some(w => w.word.toLowerCase() === word.toLowerCase());
        if (!exists) {
            const newWord = {
                word, translation: translation || '待补充释义', phonetic: '',
                selected: true, learned: false,
                reviewCount: 0, addedAt: new Date().toISOString(), source: 'context-reader'
            };
            if (typeof SpacedRepetition !== 'undefined') SpacedRepetition.initReviewData([newWord]);
            AppState.wordList.push(newWord);
            Utils.saveToLocalStorage();
            if (typeof WordManager !== 'undefined') WordManager.renderWordList();
            if (typeof updateStatistics !== 'undefined') updateStatistics();
        }
        // 存入 StudyNotes 收集箱（含原句）
        if (typeof StudyNotes !== 'undefined') {
            StudyNotes.capture(word, translation, sourceSentence, source, null);
        }
        Utils.showNotification(`"${word}" 已${exists ? '存入笔记收集箱' : '加入词库并存入收集箱'}`, 'success');
        document.getElementById('crSelectionPopup').style.display = 'none';
        document.getElementById('crTranslation').value = '';
        document.getElementById('crSelectedWord').value = '';
    },

    // ===== 初始化 =====
    init() {
        // 创建收集箱快捷入口浮动按钮
        const fab = document.createElement('button');
        fab.id = 'inboxFab';
        fab.className = 'inbox-fab';
        fab.title = '快速收集生词';
        fab.innerHTML = `<span class="inbox-fab-icon">📥</span><span class="inbox-badge" id="inboxBadge" style="display:none"></span>`;
        fab.onclick = () => {
            if (typeof StudyNotes !== 'undefined') StudyNotes.open();
            else this.toggleInboxPanel();
        };
        document.body.appendChild(fab);

        // 收集箱输入面板
        const inboxPanel = document.createElement('div');
        inboxPanel.id = 'inboxPanel';
        inboxPanel.className = 'inbox-panel';
        inboxPanel.innerHTML = `
            <div class="inbox-panel-header">
                <span>📥 每日收集箱</span>
                <button class="inbox-panel-close" id="inboxPanelClose">×</button>
            </div>
            <div class="inbox-quick-add">
                <textarea id="inboxQuickInput" placeholder="输入生词，可多行批量添加：
apple 苹果
banana 香蕉" rows="3"></textarea>
                <button class="btn btn-primary" id="inboxAddBtn">存入收集箱</button>
            </div>
            <div id="inboxList" class="inbox-list"></div>
        `;
        document.body.appendChild(inboxPanel);

        document.getElementById('inboxPanelClose').onclick = () => this.toggleInboxPanel(false);
        document.getElementById('inboxAddBtn').onclick = () => {
            const val = document.getElementById('inboxQuickInput').value;
            const count = this.addToInbox(val);
            if (count > 0) {
                document.getElementById('inboxQuickInput').value = '';
                this.renderInbox();
                Utils.showNotification(`已存入收集箱 ${count} 条`, 'success');
            }
        };
        document.getElementById('inboxQuickInput').addEventListener('keydown', e => {
            if (e.key === 'Enter' && e.ctrlKey) {
                document.getElementById('inboxAddBtn').click();
            }
        });

        // 创建挖空练习模态框
        const clozeModal = document.createElement('div');
        clozeModal.id = 'clozeModal';
        clozeModal.className = 'modal';
        clozeModal.innerHTML = `
        <div class="modal-content cloze-modal-content">
            <h3>✏️ 笔记挖空练习</h3>
            <p class="cloze-question" id="clozeQuestion"></p>
            <p class="cloze-translation" id="clozeTranslation"></p>
            <input type="text" id="clozeAnswer" class="cloze-input" placeholder="填写缺少的单词..." autocomplete="off" autocapitalize="off" spellcheck="false">
            <div id="clozeFeedback" class="cloze-feedback"></div>
            <div class="cloze-actions">
                <button class="btn btn-secondary" id="clozeNextBtn">下一题</button>
                <button class="btn btn-primary" id="clozeCheckBtn">检查</button>
                <button class="btn btn-secondary" id="clozeCloseBtn">关闭</button>
            </div>
        </div>`;
        document.body.appendChild(clozeModal);
        document.getElementById('clozeCheckBtn').onclick = () => this.checkCloze();
        document.getElementById('clozeNextBtn').onclick = () => this.generateNotePractice();
        document.getElementById('clozeCloseBtn').onclick = () => clozeModal.classList.remove('active');
        document.getElementById('clozeAnswer').addEventListener('keydown', e => {
            if (e.key === 'Enter') this.checkCloze();
        });
        clozeModal.addEventListener('click', e => { if (e.target === clozeModal) clozeModal.classList.remove('active'); });

        // 创建原文记词模态框
        const crModal = document.createElement('div');
        crModal.id = 'contextReaderModal';
        crModal.className = 'modal';
        crModal.innerHTML = `
        <div class="modal-content cr-modal-content">
            <div class="cr-header">
                <h3>📄 在原文中记词</h3>
                <button class="modal-close-btn" id="crCloseBtn">×</button>
            </div>
            <input id="crArticleTitle" type="text" class="cr-title-input" placeholder="文章名称/来源（选填）...">
            <p class="cr-hint">粘贴文章后，选中单词/短语即可快速加入词库，同时保留原句。</p>
            <textarea id="crArticle" class="cr-article-area" placeholder="在此粘贴英文文章或段落..." rows="10" spellcheck="false"></textarea>
            <div id="crSelectionPopup" class="cr-selection-popup" style="display:none">
                <div class="cr-popup-row">
                    <strong id="crSelWordDisplay"></strong>
                    <input id="crSelectedWord" type="hidden">
                    <input id="crTranslation" type="text" class="cr-trans-input" placeholder="翻译（可选）..." autocomplete="off">
                    <button class="btn btn-small btn-primary" id="crAddWordBtn">加入词库</button>
                </div>
            </div>
            <button class="btn btn-secondary cr-close-footer" id="crCloseBtnFooter">关闭</button>
        </div>`;
        document.body.appendChild(crModal);
        document.getElementById('crCloseBtn').onclick = () => this.closeContextReader();
        document.getElementById('crCloseBtnFooter').onclick = () => this.closeContextReader();
        document.getElementById('crAddWordBtn').onclick = () => this.addWordFromContext();
        crModal.addEventListener('click', e => { if (e.target === crModal) this.closeContextReader(); });
        // Show selected word in popup display
        document.getElementById('crArticle').addEventListener('mouseup', () => {
            const sel = window.getSelection();
            const txt = sel ? sel.toString().trim() : '';
            const display = document.getElementById('crSelWordDisplay');
            if (display) display.textContent = txt || '';
        });
        this.initContextReader();

        // 全局搜索输入
        const searchInput = document.getElementById('globalSearchInput');
        const searchPanel = document.getElementById('globalSearchPanel');
        if (searchInput && searchPanel) {
            searchInput.addEventListener('input', () => {
                const q = searchInput.value;
                this.renderGlobalSearch(q);
                const has = !!q.trim() && this.globalSearch(q).length > 0;
                searchPanel.classList.toggle('has-results', has);
                searchInput.setAttribute('aria-expanded', String(has));
            });
            searchInput.addEventListener('focus', () => {
                const q = searchInput.value;
                const has = !!q.trim() && this.globalSearch(q).length > 0;
                searchPanel.classList.toggle('has-results', has);
                searchInput.setAttribute('aria-expanded', String(has));
            });
            document.addEventListener('click', e => {
                if (!e.target.closest('#globalSearchWrap')) {
                    searchPanel.classList.remove('has-results');
                    searchInput.setAttribute('aria-expanded', 'false');
                }
            });
        }

        // 顶栏入口按钮
        document.getElementById('contextReaderEntryBtn')?.addEventListener('click', () => this.openContextReader());
        document.getElementById('clozePracticeEntryBtn')?.addEventListener('click', () => this.generateNotePractice());

        // 渲染今日复习（延迟，等待 AppState 加载）
        setTimeout(() => {
            this.renderTodayReview();
            this.renderInboxCount();
        }, 600);
    },

    toggleInboxPanel(force) {
        const panel = document.getElementById('inboxPanel');
        if (!panel) return;
        const show = force !== undefined ? force : !panel.classList.contains('open');
        if (show) {
            panel.classList.add('open');
            this.renderInbox();
            document.getElementById('inboxQuickInput').focus();
        } else {
            panel.classList.remove('open');
        }
    }
};

document.addEventListener('DOMContentLoaded', () => DailyReview.init());
