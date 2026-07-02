// ==================== 工具函数 ====================
const Utils = {
    // 显示通知
    showNotification(message, type = 'info') {
        const container = DOM.notificationContainer;
        if (!container) return;
        
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;
        
        container.appendChild(notification);
        
        setTimeout(() => notification.classList.add('show'), 10);
        
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => {
                if (notification.parentNode === container) {
                    container.removeChild(notification);
                }
            }, 300);
        }, 3000);
        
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
    // 精简单词对象用于存储（只保留用户数据字段）
    _slimWordForStorage(w) {
        return {
            word: w.word,
            translation: w.translation,
            selected: w.selected !== false ? undefined : false,
            learned: w.learned || undefined,
            reviewCount: w.reviewCount || undefined,
            lastReviewed: w.lastReviewed || undefined,
            reviewData: w.reviewData || undefined,
            id: w.id || undefined
        };
    },

    saveToLocalStorage() {
        try {
            // 精简 wordList：只保存有用户数据的单词
            const slimWordList = AppState.wordList
                .map(w => this._slimWordForStorage(w))
                .filter(w => w.learned || w.reviewCount || w.lastReviewed || w.reviewData || w.selected === false);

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
                        } else {
                            // 如果单词不存在（用户自定义词），作为完整词条添加
                            const fullWord = {
                                word: slim.word,
                                translation: slim.translation,
                                selected: slim.selected !== false,
                                learned: slim.learned || false,
                                reviewCount: slim.reviewCount || 0,
                                lastReviewed: slim.lastReviewed || null,
                                reviewData: slim.reviewData || null
                            };
                            AppState.wordList.push(fullWord);
                        }
                    });
                }

                AppState.groups = data.groups || [];
                AppState.wrongWordsBook = data.wrongWordsBook || [];
                AppState.learningHistory = data.learningHistory || [];
                AppState.voiceSettings = data.voiceSettings || AppState.voiceSettings;
                AppState.currentVoiceEngine = data.currentVoiceEngine || 'browser';
                AppState.currentGroupId = data.currentGroupId || 1;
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
            DOM.themeToggle.innerHTML = '☀️';
            this.showNotification('已切换为暗色主题', 'success');
        } else {
            AppState.currentTheme = 'light';
            this.applyTheme('light');
            DOM.themeToggle.innerHTML = '🌙';
            this.showNotification('已切换为亮色主题', 'success');
        }
        
        this.saveToLocalStorage();
    },
    
    // 应用主题
    applyTheme(theme) {
        // 切换前临时禁用所有 transition 防卡顿
        document.body.classList.add('no-transitions');

        if (theme === 'dark') {
            document.body.classList.add('dark-theme');
            document.body.classList.remove('light-theme');
            this._updateThemeColor('#1a1a1a');
        } else {
            document.body.classList.remove('dark-theme');
            document.body.classList.add('light-theme');
            this._updateThemeColor('#667eea');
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
                    voiceEngine: localStorage.getItem('voiceEngine'),
                    voiceSettings: localStorage.getItem('voiceSettings')
                },
                smallGroups: {}
            };

            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && key.startsWith('smallGroup_')) {
                    backup.smallGroups[key] = localStorage.getItem(key);
                }
            }

            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            this.downloadJson(backup, `单词备份_${timestamp}.json`);
            this.showNotification('备份已下载 ✅ 请妥善保存文件', 'success');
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