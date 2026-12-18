// 组内速记与双向关联：复用原有词条、分组和持久化结构。
const Notebook = {
    init() {
        const host = document.createElement('section');
        host.className = 'notebook';
        host.innerHTML = `<details open><summary>单词笔记 · 快速添加</summary>
            <form id="noteWordForm" class="note-form">
                <label>单词 / 短语<input id="noteWord" required maxlength="160" autocomplete="off" placeholder="例如 take care of"></label>
                <label>翻译<input id="noteTranslation" required maxlength="2000" placeholder="照顾；照料"></label>
                <label>音标（选填）<input id="notePhonetic" maxlength="180" placeholder="/…/" autocomplete="off"></label>
                <button class="btn btn-primary" type="submit">添加到本组</button>
            </form><small>添加后保持打开，可连续记词；列表中可再次编辑。</small></details>
            <details><summary>关联词组与双向链接</summary>
                <div class="note-links-form"><select id="noteLinkTarget" aria-label="选择关联词组"></select><button class="btn btn-secondary btn-small" id="noteLinkAdd" type="button">关联</button></div>
                <div id="noteLinks"></div><small>关联只建立导航，不复制单词。每个关联都会出现在双方词组中。</small>
            </details>`;
        document.getElementById('groupWorkspaceBody').prepend(host);
        document.getElementById('noteWordForm').addEventListener('submit', e => {e.preventDefault(); this.addWord();});
        document.getElementById('noteLinkAdd').addEventListener('click', () => this.link());
        const original = GroupManager.viewGroupDetails;
        GroupManager.viewGroupDetails = function(id) { original.call(this, Number(id)); Notebook.render(); };
    },
    current() { return AppState.groups.find(g => String(g.id) === String(AppState.managingGroupId)); },
    addWord() {
        const group = this.current(); if (!group) return;
        const word = document.getElementById('noteWord').value.trim();
        const translation = document.getElementById('noteTranslation').value.trim();
        const phonetic = document.getElementById('notePhonetic').value.trim();
        if (!word || !translation) return;
        if (group.wordIndexes.some(i => AppState.wordList[i]?.word.toLowerCase() === word.toLowerCase() && AppState.wordList[i]?.translation === translation)) {
            Utils.showNotification('本组已经有这个单词和释义', 'warning'); return;
        }
        const id = Math.max(Number(AppState.currentWordId) || 1, ...AppState.wordList.map(w => (Number(w.id) || 0) + 1));
        group.wordIndexes.push(AppState.wordList.length);
        AppState.wordList.push({id, word, translation, phonetic, source:'notebook', selected:true, learned:false, reviewCount:0, addedAt:new Date().toISOString()});
        AppState.currentWordId = id + 1; group.updatedAt = new Date().toISOString();
        WordManager._markIndexMapDirty();
        Utils.saveToLocalStorage(); WordManager.renderWordList();
        GroupManager.updateGroupSelections(); GroupManager.renderGroupsList();
        GroupManager.viewGroupDetails(group.id);
        // 已分小组的词表也显示整组列表，避免新词被小分组卡片遮住。
        if (DOM.smallGroupsCardGrid) DOM.smallGroupsCardGrid.style.display='none';
        if (DOM.groupWordsList) DOM.groupWordsList.style.display='block';
        GroupManager.renderGroupWordsList(group);
        document.getElementById('noteWordForm').reset(); document.getElementById('noteWord').focus();
        updateStatistics(); updatePracticeCountMax();
        Utils.showNotification('已加入当前词组', 'success');
    },
    link() {
        const group = this.current(), target = document.getElementById('noteLinkTarget').value;
        if (!group || !target || String(group.id) === target) return;
        const other = AppState.groups.find(g => String(g.id) === target); if (!other) return;
        group.linkedGroupIds = [...new Set([...(group.linkedGroupIds || []), other.id])];
        other.linkedGroupIds = [...new Set([...(other.linkedGroupIds || []), group.id])];
        Utils.saveToLocalStorage(); this.render();
    },
    render() {
        const group = this.current(); if (!group) return;
        const quickDetails = document.querySelector('.notebook details');
        if (quickDetails) {
            // 手机端打开大型词组时默认折叠快速添加表单，优先展示词汇列表与小分组；空组/小组保持展开方便速记
            quickDetails.open = !(window.innerWidth <= 700 && group.wordIndexes.length >= 10);
        }
        const select = document.getElementById('noteLinkTarget'); select.replaceChildren();
        const empty = new Option('选择要关联的词组', ''); select.append(empty);
        AppState.groups.filter(g => g !== group).forEach(g => select.add(new Option(g.name, String(g.id))));
        const links = document.getElementById('noteLinks'); links.replaceChildren();
        const related = AppState.groups.filter(g => g !== group && ((group.linkedGroupIds || []).map(String).includes(String(g.id)) || (g.linkedGroupIds || []).map(String).includes(String(group.id))));
        related.forEach(g => {
            const row = document.createElement('div'); row.className = 'note-link-row';
            const btn = document.createElement('button'); btn.type='button'; btn.className='btn btn-secondary btn-small'; btn.textContent=`↗ ${g.name} (${g.wordIndexes.length}词)`;
            btn.onclick=()=>GroupManager.viewGroupDetails(g.id);
            const remove = document.createElement('button'); remove.type='button'; remove.textContent='解除关联'; remove.className='btn btn-secondary btn-small';
            remove.onclick=()=>{ group.linkedGroupIds=(group.linkedGroupIds||[]).filter(id=>String(id)!==String(g.id)); g.linkedGroupIds=(g.linkedGroupIds||[]).filter(id=>String(id)!==String(group.id)); Utils.saveToLocalStorage(); this.render(); };
            row.append(btn,remove); links.append(row);
        });
        if (!related.length) links.textContent='暂无关联，可将主题相近的词组连接起来。';
    }
};
document.addEventListener('DOMContentLoaded', () => Notebook.init());
