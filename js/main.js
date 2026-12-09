// ==================== 辅助函数 ====================
// 更新统计
function updateStatistics() {
    const totalWords = AppState.wordList.length;
    const selectedWords = AppState.wordList.filter(w => w.selected).length;

    if (DOM.totalWords) DOM.totalWords.textContent = totalWords;
    if (DOM.selectedWords) DOM.selectedWords.textContent = selectedWords;
    if (DOM.practiceWords) DOM.practiceWords.textContent = selectedWords;
    const headerTotal = document.getElementById('headerTotalWords');
    const headerPractice = document.getElementById('headerPracticeWords');
    if (headerTotal) headerTotal.textContent = totalWords.toLocaleString('zh-CN');
    if (headerPractice) headerPractice.textContent = selectedWords.toLocaleString('zh-CN');

    const selectionProgress = totalWords > 0 ? (selectedWords / totalWords) * 100 : 0;
    const selectionProgressBar = DOM.selectionProgress;
    if (selectionProgressBar) selectionProgressBar.style.width = `${selectionProgress}%`;

    // 更新SM-2统计
    if (typeof SpacedRepetition !== 'undefined') {
        const srStats = SpacedRepetition.getStats(AppState.wordList);
        if (DOM.srDueCount) DOM.srDueCount.textContent = srStats.dueToday || 0;
        if (DOM.srLearningCount) DOM.srLearningCount.textContent = (srStats.learning || 0) + (srStats.reviewed || 0);
        if (DOM.srLearnedCount) DOM.srLearnedCount.textContent = srStats.mastered || 0;
    }
    updateDailyGoalDisplay();
}

function updateDailyGoalDisplay() {
    if (!DOM.dailyGoalTarget) return;
    const saved = Number(localStorage.getItem('wordLearnerDailyGoal'));
    const target = [10, 20, 30, 50].includes(saved) ? saved : 20;
    DOM.dailyGoalTarget.value = String(target);
    const today = Utils.formatDateKey();
    const completed = (AppState.learningHistory || []).reduce((sum, session) => {
        if (!session.date || !session.date.startsWith(today)) return sum;
        return sum + Math.max(0, Number(session.correct) || 0) + Math.max(0, Number(session.incorrect) || 0);
    }, 0);
    const remaining = Math.max(0, target - completed);
    DOM.dailyGoalProgress.style.width = `${Math.min(100, Math.round(completed / target * 100))}%`;
    DOM.dailyGoalCount.textContent = `${completed} / ${target}`;
    DOM.dailyGoalStatus.textContent = remaining ? `还差 ${remaining} 题，完成今天的复习吧` : '今日目标已完成，保持这个节奏！';
    DOM.dailyGoalCaption.textContent = completed ? `今天已练习 ${completed} 题` : '完成今天的第一组练习吧';
    DOM.dailyGoalPracticeBtn.textContent = remaining ? '开始今日复习' : '继续巩固';
    DOM.dailyGoalPracticeBtn.classList.toggle('btn-success', !remaining);
}

// 更新练习数量最大值
function updatePracticeCountMax() {
    const scope = DOM.practiceScope?.value;
    let selectedCount = AppState.wordList.filter(w => w.selected).length;
    if (scope === 'all') selectedCount = AppState.wordList.length;
    if (scope === 'group' || scope === 'small-group') {
        const group = AppState.groups.find(g => g.id === parseInt(DOM.practiceGroupSelect?.value));
        selectedCount = group ? group.wordIndexes.map(i => AppState.wordList[i]).filter(Boolean).length : 0;
        if (scope === 'small-group' && DOM.practiceSmallGroupSelect?.value) {
            selectedCount = SmallGroupManager?.getSmallGroupWords(group?.id, DOM.practiceSmallGroupSelect.value)?.length || 0;
        }
    }
    const practiceCountInput = DOM.practiceCount;

    if (practiceCountInput) {
        practiceCountInput.max = Math.max(1, selectedCount || 1);
        if (selectedCount > 0) practiceCountInput.value = String(Math.min(parseInt(practiceCountInput.value) || 1, selectedCount));
    }
}

function getPracticePoolCount() {
    const scope = DOM.practiceScope?.value;
    if (scope === 'all') return AppState.wordList.length;
    if (scope === 'group' || scope === 'small-group') {
        const group = AppState.groups.find(g => g.id === parseInt(DOM.practiceGroupSelect?.value));
        if (!group) return 0;
        if (scope === 'small-group' && DOM.practiceSmallGroupSelect?.value) {
            return SmallGroupManager?.getSmallGroupWords(group.id, DOM.practiceSmallGroupSelect.value)?.length || 0;
        }
        return group.wordIndexes.map(i => AppState.wordList[i]).filter(Boolean).length;
    }
    return AppState.wordList.filter(w => w.selected).length || AppState.wordList.length;
}

