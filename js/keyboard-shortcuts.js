// ==================== 快捷键支持模块 ====================
// 提供键盘快捷键支持，提升操作效率

const KeyboardShortcuts = {
    // 快捷键配置
    shortcuts: [
        {
            key: 'Escape',
            description: '关闭模态框/取消操作',
            action: 'closeModals',
            global: true
        },
        {
            key: 'Enter',
            modifiers: ['ctrl'],
            description: '提交/确认',
            action: 'submit',
            global: false
        },
        {
            key: 's',
            modifiers: ['ctrl'],
            description: '保存数据',
            action: 'saveData',
            global: true
        },
        {
            key: 'f',
            modifiers: ['ctrl'],
            description: '搜索单词',
            action: 'focusSearch',
            global: true
        },
        {
            key: 'p',
            modifiers: ['ctrl', 'shift'],
            description: '开始练习',
            action: 'startPractice',
            global: true
        },
        {
            key: '1',
            modifiers: ['alt'],
            description: '切换到输入标签页',
            action: 'switchTab:input',
            global: true
        },
        {
            key: '2',
            modifiers: ['alt'],
            description: '切换到文件导入标签页',
            action: 'switchTab:file',
            global: true
        },
        {
            key: '3',
            modifiers: ['alt'],
            description: '切换到分组标签页',
            action: 'switchTab:groups',
            global: true
        },
        {
            key: '4',
            modifiers: ['alt'],
            description: '切换到错题本标签页',
            action: 'switchTab:wrong-book',
            global: true
        },
        {
            key: '5',
            modifiers: ['alt'],
            description: '切换到语音设置标签页',
            action: 'switchTab:voice',
            global: true
        },
        {
            key: 'a',
            modifiers: ['ctrl', 'shift'],
            description: '全选/取消全选单词',
            action: 'toggleSelectAll',
            global: true
        },
        {
            key: 'e',
            modifiers: ['ctrl', 'shift'],
            description: '导出选中单词',
            action: 'exportSelected',
            global: true
        },
        {
            key: 't',
            modifiers: ['ctrl'],
            description: '切换主题',
            action: 'toggleTheme',
            global: true
        },
        {
            key: '?',
            modifiers: ['shift'],
            description: '显示快捷键帮助',
            action: 'showHelp',
            global: true
        },
        {
            key: 'Enter',
            description: '练习模式：提交答案',
            action: 'practiceSubmit',
            context: 'practice'
        },
        {
            key: ' ',
            description: '练习模式：朗读当前单词',
            action: 'practiceSpeak',
            context: 'practice'
        },
        {
            key: 'ArrowRight',
            description: '练习模式：下一个单词',
            action: 'practiceNext',
            context: 'practice'
        },
        {
            key: 'ArrowLeft',
            description: '练习模式：显示答案',
            action: 'practiceShowAnswer',
            context: 'practice'
        },
        {
            key: '1',
            description: '选择题模式：选择选项1',
            action: 'choiceSelect:1',
            context: 'practice'
        },
        {
            key: '2',
            description: '选择题模式：选择选项2',
            action: 'choiceSelect:2',
            context: 'practice'
        },
        {
            key: '3',
            description: '选择题模式：选择选项3',
            action: 'choiceSelect:3',
            context: 'practice'
        },
        {
            key: '4',
            description: '选择题模式：选择选项4',
            action: 'choiceSelect:4',
            context: 'practice'
        },
        {
            key: 'h',
            description: '拼写模式：显示下一个字母提示',
            action: 'practiceHelpLetter',
            context: 'practice'
        },
        {
            key: 'Space',
            description: '闪卡模式：翻转卡片',
            action: 'flashcardFlip',
            context: 'practice'
        },
        {
            key: '1',
            description: '闪卡模式：记住了',
            action: 'flashcardKnow',
            context: 'practice'
        },
        {
            key: '2',
            description: '闪卡模式：模糊',
            action: 'flashcardHalf',
            context: 'practice'
        },
        {
            key: '3',
            description: '闪卡模式：没记住',
            action: 'flashcardDontKnow',
            context: 'practice'
        }
    ],

    // 状态
    isEnabled: true,
    currentContext: 'global',
    helpModal: null,

    // 初始化
    init() {
        this.setupKeyboardListener();
        this.createHelpModal();
    },

    // 设置键盘监听
    setupKeyboardListener() {
        document.addEventListener('keydown', (e) => {
            if (!this.isEnabled) return;

            // 如果焦点在输入框/文本域内，跳过可打印字符键（防止干扰打字）
            // 非打印字符（Enter、方向键、Escape 等）仍允许通过快捷键
            const tag = document.activeElement?.tagName || '';
            const isInput = tag === 'INPUT' || tag === 'TEXTAREA';
            const isPrintable = e.key.length === 1;
            const hasModifiers = e.ctrlKey || e.altKey || e.metaKey;
            if (isInput && isPrintable && !hasModifiers) return;

            const shortcut = this.matchShortcut(e);
            if (shortcut) {
                e.preventDefault();
                e.stopPropagation();
                this.executeAction(shortcut.action, e);
            }
        }, { capture: true });
    },

    // 匹配快捷键
    matchShortcut(e) {
        const key = this.normalizeKey(e.key);
        
        return this.shortcuts.find(shortcut => {
            if (shortcut.key !== key) return false;

            const requiredModifiers = shortcut.modifiers || [];
            const hasCtrl = e.ctrlKey || e.metaKey;
            const hasShift = e.shiftKey;
            const hasAlt = e.altKey;

            const ctrlMatch = requiredModifiers.includes('ctrl') === hasCtrl;
            const shiftMatch = requiredModifiers.includes('shift') === hasShift;
            const altMatch = requiredModifiers.includes('alt') === hasAlt;

            if (!ctrlMatch || !shiftMatch || !altMatch) return false;

            if (shortcut.global) return true;
            if (shortcut.context === this.currentContext) return true;

            return false;
        });
    },

    // 标准化按键
    normalizeKey(key) {
        const keyMap = {
            ' ': 'Space',
            'Esc': 'Escape',
            'Del': 'Delete',
            'Ins': 'Insert',
            'Up': 'ArrowUp',
            'Down': 'ArrowDown',
            'Left': 'ArrowLeft',
            'Right': 'ArrowRight'
        };
        return keyMap[key] || key;
    },

    // 执行动作
    executeAction(action, e) {
        const [actionName, actionParam] = action.split(':');

        switch (actionName) {
            case 'closeModals':
                this.closeAllModals();
                break;
            case 'submit':
                this.submitCurrentForm();
                break;
            case 'saveData':
                this.saveData();
                break;
            case 'focusSearch':
                this.focusSearch();
                break;
            case 'startPractice':
                this.startPractice();
                break;
            case 'switchTab':
                this.switchTab(actionParam);
                break;
            case 'toggleSelectAll':
                this.toggleSelectAll();
                break;
            case 'exportSelected':
                this.exportSelected();
                break;
            case 'toggleTheme':
                this.toggleTheme();
                break;
            case 'showHelp':
                this.showHelp();
                break;
            case 'practiceSubmit':
                this.practiceSubmit();
                break;
            case 'practiceSpeak':
                this.practiceSpeak();
                break;
            case 'practiceNext':
                this.practiceNext();
                break;
            case 'practiceShowAnswer':
                this.practiceShowAnswer();
                break;
            case 'practiceHelpLetter':
                this.practiceHelpLetter();
                break;
            case 'flashcardFlip':
                if (DOM.flashcard) {
                    DOM.flashcard.click();
                }
                break;
            case 'flashcardKnow':
                if (DOM.flashcardKnowBtn) DOM.flashcardKnowBtn.click();
                break;
            case 'flashcardHalf':
                if (DOM.flashcardHalfBtn) DOM.flashcardHalfBtn.click();
                break;
            case 'flashcardDontKnow':
                if (DOM.flashcardDontKnowBtn) DOM.flashcardDontKnowBtn.click();
                break;
            case 'choiceSelect':
                this.choiceSelect(parseInt(actionParam));
                break;
            default:
        }
    },

    // 关闭所有模态框
    closeAllModals() {
        const modals = document.querySelectorAll('.modal.active, .practice-modal.active');
        modals.forEach(modal => modal.classList.remove('active'));
    },

    // 提交当前表单
    submitCurrentForm() {
        const focusedElement = document.activeElement;
        if (focusedElement && focusedElement.form) {
            const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
            focusedElement.form.dispatchEvent(submitEvent);
        }
    },

    // 保存数据
    saveData() {
        if (typeof Utils !== 'undefined' && Utils.saveToLocalStorage) {
            Utils.saveToLocalStorage();
            Utils.showNotification('数据已保存', 'success');
        }
    },

    // 聚焦搜索框
    focusSearch() {
        if (DOM.searchInput) {
            DOM.searchInput.focus();
            DOM.searchInput.select();
        }
    },

    // 开始练习
    startPractice() {
        if (DOM.startPracticeBtn) {
            DOM.startPracticeBtn.click();
        }
    },

    // 切换标签页
    switchTab(tabId) {
        const tabBtn = document.querySelector(`.tab-link[data-tab="${tabId}"]`);
        if (tabBtn) {
            tabBtn.click();
        }
    },

    // 切换全选
    toggleSelectAll() {
        const allSelected = AppState.wordList.every(w => w.selected);
        
        AppState.wordList.forEach(w => {
            w.selected = !allSelected;
        });
        
        if (typeof WordManager !== 'undefined') {
            WordManager.renderWordList(WordManager.currentFilter || '');
        }
        
        if (typeof Utils !== 'undefined') {
            Utils.saveToLocalStorage();
            Utils.showNotification(allSelected ? '已取消全选' : '已全选所有单词', 'info');
        }
        
        if (typeof updateStatistics !== 'undefined') updateStatistics();
        if (typeof updatePracticeCountMax !== 'undefined') updatePracticeCountMax();
    },

    // 导出选中
    exportSelected() {
        if (DOM.exportSelectedBtn) {
            DOM.exportSelectedBtn.click();
        }
    },

    // 切换主题
    toggleTheme() {
        if (DOM.themeToggle) {
            DOM.themeToggle.click();
        }
    },

    // 显示帮助
    showHelp() {
        if (this.helpModal) {
            this.helpModal.classList.add('active');
        }
    },

    // 隐藏帮助
    hideHelp() {
        if (this.helpModal) {
            this.helpModal.classList.remove('active');
        }
    },

    // 练习模式：提交答案
    practiceSubmit() {
        if (DOM.checkAnswerBtn && DOM.checkAnswerBtn.style.display !== 'none') {
            DOM.checkAnswerBtn.click();
        } else {
            if (DOM.nextWordBtn && DOM.nextWordBtn.style.display !== 'none') {
                DOM.nextWordBtn.click();
            }
        }
    },

    // 练习模式：朗读（闪卡模式下空格翻转卡片）
    practiceSpeak() {
        if (DOM.flashcardContainer && DOM.flashcardContainer.style.display !== 'none' && DOM.flashcard) {
            DOM.flashcard.click();
            return;
        }
        if (DOM.voiceBtn) {
            DOM.voiceBtn.click();
        }
    },

    // 练习模式：下一个
    practiceNext() {
        if (DOM.nextWordBtn && DOM.nextWordBtn.style.display !== 'none') {
            DOM.nextWordBtn.click();
        }
    },

    // 练习模式：显示答案
    practiceShowAnswer() {
        if (DOM.showAnswerBtn) {
            DOM.showAnswerBtn.click();
        }
    },

    // 练习模式：拼写提示（下一个字母）
    practiceHelpLetter() {
        if (typeof PracticeManager !== 'undefined' && PracticeManager.helpNextLetter) {
            PracticeManager.helpNextLetter();
        }
    },

    // 选择题模式选择选项 / 闪卡模式 1记得 2模糊 3忘了
    choiceSelect(index) {
        if (DOM.flashcardContainer && DOM.flashcardContainer.style.display !== 'none') {
            if (DOM.flashcard?.classList.contains('flipped') && typeof PracticeManager !== 'undefined') {
                const map = { 1: 'know', 2: 'half', 3: 'dontknow' };
                if (map[index]) PracticeManager.flashcardResult(map[index]);
            }
            return;
        }
        const options = document.querySelectorAll('#choiceOptions .choice-option, #choiceOptions .choice-option-btn');
        if (options[index - 1]) {
            options[index - 1].click();
        }
    },

    // 设置当前上下文
    setContext(context) {
        this.currentContext = context;
    },

    // 创建帮助模态框
    createHelpModal() {
        const modal = document.createElement('div');
        modal.className = 'modal keyboard-help-modal';
        modal.id = 'keyboardHelpModal';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                    <h2 style="margin: 0;">⌨️ 快捷键帮助</h2>
                    <button class="btn btn-secondary btn-small" id="closeKeyboardHelpBtn">✕</button>
                </div>
                
                <div style="max-height: 400px; overflow-y: auto;">
                    <div style="margin-bottom: 20px;">
                        <h3 style="margin-bottom: 10px; color: var(--primary-color);">全局快捷键</h3>
                        <div class="shortcuts-grid">
                            ${this.renderShortcuts(this.shortcuts.filter(s => s.global))}
                        </div>
                    </div>
                    
                    <div>
                        <h3 style="margin-bottom: 10px; color: var(--success-color);">练习模式快捷键</h3>
                        <div class="shortcuts-grid">
                            ${this.renderShortcuts(this.shortcuts.filter(s => s.context === 'practice'))}
                        </div>
                    </div>
                </div>
                
                <div style="margin-top: 20px; padding-top: 15px; border-top: 1px solid var(--border-color); text-align: center; color: var(--text-secondary); font-size: 13px;">
                    按 <kbd style="background: var(--bg-color); padding: 2px 6px; border-radius: 4px; border: 1px solid var(--border-color);">Shift</kbd> + <kbd style="background: var(--bg-color); padding: 2px 6px; border-radius: 4px; border: 1px solid var(--border-color);">?</kbd> 再次显示此帮助
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        this.helpModal = modal;

        const closeBtn = modal.querySelector('#closeKeyboardHelpBtn');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => this.hideHelp());
        }

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                this.hideHelp();
            }
        });
    },

    // 渲染快捷键列表
    renderShortcuts(shortcuts) {
        return shortcuts.map(s => `
            <div class="shortcut-item">
                <div class="shortcut-keys">
                    ${this.renderKeyCombination(s)}
                </div>
                <div class="shortcut-desc">${s.description}</div>
            </div>
        `).join('');
    },

    // 渲染按键组合
    renderKeyCombination(shortcut) {
        const keys = [];
        
        if (shortcut.modifiers?.includes('ctrl')) {
            keys.push('<kbd>Ctrl</kbd>');
        }
        if (shortcut.modifiers?.includes('alt')) {
            keys.push('<kbd>Alt</kbd>');
        }
        if (shortcut.modifiers?.includes('shift')) {
            keys.push('<kbd>Shift</kbd>');
        }
        
        keys.push(`<kbd>${this.getKeyDisplayName(shortcut.key)}</kbd>`);
        
        return keys.join(' + ');
    },

    // 获取按键显示名称
    getKeyDisplayName(key) {
        const displayNames = {
            'Escape': 'Esc',
            'Enter': 'Enter',
            'Space': 'Space',
            'ArrowUp': '↑',
            'ArrowDown': '↓',
            'ArrowLeft': '←',
            'ArrowRight': '→'
        };
        return displayNames[key] || key.toUpperCase();
    },

    // 添加快捷键样式
    addStyles() {
        const style = document.createElement('style');
        style.textContent = `
            .shortcuts-grid {
                display: grid;
                gap: 8px;
            }
            
            .shortcut-item {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 10px 12px;
                background: rgba(0, 0, 0, 0.03);
                border-radius: 8px;
                transition: background 0.2s;
            }
            
            .shortcut-item:hover {
                background: rgba(0, 0, 0, 0.06);
            }
            
            .shortcut-keys kbd {
                display: inline-block;
                padding: 3px 8px;
                background: var(--card-bg);
                border: 1px solid var(--border-color);
                border-radius: 4px;
                font-size: 12px;
                font-family: monospace;
                margin: 0 2px;
            }
            
            .shortcut-desc {
                font-size: 13px;
                color: var(--text-secondary);
                margin-left: 15px;
            }
            
            .dark-theme .shortcut-item {
                background: rgba(255, 255, 255, 0.05);
            }
            
            .dark-theme .shortcut-item:hover {
                background: rgba(255, 255, 255, 0.08);
            }
        `;
        document.head.appendChild(style);
    },

    // 启用/禁用
    enable() {
        this.isEnabled = true;
    },

    disable() {
        this.isEnabled = false;
    }
};

document.addEventListener('DOMContentLoaded', () => {
    KeyboardShortcuts.init();
    KeyboardShortcuts.addStyles();
});
