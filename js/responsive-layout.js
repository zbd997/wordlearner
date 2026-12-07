const ResponsiveLayout = {
    init() {
        const label = document.createElement('label'); label.className='layout-picker'; label.textContent='布局 ';
        const select = document.createElement('select'); select.id='layoutMode'; select.setAttribute('aria-label','界面布局');
        [['auto','自动'],['desktop','电脑'],['mobile','手机']].forEach(([v,t])=>select.add(new Option(t,v)));
        try { select.value=localStorage.getItem('wordLearnerLayout')||'auto'; } catch(e) {}
        label.append(select); document.querySelector('.header-controls').prepend(label);
        const dock=document.createElement('nav'); dock.className='mobile-dock'; dock.setAttribute('aria-label','手机快捷导航');
        [['input','添加'],['groups','词组'],['practice','练习'],['dictionary','词典'],['stats','统计']].forEach(([id,text])=>{
            const b=document.createElement('button'); b.type='button'; b.textContent=text; b.dataset.destination=id;
            b.onclick=()=>{switchTab(id); window.scrollTo({top:0,behavior:'auto'});}; dock.append(b);
        }); document.body.append(dock);
        document.body.dataset.mobileSection='left';
        this.media=matchMedia('(max-width: 900px)');
        const apply=()=>{ document.body.dataset.layout=select.value==='auto'?(this.media.matches?'mobile':'desktop'):select.value; };
        select.onchange=()=>{try{localStorage.setItem('wordLearnerLayout',select.value);}catch(e){} apply();};
        this.media.addEventListener('change',apply); apply();
    },
    selectTab(id) {
        document.body.dataset.mobileSection=document.getElementById(`${id}-tab`)?'left':'right';
        document.querySelectorAll('.mobile-dock button').forEach(b=>{ b.classList.toggle('active',b.dataset.destination===id); b.setAttribute('aria-current',b.dataset.destination===id?'page':'false'); });
    }
};
document.addEventListener('DOMContentLoaded',()=>ResponsiveLayout.init());
