// 笔记工作室：原文采词、收集箱、详情、例句练习与可恢复的历史。
const StudyNotes = {
    key:'wordLearnerStudyNotesV1', state:{notes:{},inbox:[],articles:[],history:[]}, editing:null,
    init() {
        try {this.state={...this.state,...JSON.parse(localStorage.getItem(this.key)||'{}')};}catch(e){}
        const page = document.createElement('section');
        page.id = 'studyNotes';
        page.className = 'study-notes';
        page.hidden = true;
        page.setAttribute('aria-labelledby', 'snTitle');
        page.innerHTML=`<header><h2 id="snTitle">学习笔记</h2><button id="snClose" class="btn btn-secondary" type="button">返回学习台</button></header>
        <div class="sn-toolbar"><button class="sn-tool-btn" id="contextReaderEntryBtn" type="button">📖 阅读原文</button><button class="sn-tool-btn" id="clozePracticeEntryBtn" type="button">⚡ 挖空练习</button></div>
        <nav class="sn-nav" aria-label="学习笔记导航">
            <button type="button" data-pane="notes">单词笔记</button>
            <button type="button" data-pane="article">原文</button>
            <button type="button" data-pane="example">例句</button>
            <button type="button" data-pane="quiz">例句练习</button>
        </nav>
        <div class="sn-content">
        <section data-section="inbox"><form id="snCapture"><label>单词 / 短语<input id="snQuickWord" required maxlength="160"></label><label>翻译（可以稍后补）<input id="snQuickMeaning" maxlength="2000"></label><button class="btn btn-primary">存入收集箱</button></form>
        <details class="sn-utility"><summary>批量收集</summary><form id="snBulkCapture"><label>每行一个词或短语，可用制表符分隔释义<textarea id="snBulkWords" rows="4" maxlength="24000" required></textarea></label><button class="btn btn-secondary">批量加入</button></form></details>
        <label>收集日期<input id="snDate" type="date"></label><button id="snAllDates">全部日期</button><div id="snInbox"></div></section>
        <section data-section="article" hidden><h3>保存阅读原文</h3><label>标题 / 来源<input id="snArticleTitle" maxlength="300" placeholder="文章标题、书名或网址"></label><label>原文<textarea id="snArticleText" rows="7" maxlength="100000" placeholder="粘贴英文文章，保存后选中单词或短语"></textarea></label><button id="snArticleSave" class="btn btn-primary">保存原文</button><select id="snArticleSelect" aria-label="已保存原文"></select><article id="snReading" tabindex="0"></article><p>在上方原文中选中词或短语，然后点击采集。手机也可长按选择后采集。</p><button id="snPick" class="btn btn-primary">采集选中词与原句</button><p id="snPickResult" aria-live="polite"></p><div id="snArticleBacklinks"></div></section>
        <section data-section="notes" hidden><button id="snNewNote" type="button" class="btn btn-primary">新建笔记</button><label>查找笔记<input id="snFind" type="search" placeholder="单词、翻译、笔记内容"></label><div id="snNoteList"></div><form id="snDetail" hidden><h3 id="snDetailTitle">单词详情</h3><label>单词<input id="snWord" required maxlength="160"></label><label>翻译<input id="snMeaning" maxlength="2000"></label><label>音标（选填）<input id="snPhonetic" maxlength="180"></label><label>例句 / 原句<textarea id="snExample" rows="3" maxlength="6000"></textarea></label><label>来源<input id="snSource" maxlength="600"></label><label>我的理解与记忆方法<textarea id="snMemo" rows="4" maxlength="12000"></textarea></label><fieldset class="sn-links"><legend>原文与例句链接</legend>
        <p>在记忆笔记中输入 [[原文:文章标题]] 或 [[例句:单词]]，也可直接选择。</p>
        <div class="sn-link-picker"><select id="snLinkTarget" aria-label="选择要链接的原文或例句"></select><button id="snAddLink" type="button" class="btn btn-secondary">添加链接</button></div>
        <div id="snLinkedItems"></div><div id="snMemoPreview" class="sn-memo-preview" hidden></div></fieldset>
        <details class="sn-utility"><summary>更多例句与词语关联</summary>
            <label>词根词缀<textarea id="snRoots" rows="2" maxlength="2000"></textarea></label>
            <label>易错点<textarea id="snErrors" rows="2" maxlength="2000"></textarea></label>
            <div id="snExtraExamples"></div><button id="snAddExample" type="button" class="btn btn-secondary">添加例句</button>
            <label>关联词<div class="sn-link-picker"><input id="snRelatedWord" maxlength="160" placeholder="输入要关联的英文词"><select id="snRelatedType" aria-label="关联类型"><option>易混</option><option>同义</option><option>反义</option><option>派生词</option><option>相关</option></select></div></label>
            <button id="snAddRelated" type="button" class="btn btn-secondary">添加关联词</button><div id="snRelatedList"></div>
        </details>
        <label>词根、易混点与标签<input id="snTags" maxlength="1000" placeholder="例如：易混 affect/effect，阅读 DAY 1"></label><label>整理到词组<select id="snDestination"></select></label><button type="submit" class="btn btn-primary">保存笔记</button><button id="snFile" type="button" class="btn btn-secondary">保存并加入词组</button></form></section>
        <section data-section="example" hidden>
            <label>已保存例句<select id="snExampleSelect"></select></label>
            <blockquote id="snExampleReading"></blockquote>
            <button id="snExampleNote" type="button" class="btn btn-secondary" hidden>打开例句笔记</button>
            <div id="snExampleBacklinks"></div>
        </section>
        <section data-section="quiz" hidden><h3>用自己记下的例句练习</h3><p>从例句中挖去对应单词，无须联网。只有包含完整词或短语的例句才会生成题目。</p><button id="snStartQuiz" class="btn btn-primary">生成 / 重新开始</button><p id="snQuizCount"></p><div id="snQuestion"></div><form id="snAnswerForm" hidden><label>填入缺少的单词<input id="snAnswer" autocomplete="off" required></label><button class="btn btn-primary">检查答案</button><button id="snNext" type="button" class="btn btn-secondary">下一题</button></form><p id="snFeedback" aria-live="polite"></p></section>
        <section data-section="history"><p>可恢复最近 20 次笔记、原文和收集箱操作。</p><button id="snUndo" class="btn btn-secondary">撤销上一次笔记操作</button><div id="snHistory"></div></section>
        </div>`;
        this.page = page;
        this.dashboard = document.querySelector('.content-wrapper');
        this.dashboard.after(page);
        document.getElementById('studyInboxPanel').append(page.querySelector('[data-section="inbox"]'));
        document.getElementById('studyHistoryPanel').append(page.querySelector('[data-section="history"]'));
        document.getElementById('openStudyNotesBtn').onclick = () => switchTab('study-notes');
        document.getElementById('snClose').onclick = () => this.close();
        page.querySelectorAll('[data-pane]').forEach(button => {
            button.onclick = () => this.pane(button.dataset.pane);
        });
        document.getElementById('studyInboxPanel').addEventListener('toggle', event => {
            if (event.currentTarget.open) this.renderInbox();
        });
        document.getElementById('studyHistoryPanel').addEventListener('toggle', event => {
            if (event.currentTarget.open) this.history();
        });
        document.getElementById('snNewNote').onclick = () => {
            this.editing = {kind: 'new', id: this.uid()};
            this.detail({});
        };
        document.getElementById('snExampleSelect').onchange = event => this.readExample(event.target.value);
        document.getElementById('snAddLink').onclick = () => this.addLink();
        document.getElementById('snMemo').oninput = () => this.renderLinks(false);
        document.getElementById('snCapture').onsubmit=e=>{e.preventDefault();if(this.capture(document.getElementById('snQuickWord').value,document.getElementById('snQuickMeaning').value))e.target.reset();};
        document.getElementById('snBulkCapture').onsubmit = event => {
            event.preventDefault();
            if (this.captureBatch(document.getElementById('snBulkWords').value)) event.target.reset();
        };
        document.getElementById('snAddExample').onclick = () => this.addExample();
        document.getElementById('snAddRelated').onclick = () => this.addRelated();
        document.getElementById('snDate').value=Utils.formatDateKey();document.getElementById('snDate').onchange=()=>this.renderInbox();document.getElementById('snAllDates').onclick=()=>{document.getElementById('snDate').value='';this.renderInbox();};
        document.getElementById('snArticleSave').onclick=()=>this.saveArticle();document.getElementById('snArticleSelect').onchange=()=>this.readArticle();
        document.getElementById('snPick').onpointerdown=()=>this.rememberSelection();document.getElementById('snPick').onclick=()=>this.pick();
        document.addEventListener('selectionchange',()=>{if(!page.hidden && this.activePane === 'article')this.rememberSelection();});
        document.getElementById('snFind').oninput=()=>this.renderNotes();
        document.getElementById('snDetail').onsubmit=e=>{e.preventDefault();this.saveNote(false);};document.getElementById('snFile').onclick=()=>{if(document.getElementById('snDetail').reportValidity())this.saveNote(true);};
        document.getElementById('snStartQuiz').onclick=()=>this.startQuiz();document.getElementById('snAnswerForm').onsubmit=e=>{e.preventDefault();this.checkAnswer();};document.getElementById('snNext').onclick=()=>{this.quizIndex++;this.question();};
        document.getElementById('snUndo').onclick=()=>{if(this.state.history.length)this.restore(this.state.history.length-1);};
        this._migrateWordNotes();
        this._migrateFabInbox();
        this._patchWordManager();
    },
    snapshot(){return JSON.parse(JSON.stringify({notes:this.state.notes,inbox:this.state.inbox,articles:this.state.articles}));},
    commit(label,change) {
        const old=JSON.stringify(this.state),snapshot=this.snapshot();
        this.state.history.push({label,at:new Date().toISOString(),data:snapshot});this.state.history=this.state.history.slice(-20);
        change();
        try{localStorage.setItem(this.key,JSON.stringify(this.state));return true;}catch(e){this.state=JSON.parse(old);Utils.showNotification('笔记保存失败，存储空间不足；本次修改未保存','error');return false;}
    },
    open() {
        if (!this.page.hidden) return;
        this.returnTab = switchTab.current || 'input';
        this.returnFocus = document.activeElement;
        this.dashboard.hidden = true;
        this.page.hidden = false;
        document.getElementById('openStudyNotesBtn').setAttribute('aria-expanded', 'true');
        ResponsiveLayout.selectTab('study-notes');
        this.pane(this.activePane || 'notes');
        window.scrollTo({top: 0, behavior: 'instant'});
        document.getElementById('snClose').focus({preventScroll: true});
    },
    hide() {
        this.page.hidden = true;
        this.dashboard.hidden = false;
        document.getElementById('openStudyNotesBtn').setAttribute('aria-expanded', 'false');
    },
    close() {
        switchTab(this.returnTab || 'input');
        this.returnFocus?.focus({preventScroll: true});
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
            if (this.editing) this.renderLinks();
        }
        if (name === 'article') this.articles();
        if (name === 'example') this.examples();
    },
    uid(){return `${Date.now()}_${Math.random().toString(36).slice(2,9)}`;},
    capture(word,translation='',example='',source='',articleId=''){
        word=word.trim();if(!word||word.length>160){Utils.showNotification('请选择不超过160字的单词或短语','warning');return;}
        const item={id:this.uid(),word,translation:translation.trim(),example,source,articleId,createdAt:new Date().toISOString()};
        if (!this.commit('采集 ' + word, () => this.state.inbox.unshift(item))) return;
        this.renderInbox();
        Utils.showNotification('已放入收集箱', 'success');
        return item;
    },
    captureBatch(text) {
        const entries = text.split(/\r?\n/).map(line => {
            const [word, ...translation] = line.split('\t');
            return {word: word.trim(), translation: translation.join(' ').trim()};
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
            items.push({...entry, id: this.uid(), createdAt: new Date().toISOString()});
        }
        if (!items.length) {
            Utils.showNotification('这些词已经在收集箱里', 'info');
            return false;
        }
        const saved = this.commit('批量收集 ' + items.length + ' 词', () => this.state.inbox.unshift(...items));
        if (saved) this.renderInbox();
        return saved;
    },
    row(text,actions){const row=document.createElement('div');row.className='sn-row';const title=document.createElement('span');title.textContent=text;row.append(title);actions.forEach(([label,fn])=>{const b=document.createElement('button');b.type='button';b.className='btn btn-secondary btn-small';b.textContent=label;b.onclick=fn;row.append(b);});return row;},
    renderInbox(){const host=document.getElementById('snInbox'),date=document.getElementById('snDate').value;host.replaceChildren();const items=this.state.inbox.filter(x=>!date||Utils.formatDateKey(x.createdAt)===date);items.forEach(item=>host.append(this.row(`${item.word} — ${item.translation||'待补释义'} · ${new Date(item.createdAt).toLocaleDateString()}`,[['整理笔记',()=>{this.open();this.openInboxItem(item);}],['删除',()=>{if(this.commit('删除收集 '+item.word,()=>this.state.inbox=this.state.inbox.filter(x=>x.id!==item.id)))this.renderInbox();}]])));if(!items.length)host.textContent='这一天还没有收集词条。可以直接速记，或从原文选词。';},
    openInboxItem(item) {
        this.pane('notes');
        const existing = Object.entries(this.state.notes).find(([, note]) => note.inboxId === item.id);
        if (existing) {
            this.openNote(existing[0]);
            return;
        }
        this.editing = {kind: 'inbox', id: item.id};
        this.detail(item);
    },
    openNote(key) {
        const note = this.state.notes[key];
        if (!note) return;
        this.pane('notes');
        this.editing = {kind: 'note', key};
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
        this.editing = {kind: 'new', key, id: this.uid()};
        this.detail(word);
    },
    renderNotes() {
        const host = document.getElementById('snNoteList');
        const query = document.getElementById('snFind').value.trim().toLowerCase();
        host.replaceChildren();
        for (const [key, note] of Object.entries(this.state.notes)) {
            if (query && !JSON.stringify(note).toLowerCase().includes(query)) continue;
            host.append(this.row(note.translation ? note.word + ' — ' + note.translation : note.word,
                [['打开', () => this.openNote(key)], ['删除笔记', () => this.deleteNote(key)]]));
        }
        if (!host.children.length) host.textContent = query ? '没有匹配的笔记。' : '还没有笔记。';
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
        } else if (!document.getElementById('snDetail').hidden) {
            this.renderLinks();
        }
        this.renderNotes();
        this.articles();
        this.examples();
        this.history();
        document.getElementById('snNewNote').focus({preventScroll: true});
        Utils.showNotification('已删除笔记，可在历史记录中撤销', 'success');
    },
    detail(note) {
        document.getElementById('snDetail').hidden = false;
        const fields = {Word: 'word', Meaning: 'translation', Phonetic: 'phonetic',
            Example: 'example', Source: 'source', Memo: 'memo', Tags: 'tags', Roots: 'roots', Errors: 'errorNotes'};
        for (const [id, key] of Object.entries(fields)) document.getElementById('sn' + id).value = note[key] || '';
        const select = document.getElementById('snDestination');
        select.replaceChildren(new Option('选择已有词组', ''));
        AppState.groups.forEach(group => select.add(new Option(group.name, String(group.id))));
        this.links = this.noteLinks(note);
        this.renderLinks();
        this.related = (note.related || []).map(item => ({...item}));
        this.renderRelated();
        document.getElementById('snExtraExamples').replaceChildren();
        for (const example of note.extraExamples || []) this.addExample(example);
        document.getElementById('snWord').focus();
    },
    addExample(example = {id: this.uid(), text: '', translation: ''}) {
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
            label.append(input);
            return label;
        };
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'btn btn-secondary btn-small';
        remove.textContent = '移除例句';
        remove.onclick = () => row.remove();
        row.append(makeField('英文例句', example.text, 'sn-example-text'),
            makeField('例句翻译（选填）', example.translation, 'sn-example-translation'), remove);
        document.getElementById('snExtraExamples').append(row);
    },
    addRelated() {
        const input = document.getElementById('snRelatedWord');
        const word = input.value.trim();
        const type = document.getElementById('snRelatedType').value;
        if (!word || this.related.some(item => item.word.toLowerCase() === word.toLowerCase() && item.type === type)) return;
        this.related.push({word, type});
        input.value = '';
        this.renderRelated();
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
            }]);
            host.append(this.row(item.type + ' · ' + item.word, actions));
        }
    },
    saveNote(file) {
        const edit = this.editing;
        if (!edit) return;
        const note = {updatedAt: new Date().toISOString(), links: this.links.map(link => ({...link}))};
        const fields = {Word: 'word', Meaning: 'translation', Phonetic: 'phonetic',
            Example: 'example', Source: 'source', Memo: 'memo', Tags: 'tags', Roots: 'roots', Errors: 'errorNotes'};
        for (const [id, field] of Object.entries(fields)) note[field] = document.getElementById('sn' + id).value.trim();
        if (!note.word) return;
        note.extraExamples = [...document.querySelectorAll('#snExtraExamples .sn-extra-example')].map(row => ({
            id: row.dataset.id, text: row.querySelector('.sn-example-text').value.trim(),
            translation: row.querySelector('.sn-example-translation').value.trim()
        })).filter(example => example.text);
        note.related = this.related.map(item => ({...item}));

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

        this.editing = {kind: 'note', key};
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
            return [{kind: 'example', id, noteId: id, title: note.word, example: note.example}, ...additional];
        });
        return [...articles, ...examples];
    },
    noteLinks(note) {
        if (Array.isArray(note.links)) return note.links.map(link => ({...link}));
        const matches = this.state.articles.filter(article =>
            note.articleId ? article.id === note.articleId : article.title === note.source);
        return matches.length === 1 ? [{kind: 'article', id: matches[0].id}] : [];
    },
    typedLinks(memo, targets) {
        const results = [];
        for (const match of (memo || '').matchAll(/\[\[([^\[\]\r\n]+)\]\]/g)) {
            const name = match[1].trim();
            const [, prefix, title] = /^(原文|例句)\s*[:：]\s*(.+)$/.exec(name) || ['', '', name];
            const kind = {原文: 'article', 例句: 'example'}[prefix];
            const available = targets.filter(target =>
                (!kind || target.kind === kind) && target.title.trim().toLowerCase() === title.trim().toLowerCase());
            const oneNote = kind === 'example' && available.length > 0 &&
                available.every(target => target.noteId === available[0].noteId);
            results.push({name, start: match.index, text: match[0],
                target: available.length === 1 || oneNote ? available[0] : null,
                ambiguous: available.length > 1 && !oneNote});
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
    linkKey(link) {
        return link.kind + ':' + link.id;
    },
    linkLabel(target) {
        return (target.kind === 'article' ? '原文 · ' : '例句 · ') + target.title;
    },
    addLink() {
        const selected = document.getElementById('snLinkTarget').value;
        if (!selected || this.links.some(link => this.linkKey(link) === selected)) return;
        const target = this.linkTargets().find(item => this.linkKey(item) === selected);
        if (!target) return;
        this.links.push({kind: target.kind, id: target.id});
        this.renderLinks();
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
        select.replaceChildren(new Option('选择一条例句', ''));
        for (const item of this.linkTargets().filter(target => target.kind === 'example')) {
            select.add(new Option(item.title + ' · ' + item.example.trim().slice(0, 48), item.id));
        }
        select.value = previous;
        if (select.selectedIndex < 0) select.selectedIndex = 0;
        this.readExample(select.value);
    },
    readExample(id) {
        const target = this.linkTargets().find(item => item.kind === 'example' && item.id === id);
        const example = [target?.example, target?.translation].filter(Boolean).join('\n');
        document.getElementById('snExampleReading').textContent = example || '从上方选择例句。';
        const open = document.getElementById('snExampleNote');
        open.hidden = !target;
        open.onclick = target ? () => this.openNote(target.noteId) : null;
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
    articles(){const select=document.getElementById('snArticleSelect'),id=select.value;select.replaceChildren(new Option('选择已保存文章',''));this.state.articles.forEach(a=>select.add(new Option(a.title,a.id)));select.value=id;this.readArticle();},
    saveArticle(){const title=document.getElementById('snArticleTitle').value.trim()||'未命名阅读',text=document.getElementById('snArticleText').value.trim();if(!text)return;const a={id:this.uid(),title,text};if(this.commit('保存原文 '+title,()=>this.state.articles.push(a))){this.articles();document.getElementById('snArticleSelect').value=a.id;this.readArticle();}},
    readArticle(){const a=this.state.articles.find(a=>a.id===document.getElementById('snArticleSelect').value);document.getElementById('snReading').textContent=a?.text||'';this.selection=null;this.renderBacklinks('snArticleBacklinks', 'article', a?.id);},
    rememberSelection(){const selection=window.getSelection(),host=document.getElementById('snReading');if(!selection||!selection.rangeCount||selection.isCollapsed)return;const range=selection.getRangeAt(0);if(!host.contains(range.commonAncestorContainer))return;const before=range.cloneRange();before.selectNodeContents(host);before.setEnd(range.startContainer,range.startOffset);this.selection={word:selection.toString().trim(),start:before.toString().length,end:before.toString().length+selection.toString().length};},
    pick(){const a=this.state.articles.find(a=>a.id===document.getElementById('snArticleSelect').value),sel=this.selection;if(!a||!sel){Utils.showNotification('请先保存原文，并在阅读区域选中单词','warning');return;}const before=a.text.slice(0,sel.start),after=a.text.slice(sel.end);const start=Math.max(before.lastIndexOf('.'),before.lastIndexOf('!'),before.lastIndexOf('?'),before.lastIndexOf('\n'))+1;const boundary=after.search(/[.!?\n]/);const end=boundary<0?a.text.length:sel.end+boundary+1;const example=a.text.slice(start,end).trim();if(this.capture(sel.word,'',example,a.title,a.id))document.getElementById('snPickResult').textContent=`已采集 ${sel.word}，原句和来源一并保存。`;},
    questions() {
        return this.linkTargets().filter(item => item.kind === 'example').flatMap(item => {
            const note = this.state.notes[item.noteId];
            if (!note.word) return [];
            const escaped = note.word.replace(/[.*+?^{}()|[\]\\]/g, '\\$&');
            const regex = new RegExp('(?<![A-Za-z])' + escaped + '(?![A-Za-z])', 'gi');
            if (!regex.test(item.example)) return [];
            return [{answer: note.word, prompt: item.example.replace(regex, '______'),
                translation: item.translation || note.translation, source: note.source}];
        });
    },
    startQuiz(){this.quiz=this.questions();this.quizIndex=0;this.correct=0;this.question();},
    question(){const q=this.quiz?.[this.quizIndex];document.getElementById('snFeedback').textContent='';document.getElementById('snAnswer').value='';document.getElementById('snAnswerForm').hidden=!q;document.getElementById('snQuestion').textContent=q?q.prompt:(this.quiz?.length?`已完成，首次作答正确 ${this.correct} / ${this.quiz.length}`:'没有可生成的例句。先在单词笔记中写入包含该词的例句。');document.getElementById('snQuizCount').textContent=q?`第 ${this.quizIndex+1} / ${this.quiz.length} 题 · ${q.translation||''}`:'';this.checked=false;if(q)document.getElementById('snAnswer').focus();},
    checkAnswer(){const q=this.quiz?.[this.quizIndex];if(!q)return;const good=document.getElementById('snAnswer').value.trim().toLowerCase()===q.answer.toLowerCase();if(!this.checked&&good)this.correct++;this.checked=true;document.getElementById('snFeedback').textContent=good?'回答正确':`正确答案：${q.answer}`;},
    history(){const host=document.getElementById('snHistory');host.replaceChildren();this.state.history.forEach((h,i)=>host.prepend(this.row(`${new Date(h.at).toLocaleString()} · ${h.label}`,[['恢复到操作前',()=>this.restore(i)]])));document.getElementById('snUndo').disabled=!this.state.history.length;if(!host.children.length)host.textContent='暂时没有笔记修改记录。';},
    restore(index){const item=this.state.history[index];if(!item)return;showConfirm(`恢复到“${item.label}”之前？仅恢复笔记、收集箱与文章。`).then(ok=>{if(ok&&this.commit('恢复历史 '+item.label,()=>{const d=JSON.parse(JSON.stringify(item.data));this.state.notes=d.notes;this.state.inbox=d.inbox;this.state.articles=d.articles;})){document.getElementById('snDetail').hidden=true;this.editing=null;this.history();this.renderInbox();this.renderNotes();this.articles();this.examples();}});},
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
            console.log(`[StudyNotes] 已迁移 ${count} 条旧单词笔记`);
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
            if (moved > 0) {
                this._persistState();
                console.log(`[StudyNotes] 已迁移 ${moved} 条旧收集箱词条`);
            }
            localStorage.removeItem('wordLearnerInbox');
        } catch (e) { console.warn('[StudyNotes] 旧收集箱迁移失败', e); }
        localStorage.setItem('fabInboxMigrated', '1');
    },
    _patchWordManager() {
        if (typeof WordManager === 'undefined') return;
        // 虚拟列表：在删除按钮前注入 📝
        const origHtml = WordManager.renderWordItemHtml.bind(WordManager);
        WordManager.renderWordItemHtml = (word, index, ...args) => {
            let html = origHtml(word, index, ...args);
            html = html.replace(
                /<button class="word-action-btn delete-btn"/,
                '<button class="word-action-btn notes-btn" title="编辑笔记">📝</button><button class="word-action-btn delete-btn"'
            );
            return html;
        };
        // 普通列表：DOM 节点路径注入
        const origCreate = WordManager.createWordItem.bind(WordManager);
        WordManager.createWordItem = (word, index, ...args) => {
            const item = origCreate(word, index, ...args);
            const actionsDiv = item.querySelector('.word-actions');
            const deleteBtn = actionsDiv && actionsDiv.querySelector('.delete-btn');
            if (actionsDiv && deleteBtn) {
                const noteBtn = document.createElement('button');
                noteBtn.className = 'word-action-btn notes-btn';
                noteBtn.title = '编辑笔记';
                noteBtn.textContent = '📝';
                actionsDiv.insertBefore(noteBtn, deleteBtn);
            }
            return item;
        };
        // 虚拟列表点击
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
        // 普通列表事件委托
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
    },
};
document.addEventListener('DOMContentLoaded',()=>StudyNotes.init());
