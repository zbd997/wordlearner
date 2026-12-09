// ==================== 导出管理器 ====================
const ExportManager = {
    // 数据备份
    backupData() {
        try {
            const data = {
                wordList: AppState.wordList,
                studyNotes: JSON.parse(localStorage.getItem("wordLearnerStudyNotesV1") || "null"),
                groups: AppState.groups,
                smallGroupSettings: Object.fromEntries(AppState.groups.map(group => [String(group.id),
                    JSON.parse(localStorage.getItem('smallGroups_' + group.id) || 'null')]).filter(([, value]) => value)),
                wrongWordsBook: AppState.wrongWordsBook,
                learningHistory: AppState.learningHistory,
                voiceSettings: AppState.voiceSettings,
                currentVoiceEngine: AppState.currentVoiceEngine,
                currentGroupId: AppState.currentGroupId,
                currentTheme: AppState.currentTheme,
                backupTime: new Date().toISOString(),
                version: '2.3'
            };
            
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `单词学习系统备份_${Utils.formatDateKey()}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            Utils.showNotification('数据备份成功', 'success');
            return true;
        } catch (error) {
            console.error('备份数据失败:', error);
            Utils.showNotification('备份失败', 'error');
            return false;
        }
    },
    
    // 恢复数据
    restoreData(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        if (!file.name.toLowerCase().endsWith('.json')) {
            Utils.showNotification('只支持.json格式的备份文件', 'error');
            return;
        }
        
        const reader = new FileReader();
        
        reader.onload = function(e) {
            try {
                const data = JSON.parse(e.target.result);
                
                if (!data.wordList || !Array.isArray(data.wordList)) {
                    throw new Error('无效的备份文件格式');
                }
                
                if (confirm('恢复数据将覆盖当前所有数据，确定要恢复吗？')) {
                    if (data.studyNotes) {
                        localStorage.setItem('wordLearnerStudyNotesV1', JSON.stringify(data.studyNotes));
                        if (typeof StudyNotes !== 'undefined') StudyNotes.state = data.studyNotes;
                    }
                    AppState.wordList = data.wordList || [];
                    if (typeof WordManager !== 'undefined' && WordManager._markIndexMapDirty) WordManager._markIndexMapDirty();
                    AppState.groups = data.groups || [];
                    GroupManager.repairGroupIds();
                    AppState.groups.forEach(group => {
                        const settings = data.smallGroupSettings?.[String(group.id)];
                        if (settings && Array.isArray(settings.groups)) {
                            localStorage.setItem('smallGroups_' + group.id, JSON.stringify({...settings, ownerGroupId: group.id}));
                        } else {
                            localStorage.removeItem('smallGroups_' + group.id);
                            delete group.builtinDayVersion;
                        }
                    });
                    AppState.wrongWordsBook = data.wrongWordsBook || [];
                    AppState.learningHistory = data.learningHistory || [];
                    AppState.voiceSettings = data.voiceSettings || AppState.voiceSettings;
                    AppState.currentVoiceEngine = data.currentVoiceEngine || 'youdao';
                    AppState.currentGroupId = Math.max(Number(data.currentGroupId) || 1, ...AppState.groups.map(g => (Number(g.id) || 0) + 1));
                    AppState.currentTheme = data.currentTheme || 'light';
                    
                    Utils.applyTheme(AppState.currentTheme);
                    
                    Utils.saveToLocalStorage();
                    
                    WordManager.renderWordList();
                    GroupManager.updateGroupSelections();
                    GroupManager.renderGroupsList();
                    WrongBookManager.updateWrongBookStats();
                    WrongBookManager.renderWrongWordsList();
                    HistoryManager.renderHistory();
                    updateStatistics();
                    
                    Utils.showNotification('数据恢复成功', 'success');
                }
            } catch (error) {
                console.error('恢复数据失败:', error);
                Utils.showNotification('恢复失败：文件格式无效', 'error');
            }
        };
        
        reader.onerror = function() {
            Utils.showNotification('读取文件失败', 'error');
        };
        
        reader.readAsText(file);
    },

    // 导出选中单词
    exportSelectedWords() {
        const selectedWords = AppState.wordList.filter(w => w.selected);
        if (selectedWords.length === 0) {
            Utils.showNotification('没有选中的单词', 'warning');
            return;
        }

        AppState.currentExportType = 'selected';
        AppState.currentExportSource = selectedWords;

        const defaultName = Utils.generateDefaultFilename('selected');
                if (DOM.exportFilename) {
            DOM.exportFilename.value = defaultName;
        }

        if (DOM.exportModal) {
            DOM.exportModal.classList.add('active');
        }
    },

    // 导出全部单词
    exportAllWords() {
        if (AppState.wordList.length === 0) {
            Utils.showNotification('没有可导出的单词', 'warning');
            return;
        }

        AppState.currentExportType = 'all';
        AppState.currentExportSource = AppState.wordList;

        const defaultName = Utils.generateDefaultFilename('all');
                if (DOM.exportFilename) {
            DOM.exportFilename.value = defaultName;
        }

        if (DOM.exportModal) {
            DOM.exportModal.classList.add('active');
        }
    },

    // 导出错题
    exportWrongWords() {
        if (AppState.wrongWordsBook.length === 0) {
            Utils.showNotification('没有错题可以导出', 'warning');
            return;
        }

        AppState.currentExportType = 'wrong';
        AppState.currentExportSource = AppState.wrongWordsBook;

        const defaultName = Utils.generateDefaultFilename('wrong');
                if (DOM.exportFilename) {
            DOM.exportFilename.value = defaultName;
        }

        if (DOM.exportModal) {
            DOM.exportModal.classList.add('active');
        }
    },

    // 确认导出
    confirmExport() {
        const filename = DOM.exportFilename?.value.trim() || '单词列表';
        const source = AppState.currentExportSource;

        if (!source || source.length === 0) {
            Utils.showNotification('没有可导出的内容', 'warning');
            return;
        }

        const exportType = AppState.currentExportType;
        let content = '';

        if (exportType === 'wrong') {
            content = source.map(w => `${w.word}\t${w.translation}`).join('\n');
        } else {
            content = source.map(w => `${w.word}\t${w.translation}`).join('\n');
        }

        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${filename}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        if (DOM.exportModal) {
            DOM.exportModal.classList.remove('active');
        }

        Utils.showNotification(`成功导出 ${source.length} 个单词`, 'success');
    }
};
