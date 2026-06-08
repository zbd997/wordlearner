// ==================== 工具函数 ====================
const Utils = {
    saveTimeout: null,
    SAVE_DELAY: 500,

    showNotification(message, type = 'info') {
        const container = document.getElementById('notificationContainer');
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
    
    saveToLocalStorage(immediate = false) {
        if (this.saveTimeout) {
            clearTimeout(this.saveTimeout);
            this.saveTimeout = null;
        }

        const doSave = () => {
            try {
                const data = {
                    wordList: AppState.wordList,
                    groups: AppState.groups,
                    wrongWordsBook: AppState.wrongWordsBook,
                    learningHistory: AppState.learningHistory.slice(0, 10),
                    voiceSettings: AppState.voiceSettings,
                    currentVoiceEngine: AppState.currentVoiceEngine,
                    currentGroupId: AppState.currentGroupId,
                    currentTheme: AppState.currentTheme
                };
                
                localStorage.setItem('wordLearnerData', JSON.stringify(data));
                return true;
            } catch (error) {
                console.error('保存数据失败:', error);
                if (error.name === 'QuotaExceededError') {
                    this.showNotification('存储空间不足，建议导出数据后清理', 'error');
                }
                return false;
            }
        };

        if (immediate) {
            return doSave();
        }

        this.saveTimeout = setTimeout(doSave, this.SAVE_DELAY);
        return true;
    },

    flushSave() {
        if (this.saveTimeout) {
            clearTimeout(this.saveTimeout);
            this.saveTimeout = null;
            const data = {
                wordList: AppState.wordList,
                groups: AppState.groups,
                wrongWordsBook: AppState.wrongWordsBook,
                learningHistory: AppState.learningHistory.slice(0, 10),
                voiceSettings: AppState.voiceSettings,
                currentVoiceEngine: AppState.currentVoiceEngine,
                currentGroupId: AppState.currentGroupId,
                currentTheme: AppState.currentTheme
            };
            localStorage.setItem('wordLearnerData', JSON.stringify(data));
        }
    },
    
    loadFromLocalStorage() {
        try {
            const savedData = localStorage.getItem('wordLearnerData');
            if (savedData) {
                const data = JSON.parse(savedData);
                
                AppState.wordList = data.wordList || [];
                AppState.groups = data.groups || [];
                AppState.wrongWordsBook = data.wrongWordsBook || [];
                AppState.learningHistory = data.learningHistory || [];
                AppState.voiceSettings = data.voiceSettings || AppState.voiceSettings;
                AppState.currentVoiceEngine = data.currentVoiceEngine || 'browser';
                AppState.currentGroupId = data.currentGroupId || 1;
                AppState.currentTheme = data.currentTheme || 'light';
                
                this.applyTheme(AppState.currentTheme);
                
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
    
    validateInput(text, type = 'word') {
        if (!text || text.trim() === '') {
            return { valid: false, message: '输入不能为空' };
        }
        
        const cleanText = text.replace(/[<>]/g, '');
        
        if (type === 'filename') {
            const invalidChars = /[\\/:*?"<>|]/;
            if (invalidChars.test(cleanText)) {
                return { valid: false, message: '文件名包含非法字符' };
            }
        }
        
        return { valid: true, data: cleanText };
    },
    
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
    
    applyTheme(theme) {
        if (theme === 'dark') {
            document.body.classList.add('dark-theme');
            document.body.classList.remove('light-theme');
        } else {
            document.body.classList.remove('dark-theme');
            document.body.classList.add('light-theme');
        }
    },
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};