// ==================== 自定义外观 ====================
const DEFAULT_APPEARANCE = { bgColor: '#eef2ff', cardColor: '#ffffff', statColor: '#f8fafc', practiceColor: '#ffffff', cardOpacity: 88, image: '', opacity: 35, size: 'cover', repeat: 'no-repeat', motion: 'fixed' };
function hexToRgba(hex, alpha) {
    const value = String(hex || '#ffffff').replace('#', '');
    const normalized = value.length === 3 ? value.split('').map(c => c + c).join('') : value;
    const number = parseInt(normalized, 16);
    if (Number.isNaN(number)) return `rgba(255,255,255,${alpha})`;
    return `rgba(${number >> 16 & 255},${number >> 8 & 255},${number & 255},${alpha})`;
}
function getAppearanceSettings() {
    try { return { ...DEFAULT_APPEARANCE, ...(JSON.parse(localStorage.getItem('wordLearnerAppearance') || '{}')) }; }
    catch (e) { return { ...DEFAULT_APPEARANCE }; }
}
function applyAppearance(settings) {
    const s = { ...DEFAULT_APPEARANCE, ...(settings || {}) };
    const isDark = document.body.classList.contains('dark-theme');
    const cardAlpha = Math.max(35, Math.min(100, Number(s.cardOpacity) || 88)) / 100;
    const bgColor = isDark ? '#0b1120' : s.bgColor;
    const cardColor = isDark ? '#111827' : s.cardColor;
    const statColor = isDark ? '#1e293b' : s.statColor;
    const practiceColor = isDark ? '#111827' : s.practiceColor;
    // 保留 --card-bg 作为不透明的基础色，透明度只应用到主要内容表面，
    // 避免按钮、统计数字、弹窗等所有组件一起变淡。
    document.documentElement.style.setProperty('--custom-card-bg', cardColor);
    document.body.style.setProperty('--card-bg', cardColor);
    document.body.style.setProperty('--custom-surface-bg', hexToRgba(cardColor, cardAlpha));
    document.body.style.setProperty('--custom-stat-bg', hexToRgba(statColor, cardAlpha));
    document.body.style.setProperty('--custom-practice-bg', hexToRgba(practiceColor, cardAlpha));
    document.body.style.backgroundColor = bgColor;
    // 图层不再以 body 内容高度为缩放依据；移动端地址栏伸缩也不重设尺寸。
    document.body.style.backgroundImage = 'none';
    document.body.style.backgroundAttachment = '';
    StableBackground.apply(s);
    document.documentElement.style.setProperty('--card-bg', cardColor);
}
const StableBackground = {
    apply(settings) {
        this.settings=settings;
        if(!this.layer) {
            this.layer=document.createElement('div'); this.layer.id='appBackground';
            this.layer.setAttribute('aria-hidden','true');document.body.prepend(this.layer);
            this.width=0;this.height=0;
            let frame;
            window.addEventListener('resize',()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>this.layout());},{passive:true});
            window.addEventListener('orientationchange',()=>{this.width=0;requestAnimationFrame(()=>this.layout());},{passive:true});
        }
        this.layer.hidden=!settings.image;
        this.layer.style.backgroundImage=settings.image?`url(${settings.image})`:'none';
        this.layer.style.opacity=String(Math.max(0,Math.min(80,Number(settings.opacity)||0))/100);
        this.layer.style.backgroundRepeat=settings.repeat;
        this.layer.style.position=settings.motion==='scroll'?'absolute':'fixed';
        if(this.imageSource!==settings.image) {
            this.imageSource=settings.image;this.imageWidth=0;this.imageHeight=0;
            if(settings.image) {
                const source=settings.image, image=new Image();
                image.onload=()=>{if(this.imageSource!==source)return;this.imageWidth=image.naturalWidth;this.imageHeight=image.naturalHeight;this.layout();};
                image.src=source;
            }
        }
        this.layout();
    },
    layout() {
        if(!this.layer)return;
        const width=document.documentElement.clientWidth;
        const mobile=matchMedia('(max-width: 900px)').matches||document.body.dataset.layout==='mobile';
        // 手机只在宽度/方向改变时重算高度，忽略地址栏和键盘带来的高度 resize。
        if(!this.height||width!==this.width||!mobile) {
            this.width=width;this.height=Math.max(document.documentElement.clientHeight,window.innerHeight);
        }
        const settings=this.settings;
        this.layer.style.width=`${this.width}px`;
        this.layer.style.height=settings.motion==='scroll'?'100%':`${this.height}px`;
        if(settings.size==='contain'&&this.imageWidth) {
            const scale=Math.min(this.width/this.imageWidth,this.height/this.imageHeight);
            this.layer.style.backgroundSize=`${this.imageWidth*scale}px ${this.imageHeight*scale}px`;
        } else this.layer.style.backgroundSize=settings.size==='auto'?'auto':`${this.width}px auto`;
    }
};
function syncAppearanceForm(settings) {
    const s = { ...DEFAULT_APPEARANCE, ...(settings || {}) };
    if (DOM.customBgColor) DOM.customBgColor.value = s.bgColor;
    if (DOM.customCardColor) DOM.customCardColor.value = s.cardColor;
    if (DOM.customStatColor) DOM.customStatColor.value = s.statColor;
    if (DOM.customPracticeColor) DOM.customPracticeColor.value = s.practiceColor;
    if (DOM.customCardOpacity) DOM.customCardOpacity.value = s.cardOpacity;
    if (DOM.customCardOpacityValue) DOM.customCardOpacityValue.textContent = `${s.cardOpacity}%`;
    if (DOM.customBgOpacity) DOM.customBgOpacity.value = s.opacity;
    if (DOM.customBgOpacityValue) DOM.customBgOpacityValue.textContent = `${s.opacity}%`;
    if (DOM.customBgSize) DOM.customBgSize.value = s.size;
    if (DOM.customBgRepeat) DOM.customBgRepeat.value = s.repeat;
    if (DOM.customBgMotion) DOM.customBgMotion.value = s.motion;
    const name = document.getElementById('customBgImageName');
    if (name) name.textContent = s.image ? '已保存本地背景图片' : '未选择图片';
}
function compressAppearanceImage(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('读取图片失败'));
        reader.onload = () => {
            const image = new Image();
            image.onerror = () => reject(new Error('图片格式无法读取'));
            image.onload = () => {
                const maxSide = 1600;
                const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
                canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
                const ctx = canvas.getContext('2d');
                ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
                // JPEG 在本地背景场景下体积更小，避免 localStorage 因原图过大而失败。
                resolve(canvas.toDataURL('image/jpeg', 0.78));
            };
            image.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}
