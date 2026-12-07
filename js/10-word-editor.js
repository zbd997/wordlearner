// ==================== 单词编辑器 ====================
const WordEditor = {
    // 编辑单词
    editWord(wordIndex, groupId = null) {
        const word = AppState.wordList[wordIndex];
        if (!word) return;
        
        AppState.editingWordIndex = wordIndex;
        AppState.editingGroupId = groupId;
        
        const modal = DOM.editWordModal;
        const wordInput = DOM.editWordInput;
        const translationInput = DOM.editTranslationInput;
        
        if (wordInput && translationInput && modal) {
            wordInput.value = word.word;
            document.getElementById("editPhoneticInput").value = word.phonetic || "";
            translationInput.value = word.translation;
            wordInput.focus();
            
            modal.classList.add('active');
        }
    },
    
    // 保存编辑
    saveEdit() {
        const wordIndex = AppState.editingWordIndex;
        if (wordIndex === null || wordIndex === undefined) return;
        
        const wordInput = DOM.editWordInput;
        const translationInput = DOM.editTranslationInput;
        
        if (!wordInput || !translationInput) return;
        
        const wordValue = wordInput.value.trim();
        const translationValue = translationInput.value.trim();
        
        if (!wordValue || !translationValue) {
            Utils.showNotification('单词和翻译都不能为空', 'warning');
            return;
        }
        
        // 更新单词
        AppState.wordList[wordIndex].word = wordValue;
        AppState.wordList[wordIndex].translation = translationValue;
        AppState.wordList[wordIndex].phonetic = document.getElementById("editPhoneticInput").value.trim();
        
        Utils.saveToLocalStorage();
        
        // 更新UI，保持搜索状态
        WordManager.renderWordList(WordManager.currentFilter);
        
        // 如果是从分组编辑的，刷新分组视图
        if (AppState.editingGroupId !== null) {
            const group = AppState.groups.find(g => g.id === AppState.editingGroupId);
            if (group) {
                group.updatedAt = new Date().toISOString();
                GroupManager.viewGroupDetails(AppState.editingGroupId);
            }
        }
        
        if (DOM.editWordModal) {
            DOM.editWordModal.classList.remove('active');
        }
        AppState.editingWordIndex = null;
        AppState.editingGroupId = null;
        
        Utils.showNotification('单词编辑成功', 'success');
    }
};
