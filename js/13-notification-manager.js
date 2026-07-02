// ==================== 13-notification-manager.js ====================
// PWA 学习提醒管理器（浏览器通知 + Service Worker）

const NotificationManager = {
    KEY: 'notificationSettings',
    TIMER_KEY: 'notificationTimers',

    // 默认设置
    defaults: {
        enabled: false,
        reviewInterval: 60,        // 复习提醒间隔（分钟）
        dailyReminder: '20:00',    // 每日打卡提醒时间
        remindDueWords: true,      // 到期单词提醒
        remindReview: true,        // 定期复习提醒（可选）
        remindDaily: true,         // 每日打卡提醒（可选）
        soundEnabled: true,        // 通知时播放声音
        lastReminded: null,        // 上次提醒时间
        dailyLastDate: null        // 上次每日提醒日期
    },

    // 加载设置
    load() {
        try {
            const saved = JSON.parse(localStorage.getItem(this.KEY) || 'null');
            return { ...this.defaults, ...saved };
        } catch (e) {
            return { ...this.defaults };
        }
    },

    // 保存设置
    save(settings) {
        try {
            localStorage.setItem(this.KEY, JSON.stringify(settings));
        } catch (e) {
            console.warn('保存通知设置失败:', e);
        }
    },

    // 检测是否为 APK WebView 环境（file:// 协议 + AndroidNotification 桥）
    _isAPK() {
        return window.location.protocol === 'file:' &&
               typeof AndroidNotification !== 'undefined' &&
               AndroidNotification !== null;
    },

    // 检查当前环境通知是否可用
    _isNotificationAvailable() {
        if (this._isAPK()) {
            return AndroidNotification.isSupported();
        }
        return 'Notification' in window;
    },

    // 检查通知权限状态
    _checkPermission() {
        if (this._isAPK()) {
            return AndroidNotification.hasPermission();
        }
        return Notification.permission === 'granted';
    },

    // 初始化（请求权限 + 恢复定时器）
    async init() {
        const settings = this.load();
        if (!settings.enabled) return false;

        if (!this._isNotificationAvailable()) return false;

        if (this._checkPermission()) {
            if (!this._isAPK()) this._ensureSWRegistration();
            this._restoreTimers(settings);
            return true;
        }

        if (this._isAPK()) {
            AndroidNotification.requestPermission();
            return false;
        }

        if (Notification.permission === 'default') {
            const result = await Notification.requestPermission();
            if (result === 'granted') {
                this._ensureSWRegistration();
                this._restoreTimers(settings);
                return true;
            }
        }
        return false;
    },

    // Android 原生权限回调（由 Java 端 `AndroidNotification.onPermissionResult` 调用）
    _onPermissionGranted() {
        const settings = this.load();
        if (settings.enabled) {
            this._restoreTimers(settings);
            AppState.showToast('通知权限已授予，提醒功能可用', 'success');
        } else {
            // toggle() 时未保存 enabled=true，权限回调后补激活
            settings.enabled = true;
            this.save(settings);
            this._restoreTimers(settings);
            this.init().then(() => {
                AppState.showToast('通知权限已授予，提醒功能已开启', 'success');
            });
        }
    },

    // 启用/禁用
    async toggle(enabled) {
        const settings = this.load();
        settings.enabled = enabled;
        this.save(settings);

        if (enabled) {
            // APK 环境走原生权限
            if (this._isAPK()) {
                if (!AndroidNotification.hasPermission()) {
                    AndroidNotification.requestPermission();
                    AppState.showToast('请在通知弹窗中允许', 'info');
                    return false;  // 不保存 false，等回调处理
                }
                settings.enabled = true;
                this.save(settings);
                await this.init();
                AppState.showToast('学习提醒已开启', 'success');
                return true;
            }

            // 浏览器权限
            if (!('Notification' in window)) {
                AppState.showToast('此浏览器不支持通知功能', 'error');
                settings.enabled = false;
                this.save(settings);
                return false;
            }
            if (Notification.permission === 'denied') {
                AppState.showToast('通知已被浏览器阻止，请在浏览器设置中允许', 'error');
                settings.enabled = false;
                this.save(settings);
                return false;
            }
            if (Notification.permission === 'default') {
                const result = await Notification.requestPermission();
                if (result !== 'granted') {
                    AppState.showToast('通知权限被拒绝', 'error');
                    settings.enabled = false;
                    this.save(settings);
                    return false;
                }
            }
            await this.init();
            AppState.showToast('✅ 学习提醒已开启', 'success');
        } else {
            this._clearAllTimers();
            AppState.showToast('学习提醒已关闭', 'info');
        }
        return enabled;
    },

    // 更新提醒间隔
    setReviewInterval(minutes) {
        const settings = this.load();
        settings.reviewInterval = Math.max(1, Math.min(1440, minutes));
        this.save(settings);
        if (settings.enabled && settings.remindReview) {
            this._restoreTimers(settings);
        }
    },

    // 设置每日提醒时间
    setDailyReminder(time) {
        const settings = this.load();
        settings.dailyReminder = time;
        this.save(settings);
        if (settings.enabled) {
            this.scheduleDailyReminder(settings);
        }
    },

    // 发送复习提醒
    sendReviewReminder() {
        const now = new Date();
        const settings = this.load();
        if (!settings.enabled) return;

        // 防重复（同一天同一小时不重复）
        const key = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}`;
        if (settings.lastReminded === key) return;
        settings.lastReminded = key;
        this.save(settings);

        // 统计待复习单词数
        let dueCount = 0;
        let dueText = '';
        if (typeof SpacedRepetition !== 'undefined' && AppState.wordList.length > 0) {
            const stats = SpacedRepetition.getStats(AppState.wordList);
            dueCount = stats.dueToday || 0;
            dueText = dueCount > 0 ? `，${dueCount} 个单词待复习` : '';
        }

        // 显示通知
        this._showNotification('📚 该复习啦！', `已经学习了一段时间${dueText}，来练几个单词吧！`);
    },

    // 每日打卡提醒
    scheduleDailyReminder(settings) {
        const s = settings || this.load();
        if (!s.enabled || !s.remindDaily) return;

        const now = new Date();
        const [h, m] = (s.dailyReminder || '20:00').split(':').map(Number);
        const target = new Date(now);
        target.setHours(h, m, 0, 0);

        // 如果今天已过目标时间，设为明天
        if (now > target) {
            target.setDate(target.getDate() + 1);
        }

        const delay = target.getTime() - now.getTime();
        const timers = this._getTimers();

        // 清除旧的每日提醒
        if (timers.dailyTimer) {
            clearTimeout(timers.dailyTimer);
        }

        timers.dailyTimer = setTimeout(() => {
            // 检查今天是否学习过
            const history = AppState.learningHistory || [];
            const today = new Date().toISOString().split('T')[0];
            const hasStudied = history.some(s => s.date && s.date.startsWith(today));

            if (!hasStudied) {
                this._showNotification('⏰ 今天还没学习！', `已经 ${s.dailyReminder} 了，今天的打卡还没完成哦！`);
            }

            // 调度明天的
            this.scheduleDailyReminder(this.load());
        }, delay);

        this._saveTimers(timers);
    },

    // 启动复习定时器（基于间隔）
    startReviewTimer(settings) {
        const s = settings || this.load();
        if (!s.enabled || !s.remindReview) return;

        const timerId = `review_${Date.now()}`;
        const delay = (s.reviewInterval || 60) * 60 * 1000;

        const timers = this._getTimers();
        // 清除旧复习定时器
        if (timers.reviewTimer) {
            clearTimeout(timers.reviewTimer);
        }

        timers.reviewTimer = setTimeout(() => {
            this.sendReviewReminder();
            // 递归调度下一个
            this.startReviewTimer(this.load());
        }, delay);

        timers.reviewTimerId = timerId;
        this._saveTimers(timers);
    },

    // 检查到期单词（在练习后调用）
    checkDueWords() {
        const settings = this.load();
        if (!settings.enabled || !settings.remindDueWords) return;
        if (typeof SpacedRepetition === 'undefined' || AppState.wordList.length === 0) return;

        const stats = SpacedRepetition.getStats(AppState.wordList);
        if (stats.dueToday >= 5) {
            this._showNotification(
                '📖 待复习单词',
                `你有 ${stats.dueToday} 个单词到期需要复习！`
            );
        }
    },

    // ---- 内部方法 ----
    _showNotification(title, body) {
        // APK 环境：走原生通知桥（最可靠，后台/锁屏都能弹）
        if (this._isAPK()) {
            if (AndroidNotification.hasPermission()) {
                try {
                    AndroidNotification.showNotification(title, body);
                } catch (e) {
                    console.error('原生通知失败:', e);
                }
            }
            return;
        }

        // 浏览器 PWA 环境
        if (!('Notification' in window) || Notification.permission !== 'granted') return;

        // 通过 ServiceWorkerRegistration.showNotification() 弹出通知
        if (navigator.serviceWorker) {
            navigator.serviceWorker.ready.then(registration => {
                registration.showNotification(title, {
                    body: body,
                    icon: '/icons/icon.svg',
                    badge: '/icons/icon.svg',
                    tag: 'word-learning-' + Date.now(),
                    requireInteraction: true,
                    vibrate: [200, 100, 200],
                    data: { url: '/index.html' }
                });
            }, () => {
                // SW ready 超时/失败，降级
                this._fallbackNotification(title, body);
            });
        } else {
            this._fallbackNotification(title, body);
        }
    },

    // 兜底：页面级通知（仅在页面前台时有效）
    _fallbackNotification(title, body) {
        try {
            new Notification(title, {
                body: body,
                icon: '/icons/icon.svg',
                tag: 'word-learning-' + Date.now(),
                requireInteraction: true
            });
        } catch (e) {}
    },

    // 确保 SW 已注册（注册过就跳过，不等待激活）
    _ensureSWRegistration() {
        if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
            navigator.serviceWorker.getRegistration().then(reg => {
                if (!reg) {
                    navigator.serviceWorker.register('/service-worker.js').catch(() => {});
                }
            }).catch(() => {});
        }
    },

    _getTimers() {
        try {
            return JSON.parse(sessionStorage.getItem(this.TIMER_KEY) || '{}');
        } catch (e) {
            return {};
        }
    },

    _saveTimers(timers) {
        try {
            sessionStorage.setItem(this.TIMER_KEY, JSON.stringify(timers));
        } catch (e) {}
    },

    _restoreTimers(settings) {
        this._clearAllTimers();
        this.startReviewTimer(settings);
        this.scheduleDailyReminder(settings);
    },

    _clearAllTimers() {
        const timers = this._getTimers();
        if (timers.reviewTimer) clearTimeout(timers.reviewTimer);
        if (timers.dailyTimer) clearTimeout(timers.dailyTimer);
        try { sessionStorage.removeItem(this.TIMER_KEY); } catch (e) {}
    },

    // 更新提醒设置UI
    renderSettings() {
        const container = DOM.notificationSettings;
        if (!container) return;

        const settings = this.load();

        container.innerHTML = `
            <div class="panel notification-settings-panel">
                <h2>🔔 学习提醒</h2>

                <div class="notification-option">
                    <label class="switch-label">
                        <span>启用学习提醒</span>
                        <label class="switch">
                            <input type="checkbox" id="notifEnabled" ${settings.enabled ? 'checked' : ''}>
                            <span class="slider"></span>
                        </label>
                    </label>
                    <p class="option-desc">开启后，系统会在后台定期提醒你复习单词</p>
                </div>

                <div class="notification-option" id="notifAdvancedOptions" style="${settings.enabled ? '' : 'opacity: 0.5; pointer-events: none;'}">

                    <label class="switch-label">
                        <span>⏰ 复习提醒间隔</span>
                        <label class="switch">
                            <input type="checkbox" id="notifRemindReview" ${settings.remindReview ? 'checked' : ''}>
                            <span class="slider"></span>
                        </label>
                    </label>
                    <p class="option-desc">定期推送复习提醒（关闭后不会弹复习通知）</p>
                    <div id="notifReviewSection" style="margin-top: 8px;${settings.remindReview ? '' : ' display: none;'}">
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <input type="range" id="notifInterval" min="1" max="1440" value="${settings.reviewInterval}" step="5" style="flex: 1;">
                            <span id="notifIntervalLabel" style="font-size: 14px; min-width: 65px; color: var(--text-secondary); white-space: nowrap;">
                                ${settings.reviewInterval < 60 ? settings.reviewInterval + ' 分钟' : (settings.reviewInterval / 60).toFixed(0) + ' 小时'}
                            </span>
                        </div>
                        <p class="option-desc">每隔多长时间提醒一次（1~1440分钟）</p>
                    </div>

                    <label class="switch-label" style="margin-top: 15px;">
                        <span>📅 每日打卡提醒</span>
                        <label class="switch">
                            <input type="checkbox" id="notifRemindDaily" ${settings.remindDaily ? 'checked' : ''}>
                            <span class="slider"></span>
                        </label>
                    </label>
                    <p class="option-desc">每天固定时间提醒学习打卡</p>
                    <div id="notifDailySection" style="margin-top: 8px;${settings.remindDaily ? '' : ' display: none;'}">
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <input type="time" id="notifDailyTime" value="${settings.dailyReminder}"
                                   style="padding: 8px 12px; border: 1px solid var(--border-color); border-radius: 6px; background: var(--card-bg); color: var(--text-color); font-size: 14px;">
                        </div>
                        <p class="option-desc">每天这个时间如果还没学习，会提醒你</p>
                    </div>

                    <label class="switch-label" style="margin-top: 15px;">
                        <span>📚 到期单词提醒</span>
                        <label class="switch">
                            <input type="checkbox" id="notifDueWords" ${settings.remindDueWords ? 'checked' : ''}>
                            <span class="slider"></span>
                        </label>
                    </label>
                    <p class="option-desc">练习结束后如果有5个以上单词到期，自动提醒复习</p>

                    <div style="margin-top: 15px;">
                        <button id="testNotificationBtn" class="btn btn-primary btn-small">
                            🔔 测试通知
                        </button>
                    </div>
                </div>

                <div id="notifPermissionStatus" style="margin-top: 12px; font-size: 12px; color: var(--text-secondary);">
                    通知权限：${!('Notification' in window) ? '❌ 浏览器不支持' :
                                  Notification.permission === 'granted' ? '✅ 已授权' :
                                  Notification.permission === 'denied' ? '❌ 已被阻止' : '⏳ 未请求'}
                </div>
            </div>
        `;

        this._bindEvents();
    },

    _bindEvents() {
        // 启用开关
        const toggle = document.getElementById('notifEnabled');
        if (toggle) {
            toggle.addEventListener('change', () => {
                this.toggle(toggle.checked);
                this.renderSettings(); // 刷新
            });
        }

        // 间隔滑块
        const slider = document.getElementById('notifInterval');
        const label = document.getElementById('notifIntervalLabel');
        if (slider && label) {
            slider.addEventListener('input', () => {
                const val = parseInt(slider.value);
                label.textContent = val < 60 ? val + ' 分钟' : (val / 60).toFixed(0) + ' 小时';
            });
            slider.addEventListener('change', () => {
                this.setReviewInterval(parseInt(slider.value));
            });
        }

        // 复习提醒开关
        const remindReview = document.getElementById('notifRemindReview');
        if (remindReview) {
            remindReview.addEventListener('change', () => {
                const settings = this.load();
                settings.remindReview = remindReview.checked;
                this.save(settings);
                const section = document.getElementById('notifReviewSection');
                if (section) section.style.display = remindReview.checked ? '' : 'none';
                if (settings.enabled) this._restoreTimers(settings);
            });
        }

        // 每日打卡开关
        const remindDaily = document.getElementById('notifRemindDaily');
        if (remindDaily) {
            remindDaily.addEventListener('change', () => {
                const settings = this.load();
                settings.remindDaily = remindDaily.checked;
                this.save(settings);
                const section = document.getElementById('notifDailySection');
                if (section) section.style.display = remindDaily.checked ? '' : 'none';
                if (settings.enabled) this._restoreTimers(settings);
            });
        }

        // 每日提醒时间
        const timeInput = document.getElementById('notifDailyTime');
        if (timeInput) {
            timeInput.addEventListener('change', () => {
                this.setDailyReminder(timeInput.value);
            });
        }

        // 到期单词开关
        const dueWords = document.getElementById('notifDueWords');
        if (dueWords) {
            dueWords.addEventListener('change', () => {
                const settings = this.load();
                settings.remindDueWords = dueWords.checked;
                this.save(settings);
            });
        }

        // 测试通知
        const testBtn = document.getElementById('testNotificationBtn');
        if (testBtn) {
            testBtn.addEventListener('click', () => {
                this._showNotification(
                    '🔔 学习提醒测试',
                    '这是单词学习系统的通知测试！如果你看到这条消息，通知功能正常工作。'
                );
                AppState.showToast('已发送测试通知', 'info');
            });
        }
    }
};

// 对外暴露
if (typeof window !== 'undefined') {
    window.NotificationManager = NotificationManager;
}