function setupAppearanceControls() {
    let settings = getAppearanceSettings();
    applyAppearance(settings); syncAppearanceForm(settings);
    const preview = () => {
        const draft = { ...settings, bgColor: DOM.customBgColor?.value || settings.bgColor, cardColor: DOM.customCardColor?.value || settings.cardColor, statColor: DOM.customStatColor?.value || settings.statColor, practiceColor: DOM.customPracticeColor?.value || settings.practiceColor, cardOpacity: DOM.customCardOpacity?.value || settings.cardOpacity, opacity: DOM.customBgOpacity?.value || settings.opacity, size: DOM.customBgSize?.value || settings.size, repeat: DOM.customBgRepeat?.value || settings.repeat, motion: DOM.customBgMotion?.value || settings.motion };
        applyAppearance(draft);
        if (DOM.customBgOpacityValue) DOM.customBgOpacityValue.textContent = `${draft.opacity}%`;
        if (DOM.customCardOpacityValue) DOM.customCardOpacityValue.textContent = `${draft.cardOpacity}%`;
        if (DOM.appearancePreview) DOM.appearancePreview.style.backgroundColor = draft.bgColor;
    };
    [DOM.customBgColor, DOM.customCardColor, DOM.customStatColor, DOM.customPracticeColor, DOM.customCardOpacity, DOM.customBgOpacity, DOM.customBgSize, DOM.customBgRepeat, DOM.customBgMotion].forEach(el => { if (el) el.addEventListener('input', preview); if (el) el.addEventListener('change', preview); });
    if (DOM.customBgImage) DOM.customBgImage.addEventListener('change', () => {
        const file = DOM.customBgImage.files?.[0]; if (!file) return;
        if (file.size > 5 * 1024 * 1024) { Utils.showNotification('图片不能超过5MB', 'warning'); DOM.customBgImage.value = ''; return; }
        compressAppearanceImage(file).then(dataUrl => {
            settings.image = dataUrl;
            preview();
            const name = document.getElementById('customBgImageName');
            if (name) name.textContent = `${file.name}（已压缩）`;
        }).catch(error => Utils.showNotification(error.message, 'error'));
    });
    if (DOM.appearanceToggle) DOM.appearanceToggle.addEventListener('click', () => { syncAppearanceForm(settings); DOM.appearanceModal?.classList.add('active'); });
    if (DOM.closeAppearanceBtn) DOM.closeAppearanceBtn.addEventListener('click', () => DOM.appearanceModal?.classList.remove('active'));
    if (DOM.saveAppearanceBtn) DOM.saveAppearanceBtn.addEventListener('click', () => {
        settings = { ...settings, bgColor: DOM.customBgColor.value, cardColor: DOM.customCardColor.value, statColor: DOM.customStatColor.value, practiceColor: DOM.customPracticeColor.value, cardOpacity: Number(DOM.customCardOpacity.value), opacity: Number(DOM.customBgOpacity.value), size: DOM.customBgSize.value, repeat: DOM.customBgRepeat.value, motion: DOM.customBgMotion.value };
        try {
            localStorage.setItem('wordLearnerAppearance', JSON.stringify(settings));
            applyAppearance(settings); DOM.appearanceModal?.classList.remove('active'); Utils.showNotification('外观设置已保存', 'success');
        } catch (e) {
            Utils.showNotification('外观保存失败：浏览器存储空间不足，请换一张更小的图片', 'error');
        }
    });
    if (DOM.resetAppearanceBtn) DOM.resetAppearanceBtn.addEventListener('click', () => { settings = { ...DEFAULT_APPEARANCE }; try { localStorage.removeItem('wordLearnerAppearance'); } catch (e) {} applyAppearance(settings); syncAppearanceForm(settings); Utils.showNotification('已恢复默认外观', 'success'); });
}

// 绘制学习趋势图
function drawTrendChart() {
    const canvas = DOM.trendChart;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isDark = document.body.classList.contains('dark-theme');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 360;
    const h = 160;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padding = { top: 14, bottom: 24, left: 32, right: 14 };
    const chartW = w - padding.left - padding.right;
    const chartH = h - padding.top - padding.bottom;

    ctx.clearRect(0, 0, w, h);

    // 主题感知背景
    ctx.fillStyle = isDark ? '#1e293b' : '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    const history = AppState.learningHistory || [];
    if (history.length === 0) {
        ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
        ctx.font = '13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('暂无学习记录，开始练习吧！', w / 2, h / 2 + 4);
        return;
    }

    // 取最近10次
    const data = history.slice(0, 10).reverse();

    // 画网格与百分比刻度
    ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.16)' : '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.fillStyle = isDark ? '#64748b' : '#94a3b8';
    ctx.font = '9px sans-serif';
    ctx.textAlign = 'right';
    [100, 75, 50, 25, 0].forEach((pct, idx) => {
        const y = padding.top + (idx / 4) * chartH;
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(w - padding.right, y);
        ctx.stroke();
        if (pct === 100 || pct === 50 || pct === 0) {
            ctx.fillText(`${pct}%`, padding.left - 5, y + 3);
        }
    });

    const points = data.map((d, i) => ({
        x: padding.left + (i / Math.max(data.length - 1, 1)) * chartW,
        y: padding.top + chartH - (Math.max(0, Math.min(100, d.accuracy)) / 100) * chartH,
        acc: d.accuracy,
        date: d.date
    }));

    // 柔和渐变填充
    if (points.length > 1) {
        const grad = ctx.createLinearGradient(0, padding.top, 0, padding.top + chartH);
        grad.addColorStop(0, isDark ? 'rgba(99, 102, 241, 0.35)' : 'rgba(79, 70, 229, 0.22)');
        grad.addColorStop(1, 'rgba(79, 70, 229, 0.0)');
        ctx.beginPath();
        ctx.moveTo(points[0].x, padding.top + chartH);
        points.forEach(pt => ctx.lineTo(pt.x, pt.y));
        ctx.lineTo(points[points.length - 1].x, padding.top + chartH);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
    }

    // 画正确率折线
    ctx.beginPath();
    ctx.strokeStyle = isDark ? '#818cf8' : '#4f46e5';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    points.forEach((pt, i) => {
        i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();

    // 画点
    points.forEach(pt => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = pt.acc >= 70 ? '#10b981' : '#f59e0b';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = isDark ? '#0f172a' : '#ffffff';
        ctx.stroke();
    });

    // 日期标签
    ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
    ctx.font = '9px sans-serif';
    ctx.textAlign = 'center';
    points.forEach(pt => {
        const date = new Date(pt.date);
        ctx.fillText(`${date.getMonth() + 1}/${date.getDate()}`, pt.x, h - 6);
    });

    const statsEl = DOM.trendStats;
    if (statsEl) {
        const totalAll = history.reduce((s, d) => s + d.total, 0);
        const correctAll = history.reduce((s, d) => s + d.correct, 0);
        const avgAcc = totalAll > 0 ? Math.round((correctAll / totalAll) * 100) : 0;
        statsEl.textContent = `最近${history.length}次练习 · 总题数: ${totalAll} · 总正确率: ${avgAcc}%`;
    }
}

// 设置练习所有选中单词
function setPracticeAll() {
    const selectedCount = getPracticePoolCount();
    const practiceCountInput = DOM.practiceCount;
    if (practiceCountInput) {
        if (selectedCount > 0) {
            practiceCountInput.value = selectedCount;
            Utils.showNotification(`已设置为练习全部 ${selectedCount} 个选中单词`, 'success');
        } else {
            Utils.showNotification('请先选择要练习的单词', 'warning');
        }
    }
}

