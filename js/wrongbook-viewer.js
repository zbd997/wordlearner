// 错题本独立表格，直接使用错题记录，不向总词库复制数据。
const WrongBookViewer = {
    page:1,pageSize:100,
    init() {
        const modal=document.createElement('div');modal.id='wrongBookViewer';modal.className='word-workbench';modal.hidden=true;
        modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-labelledby','wrongViewerTitle');
        modal.innerHTML=`<div class="wb-heading"><div><h2 id="wrongViewerTitle">错题本 · 放大表格</h2><small>查看错误次数、最近答案和复习状态</small></div><button id="wrongViewerClose" class="btn btn-secondary">关闭表格 ×</button></div>
            <div class="wb-tools"><label>复习状态<select id="wrongViewerStatus"><option value="all">全部错题</option><option value="review">待复习</option><option value="mastered">已掌握</option></select></label><label>搜索<input id="wrongViewerSearch" type="search" placeholder="单词、释义或最近错误答案"></label><label>排序<select id="wrongViewerSort"><option value="recent">最近出错</option><option value="count">错误次数最多</option><option value="word">单词 A–Z</option></select></label></div>
            <p id="wrongViewerSummary" aria-live="polite"></p>
            <div class="wb-table-scroll" tabindex="0" aria-label="错题表格，可横向滚动"><table class="wrong-viewer-table"><thead><tr><th>序号</th><th>单词</th><th>释义</th><th>最近错误答案</th><th>错误次数</th><th>最近出错</th><th>复习状态</th><th>操作</th></tr></thead><tbody id="wrongViewerRows"></tbody></table></div>
            <div class="wb-footer"><button id="wrongViewerPrev" class="btn btn-secondary btn-small">上一页</button><span id="wrongViewerPages"></span><button id="wrongViewerNext" class="btn btn-secondary btn-small">下一页</button><label>每页<select id="wrongViewerSize"><option>50</option><option selected>100</option><option>200</option></select></label></div>`;
        document.body.append(modal);this.modal=modal;
        const button=document.createElement('button');button.id='expandWrongBookBtn';button.type='button';button.className='btn btn-primary btn-small';button.textContent='⛶ 放大错题表格';button.onclick=()=>this.open();
        DOM.wrongWordsList.before(button);
        document.getElementById('wrongViewerClose').onclick=()=>this.close();
        ['wrongViewerStatus','wrongViewerSort'].forEach(id=>document.getElementById(id).onchange=()=>{this.page=1;this.render();});
        let timer;document.getElementById('wrongViewerSearch').oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{this.page=1;this.render();},120);};
        document.getElementById('wrongViewerPrev').onclick=()=>{this.page--;this.render();};document.getElementById('wrongViewerNext').onclick=()=>{this.page++;this.render();};
        document.getElementById('wrongViewerSize').onchange=e=>{this.pageSize=Number(e.target.value);this.page=1;this.render();};
        document.getElementById('wrongViewerRows').onclick=e=>{
            const action=e.target.closest('button[data-wrong-index]');if(!action)return;
            const index=Number(action.dataset.wrongIndex),word=AppState.wrongWordsBook[index];if(!word)return;
            if(action.dataset.action==='mastered'){WrongBookManager.toggleWordMastered(index);this.render();}
            else VoiceManager.speak(word.word);
        };
        document.addEventListener('keydown',e=>{if(this.modal.hidden)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();this.close();}},true);
        modal.addEventListener('keydown',e=>{
            if(e.key!=='Tab')return;
            const elements=[...modal.querySelectorAll('button,input,select,[tabindex="0"]')].filter(el=>!el.disabled&&el.getClientRects().length),first=elements[0],last=elements[elements.length-1];
            if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
        });
    },
    open() {
        this.returnFocus=document.activeElement;this.page=1;
        document.getElementById('wrongViewerStatus').value='all';document.getElementById('wrongViewerSearch').value='';
        this.render();this.modal.hidden=false;this.previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';document.getElementById('wrongViewerClose').focus();
    },
    close() {this.modal.hidden=true;document.body.style.overflow=this.previousOverflow||'';this.returnFocus?.focus();},
    render() {
        const status=document.getElementById('wrongViewerStatus').value,query=document.getElementById('wrongViewerSearch').value.trim().toLowerCase(),sort=document.getElementById('wrongViewerSort').value;
        const rows=AppState.wrongWordsBook.map((word,index)=>({word,index})).filter(({word:w})=>(status==='all'||(status==='mastered'?w.mastered:!w.mastered))&&(!query||`${w.word} ${w.translation} ${w.lastWrongAnswer||''}`.toLowerCase().includes(query)));
        rows.sort((a,b)=>sort==='word'?a.word.word.localeCompare(b.word.word):sort==='count'?(b.word.wrongCount||0)-(a.word.wrongCount||0):(Date.parse(b.word.lastWrongTime)||0)-(Date.parse(a.word.lastWrongTime)||0));
        const pages=Math.max(1,Math.ceil(rows.length/this.pageSize));this.page=Math.max(1,Math.min(pages,this.page));
        const escape=text=>Utils.escapeHtml(String(text??'')).replace(/"/g,'&quot;').replace(/'/g,'&#39;');
        document.getElementById('wrongViewerRows').innerHTML=rows.slice((this.page-1)*this.pageSize,this.page*this.pageSize).map(({word:w,index},i)=>`<tr><td>${(this.page-1)*this.pageSize+i+1}</td><td class="wb-english">${escape(w.word)}</td><td>${escape(w.translation)}</td><td>${escape(w.lastWrongAnswer||'—')}</td><td>${Number(w.wrongCount)||0}</td><td>${w.lastWrongTime?escape(new Date(w.lastWrongTime).toLocaleDateString()):'—'}</td><td>${w.mastered?'已掌握':'待复习'}</td><td><button data-wrong-index="${index}" data-action="mastered">${w.mastered?'取消掌握':'标记掌握'}</button> <button data-wrong-index="${index}" data-action="speak">朗读</button></td></tr>`).join('')||'<tr><td colspan="8"><div class="empty-state"><div class="empty-state-icon">📖</div><div class="empty-state-text">没有符合条件的错题</div><div class="empty-state-subtext">可切换筛选，或开始一组练习</div></div></td></tr>';
        this.modal.classList.toggle('viewer-empty',rows.length===0);
        document.getElementById('wrongViewerSummary').textContent=`显示 ${rows.length} / ${AppState.wrongWordsBook.length} 条错题`;
        document.getElementById('wrongViewerPages').textContent=`第 ${this.page} / ${pages} 页`;
        document.getElementById('wrongViewerPrev').disabled=this.page<=1;document.getElementById('wrongViewerNext').disabled=this.page>=pages;
    }
};
document.addEventListener('DOMContentLoaded',()=>WrongBookViewer.init());
