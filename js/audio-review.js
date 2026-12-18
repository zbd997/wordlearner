// 随身听词 / 磨耳朵模式：自动朗读 → 停顿回忆 → 展示释义与学习笔记 → 自动下一词
const AudioReview = {
    queue: [],
    idx: 0,
    playing: false,
    revealed: false,
    phase: 'idle', // 'idle' | 'speaking' | 'recall' | 'reveal'
    timer: null,
    wakeLock: null,
    config: {
        scope: 'selected',
        repeat: 2,
        pauseSec: 2.5,
        shuffle: false,
        loop: true,
        hideUntilReveal: true
    },

    init() {
        const modal = document.createElement('div');
        modal.id = 'audioReviewModal';
        modal.className = 'audio-review-modal';
        modal.hidden = true;
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'arTitle');
        modal.innerHTML = `
            <div class="ar-sheet">
                <div class="ar-head">
                    <div>
                        <h2 id="arTitle">🎧 随身听词 · 磨耳朵模式</h2>
                        <small>自动朗读 → 停顿回忆 → 核对释义与学习笔记，支持蓝牙耳机切歌</small>
                    </div>
                    <button id="arClose" type="button" class="btn btn-secondary btn-small">关闭 ×</button>
                </div>

                <div class="ar-settings">
                    <label>听词范围<select id="arScope"></select></label>
                    <label>朗读次数<select id="arRepeat">
                        <option value="1">1 次</option>
                        <option value="2" selected>2 次</option>
                        <option value="3">3 次</option>
                    </select></label>
                    <label>回忆停顿<select id="arPause">
                        <option value="1.5">1.5 秒</option>
                        <option value="2.5" selected>2.5 秒</option>
                        <option value="4">4 秒</option>
                        <option value="6">6 秒</option>
                    </select></label>
                    <div class="ar-toggles">
                        <label class="ar-check"><input type="checkbox" id="arHideReveal" checked> 先听回忆再显释义</label>
                        <label class="ar-check"><input type="checkbox" id="arShuffle"> 随机顺序</label>
                        <label class="ar-check"><input type="checkbox" id="arLoop" checked> 循环播放</label>
                    </div>
                </div>

                <div class="ar-stage">
                    <div class="ar-progress-row">
                        <span id="arCounter" class="ar-pill">0 / 0</span>
                        <span id="arPhaseBadge" class="ar-phase-pill">⏸ 待开始</span>
                    </div>
                    <div class="ar-progress-track"><div id="arProgressFill" class="ar-progress-fill"></div></div>

                    <div class="ar-card" id="arCard">
                        <div class="ar-word" id="arWord">暂无词条</div>
                        <div class="ar-phonetic" id="arPhonetic"></div>
                        <div class="ar-meaning-box" id="arMeaningBox">
                            <div class="ar-meaning" id="arMeaning">点击下方「开始听词」或选择词库范围</div>
                            <div class="ar-note" id="arNote" hidden></div>
                        </div>
                    </div>

                    <div class="ar-controls">
                        <button id="arPrev" type="button" class="btn btn-secondary" title="上一词">⏮ 上一词</button>
                        <button id="arPlayToggle" type="button" class="btn btn-primary ar-play-btn">▶️ 开始听词</button>
                        <button id="arNext" type="button" class="btn btn-secondary" title="下一词">⏭ 下一词</button>
                    </div>

                    <div class="ar-secondary-actions">
                        <button id="arSpeakNow" type="button" class="btn btn-secondary btn-small">🔊 重读本词</button>
                        <button id="arRevealNow" type="button" class="btn btn-secondary btn-small">👁️ 显示/隐藏释义</button>
                        <button id="arMarkLearned" type="button" class="btn btn-success btn-small">✓ 标为已掌握</button>
                        <button id="arOpenNote" type="button" class="btn btn-secondary btn-small">📝 记笔记</button>
                    </div>
                </div>
            </div>
        `;
        document.body.append(modal);
        this.modal = modal;

        document.getElementById('arClose').onclick = () => this.close();
        document.getElementById('arScope').onchange = e => { this.config.scope = e.target.value; this.rebuildQueue(); };
        document.getElementById('arRepeat').onchange = e => { this.config.repeat = Number(e.target.value) || 2; };
        document.getElementById('arPause').onchange = e => { this.config.pauseSec = Number(e.target.value) || 2.5; };
        document.getElementById('arHideReveal').onchange = e => { this.config.hideUntilReveal = e.target.checked; this.renderCurrent(); };
        document.getElementById('arShuffle').onchange = e => { this.config.shuffle = e.target.checked; this.rebuildQueue(); };
        document.getElementById('arLoop').onchange = e => { this.config.loop = e.target.checked; };

        document.getElementById('arPlayToggle').onclick = () => this.togglePlay();
        document.getElementById('arPrev').onclick = () => this.step(-1);
        document.getElementById('arNext').onclick = () => this.step(1);
        document.getElementById('arSpeakNow').onclick = () => {
            const w = this.currentWord();
            if (w && typeof VoiceManager !== 'undefined') VoiceManager.speak(w.word);
        };
        document.getElementById('arRevealNow').onclick = () => {
            this.revealed = !this.revealed;
            this.renderCurrent();
        };
        document.getElementById('arMarkLearned').onclick = () => this.toggleMastered();
        document.getElementById('arOpenNote').onclick = () => {
            const w = this.currentWord();
            if (w && typeof StudyNotes !== 'undefined') {
                this.pause();
                this.close();
                StudyNotes.open();
                StudyNotes.openVocabularyWord(w);
            }
        };

        document.addEventListener('keydown', e => {
            if (this.modal.hidden) return;
            if (e.key === 'Escape') { e.preventDefault(); this.close(); }
            else if (e.key === ' ') { e.preventDefault(); this.togglePlay(); }
            else if (e.key === 'ArrowRight') { e.preventDefault(); this.step(1); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); this.step(-1); }
        });

        document.getElementById('openAudioReviewBtn')?.addEventListener('click', () => this.open());
    },

    populateScopes() {
        const sel = document.getElementById('arScope');
        if (!sel) return;
        const prev = this.config.scope;
        sel.replaceChildren();
        sel.add(new Option(`当前选中词 (${AppState.wordList.filter(w => w.selected).length})`, 'selected'));
        sel.add(new Option(`全部词库 (${AppState.wordList.length})`, 'all'));
        sel.add(new Option(`待巩固错题 (${(AppState.wrongWordsBook || []).filter(w => !w.mastered).length})`, 'wrong'));
        const todayQueue = typeof DailyReview !== 'undefined' && Array.isArray(DailyReview._todayReviewQueue) ? DailyReview._todayReviewQueue.length : 0;
        if (todayQueue > 0) sel.add(new Option(`今日复习队列 (${todayQueue})`, 'today'));
        (AppState.groups || []).forEach(g => {
            sel.add(new Option(`词组：${g.name} (${g.wordIndexes.length})`, `group:${g.id}`));
        });
        if ([...sel.options].some(o => o.value === prev)) sel.value = prev;
        else if (AppState.wordList.some(w => w.selected)) sel.value = 'selected';
        else sel.value = 'all';
        this.config.scope = sel.value;
    },

    rebuildQueue() {
        this.pause();
        const scope = this.config.scope;
        let list = [];
        if (scope === 'selected') {
            list = AppState.wordList.filter(w => w.selected);
            if (!list.length) list = [...AppState.wordList];
        } else if (scope === 'all') {
            list = [...AppState.wordList];
        } else if (scope === 'wrong') {
            list = (AppState.wrongWordsBook || []).filter(w => !w.mastered);
        } else if (scope === 'today' && typeof DailyReview !== 'undefined' && DailyReview._todayReviewQueue) {
            list = [...DailyReview._todayReviewQueue];
        } else if (scope.startsWith('group:')) {
            const gid = scope.slice(6);
            const g = (AppState.groups || []).find(x => String(x.id) === gid);
            if (g) list = g.wordIndexes.map(i => AppState.wordList[i]).filter(Boolean);
        }
        if (this.config.shuffle) {
            list = [...list];
            for (let i = list.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [list[i], list[j]] = [list[j], list[i]];
            }
        }
        this.queue = list;
        this.idx = 0;
        this.revealed = !this.config.hideUntilReveal;
        this.phase = 'idle';
        this.renderCurrent();
    },

    currentWord() {
        return this.queue[this.idx] || null;
    },

    open(scope = null) {
        if (scope) this.config.scope = scope;
        this.populateScopes();
        this.rebuildQueue();
        this.modal.hidden = false;
        this.prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        document.getElementById('arClose')?.focus();
    },

    close() {
        this.pause();
        this.modal.hidden = true;
        document.body.style.overflow = this.prevOverflow || '';
    },

    togglePlay() {
        if (this.playing) this.pause();
        else this.play();
    },

    async acquireWakeLock() {
        try {
            if ('wakeLock' in navigator && !this.wakeLock) {
                this.wakeLock = await navigator.wakeLock.request('screen');
            }
        } catch (e) {}
    },

    releaseWakeLock() {
        try { this.wakeLock?.release(); } catch (e) {}
        this.wakeLock = null;
    },

    updateMediaSession(word) {
        if (!('mediaSession' in navigator) || !word) return;
        try {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: word.word,
                artist: word.translation || '我的记词 · 随身听词',
                album: '智能单词学习系统'
            });
            navigator.mediaSession.setActionHandler('play', () => this.play());
            navigator.mediaSession.setActionHandler('pause', () => this.pause());
            navigator.mediaSession.setActionHandler('nexttrack', () => this.step(1));
            navigator.mediaSession.setActionHandler('previoustrack', () => this.step(-1));
        } catch (e) {}
    },

    play() {
        if (!this.queue.length) {
            Utils.showNotification('当前范围内暂无可播放单词，请先添加或导入词库', 'warning');
            return;
        }
        this.playing = true;
        this.acquireWakeLock();
        this.updatePlayButton();
        this.runCycle();
    },

    pause() {
        this.playing = false;
        if (this.timer) { clearTimeout(this.timer); this.timer = null; }
        this.releaseWakeLock();
        if (typeof VoiceManager !== 'undefined') VoiceManager.stopAllAudio();
        this.phase = 'idle';
        this.updatePlayButton();
        this.updatePhaseBadge();
    },

    step(delta) {
        if (!this.queue.length) return;
        if (this.timer) { clearTimeout(this.timer); this.timer = null; }
        if (typeof VoiceManager !== 'undefined') VoiceManager.stopAllAudio();
        this.idx = (this.idx + delta + this.queue.length) % this.queue.length;
        this.revealed = !this.config.hideUntilReveal;
        this.renderCurrent();
        if (this.playing) this.runCycle();
    },

    runCycle() {
        if (!this.playing || !this.queue.length) return;
        const word = this.currentWord();
        if (!word) return;

        this.revealed = !this.config.hideUntilReveal;
        this.phase = 'speaking';
        this.renderCurrent();
        this.updateMediaSession(word);

        let spoken = 0;
        const speakNext = () => {
            if (!this.playing) return;
            spoken++;
            if (typeof VoiceManager !== 'undefined') VoiceManager.speak(word.word);
            if (spoken < this.config.repeat) {
                this.timer = setTimeout(speakNext, 1650);
            } else {
                this.phase = 'recall';
                this.updatePhaseBadge();
                this.timer = setTimeout(() => {
                    if (!this.playing) return;
                    this.revealed = true;
                    this.phase = 'reveal';
                    this.renderCurrent();
                    this.timer = setTimeout(() => {
                        if (!this.playing) return;
                        if (this.idx + 1 < this.queue.length) {
                            this.idx++;
                            this.runCycle();
                        } else if (this.config.loop) {
                            this.idx = 0;
                            this.runCycle();
                        } else {
                            this.pause();
                            Utils.showNotification('本轮随身听词已全部播完 🎉', 'success');
                        }
                    }, Math.max(1800, this.config.pauseSec * 900));
                }, this.config.pauseSec * 1000);
            }
        };
        speakNext();
    },

    toggleMastered() {
        const w = this.currentWord();
        if (!w) return;
        const vocab = AppState.wordList.find(item => (item.word || '').toLowerCase() === (w.word || '').toLowerCase());
        if (vocab) {
            vocab.learned = !vocab.learned;
            Utils.saveToLocalStorage();
            if (typeof updateStatistics !== 'undefined') updateStatistics();
            Utils.showNotification(vocab.learned ? `已将「${vocab.word}」标为已掌握 ✓` : `已取消「${vocab.word}」掌握标记`, 'success');
            this.renderCurrent();
        }
    },

    updatePlayButton() {
        const btn = document.getElementById('arPlayToggle');
        if (btn) btn.textContent = this.playing ? '⏸ 暂停听词' : '▶️ 开始听词';
    },

    updatePhaseBadge() {
        const badge = document.getElementById('arPhaseBadge');
        if (!badge) return;
        const labels = {
            idle: '⏸ 待开始',
            speaking: '🔊 朗读英文中…',
            recall: '🤔 停顿回忆中…',
            reveal: '💡 核对释义与笔记'
        };
        badge.textContent = labels[this.phase] || '⏸ 待开始';
        badge.className = `ar-phase-pill is-${this.phase}`;
    },

    renderCurrent() {
        const w = this.currentWord();
        const counter = document.getElementById('arCounter');
        const fill = document.getElementById('arProgressFill');
        const wordEl = document.getElementById('arWord');
        const phEl = document.getElementById('arPhonetic');
        const meanEl = document.getElementById('arMeaning');
        const noteEl = document.getElementById('arNote');
        const learnedBtn = document.getElementById('arMarkLearned');

        if (!w) {
            if (counter) counter.textContent = '0 / 0';
            if (fill) fill.style.width = '0%';
            if (wordEl) wordEl.textContent = '当前范围暂无词条';
            if (phEl) phEl.textContent = '';
            if (meanEl) meanEl.textContent = '请先导入词库或切换听词范围';
            if (noteEl) noteEl.hidden = true;
            this.updatePhaseBadge();
            return;
        }

        if (counter) counter.textContent = `${this.idx + 1} / ${this.queue.length}`;
        if (fill) fill.style.width = `${Math.round(((this.idx + 1) / this.queue.length) * 100)}%`;
        if (wordEl) wordEl.textContent = w.word;
        if (phEl) phEl.textContent = w.phonetic || '';

        const show = this.revealed || !this.config.hideUntilReveal;
        if (meanEl) {
            meanEl.textContent = show ? (w.translation || '暂无释义') : '🎧 先听发音回忆中文释义…（点击「显示释义」可提前看）';
            meanEl.classList.toggle('is-masked', !show);
        }

        const foundNote = typeof StudyNotes !== 'undefined' && typeof StudyNotes.findNoteForWord === 'function'
            ? StudyNotes.findNoteForWord(w) : null;
        if (noteEl) {
            if (show && foundNote?.note && (foundNote.note.memo || foundNote.note.example)) {
                const parts = [];
                if (foundNote.note.memo) parts.push(`💡 ${foundNote.note.memo}`);
                if (foundNote.note.example) parts.push(`💬 ${foundNote.note.example}`);
                noteEl.textContent = parts.join('  |  ');
                noteEl.hidden = false;
            } else {
                noteEl.hidden = true;
            }
        }

        if (learnedBtn) {
            learnedBtn.textContent = w.learned ? '✓ 已掌握（点此取消）' : '✓ 标为已掌握';
        }
        this.updatePhaseBadge();
    }
};

document.addEventListener('DOMContentLoaded', () => AudioReview.init());
