// ==================== Markdown 导入 & AI 智能分词 ====================

const SmartImporter = {
    // ====== Markdown 解析 ======
    
    // 从 Markdown 文本中解析单词
    parseMarkdown(text) {
        const words = [];
        const lines = text.split('\n');
        let currentWord = null;
        let currentDef = [];
        let currentExamples = [];
        let currentPos = ''; // 词性

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            
            if (!line) {
                // 空白行 = 当前词结束
                if (currentWord) {
                    words.push(this.buildWord(currentWord, currentDef, currentExamples, currentPos));
                    currentWord = null;
                    currentDef = [];
                    currentExamples = [];
                    currentPos = '';
                }
                continue;
            }

            // ### 单词（三级标题）
            if (line.startsWith('### ')) {
                if (currentWord) {
                    words.push(this.buildWord(currentWord, currentDef, currentExamples, currentPos));
                }
                currentWord = line.replace(/^###\s+/, '').replace(/\*\*/g, '').trim();
                currentDef = [];
                currentExamples = [];
                currentPos = '';
                continue;
            }

            // ## 分组标题
            if (line.startsWith('## ')) {
                if (currentWord) {
                    words.push(this.buildWord(currentWord, currentDef, currentExamples, currentPos));
                    currentWord = null;
                }
                // 分组标题不做单词解析，跳过
                continue;
            }

            // # 文件标题
            if (line.startsWith('# ')) {
                continue;
            }

            // 引用行 > 例句
            if (line.startsWith('> ')) {
                currentExamples.push(line.replace(/^>\s*/, ''));
                continue;
            }

            // 列表项 - * 或 -
            if (line.startsWith('* ') || line.startsWith('- ')) {
                const content = line.replace(/^[\*\-]\s*/, '');
                
                // 判断是否是词性标记，如 *n.* *v.* *adj.*
                const posMatch = content.match(/^[a-zA-Z]+\.[\s\S]*$/);
                if (posMatch && content.length < 10) {
                    currentPos = content;
                } else if (currentWord) {
                    // 有其他内容的列表项，作为补充释义或例句
                    if (content.includes('：') || content.includes(':')) {
                        currentDef.push(content);
                    } else {
                        currentExamples.push(content);
                    }
                }
                continue;
            }

            // 普通行：作为释义
            if (currentWord && line) {
                // 去掉可能的序号和标点
                const cleaned = line.replace(/^\d+[\.\、\s]+/, '').trim();
                if (cleaned) {
                    currentDef.push(cleaned);
                }
            }
        }

        // 最后一个词
        if (currentWord) {
            words.push(this.buildWord(currentWord, currentDef, currentExamples, currentPos));
        }

        return words;
    },

    buildWord(word, defs, examples, pos) {
        const translation = defs.join('；') || (examples[0] || '');
        return {
            word: word,
            translation: translation,
            definition: defs.join('；'),
            examples: examples,
            pos: pos || '',
            source: 'markdown',
            selected: true,
            learned: false,
            reviewCount: 0,
            addedAt: new Date().toISOString()
        };
    },

    // ====== 智能格式检测 ======

    // 自动检测文本格式并解析
    smartParse(text) {
        text = text.trim();
        if (!text) return [];

        // 判断是不是 Markdown（含 ### 标记）
        if (/^#{1,3}\s/.test(text)) {
            return this.parseMarkdown(text);
        }

        // 判断是不是一段英文文章（多行、长句、含标点）
        if (this.isEnglishParagraph(text)) {
            // 不自动提取——文章需要 AI 辅助
            return null; // 返回 null 表示需要 AI 处理
        }

        // 默认回退到原来的解析器
        return null; // 让 WordManager 处理
    },

    isEnglishParagraph(text) {
        // 检测是否是一段自然英文
        const lines = text.split('\n').filter(l => l.trim());
        if (lines.length === 0) return false;

        // 检查是否大部分行是长英文句子（多于10个字符且含空格）
        let longEnglishLines = 0;
        let totalLines = 0;

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            totalLines++;

            // 含中文字符的不算
            if (/[\u4e00-\u9fff]/.test(trimmed)) continue;

            // 检查是不是长英文句子
            const words = trimmed.split(/\s+/);
            if (words.length >= 4 && trimmed.length > 20) {
                longEnglishLines++;
            }
        }

        // 大部分行是长英文句子
        return totalLines > 0 && (longEnglishLines / totalLines) >= 0.6;
    },

    // ====== AI 智能提取 ======

    // 从英文文章中提取单词（配合 AI 或规则）
    async aiExtractWords(text) {
        // 基础规则提取：找出文章中可能的生词
        const words = this.extractUniqueWords(text);
        
        // 如果有 AI 接口可用，进一步优化
        // 现在先用规则做初版
        return words;
    },

    extractUniqueWords(text) {
        // 去掉标点符号
        const cleaned = text.replace(/[^\w\s'-]/g, ' ').replace(/\s+/g, ' ');
        
        // 提取单词，去重，过滤常见词
        const wordSet = new Set();
        const rawWords = cleaned.split(/\s+/).filter(w => w.length > 0);

        // 常见跳过词（停用词）
        const stopWords = new Set([
            'the','a','an','is','are','was','were','be','been','being',
            'have','has','had','do','does','did','will','would','could','should',
            'may','might','can','shall','must','need','dare','ought',
            'i','you','he','she','it','we','they','me','him','her','us','them',
            'my','your','his','its','our','their','mine','yours','hers','ours','theirs',
            'this','that','these','those','some','any','no','every','each','all','both',
            'and','but','or','nor','for','yet','so','because','if','when','while',
            'where','how','what','which','who','whom','whose','why',
            'not','very','too','so','just','only','also','even','still','already',
            'in','on','at','to','for','with','by','from','of','about','into',
            'through','during','before','after','above','below','between','under',
            'up','down','out','off','over','again','further','then','once',
            'here','there','as','than','more','most','less','least',
            'no','not','nor','neither','never','none','nothing',
            'get','got','gotten','make','made','take','took','taken',
            'say','said','go','went','gone','come','came','see','saw','seen',
            'know','knew','known','think','thought','want','need','like'
        ]);

        for (const word of rawWords) {
            const lower = word.toLowerCase();
            // 去掉词尾标点
            const cleanWord = lower.replace(/^[^a-z]+|[^a-z]+$/g, '');
            if (cleanWord.length < 2) continue;
            if (stopWords.has(cleanWord)) continue;
            if (/^\d+$/.test(cleanWord)) continue;
            wordSet.add(cleanWord);
        }

        return Array.from(wordSet).sort().map(w => ({
            word: w,
            translation: '',  // 留空，需要查词典
            selected: true,
            learned: false,
            source: 'ai-extract',
            reviewCount: 0,
            addedAt: new Date().toISOString()
        }));
    },

    // ====== AI 生成词库 ======

    // AI 辅助：根据主题生成词汇列表
    async generateByTopic(topic, count = 10) {
        // 这里用预设词库 + 随机组合
        // 实际可以用 API 动态生成
        return null; // 暂未实现，以后可通过 AI API 扩展
    },

    // ====== 文件导入已合并到 FileManager ======
};