// 标签页切换
function switchTab(tabId) {
    if (!tabId) return;
    if (tabId === 'study-notes') {
        StudyNotes.open();
        return;
    }
    if (tabId === 'today') DailyReview.renderTodayReview();
    if (typeof StudyNotes !== 'undefined' && StudyNotes.page && !StudyNotes.page.hidden) {
        StudyNotes.hide();
    }
    if (typeof ResponsiveLayout !== 'undefined') ResponsiveLayout.selectTab(tabId);
    // 重复点击当前标签不再触发整页 class/style 重排。
    if (switchTab.current === tabId) return;
    switchTab.current = tabId;
    // 切换所有标签页按钮状态
    const side = document.getElementById(`${tabId}-tab`) ? '.left-column' : '.right-column';
    document.querySelectorAll(`${side} .tab-link`).forEach(btn => {
        const isActive = btn.getAttribute('data-tab') === tabId;
        btn.classList.toggle('active', isActive);
        if (isActive && typeof btn.scrollIntoView === 'function') {
            try { btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); } catch (e) {}
        }
    });

    // 桌面左右两栏独立切换，手机由布局导航选择显示哪一栏。
    document.querySelectorAll(`${side} .tab-content`).forEach(content => {
        const active = content.id === `${tabId}-tab` || content.id === `tab-${tabId}`;
        content.classList.toggle('active', active);
        content.style.display = active ? '' : 'none';
    });

    // 通知标签页:渲染设置
    if (tabId === 'notification' && typeof NotificationManager !== 'undefined') {
        NotificationManager.renderSettings();
    }

    // 错题本标签页: 渲染错题列表
    if (tabId === 'wrong-book' && typeof WrongBookManager !== 'undefined') {
        WrongBookManager.updateWrongBookStats();
        WrongBookManager.renderWrongWordsList();
    }
}

/**
 * 自定义确认弹窗，替代浏览器原生 confirm()
 * @param {string} text 确认提示文本
 * @returns {Promise<boolean>} true=确定, false=取消
 */
function showConfirm(text) {
    return new Promise(resolve => {
        if (!DOM.confirmModal || !DOM.confirmModalText || !DOM.confirmModalCancel || !DOM.confirmModalOk) {
            // fallback: 如果DOM元素不存在就用原生confirm
            resolve(confirm(text));
            return;
        }

        DOM.confirmModalText.textContent = text;
        DOM.confirmModal.classList.add('active');
        document.body.style.overflow = 'hidden';

        const cleanup = () => {
            DOM.confirmModal.classList.remove('active');
            document.body.style.overflow = '';
            DOM.confirmModalCancel.removeEventListener('click', onCancel);
            DOM.confirmModalCancel.removeEventListener('touchstart', onCancelTouch);
            DOM.confirmModalOk.removeEventListener('click', onOk);
            DOM.confirmModalOk.removeEventListener('touchstart', onOkTouch);
            DOM.confirmModal.removeEventListener('click', onBackdrop);
            document.removeEventListener('keydown', onKeydown);
        };

        const onCancel = () => { cleanup(); resolve(false); };
        const onOk = () => { cleanup(); resolve(true); };
        const onCancelTouch = (e) => { e.preventDefault(); onCancel(); };
        const onOkTouch = (e) => { e.preventDefault(); onOk(); };
        const onBackdrop = (e) => {
            if (e.target === DOM.confirmModal) {
                cleanup();
                resolve(false);
            }
        };

        DOM.confirmModalCancel.addEventListener('click', onCancel);
        DOM.confirmModalCancel.addEventListener('touchstart', onCancelTouch, { passive: false });
        DOM.confirmModalOk.addEventListener('click', onOk);
        DOM.confirmModalOk.addEventListener('touchstart', onOkTouch, { passive: false });
        DOM.confirmModal.addEventListener('click', onBackdrop);

        // 快捷键: Enter=确定, Escape=取消
        const onKeydown = (e) => {
            if (e.key === 'Enter') { cleanup(); resolve(true); }
            if (e.key === 'Escape') { cleanup(); resolve(false); }
            document.removeEventListener('keydown', onKeydown);
        };
        document.addEventListener('keydown', onKeydown);
    });
}

