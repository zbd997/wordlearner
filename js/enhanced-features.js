// ==================== 词典管理器 ====================
const DictionaryManager = {
    async searchWord(word) {
        const resultDiv = document.getElementById('dictionaryResult');
        if (!word.trim()) {
            resultDiv.innerHTML = '<div style="text-align: center; padding: 20px; color: var(--warning-color);">请输入要查询的单词</div>';
            return;
        }

        try {
            const freeDictResult = await this.searchFreeDictionary(word);
            if (freeDictResult) {
                this.renderResult(freeDictResult);
                return;
            }

            this.showYoudaoWeb(word);
        } catch (error) {
            this.showYoudaoWeb(word);
        }
    },

    async searchFreeDictionary(word) {
        try {
            const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.trim())}`);
            if (!response.ok) return null;

            const data = await response.json();
            if (data && data.length > 0) {
                const entry = data[0];
                const definitions = [];

                if (entry.meanings) {
                    entry.meanings.forEach(meaning => {
                        const pos = meaning.partOfSpeech;
                        if (meaning.definitions && meaning.definitions.length > 0) {
                            meaning.definitions.slice(0, 3).forEach(def => {
                                definitions.push({ pos: pos, meaning: def.definition });
                            });
                        }
                    });
                }

                return {
                    word: entry.word,
                    phonetic: entry.phonetic || (entry.phonetics && entry.phonetics[0] ? entry.phonetics[0].text : ''),
                    definitions: definitions.slice(0, 6)
                };
            }
        } catch (e) {
        }
        return null;
    },

    showYoudaoWeb(word) {
        const resultDiv = document.getElementById('dictionaryResult');
        resultDiv.innerHTML = `
            <div style="text-align: center; padding: 20px;">
                <div style="font-size: 48px; margin-bottom: 15px;">📖</div>
                <h3 style="margin-bottom: 10px;">${word}</h3>
                <p style="color: var(--text-secondary); margin-bottom: 20px;">点击下方按钮在词典中查看详细释义</p>
                <div style="display: flex; flex-direction: column; gap: 10px;">
                    <a href="https://dict.youdao.com/result?word=${encodeURIComponent(word)}&lang=en" 
                       target="_blank" 
                       class="btn btn-primary" 
                       style="text-decoration: none;">
                        🔤 有道词典
                    </a>
                    <a href="https://www.google.com/search?q=${encodeURIComponent(word)}+meaning" 
                       target="_blank" 
                       class="btn btn-secondary" 
                       style="text-decoration: none;">
                        🔍 Google搜索
                    </a>
                </div>
            </div>
        `;
    },

    renderResult(result) {
        const resultDiv = document.getElementById('dictionaryResult');
        let html = '<div class="dictionary-result">';
        html += `<div class="dictionary-word">${result.word}</div>`;

        if (result.phonetic) {
            html += `<div class="dictionary-phonetic">${result.phonetic}</div>`;
        }

        if (result.definitions && result.definitions.length > 0) {
            html += '<div class="dictionary-definitions">';
            result.definitions.forEach(def => {
                html += `<div class="dictionary-definition">`;
                if (def.pos) {
                    html += `<span class="dictionary-pos">${def.pos}</span>`;
                }
                html += `<span class="dictionary-meaning">${def.meaning}</span>`;
                html += `</div>`;
            });
            html += '</div>';
        }

        html += `
            <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid var(--border-color);">
                <p style="font-size: 13px; color: var(--text-secondary); margin-bottom: 10px;">更多资源：</p>
                <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                    <a href="https://dict.youdao.com/result?word=${encodeURIComponent(result.word)}&lang=en" 
                       target="_blank" 
                       class="btn btn-small" 
                       style="text-decoration: none; font-size: 12px; padding: 6px 12px;">
                        有道词典
                    </a>
                </div>
            </div>
        `;
        html += '</div>';
        resultDiv.innerHTML = html;
    },

    init() {
        // 词典功能已经在main.js中绑定
    }
};

// ==================== 初始化增强功能 ====================
function initEnhancedFeatures() {
    // 增强单词列表搜索（带模糊搜索）
    const originalRender = WordManager.renderWordList;
    
    WordManager.renderWordList = function(searchQuery = '') {
        let wordsToShow = AppState.wordList;
        
        if (searchQuery && searchQuery.trim()) {
            const query = searchQuery.toLowerCase().trim();
            wordsToShow = AppState.wordList.filter(word => 
                word.word.toLowerCase().includes(query) || 
                word.translation.toLowerCase().includes(query)
            );
        }
        
        const wordListDiv = document.getElementById('wordListContainer');
        const wordCount = document.getElementById('wordCount');
        
        if (wordCount) {
            wordCount.textContent = `${wordsToShow.length} 个单词`;
        }

        if (wordsToShow.length === 0) {
            wordListDiv.innerHTML = `
                <div style="text-align: center; padding: 30px; color: var(--text-secondary);">
                    <div style="font-size: 36px; margin-bottom: 15px;">📚</div>
                    <p>没有找到匹配的单词</p>
                </div>
            `;
            return;
        }

        wordListDiv.innerHTML = wordsToShow.map((word, idx) => {
            const originalIndex = AppState.wordList.indexOf(word);
            const indexToUse = originalIndex >= 0 ? originalIndex : idx;
            
            // 生成状态徽章HTML
            let statusBadge = '';
            if (word.learned) {
                statusBadge = '<span class="word-status-badge learned" title="已掌握">✓</span>';
            } else if (word.reviewCount && word.reviewCount > 0) {
                statusBadge = `<span class="word-status-badge reviewed" title="已练习 ${word.reviewCount} 次">${word.reviewCount}</span>`;
            }
            
            return `
                <div class="word-item ${word.selected ? 'selected' : ''}" data-index="${indexToUse}">
                    <input type="checkbox" class="word-checkbox" ${word.selected ? 'checked' : ''}>
                    <div class="word-content">
                        ${word.phonetic ? `<div class="word-phonetic">${word.phonetic}</div>` : ''}
                        <div class="word-text">
                            ${word.word}
                            ${statusBadge}
                        </div>
                        <div class="word-translation">${word.translation}</div>
                        ${word.lastReviewed ? `
                            <div class="word-last-reviewed" title="最后复习时间">
                                复习: ${new Date(word.lastReviewed).toLocaleDateString()}
                            </div>
                        ` : ''}
                    </div>
                    <div class="word-actions">
                        <button class="word-action-btn speak-btn" title="朗读">🔊</button>
                        <button class="word-action-btn dict-btn" title="查词典">📖</button>
                        <button class="word-action-btn edit-btn" title="编辑">✏️</button>
                        <button class="word-action-btn delete-btn" title="删除">🗑️</button>
                    </div>
                </div>
            `;
        }).join('');

        // 重新绑定事件
        wordListDiv.querySelectorAll('.word-item').forEach(item => {
            const itemIndex = parseInt(item.getAttribute('data-index'));
            
            const checkbox = item.querySelector('.word-checkbox');
            if (checkbox) {
                checkbox.addEventListener('change', (e) => {
                    e.stopPropagation();
                    if (AppState.wordList[itemIndex]) {
                        AppState.wordList[itemIndex].selected = checkbox.checked;
                        WordManager.renderWordList(searchQuery);
                        Utils.saveToLocalStorage();
                        updateStatistics();
                        updatePracticeCountMax();
                    }
                });
            }

            item.addEventListener('click', (e) => {
                if (e.target.closest('.word-actions')) return;
                if (AppState.wordList[itemIndex]) {
                    AppState.wordList[itemIndex].selected = !AppState.wordList[itemIndex].selected;
                    WordManager.renderWordList(searchQuery);
                    Utils.saveToLocalStorage();
                    updateStatistics();
                    updatePracticeCountMax();
                }
            });

            const speakBtn = item.querySelector('.speak-btn');
            if (speakBtn) {
                speakBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (typeof VoiceManager !== 'undefined' && AppState.wordList[itemIndex]) {
                        VoiceManager.speak(AppState.wordList[itemIndex].word);
                    }
                });
            }

            const dictBtn = item.querySelector('.dict-btn');
            if (dictBtn) {
                dictBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (AppState.wordList[itemIndex]) {
                        // 切换到词典标签页
                        if (typeof switchTab === 'function') {
                            switchTab('dictionary');
                        }
                        setTimeout(() => {
                            const dictInput = document.getElementById('dictInput');
                            if (dictInput) {
                                dictInput.value = AppState.wordList[itemIndex].word;
                                DictionaryManager.searchWord(AppState.wordList[itemIndex].word);
                            }
                        }, 100);
                    }
                });
            }

            const editBtn = item.querySelector('.edit-btn');
            if (editBtn) {
                editBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    AppState.editingWordIndex = itemIndex;
                    AppState.editingGroupId = null;
                    const editWordInput = document.getElementById('editWordInput');
                    const editTranslationInput = document.getElementById('editTranslationInput');
                    const editWordModal = document.getElementById('editWordModal');
                    if (editWordInput && editTranslationInput && AppState.wordList[itemIndex]) {
                        editWordInput.value = AppState.wordList[itemIndex].word;
                        editTranslationInput.value = AppState.wordList[itemIndex].translation;
                        if (editWordModal) editWordModal.classList.add('active');
                    }
                });
            }

            const deleteBtn = item.querySelector('.delete-btn');
            if (deleteBtn) {
                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (AppState.wordList[itemIndex] && confirm(`确定要删除单词 "${AppState.wordList[itemIndex].word}" 吗？`)) {
                        AppState.wordList.splice(itemIndex, 1);
                        AppState.groups.forEach(group => {
                            group.wordIndexes = group.wordIndexes.filter(i => i !== itemIndex);
                            group.wordIndexes = group.wordIndexes.map(i => i > itemIndex ? i - 1 : i);
                        });
                        WordManager.renderWordList(searchQuery);
                        Utils.saveToLocalStorage();
                        updateStatistics();
                        updatePracticeCountMax();
                    }
                });
            }
        });
    };
}
