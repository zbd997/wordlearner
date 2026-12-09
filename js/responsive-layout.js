const ResponsiveLayout = {
    init() {
        const label = document.createElement('label'); label.className='layout-picker'; label.textContent='布局 ';
        const select = document.createElement('select'); select.id='layoutMode'; select.setAttribute('aria-label','界面布局');
        [['auto','自动'],['desktop','电脑'],['mobile','手机']].forEach(([v,t])=>select.add(new Option(t,v)));
        try { select.value=localStorage.getItem('wordLearnerLayout')||'auto'; } catch(e) {}
        label.append(select); document.querySelector('.header-controls').prepend(label);
        const dock=document.createElement('nav'); dock.className='mobile-dock'; dock.setAttribute('aria-label','手机快捷导航');
        [['input','📝','添加'],['groups','📚','词组'],['study-notes','✎','笔记'],['practice','⚡','练习'],['dictionary','📖','词典'],['stats','📊','统计']].forEach(([id,icon,text])=>{
            const b=document.createElement('button'); b.type='button'; b.dataset.destination=id;
            b.innerHTML=`<span class="dock-icon" aria-hidden="true">${icon}</span><span class="dock-label">${text}</span>`;
            b.onclick=()=>{switchTab(id); window.scrollTo({top:0,behavior:'instant'});}; dock.append(b);
        }); document.body.append(dock);
        document.body.dataset.mobileSection='left';
        this.media=matchMedia('(max-width: 900px)');
        const apply=()=>{ document.body.dataset.layout=select.value==='auto'?(this.media.matches?'mobile':'desktop'):select.value; };
        select.onchange=()=>{try{localStorage.setItem('wordLearnerLayout',select.value);}catch(e){} apply();};
        this.media.addEventListener('change',apply); apply();
        this.selectTab('input');
        this.initTabScrollHint();
    },
    initTabScrollHint() {
        const update = () => {
            document.querySelectorAll('.tabs').forEach(tabs => {
                const atEnd = tabs.scrollWidth - tabs.clientWidth - tabs.scrollLeft < 4;
                tabs.classList.toggle('scrolled-end', atEnd);
            });
        };
        document.querySelectorAll('.tabs').forEach(tabs => {
            tabs.addEventListener('scroll', update, { passive: true });
        });
        window.addEventListener('resize', update, { passive: true });
        update();
        // 标签切换后内容宽度可能变化，延迟再算一次
        setTimeout(update, 300);
    },
    selectTab(id) {
        const isLeft = Boolean(document.getElementById(`${id}-tab`));
        document.body.dataset.mobileSection = isLeft ? 'left' : 'right';
        const dockMap = { file: 'input', 'wrong-book': 'groups', voice: 'input', notification: 'input', history: 'stats', today: 'stats' };
        const matchedDest = document.querySelector(`.mobile-dock button[data-destination="${id}"]`) ? id : (dockMap[id] || '');
        document.querySelectorAll('.mobile-dock button').forEach(b=>{
            const active = b.dataset.destination === matchedDest;
            b.classList.toggle('active', active);
            b.setAttribute('aria-current', active ? 'page' : 'false');
        });
    }
};
document.addEventListener('DOMContentLoaded',()=>ResponsiveLayout.init());