// ==================== 初始化应用 ====================
function initializeApp() {
    // 先初始化 DOM 引用
    if (typeof initDOM === 'function') {
        initDOM();
    }
    setupAppearanceControls();

    // 恢复上次练习设置，减少每次进入练习页的重复操作。
    const practiceSettingIds = ['practiceMode', 'practiceCount', 'enableTimer', 'timerDuration', 'enableAutoAdvance', 'autoAdvanceDelay', 'enableVoice', 'practiceDirection', 'practiceOrder', 'practiceScope', 'excludeMastered'];
    try {
        const saved = JSON.parse(localStorage.getItem('practiceSettings') || '{}');
        practiceSettingIds.forEach(id => {
            const el = document.getElementById(id);
            if (!el || saved[id] === undefined) return;
            if (el.type === 'checkbox') el.checked = Boolean(saved[id]);
            else el.value = String(saved[id]);
        });
    } catch (e) { /* 忽略损坏的旧设置 */ }

    // 预设卡片使用数据文件真实数量，避免硬编码数量与词表不一致。
    if (typeof PresetManager !== 'undefined') {
        Object.keys(window.__EMBEDDED_PRESETS__ || {}).forEach(key => {
            const data = window.__EMBEDDED_PRESETS__[key];
            if (Array.isArray(data) && PresetManager._updateCountLabel) {
                PresetManager._updateCountLabel(key, data.length);
            }
        });
    }

    // 初始化单词管理器(虚拟列表)
    if (typeof WordManager !== 'undefined' && typeof WordManager.init === 'function') {
        WordManager.init();
    }

    // 初始化错题本管理器(虚拟列表)
    if (typeof WrongBookManager !== 'undefined' && typeof WrongBookManager.init === 'function') {
        WrongBookManager.init();
    }

    // 加载数据
    Utils.loadFromLocalStorage();

    // 初始化语音系统
    if (typeof VoiceManager !== 'undefined') {
        VoiceManager.init();
    }

    // 初始化间隔重复数据
    if (typeof SpacedRepetition !== 'undefined' && AppState.wordList.length > 0) {
        SpacedRepetition.initReviewData(AppState.wordList);
    }
    if (typeof WordManager !== 'undefined' && typeof WordManager.updateSRStats === 'function') {
        WordManager.updateSRStats();
    }

    // 初始化小分组管理器
    if (typeof SmallGroupManager !== 'undefined' && typeof SmallGroupManager.init === 'function') {
        SmallGroupManager.init();
    }

    // 初始化增强功能
    if (typeof initEnhancedFeatures === 'function') {
        initEnhancedFeatures();
    }

    // 绑定标签页点击事件
    document.querySelectorAll('.tab-link').forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.getAttribute('data-tab');
            if (tabId) {
                switchTab(tabId);
            }
        });
    });

    // 绑定主题切换事件
        if (DOM.themeToggle) {
        DOM.themeToggle.addEventListener('click', () => Utils.toggleTheme());
    }

    // 绑定按钮事件
        if (DOM.parseBtn) DOM.parseBtn.addEventListener('click', () => WordManager.parseWords());

        if (DOM.clearBtn) DOM.clearBtn.addEventListener('click', () => WordManager.clearInput());

        if (DOM.loadGaokaoBtn) {
            DOM.loadGaokaoBtn.addEventListener('click', () => PresetManager.loadGaokaoWords());
            DOM.loadGaokaoBtn.addEventListener('touchstart', (e) => { e.preventDefault(); PresetManager.loadGaokaoWords(); }, { passive: false });
        }
        if (DOM.loadCET4Btn) {
            DOM.loadCET4Btn.addEventListener('click', () => PresetManager.loadCET4Words());
            DOM.loadCET4Btn.addEventListener('touchstart', (e) => { e.preventDefault(); PresetManager.loadCET4Words(); }, { passive: false });
        }
        if (DOM.loadCET6Btn) {
            DOM.loadCET6Btn.addEventListener('click', () => PresetManager.loadCET6Words());
            DOM.loadCET6Btn.addEventListener('touchstart', (e) => { e.preventDefault(); PresetManager.loadCET6Words(); }, { passive: false });
        }
        if (DOM.loadKaoyanBtn) {
            DOM.loadKaoyanBtn.addEventListener('click', () => PresetManager.loadKaoyanWords());
            DOM.loadKaoyanBtn.addEventListener('touchstart', (e) => { e.preventDefault(); PresetManager.loadKaoyanWords(); }, { passive: false });
        }
        if (DOM.loadToeflBtn) {
            DOM.loadToeflBtn.addEventListener('click', () => PresetManager.loadToeflWords());
            DOM.loadToeflBtn.addEventListener('touchstart', (e) => { e.preventDefault(); PresetManager.loadToeflWords(); }, { passive: false });
        }
        if (DOM.loadSatBtn) {
            DOM.loadSatBtn.addEventListener('click', () => PresetManager.loadSatWords());
            DOM.loadSatBtn.addEventListener('touchstart', (e) => { e.preventDefault(); PresetManager.loadSatWords(); }, { passive: false });
        }

        if (DOM.fileInput) DOM.fileInput.addEventListener('change', (e) => {
        if (typeof FileManager !== 'undefined') {
            FileManager.handleFileImport(e);
        }
    });

        if (DOM.startPracticeBtn) DOM.startPracticeBtn.addEventListener('click', () => PracticeManager.startPractice());

        // 听写模式自动隐藏练习方向选项
        if (DOM.practiceMode) {
            DOM.practiceMode.addEventListener('change', function() {
                const dirOption = DOM.practiceDirectionOption;
                if (dirOption) {
                    const isDictation = this.value === 'dictation';
                    dirOption.style.display = isDictation ? 'none' : '';
                }
            });
        }

        if (DOM.practiceAllBtn) DOM.practiceAllBtn.addEventListener('click', setPracticeAll);

        if (DOM.checkAnswerBtn) DOM.checkAnswerBtn.addEventListener('click', () => PracticeManager.checkAnswer());

        if (DOM.showAnswerBtn) DOM.showAnswerBtn.addEventListener('click', () => PracticeManager.showAnswer());

        if (DOM.nextWordBtn) DOM.nextWordBtn.addEventListener('click', () => PracticeManager.nextWord());

        if (DOM.endPracticeBtn) DOM.endPracticeBtn.addEventListener('click', () => {
            showConfirm('确定要结束本次练习吗？')
                .then(confirmed => {
                    if (confirmed) {
                        PracticeManager.endPractice();
                    }
                })
                .catch(() => {});
        });

        if (DOM.markCorrectBtn) DOM.markCorrectBtn.addEventListener('click', () => PracticeManager.markAnswerAs(true));

        if (DOM.markIncorrectBtn) DOM.markIncorrectBtn.addEventListener('click', () => PracticeManager.markAnswerAs(false));

    // 标记为未掌握按钮
        if (DOM.markAsNotMasteredBtn) DOM.markAsNotMasteredBtn.addEventListener('click', () => PracticeManager.markAsNotMastered());

    // 选择题模式按钮
        if (DOM.choiceVoiceBtn) DOM.choiceVoiceBtn.addEventListener('click', () => {
        if (typeof VoiceManager !== 'undefined') {
            VoiceManager.speakCurrentWord();
        }
    });

        if (DOM.choiceSkipBtn) DOM.choiceSkipBtn.addEventListener('click', () => PracticeManager.skipWord());

        if (DOM.skipBtn) DOM.skipBtn.addEventListener('click', () => PracticeManager.skipWord());

        if (DOM.voiceBtn) DOM.voiceBtn.addEventListener('click', () => {
        if (typeof VoiceManager !== 'undefined') {
            VoiceManager.speakCurrentWord();
        }
    });

    // 词典查询
        if (DOM.dictSearchBtn) DOM.dictSearchBtn.addEventListener('click', () => {
                if (DOM.dictInput && typeof DictionaryManager !== 'undefined') {
            DictionaryManager.searchWord(DOM.dictInput.value);
        }
    });

        if (DOM.dictInput) {
        DOM.dictInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && typeof DictionaryManager !== 'undefined') {
                DictionaryManager.searchWord(DOM.dictInput.value);
            }
        });
    }

    // 搜索功能
        if (DOM.searchInput) {
        DOM.searchInput.addEventListener('input', Utils.debounce(() => {
            WordManager.renderWordList(DOM.searchInput.value);
        }, 300));
    }

    // 结果弹窗按钮
        if (DOM.reviewWrongBtn) DOM.reviewWrongBtn.addEventListener('click', () => PracticeManager.reviewWrongWords());

        if (DOM.newPracticeBtn) DOM.newPracticeBtn.addEventListener('click', () => PracticeManager.startNewPractice());

        if (DOM.closeModalBtn) DOM.closeModalBtn.addEventListener('click', () => {
                if (DOM.resultModal) DOM.resultModal.classList.remove('active');
    });

    // 编辑单词按钮
        if (DOM.editCancelBtn) DOM.editCancelBtn.addEventListener('click', () => {
                if (DOM.editWordModal) DOM.editWordModal.classList.remove('active');
    });

        if (DOM.editWordForm) {
        DOM.editWordForm.addEventListener('submit', function(e) {
            e.preventDefault();
            if (typeof WordEditor !== 'undefined') {
                WordEditor.saveEdit();
            }
        });
    }

    // ==================== 批量操作按钮 ====================
        if (DOM.selectAllBtn) DOM.selectAllBtn.addEventListener('click', () => {
        AppState.wordList.forEach(w => w.selected = true);
        WordManager.renderWordList(WordManager.currentFilter);
        Utils.saveToLocalStorage();
        updateStatistics();
        updatePracticeCountMax();
    });

        if (DOM.deselectAllBtn) DOM.deselectAllBtn.addEventListener('click', () => {
        AppState.wordList.forEach(w => w.selected = false);
        WordManager.renderWordList(WordManager.currentFilter);
        Utils.saveToLocalStorage();
        updateStatistics();
        updatePracticeCountMax();
    });

    // ==================== 导出按钮 ====================
        if (DOM.exportSelectedBtn) DOM.exportSelectedBtn.addEventListener('click', () => {
        if (typeof ExportManager !== 'undefined') {
            ExportManager.exportSelectedWords();
        }
    });

        if (DOM.exportAllBtn) DOM.exportAllBtn.addEventListener('click', () => {
        if (typeof ExportManager !== 'undefined') {
            ExportManager.exportAllWords();
        }
    });

        if (DOM.exportWrongBtn) DOM.exportWrongBtn.addEventListener('click', () => {
        if (typeof ExportManager !== 'undefined') {
            ExportManager.exportWrongWords();
        }
    });

    // ==================== 错题本按钮 ====================
        if (DOM.practiceWrongBtn) DOM.practiceWrongBtn.addEventListener('click', () => {
        if (typeof PracticeManager !== 'undefined') {
            PracticeManager.practiceWrongWords();
        }
    });

        if (DOM.clearMasteredBtn) DOM.clearMasteredBtn.addEventListener('click', () => {
        if (typeof WrongBookManager !== 'undefined') {
            WrongBookManager.clearMasteredWrongWords();
        }
    });

    // ==================== 分组管理按钮 ====================
        if (DOM.createGroupBtn) DOM.createGroupBtn.addEventListener('click', () => {
        if (typeof GroupManager !== 'undefined') {
            GroupManager.createNewGroup();
        }
    });

        if (DOM.addSelectedToGroupBtn) DOM.addSelectedToGroupBtn.addEventListener('click', () => {
        if (typeof GroupManager !== 'undefined') {
            GroupManager.addSelectedWordsToGroup();
        }
    });

        if (DOM.closeGroupManageBtn) DOM.closeGroupManageBtn.addEventListener('click', () => {
                if (DOM.groupManageModal) DOM.groupManageModal.classList.remove('active');
    });
        if (DOM.closeGroupManageTopBtn) DOM.closeGroupManageTopBtn.addEventListener('click', () => {
                if (DOM.groupManageModal) DOM.groupManageModal.classList.remove('active');
    });
        if (DOM.groupManageModal) DOM.groupManageModal.addEventListener('click', (event) => {
                if (event.target === DOM.groupManageModal) DOM.groupManageModal.classList.remove('active');
    });
        document.addEventListener('keydown', (event) => {
                if (event.key === 'Escape' && DOM.groupManageModal?.classList.contains('active')) {
                    DOM.groupManageModal.classList.remove('active');
                }
    });

        if (DOM.removeSelectedWordsBtn) DOM.removeSelectedWordsBtn.addEventListener('click', () => {
        if (typeof GroupManager !== 'undefined') {
            GroupManager.removeSelectedWordsFromGroup();
        }
    });

    // ==================== 练习设置按钮 ====================
    if (DOM.randomPracticeBtn) DOM.randomPracticeBtn.addEventListener('click', () => {
        if (typeof PracticeManager !== 'undefined') {
            PracticeManager.randomPractice();
        }
    });

    if (DOM.practiceWrongOnlyBtn) DOM.practiceWrongOnlyBtn.addEventListener('click', () => {
        if (typeof PracticeManager !== 'undefined') {
            PracticeManager.practiceWrongOnly();
        }
    });

    if (DOM.practiceScope) {
        DOM.practiceScope.addEventListener('change', () => {
            const val = DOM.practiceScope.value;
            const isGroup = val === 'group';
            const isSmallGroup = val === 'small-group';

            if (DOM.groupSelectionContainer) {
                DOM.groupSelectionContainer.style.display = (isGroup || isSmallGroup) ? 'block' : 'none';
            }
            if (isSmallGroup && DOM.practiceGroupSelect?.value) {
                const event = new Event('change');
                DOM.practiceGroupSelect.dispatchEvent(event);
            } else {
                if (DOM.smallGroupSelectionContainer) {
                    DOM.smallGroupSelectionContainer.style.display = 'none';
                }
            }
            if (typeof GroupManager !== 'undefined') GroupManager.updateGroupSelections();
            updatePracticeCountMax();
        });
    }

    // 分组选择变化时检查小分组
    if (DOM.practiceGroupSelect) {
        DOM.practiceGroupSelect.addEventListener('change', () => {
            const groupId = parseInt(DOM.practiceGroupSelect.value);
            const smallGroupSelect = DOM.practiceSmallGroupSelect;

            if (DOM.practiceScope?.value !== 'small-group') { updatePracticeCountMax(); return; }
            if (!groupId || !DOM.smallGroupSelectionContainer) {
                if (DOM.smallGroupSelectionContainer) DOM.smallGroupSelectionContainer.style.display = 'none';
                return;
            }

            const settings = SmallGroupManager.getGroupSettings(groupId);
            if (settings && settings.groups && settings.groups.length > 0) {
                if (DOM.smallGroupSelectionContainer) DOM.smallGroupSelectionContainer.style.display = 'block';
                smallGroupSelect.innerHTML = '<option value="">整个分组</option>';
                settings.groups.forEach(sg => {
                    smallGroupSelect.innerHTML += `<option value="${sg.id}">${sg.name} (${sg.words.length}词)</option>`;
                });
            } else {
                if (DOM.smallGroupSelectionContainer) DOM.smallGroupSelectionContainer.style.display = 'none';
                smallGroupSelect.innerHTML = '<option value="">整个分组</option>';
            }
            updatePracticeCountMax();
        });
    }
    if (DOM.practiceSmallGroupSelect) DOM.practiceSmallGroupSelect.addEventListener('change', updatePracticeCountMax);
    if (DOM.practiceCount) DOM.practiceCount.addEventListener('change', () => {
        const max = getPracticePoolCount() || 1;
        let value = Math.max(1, parseInt(DOM.practiceCount.value) || 1);
        DOM.practiceCount.value = String(Math.min(value, max));
    });
    const adjustPracticeCount = (delta) => {
        const max = getPracticePoolCount() || 1;
        const current = parseInt(DOM.practiceCount?.value) || 1;
        if (DOM.practiceCount) DOM.practiceCount.value = String(Math.max(1, Math.min(max, current + delta)));
    };
    if (DOM.practiceCountMinus) DOM.practiceCountMinus.addEventListener('click', () => adjustPracticeCount(-10));
    if (DOM.practiceCountPlus) DOM.practiceCountPlus.addEventListener('click', () => adjustPracticeCount(10));

    // ==================== 导出模态框按钮 ====================
    if (DOM.exportCancelBtn) DOM.exportCancelBtn.addEventListener('click', () => {
        if (DOM.exportModal) DOM.exportModal.classList.remove('active');
    });

    if (DOM.exportConfirmBtn) DOM.exportConfirmBtn.addEventListener('click', () => {
        if (typeof ExportManager !== 'undefined') {
            ExportManager.confirmExport();
        }
    });

    // ==================== 重命名模态框按钮 ====================
    if (DOM.renameCancelBtn) DOM.renameCancelBtn.addEventListener('click', () => {
        if (DOM.renameGroupModal) DOM.renameGroupModal.classList.remove('active');
    });

    if (DOM.renameConfirmBtn) DOM.renameConfirmBtn.addEventListener('click', () => {
        if (typeof GroupManager !== 'undefined') {
            GroupManager.confirmRenameGroup();
        }
    });

    // ==================== 其他按钮 ====================
    if (DOM.testVoiceBtn) DOM.testVoiceBtn.addEventListener('click', () => {
        if (typeof VoiceManager !== 'undefined') {
            VoiceManager.testVoice();
        }
    });

        if (DOM.clearSearchBtn) DOM.clearSearchBtn.addEventListener('click', () => {
                if (DOM.searchInput) {
            DOM.searchInput.value = '';
            WordManager.renderWordList();
        }
    });

    // ==================== 间隔重复按钮 ====================
        if (DOM.dailyGoalTarget) DOM.dailyGoalTarget.addEventListener('change', () => {
        localStorage.setItem('wordLearnerDailyGoal', DOM.dailyGoalTarget.value);
        updateDailyGoalDisplay();
    });
    if (DOM.dailyGoalPracticeBtn) DOM.dailyGoalPracticeBtn.addEventListener('click', () => {
        const target = Number(DOM.dailyGoalTarget.value) || 20;
        const today = Utils.formatDateKey();
        const completed = (AppState.learningHistory || []).reduce((sum, session) => {
            if (!session.date || !session.date.startsWith(today)) return sum;
            return sum + (Number(session.correct) || 0) + (Number(session.incorrect) || 0);
        }, 0);
        const amount = Math.max(1, target - completed);
        if (DOM.practiceCount) DOM.practiceCount.value = String(Math.min(amount, AppState.wordList.length || amount));
        switchTab('practice');
        Utils.showNotification(`已设置今日练习 ${Math.min(amount, AppState.wordList.length || amount)} 题`, 'info');
    });

    if (DOM.srFilterDueBtn) DOM.srFilterDueBtn.addEventListener('click', () => {
        if (typeof SpacedRepetition !== 'undefined') {
            const dueWords = SpacedRepetition.getDueWords(AppState.wordList);
            WordManager.renderWordList();
            Utils.showNotification(`今天有 ${dueWords.length} 个单词待复习`, 'info');
        }
    });

        if (DOM.srResetBtn) DOM.srResetBtn.addEventListener('click', () => {
        if (confirm('确定要重置所有单词的复习数据吗?')) {
            if (typeof SpacedRepetition !== 'undefined') {
                AppState.wordList.forEach(w => { w.reviewData = SpacedRepetition.initReviewData([w])[0]?.reviewData; });
                Utils.saveToLocalStorage();
                if (typeof WordManager !== 'undefined' && WordManager.updateSRStats) {
                    WordManager.updateSRStats();
                }
                Utils.showNotification('所有单词复习数据已重置', 'info');
            }
        }
    });

    // ==================== 智能导入/文件导入按钮 ====================

    // 拼写提示按钮
        if (DOM.helpLetterBtn) DOM.helpLetterBtn.addEventListener('click', () => {
        if (typeof PracticeManager !== 'undefined' && PracticeManager.helpNextLetter) {
            PracticeManager.helpNextLetter();
        }
    });

    // ==================== 数据管理按钮 ====================
        if (DOM.exportBackupBtn) DOM.exportBackupBtn.addEventListener('click', () => {
        if (typeof Utils !== 'undefined' && Utils.exportBackup) {
            Utils.exportBackup();
        }
    });

        if (DOM.importBackupBtn) DOM.importBackupBtn.addEventListener('click', () => {
        if (DOM.backupFileInput) DOM.backupFileInput.click();
    });

        if (DOM.backupFileInput) DOM.backupFileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (typeof Utils !== 'undefined' && Utils.importBackup) {
            Utils.importBackup(file, (success) => {
                DOM.backupFileInput.value = '';
            });
        }
    });

        if (DOM.clearAllDataBtn) DOM.clearAllDataBtn.addEventListener('click', () => {
        if (confirm('⚠️ 确定要清除所有数据吗?\n\n此操作会删除所有单词、分组和练习记录!\n建议先导出备份。')) {
            if (confirm('二次确认:真的要清除全部数据吗?')) {
                if (typeof Utils !== 'undefined') {
                    try {
                        localStorage.clear();
                        Utils.showNotification('所有数据已清除,页面即将刷新', 'warning');
                        setTimeout(() => location.reload(), 1500);
                    } catch (e) {
                        Utils.showNotification('清除失败', 'error');
                    }
                }
            }
        }
    });

    // ==================== 闪卡模式按钮 ====================
    if (DOM.flashcard) {
        // 卡片点击由 renderFlashcard 内部处理，此处不绑定
    }

    if (DOM.flashcardKnowBtn) DOM.flashcardKnowBtn.addEventListener('click', () => {
        if (typeof PracticeManager !== 'undefined' && PracticeManager.flashcardResult) {
            PracticeManager.flashcardResult('know');
        }
    });

    if (DOM.flashcardDontKnowBtn) DOM.flashcardDontKnowBtn.addEventListener('click', () => {
        if (typeof PracticeManager !== 'undefined' && PracticeManager.flashcardResult) {
            PracticeManager.flashcardResult('dontknow');
        }
    });

    if (DOM.flashcardHalfBtn) DOM.flashcardHalfBtn.addEventListener('click', () => {
        if (typeof PracticeManager !== 'undefined' && PracticeManager.flashcardResult) {
            PracticeManager.flashcardResult('half');
        }
    });

    // 闪卡朗读按钮
    if (DOM.flashcardVoiceBtn) {
        DOM.flashcardVoiceBtn.addEventListener('click', () => {
            if (typeof VoiceManager !== 'undefined' && typeof PracticeManager !== 'undefined') {
                const word = PracticeManager.getCurrentWord();
                if (word) VoiceManager.speak(word.word);
            }
        });
    }

    // ==================== 听写模式按钮 ====================
    if (DOM.dictationReplayBtn) {
        DOM.dictationReplayBtn.addEventListener('click', () => {
            if (typeof VoiceManager !== 'undefined') {
                VoiceManager.speakCurrentWord();
            }
        });
    }

    // 渲染初始单词列表
    WordManager.renderWordList();

    // 渲染历史记录
    if (typeof HistoryManager !== 'undefined') {
        HistoryManager.renderHistory();
    }

    // 更新初始统计
    updateStatistics();
    updatePracticeCountMax();

    // 初始化间隔重复进度
    if (typeof WordManager !== 'undefined' && WordManager.updateSRStats) {
        WordManager.updateSRStats();
    }

    // 绘制学习趋势
    if (typeof drawTrendChart !== 'undefined') {
        drawTrendChart();
    }

    // 初始化通知提醒
    if (typeof NotificationManager !== 'undefined') {
        NotificationManager.init();
        NotificationManager.renderSettings();
    }

    // 显示欢迎信息
    const version = '0.04';
    if (window.GaokaoWordsData) {
        Utils.showNotification('我的记词 - 间隔重复 + 智能导入就绪 🦞', 'success');
    }

    // 隐藏启动加载屏幕
    const splash = DOM.appSplash;
    if (splash) {
        splash.classList.add('fade-out');
        setTimeout(() => splash.classList.add('hidden'), 500);
    }
    // 显示主界面
    const mainContainer = document.querySelector('.main-container');
    if (mainContainer) mainContainer.style.display = '';

    // 初始化时检查听写模式是否已选中，隐藏练习方向
    if (DOM.practiceMode) {
        DOM.practiceMode.dispatchEvent(new Event('change'));
    }

    const savePracticeSettings = () => {
        const values = {};
        practiceSettingIds.forEach(id => {
            const el = document.getElementById(id);
            if (el) values[id] = el.type === 'checkbox' ? el.checked : el.value;
        });
        try { localStorage.setItem('practiceSettings', JSON.stringify(values)); } catch (e) {}
    };
    practiceSettingIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.addEventListener('change', savePracticeSettings); el.addEventListener('input', savePracticeSettings); }
    });
}

