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

    // 构建 Anki 制表符卡片内容（含音标、释义、学习笔记与例句）
    buildAnkiTsv(source) {
        const cleanCell = text => String(text ?? '').replace(/\t/g, ' ').replace(/\r?\n/g, '<br>');
        const escHtml = text => Utils.escapeHtml(String(text ?? '')).replace(/\t/g, ' ').replace(/\r?\n/g, '<br>');
        const lines = [
            '#separator:tab',
            '#html:true',
            '#tags column:3'
        ];
        source.forEach(w => {
            const found = typeof StudyNotes !== 'undefined' && typeof StudyNotes.findNoteForWord === 'function'
                ? StudyNotes.findNoteForWord(w) : null;
            const note = found?.note;
            const phonetic = w.phonetic || note?.phonetic || '';
            const front = phonetic
                ? `<b>${escHtml(w.word)}</b><br><small style="color:#64748b">${escHtml(phonetic)}</small>`
                : `<b>${escHtml(w.word)}</b>`;

            const backParts = [escHtml(w.translation || note?.translation || '')];
            if (note?.memo) backParts.push(`<b>💡 笔记：</b>${escHtml(note.memo)}`);
            if (note?.roots) backParts.push(`<b>🌱 词根：</b>${escHtml(note.roots)}`);
            if (note?.errorNotes) backParts.push(`<b>⚠️ 易错：</b>${escHtml(note.errorNotes)}`);
            if (note?.example) {
                const exLine = note.exampleTranslation
                    ? `${escHtml(note.example)}<br><small>${escHtml(note.exampleTranslation)}</small>`
                    : escHtml(note.example);
                backParts.push(`<b>💬 例句：</b>${exLine}`);
            }
            const rawTags = note?.tags ? String(note.tags).split(/[,，、\s]+/).map(t => t.trim().replace(/\s+/g, '_')).filter(Boolean) : [];
            const tags = [...new Set(['wordlearner', ...rawTags])].join(' ');
            lines.push(`${cleanCell(front)}\t${cleanCell(backParts.join('<br><br>'))}\t${cleanCell(tags)}`);
        });
        return lines.join('\n');
    },

    // 确认导出
    confirmExport() {
        const filename = DOM.exportFilename?.value.trim() || '单词列表';
        const format = document.getElementById('exportFormat')?.value || 'txt';
        const source = AppState.currentExportSource;

        if (!source || source.length === 0) {
            Utils.showNotification('没有可导出的内容', 'warning');
            return;
        }

        let content = '';
        let ext = 'txt';
        let mime = 'text/plain;charset=utf-8';

        if (format === 'anki') {
            content = this.buildAnkiTsv(source);
            ext = 'tsv';
            mime = 'text/tab-separated-values;charset=utf-8';
        } else if (format === 'csv') {
            const csvCell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
            content = '\ufeffword,phonetic,translation,note\n' + source.map(w => {
                const found = typeof StudyNotes !== 'undefined' && StudyNotes.findNoteForWord ? StudyNotes.findNoteForWord(w) : null;
                return [w.word, w.phonetic || '', w.translation || '', found?.note?.memo || ''].map(csvCell).join(',');
            }).join('\n');
            ext = 'csv';
            mime = 'text/csv;charset=utf-8';
        } else {
            content = source.map(w => `${w.word}\t${w.translation}`).join('\n');
        }

        const fullName = `${filename}.${ext}`;
        if (window.AndroidUI && typeof window.AndroidUI.saveBackup === 'function') {
            window.AndroidUI.saveBackup(fullName, content);
        } else {
            const blob = new Blob([content], { type: mime });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fullName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }

        if (DOM.exportModal) {
            DOM.exportModal.classList.remove('active');
        }

        Utils.showNotification(`成功导出 ${source.length} 个单词 (${ext.toUpperCase()})`, 'success');
    }
};
