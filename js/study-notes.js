// 学习笔记工作室：双栏单词笔记、标签筛选、原文采词、例句库、挖空练习、Markdown 导出与历史恢复。
const StudyNotes = {
    key: 'wordLearnerStudyNotesV1',
    state: { notes: {}, inbox: [], articles: [], sentences: [], sentenceProgress: {}, history: [] },
    editing: null,
    activeTag: '',
    sortBy: 'updated',

    init() {
        try {
            const parsed = JSON.parse(localStorage.getItem(this.key) || '{}');
            this.state = {
                notes: parsed.notes || {},
                inbox: Array.isArray(parsed.inbox) ? parsed.inbox : [],
                articles: Array.isArray(parsed.articles) ? parsed.articles : [],
                sentences: Array.isArray(parsed.sentences) ? parsed.sentences : [],
                sentenceProgress: parsed.sentenceProgress && typeof parsed.sentenceProgress === 'object' ? parsed.sentenceProgress : {},
                history: Array.isArray(parsed.history) ? parsed.history : []
            };
        } catch (e) {}

        const page = document.createElement('section');
        page.id = 'studyNotes';
        page.className = 'study-notes';
        page.hidden = true;
        page.setAttribute('aria-labelledby', 'snTitle');
        page.innerHTML = `
        <header class="sn-studio-header">
            <div class="sn-studio-brand">
                <h2 id="snTitle">📝 学习笔记工作室</h2>
                <div class="sn-studio-stats" id="snStudioStats"></div>
            </div>
            <div class="sn-studio-actions">
                <button id="snExportMd" class="btn btn-secondary btn-small" type="button" title="导出所有笔记与原文为 Markdown">⬇️ 导出 MD</button>
                <button id="snClose" class="btn btn-secondary" type="button">← 返回学习台</button>
            </div>
        </header>

        <nav class="sn-nav" aria-label="学习笔记导航">
            <button type="button" data-pane="notes">📝 单词笔记 <span class="sn-nav-badge" id="snBadgeNotes">0</span></button>
            <button type="button" data-pane="article">📖 原文采词 <span class="sn-nav-badge" id="snBadgeArticle">0</span></button>
            <button type="button" data-pane="example">💬 例句库 <span class="sn-nav-badge" id="snBadgeExample">0</span></button>
            <button type="button" data-pane="quiz">⚡ 挖空练习</button>
            <button type="button" data-pane="translate">🌐 句子翻译</button>
        </nav>

        <div class="sn-content">
            <!-- 收集箱（自动移入主面板 #studyInboxPanel） -->
            <section data-section="inbox">
                <form id="snCapture">
                    <label>单词 / 短语<input id="snQuickWord" required maxlength="160" placeholder="例如 affect"></label>
                    <label>翻译（可以稍后补）<input id="snQuickMeaning" maxlength="2000" placeholder="影响"></label>
                    <button class="btn btn-primary">存入收集箱</button>
                </form>
                <details class="sn-utility">
                    <summary>批量收集</summary>
                    <form id="snBulkCapture">
                        <label>每行一个词或短语，可用制表符分隔释义<textarea id="snBulkWords" rows="4" maxlength="24000" required></textarea></label>
                        <button class="btn btn-secondary">批量加入</button>
                    </form>
                </details>
                <div class="sn-inbox-filter-row">
                    <label>收集日期<input id="snDate" type="date"></label>
                    <button id="snAllDates" type="button" class="btn btn-secondary btn-small">全部日期</button>
                </div>
                <div id="snInbox"></div>
            </section>

            <!-- 1. 单词笔记：双栏 Master-Detail 工作室 -->
            <section data-section="notes" hidden>
                <div id="snInboxBanner" class="sn-inbox-banner" hidden></div>
                <div class="sn-notes-layout">
                    <aside class="sn-sidebar" aria-label="笔记列表">
                        <div class="sn-sidebar-top">
                            <button id="snNewNote" type="button" class="btn btn-primary">＋ 新建笔记</button>
                            <select id="snSort" class="sn-sort-select" aria-label="笔记排序">
                                <option value="updated">最近更新</option>
                                <option value="alpha">字母 A–Z</option>
                                <option value="examples">例句最多</option>
                            </select>
                        </div>
                        <label class="sn-search-label">查找笔记<input id="snFind" type="search" placeholder="搜索单词、翻译、标签、例句或记忆内容…"></label>
                        <div id="snTagFilters" class="sn-tag-filters" aria-label="按标签筛选"></div>
                        <div id="snNoteList" class="sn-note-list"></div>
                    </aside>

                    <div class="sn-workspace">
                        <div id="snEmptyWorkspace" class="sn-empty-workspace">
                            <div class="sn-empty-icon">📓</div>
                            <h3>开始记录你的单词笔记</h3>
                            <p>点击左侧任意笔记即可查看与编辑，或新建一条笔记记录词根、例句、记忆钩子与双向链接。</p>
                            <button id="snEmptyNewBtn" type="button" class="btn btn-primary">＋ 新建第一条笔记</button>
                        </div>

                        <form id="snDetail" class="sn-detail-card" hidden>
                            <div class="sn-detail-header">
                                <div class="sn-detail-heading">
                                    <h3 id="snDetailTitle">单词详情</h3>
                                    <span id="snDetailStatus" class="sn-detail-status"></span>
                                </div>
                                <div class="sn-detail-header-actions">
                                    <button id="snSpeakWord" type="button" class="btn btn-secondary btn-small" title="朗读单词">🔊 朗读</button>
                                    <button id="snLookupDict" type="button" class="btn btn-secondary btn-small" title="查在线词典">📖 查词</button>
                                    <button id="snBackToList" type="button" class="btn btn-secondary btn-small sn-mobile-only" title="回到笔记列表">↑ 列表</button>
                                    <button id="snCollapseDetail" type="button" class="btn btn-secondary btn-small" title="收起编辑面板">✕</button>
                                </div>
                            </div>

                            <div class="sn-form-card">
                                <div class="sn-form-card-title">基础词条</div>
                                <div class="sn-grid-3">
                                    <label>单词<input id="snWord" required maxlength="160" placeholder="例如 affect" autocomplete="off" spellcheck="false"></label>
                                    <label>音标（选填）<input id="snPhonetic" maxlength="180" placeholder="/əˈfekt/" autocomplete="off"></label>
                                    <label>翻译<input id="snMeaning" maxlength="2000" placeholder="v. 影响；打动"></label>
                                </div>
                            </div>

                            <div class="sn-form-card">
                                <div class="sn-form-card-title">语境例句与来源</div>
                                <label>例句 / 原句<textarea id="snExample" rows="2" maxlength="6000" placeholder="输入包含该词的英文例句，可用于挖空练习与句子翻译"></textarea></label>
                                <div class="sn-grid-2">
                                    <label>例句中文翻译（选填，用于句子翻译练习）<input id="snExampleTrans" maxlength="4000" placeholder="例如：天气可能会影响我们的计划。"></label>
                                    <label>来源<input id="snSource" maxlength="600" placeholder="例如：经济学人 / 四级真题 / 阅读文章"></label>
                                </div>
                            </div>

                            <div class="sn-form-card">
                                <div class="sn-form-card-title">记忆方法与理解</div>
                                <label>我的理解与记忆方法<textarea id="snMemo" rows="4" maxlength="12000" placeholder="写下你的记忆钩子、使用场景或对比；输入 [[原文:标题]] 或 [[例句:单词]] 可建立双向跳转链接"></textarea></label>
                                <fieldset class="sn-links">
                                    <legend>原文与例句链接</legend>
                                    <p class="sn-field-hint">在记忆笔记中输入 <code>[[原文:文章标题]]</code> 或 <code>[[例句:单词]]</code>，也可直接从下方列表选择添加。</p>
                                    <div class="sn-link-picker">
                                        <select id="snLinkTarget" aria-label="选择要链接的原文或例句"></select>
                                        <button id="snAddLink" type="button" class="btn btn-secondary btn-small">＋ 添加链接</button>
                                    </div>
                                    <div id="snLinkedItems"></div>
                                    <div id="snMemoPreview" class="sn-memo-preview" hidden></div>
                                </fieldset>
                            </div>

                            <details class="sn-utility sn-advanced-details">
                                <summary>更多例句、词根、易错点与词语关联</summary>
                                <div class="sn-advanced-body">
                                    <div class="sn-grid-2">
                                        <label>词根词缀<textarea id="snRoots" rows="2" maxlength="2000" placeholder="如：af-(朝向) + fect(做) → 产生影响"></textarea></label>
                                        <label>易错点<textarea id="snErrors" rows="2" maxlength="2000" placeholder="如：affect 常用作动词，effect 常用作名词"></textarea></label>
                                    </div>
                                    <div class="sn-sub-section">
                                        <div class="sn-sub-header">
                                            <span>扩展例句</span>
                                            <button id="snAddExample" type="button" class="btn btn-secondary btn-small">＋ 添加例句</button>
                                        </div>
                                        <div id="snExtraExamples"></div>
                                    </div>
                                    <div class="sn-sub-section">
                                        <label>关联词（易混 / 同义 / 反义 / 派生）
                                            <div class="sn-link-picker">
                                                <input id="snRelatedWord" maxlength="160" placeholder="输入要关联的英文词" autocomplete="off">
                                                <select id="snRelatedType" aria-label="关联类型">
                                                    <option>易混</option>
                                                    <option>同义</option>
                                                    <option>反义</option>
                                                    <option>派生词</option>
                                                    <option>相关</option>
                                                </select>
                                            </div>
                                        </label>
                                        <button id="snAddRelated" type="button" class="btn btn-secondary btn-small">＋ 添加关联词</button>
                                        <div id="snRelatedList"></div>
                                    </div>
                                </div>
                            </details>

                            <div class="sn-form-card">
                                <div class="sn-form-card-title">标签与词组整理</div>
                                <div class="sn-grid-2">
                                    <div>
                                        <label>词根、易混点与标签<input id="snTags" maxlength="1000" placeholder="逗号分隔，例如：易混, 高频, 阅读"></label>
                                        <div class="sn-quick-tags" id="snQuickTags" aria-label="快捷标签">
                                            <button type="button" data-qtag="高频">+ 高频</button>
                                            <button type="button" data-qtag="易混">+ 易混</button>
                                            <button type="button" data-qtag="熟词僻义">+ 熟词僻义</button>
                                            <button type="button" data-qtag="写作">+ 写作</button>
                                            <button type="button" data-qtag="阅读">+ 阅读</button>
                                        </div>
                                    </div>
                                    <label>整理到词组<select id="snDestination"></select></label>
                                </div>
                            </div>

                            <div class="sn-detail-footer">
                                <button type="submit" class="btn btn-primary">💾 保存笔记</button>
                                <button id="snFile" type="button" class="btn btn-success">📁 保存并加入词组</button>
                            </div>
                        </form>
                    </div>
                </div>
            </section>

            <!-- 2. 原文采词：优雅阅读台 + 折叠新增 -->
            <section data-section="article" hidden>
                <div class="sn-article-header-bar">
                    <div class="sn-article-select-wrap">
                        <select id="snArticleSelect" aria-label="已保存原文"></select>
                        <button id="snToggleHighlight" type="button" class="btn btn-secondary btn-small is-highlight-on" aria-pressed="true" title="高亮显示已有笔记与词库中的词">✨ 高亮已知词</button>
                        <button id="snToggleArticleComposer" type="button" class="btn btn-primary btn-small">＋ 添加新原文</button>
                        <button id="snDeleteArticle" type="button" class="btn btn-secondary btn-small" hidden>🗑️ 删除原文</button>
                    </div>
                </div>

                <div id="snArticleComposer" class="sn-form-card sn-article-composer">
                    <div class="sn-form-card-title">保存阅读原文</div>
                    <label>标题 / 来源<input id="snArticleTitle" maxlength="300" placeholder="文章标题、书名或网址"></label>
                    <label>原文<textarea id="snArticleText" rows="6" maxlength="100000" placeholder="粘贴英文文章或段落，保存后单击任意单词或拖选短语即可连同原句采集"></textarea></label>
                    <div class="sn-btn-row">
                        <button id="snArticleSave" type="button" class="btn btn-primary">保存原文</button>
                    </div>
                </div>

                <div class="sn-reading-stage">
                    <div class="sn-reading-toolbar">
                        <span id="snSelectionPreview" class="sn-selection-preview">单击原文任意单词即查即采，也可拖选短语后点击采集</span>
                        <div class="sn-pick-controls">
                            <input id="snPickMeaning" type="text" maxlength="2000" placeholder="顺手补译义（选填）">
                            <button id="snPick" type="button" class="btn btn-primary btn-small">✨ 采集选中词与原句</button>
                        </div>
                    </div>
                    <div id="snWordCard" class="sn-word-card" hidden></div>
                    <p id="snPickResult" class="sn-pick-result" aria-live="polite"></p>
                    <article id="snReading" tabindex="0"></article>
                    <div id="snArticleWordStrip" class="sn-article-word-strip" hidden></div>
                </div>
                <div id="snArticleBacklinks"></div>
            </section>

            <!-- 3. 例句库：搜索卡片 + 聚焦阅读 -->
            <section data-section="example" hidden>
                <div class="sn-example-top">
                    <label>已保存例句<select id="snExampleSelect"></select></label>
                    <label>筛选例句<input id="snExampleFilter" type="search" placeholder="搜索例句中的单词或中文…"></label>
                </div>
                <div class="sn-example-spotlight">
                    <blockquote id="snExampleReading"></blockquote>
                    <div class="sn-btn-row">
                        <button id="snExampleSpeak" type="button" class="btn btn-secondary btn-small" hidden>🔊 朗读例句</button>
                        <button id="snExampleNote" type="button" class="btn btn-primary btn-small" hidden>打开例句笔记</button>
                    </div>
                </div>
                <div id="snExampleBacklinks"></div>
                <div id="snExampleCards" class="sn-example-cards"></div>
            </section>

            <!-- 4. 挖空练习 -->
            <section data-section="quiz" hidden>
                <div class="sn-quiz-card">
                    <div class="sn-quiz-head">
                        <div>
                            <h3>用自己记下的例句练习</h3>
                            <p class="sn-field-hint">从例句中挖去对应单词，无须联网。只有包含完整词或短语的例句才会生成题目。</p>
                        </div>
                        <button id="snStartQuiz" type="button" class="btn btn-primary">⚡ 生成 / 重新开始</button>
                    </div>
                    <p id="snQuizCount" class="sn-quiz-count"></p>
                    <div id="snQuestion" class="sn-quiz-question"></div>
                    <form id="snAnswerForm" class="sn-quiz-form" hidden>
                        <label>填入缺少的单词<input id="snAnswer" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="输入缺少的英文单词或短语…"></label>
                        <div class="sn-btn-row">
                            <button type="submit" class="btn btn-primary">✓ 检查答案</button>
                            <button id="snQuizHint" type="button" class="btn btn-secondary">💡 提示首字母</button>
                            <button id="snQuizSpeak" type="button" class="btn btn-secondary">🔊 朗读原句</button>
                            <button id="snNext" type="button" class="btn btn-secondary">下一题 →</button>
                        </div>
                    </form>
                    <p id="snFeedback" class="sn-quiz-feedback" aria-live="polite"></p>
                </div>
            </section>

            <!-- 5. 句子翻译练习（由 SentencePractice 模块接管渲染） -->
            <section data-section="translate" hidden>
                <div id="sentencePracticeHost"></div>
            </section>

            <!-- 笔记历史（自动移入统计页 #studyHistoryPanel） -->
            <section data-section="history">
                <p>可恢复最近 20 次笔记、原文和收集箱操作。</p>
                <button id="snUndo" type="button" class="btn btn-secondary">撤销上一次笔记操作</button>
                <div id="snHistory"></div>
            </section>
        </div>`;

        this.page = page;
        this.dashboard = document.querySelector('.content-wrapper');
        this.dashboard.after(page);
        document.getElementById('studyInboxPanel').append(page.querySelector('[data-section="inbox"]'));
        document.getElementById('studyHistoryPanel').append(page.querySelector('[data-section="history"]'));

        // 核心导航事件
        document.getElementById('openStudyNotesBtn').onclick = () => switchTab('study-notes');
        document.getElementById('snClose').onclick = () => this.close();
        document.getElementById('snExportMd').onclick = () => this.exportMarkdown();
        page.querySelectorAll('[data-pane]').forEach(button => {
            button.onclick = () => this.pane(button.dataset.pane);
        });

        document.getElementById('studyInboxPanel').addEventListener('toggle', event => {
            if (event.currentTarget.open) this.renderInbox();
        });
        document.getElementById('studyHistoryPanel').addEventListener('toggle', event => {
            if (event.currentTarget.open) this.history();
        });

        // 笔记新建 / 排序 / 搜索 / 详情操作
        const createNew = () => {
            this.editing = { kind: 'new', id: this.uid() };
            this.detail({});
        };
        document.getElementById('snNewNote').onclick = createNew;
        document.getElementById('snEmptyNewBtn').onclick = createNew;
        document.getElementById('snSort').onchange = e => { this.sortBy = e.target.value; this.renderNotes(); };
        document.getElementById('snFind').oninput = () => this.renderNotes();
        document.getElementById('snSpeakWord').onclick = () => {
            const w = document.getElementById('snWord').value.trim();
            if (w && typeof VoiceManager !== 'undefined') VoiceManager.speak(w);
        };
        document.getElementById('snLookupDict').onclick = () => {
            const w = document.getElementById('snWord').value.trim();
            if (!w) return;
            this.close();
            if (typeof WordManager !== 'undefined' && WordManager.switchToDictionaryAndSearch) {
                WordManager.switchToDictionaryAndSearch(w);
            }
        };
        document.getElementById('snBackToList').onclick = () => {
            document.getElementById('snFind')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        };
        document.getElementById('snCollapseDetail').onclick = () => {
            document.getElementById('snDetail').hidden = true;
            this.editing = null;
            this.updateWorkspaceEmpty();
            this.renderNotes();
        };

        // 快捷标签点击
        document.getElementById('snQuickTags').onclick = e => {
            const btn = e.target.closest('button[data-qtag]');
            if (!btn) return;
            const input = document.getElementById('snTags');
            const tags = input.value.split(/[,，]+/).map(t => t.trim()).filter(Boolean);
            const tag = btn.dataset.qtag;
            if (!tags.includes(tag)) {
                tags.push(tag);
                input.value = tags.join(', ');
                this.markDirty();
            }
        };

        // 表单字段修改标记
        ['snWord', 'snMeaning', 'snPhonetic', 'snExample', 'snExampleTrans', 'snSource', 'snMemo', 'snTags', 'snRoots', 'snErrors'].forEach(id => {
            document.getElementById(id)?.addEventListener('input', () => this.markDirty());
        });

        // 链接与例句、关联词
        document.getElementById('snExampleSelect').onchange = event => this.readExample(event.target.value);
        document.getElementById('snExampleFilter').oninput = () => this.renderExampleCards();
        document.getElementById('snAddLink').onclick = () => this.addLink();
        document.getElementById('snMemo').addEventListener('input', () => this.renderLinks(false));
        document.getElementById('snCapture').onsubmit = e => {
            e.preventDefault();
            if (this.capture(document.getElementById('snQuickWord').value, document.getElementById('snQuickMeaning').value)) e.target.reset();
        };
        document.getElementById('snBulkCapture').onsubmit = event => {
            event.preventDefault();
            if (this.captureBatch(document.getElementById('snBulkWords').value)) event.target.reset();
        };
        document.getElementById('snAddExample').onclick = () => this.addExample();
        document.getElementById('snAddRelated').onclick = () => this.addRelated();
        document.getElementById('snDate').value = Utils.formatDateKey();
        document.getElementById('snDate').onchange = () => this.renderInbox();
        document.getElementById('snAllDates').onclick = () => { document.getElementById('snDate').value = ''; this.renderInbox(); };

        // 原文操作
        this.highlightKnown = true;
        document.getElementById('snToggleHighlight').onclick = () => {
            this.highlightKnown = !this.highlightKnown;
            const btn = document.getElementById('snToggleHighlight');
            btn.classList.toggle('is-highlight-on', this.highlightKnown);
            btn.setAttribute('aria-pressed', String(this.highlightKnown));
            this.highlightArticleWords();
        };
        document.getElementById('snToggleArticleComposer').onclick = () => {
            const box = document.getElementById('snArticleComposer');
            box.hidden = !box.hidden;
            if (!box.hidden) document.getElementById('snArticleTitle').focus();
        };
        document.getElementById('snDeleteArticle').onclick = () => this.deleteCurrentArticle();
        document.getElementById('snArticleSave').onclick = () => this.saveArticle();
        document.getElementById('snArticleSelect').onchange = () => this.readArticle();
        document.getElementById('snReading').addEventListener('click', e => this.handleArticleWordClick(e));
        document.getElementById('snPick').onpointerdown = () => this.rememberSelection();
        document.getElementById('snPick').onclick = () => this.pick();
        document.addEventListener('selectionchange', () => {
            if (!page.hidden && this.activePane === 'article') this.rememberSelection();
        });

        // 保存与归档
        document.getElementById('snDetail').onsubmit = e => { e.preventDefault(); this.saveNote(false); };
        document.getElementById('snFile').onclick = () => {
            if (document.getElementById('snDetail').reportValidity()) this.saveNote(true);
        };

        // 挖空练习
        document.getElementById('snStartQuiz').onclick = () => this.startQuiz();
        document.getElementById('snAnswerForm').onsubmit = e => { e.preventDefault(); this.checkAnswer(); };
        document.getElementById('snNext').onclick = () => { this.quizIndex++; this.question(); };
        document.getElementById('snQuizHint').onclick = () => {
            const q = this.quiz?.[this.quizIndex];
            if (!q) return;
            const input = document.getElementById('snAnswer');
            const cur = input.value.trim();
            const nextLen = Math.min(q.answer.length, cur.length + 1);
            input.value = q.answer.slice(0, nextLen);
            input.focus();
        };
        document.getElementById('snQuizSpeak').onclick = () => {
            const q = this.quiz?.[this.quizIndex];
            if (q && q.fullSentence && typeof VoiceManager !== 'undefined') VoiceManager.speak(q.fullSentence);
        };

        // 撤销
        document.getElementById('snUndo').onclick = () => {
            if (this.state.history.length) this.restore(this.state.history.length - 1);
        };

        this._migrateWordNotes();
        this._migrateFabInbox();
        this._patchWordManager();
        this.updateBadges();
    },

    snapshot() {
        return JSON.parse(JSON.stringify({
            notes: this.state.notes,
            inbox: this.state.inbox,
            articles: this.state.articles,
            sentences: this.state.sentences || [],
            sentenceProgress: this.state.sentenceProgress || {}
        }));
    },

    commit(label, change) {
        const old = JSON.stringify(this.state), snapshot = this.snapshot();
        this.state.history.push({ label, at: new Date().toISOString(), data: snapshot });
        this.state.history = this.state.history.slice(-20);
        change();
        try {
            localStorage.setItem(this.key, JSON.stringify(this.state));
            this.updateBadges();
            if (typeof DailyReview !== 'undefined' && DailyReview.renderInboxCount) DailyReview.renderInboxCount();
            return true;
        } catch (e) {
            this.state = JSON.parse(old);
            Utils.showNotification('笔记保存失败，存储空间不足；本次修改未保存', 'error');
            return false;
        }
    },

    updateBadges() {
        const noteCount = Object.keys(this.state.notes || {}).length;
        const articleCount = (this.state.articles || []).length;
        const exampleCount = this.linkTargets().filter(t => t.kind === 'example').length;
        const inboxCount = (this.state.inbox || []).length;
        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
        set('snBadgeNotes', noteCount);
        set('snBadgeArticle', articleCount);
        set('snBadgeExample', exampleCount);
        const stats = document.getElementById('snStudioStats');
        if (stats) {
            stats.innerHTML = `<span class="sn-stat-pill">📝 ${noteCount} 笔记</span><span class="sn-stat-pill">📖 ${articleCount} 原文</span><span class="sn-stat-pill">💬 ${exampleCount} 例句</span>${inboxCount ? `<span class="sn-stat-pill sn-stat-inbox">📥 ${inboxCount} 待整理</span>` : ''}`;
        }
        this.renderInboxBanner();
    },

    renderInboxBanner() {
        const banner = document.getElementById('snInboxBanner');
        if (!banner) return;
        const items = this.state.inbox || [];
        if (!items.length) {
            banner.hidden = true;
            banner.replaceChildren();
            return;
        }
        banner.hidden = false;
        banner.innerHTML = `<div class="sn-inbox-banner-head"><span>📥 收集箱有 <strong>${items.length}</strong> 个待整理生词</span><small>点击词条立即整理成完整笔记</small></div><div class="sn-inbox-chips"></div>`;
        const chips = banner.querySelector('.sn-inbox-chips');
        items.slice(0, 12).forEach(item => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'sn-inbox-chip';
            btn.textContent = item.translation ? `${item.word} · ${item.translation.slice(0, 14)}` : item.word;
            btn.onclick = () => this.openInboxItem(item);
            chips.append(btn);
        });
    },

    open() {
        if (!this.page.hidden) return;
        this.returnTab = switchTab.current || 'input';
        this.returnFocus = document.activeElement;
        this.dashboard.hidden = true;
        this.page.hidden = false;
        document.body.classList.add('study-notes-open');
        document.getElementById('openStudyNotesBtn')?.setAttribute('aria-expanded', 'true');
        ResponsiveLayout.selectTab('study-notes');
        this.updateBadges();
        this.pane(this.activePane || 'notes');
        window.scrollTo({ top: 0, behavior: 'instant' });
        document.getElementById('snClose')?.focus({ preventScroll: true });
    },

    hide() {
        this.page.hidden = true;
        this.dashboard.hidden = false;
        document.body.classList.remove('study-notes-open');
        document.getElementById('openStudyNotesBtn')?.setAttribute('aria-expanded', 'false');
    },

    close() {
        switchTab(this.returnTab || 'input');
        this.returnFocus?.focus({ preventScroll: true });
    },

    pane(name) {
        this.activePane = name;
        this.page.querySelectorAll('[data-section]').forEach(section => {
            section.hidden = section.dataset.section !== name;
        });
        this.page.querySelectorAll('[data-pane]').forEach(button => {
            const active = button.dataset.pane === name;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', String(active));
        });
        if (name === 'notes') {
            this.renderNotes();
            this.updateWorkspaceEmpty();
            if (this.editing) this.renderLinks();
        }
        if (name === 'article') this.articles();
        if (name === 'example') this.examples();
        if (name === 'translate' && typeof SentencePractice !== 'undefined') {
            SentencePractice.render();
        }
    },

    uid() { return `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`; },

    capture(word, translation = '', example = '', source = '', articleId = '') {
        word = word.trim();
        if (!word || word.length > 160) {
            Utils.showNotification('请选择不超过160字的单词或短语', 'warning');
            return;
        }
        const item = { id: this.uid(), word, translation: translation.trim(), example, source, articleId, createdAt: new Date().toISOString() };
        if (!this.commit('采集 ' + word, () => this.state.inbox.unshift(item))) return;
        this.renderInbox();
        Utils.showNotification('已放入收集箱', 'success');
        return item;
    },

    captureBatch(text) {
        const entries = text.split(/\r?\n/).map(line => {
            const [word, ...translation] = line.split('\t');
            return { word: word.trim(), translation: translation.join(' ').trim() };
        }).filter(entry => entry.word);
        if (!entries.length) return false;
        if (entries.some(entry => entry.word.length > 160 || entry.translation.length > 2000)) {
            Utils.showNotification('每行单词或短语最多 160 字，翻译最多 2000 字', 'warning');
            return false;
        }
        const keys = new Set(this.state.inbox.map(entry => entry.word.toLowerCase() + '\0' + entry.translation));
        const items = [];
        for (const entry of entries) {
            const key = entry.word.toLowerCase() + '\0' + entry.translation;
            if (keys.has(key)) continue;
            keys.add(key);
            items.push({ ...entry, id: this.uid(), createdAt: new Date().toISOString() });
        }
        if (!items.length) {
            Utils.showNotification('这些词已经在收集箱里', 'info');
            return false;
        }
        const saved = this.commit('批量收集 ' + items.length + ' 词', () => this.state.inbox.unshift(...items));
        if (saved) this.renderInbox();
        return saved;
    },

    row(text, actions) {
        const row = document.createElement('div');
        row.className = 'sn-row';
        const title = document.createElement('span');
        title.textContent = text;
        row.append(title);
        actions.forEach(([label, fn]) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'btn btn-secondary btn-small';
            b.textContent = label;
            b.onclick = fn;
            row.append(b);
        });
        return row;
    },

    renderInbox() {
        const host = document.getElementById('snInbox'), date = document.getElementById('snDate').value;
        host.replaceChildren();
        const items = this.state.inbox.filter(x => !date || Utils.formatDateKey(x.createdAt) === date);
        items.forEach(item => host.append(this.row(
            `${item.word} — ${item.translation || '待补释义'} · ${new Date(item.createdAt).toLocaleDateString()}`,
            [
                ['整理笔记', () => { this.open(); this.openInboxItem(item); }],
                ['删除', () => {
                    if (this.commit('删除收集 ' + item.word, () => this.state.inbox = this.state.inbox.filter(x => x.id !== item.id))) this.renderInbox();
                }]
            ]
        )));
        if (!items.length) host.textContent = '这一天还没有收集词条。可以直接速记，或从原文选词。';
    },

    openInboxItem(item) {
        this.pane('notes');
        const existing = Object.entries(this.state.notes).find(([, note]) => note.inboxId === item.id);
        if (existing) {
            this.openNote(existing[0]);
            return;
        }
        this.editing = { kind: 'inbox', id: item.id };
        this.detail(item);
    },

    openNote(key) {
        const note = this.state.notes[key];
        if (!note) return;
        this.pane('notes');
        this.editing = { kind: 'note', key };
        this.detail(note);
    },

    openVocabularyWord(word) {
        const key = word.id != null ? 'word:' + word.id : null;
        const existing = Object.entries(this.state.notes).find(([id, note]) =>
            id === key || (note.word.toLowerCase() === word.word.toLowerCase() && note.translation === word.translation));
        if (existing) {
            this.openNote(existing[0]);
            return;
        }
        this.pane('notes');
        this.editing = { kind: 'new', key, id: this.uid() };
        this.detail(word);
    },

    findNoteForWord(word) {
        if (!word || !word.word) return null;
        const key = word.id != null ? 'word:' + word.id : null;
        if (key && this.state.notes[key]) return { key, note: this.state.notes[key] };
        const low = word.word.trim().toLowerCase();
        const found = Object.entries(this.state.notes).find(([, n]) => (n.word || '').trim().toLowerCase() === low);
        return found ? { key: found[0], note: found[1] } : null;
    },

    parseTags(tagString) {
        return String(tagString || '').split(/[,，、#]+/).map(t => t.trim()).filter(Boolean);
    },

    renderTagFilters() {
        const host = document.getElementById('snTagFilters');
        if (!host) return;
        const counts = new Map();
        Object.values(this.state.notes).forEach(note => {
            this.parseTags(note.tags).forEach(tag => counts.set(tag, (counts.get(tag) || 0) + 1));
        });
        host.replaceChildren();
        if (!counts.size) {
            this.activeTag = '';
            return;
        }
        const makeChip = (label, value) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'sn-tag-chip' + (this.activeTag === value ? ' active' : '');
            btn.textContent = label;
            btn.onclick = () => { this.activeTag = this.activeTag === value ? '' : value; this.renderNotes(); };
            return btn;
        };
        host.append(makeChip('全部', ''));
        [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([tag, count]) => {
            host.append(makeChip(`#${tag} (${count})`, tag));
        });
    },

    updateWorkspaceEmpty() {
        const detail = document.getElementById('snDetail');
        const empty = document.getElementById('snEmptyWorkspace');
        if (empty && detail) empty.hidden = !detail.hidden;
    },

    markDirty() {
        const el = document.getElementById('snDetailStatus');
        if (el) { el.textContent = '● 未保存更改'; el.className = 'sn-detail-status is-dirty'; }
    },

    markSaved() {
        const el = document.getElementById('snDetailStatus');
        if (el) { el.textContent = '✓ 已保存'; el.className = 'sn-detail-status is-saved'; }
    },

    renderNotes() {
        this.renderTagFilters();
        const host = document.getElementById('snNoteList');
        const query = document.getElementById('snFind').value.trim().toLowerCase();
        host.replaceChildren();

        let entries = Object.entries(this.state.notes);
        if (this.activeTag) {
            entries = entries.filter(([, n]) => this.parseTags(n.tags).includes(this.activeTag));
        }
        if (query) {
            entries = entries.filter(([, n]) => JSON.stringify(n).toLowerCase().includes(query));
        }
        entries.sort((a, b) => {
            if (this.sortBy === 'alpha') return (a[1].word || '').localeCompare(b[1].word || '');
            if (this.sortBy === 'examples') {
                const count = n => (n.example?.trim() ? 1 : 0) + (n.extraExamples?.length || 0);
                return count(b[1]) - count(a[1]);
            }
            return (Date.parse(b[1].updatedAt) || 0) - (Date.parse(a[1].updatedAt) || 0);
        });

        for (const [key, note] of entries) {
            const isSelected = this.editing?.kind === 'note' && this.editing.key === key;
            const card = document.createElement('div');
            card.className = 'sn-row sn-note-card' + (isSelected ? ' is-selected' : '');

            const main = document.createElement('div');
            main.className = 'sn-note-card-main';
            main.onclick = () => this.openNote(key);

            const top = document.createElement('div');
            top.className = 'sn-note-card-top';
            const wordEl = document.createElement('strong');
            wordEl.className = 'sn-note-card-word';
            wordEl.textContent = note.word || '';
            top.append(wordEl);
            if (note.phonetic) {
                const ph = document.createElement('span');
                ph.className = 'sn-note-card-phonetic';
                ph.textContent = note.phonetic;
                top.append(ph);
            }
            main.append(top);

            if (note.translation) {
                const tr = document.createElement('div');
                tr.className = 'sn-note-card-trans';
                tr.textContent = note.translation;
                main.append(tr);
            }

            const cleanMemo = (note.memo || '').replace(/\[\[(?:原文|例句):[^\]]+\]\]/g, '🔗').replace(/\s+/g, ' ').trim();
            const snippet = cleanMemo || note.example?.trim();
            if (snippet) {
                const sn = document.createElement('div');
                sn.className = 'sn-note-card-snippet';
                sn.textContent = snippet.slice(0, 72);
                main.append(sn);
            }

            const meta = document.createElement('div');
            meta.className = 'sn-note-card-meta';
            const exCount = (note.example?.trim() ? 1 : 0) + (note.extraExamples?.length || 0);
            const linkCount = (note.links?.length || 0);
            if (exCount) {
                const b = document.createElement('span'); b.className = 'sn-mini-badge'; b.textContent = `💬 ${exCount}例句`; meta.append(b);
            }
            if (linkCount) {
                const b = document.createElement('span'); b.className = 'sn-mini-badge'; b.textContent = `🔗 ${linkCount}链接`; meta.append(b);
            }
            this.parseTags(note.tags).slice(0, 3).forEach(tag => {
                const b = document.createElement('span'); b.className = 'sn-mini-tag'; b.textContent = `#${tag}`; meta.append(b);
            });
            if (meta.children.length) main.append(meta);

            const actions = document.createElement('div');
            actions.className = 'sn-note-card-actions';

            const speakBtn = document.createElement('button');
            speakBtn.type = 'button';
            speakBtn.className = 'btn btn-secondary btn-small sn-icon-btn';
            speakBtn.title = '朗读单词';
            speakBtn.textContent = '🔊';
            speakBtn.onclick = e => { e.stopPropagation(); if (typeof VoiceManager !== 'undefined') VoiceManager.speak(note.word); };

            const openBtn = document.createElement('button');
            openBtn.type = 'button';
            openBtn.className = 'btn btn-secondary btn-small';
            openBtn.textContent = '打开';
            openBtn.onclick = e => { e.stopPropagation(); this.openNote(key); };

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'btn btn-secondary btn-small sn-del-btn';
            delBtn.textContent = '删除笔记';
            delBtn.onclick = e => { e.stopPropagation(); this.deleteNote(key); };

            actions.append(speakBtn, openBtn, delBtn);
            card.append(main, actions);
            host.append(card);
        }

        if (!host.children.length) {
            const empty = document.createElement('div');
            empty.className = 'sn-list-empty';
            empty.textContent = query || this.activeTag ? '没有匹配的笔记。' : '还没有笔记，点上方「新建笔记」开始记录。';
            host.append(empty);
        }
    },

    async deleteNote(key) {
        const note = this.state.notes[key];
        if (!note || !await showConfirm(`删除“${note.word}”的笔记？单词和词组会保留，可在历史记录中撤销。`)) return;
        if (this.state.notes[key] !== note) return;
        if (!this.commit('删除笔记 ' + note.word, () => { delete this.state.notes[key]; })) return;

        const wasEditing = this.editing?.kind === 'note' && this.editing.key === key;
        if (wasEditing) {
            document.getElementById('snDetail').hidden = true;
            this.editing = null;
            this.updateWorkspaceEmpty();
        } else if (!document.getElementById('snDetail').hidden) {
            this.renderLinks();
        }
        this.renderNotes();
        this.articles();
        this.examples();
        this.history();
        document.getElementById('snNewNote').focus({ preventScroll: true });
        Utils.showNotification('已删除笔记，可在历史记录中撤销', 'success');
    },

    detail(note) {
        const form = document.getElementById('snDetail');
        form.hidden = false;
        this.updateWorkspaceEmpty();
        const fields = {
            Word: 'word', Meaning: 'translation', Phonetic: 'phonetic',
            Example: 'example', ExampleTrans: 'exampleTranslation', Source: 'source',
            Memo: 'memo', Tags: 'tags', Roots: 'roots', Errors: 'errorNotes'
        };
        for (const [id, key] of Object.entries(fields)) {
            const el = document.getElementById('sn' + id);
            if (el) el.value = note[key] || '';
        }
        document.getElementById('snDetailTitle').textContent = note.word ? `编辑笔记 · ${note.word}` : '新建单词笔记';
        const statusEl = document.getElementById('snDetailStatus');
        if (statusEl) {
            statusEl.textContent = note.updatedAt ? `更新于 ${new Date(note.updatedAt).toLocaleDateString()}` : '草稿';
            statusEl.className = 'sn-detail-status';
        }
        const select = document.getElementById('snDestination');
        select.replaceChildren(new Option('选择已有词组', ''));
        AppState.groups.forEach(group => select.add(new Option(group.name, String(group.id))));
        this.links = this.noteLinks(note);
        this.renderLinks();
        this.related = (note.related || []).map(item => ({ ...item }));
        this.renderRelated();
        document.getElementById('snExtraExamples').replaceChildren();
        for (const example of note.extraExamples || []) this.addExample(example);
        this.renderNotes();
        document.getElementById('snWord').focus();
    },

    addExample(example = { id: this.uid(), text: '', translation: '' }) {
        const row = document.createElement('div');
        row.className = 'sn-extra-example';
        row.dataset.id = example.id;
        const makeField = (title, value, className) => {
            const label = document.createElement('label');
            label.textContent = title;
            const input = document.createElement('input');
            input.className = className;
            input.maxLength = 6000;
            input.value = value || '';
            input.addEventListener('input', () => this.markDirty());
            label.append(input);
            return label;
        };
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'btn btn-secondary btn-small';
        remove.textContent = '移除例句';
        remove.onclick = () => { row.remove(); this.markDirty(); };
        row.append(
            makeField('英文例句', example.text, 'sn-example-text'),
            makeField('例句翻译（选填）', example.translation, 'sn-example-translation'),
            remove
        );
        document.getElementById('snExtraExamples').append(row);
    },

    addRelated() {
        const input = document.getElementById('snRelatedWord');
        const word = input.value.trim();
        const type = document.getElementById('snRelatedType').value;
        if (!word || this.related.some(item => item.word.toLowerCase() === word.toLowerCase() && item.type === type)) return;
        this.related.push({ word, type });
        input.value = '';
        this.renderRelated();
        this.markDirty();
    },

    renderRelated() {
        const host = document.getElementById('snRelatedList');
        host.replaceChildren();
        for (const item of this.related) {
            const word = AppState.wordList.find(entry => entry.word.toLowerCase() === item.word.toLowerCase());
            const actions = word ? [['打开关联词', () => this.openVocabularyWord(word)]] : [];
            actions.push(['移除', () => {
                this.related = this.related.filter(entry => entry !== item);
                this.renderRelated();
                this.markDirty();
            }]);
            host.append(this.row(item.type + ' · ' + item.word, actions));
        }
    },

    saveNote(file) {
        const edit = this.editing;
        if (!edit) return;
        const note = { updatedAt: new Date().toISOString(), links: this.links.map(link => ({ ...link })) };
        const fields = {
            Word: 'word', Meaning: 'translation', Phonetic: 'phonetic',
            Example: 'example', ExampleTrans: 'exampleTranslation', Source: 'source',
            Memo: 'memo', Tags: 'tags', Roots: 'roots', Errors: 'errorNotes'
        };
        for (const [id, field] of Object.entries(fields)) {
            const el = document.getElementById('sn' + id);
            note[field] = el ? el.value.trim() : '';
        }
        if (!note.word) return;
        note.extraExamples = [...document.querySelectorAll('#snExtraExamples .sn-extra-example')].map(row => ({
            id: row.dataset.id,
            text: row.querySelector('.sn-example-text').value.trim(),
            translation: row.querySelector('.sn-example-translation').value.trim()
        })).filter(example => example.text);
        note.related = this.related.map(item => ({ ...item }));

        const key = edit.key || 'note:' + edit.id;
        const inboxId = edit.kind === 'inbox' ? edit.id : this.state.notes[key]?.inboxId;
        if (inboxId) note.inboxId = inboxId;
        let rollback;
        if (file) {
            const destination = document.getElementById('snDestination').value;
            const group = AppState.groups.find(item => String(item.id) === destination);
            if (!group || !note.translation) {
                Utils.showNotification('加入词组前请选择词组并补全翻译', 'warning');
                return;
            }
            rollback = this.fileWord(note, group);
            if (!rollback) return;
        }

        if (!this.commit('保存笔记 ' + note.word, () => {
            this.state.notes[key] = note;
            if (file && inboxId) this.state.inbox = this.state.inbox.filter(item => item.id !== inboxId);
        })) {
            if (rollback) {
                rollback();
                Utils.saveToLocalStorage();
            }
            return;
        }

        this.editing = { kind: 'note', key };
        document.getElementById('snDetailTitle').textContent = `编辑笔记 · ${note.word}`;
        this.markSaved();
        this.renderNotes();
        this.renderLinks();
        if (file) {
            WordManager._markIndexMapDirty();
            WordManager.renderWordList(WordManager.currentFilter);
            GroupManager.updateGroupSelections();
            GroupManager.renderGroupsList();
            updateStatistics();
            updatePracticeCountMax();
        }
        Utils.showNotification(file ? '笔记已保存并加入词组' : '笔记已保存', 'success');
    },

    fileWord(note, group) {
        const originalId = AppState.currentWordId;
        const originalLength = AppState.wordList.length;
        const originalGroupLength = group.wordIndexes.length;
        let index = AppState.wordList.findIndex(word =>
            word.word.toLowerCase() === note.word.toLowerCase() && word.translation === note.translation);
        if (index < 0) {
            const id = AppState.wordList.reduce((next, word) => Math.max(next, (Number(word.id) || 0) + 1), Number(originalId) || 1);
            index = originalLength;
            AppState.wordList.push({
                id, word: note.word, translation: note.translation, phonetic: note.phonetic,
                source: 'notebook', selected: true, learned: false, reviewCount: 0, addedAt: new Date().toISOString()
            });
            AppState.currentWordId = id + 1;
        }
        if (!group.wordIndexes.includes(index)) group.wordIndexes.push(index);
        const rollback = () => {
            AppState.wordList.length = originalLength;
            group.wordIndexes.length = originalGroupLength;
            AppState.currentWordId = originalId;
        };
        if (Utils.saveToLocalStorage()) return rollback;
        rollback();
        return null;
    },

    linkTargets() {
        const articles = this.state.articles.map(article => ({
            kind: 'article', id: article.id, title: article.title
        }));
        const examples = Object.entries(this.state.notes).flatMap(([id, note]) => {
            const additional = (note.extraExamples || []).map(example => ({
                kind: 'example', id: id + '#' + example.id, noteId: id,
                title: note.word, example: example.text, translation: example.translation
            }));
            if (!note.example?.trim()) return additional;
            return [{
                kind: 'example', id, noteId: id, title: note.word,
                example: note.example, translation: note.exampleTranslation || ''
            }, ...additional];
        });
        return [...articles, ...examples];
    },

    noteLinks(note) {
        if (Array.isArray(note.links)) return note.links.map(link => ({ ...link }));
        const matches = this.state.articles.filter(article =>
            note.articleId ? article.id === note.articleId : article.title === note.source);
        return matches.length === 1 ? [{ kind: 'article', id: matches[0].id }] : [];
    },

    typedLinks(memo, targets) {
        const results = [];
        for (const match of (memo || '').matchAll(/\[\[([^\[\]\r\n]+)\]\]/g)) {
            const name = match[1].trim();
            const [, prefix, title] = /^(原文|例句)\s*[:：]\s*(.+)$/.exec(name) || ['', '', name];
            const kind = { 原文: 'article', 例句: 'example' }[prefix];
            const available = targets.filter(target =>
                (!kind || target.kind === kind) && target.title.trim().toLowerCase() === title.trim().toLowerCase());
            const oneNote = kind === 'example' && available.length > 0 &&
                available.every(target => target.noteId === available[0].noteId);
            results.push({
                name, start: match.index, text: match[0],
                target: available.length === 1 || oneNote ? available[0] : null,
                ambiguous: available.length > 1 && !oneNote
            });
        }
        return results;
    },

    renderLinks(updatePicker = true) {
        const targets = this.linkTargets();
        const select = document.getElementById('snLinkTarget');
        if (updatePicker) {
            const current = select.value;
            select.replaceChildren(new Option('选择已保存的原文或例句', ''));
            for (const target of targets) {
                const preview = target.example ? ' · ' + target.example.trim().slice(0, 48) : '';
                select.add(new Option(this.linkLabel(target) + preview, this.linkKey(target)));
            }
            select.value = current;
            if (select.selectedIndex < 0) select.selectedIndex = 0;
        }
        const host = document.getElementById('snLinkedItems');
        host.replaceChildren();
        for (const link of this.links || []) {
            const key = this.linkKey(link);
            const target = targets.find(item => this.linkKey(item) === key);
            const actions = target ? [['打开', () => this.followLink(target)]] : [];
            actions.push(['移除链接', () => {
                this.links = this.links.filter(item => this.linkKey(item) !== key);
                this.renderLinks(false);
                this.markDirty();
            }]);
            host.append(this.row(target ? this.linkLabel(target) : '原文或例句暂不可用', actions));
        }

        const memo = document.getElementById('snMemo').value;
        const preview = document.getElementById('snMemoPreview');
        const typed = this.typedLinks(memo, targets);
        preview.replaceChildren();
        preview.hidden = !typed.length;
        let offset = 0;
        for (const result of typed) {
            preview.append(memo.slice(offset, result.start));
            const node = document.createElement(result.target ? 'button' : 'span');
            node.textContent = result.name;
            if (result.target) {
                node.type = 'button';
                node.onclick = () => this.followLink(result.target);
            } else {
                const status = result.ambiguous ? '有同名项目，请从列表选择' : '尚未找到对应内容';
                node.textContent += '（' + status + '）';
            }
            preview.append(node);
            offset = result.start + result.text.length;
        }
        preview.append(memo.slice(offset));
    },

    linkKey(link) { return link.kind + ':' + link.id; },
    linkLabel(target) { return (target.kind === 'article' ? '原文 · ' : '例句 · ') + target.title; },

    addLink() {
        const selected = document.getElementById('snLinkTarget').value;
        if (!selected || this.links.some(link => this.linkKey(link) === selected)) return;
        const target = this.linkTargets().find(item => this.linkKey(item) === selected);
        if (!target) return;
        this.links.push({ kind: target.kind, id: target.id });
        this.renderLinks();
        this.markDirty();
    },

    followLink(target) {
        if (target.kind === 'article') {
            this.pane('article');
            document.getElementById('snArticleSelect').value = target.id;
            this.readArticle();
            document.getElementById('snReading').focus();
            return;
        }
        this.pane('example');
        document.getElementById('snExampleSelect').value = target.id;
        this.readExample(target.id);
        document.getElementById('snExampleSelect').focus();
    },

    examples() {
        const select = document.getElementById('snExampleSelect');
        const previous = select.value;
        const items = this.linkTargets().filter(target => target.kind === 'example');
        select.replaceChildren(new Option('选择一条例句', ''));
        for (const item of items) {
            select.add(new Option(item.title + ' · ' + item.example.trim().slice(0, 48), item.id));
        }
        select.value = previous;
        if (select.selectedIndex < 0) select.selectedIndex = 0;
        this.readExample(select.value);
        this.renderExampleCards();
    },

    renderExampleCards() {
        const host = document.getElementById('snExampleCards');
        if (!host) return;
        const filter = (document.getElementById('snExampleFilter')?.value || '').trim().toLowerCase();
        const items = this.linkTargets().filter(t => t.kind === 'example').filter(item =>
            !filter || `${item.title} ${item.example} ${item.translation || ''}`.toLowerCase().includes(filter)
        );
        host.replaceChildren();
        if (!items.length) {
            const empty = document.createElement('div');
            empty.className = 'sn-list-empty';
            empty.textContent = filter ? '没有匹配的例句。' : '还没有保存例句，在单词笔记中写入例句即可自动收录到这里。';
            host.append(empty);
            return;
        }
        items.forEach(item => {
            const card = document.createElement('div');
            card.className = 'sn-example-card';
            card.innerHTML = `<div class="sn-example-card-top"><span class="sn-mini-badge">📝 ${Utils.escapeHtml(item.title)}</span><div class="sn-example-card-actions"><button type="button" class="btn btn-secondary btn-small sn-ex-speak">🔊 朗读</button><button type="button" class="btn btn-secondary btn-small sn-ex-open">查看笔记</button></div></div><p class="sn-example-card-en">${Utils.escapeHtml(item.example)}</p>${item.translation ? `<p class="sn-example-card-zh">${Utils.escapeHtml(item.translation)}</p>` : ''}`;
            card.querySelector('.sn-ex-speak').onclick = () => { if (typeof VoiceManager !== 'undefined') VoiceManager.speak(item.example); };
            card.querySelector('.sn-ex-open').onclick = () => this.openNote(item.noteId);
            card.onclick = e => {
                if (e.target.closest('button')) return;
                document.getElementById('snExampleSelect').value = item.id;
                this.readExample(item.id);
            };
            host.append(card);
        });
    },

    readExample(id) {
        const target = this.linkTargets().find(item => item.kind === 'example' && item.id === id);
        const example = [target?.example, target?.translation].filter(Boolean).join('\n');
        document.getElementById('snExampleReading').textContent = example || '从上方或下方卡片选择一条例句查看。';
        const open = document.getElementById('snExampleNote');
        open.hidden = !target;
        open.onclick = target ? () => this.openNote(target.noteId) : null;
        const speak = document.getElementById('snExampleSpeak');
        if (speak) {
            speak.hidden = !target;
            speak.onclick = target ? () => { if (typeof VoiceManager !== 'undefined') VoiceManager.speak(target.example); } : null;
        }
        this.renderBacklinks('snExampleBacklinks', 'example', id);
    },

    renderBacklinks(elementId, kind, id) {
        const host = document.getElementById(elementId);
        host.replaceChildren();
        if (!id) return;
        const targets = this.linkTargets();
        const matches = link => link?.kind === kind && link.id === id;
        for (const [key, note] of Object.entries(this.state.notes)) {
            if (!this.noteLinks(note).some(matches) && !this.typedLinks(note.memo, targets).some(link => matches(link.target))) continue;
            if (!host.children.length) {
                const title = document.createElement('h3');
                title.textContent = '引用此内容的笔记';
                host.append(title);
            }
            host.append(this.row(note.word, [['打开笔记', () => this.openNote(key)]]));
        }
    },

    articles() {
        const select = document.getElementById('snArticleSelect'), id = select.value;
        select.replaceChildren(new Option('选择已保存文章', ''));
        this.state.articles.forEach(a => select.add(new Option(a.title, a.id)));
        select.value = id;
        if (!select.value && this.state.articles.length) {
            select.value = this.state.articles[this.state.articles.length - 1].id;
        }
        const composer = document.getElementById('snArticleComposer');
        if (composer && this.state.articles.length > 0 && document.getElementById('snArticleText').value.trim() === '') {
            composer.hidden = true;
        }
        this.readArticle();
    },

    saveArticle() {
        const title = document.getElementById('snArticleTitle').value.trim() || '未命名阅读';
        const text = document.getElementById('snArticleText').value.trim();
        if (!text) return;
        const a = { id: this.uid(), title, text, createdAt: new Date().toISOString() };
        if (this.commit('保存原文 ' + title, () => this.state.articles.push(a))) {
            document.getElementById('snArticleTitle').value = '';
            document.getElementById('snArticleText').value = '';
            document.getElementById('snArticleComposer').hidden = true;
            this.articles();
            document.getElementById('snArticleSelect').value = a.id;
            this.readArticle();
            Utils.showNotification('原文已保存，选中单词即可采集', 'success');
        }
    },

    async deleteCurrentArticle() {
        const id = document.getElementById('snArticleSelect').value;
        const a = this.state.articles.find(item => item.id === id);
        if (!a || !await showConfirm(`删除原文“${a.title}”？可在历史记录中撤销。`)) return;
        if (this.commit('删除原文 ' + a.title, () => {
            this.state.articles = this.state.articles.filter(item => item.id !== id);
        })) {
            this.articles();
            Utils.showNotification('已删除原文', 'success');
        }
    },

    readArticle() {
        const id = document.getElementById('snArticleSelect').value;
        const a = this.state.articles.find(item => item.id === id);
        document.getElementById('snReading').textContent = a?.text || '';
        const delBtn = document.getElementById('snDeleteArticle');
        if (delBtn) delBtn.hidden = !a;
        const card = document.getElementById('snWordCard');
        if (card) { card.hidden = true; card.replaceChildren(); }
        this.selection = null;
        const preview = document.getElementById('snSelectionPreview');
        if (preview) preview.textContent = a ? '单击原文任意单词即查即采，也可拖选短语后点击采集' : '还没有选中原文，点击上方「添加新原文」粘贴英文文章。';
        this.renderBacklinks('snArticleBacklinks', 'article', a?.id);
        this.highlightArticleWords(a);
        this.renderArticleWordStrip(a);
    },

    extractSentenceAt(text, start, end) {
        const before = text.slice(0, start), after = text.slice(end);
        const s = Math.max(before.lastIndexOf('.'), before.lastIndexOf('!'), before.lastIndexOf('?'), before.lastIndexOf('\n')) + 1;
        const boundary = after.search(/[.!?\n]/);
        const e = boundary < 0 ? text.length : end + boundary + 1;
        return text.slice(s, e).trim();
    },

    highlightArticleWords(article) {
        if (typeof CSS === 'undefined' || !CSS.highlights || typeof Highlight === 'undefined') return;
        CSS.highlights.delete('sn-noted');
        CSS.highlights.delete('sn-known');
        if (!this.highlightKnown) return;
        const host = document.getElementById('snReading');
        const textNode = host?.firstChild;
        if (!textNode || textNode.nodeType !== Node.TEXT_NODE) return;
        const text = textNode.nodeValue || '';
        if (!text) return;

        const notedSet = new Set(Object.values(this.state.notes).map(n => (n.word || '').trim().toLowerCase()).filter(Boolean));
        const vocabSet = new Set((AppState.wordList || []).map(w => (w.word || '').trim().toLowerCase()).filter(Boolean));
        const notedRanges = [];
        const knownRanges = [];
        const regex = /\b[A-Za-z][A-Za-z'-]{1,32}\b/g;
        let match;
        while ((match = regex.exec(text)) !== null) {
            const low = match[0].toLowerCase();
            if (notedSet.has(low)) {
                const r = new Range();
                r.setStart(textNode, match.index);
                r.setEnd(textNode, match.index + match[0].length);
                notedRanges.push(r);
            } else if (vocabSet.has(low)) {
                const r = new Range();
                r.setStart(textNode, match.index);
                r.setEnd(textNode, match.index + match[0].length);
                knownRanges.push(r);
            }
            if (notedRanges.length + knownRanges.length > 600) break;
        }
        if (notedRanges.length) CSS.highlights.set('sn-noted', new Highlight(...notedRanges));
        if (knownRanges.length) CSS.highlights.set('sn-known', new Highlight(...knownRanges));
    },

    renderArticleWordStrip(article) {
        const strip = document.getElementById('snArticleWordStrip');
        if (!strip) return;
        if (!article || !article.text) {
            strip.hidden = true;
            strip.replaceChildren();
            return;
        }
        const stop = new Set(['the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'her', 'was', 'one', 'our', 'out', 'has', 'his', 'how', 'man', 'new', 'now', 'old', 'see', 'two', 'way', 'who', 'did', 'its', 'let', 'put', 'say', 'she', 'too', 'use', 'that', 'with', 'have', 'this', 'will', 'your', 'from', 'they', 'know', 'want', 'been', 'good', 'much', 'some', 'time', 'very', 'when', 'come', 'here', 'just', 'like', 'long', 'make', 'many', 'more', 'only', 'over', 'such', 'take', 'than', 'them', 'well', 'were', 'what', 'into', 'also', 'there', 'their', 'about', 'which', 'would', 'could', 'should']);
        const notedMap = new Map();
        Object.entries(this.state.notes).forEach(([k, n]) => { if (n?.word) notedMap.set(n.word.trim().toLowerCase(), k); });
        const vocabSet = new Set((AppState.wordList || []).map(w => (w.word || '').trim().toLowerCase()).filter(Boolean));

        const seen = new Map();
        const regex = /\b[A-Za-z][A-Za-z'-]{2,30}\b/g;
        let m;
        while ((m = regex.exec(article.text)) !== null) {
            const word = m[0];
            const low = word.toLowerCase();
            if (stop.has(low) || seen.has(low)) continue;
            const kind = notedMap.has(low) ? 'noted' : vocabSet.has(low) ? 'known' : 'new';
            seen.set(low, { word, low, kind, start: m.index, end: m.index + word.length });
        }

        const list = [...seen.values()].sort((a, b) => {
            const rank = { noted: 0, known: 1, new: 2 };
            return rank[a.kind] - rank[b.kind];
        });
        if (!list.length) {
            strip.hidden = true;
            strip.replaceChildren();
            return;
        }
        const notedCount = list.filter(x => x.kind === 'noted').length;
        const knownCount = list.filter(x => x.kind === 'known').length;
        strip.hidden = false;
        strip.innerHTML = `<div class="sn-strip-head"><span>🔍 文中词汇速览（点击即查即采）</span><small>📝 ${notedCount} 已有笔记 · 📚 ${knownCount} 词库在学 · ✨ ${list.length - notedCount - knownCount} 待采新词</small></div><div class="sn-strip-chips"></div>`;
        const chips = strip.querySelector('.sn-strip-chips');
        list.slice(0, 32).forEach(item => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `sn-article-chip is-${item.kind}`;
            btn.textContent = (item.kind === 'noted' ? '📝 ' : item.kind === 'known' ? '📚 ' : '') + item.word;
            btn.onclick = () => this.openArticleWordCard(item.word, item.start, item.end);
            chips.append(btn);
        });
    },

    handleArticleWordClick(e) {
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;
        const host = document.getElementById('snReading');
        const textNode = host?.firstChild;
        if (!textNode || textNode.nodeType !== Node.TEXT_NODE) return;

        let offset = -1;
        if (document.caretRangeFromPoint) {
            const range = document.caretRangeFromPoint(e.clientX, e.clientY);
            if (range && range.startContainer === textNode) offset = range.startOffset;
        } else if (document.caretPositionFromPoint) {
            const pos = document.caretPositionFromPoint(e.clientX, e.clientY);
            if (pos && pos.offsetNode === textNode) offset = pos.offset;
        }
        if (offset < 0) return;
        const text = textNode.nodeValue || '';
        const isWordChar = ch => /[A-Za-z'-]/.test(ch || '');
        if (!isWordChar(text[offset]) && offset > 0 && isWordChar(text[offset - 1])) offset--;
        if (!isWordChar(text[offset])) return;
        let start = offset, end = offset;
        while (start > 0 && isWordChar(text[start - 1])) start--;
        while (end < text.length && isWordChar(text[end])) end++;
        const word = text.slice(start, end).replace(/^['-]+|['-]+$/g, '');
        if (!word || word.length < 2) return;
        this.openArticleWordCard(word, start, end);
    },

    openArticleWordCard(word, start, end) {
        const a = this.state.articles.find(item => item.id === document.getElementById('snArticleSelect').value);
        const card = document.getElementById('snWordCard');
        if (!a || !card) return;
        this.selection = { word, start, end };
        const preview = document.getElementById('snSelectionPreview');
        if (preview) preview.textContent = `已点选：“${word}”`;
        const sentence = this.extractSentenceAt(a.text, start, end);
        const low = word.toLowerCase();
        const foundNote = this.findNoteForWord({ word });
        const vocabWord = (AppState.wordList || []).find(w => (w.word || '').trim().toLowerCase() === low);
        const esc = t => Utils.escapeHtml(String(t ?? ''));
        const badge = foundNote
            ? '<span class="sn-wc-badge is-noted">📝 已有笔记</span>'
            : vocabWord
                ? '<span class="sn-wc-badge is-known">📚 词库在学</span>'
                : '<span class="sn-wc-badge is-new">✨ 新词</span>';
        const meaning = foundNote?.note?.translation || vocabWord?.translation || '';
        const phonetic = foundNote?.note?.phonetic || vocabWord?.phonetic || '';
        const memo = foundNote?.note?.memo || '';

        card.hidden = false;
        card.innerHTML = `
            <div class="sn-wc-head">
                <div class="sn-wc-title">
                    <strong>${esc(word)}</strong>
                    ${phonetic ? `<span class="sn-wc-phonetic">${esc(phonetic)}</span>` : ''}
                    ${badge}
                </div>
                <button type="button" class="btn btn-secondary btn-small" id="snWcClose" aria-label="关闭词卡">✕</button>
            </div>
            ${meaning ? `<div class="sn-wc-meaning">${esc(meaning)}</div>` : '<div class="sn-wc-meaning sn-wc-muted">本地词库暂无释义，可直接采集或写笔记</div>'}
            ${memo ? `<div class="sn-wc-memo">💡 ${esc(memo)}</div>` : ''}
            ${sentence ? `<div class="sn-wc-sentence">原句：${esc(sentence)}</div>` : ''}
            <div class="sn-wc-actions">
                <button type="button" class="btn btn-secondary btn-small" id="snWcSpeak">🔊 朗读</button>
                <button type="button" class="btn btn-primary btn-small" id="snWcCapture">📥 连句采集</button>
                <button type="button" class="btn btn-secondary btn-small" id="snWcNote">📝 ${foundNote ? '打开笔记' : '直接写笔记'}</button>
            </div>
        `;
        document.getElementById('snWcClose').onclick = () => { card.hidden = true; };
        document.getElementById('snWcSpeak').onclick = () => { if (typeof VoiceManager !== 'undefined') VoiceManager.speak(word); };
        document.getElementById('snWcCapture').onclick = () => {
            const quickMeaning = (document.getElementById('snPickMeaning')?.value || '').trim() || meaning;
            if (this.capture(word, quickMeaning, sentence, a.title, a.id)) {
                document.getElementById('snPickResult').textContent = `已采集 ${word}，原句和来源一并保存。`;
                if (document.getElementById('snPickMeaning')) document.getElementById('snPickMeaning').value = '';
                this.highlightArticleWords(a);
                this.renderArticleWordStrip(a);
            }
        };
        document.getElementById('snWcNote').onclick = () => {
            if (foundNote) {
                this.openNote(foundNote.key);
            } else {
                this.openVocabularyWord(vocabWord || { word, translation: meaning, phonetic });
                const exInput = document.getElementById('snExample');
                const srcInput = document.getElementById('snSource');
                if (exInput && !exInput.value.trim()) exInput.value = sentence;
                if (srcInput && !srcInput.value.trim()) srcInput.value = a.title;
            }
        };
    },

    // 接收来自 Android 系统「分享」的英文生词或阅读段落
    receiveSharedText(rawText) {
        const text = String(rawText || '').trim();
        if (!text) return false;
        this.open();
        const words = text.split(/\s+/).filter(Boolean);
        if (!text.includes('\n') && words.length <= 4 && text.length <= 60) {
            this.capture(text, '', '', '系统分享', '');
            this.pane('notes');
            return true;
        }
        this.pane('article');
        const composer = document.getElementById('snArticleComposer');
        if (composer) composer.hidden = false;
        const titleInput = document.getElementById('snArticleTitle');
        const textInput = document.getElementById('snArticleText');
        if (titleInput && !titleInput.value.trim()) titleInput.value = `分享原文 · ${Utils.formatDateKey()}`;
        if (textInput) textInput.value = text;
        Utils.showNotification('已载入分享文本，点击「保存原文」即可点词采句', 'success');
        return true;
    },

    rememberSelection() {
        const selection = window.getSelection(), host = document.getElementById('snReading');
        if (!selection || !selection.rangeCount || selection.isCollapsed) return;
        const range = selection.getRangeAt(0);
        if (!host.contains(range.commonAncestorContainer)) return;
        const before = range.cloneRange();
        before.selectNodeContents(host);
        before.setEnd(range.startContainer, range.startOffset);
        const word = selection.toString().trim();
        this.selection = { word, start: before.toString().length, end: before.toString().length + selection.toString().length };
        const preview = document.getElementById('snSelectionPreview');
        if (preview && word) preview.textContent = `已选中：“${word.slice(0, 48)}”`;
    },

    pick() {
        const a = this.state.articles.find(a => a.id === document.getElementById('snArticleSelect').value), sel = this.selection;
        if (!a || !sel) {
            Utils.showNotification('请先保存原文，并在阅读区域选中单词', 'warning');
            return;
        }
        const before = a.text.slice(0, sel.start), after = a.text.slice(sel.end);
        const start = Math.max(before.lastIndexOf('.'), before.lastIndexOf('!'), before.lastIndexOf('?'), before.lastIndexOf('\n')) + 1;
        const boundary = after.search(/[.!?\n]/);
        const end = boundary < 0 ? a.text.length : sel.end + boundary + 1;
        const example = a.text.slice(start, end).trim();
        const quickMeaning = (document.getElementById('snPickMeaning')?.value || '').trim();
        if (this.capture(sel.word, quickMeaning, example, a.title, a.id)) {
            document.getElementById('snPickResult').textContent = `已采集 ${sel.word}，原句和来源一并保存。`;
            if (document.getElementById('snPickMeaning')) document.getElementById('snPickMeaning').value = '';
        }
    },

    questions() {
        return this.linkTargets().filter(item => item.kind === 'example').flatMap(item => {
            const note = this.state.notes[item.noteId];
            if (!note.word) return [];
            const escaped = note.word.replace(/[.*+?^{}()|[\]\\]/g, '\\$&');
            const regex = new RegExp('(?<![A-Za-z])' + escaped + '(?![A-Za-z])', 'gi');
            if (!regex.test(item.example)) return [];
            return [{
                answer: note.word,
                prompt: item.example.replace(regex, '______'),
                fullSentence: item.example,
                translation: item.translation || note.translation,
                source: note.source
            }];
        });
    },

    startQuiz() {
        this.quiz = this.questions();
        this.quizIndex = 0;
        this.correct = 0;
        this.question();
    },

    question() {
        const q = this.quiz?.[this.quizIndex];
        const feedback = document.getElementById('snFeedback');
        feedback.textContent = '';
        feedback.className = 'sn-quiz-feedback';
        document.getElementById('snAnswer').value = '';
        document.getElementById('snAnswerForm').hidden = !q;
        document.getElementById('snQuestion').textContent = q
            ? q.prompt
            : (this.quiz?.length ? `已完成，首次作答正确 ${this.correct} / ${this.quiz.length}` : '没有可生成的例句。先在单词笔记中写入包含该词的例句。');
        document.getElementById('snQuizCount').textContent = q ? `第 ${this.quizIndex + 1} / ${this.quiz.length} 题 · ${q.translation || ''}` : '';
        this.checked = false;
        if (q) document.getElementById('snAnswer').focus();
    },

    checkAnswer() {
        const q = this.quiz?.[this.quizIndex];
        if (!q) return;
        const good = document.getElementById('snAnswer').value.trim().toLowerCase() === q.answer.toLowerCase();
        if (!this.checked && good) this.correct++;
        this.checked = true;
        const feedback = document.getElementById('snFeedback');
        feedback.textContent = good ? '回答正确' : `正确答案：${q.answer}`;
        feedback.className = 'sn-quiz-feedback ' + (good ? 'is-good' : 'is-bad');
    },

    history() {
        const host = document.getElementById('snHistory');
        host.replaceChildren();
        this.state.history.forEach((h, i) => host.prepend(this.row(
            `${new Date(h.at).toLocaleString()} · ${h.label}`,
            [['恢复到操作前', () => this.restore(i)]]
        )));
        document.getElementById('snUndo').disabled = !this.state.history.length;
        if (!host.children.length) host.textContent = '暂时没有笔记修改记录。';
    },

    restore(index) {
        const item = this.state.history[index];
        if (!item) return;
        showConfirm(`恢复到“${item.label}”之前？仅恢复笔记、收集箱与文章。`).then(ok => {
            if (ok && this.commit('恢复历史 ' + item.label, () => {
                const d = JSON.parse(JSON.stringify(item.data));
                this.state.notes = d.notes || {};
                this.state.inbox = d.inbox || [];
                this.state.articles = d.articles || [];
                if (Array.isArray(d.sentences)) this.state.sentences = d.sentences;
            })) {
                document.getElementById('snDetail').hidden = true;
                this.editing = null;
                this.updateWorkspaceEmpty();
                this.history();
                this.renderInbox();
                this.renderNotes();
                this.articles();
                this.examples();
            }
        });
    },

    exportMarkdown() {
        const lines = ['# 我的学习笔记', '', `> 导出时间：${new Date().toLocaleString()}`, ''];
        const notes = Object.values(this.state.notes || {});
        if (notes.length) {
            lines.push('## 单词笔记', '');
            notes.forEach(n => {
                lines.push(`### ${n.word}${n.phonetic ? ` \`${n.phonetic}\`` : ''}`);
                if (n.translation) lines.push(`- **释义**：${n.translation}`);
                if (n.tags) lines.push(`- **标签**：${n.tags}`);
                if (n.example) lines.push(`- **例句**：${n.example}${n.exampleTranslation ? `（${n.exampleTranslation}）` : ''}`);
                (n.extraExamples || []).forEach(ex => {
                    lines.push(`- **扩展例句**：${ex.text}${ex.translation ? `（${ex.translation}）` : ''}`);
                });
                if (n.roots) lines.push(`- **词根词缀**：${n.roots}`);
                if (n.errorNotes) lines.push(`- **易错点**：${n.errorNotes}`);
                if (n.memo) lines.push('', n.memo);
                lines.push('');
            });
        }
        if ((this.state.articles || []).length) {
            lines.push('## 阅读原文', '');
            this.state.articles.forEach(a => {
                lines.push(`### ${a.title}`, '', a.text, '');
            });
        }
        const md = lines.join('\n');
        const filename = `学习笔记_${Utils.formatDateKey()}.md`;
        if (window.AndroidUI && typeof window.AndroidUI.saveBackup === 'function') {
            window.AndroidUI.saveBackup(filename, md);
            Utils.showNotification('正在导出 Markdown 笔记…', 'success');
        } else {
            Utils.downloadFile(filename, md, 'text/markdown');
            Utils.showNotification('已导出 Markdown 笔记', 'success');
        }
    },

    // ===== 旧数据迁移与词表按钮 =====
    _persistState() {
        try { localStorage.setItem(this.key, JSON.stringify(this.state)); }
        catch (e) { console.warn('[StudyNotes] 保存失败', e); }
    },

    _migrateWordNotes() {
        if (localStorage.getItem('wordNotesV1Migrated')) return;
        let count = 0;
        (AppState.wordList || []).forEach(w => {
            if (!w.notes) return;
            const n = w.notes;
            const hasContent = n.memMethod || n.roots || n.errorNotes
                || (n.tags && n.tags.length) || (n.examples && n.examples.length) || (n.confusable && n.confusable.length);
            if (!hasContent) { delete w.notes; delete w.notesUpdatedAt; return; }
            const dup = Object.values(this.state.notes)
                .find(sn => sn.word && w.word && sn.word.toLowerCase() === w.word.toLowerCase());
            if (dup) { delete w.notes; delete w.notesUpdatedAt; return; }
            const uid = `note:migration_${Date.now()}_${count}`;
            this.state.notes[uid] = {
                word: w.word,
                translation: w.translation || '',
                phonetic: w.phonetic || '',
                example: (n.examples && n.examples[0] && n.examples[0].en) || '',
                exampleTranslation: (n.examples && n.examples[0] && n.examples[0].cn) || '',
                memo: [n.memMethod, n.roots, n.errorNotes].filter(Boolean).join('\n\n'),
                tags: (n.tags || []).join(', '),
                extraExamples: (n.examples || []).map((ex, i) =>
                    ({ id: uid + '_ex' + i, text: ex.en || '', translation: ex.cn || '' })),
                related: (n.confusable || []).map(c => ({ word: c.word, type: c.type })),
                source: (n.examples && n.examples[0] && n.examples[0].source) || 'wordnotes-migration',
                updatedAt: w.notesUpdatedAt || new Date().toISOString()
            };
            delete w.notes;
            delete w.notesUpdatedAt;
            count++;
        });
        if (count > 0) {
            this._persistState();
            if (typeof Utils !== 'undefined' && Utils.saveToLocalStorage) Utils.saveToLocalStorage();
        }
        localStorage.setItem('wordNotesV1Migrated', '1');
    },

    _migrateFabInbox() {
        if (localStorage.getItem('fabInboxMigrated')) return;
        const raw = localStorage.getItem('wordLearnerInbox');
        if (!raw) { localStorage.setItem('fabInboxMigrated', '1'); return; }
        try {
            let moved = 0;
            JSON.parse(raw).forEach(item => {
                if (item.processed) return;
                const rawText = (item.raw || '').trim();
                if (!rawText) return;
                const spIdx = rawText.search(/[\s,，、]/);
                const word = spIdx > 0 ? rawText.slice(0, spIdx).trim() : rawText;
                const translation = spIdx > 0 ? rawText.slice(spIdx + 1).trim() : '';
                if (!word) return;
                const dup = this.state.inbox.some(x => x.word && x.word.toLowerCase() === word.toLowerCase());
                if (dup) return;
                this.state.inbox.push({
                    id: this.uid(), word, translation, example: '',
                    source: 'fab-migration', articleId: null,
                    createdAt: item.addedAt || new Date().toISOString()
                });
                moved++;
            });
            if (moved > 0) this._persistState();
            localStorage.removeItem('wordLearnerInbox');
        } catch (e) { console.warn('[StudyNotes] 旧收集箱迁移失败', e); }
        localStorage.setItem('fabInboxMigrated', '1');
    },

    _patchWordManager() {
        if (typeof WordManager === 'undefined') return;
        const origHtml = WordManager.renderWordItemHtml.bind(WordManager);
        WordManager.renderWordItemHtml = (word, index, ...args) => {
            let html = origHtml(word, index, ...args);
            const hasNote = !!this.findNoteForWord(word);
            const noteCls = hasNote ? 'word-action-btn notes-btn has-note' : 'word-action-btn notes-btn';
            html = html.replace(
                /<button class="word-action-btn delete-btn"/,
                `<button class="${noteCls}" title="${hasNote ? '查看/编辑已有笔记' : '记笔记'}">📝</button><button class="word-action-btn delete-btn"`
            );
            return html;
        };
        const origCreate = WordManager.createWordItem.bind(WordManager);
        WordManager.createWordItem = (word, index, ...args) => {
            const item = origCreate(word, index, ...args);
            const actionsDiv = item.querySelector('.word-actions');
            const deleteBtn = actionsDiv && actionsDiv.querySelector('.delete-btn');
            if (actionsDiv && deleteBtn) {
                const hasNote = !!this.findNoteForWord(word);
                const noteBtn = document.createElement('button');
                noteBtn.className = hasNote ? 'word-action-btn notes-btn has-note' : 'word-action-btn notes-btn';
                noteBtn.title = hasNote ? '查看/编辑已有笔记' : '记笔记';
                noteBtn.textContent = '📝';
                actionsDiv.insertBefore(noteBtn, deleteBtn);
            }
            return item;
        };
        const origClick = WordManager.handleVirtualListItemClick.bind(WordManager);
        WordManager.handleVirtualListItemClick = (word, index, e) => {
            if (e.target.closest('.notes-btn')) {
                WordManager._ensureIndexMap();
                const realIndex = WordManager._indexMap[word.word + '|' + word.translation] ?? index;
                const w = AppState.wordList[realIndex];
                if (w) { this.open(); this.openVocabularyWord(w); }
                return;
            }
            origClick(word, index, e);
        };
        const container = (typeof DOM !== 'undefined') && DOM.wordListContainer;
        if (container) {
            container.addEventListener('click', e => {
                const btn = e.target.closest('.notes-btn');
                if (!btn) return;
                e.stopPropagation();
                const item = btn.closest('.word-item');
                if (!item) return;
                const idx = parseInt(item.dataset.index);
                const w = AppState.wordList[idx];
                if (w) { this.open(); this.openVocabularyWord(w); }
            });
        }
    }
};
document.addEventListener('DOMContentLoaded', () => StudyNotes.init());