// 学习打卡(连续学习天数)
function updateStreakDisplay() {
    const container = DOM.streakContainer;
    if (!container) return;

    let streakData;
    try {
        streakData = JSON.parse(localStorage.getItem('learningStreak') || '{}');
    } catch (e) {
        streakData = {};
    }

    const today = Utils.formatDateKey();

    // 检查今天是否已打卡(学习历史不为空且最后一条在今天)
    const history = AppState.learningHistory || [];
    const todayHasStudy = history.some(s => s.date && s.date.startsWith(today));

    if (todayHasStudy) {
        streakData[today] = true;
        try { localStorage.setItem('learningStreak', JSON.stringify(streakData)); } catch (e) {}
    }

    // 计算连续天数
    let streak = 0;
    const d = new Date();
    while (true) {
        const key = Utils.formatDateKey(d);
        if (streakData[key]) {
            streak++;
            d.setDate(d.getDate() - 1);
        } else {
            break;
        }

    }

    // 显示连续7天打卡日历
    let calHtml = '';
    const today2 = new Date();
    for (let i = 6; i >= 0; i--) {
        const d2 = new Date(today2);
        d2.setDate(d2.getDate() - i);
        const key = Utils.formatDateKey(d2);
        const checked = streakData[key];
        const isToday = i === 0;
        const dayName = ['日', '一', '二', '三', '四', '五', '六'][d2.getDay()];
        calHtml += `<span style="display: inline-flex; flex-direction: column; align-items: center; margin: 0 3px; opacity: ${isToday ? 1 : 0.7};">
            <span style="font-size: 18px;">${checked ? '✅' : (isToday ? '⏳' : '⬜')}</span>
            <span style="font-size: 9px; color: var(--text-secondary);">${dayName}</span>
        </span>`;
    }

    const fireEmoji = streak >= 3 ? '🔥' : (streak >= 1 ? '💪' : '😴');
    const headerStreak = document.getElementById('headerStreak');
    if (headerStreak) headerStreak.textContent = String(streak);
    container.innerHTML = `
        <div style="margin-bottom: 8px;">
            ${calHtml}
        </div>
        <div style="font-size: 20px; font-weight: bold;">
            ${fireEmoji} 连续学习 <span style="color: var(--primary-color);">${streak}</span> 天
        </div>
        <div style="font-size: 11px; margin-top: 4px;">
            ${todayHasStudy ? '✅ 今日已打卡' : '开始练习即可完成今日打卡'}
        </div>
    `;
}

