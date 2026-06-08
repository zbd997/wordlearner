// ==================== 单词管理器 ====================
const WordManager = {
    // 虚拟列表状态
    virtualList: null,
    useVirtualList: false,
    currentFilter: '',

    // 初始化
    init() {
        if (typeof VirtualList !== 'undefined') {
            VirtualList.init();
        }
    },

    // 解析单词
    parseWords() {
        const text = DOM.wordInput.value.trim();
        const validation = Utils.validateInput(text, 'word');
        
        if (!validation.valid) {
            Utils.showNotification(validation.message, 'warning');
            return;
        }
        
        const spinner = document.getElementById('loadingSpinner');
        if (spinner) spinner.style.display = 'block';
        
        try {
            const format = document.querySelector('input[name="parse-format"]:checked').value;
            const lines = text.split('\n');
            const newWords = [];
            
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i].trim();
                if (!line || line.startsWith('//') || line.startsWith('#')) {
                    continue;
                }
                
                const parsedWords = this.parseLine(line, format);
                if (parsedWords && parsedWords.length > 0) {
                    newWords.push(...parsedWords);
                }
            }
            
            if (newWords.length === 0) {
                throw new Error('未找到有效的单词格式');
            }
            
            // 去重
            const uniqueWords = this.removeDuplicates(newWords);
            AppState.wordList = uniqueWords;
            
            this.renderWordList();
            Utils.saveToLocalStorage();
            
            const resultDiv = document.getElementById('parseResult');
            if (resultDiv) {
                const wordCount = document.getElementById('wordCount');
                if (wordCount) wordCount.textContent = uniqueWords.length;
                resultDiv.style.display = 'block';
            }
            
            if (typeof updateStatistics !== 'undefined') {
                updateStatistics();
            }
            if (typeof updatePracticeCountMax !== 'undefined') {
                updatePracticeCountMax();
            }
            
            Utils.showNotification(`成功解析 ${uniqueWords.length} 个单词`, 'success');
            
        } catch (error) {
            console.error('解析单词失败:', error);
            Utils.showNotification(error.message || '解析失败，请检查输入格式', 'error');
        } finally {
            if (spinner) spinner.style.display = 'none';
        }
    },
    
    // 解析单行
    parseLine(line, format) {
        const words = [];
        
        if (format === 'column' || (format === 'auto' && this.hasMultipleColumns(line))) {
            return this.parseColumnFormat(line);
        } else if (format === 'csv') {
            return this.parseCSVFormat(line);
        } else {
            return this.parseLineFormat(line);
        }
    },
    
    // 检查是否多列格式
    hasMultipleColumns(line) {
        return /\s{4,}/.test(line);
    },
    
    // 解析多列格式
    parseColumnFormat(line) {
        const words = [];
        const columns = line.split(/\s{3,}/);
        
        for (const column of columns) {
            const trimmed = column.trim();
            if (trimmed) {
                const wordData = this.extractWordPair(trimmed);
                if (wordData) {
                    words.push(wordData);
                }
            }
        }
        
        if (words.length <= 1) {
            return this.parseSmartColumnFormat(line);
        }
        
        return words;
    },
    
    // 智能解析多列格式
    parseSmartColumnFormat(line) {
        const words = [];
        const processedLine = line.replace(/\s{2,}/g, ' |SPLIT| ');
        const parts = processedLine.split(' |SPLIT| ');
        
        for (const part of parts) {
            const trimmed = part.trim();
            if (trimmed) {
                const wordData = this.extractWordPair(trimmed);
                if (wordData) {
                    words.push(wordData);
                }
            }
        }
        
        return words;
    },
    
    // 解析CSV格式
    parseCSVFormat(line) {
        const words = [];
        const parts = line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/);
        
        if (parts.length >= 2) {
            for (let i = 0; i < parts.length; i += 2) {
                if (i + 1 < parts.length) {
                    const word = parts[i].trim().replace(/^"|"$/g, '');
                    const translation = parts[i + 1].trim().replace(/^"|"$/g, '');
                    
                    if (word && translation) {
                        words.push(this.createWordData(word, translation));
                    }
                }
            }
        } else {
            return this.parseLineFormat(line);
        }
        
        return words;
    },
    
    // 解析每行一个单词对
    parseLineFormat(line) {
        const words = [];
        const wordData = this.extractWordPair(line);
        
        if (wordData) {
            words.push(wordData);
        }
        
        return words;
    },
    
    // 提取单词对
    extractWordPair(text) {
        text = text.replace(/\s+/g, ' ').trim();
        
        // 尝试找到第一个中文字符
        const chineseCharIndex = this.findFirstChineseChar(text);
        
        if (chineseCharIndex !== -1) {
            let wordEndIndex = chineseCharIndex;
            while (wordEndIndex > 0 && 
                   text[wordEndIndex - 1] !== ' ' && 
                   !this.isChineseChar(text[wordEndIndex - 1])) {
                wordEndIndex--;
            }
            
            const word = text.substring(0, wordEndIndex).trim();
            const translation = text.substring(wordEndIndex).trim();
            
            if (word && translation) {
                return this.createWordData(word, translation);
            }
        }
        
        // 尝试按常见分隔符分割
        const separators = [' - ', ' : ', ' \t ', '   ', '  '];
        for (const separator of separators) {
            const index = text.indexOf(separator);
            if (index !== -1) {
                const word = text.substring(0, index).trim();
                const translation = text.substring(index + separator.length).trim();
                
                if (word && translation) {
                    return this.createWordData(word, translation);
                }
            }
        }
        
        // 尝试按最后一个空格分割
        const lastSpaceIndex = text.lastIndexOf(' ');
        if (lastSpaceIndex > 0) {
            const word = text.substring(0, lastSpaceIndex).trim();
            const translation = text.substring(lastSpaceIndex + 1).trim();
            
            if (word && translation && this.containsEnglish(word) && 
                (this.containsChinese(translation) || translation.length > 0)) {
                return this.createWordData(word, translation);
            }
        }
        
        // 尝试按第一个空格分割
        const firstSpaceIndex = text.indexOf(' ');
        if (firstSpaceIndex > 0) {
            const word = text.substring(0, firstSpaceIndex).trim();
            const translation = text.substring(firstSpaceIndex + 1).trim();
            
            if (word && translation) {
                return this.createWordData(word, translation);
            }
        }
        
        return null;
    },
    
    // 创建单词数据
    createWordData(word, translation) {
        return {
            word: word,
            translation: translation,
            selected: true,
            learned: false,
            lastReviewed: null,
            reviewCount: 0,
            createdAt: new Date().toISOString()
        };
    },
    
    // 去重
    removeDuplicates(words) {
        const seen = new Set();
        return words.filter(word => {
            const key = `${word.word.toLowerCase()}|${word.translation.toLowerCase()}`;
            if (seen.has(key)) {
                return false;
            }
            seen.add(key);
            return true;
        });
    },
    
    // 辅助函数
    findFirstChineseChar(text) {
        for (let i = 0; i < text.length; i++) {
            if (this.isChineseChar(text[i])) {
                return i;
            }
        }
        return -1;
    },
    
    isChineseChar(char) {
        const charCode = char.charCodeAt(0);
        return (charCode >= 0x4E00 && charCode <= 0x9FFF) || 
               (charCode >= 0x3400 && charCode <= 0x4DBF);
    },
    
    containsEnglish(text) {
        return /[a-zA-Z]/.test(text);
    },
    
    containsChinese(text) {
        return /[\u4e00-\u9fff]/.test(text);
    },
    
    // 渲染单词列表
    renderWordList(filter = '') {
        if (!DOM.wordListContainer) return;
        
        this.currentFilter = filter;

        if (AppState.wordList.length === 0) {
            this.destroyVirtualList();
            DOM.wordListContainer.innerHTML = `
                <div style="text-align: center; padding: 30px; color: var(--text-secondary);">
                    <div style="font-size: 36px; margin-bottom: 15px;">📚</div>
                    <p>暂无单词，请先输入或导入单词</p>
                </div>
            `;
            return;
        }
        
        const filteredWords = filter ? 
            AppState.wordList.filter(w => 
                w.word.toLowerCase().includes(filter.toLowerCase()) ||
                w.translation.toLowerCase().includes(filter.toLowerCase())
            ) : AppState.wordList;
        
        if (filteredWords.length === 0) {
            this.destroyVirtualList();
            DOM.wordListContainer.innerHTML = `
                <div style="text-align: center; padding: 30px; color: var(--text-secondary);">
                    <div style="font-size: 36px; margin-bottom: 15px;">🔍</div>
                    <p>未找到匹配的单词</p>
                </div>
            `;
            return;
        }

        // 判断是否使用虚拟列表
        this.useVirtualList = typeof VirtualList !== 'undefined' && 
                             VirtualList.shouldUseVirtualList(filteredWords.length);

        if (this.useVirtualList) {
            this.renderWithVirtualList(filteredWords);
        } else {
            this.renderWithRegularList(filteredWords);
        }
    },

    // 使用普通列表渲染
    renderWithRegularList(filteredWords) {
        this.destroyVirtualList();

        const fragment = document.createDocumentFragment();
        
        filteredWords.forEach((word, index) => {
            const originalIndex = AppState.wordList.findIndex(w => w.word === word.word && w.translation === word.translation);
            const itemIndex = originalIndex >= 0 ? originalIndex : index;
            
            const item = this.createWordItem(word, itemIndex);
            fragment.appendChild(item);
        });
        
        DOM.wordListContainer.innerHTML = '';
        DOM.wordListContainer.appendChild(fragment);
        
        this.bindWordItemEvents();
    },

    // 使用虚拟列表渲染
    renderWithVirtualList(filteredWords) {
        if (!this.virtualList) {
            this.virtualList = VirtualList.create('wordListContainer', {
                itemHeight: 60,
                bufferItems: 5,
                renderItem: (word, index, allItems) => {
                    return this.renderWordItemHtml(word, index);
                },
                onItemClick: (word, index, e, allItems) => {
                    this.handleVirtualListItemClick(word, index, e);
                }
            });
        }

        if (this.virtualList) {
            VirtualList.setItems(this.virtualList, AppState.wordList, filteredWords);
        }
    },

    // 创建单词项DOM元素
    createWordItem(word, index) {
        const item = document.createElement('div');
        item.className = `word-item ${word.selected ? 'selected' : ''}`;
        item.dataset.index = index;

        const phoneticDisplay = word.phonetic ?
            `<div class="word-phonetic">${Utils.escapeHtml(word.phonetic)}</div>` : '';

        item.innerHTML = `
            <input type="checkbox" class="word-checkbox" ${word.selected ? 'checked' : ''}>
            <div class="word-content">
                <div class="word-text">${Utils.escapeHtml(word.word)}</div>
                ${phoneticDisplay}
                <div class="word-translation">${Utils.escapeHtml(word.translation)}</div>
            </div>
            <div class="word-actions">
                <button class="word-action-btn speak-btn" title="朗读">🔊</button>
                <button class="word-action-btn dict-btn" title="查词典">📖</button>
                <button class="word-action-btn edit-btn" title="编辑">✏️</button>
                <button class="word-action-btn delete-btn" title="删除">🗑️</button>
            </div>
        `;

        return item;
    },

    // 渲染单词项HTML（用于虚拟列表）
    renderWordItemHtml(word, index) {
        const originalIndex = AppState.wordList.findIndex(w => 
            w.word === word.word && w.translation === word.translation
        );
        const itemIndex = originalIndex >= 0 ? originalIndex : index;
        const selectedClass = word.selected ? 'selected' : '';
        const checkedAttr = word.selected ? 'checked' : '';
        const phoneticDisplay = word.phonetic ?
            `<div class="word-phonetic">${Utils.escapeHtml(word.phonetic)}</div>` : '';

        return `
            <div class="word-item ${selectedClass}" data-index="${itemIndex}">
                <input type="checkbox" class="word-checkbox" ${checkedAttr}>
                <div class="word-content">
                    <div class="word-text">${Utils.escapeHtml(word.word)}</div>
                    ${phoneticDisplay}
                    <div class="word-translation">${Utils.escapeHtml(word.translation)}</div>
                </div>
                <div class="word-actions">
                    <button class="word-action-btn speak-btn" title="朗读">🔊</button>
                    <button class="word-action-btn dict-btn" title="查词典">📖</button>
                    <button class="word-action-btn edit-btn" title="编辑">✏️</button>
                    <button class="word-action-btn delete-btn" title="删除">🗑️</button>
                </div>
            </div>
        `;
    },

    // 处理虚拟列表项点击
    handleVirtualListItemClick(word, index, e) {
        if (e.target.closest('.word-actions')) {
            const originalIndex = AppState.wordList.findIndex(w => 
                w.word === word.word && w.translation === word.translation
            );
            const itemIndex = originalIndex >= 0 ? originalIndex : index;

            const actionBtn = e.target.closest('.word-action-btn');
            if (actionBtn) {
                if (actionBtn.classList.contains('speak-btn')) {
                    if (typeof VoiceManager !== 'undefined') {
                        VoiceManager.speak(word.word);
                    }
                } else if (actionBtn.classList.contains('dict-btn')) {
                    this.switchToDictionaryAndSearch(word.word);
                } else if (actionBtn.classList.contains('edit-btn')) {
                    this.openEditModal(itemIndex);
                } else if (actionBtn.classList.contains('delete-btn')) {
                    this.deleteWord(itemIndex);
                }
            }
            return;
        }

        const originalIndex = AppState.wordList.findIndex(w => 
            w.word === word.word && w.translation === word.translation
        );
        if (originalIndex >= 0) {
            AppState.wordList[originalIndex].selected = !AppState.wordList[originalIndex].selected;
            
            const checkbox = e.target.closest('.virtual-list-item')?.querySelector('.word-checkbox');
            const wordItem = e.target.closest('.word-item');
            if (checkbox) {
                checkbox.checked = AppState.wordList[originalIndex].selected;
            }
            if (wordItem) {
                wordItem.classList.toggle('selected');
            }
            
            Utils.saveToLocalStorage();
            if (typeof updateStatistics !== 'undefined') updateStatistics();
            if (typeof updatePracticeCountMax !== 'undefined') updatePracticeCountMax();
        }
    },

    // 切换到词典并搜索
    switchToDictionaryAndSearch(word) {
        const tabBtns = document.querySelectorAll('.tab-btn, .tab-link');
        tabBtns.forEach(btn => {
            if (btn.getAttribute('data-tab') === 'dictionary') {
                btn.click();
            }
        });
        setTimeout(() => {
            const dictInput = document.getElementById('dictInput');
            if (dictInput) {
                dictInput.value = word;
                if (typeof DictionaryManager !== 'undefined') {
                    DictionaryManager.searchWord(word);
                }
            }
        }, 100);
    },

    // 打开编辑模态框
    openEditModal(index) {
        if (index < 0 || index >= AppState.wordList.length) return;
        
        AppState.editingWordIndex = index;
        AppState.editingGroupId = null;
        
        const editWordModal = document.getElementById('editWordModal');
        const editWordInput = document.getElementById('editWordInput');
        const editTranslationInput = document.getElementById('editTranslationInput');
        
        if (editWordModal && editWordInput && editTranslationInput) {
            editWordInput.value = AppState.wordList[index].word;
            editTranslationInput.value = AppState.wordList[index].translation;
            editWordModal.classList.add('active');
        }
    },

    // 删除单词
    deleteWord(index) {
        if (index < 0 || index >= AppState.wordList.length) return;
        
        if (confirm(`确定要删除单词 "${AppState.wordList[index].word}" 吗？`)) {
            AppState.wordList.splice(index, 1);
            AppState.groups.forEach(group => {
                group.wordIndexes = group.wordIndexes.filter(i => i !== index);
                group.wordIndexes = group.wordIndexes.map(i => i > index ? i - 1 : i);
            });
            this.renderWordList(this.currentFilter);
            Utils.saveToLocalStorage();
            if (typeof updateStatistics !== 'undefined') updateStatistics();
            if (typeof updatePracticeCountMax !== 'undefined') updatePracticeCountMax();
            if (typeof GroupManager !== 'undefined') {
                GroupManager.renderGroupsList();
                GroupManager.updateGroupSelections();
            }
        }
    },

    // 销毁虚拟列表
    destroyVirtualList() {
        if (this.virtualList && typeof VirtualList !== 'undefined') {
            VirtualList.destroy(this.virtualList);
            this.virtualList = null;
        }
    },
    
    // 绑定单词项事件
    bindWordItemEvents() {
        document.querySelectorAll('.word-item').forEach(item => {
            item.addEventListener('click', (e) => {
                if (e.target.closest('.word-actions')) return;
                
                if (e.target.type !== 'checkbox') {
                    const checkbox = item.querySelector('.word-checkbox');
                    const wordIndex = parseInt(item.dataset.index);
                    if (!isNaN(wordIndex) && wordIndex < AppState.wordList.length) {
                        AppState.wordList[wordIndex].selected = !checkbox.checked;
                        checkbox.checked = !checkbox.checked;
                        item.classList.toggle('selected');
                        Utils.saveToLocalStorage();
                        if (typeof updateStatistics !== 'undefined') updateStatistics();
                        if (typeof updatePracticeCountMax !== 'undefined') updatePracticeCountMax();
                    }
                }
            });
        });
        
        document.querySelectorAll('.word-checkbox').forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                e.stopPropagation();
                const wordIndex = parseInt(checkbox.closest('.word-item').dataset.index);
                if (!isNaN(wordIndex) && wordIndex < AppState.wordList.length) {
                    AppState.wordList[wordIndex].selected = checkbox.checked;
                    checkbox.closest('.word-item').classList.toggle('selected');
                    Utils.saveToLocalStorage();
                    if (typeof updateStatistics !== 'undefined') updateStatistics();
                    if (typeof updatePracticeCountMax !== 'undefined') updatePracticeCountMax();
                }
            });
        });
        
        // 绑定操作按钮事件
        document.querySelectorAll('.word-item').forEach(item => {
            const wordIndex = parseInt(item.dataset.index);
            if (isNaN(wordIndex) || wordIndex >= AppState.wordList.length) return;
            
            const speakBtn = item.querySelector('.speak-btn');
            if (speakBtn) {
                speakBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (typeof VoiceManager !== 'undefined') {
                        VoiceManager.speak(AppState.wordList[wordIndex].word);
                    }
                });
            }
            
            const dictBtn = item.querySelector('.dict-btn');
            if (dictBtn) {
                dictBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    // 切换到词典标签页
                    const tabBtns = document.querySelectorAll('.tab-btn, .tab-link');
                    tabBtns.forEach(btn => {
                        if (btn.getAttribute('data-tab') === 'dictionary') {
                            btn.click();
                        }
                    });
                    // 查询单词
                    setTimeout(() => {
                        const dictInput = document.getElementById('dictInput');
                        if (dictInput) {
                            dictInput.value = AppState.wordList[wordIndex].word;
                            if (typeof DictionaryManager !== 'undefined') {
                                DictionaryManager.searchWord(AppState.wordList[wordIndex].word);
                            }
                        }
                    }, 100);
                });
            }
            
            const editBtn = item.querySelector('.edit-btn');
            if (editBtn) {
                editBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    AppState.editingWordIndex = wordIndex;
                    AppState.editingGroupId = null;
                    const editWordModal = document.getElementById('editWordModal');
                    const editWordInput = document.getElementById('editWordInput');
                    const editTranslationInput = document.getElementById('editTranslationInput');
                    if (editWordModal && editWordInput && editTranslationInput) {
                        editWordInput.value = AppState.wordList[wordIndex].word;
                        editTranslationInput.value = AppState.wordList[wordIndex].translation;
                        editWordModal.classList.add('active');
                    }
                });
            }
            
            const deleteBtn = item.querySelector('.delete-btn');
            if (deleteBtn) {
                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (confirm(`确定要删除单词 "${AppState.wordList[wordIndex].word}" 吗？`)) {
                        AppState.wordList.splice(wordIndex, 1);
                        // 同时从所有分组中移除
                        AppState.groups.forEach(group => {
                            group.wordIndexes = group.wordIndexes.filter(i => i !== wordIndex);
                            // 更新大于index的索引
                            group.wordIndexes = group.wordIndexes.map(i => i > wordIndex ? i - 1 : i);
                        });
                        this.renderWordList();
                        Utils.saveToLocalStorage();
                        if (typeof updateStatistics !== 'undefined') updateStatistics();
                        if (typeof updatePracticeCountMax !== 'undefined') updatePracticeCountMax();
                        if (typeof GroupManager !== 'undefined') {
                            GroupManager.renderGroupsList();
                            GroupManager.updateGroupSelections();
                        }
                    }
                });
            }
        });
    },
    
    // 加载示例文本
    loadExampleText() {
        const exampleText = `deliver 递送                    thrive 兴旺；茁壮成长                polish 润色；改进
undertake 承担                 available 可获得的             latter 后者
file 归档                      practical 实用的               fulfill 履行
perceive 感知                  accumulate 积累                multiply 增加
at hand 在手边                 in addition (to) 除…之外       last but not least 最后但同样重要的是
lead to 导致                   make a point of doing sth. 
特意做某事 make the most of 充分利用
take down 记下                 work out 想出                 be involved in 参与
in other words 换句话说        under pressure 在压力下        pay off 取得成功
point out 指出                 compromise 妥协                economic 经济的
impress 给人印象               contribution 贡献              employ 雇佣
promote 提倡；促进             deliberately 故意地            financial 财务的
steer 引导                     demonstrate 演示               frame 框架；拟订，制定
self-induced 自我诱发的`;
        
        DOM.wordInput.value = exampleText;
        Utils.showNotification('已加载示例文本', 'success');
    },
    
    // 清空输入
    clearInput() {
        DOM.wordInput.value = '';
        const resultDiv = document.getElementById('parseResult');
        if (resultDiv) resultDiv.style.display = 'none';
        Utils.showNotification('已清空输入', 'info');
    }
};