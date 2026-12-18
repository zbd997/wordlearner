// ==================== 工具函数 ====================
const Utils = {
    // Return a calendar date in the user's local timezone (YYYY-MM-DD).
    // Using toISOString() for date-only values shifts the date in UTC+ timezones.
    formatDateKey(date = new Date()) {
        const d = date instanceof Date ? date : new Date(date);
        if (Number.isNaN(d.getTime())) return '';
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    },

    // 显示通知（自动去重，移动端单条不堆叠、不遮挡底部按钮）
    showNotification(message, type = 'info') {
        const container = DOM.notificationContainer;
        if (!container) return;

        // 移除同文案旧通知，避免重复刷屏
        [...container.children].forEach(el => {
            if (el.textContent === message) container.removeChild(el);
        });

        const maxCount = window.innerWidth <= 768 ? 1 : 2;
        while (container.children.length >= maxCount) {
            container.removeChild(container.firstChild);
        }

        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;

        container.appendChild(notification);
        
        setTimeout(() => notification.classList.add('show'), 10);
        
        const duration = (type === 'error' || type === 'warning') ? 3200 : 2100;
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => {
                if (notification.parentNode === container) {
                    container.removeChild(notification);
                }
            }, 300);
        }, duration);
        
        return notification;
    },
    
    // 下载文件
    downloadFile(filename, content, type = 'text/plain') {
        try {
            const blob = new Blob(['\ufeff' + content], { type: `${type};charset=utf-8` });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            return true;
        } catch (error) {
            console.error('下载文件失败:', error);
            this.showNotification('下载失败，请重试', 'error');
            return false;
        }
    },
    
    // 保存到本地存储（含数据版本号）
    // 精简单词对象用于存储。基础词条也必须保留，否则刷新后分组只剩索引没有单词。
    _slimWordForStorage(w) {
        return {
            word: w.word,
            translation: w.translation,
            phonetic: w.phonetic || undefined,
            selected: w.selected !== false ? undefined : false,
            learned: w.learned || undefined,
            reviewCount: w.reviewCount || undefined,
            lastReviewed: w.lastReviewed || undefined,
            reviewData: w.reviewData || undefined,
            id: w.id || undefined,
            addedAt: w.addedAt || undefined,
            source: w.source || undefined
        };
    },

    saveToLocalStorage() {
        try {
            // 所有词条都要保存，未练习词同样是用户数据，也是分组索引的目标。
            const slimWordList = AppState.wordList.map(w => this._slimWordForStorage(w));

            const data = {
                slimWordList: slimWordList,
                groups: AppState.groups,
                wrongWordsBook: AppState.wrongWordsBook,
                learningHistory: AppState.learningHistory.slice(0, 10),
                voiceSettings: AppState.voiceSettings,
                currentVoiceEngine: AppState.currentVoiceEngine,
                currentGroupId: AppState.currentGroupId,
                currentWordId: AppState.currentWordId,
                currentTheme: AppState.currentTheme,
                _version: '0.04'
            };
            
            localStorage.setItem('wordLearnerData', JSON.stringify(data));
            return true;
        } catch (error) {
            console.error('保存数据失败:', error);
            if (error.name === 'QuotaExceededError') {
                // 尝试只保存最必要的数据
                try {
                    const miniData = {
                        slimWordList: AppState.wordList.map(w => ({ word: w.word, translation: w.translation, phonetic: w.phonetic, id: w.id })),
                        groups: AppState.groups,
                        wrongWordsBook: AppState.wrongWordsBook,
                        learningHistory: AppState.learningHistory.slice(0, 5),
                        currentTheme: AppState.currentTheme,
                        _version: '0.04'
                    };
                    localStorage.setItem('wordLearnerData', JSON.stringify(miniData));
                    this.showNotification('已压缩保存，部分设置可能丢失', 'warning');
                    return true;
                } catch (e2) {
                    this.showNotification('浏览器本地存储空间不足（约 5MB 限制），请导出数据后清空并重新导入', 'error');
                }
            }
            return false;
        }
    },
    
    // 从本地存储加载
    loadFromLocalStorage() {
        try {
            const savedData = localStorage.getItem('wordLearnerData');
            if (savedData) {
                const data = JSON.parse(savedData);
                
                // === 数据迁移 ===
                if (data._version) {
                    // 预留给未来迁移逻辑
                }
                
                // 0.04.1 迁移：一次性重置主题为浅色（旧 localStorage 可能残留暗色）
                if (!data._themeReset04_1) {
                    data.currentTheme = 'light';
                    data._themeReset04_1 = true;
                    // 回写迁移标记
                    try {
                        const existing = JSON.parse(localStorage.getItem('wordLearnerData') || '{}');
                        existing._themeReset04_1 = true;
                        existing.currentTheme = 'light';
                        localStorage.setItem('wordLearnerData', JSON.stringify(existing));
                    } catch(e) {}
                }
                
                AppState.wordList = data.wordList || [];

                // slimWordList (0.04.2+)：将精简的用户数据合并到 wordList
                if (data.slimWordList && data.slimWordList.length > 0) {
                    data.slimWordList.forEach(slim => {
                        const existing = AppState.wordList.find(w =>
                            w.word === slim.word && w.translation === slim.translation
                        );
                        if (existing) {
                            // 合并用户数据到现有单词
                            if (slim.learned !== undefined) existing.learned = slim.learned;
                            if (slim.selected !== undefined) existing.selected = slim.selected;
                            if (slim.reviewCount !== undefined) existing.reviewCount = slim.reviewCount;
                            if (slim.lastReviewed !== undefined) existing.lastReviewed = slim.lastReviewed;
                            if (slim.reviewData !== undefined) existing.reviewData = slim.reviewData;
                            if (slim.id !== undefined && existing.id === undefined) existing.id = slim.id;
                            if (slim.addedAt !== undefined) existing.addedAt = slim.addedAt;
                            if (slim.source !== undefined) existing.source = slim.source;
                            if (slim.phonetic !== undefined) existing.phonetic = slim.phonetic;
                        } else {
                            // 如果单词不存在（用户自定义词），作为完整词条添加
                            const fullWord = {
                                word: slim.word,
                                translation: slim.translation,
                                phonetic: slim.phonetic || "",
                                selected: slim.selected !== false,
                                learned: slim.learned || false,
                                reviewCount: slim.reviewCount || 0,
                                lastReviewed: slim.lastReviewed || null,
                                reviewData: slim.reviewData || null,
                                id: slim.id,
                                addedAt: slim.addedAt || null,
                                source: slim.source || null
                            };
                            AppState.wordList.push(fullWord);
                        }
                    });
                }

                // 清理旧版本或异常备份里的越界索引，避免出现“分组存在但单词为空”。
                AppState.groups = (data.groups || []).map(group => ({
                    ...group,
                    wordIndexes: [...new Set((Array.isArray(group.wordIndexes) ? group.wordIndexes : [])
                        .map(index => Number(index))
                        .filter(index => Number.isInteger(index) && index >= 0 && index < AppState.wordList.length))]
                })).filter(group => {
                    if (group.isPreset && group.wordIndexes.length === 0) {
                        try { localStorage.removeItem(`smallGroups_${group.id}`); } catch (e) {}
                        return false;
                    }
                    return true;
                });
                GroupManager.repairGroupIds();
                AppState.wrongWordsBook = data.wrongWordsBook || [];
                AppState.learningHistory = data.learningHistory || [];
                AppState.voiceSettings = data.voiceSettings || AppState.voiceSettings;
                AppState.currentVoiceEngine = data.currentVoiceEngine || 'youdao';
                AppState.currentGroupId = Math.max(Number(data.currentGroupId) || 1, ...AppState.groups.map(g => (Number(g.id) || 0) + 1));
                AppState.currentWordId = data.currentWordId || (AppState.wordList.reduce((max, w) => Math.max(max, w.id || 0), 0) + 1);
                AppState.currentTheme = data.currentTheme || 'light';
                
                // 应用主题
                this.applyTheme(AppState.currentTheme);
                
                // 更新UI
                if (typeof WordManager !== 'undefined') {
                    WordManager.renderWordList();
                }
                if (typeof GroupManager !== 'undefined') {
                    GroupManager.updateGroupSelections();
                    GroupManager.renderGroupsList();
                }
                if (typeof WrongBookManager !== 'undefined') {
                    WrongBookManager.updateWrongBookStats();
                    WrongBookManager.renderWrongWordsList();
                }
                if (typeof HistoryManager !== 'undefined') {
                    HistoryManager.renderHistory();
                }
                
                // 更新统计
                if (typeof updateStatistics !== 'undefined') {
                    updateStatistics();
                }
                
                this.showNotification('数据加载成功', 'success');
                return true;
            }
        } catch (error) {
            console.error('加载数据失败:', error);
            this.showNotification('加载数据失败，将使用默认设置', 'warning');
        }
        return false;
    },
    
    // 验证输入
    validateInput(text, type = 'word') {
        if (!text || text.trim() === '') {
            return { valid: false, message: '输入不能为空' };
        }
        
        // 防止XSS攻击
        const cleanText = text.replace(/[<>]/g, '');
        
        if (type === 'filename') {
            const invalidChars = /[\\/:*?"<>|]/;
            if (invalidChars.test(cleanText)) {
                return { valid: false, message: '文件名包含非法字符' };
            }
        }
        
        return { valid: true, data: cleanText };
    },
    
    // 防抖函数
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },
    
    // 节流函数
    throttle(func, limit) {
        let inThrottle;
        return function() {
            const args = arguments;
            const context = this;
            if (!inThrottle) {
                func.apply(context, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    },
    
    // 生成默认文件名
    generateDefaultFilename(source = 'words', groupName = '') {
        const now = new Date();
        const dateStr = `${now.getFullYear()}${(now.getMonth()+1).toString().padStart(2,'0')}${now.getDate().toString().padStart(2,'0')}`;
        
        switch(source) {
            case 'words':
                return `单词列表_${dateStr}`;
            case 'wrong':
                return `错题本_${dateStr}`;
            case 'group':
                return groupName ? `${groupName}_${dateStr}` : `分组单词_${dateStr}`;
            default:
                return `导出数据_${dateStr}`;
        }
    },
    
    // 切换主题
    toggleTheme() {
        if (AppState.currentTheme === 'light') {
            AppState.currentTheme = 'dark';
            this.applyTheme('dark');
            this.showNotification('已切换为暗色主题', 'success');
        } else {
            AppState.currentTheme = 'light';
            this.applyTheme('light');
            this.showNotification('已切换为亮色主题', 'success');
        }
        
        this.saveToLocalStorage();
    },
    
    // 应用主题
    applyTheme(theme) {
        // 切换前临时禁用所有 transition 防卡顿
        document.body.classList.add('no-transitions');

        const isDark = theme === 'dark';
        if (isDark) {
            document.body.classList.add('dark-theme');
            document.body.classList.remove('light-theme');
            this._updateThemeColor('#0b1120');
        } else {
            document.body.classList.remove('dark-theme');
            document.body.classList.add('light-theme');
            this._updateThemeColor('#4f46e5');
        }

        if (DOM.themeToggle) {
            DOM.themeToggle.innerHTML = isDark
                ? '<span class="theme-icon">☀️</span><span class="theme-label">浅色模式</span>'
                : '<span class="theme-icon">🌙</span><span class="theme-label">深色模式</span>';
            DOM.themeToggle.setAttribute('aria-pressed', String(isDark));
        }

        if (typeof applyAppearance === 'function' && typeof getAppearanceSettings === 'function') {
            applyAppearance(getAppearanceSettings());
        }
        if (typeof drawTrendChart === 'function') {
            drawTrendChart();
        }
        if (window.AndroidUI && typeof window.AndroidUI.setSystemBars === 'function') {
            try {
                window.AndroidUI.setSystemBars(isDark ? '#0b1120' : '#4f46e5', isDark);
            } catch (e) {}
        }

        // 强制浏览器渲染一次后再恢复 transition
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                document.body.classList.remove('no-transitions');
            });
        });
    },

    // 更新浏览器主题色
    _updateThemeColor(color) {
        let meta = document.querySelector('meta[name="theme-color"]');
        if (!meta) {
            meta = document.createElement('meta');
            meta.name = 'theme-color';
            document.head.appendChild(meta);
        }
        meta.content = color;
    },
    
    // HTML转义（辅助函数）
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    // ===== 数据备份与恢复 =====

    // 导出完整备份
    exportBackup() {
        try {
            const mainData = JSON.parse(localStorage.getItem('wordLearnerData') || 'null');
            const backup = {
                exportTime: new Date().toISOString(),
                appVersion: window.APP_VERSION || 'unknown',
                data: {
                    wordLearnerData: mainData,
                    studyNotes: JSON.parse(localStorage.getItem('wordLearnerStudyNotesV1') || 'null'),
                    voiceEngine: localStorage.getItem('voiceEngine'),
                    voiceSettings: localStorage.getItem('voiceSettings')
                },
                smallGroups: {}
            };

            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                // 小分组实际使用 smallGroups_（兼容早期 smallGroup_ 备份）
                if (key && (key.startsWith('smallGroups_') || key.startsWith('smallGroup_'))) {
                    backup.smallGroups[key] = localStorage.getItem(key);
                }
            }

            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            const filename = `单词备份_${timestamp}.json`;
            if (typeof window.AndroidUI?.saveBackup === 'function') {
                window.AndroidUI.saveBackup(filename, JSON.stringify(backup));
            } else {
                this.downloadJson(backup, filename);
                this.showNotification('备份已下载 ✅ 请妥善保存文件', 'success');
            }
            return true;
        } catch (error) {
            console.error('备份失败:', error);
            this.showNotification('备份失败，请重试', 'error');
            return false;
        }
    },

    // 导入备份还原
    importBackup(file, callback) {
        try {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const backup = JSON.parse(e.target.result);
                    if (!backup || !backup.data) {
                        this.showNotification('无效的备份文件', 'error');
                        if (callback) callback(false);
                        return;
                    }

                    if (backup.data.wordLearnerData) {
                        localStorage.setItem('wordLearnerData', JSON.stringify(backup.data.wordLearnerData));
                    }
                    if (backup.data.studyNotes) {
                        localStorage.setItem('wordLearnerStudyNotesV1', JSON.stringify(backup.data.studyNotes));
                    }
                    if (backup.data.voiceEngine) {
                        localStorage.setItem('voiceEngine', backup.data.voiceEngine);
                    }
                    if (backup.data.voiceSettings) {
                        localStorage.setItem('voiceSettings', backup.data.voiceSettings);
                    }
                    if (backup.smallGroups) {
                        for (const [key, value] of Object.entries(backup.smallGroups)) {
                            localStorage.setItem(key, value);
                        }
                    }

                    this.showNotification('数据恢复成功！🔄 即将刷新页面', 'success');
                    if (callback) callback(true);
                    setTimeout(() => location.reload(), 1500);
                } catch (parseErr) {
                    this.showNotification('备份文件格式错误', 'error');
                    if (callback) callback(false);
                }
            };
            reader.onerror = () => {
                this.showNotification('读取文件失败', 'error');
                if (callback) callback(false);
            };
            reader.readAsText(file);
        } catch (error) {
            console.error('恢复失败:', error);
            this.showNotification('恢复失败', 'error');
            if (callback) callback(false);
        }
    },

    // 增量合并导入备份（保留当前词库、笔记与进度，仅合入新增内容）
    mergeBackup(file, callback) {
        try {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const parsed = JSON.parse(e.target.result);
                    const core = parsed?.data?.wordLearnerData || (Array.isArray(parsed?.wordList) ? parsed : null);
                    const incomingNotes = parsed?.data?.studyNotes || parsed?.studyNotes || null;
                    if (!core && !incomingNotes) {
                        this.showNotification('无效的备份文件格式', 'error');
                        if (callback) callback(false);
                        return;
                    }

                    let addedWords = 0, addedNotes = 0, addedArticles = 0, addedSentences = 0;

                    // 1. 合并词库（按 word+translation 大小写不敏感去重）
                    const wordKey = w => `${String(w?.word || '').trim().toLowerCase()}\u0000${String(w?.translation || '').trim().toLowerCase()}`;
                    const existingMap = new Map();
                    AppState.wordList.forEach((w, idx) => existingMap.set(wordKey(w), idx));
                    const incomingWords = Array.isArray(core?.wordList) ? core.wordList : [];
                    const indexRemap = new Map();
                    let nextId = Math.max(Number(AppState.currentWordId) || 1, ...AppState.wordList.map(w => (Number(w.id) || 0) + 1));

                    incomingWords.forEach((w, oldIdx) => {
                        if (!w || !w.word) return;
                        const k = wordKey(w);
                        if (existingMap.has(k)) {
                            const existIdx = existingMap.get(k);
                            if (!AppState.wordList[existIdx].phonetic && w.phonetic) {
                                AppState.wordList[existIdx].phonetic = w.phonetic;
                            }
                            indexRemap.set(oldIdx, existIdx);
                        } else {
                            const newIdx = AppState.wordList.length;
                            AppState.wordList.push({ ...w, id: nextId++ });
                            existingMap.set(k, newIdx);
                            indexRemap.set(oldIdx, newIdx);
                            addedWords++;
                        }
                    });
                    AppState.currentWordId = nextId;

                    // 2. 合并词组
                    const incomingGroups = Array.isArray(core?.groups) ? core.groups : [];
                    let nextGid = Math.max(Number(AppState.currentGroupId) || 1, ...AppState.groups.map(g => (Number(g.id) || 0) + 1));
                    incomingGroups.forEach(g => {
                        if (!g || !g.name) return;
                        const mapped = (g.wordIndexes || []).map(i => indexRemap.get(i)).filter(i => Number.isInteger(i));
                        const existingGroup = AppState.groups.find(eg => eg.name === g.name);
                        if (existingGroup) {
                            existingGroup.wordIndexes = [...new Set([...(existingGroup.wordIndexes || []), ...mapped])];
                        } else {
                            AppState.groups.push({
                                ...g,
                                id: nextGid++,
                                wordIndexes: [...new Set(mapped)],
                                linkedGroupIds: []
                            });
                        }
                    });
                    AppState.currentGroupId = nextGid;

                    // 3. 合并错题本
                    const incomingWrong = Array.isArray(core?.wrongWordsBook) ? core.wrongWordsBook : [];
                    const existingWrongSet = new Set((AppState.wrongWordsBook || []).map(w => String(w.word || '').toLowerCase()));
                    incomingWrong.forEach(w => {
                        const low = String(w?.word || '').toLowerCase();
                        if (low && !existingWrongSet.has(low)) {
                            AppState.wrongWordsBook.push(w);
                            existingWrongSet.add(low);
                        }
                    });

                    // 4. 合并学习笔记、原文与自定义句库
                    if (incomingNotes && typeof StudyNotes !== 'undefined' && StudyNotes.state) {
                        StudyNotes.commit('合并导入备份笔记', () => {
                            const existingNoteWords = new Set(Object.values(StudyNotes.state.notes).map(n => String(n?.word || '').trim().toLowerCase()));
                            Object.entries(incomingNotes.notes || {}).forEach(([k, n]) => {
                                const low = String(n?.word || '').trim().toLowerCase();
                                if (!low || existingNoteWords.has(low)) return;
                                const targetKey = StudyNotes.state.notes[k] ? 'note:' + StudyNotes.uid() : k;
                                StudyNotes.state.notes[targetKey] = { ...n, id: n.id || StudyNotes.uid() };
                                existingNoteWords.add(low);
                                addedNotes++;
                            });

                            const existingArticleSigs = new Set((StudyNotes.state.articles || []).map(a => `${a.title}\u0000${a.text}`));
                            (incomingNotes.articles || []).forEach(a => {
                                const sig = `${a?.title}\u0000${a?.text}`;
                                if (a?.text && !existingArticleSigs.has(sig)) {
                                    StudyNotes.state.articles.push({ ...a, id: StudyNotes.uid() });
                                    existingArticleSigs.add(sig);
                                    addedArticles++;
                                }
                            });

                            const existingEn = new Set((StudyNotes.state.sentences || []).map(s => String(s?.en || '').trim().toLowerCase()));
                            (incomingNotes.sentences || []).forEach(s => {
                                const low = String(s?.en || '').trim().toLowerCase();
                                if (low && s?.zh && !existingEn.has(low)) {
                                    StudyNotes.state.sentences.push({ ...s, id: 'cs_' + StudyNotes.uid() });
                                    existingEn.add(low);
                                    addedSentences++;
                                }
                            });

                            if (incomingNotes.sentenceProgress && typeof incomingNotes.sentenceProgress === 'object') {
                                StudyNotes.state.sentenceProgress = {
                                    ...incomingNotes.sentenceProgress,
                                    ...(StudyNotes.state.sentenceProgress || {})
                                };
                            }
                        });
                    }

                    if (typeof WordManager !== 'undefined' && WordManager._markIndexMapDirty) WordManager._markIndexMapDirty();
                    this.saveToLocalStorage();
                    if (typeof WordManager !== 'undefined') WordManager.renderWordList();
                    if (typeof GroupManager !== 'undefined') { GroupManager.updateGroupSelections(); GroupManager.renderGroupsList(); }
                    if (typeof WrongBookManager !== 'undefined') { WrongBookManager.updateWrongBookStats(); WrongBookManager.renderWrongWordsList(); }
                    if (typeof HistoryManager !== 'undefined') HistoryManager.renderHistory();
                    if (typeof updateStatistics !== 'undefined') updateStatistics();
                    if (typeof updatePracticeCountMax !== 'undefined') updatePracticeCountMax();

                    this.showNotification(`合并完成：新增 ${addedWords} 词 · ${addedNotes} 条笔记 · ${addedArticles} 篇原文 · ${addedSentences} 条句库`, 'success');
                    if (callback) callback({ ok: true, addedWords, addedNotes, addedArticles, addedSentences });
                } catch (err) {
                    console.error('合并备份失败:', err);
                    this.showNotification('合并失败：备份文件格式无效', 'error');
                    if (callback) callback(false);
                }
            };
            reader.onerror = () => {
                this.showNotification('读取文件失败', 'error');
                if (callback) callback(false);
            };
            reader.readAsText(file);
        } catch (error) {
            this.showNotification('合并失败', 'error');
            if (callback) callback(false);
        }
    },

    // 下载JSON文件
    downloadJson(data, filename) {
        const json = JSON.stringify(data, null, 2);
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 100);
    }
};