// ==================== 启动应用 ====================
document.addEventListener('DOMContentLoaded', initializeApp);

// Android 原生返回键桥接：优先关闭当前打开的弹窗/工作台
window.__handleAndroidBack = function() {
    const activeConfirm = document.getElementById('confirmModal');
    if (activeConfirm?.classList.contains('active')) {
        document.getElementById('confirmModalCancel')?.click();
        return true;
    }
    const workbench = document.getElementById('wordWorkbench');
    if (workbench && !workbench.hidden && typeof WordWorkbench !== 'undefined') {
        WordWorkbench.close();
        return true;
    }
    const viewer = document.getElementById('wrongBookViewer');
    if (viewer && !viewer.hidden && typeof WrongBookViewer !== 'undefined') {
        WrongBookViewer.close();
        return true;
    }
    for (const id of ['appearanceModal', 'editWordModal', 'renameGroupModal', 'exportModal', 'groupManageModal', 'resultModal']) {
        const modal = document.getElementById(id);
        if (modal?.classList.contains('active')) {
            modal.classList.remove('active');
            document.body.style.overflow = '';
            return true;
        }
    }
    if (DOM.practiceModal?.classList.contains('active')) {
        DOM.endPracticeBtn?.click();
        return true;
    }
    if (typeof StudyNotes !== 'undefined' && StudyNotes.page && !StudyNotes.page.hidden) {
        StudyNotes.close();
        return true;
    }
    return false;
};
