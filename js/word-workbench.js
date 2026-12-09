// 大词表工作台：分页表格、跨页选择、手动小分组与 PDF DAY 分组。
const WordWorkbench = {
    page: 1, pageSize: 100, selected: new Set(), sourceId: '', sortKey: '', descending: false,
    init() {
        const modal = document.createElement('div'); modal.id='wordWorkbench'; modal.className='word-workbench'; modal.hidden=true;
        modal.setAttribute('role','dialog'); modal.setAttribute('aria-modal','true'); modal.setAttribute('aria-labelledby','workbenchTitle');
        modal.innerHTML=`<div class="wb-heading"><div><h2 id="workbenchTitle">单词表格</h2><small>筛选与搜索作用于整个词表；勾选可跨页保留。</small></div><button id="wbClose" class="btn btn-secondary" type="button">关闭表格 ×</button></div>
        <div class="wb-tools"><label>词表<select id="wbSource"></select></label><label>搜索<input id="wbSearch" type="search" placeholder="英文、中文或音标"></label>
        <label>掌握状态<select id="wbMastery"><option value="all">全部</option><option value="learned">已掌握</option><option value="unlearned">未掌握</option><option value="reviewed">已练习</option><option value="unreviewed">未练习</option></select></label>
        <label>分组状态<select id="wbMembership"><option value="all">全部</option><option value="grouped">已分小组</option><option value="ungrouped">未分小组</option></select></label>
        <label>查看小组<select id="wbViewGroup"><option value="">整个词表</option></select></label></div>
        <div id="wbSubgroupTools" class="wb-subgroups"><label>小组名称<input id="wbGroupName" maxlength="80" placeholder="如：易混词"></label><button id="wbCreate" class="btn btn-primary btn-small">新建空小组</button>
        <label>操作的小组<select id="wbTarget"></select></label><button id="wbRename" class="btn btn-secondary btn-small">重命名</button><button id="wbAdd" class="btn btn-primary btn-small">将勾选词加入</button><button id="wbRemove" class="btn btn-secondary btn-small">将勾选词移出</button></div>
        <div class="wb-selection"><span id="wbSummary" aria-live="polite"></span><button id="wbSelectFiltered" class="btn btn-secondary btn-small">选中全部筛选结果</button><button id="wbClearSelection" class="btn btn-secondary btn-small">清空勾选</button></div>
        <form id="wbEditor" class="wb-editor" hidden><strong>编辑单词</strong><label>单词<input id="wbEditWord" required maxlength="160"></label><label>翻译<input id="wbEditTranslation" required maxlength="2000"></label><label>音标<input id="wbEditPhonetic" maxlength="180"></label><button class="btn btn-primary btn-small">保存编辑</button><button id="wbEditCancel" type="button" class="btn btn-secondary btn-small">取消</button></form>
        <div class="wb-table-scroll" tabindex="0" aria-label="可横向和纵向滚动的单词表"><table class="wb-table"><thead><tr><th><input id="wbPageSelect" type="checkbox" aria-label="勾选本页"></th><th>序号</th><th><button data-sort="word">单词 ⇅</button></th><th>音标</th><th>翻译</th><th><button data-sort="learned">掌握状态 ⇅</button></th><th>所在小分组</th><th>操作</th></tr></thead><tbody id="wbRows"></tbody></table></div>
        <div class="wb-footer"><button id="wbPrev" class="btn btn-secondary btn-small">上一页</button><span id="wbPages"></span><button id="wbNext" class="btn btn-secondary btn-small">下一页</button><label>每页<select id="wbPageSize"><option>50</option><option selected>100</option><option>200</option></select></label><label>跳至<input id="wbJump" type="number" min="1" value="1" aria-label="跳转页码"></label><button id="wbGo" class="btn btn-secondary btn-small">跳转</button></div>`;
        document.body.append(modal); this.modal=modal;
        const ids=['Source','Search','Mastery','Membership','ViewGroup','Target','GroupName','Rows','Summary','Pages','PageSelect','Editor'];
        ids.forEach(id=>this[id[0].toLowerCase()+id.slice(1)]=document.getElementById('wb'+id));
        document.getElementById('wbClose').onclick=()=>this.close();
        this.source.onchange=()=>{this.sourceId=this.source.value; this.selected.clear(); this.page=1; this.refreshGroups();this.render();};
        let timer;
        this.search.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{this.page=1;this.render();},120);};
        [this.mastery,this.membership,this.viewGroup].forEach(el=>el.onchange=()=>{this.page=1;this.render();});
        this.target.onchange=()=>{this.groupName.value=this.settings().groups.find(g=>g.id===this.target.value)?.name || '';};
        document.getElementById('wbCreate').onclick=()=>this.createGroup();
        document.getElementById('wbRename').onclick=()=>this.rename();
        document.getElementById('wbAdd').onclick=()=>this.changeMembers(true);
        document.getElementById('wbRemove').onclick=()=>this.changeMembers(false);
        document.getElementById('wbSelectFiltered').onclick=()=>{this.filtered().forEach(i=>this.selected.add(i));this.render();};
        document.getElementById('wbClearSelection').onclick=()=>{this.selected.clear();this.render();};
        this.pageSelect.onchange=()=>{this.visible.forEach(i=>this.pageSelect.checked?this.selected.add(i):this.selected.delete(i));this.render();};
        this.rows.onchange=e=>{const box=e.target.closest('input[data-index]');if(box){const i=Number(box.dataset.index);box.checked?this.selected.add(i):this.selected.delete(i);this.updateSummary();}};
        this.rows.onclick=e=>{const edit=e.target.closest('[data-edit]');if(edit)this.edit(Number(edit.dataset.edit));const speak=e.target.closest('[data-speak]');if(speak)VoiceManager.speak(AppState.wordList[Number(speak.dataset.speak)].word);};
        modal.querySelectorAll('[data-sort]').forEach(btn=>btn.onclick=()=>{this.descending=this.sortKey===btn.dataset.sort?!this.descending:false;this.sortKey=btn.dataset.sort;this.page=1;this.render();});
        document.getElementById('wbPrev').onclick=()=>{this.page--;this.render();};document.getElementById('wbNext').onclick=()=>{this.page++;this.render();};
        document.getElementById('wbPageSize').onchange=e=>{this.pageSize=Number(e.target.value);this.page=1;this.render();};
        document.getElementById('wbGo').onclick=()=>{this.page=Number(document.getElementById('wbJump').value)||1;this.render();};
        this.editor.onsubmit=e=>{e.preventDefault();this.saveEdit();};document.getElementById('wbEditCancel').onclick=()=>{this.editor.hidden=true;};
        document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.hidden){e.preventDefault();e.stopImmediatePropagation();this.close();}},true);
        modal.addEventListener('keydown',e=>{
            if(e.key!=='Tab')return;
            const focusable=[...modal.querySelectorAll('button,input,select,[tabindex="0"]')].filter(el=>!el.disabled&&el.getClientRects().length);
            const first=focusable[0],last=focusable[focusable.length-1];
            if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
            else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
        });
        const mainBtn=document.createElement('button');mainBtn.id='expandWordListBtn';mainBtn.type='button';mainBtn.className='btn btn-primary btn-small';mainBtn.textContent='⛶ 放大表格浏览';mainBtn.onclick=()=>this.open();
        DOM.wordListContainer.before(mainBtn);
        const groupBtn=mainBtn.cloneNode(true);groupBtn.id='expandGroupTableBtn';groupBtn.textContent='⛶ 表格浏览 / 手动小分组';groupBtn.onclick=()=>this.open(AppState.managingGroupId,this.checkedInGroup());
        document.getElementById('groupDetailHeader').prepend(groupBtn);
        const createBtn=mainBtn.cloneNode(true);createBtn.id='manualSmallGroupBtn';createBtn.textContent='＋ 手动创建小分组';createBtn.onclick=()=>{this.open(AppState.managingGroupId,this.checkedInGroup());this.groupName.focus();};
        groupBtn.after(createBtn);
        this.installExistingDays();
    },
    checkedInGroup() {
        const group=AppState.groups.find(g=>g.id===AppState.managingGroupId);if(!group)return [];
        return [...document.querySelectorAll('#groupWordsList .group-word-checkbox:checked')].map(el=>group.wordIndexes[Number(el.dataset.index)]).filter(Number.isInteger);
    },
    group() {return AppState.groups.find(g=>String(g.id)===this.sourceId);},
    settings() {return (this.group()&&SmallGroupManager.getGroupSettings(this.group().id))||{method:'manual',groups:[]};},
    membershipMap() {
        const map=new Map();
        const settings=this.sourceId? [this.settings()] : AppState.groups.map(g=>SmallGroupManager.getGroupSettings(g.id)).filter(Boolean);
        settings.forEach(s=>s.groups.forEach(g=>g.words.forEach(w=>{if(!map.has(w))map.set(w,[]);map.get(w).push(g.name);})));return map;
    },
    open(groupId='',selection=[]) {
        this.returnFocus=document.activeElement;
        this.sourceId=String(groupId||'');this.source.replaceChildren(new Option('全部单词',''));
        AppState.groups.forEach(g=>this.source.add(new Option(g.name,String(g.id))));this.source.value=this.sourceId;
        this.selected=new Set(selection);this.page=1;this.sortKey='';this.search.value='';this.mastery.value='all';this.membership.value='all';this.editor.hidden=true;
        this.viewGroup.value='';this.target.value='';this.refreshGroups();
        if(groupId&&SmallGroupManager.activeSmallGroupId)this.viewGroup.value=SmallGroupManager.activeSmallGroupId;
        this.render();this.modal.hidden=false;
        this.previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';document.getElementById('wbClose').focus();
    },
    close() {
        this.modal.hidden=true;document.body.style.overflow=this.previousOverflow||'';
        WordManager.renderWordList(WordManager.currentFilter);
        if(AppState.managingGroupId&&DOM.groupManageModal?.classList.contains('active'))GroupManager.viewGroupDetails(AppState.managingGroupId);
        this.returnFocus?.focus();
    },
    refreshGroups() {
        const groups=this.settings().groups, target=this.target.value, view=this.viewGroup.value;
        this.target.replaceChildren(new Option('选择操作的小组',''));this.viewGroup.replaceChildren(new Option('整个词表',''));
        groups.forEach(g=>{this.target.add(new Option(`${g.name} (${g.words.length}词)`,g.id));this.viewGroup.add(new Option(`${g.name} (${g.words.length}词)`,g.id));});
        this.target.value=target;this.viewGroup.value=view;
        if(!this.target.value&&groups.length)this.target.value=groups[0].id;
        document.getElementById('wbSubgroupTools').hidden=!this.group();
        this.groupName.value='';
    },
    filtered() {
        const pool=this.group()?this.group().wordIndexes:AppState.wordList.map((_,i)=>i), query=this.search.value.trim().toLowerCase();
        this.members=this.membershipMap();
        const sub=this.settings().groups.find(g=>g.id===this.viewGroup.value), subgroup=sub?new Set(sub.words):null;
        let indexes=pool.filter(i=>{const w=AppState.wordList[i];if(!w)return false;
            if(query&&!`${w.word} ${w.translation} ${w.phonetic||''}`.toLowerCase().includes(query))return false;
            const status=this.mastery.value;
            if(status==='learned'&&!w.learned||status==='unlearned'&&w.learned||status==='reviewed'&&!w.reviewCount||status==='unreviewed'&&w.reviewCount)return false;
            if(this.membership.value==='grouped'&&!this.members.has(w)||this.membership.value==='ungrouped'&&this.members.has(w))return false;
            return !subgroup||subgroup.has(w);
        });
        if(this.sortKey)indexes.sort((a,b)=>{const x=AppState.wordList[a],y=AppState.wordList[b];const result=this.sortKey==='word'?x.word.localeCompare(y.word):Number(!!x.learned)-Number(!!y.learned);return this.descending?-result:result;});
        return indexes;
    },
    updateSummary() {
        this.summary.textContent=`共 ${this.total} 词 · 已勾选 ${this.selected.size} 词`;
        this.pageSelect.checked=!!this.visible.length&&this.visible.every(i=>this.selected.has(i));this.pageSelect.indeterminate=this.visible.some(i=>this.selected.has(i))&&!this.pageSelect.checked;
    },
    render() {
        document.getElementById('workbenchTitle').textContent=this.group()?`${this.group().name} · 单词表格`:'全部单词 · 表格浏览';
        const indexes=this.filtered();this.total=indexes.length;this.maxPage=Math.max(1,Math.ceil(indexes.length/this.pageSize));this.page=Math.min(this.maxPage,Math.max(1,this.page||1));
        this.visible=indexes.slice((this.page-1)*this.pageSize,this.page*this.pageSize);
        const escape=text=>Utils.escapeHtml(String(text??'')).replace(/"/g,'&quot;').replace(/'/g,'&#39;');
        this.rows.innerHTML=this.visible.map((i,n)=>{const w=AppState.wordList[i];return `<tr><td><input type="checkbox" data-index="${i}" aria-label="选择 ${escape(w.word)}" ${this.selected.has(i)?'checked':''}></td><td>${(this.page-1)*this.pageSize+n+1}</td><td class="wb-english">${escape(w.word)}</td><td>${escape(w.phonetic||'')}</td><td class="wb-translation">${escape(w.translation)}</td><td>${w.learned?'已掌握':w.reviewCount?'已练习':'未掌握'}</td><td>${(this.members.get(w)||[]).map(escape).join('、')||'未分组'}</td><td><button data-edit="${i}">编辑详情</button> <button data-speak="${i}" aria-label="朗读 ${escape(w.word)}">朗读</button></td></tr>`;}).join('')||'<tr><td colspan="8">没有符合条件的单词，可更换筛选条件。</td></tr>';
        this.pages.textContent=`第 ${this.page} / ${this.maxPage} 页`;document.getElementById('wbPrev').disabled=this.page<=1;document.getElementById('wbNext').disabled=this.page>=this.maxPage;
        document.getElementById('wbJump').max=this.maxPage;document.getElementById('wbJump').value=this.page;
        this.updateSummary();
    },
    saveSettings(settings) {
        if(!this.group()||!SmallGroupManager.saveGroupSettings(this.group().id,{...settings,updatedAt:new Date().toISOString()})){Utils.showNotification('小分组保存失败，请检查浏览器存储空间','error');return false;}
        this.refreshGroups();this.render();return true;
    },
    createGroup() {
        const name=this.groupName.value.trim(),settings=this.settings();if(!name){Utils.showNotification('请填写小组名称','warning');return;}
        if(settings.groups.some(g=>g.name===name)){Utils.showNotification('当前词表中已有同名小组','warning');return;}
        const id=`manual_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
        settings.groups.push({id,name,type:'manual',words:[]});if(this.saveSettings(settings)){this.target.value=id;Utils.showNotification('空小组已创建，可勾选单词加入','success');}
    },
    rename() {
        const s=this.settings(),group=s.groups.find(g=>g.id===this.target.value),name=this.groupName.value.trim();
        if(!group||!name){Utils.showNotification('请选择小组并填写新名称','warning');return;}
        if(s.groups.some(g=>g!==group&&g.name===name)){Utils.showNotification('该名称已存在','warning');return;}
        group.name=name;this.saveSettings(s);
    },
    changeMembers(add) {
        const s=this.settings(),group=s.groups.find(g=>g.id===this.target.value);
        if(!group||!this.selected.size){Utils.showNotification('请选择操作的小组并勾选单词','warning');return;}
        const allowed=new Set(this.group().wordIndexes), words=[...this.selected].filter(i=>allowed.has(i)).map(i=>AppState.wordList[i]);
        const picked=new Set(words), current=new Set(group.words);
        group.words=add?[...new Set([...current,...words])]:group.words.filter(w=>!picked.has(w));
        group.keepEmpty=true;
        if(this.saveSettings(s))Utils.showNotification(add?'已加入指定小组（可同时属于多个小组）':'已移出指定小组，原词条保留','success');
    },
    edit(i) {
        this.editingIndex=i;const w=AppState.wordList[i];document.getElementById('wbEditWord').value=w.word;document.getElementById('wbEditTranslation').value=w.translation;document.getElementById('wbEditPhonetic').value=w.phonetic||'';this.editor.hidden=false;document.getElementById('wbEditWord').focus();
    },
    saveEdit() {
        const w=AppState.wordList[this.editingIndex],word=document.getElementById('wbEditWord').value.trim(),translation=document.getElementById('wbEditTranslation').value.trim();
        if(!w||!word||!translation)return;
        const old={...w};Object.assign(w,{word,translation,phonetic:document.getElementById('wbEditPhonetic').value.trim()});
        if(!Utils.saveToLocalStorage()){Object.assign(w,old);return;}
        WordManager._markIndexMapDirty();this.editor.hidden=true;this.render();
    },
    installDays(group,data) {
        if(!group||!group.isPreset||(group.presetSource||group.name)!=='CET4四级词'||group.builtinDayVersion==='pdf-day-v1')return;
        const key=w=>`${w.word.trim().toLowerCase()}\u0000${(w.translation||'').trim().toLowerCase()}`;
        const words=new Map(group.wordIndexes.map(i=>AppState.wordList[i]).filter(Boolean).map(w=>[key(w),w]));
        if(!data.length||!data.every(w=>words.has(key(w))))return;
        const days=new Map();data.forEach(w=>(w.days||[]).forEach(day=>{if(!days.has(day))days.set(day,[]);days.get(day).push(words.get(key(w)));}));
        if(!days.size)return;
        const settings=SmallGroupManager.getGroupSettings(group.id)||{method:'builtin-day',groups:[]};
        [...days].sort((a,b)=>a[0]-b[0]).forEach(([day,members])=>{const id=`pdf_day_${group.id}_${day}`;if(!settings.groups.some(g=>g.id===id))settings.groups.push({id,name:`DAY ${day}`,type:'builtin-day',words:[...new Set(members)]});});
        if(SmallGroupManager.saveGroupSettings(group.id,settings)){group.builtinDayVersion='pdf-day-v1';Utils.saveToLocalStorage();}
    },
    installExistingDays() {
        const data=window.__EMBEDDED_PRESETS__?.cet4Data||[];
        AppState.groups.forEach(g=>this.installDays(g,data));
    }
};
document.addEventListener('DOMContentLoaded',()=>WordWorkbench.init());
