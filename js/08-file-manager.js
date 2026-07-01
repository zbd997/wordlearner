// ==================== 文件处理管理器 ====================
const FileManager = {
    _isAndroid: null,

    isAndroid() {
        if (this._isAndroid === null) {
            this._isAndroid = /Android/i.test(navigator.userAgent);
        }
        return this._isAndroid;
    },

    showAndroidImportHelp() {
        Utils.showModal({
            title: '手机导入说明',
            content: `
                <div style="text-align: left; line-height: 1.8;">
                    <p style="margin-bottom: 12px;"><strong>📱 在手机上导入单词文件：</strong></p>
                    <ol style="margin-left: 20px; margin-bottom: 16px;">
                        <li style="margin-bottom: 8px;">点击"选择文件"按钮</li>
                        <li style="margin-bottom: 8px;">选择"文件"或"文档"应用</li>
                        <li style="margin-bottom: 8px;">找到并选择你的 .txt 或 .csv 文件</li>
                        <li>文件将自动解析并导入</li>
                    </ol>
                    <p style="margin-bottom: 8px;"><strong>📝 支持的格式：</strong></p>
                    <ul style="margin-left: 20px; color: #666; font-size: 13px;">
                        <li style="margin-bottom: 4px;">.txt - 每行一个单词，格式：单词 + Tab/空格 + 释义</li>
                        <li>.csv - 逗号分隔的表格格式</li>
                    </ul>
                </div>
            `,
            confirmText: '我知道了',
            showCancel: false
        });
    },

    triggerFileInput(inputId = 'fileInput') {
        const fileInput = document.getElementById(inputId);
        if (!fileInput) return;

        if (this.isAndroid()) {
            DOM.fileInput.value = '';
        }

        setTimeout(() => {
            try {
                DOM.fileInput.click();
            } catch (e) {
                console.error('Trigger file input failed:', e);
                Utils.showNotification('无法打开文件选择器，请手动点击文件输入框', 'error');
            }
        }, 10);
    },

    handleFileImport(event) {
        const files = event.target.files;
        if (!files || files.length === 0) return;

        const file = files[0];
        if (!file) return;

        const fileName = file.name.toLowerCase();
        const ext = fileName.split('.').pop();

        // 支持的扩展名
        if (!['txt', 'csv', 'md', 'markdown', 'json'].includes(ext)) {
            Utils.showNotification('只支持 .txt, .csv, .md, .json 格式', 'error');
            return;
        }

        if (file.size === 0) {
            Utils.showNotification('文件为空，请检查文件内容', 'error');
            return;
        }

        const maxSize = 10 * 1024 * 1024;
        if (file.size > maxSize) {
            Utils.showNotification('文件过大，请选择小于10MB的文件', 'error');
            return;
        }

        // JSON 文件 → 导入为分组
        if (ext === 'json') {
            this._importJsonFile(file);
            return;
        }

        // Markdown 文件 → 智能解析
        if (ext === 'md' || ext === 'markdown') {
            this._importMdFile(file);
            return;
        }

        // TXT/CSV → 原有流程：填入文本区域再解析
        const reader = new FileReader();

        reader.onload = function(e) {
            try {
                const content = e.target.result;

                if (!content || content.trim() === '') {
                    Utils.showNotification('文件内容为空，请检查文件', 'error');
                    return;
                }

                DOM.wordInput.value = content;

                if (fileName.endsWith('.csv')) {
                    const formatCSV = DOM.formatCsv;
                    if (formatCSV) formatCSV.checked = true;
                } else {
                    if (WordManager.hasMultipleColumns(content.split('\n')[0] || '')) {
                                                if (DOM.formatColumn) DOM.formatColumn.checked = true;
                    }
                }

                WordManager.parseWords();

                const resultDiv = DOM.fileParseResult;
                                if (resultDiv) {
                    if (DOM.fileWordCount) DOM.fileWordCount.textContent = AppState.wordList.length;
                    resultDiv.style.display = 'block';
                }

                switchTab('input');

                Utils.showNotification(`成功导入 ${file.name}`, 'success');
            } catch (err) {
                console.error('File import error:', err);
                Utils.showNotification('文件解析失败：' + (err.message || '未知错误'), 'error');
            }
        };

        reader.onerror = function() {
            console.error('FileReader error');
            if (FileManager.isAndroid()) {
                Utils.showNotification('手机文件读取失败，请尝试从其他应用选择文件', 'error');
            } else {
                Utils.showNotification('文件读取失败', 'error');
            }
        };

        reader.onprogress = function(e) {
            if (e.lengthComputable && e.total > 1024 * 1024) {
                const percent = Math.round((e.loaded / e.total) * 100);
                Utils.showNotification(`正在读取文件... ${percent}%`, 'info');
            }
        };

        try {
            reader.readAsText(file, 'UTF-8');
        } catch (err) {
            console.error('readAsText error:', err);
            Utils.showNotification('无法读取文件，请重试', 'error');
        }
    },

    // 导入 JSON 词表文件（直接导入为分组）
    _importJsonFile(file) {
        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const text = e.target.result;
                const data = JSON.parse(text);
                if (!Array.isArray(data) || data.length === 0) {
                    Utils.showNotification('JSON 格式错误：需要 [{word, translation}, ...]', 'error');
                    return;
                }
                data.forEach((item, i) => {
                    if (!item.word) throw new Error(`第 ${i + 1} 条缺少 word 字段`);
                });

                const groupName = file.name.replace(/\.json$/i, '');
                if (typeof PresetManager !== 'undefined' && PresetManager._createGroup) {
                    const count = PresetManager._createGroup(groupName, data);
                    if (count > 0) {
                        Utils.showNotification(`成功导入 ${groupName}·${count} 个新词`, 'success');
                        switchTab('groups');
                    }
                } else {
                    Utils.showNotification('导入功能不可用', 'error');
                }
            } catch (e) {
                Utils.showNotification('JSON 导入失败: ' + e.message, 'error');
            }
        };
        reader.readAsText(file, 'UTF-8');
    },

    // 导入 Markdown 文件（使用 SmartImporter 解析）
    _importMdFile(file) {
        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const content = e.target.result;
                if (!content.trim()) {
                    Utils.showNotification('文件内容为空', 'error');
                    return;
                }

                // 尝试 SmartImporter 的 Markdown 解析
                let words = null;
                if (typeof SmartImporter !== 'undefined') {
                    words = SmartImporter.parseMarkdown(content);
                }

                if (!words || words.length === 0) {
                    // 降级：当成普通文本填入 wordInput
                    DOM.wordInput.value = content;
                    WordManager.parseWords();
                    const wc = AppState.wordList.length;
                    if (wc > 0) {
                        Utils.showNotification(`Markdown 已按普通文本解析，共 ${wc} 个单词`, 'success');
                        switchTab('input');
                    } else {
                        Utils.showNotification('未能从文件中解析出单词', 'warning');
                    }
                    return;
                }

                // SmartImporter 解析成功：批量添加到词库
                const newWords = [];
                const existingSet = new Set(AppState.wordList.map(w => w.word.toLowerCase()));
                words.forEach(w => {
                    const lower = w.word.toLowerCase();
                    if (!existingSet.has(lower)) {
                        existingSet.add(lower);
                        newWords.push({
                            id: AppState.currentWordId++,
                            word: w.word,
                            translation: w.translation || w.definition || '',
                            selected: true,
                            learned: false,
                            reviewCount: 0,
                            addedAt: new Date().toISOString()
                        });
                    }
                });

                if (newWords.length === 0) {
                    Utils.showNotification('所有单词都已存在，无需添加', 'info');
                    return;
                }

                AppState.wordList.push(...newWords);
                Utils.saveToLocalStorage();
                Utils.showNotification(`成功导入 ${newWords.length} 个 Markdown 单词`, 'success');
                switchTab('groups');
            } catch (err) {
                console.error('Markdown 导入失败:', err);
                Utils.showNotification('Markdown 导入失败: ' + err.message, 'error');
            }
        };
        reader.readAsText(file, 'UTF-8');
    },

    // 显示导出对话框
    showExportDialog(type, source = 'words', groupId = null) {
        AppState.currentExportType = type;
        AppState.currentExportSource = source;
        AppState.currentExportGroupId = groupId;
        
        let defaultName = Utils.generateDefaultFilename(source, 
            groupId ? AppState.groups.find(g => g.id === groupId)?.name : '');
        
                if (DOM.exportFilename) {
            DOM.exportFilename.value = defaultName;
            DOM.exportFilename.focus();
        }
        if (DOM.exportModal) {
            DOM.exportModal.classList.add('active');
        }
    },
    
    // 导出单词
    exportWords() {
        const exportFilenameInput = DOM.exportFilename;
        if (!exportFilenameInput) return;
        
        const filename = exportFilenameInput.value.trim();
        const validation = Utils.validateInput(filename, 'filename');
        
        if (!validation.valid) {
            Utils.showNotification(validation.message, 'warning');
            return;
        }
        
        let content = '';
        let count = 0;
        
        const type = AppState.currentExportType;
        const source = AppState.currentExportSource;
        
        if (source === 'words') {
            if (type === 'selected') {
                const selected = AppState.wordList.filter(w => w.selected);
                content = selected.map(w => `${w.word}\t${w.translation}`).join('\n');
                count = selected.length;
            } else {
                content = AppState.wordList.map(w => `${w.word}\t${w.translation}`).join('\n');
                count = AppState.wordList.length;
            }
        } else if (source === 'wrong') {
            const wrongWords = AppState.wrongWordsBook;
            if (wrongWords.length === 0) {
                Utils.showNotification('没有错题可以导出', 'warning');
                return;
            }
            
            content = '错题本导出\n';
            content += `导出时间: ${new Date().toLocaleString()}\n`;
            content += `错题总数: ${wrongWords.length}\n`;
            content += `未掌握: ${wrongWords.filter(w => !w.mastered).length}\n`;
            content += `已掌握: ${wrongWords.filter(w => w.mastered).length}\n\n`;
            content += '单词列表:\n';
            
            wrongWords.forEach((word, index) => {
                const mastered = word.mastered ? '[已掌握]' : '[待复习]';
                content += `${index+1}. ${word.word} -> ${word.translation} (错误${word.wrongCount}次) ${mastered}\n`;
                if (word.lastWrongAnswer) {
                    content += `   最近错误答案: ${word.lastWrongAnswer}\n`;
                }
            });
            
            count = wrongWords.length;
        } else if (source === 'group' && AppState.currentExportGroupId) {
            const group = AppState.groups.find(g => g.id === AppState.currentExportGroupId);
            if (group && group.wordIndexes.length > 0) {
                content = `分组: ${group.name}\n`;
                content += `导出时间: ${new Date().toLocaleString()}\n`;
                content += `单词数量: ${group.wordIndexes.length}\n\n`;
                content += '单词列表:\n';
                
                group.wordIndexes.forEach((wordIndex, index) => {
                    const word = AppState.wordList[wordIndex];
                    if (word) {
                        content += `${index+1}. ${word.word} -> ${word.translation}\n`;
                    }
                });
                
                count = group.wordIndexes.length;
            } else {
                Utils.showNotification('该分组没有单词可以导出', 'warning');
                return;
            }
        }
        
        if (count === 0) {
            Utils.showNotification('没有内容可以导出', 'warning');
            return;
        }
        
        const finalFilename = filename.endsWith('.txt') ? filename : `${filename}.txt`;
        
        if (Utils.downloadFile(finalFilename, content)) {
            Utils.showNotification(`已导出 ${count} 个项目`, 'success');
            if (DOM.exportModal) {
                DOM.exportModal.classList.remove('active');
            }
        }
    },
    
    // 导出分组单词
    exportGroupWords(groupId) {
        const group = AppState.groups.find(g => g.id === groupId);
        if (!group) return;
        
        this.showExportDialog('group', 'group', groupId);
    }
};