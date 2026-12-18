// 句子翻译练习模块：支持内置精选句库 + 笔记双语例句 + 自定义句库，完全离线可用。
const SentencePractice = {
    source: 'all',       // 'all' | 'notes' | 'custom' | 'builtin'
    category: 'all',
    direction: 'zh2en',  // 'zh2en' | 'en2zh'
    session: null,       // { queue, idx, results, retryIds, revealedHint, evaluated }
    composerOpen: false,

    BUILTIN_BANK: [
        // 1. 高频核心词汇句型
        { id: 'b1', category: '高频核心句型', level: '高考核心', en: 'With determination and patience, you can adapt to almost any new environment.', zh: '只要有决心和耐心，你几乎可以适应任何新环境。', keywords: ['determination', 'adapt', 'environment'], hint: 'adapt to 适应；determination 决心' },
        { id: 'b2', category: '高频核心句型', level: '高考核心', en: 'I would really appreciate it if you could give me some practical advice.', zh: '如果你能给我一些实用建议，我将非常感激。', keywords: ['appreciate', 'practical', 'advice'], hint: 'I would appreciate it if... 如果……我将不胜感激' },
        { id: 'b3', category: '高频核心句型', level: '高考核心', en: 'Regular exercise contributes significantly to both physical and mental health.', zh: '规律运动对身心健康都有显著贡献。', keywords: ['regular', 'contribute', 'physical', 'mental'], hint: 'contribute to 对……做出贡献/有助于' },
        { id: 'b4', category: '高频核心句型', level: '高考核心', en: 'It is difficult to concentrate on your studies when there is too much noise.', zh: '周围噪音太大时，很难专心学习。', keywords: ['difficult', 'concentrate', 'noise'], hint: 'concentrate on 专注于' },
        { id: 'b5', category: '高频核心句型', level: '高考核心', en: 'We should distinguish between urgent tasks and truly important ones.', zh: '我们应当区分紧急任务和真正重要的任务。', keywords: ['distinguish', 'urgent', 'important'], hint: 'distinguish between A and B 区分 A 和 B' },
        { id: 'b6', category: '高频核心句型', level: '高考核心', en: 'Reading widely exposes students to different cultures and perspectives.', zh: '广泛阅读能让学生接触到不同的文化和视角。', keywords: ['expose', 'culture', 'perspective'], hint: 'expose sb. to sth. 使某人接触到某事物' },
        { id: 'b7', category: '高频核心句型', level: '高考核心', en: 'She finally convinced her parents to support her decision to study abroad.', zh: '她最终说服了父母支持她出国留学的决定。', keywords: ['convince', 'support', 'decision', 'abroad'], hint: 'convince sb. to do sth. 说服某人做某事' },
        { id: 'b8', category: '高频核心句型', level: '高考核心', en: 'Small daily habits can gradually transform the way we think and work.', zh: '每天的小习惯能逐渐改变我们思考和工作的方式。', keywords: ['habit', 'gradually', 'transform'], hint: 'gradually 逐渐地；transform 彻底改变' },
        { id: 'b9', category: '高频核心句型', level: '四六级进阶', en: 'We cannot afford to ignore the long-term impact of climate change.', zh: '我们承担不起忽视气候变化长期影响的后果。', keywords: ['afford', 'ignore', 'impact', 'climate'], hint: 'cannot afford to do 承担不起……的后果' },
        { id: 'b10', category: '高频核心句型', level: '四六级进阶', en: 'Maintaining a positive attitude helps us overcome unexpected obstacles.', zh: '保持积极的心态有助于我们克服意想不到的障碍。', keywords: ['maintain', 'positive', 'attitude', 'overcome', 'obstacle'], hint: 'maintain 保持；overcome obstacles 克服障碍' },

        // 2. 从句与逻辑连接
        { id: 'b11', category: '从句与逻辑连接', level: '高考核心', en: 'Despite the heavy rain, the volunteers arrived at the community center on time.', zh: '尽管下着大雨，志愿者们还是按时到达了社区中心。', keywords: ['despite', 'volunteer', 'community', 'time'], hint: 'despite + 名词短语（不加 of）' },
        { id: 'b12', category: '从句与逻辑连接', level: '高考核心', en: 'Whether we succeed depends largely on how well we prepare in advance.', zh: '我们能否成功很大程度上取决于提前准备得有多充分。', keywords: ['whether', 'succeed', 'depend', 'prepare', 'advance'], hint: 'Whether... 主语从句 + depend on + in advance' },
        { id: 'b13', category: '从句与逻辑连接', level: '高考核心', en: 'The museum whose roof was recently restored attracts thousands of visitors every week.', zh: '那座屋顶最近刚修复的博物馆每周吸引数千名游客。', keywords: ['museum', 'whose', 'restore', 'attract', 'visitor'], hint: 'whose 引导定语从句，表示“……的”' },
        { id: 'b14', category: '从句与逻辑连接', level: '高考核心', en: 'Not only did the lecture broaden our horizons, but it also sparked our curiosity.', zh: '这场讲座不仅拓宽了我们的视野，还激发了我们的好奇心。', keywords: ['not only', 'lecture', 'broaden', 'horizon', 'curiosity'], hint: 'Not only 置于句首引发部分倒装：Not only did...' },
        { id: 'b15', category: '从句与逻辑连接', level: '高考核心', en: 'You will not make real progress unless you put what you have learned into practice.', zh: '除非把学到的知识付诸实践，否则你不会取得真正的进步。', keywords: ['progress', 'unless', 'practice'], hint: 'unless 除非；put... into practice 付诸实践' },
        { id: 'b16', category: '从句与逻辑连接', level: '高考核心', en: 'He chose to tackle the problem directly rather than complain about the difficulty.', zh: '他选择直接解决问题，而不是抱怨困难。', keywords: ['tackle', 'directly', 'rather than', 'complain'], hint: 'rather than 而不是；tackle 处理/解决' },
        { id: 'b17', category: '从句与逻辑连接', level: '四六级进阶', en: 'The experiment was so carefully designed that every detail could be verified.', zh: '这项实验设计得如此严谨，以至于每个细节都能被验证。', keywords: ['experiment', 'design', 'detail', 'verify'], hint: 'so... that... 如此……以至于……；verify 验证' },
        { id: 'b18', category: '从句与逻辑连接', level: '四六级进阶', en: 'Provided that everyone follows the schedule, the project will be completed ahead of time.', zh: '只要每个人都按计划执行，项目就会提前完成。', keywords: ['provided', 'schedule', 'project', 'complete', 'ahead'], hint: 'Provided that 只要/假如；ahead of time 提前' },
        { id: 'b19', category: '从句与逻辑连接', level: '四六级进阶', en: 'We should create an atmosphere where young people feel encouraged to innovate.', zh: '我们应该营造一种氛围，让年轻人感到受鼓励去创新。', keywords: ['atmosphere', 'where', 'encourage', 'innovate'], hint: 'atmosphere + where 引导定语从句（抽象地点）' },
        { id: 'b20', category: '从句与逻辑连接', level: '四六级进阶', en: 'No matter how busy you are, sparing twenty minutes a day for review is worthwhile.', zh: '无论你多忙，每天抽出二十分钟复习都是值得的。', keywords: ['no matter', 'spare', 'review', 'worthwhile'], hint: 'No matter how + adj. 无论多……；worthwhile 值得的' },

        // 3. 非谓语与强调倒装
        { id: 'b21', category: '非谓语与倒装', level: '高考核心', en: 'Faced with fierce competition, the company decided to invest more in research.', zh: '面对激烈的竞争，这家公司决定在研发上投入更多。', keywords: ['faced', 'fierce', 'competition', 'invest', 'research'], hint: 'Faced with... 过去分词短语作状语' },
        { id: 'b22', category: '非谓语与倒装', level: '高考核心', en: 'Compared with traditional methods, digital tools make reviewing much more efficient.', zh: '与传统方法相比，数字工具让复习高效得多。', keywords: ['compared', 'traditional', 'digital', 'efficient'], hint: 'Compared with... 与……相比' },
        { id: 'b23', category: '非谓语与倒装', level: '高考核心', en: 'It is consistent effort rather than sudden inspiration that leads to mastery.', zh: '带来精通的是持续的努力，而非突如其来的灵感。', keywords: ['consistent', 'effort', 'inspiration', 'mastery'], hint: '强调句：It is ... that ...' },
        { id: 'b24', category: '非谓语与倒装', level: '高考核心', en: 'Only when we lose something precious do we truly realize its value.', zh: '只有当我们失去珍贵的东西时，才真正意识到它的价值。', keywords: ['only when', 'precious', 'realize', 'value'], hint: 'Only + 状语从句位于句首，主句部分倒装：do we...' },
        { id: 'b25', category: '非谓语与倒装', level: '高考核心', en: 'Having reviewed all his notes, he felt far more confident about the upcoming exam.', zh: '复习完所有笔记后，他对即将到来的考试更有信心了。', keywords: ['review', 'confident', 'upcoming', 'exam'], hint: 'Having done... 现在分词完成式表先于主句发生的动作' },
        { id: 'b26', category: '非谓语与倒装', level: '四六级进阶', en: 'With technology advancing rapidly, lifelong learning has become a necessity.', zh: '随着科技飞速发展，终身学习已成为必需。', keywords: ['technology', 'advance', 'rapidly', 'lifelong', 'necessity'], hint: 'with + 宾语 + doing 独立复合结构' },
        { id: 'b27', category: '非谓语与倒装', level: '四六级进阶', en: 'There is no denying that reading original articles strengthens vocabulary retention.', zh: '不可否认，阅读英文原文能增强词汇记忆。', keywords: ['denying', 'original', 'article', 'strengthen', 'vocabulary'], hint: 'There is no denying that... 不可否认……' },
        { id: 'b28', category: '非谓语与倒装', level: '四六级进阶', en: 'The more frequently you recall a word in context, the longer it stays in memory.', zh: '你在语境中回忆一个词越频繁，它在记忆里停留得就越久。', keywords: ['frequently', 'recall', 'context', 'memory'], hint: 'The more..., the more... 越……越……' },
        { id: 'b29', category: '非谓语与倒装', level: '四六级进阶', en: 'What matters most is not how fast you start, but whether you keep going.', zh: '最重要的不是你起步有多快，而是你能否坚持下去。', keywords: ['matter', 'whether', 'keep'], hint: 'What matters most is... 最重要的是……' },
        { id: 'b30', category: '非谓语与倒装', level: '四六级进阶', en: 'Not until the results were announced did she realize how much she had improved.', zh: '直到成绩公布，她才意识到自己进步了多少。', keywords: ['not until', 'result', 'announce', 'improve'], hint: 'Not until... 置于句首，主句部分倒装' },

        // 4. 写作高分与实用表达
        { id: 'b31', category: '写作高分表达', level: '写作高分', en: 'We should never take the kindness and support of our families for granted.', zh: '我们绝不应把家人的善意和支持视为理所当然。', keywords: ['kindness', 'support', 'granted'], hint: 'take ... for granted 把……视为理所当然' },
        { id: 'b32', category: '写作高分表达', level: '写作高分', en: 'Effective communication plays a vital role in building trust within a team.', zh: '有效沟通在建立团队信任方面起着至关重要的作用。', keywords: ['effective', 'communication', 'vital', 'role', 'trust'], hint: 'play a vital role in 在……中起至关重要作用' },
        { id: 'b33', category: '写作高分表达', level: '写作高分', en: 'Even a modest act of generosity can make a lasting difference to someone in need.', zh: '哪怕一次小小的慷慨之举，也能给需要帮助的人带来持久的改变。', keywords: ['modest', 'generosity', 'lasting', 'difference'], hint: 'make a difference 产生影响/带来改变' },
        { id: 'b34', category: '写作高分表达', level: '写作高分', en: 'Students need to strike a healthy balance between academic pressure and personal rest.', zh: '学生需要在学业压力和个人休息之间找到健康的平衡。', keywords: ['strike', 'balance', 'academic', 'pressure'], hint: 'strike a balance between A and B 在 A 与 B 之间取得平衡' },
        { id: 'b35', category: '写作高分表达', level: '写作高分', en: 'The campaign aims to arouse public awareness of protecting endangered wildlife.', zh: '这项活动旨在唤起公众保护濒危野生动物的意识。', keywords: ['campaign', 'arouse', 'awareness', 'endangered', 'wildlife'], hint: 'arouse public awareness of 唤起公众对……的意识' },
        { id: 'b36', category: '写作高分表达', level: '写作高分', en: 'In the long run, investing time in deep understanding pays off far better than rote memorization.', zh: '从长远来看，把时间投入深度理解比死记硬背回报大得多。', keywords: ['long run', 'invest', 'understanding', 'pay off'], hint: 'in the long run 从长远看；pay off 取得回报' },
        { id: 'b37', category: '写作高分表达', level: '写作高分', en: 'Always bear in mind that mistakes are valuable feedback rather than signs of failure.', zh: '请始终牢记，错误是宝贵的反馈，而不是失败的标志。', keywords: ['bear in mind', 'valuable', 'feedback', 'failure'], hint: 'bear in mind 牢记' },
        { id: 'b38', category: '写作高分表达', level: '写作高分', en: 'Young professionals must keep pace with emerging trends while sharpening core skills.', zh: '年轻职场人必须在跟上新兴趋势的同时打磨核心技能。', keywords: ['keep pace', 'emerging', 'trend', 'core', 'skill'], hint: 'keep pace with 跟上……的步伐' },
        { id: 'b39', category: '写作高分表达', level: '写作高分', en: 'Failure did not discourage him; on the contrary, it strengthened his resolve.', zh: '失败没有让他气馁；相反，它坚定了他的决心。', keywords: ['discourage', 'contrary', 'strengthen', 'resolve'], hint: 'on the contrary 相反' },
        { id: 'b40', category: '写作高分表达', level: '写作高分', en: 'The newly launched service has lived up to the high expectations of its users.', zh: '这项新推出的服务不负用户的高度期待。', keywords: ['launch', 'live up to', 'expectation'], hint: 'live up to 不辜负/达到（期望）' }
    ],

    EN_STOPWORDS: new Set([
        'a', 'an', 'the', 'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being',
        'to', 'of', 'in', 'on', 'at', 'for', 'by', 'with', 'from', 'as', 'it', 'its',
        'this', 'that', 'these', 'those', 'and', 'or', 'but', 'so', 'if', 'into',
        'i', 'you', 'he', 'she', 'we', 'they', 'me', 'him', 'her', 'us', 'them',
        'my', 'your', 'his', 'our', 'their', 'do', 'does', 'did', 'will', 'would',
        'can', 'could', 'should', 'may', 'might', 'have', 'has', 'had', 'there'
    ]),

    getNoteSentences() {
        if (typeof StudyNotes === 'undefined' || !StudyNotes.state || !StudyNotes.state.notes) return [];
        const items = [];
        Object.entries(StudyNotes.state.notes).forEach(([key, note]) => {
            if (!note) return;
            if (note.example && note.example.trim() && note.exampleTranslation && note.exampleTranslation.trim()) {
                items.push({
                    id: `note:${key}:0`,
                    sourceType: 'notes',
                    category: '我的笔记例句',
                    level: note.word || '笔记',
                    en: note.example.trim(),
                    zh: note.exampleTranslation.trim(),
                    keywords: note.word ? [note.word.trim()] : [],
                    hint: `来自单词笔记「${note.word || ''}」${note.translation ? ' · ' + note.translation : ''}`,
                    noteKey: key
                });
            }
            (note.extraExamples || []).forEach((ex, idx) => {
                if (ex && ex.text && ex.text.trim() && ex.translation && ex.translation.trim()) {
                    items.push({
                        id: `note:${key}:${idx + 1}`,
                        sourceType: 'notes',
                        category: '我的笔记例句',
                        level: note.word || '笔记',
                        en: ex.text.trim(),
                        zh: ex.translation.trim(),
                        keywords: note.word ? [note.word.trim()] : [],
                        hint: `来自单词笔记「${note.word || ''}」扩展例句`,
                        noteKey: key
                    });
                }
            });
        });
        return items;
    },

    getCustomSentences() {
        if (typeof StudyNotes === 'undefined' || !StudyNotes.state || !Array.isArray(StudyNotes.state.sentences)) return [];
        return StudyNotes.state.sentences
            .filter(s => s && s.en && s.zh)
            .map(s => ({
                id: s.id,
                sourceType: 'custom',
                category: s.category || '自定义句库',
                level: '自定义',
                en: s.en.trim(),
                zh: s.zh.trim(),
                keywords: Array.isArray(s.keywords) ? s.keywords : String(s.keywords || '').split(/[,，\s]+/).filter(Boolean),
                hint: s.hint || ''
            }));
    },

    getProgressMap() {
        if (typeof StudyNotes === 'undefined' || !StudyNotes.state) return {};
        if (!StudyNotes.state.sentenceProgress || typeof StudyNotes.state.sentenceProgress !== 'object') {
            StudyNotes.state.sentenceProgress = {};
        }
        return StudyNotes.state.sentenceProgress;
    },

    getAllSentences() {
        return [
            ...this.getNoteSentences(),
            ...this.getCustomSentences(),
            ...this.BUILTIN_BANK.map(b => ({ ...b, sourceType: 'builtin' }))
        ];
    },

    getMissedSentences() {
        const map = this.getProgressMap();
        return this.getAllSentences().filter(item => map[item.id]?.needsReview);
    },

    getPool() {
        const notes = this.getNoteSentences();
        const custom = this.getCustomSentences();
        const builtin = this.BUILTIN_BANK.map(b => ({ ...b, sourceType: 'builtin' }));

        let pool = [];
        if (this.source === 'notes') pool = notes;
        else if (this.source === 'custom') pool = custom;
        else if (this.source === 'builtin') pool = builtin;
        else if (this.source === 'missed') pool = this.getMissedSentences();
        else pool = [...notes, ...custom, ...builtin];

        if (this.category !== 'all') {
            pool = pool.filter(item => item.category === this.category);
        }
        return pool;
    },

    getCategories() {
        const all = this.source === 'missed' ? this.getMissedSentences() : this.getAllSentences();
        const filtered = (this.source === 'all' || this.source === 'missed') ? all : all.filter(x => x.sourceType === this.source);
        return [...new Set(filtered.map(x => x.category))];
    },

    normalizeEn(text) {
        return String(text || '')
            .toLowerCase()
            .replace(/[’‘`]/g, "'")
            .replace(/\bcan't\b/g, 'cannot')
            .replace(/\bwon't\b/g, 'will not')
            .replace(/\bdon't\b/g, 'do not')
            .replace(/\bdoesn't\b/g, 'does not')
            .replace(/\bdidn't\b/g, 'did not')
            .replace(/\bisn't\b/g, 'is not')
            .replace(/\baren't\b/g, 'are not')
            .replace(/\bwasn't\b/g, 'was not')
            .replace(/\bweren't\b/g, 'were not')
            .replace(/\bhasn't\b/g, 'has not')
            .replace(/\bhaven't\b/g, 'have not')
            .replace(/\bwouldn't\b/g, 'would not')
            .replace(/\bshouldn't\b/g, 'should not')
            .replace(/\bcouldn't\b/g, 'could not')
            .replace(/\bit's\b/g, 'it is')
            .replace(/\bthat's\b/g, 'that is')
            .replace(/\bi'm\b/g, 'i am')
            .replace(/\bwe're\b/g, 'we are')
            .replace(/\bthey're\b/g, 'they are')
            .replace(/\byou're\b/g, 'you are')
            .replace(/[^a-z0-9'\s-]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    },

    stemEn(word) {
        let w = word.toLowerCase().replace(/^'+|'+$/g, '');
        if (w.length <= 3) return w;
        if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
        if (w.endsWith('ied') && w.length > 4) return w.slice(0, -3) + 'y';
        if (w.endsWith('ing') && w.length > 5) return w.slice(0, -3).replace(/(.)\1$/, '$1');
        if (w.endsWith('ed') && w.length > 4) return w.slice(0, -2).replace(/(.)\1$/, '$1');
        if (w.endsWith('es') && w.length > 4) return w.slice(0, -2);
        if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) return w.slice(0, -1);
        return w;
    },

    matchesToken(userTokens, userStems, phrase) {
        const norm = this.normalizeEn(phrase);
        if (!norm) return false;
        const parts = norm.split(' ');
        if (parts.length > 1) {
            return parts.every(p => userTokens.has(p) || userStems.has(this.stemEn(p)));
        }
        return userTokens.has(norm) || userStems.has(this.stemEn(norm));
    },

    evaluate(userInput, item, direction) {
        const input = String(userInput || '').trim();
        if (direction === 'zh2en' || direction === 'listen2en') {
            const normUser = this.normalizeEn(input);
            const normRef = this.normalizeEn(item.en);
            const userWords = normUser ? normUser.split(' ') : [];
            const refWords = normRef ? normRef.split(' ') : [];
            const userSet = new Set(userWords);
            const userStems = new Set(userWords.map(w => this.stemEn(w)));
            const refContent = refWords.filter(w => !this.EN_STOPWORDS.has(w));
            const userContent = userWords.filter(w => !this.EN_STOPWORDS.has(w));

            const keywords = (item.keywords || []).filter(Boolean);
            const keywordResults = keywords.map(kw => ({
                word: kw,
                hit: this.matchesToken(userSet, userStems, kw)
            }));
            const kwRate = keywordResults.length
                ? keywordResults.filter(k => k.hit).length / keywordResults.length
                : null;

            const refMatched = refContent.filter(w => userSet.has(w) || userStems.has(this.stemEn(w)));
            const precision = userContent.length ? Math.min(1, refMatched.length / userContent.length) : 0;
            const recall = refContent.length ? refMatched.length / refContent.length : 0;
            const f1 = (precision + recall) > 0 ? (2 * precision * recall) / (precision + recall) : 0;

            let score;
            if (normUser === normRef) score = 100;
            else if (kwRate !== null) score = Math.round((kwRate * 0.45 + f1 * 0.55) * 100);
            else score = Math.round(f1 * 100);

            // Build reference highlight HTML
            const refHtml = item.en.split(/(\s+)/).map(tok => {
                if (/^\s+$/.test(tok)) return tok;
                const clean = this.normalizeEn(tok);
                if (!clean) return Utils.escapeHtml(tok);
                const hit = userSet.has(clean) || userStems.has(this.stemEn(clean));
                const isStop = this.EN_STOPWORDS.has(clean);
                if (hit) return `<span class="sp-tok-hit">${Utils.escapeHtml(tok)}</span>`;
                if (!isStop) return `<span class="sp-tok-miss">${Utils.escapeHtml(tok)}</span>`;
                return Utils.escapeHtml(tok);
            }).join('');

            return { score, keywordResults, refHtml, reference: item.en };
        }

        // En -> Zh 语义片段比对
        const stripZh = s => String(s || '').replace(/[\s，。！？、；：""''（）()《》【】,.!?;:\-—]/g, '');
        const filler = new Set(['的', '了', '着', '过', '地', '得', '在', '是', '和', '与', '很', '都', '就', '也', '而', '把', '被', '让', '这', '那', '个', '们']);
        const uChars = [...stripZh(input)].filter(c => !filler.has(c));
        const rChars = [...stripZh(item.zh)].filter(c => !filler.has(c));
        const uSet = new Set(uChars);
        const rSet = new Set(rChars);
        const common = [...rSet].filter(c => uSet.has(c));
        const recall = rSet.size ? common.length / rSet.size : 0;
        const precision = uSet.size ? common.length / uSet.size : 0;
        const f1 = (precision + recall) > 0 ? (2 * precision * recall) / (precision + recall) : 0;
        const score = stripZh(input) === stripZh(item.zh) ? 100 : Math.round(f1 * 100);

        const refHtml = [...item.zh].map(ch => {
            if (uSet.has(ch) && !filler.has(ch)) return `<span class="sp-tok-hit">${Utils.escapeHtml(ch)}</span>`;
            return Utils.escapeHtml(ch);
        }).join('');

        return { score, keywordResults: [], refHtml, reference: item.zh };
    },

    startRound(customQueue = null) {
        const pool = customQueue || this.getPool();
        if (!pool.length) {
            Utils.showNotification('当前筛选条件下暂无双语句子，可切换题库或先添加自定义句子', 'warning');
            return;
        }
        const shuffled = [...pool];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        const limit = Math.min(shuffled.length, 10);
        this.session = {
            queue: shuffled.slice(0, limit),
            idx: 0,
            results: [],
            retryItems: [],
            revealedHint: false,
            evaluated: null,
            userAnswer: ''
        };
        this.render();
        const cur = this.session.queue[0];
        if (cur && (this.direction === 'listen2en' || this.direction === 'listen2zh') && typeof VoiceManager !== 'undefined') {
            setTimeout(() => VoiceManager.speak(cur.en), 150);
        }
        setTimeout(() => document.getElementById('spAnswerInput')?.focus(), 40);
    },

    addCustomSentence(en, zh, hint, keywords) {
        en = en.trim();
        zh = zh.trim();
        if (!en || !zh) {
            Utils.showNotification('请同时填写英文原句和中文翻译', 'warning');
            return false;
        }
        if (typeof StudyNotes === 'undefined') return false;
        const item = {
            id: 'cs_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            en,
            zh,
            hint: hint.trim(),
            keywords: keywords.split(/[,，、\s]+/).map(s => s.trim()).filter(Boolean),
            category: '自定义句库',
            createdAt: new Date().toISOString()
        };
        const ok = StudyNotes.commit('添加自定义翻译句', () => {
            if (!Array.isArray(StudyNotes.state.sentences)) StudyNotes.state.sentences = [];
            StudyNotes.state.sentences.unshift(item);
        });
        if (ok) {
            this.composerOpen = false;
            Utils.showNotification('已加入自定义句库，可随时练习', 'success');
            this.render();
        }
        return ok;
    },

    deleteCustomSentence(id) {
        if (typeof StudyNotes === 'undefined') return;
        const ok = StudyNotes.commit('删除自定义翻译句', () => {
            StudyNotes.state.sentences = (StudyNotes.state.sentences || []).filter(s => s.id !== id);
        });
        if (ok) {
            Utils.showNotification('已删除自定义句子', 'info');
            this.render();
        }
    },

    rateCurrent(rating) {
        if (!this.session) return;
        const item = this.session.queue[this.session.idx];
        const score = this.session.evaluated ? this.session.evaluated.score : 0;
        this.session.results.push({ id: item.id, rating, score });
        if (rating === 'again') {
            this.session.retryItems.push(item);
        }
        // 持久化句子练习进度与待巩固错句标记
        if (typeof StudyNotes !== 'undefined' && StudyNotes.state) {
            const map = this.getProgressMap();
            const prev = map[item.id] || { attempts: 0, bestScore: 0 };
            map[item.id] = {
                attempts: (prev.attempts || 0) + 1,
                bestScore: Math.max(prev.bestScore || 0, score),
                lastRating: rating,
                needsReview: rating === 'again',
                updatedAt: new Date().toISOString()
            };
            try { localStorage.setItem(StudyNotes.key, JSON.stringify(StudyNotes.state)); } catch (e) {}
        }
        this.session.idx++;
        this.session.revealedHint = false;
        this.session.evaluated = null;
        this.session.userAnswer = '';
        this.render();
        if (this.session.idx < this.session.queue.length) {
            const nextItem = this.session.queue[this.session.idx];
            if (nextItem && (this.direction === 'listen2en' || this.direction === 'listen2zh') && typeof VoiceManager !== 'undefined') {
                setTimeout(() => VoiceManager.speak(nextItem.en), 150);
            }
            setTimeout(() => document.getElementById('spAnswerInput')?.focus(), 40);
        }
    },

    render() {
        const host = document.getElementById('sentencePracticeHost');
        if (!host) return;
        const esc = text => Utils.escapeHtml(String(text ?? ''));
        const noteSentences = this.getNoteSentences();
        const customSentences = this.getCustomSentences();
        const missedSentences = this.getMissedSentences();
        const categories = this.getCategories();
        if (this.category !== 'all' && !categories.includes(this.category)) {
            this.category = 'all';
        }
        const pool = this.getPool();

        // Top controls bar
        const headerHtml = `
            <div class="sp-header-card">
                <div class="sp-header-top">
                    <div>
                        <h3 class="sp-title">🌐 句子翻译练习</h3>
                        <p class="sp-subtitle">离线智能关键词核对 + 参考译文对比 + 自评重练，打通「背词 → 造句 → 翻译」闭环</p>
                    </div>
                    <div class="sp-header-actions">
                        <button id="spToggleComposer" type="button" class="btn btn-secondary btn-small">${this.composerOpen ? '收起添加' : '＋ 添加自定义句子'}</button>
                        <button id="spStartRound" type="button" class="btn btn-primary btn-small">🚀 开始本组练习 (${Math.min(pool.length, 10)}句)</button>
                    </div>
                </div>

                <div class="sp-controls-grid">
                    <label>练习方向
                        <select id="spDirection">
                            <option value="zh2en" ${this.direction === 'zh2en' ? 'selected' : ''}>汉译英 (Zh → En)</option>
                            <option value="en2zh" ${this.direction === 'en2zh' ? 'selected' : ''}>英译汉 (En → Zh)</option>
                            <option value="listen2en" ${this.direction === 'listen2en' ? 'selected' : ''}>🎧 听写英文原句 (Audio → En)</option>
                            <option value="listen2zh" ${this.direction === 'listen2zh' ? 'selected' : ''}>🎧 听英文译中文 (Audio → Zh)</option>
                        </select>
                    </label>
                    <label>句库来源
                        <select id="spSource">
                            <option value="all" ${this.source === 'all' ? 'selected' : ''}>全部句库 (${noteSentences.length + customSentences.length + this.BUILTIN_BANK.length})</option>
                            <option value="missed" ${this.source === 'missed' ? 'selected' : ''}>🔥 待巩固错句 (${missedSentences.length})</option>
                            <option value="builtin" ${this.source === 'builtin' ? 'selected' : ''}>内置精选 (${this.BUILTIN_BANK.length})</option>
                            <option value="notes" ${this.source === 'notes' ? 'selected' : ''}>我的笔记例句 (${noteSentences.length})</option>
                            <option value="custom" ${this.source === 'custom' ? 'selected' : ''}>自定义句库 (${customSentences.length})</option>
                        </select>
                    </label>
                    <label>句型分类
                        <select id="spCategory">
                            <option value="all">全部分类 (${pool.length})</option>
                            ${categories.map(c => `<option value="${esc(c)}" ${this.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                        </select>
                    </label>
                </div>

                ${this.composerOpen ? `
                <form id="spComposerForm" class="sp-composer">
                    <div class="sp-composer-title">添加自定义双语句子（自动随学习笔记备份）</div>
                    <label>英文原句<textarea id="spNewEn" rows="2" required maxlength="1000" placeholder="例如：Consistent effort leads to remarkable results."></textarea></label>
                    <label>中文翻译<textarea id="spNewZh" rows="2" required maxlength="1000" placeholder="例如：持续的努力会带来显著的成果。"></textarea></label>
                    <div class="sp-composer-row">
                        <label>核心关键词（逗号分隔，选填）<input id="spNewKeywords" maxlength="300" placeholder="如：consistent, effort, remarkable"></label>
                        <label>结构/用法提示（选填）<input id="spNewHint" maxlength="300" placeholder="如：lead to 导致/带来"></label>
                    </div>
                    <div class="sp-btn-row">
                        <button type="submit" class="btn btn-primary btn-small">💾 保存到自定义句库</button>
                        <button id="spCancelComposer" type="button" class="btn btn-secondary btn-small">取消</button>
                    </div>
                </form>` : ''}
            </div>
        `;

        // Stage body: either idle overview, active question, or round summary
        let stageHtml = '';
        if (!this.session) {
            const notesMissingTrans = typeof StudyNotes !== 'undefined' && StudyNotes.state?.notes
                ? Object.values(StudyNotes.state.notes).filter(n => n.example?.trim() && !n.exampleTranslation?.trim()).length
                : 0;
            stageHtml = `
                <div class="sp-stage-card sp-idle-card">
                    <div class="sp-idle-icon">✍️</div>
                    <h4>准备好开始句子翻译了吗？</h4>
                    <p>当前可用 <strong>${pool.length}</strong> 条双语句子（内置精选 ${this.BUILTIN_BANK.length} 条 · 笔记例句 ${noteSentences.length} 条 · 自定义 ${customSentences.length} 条）。</p>
                    ${notesMissingTrans > 0 ? `<p class="sp-tip-note">💡 你有 ${notesMissingTrans} 条单词笔记已写英文例句但尚未填中文翻译，在「单词笔记」中补上例句中文翻译后即可自动加入这里练习！</p>` : ''}
                    <div class="sp-btn-row sp-center-row">
                        <button id="spBigStart" type="button" class="btn btn-primary">🚀 立即开始 10 句训练</button>
                    </div>
                </div>
                ${customSentences.length ? `
                <div class="sp-custom-list-card">
                    <div class="sp-custom-list-head"><strong>我的自定义句库 (${customSentences.length})</strong></div>
                    <div class="sp-custom-list">
                        ${customSentences.map(s => `
                            <div class="sp-custom-item">
                                <div class="sp-custom-texts">
                                    <div class="sp-custom-en">${esc(s.en)}</div>
                                    <div class="sp-custom-zh">${esc(s.zh)}</div>
                                </div>
                                <div class="sp-custom-actions">
                                    <button type="button" class="btn btn-secondary btn-small" data-sp-speak="${esc(s.en)}">🔊</button>
                                    <button type="button" class="btn btn-secondary btn-small sp-del-btn" data-sp-del="${esc(s.id)}">删除</button>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>` : ''}
            `;
        } else if (this.session.idx >= this.session.queue.length) {
            const total = this.session.results.length;
            const good = this.session.results.filter(r => r.rating === 'good').length;
            const ok = this.session.results.filter(r => r.rating === 'ok').length;
            const again = this.session.results.filter(r => r.rating === 'again').length;
            const avgScore = total ? Math.round(this.session.results.reduce((s, r) => s + r.score, 0) / total) : 0;
            stageHtml = `
                <div class="sp-stage-card sp-summary-card">
                    <div class="sp-idle-icon">🎉</div>
                    <h4>本组句子翻译完成！</h4>
                    <div class="sp-summary-stats">
                        <div class="sp-stat-box is-good"><strong>${good}</strong><span>准确掌握</span></div>
                        <div class="sp-stat-box is-ok"><strong>${ok}</strong><span>基本达意</span></div>
                        <div class="sp-stat-box is-again"><strong>${again}</strong><span>需重练</span></div>
                        <div class="sp-stat-box"><strong>${avgScore}%</strong><span>参考匹配均分</span></div>
                    </div>
                    <div class="sp-btn-row sp-center-row">
                        ${this.session.retryItems.length ? `<button id="spRetryMissed" type="button" class="btn btn-warning">🔁 重练本组需巩固句 (${this.session.retryItems.length})</button>` : ''}
                        <button id="spNextRound" type="button" class="btn btn-primary">🚀 再练一组</button>
                        <button id="spExitRound" type="button" class="btn btn-secondary">返回总览</button>
                    </div>
                </div>
            `;
        } else {
            const item = this.session.queue[this.session.idx];
            const progress = Math.round(((this.session.idx) / this.session.queue.length) * 100);
            const isListen = this.direction === 'listen2en' || this.direction === 'listen2zh';
            const isTargetEn = this.direction === 'zh2en' || this.direction === 'listen2en';
            const promptText = isListen
                ? '🎧 点击「朗读英文原句」仔细听句，凭听力完成作答'
                : (this.direction === 'zh2en' ? item.zh : item.en);
            const promptLabel = this.direction === 'zh2en'
                ? '请将下列中文翻译成英文：'
                : this.direction === 'en2zh'
                    ? '请将下列英文翻译成中文：'
                    : this.direction === 'listen2en'
                        ? '🎧 听写模式：请听英文原句并写出完整英文：'
                        : '🎧 听译模式：请听英文原句并写出中文译文：';
            const ev = this.session.evaluated;
            stageHtml = `
                <div class="sp-stage-card sp-active-card">
                    <div class="sp-progress-head">
                        <span class="sp-step-pill">第 ${this.session.idx + 1} / ${this.session.queue.length} 句</span>
                        <span class="sp-cat-pill">${esc(item.category)} · ${esc(item.level || '')}</span>
                        <button id="spExitRound" type="button" class="btn btn-secondary btn-small sp-exit-btn">结束本组</button>
                    </div>
                    <div class="sp-progress-track"><div class="sp-progress-fill" style="width:${progress}%"></div></div>

                    <div class="sp-prompt-box">
                        <div class="sp-prompt-label">${promptLabel}</div>
                        <div class="sp-prompt-text" id="spPromptText">${esc(promptText)}</div>
                        <div class="sp-prompt-tools">
                            ${(this.direction === 'en2zh' || isListen) ? `<button id="spSpeakPrompt" type="button" class="btn btn-primary btn-small">🔊 朗读英文原句</button>` : ''}
                            <button id="spHintBtn" type="button" class="btn btn-secondary btn-small">💡 ${this.session.revealedHint ? '已显示提示' : '关键词与句型提示'}</button>
                        </div>
                        ${this.session.revealedHint ? `
                        <div class="sp-hint-box" id="spHintBox">
                            ${isListen ? `<div class="sp-hint-text">中文参考：${esc(item.zh)}</div>` : ''}
                            ${item.keywords?.length ? `<div class="sp-hint-kws">核心词：${item.keywords.map(k => `<span class="sp-kw-chip">${esc(k)}</span>`).join('')}</div>` : ''}
                            ${item.hint ? `<div class="sp-hint-text">提示：${esc(item.hint)}</div>` : ''}
                        </div>` : ''}
                    </div>

                    <div class="sp-input-area">
                        <textarea id="spAnswerInput" rows="3" placeholder="${isTargetEn ? '输入你的英文句子（Ctrl + Enter 快速核对）…' : '输入你的中文翻译（Ctrl + Enter 快速核对）…'}" ${ev ? 'readonly' : ''} autocomplete="off" spellcheck="false">${esc(this.session.userAnswer)}</textarea>
                        ${!ev ? `
                        <div class="sp-btn-row">
                            <button id="spCheckBtn" type="button" class="btn btn-primary">✓ 核对参考译文</button>
                            <button id="spRevealBtn" type="button" class="btn btn-secondary">👀 直接看参考译文</button>
                        </div>` : ''}
                    </div>

                    ${ev ? `
                    <div class="sp-result-box" id="spResultBox">
                        <div class="sp-result-head">
                            <span class="sp-score-pill ${ev.score >= 75 ? 'is-high' : ev.score >= 45 ? 'is-mid' : 'is-low'}">参考匹配度 ${ev.score}%</span>
                            <button id="spSpeakRef" type="button" class="btn btn-secondary btn-small">🔊 朗读英文原句</button>
                            ${item.noteKey ? `<button id="spOpenSourceNote" type="button" class="btn btn-secondary btn-small">📝 打开原词笔记</button>` : ''}
                        </div>
                        <div class="sp-ref-block">
                            <div class="sp-ref-label">参考答案（绿色表示已命中词汇，琥珀色为可补充参考词）：</div>
                            <div class="sp-ref-sentence" id="spRefSentence">${ev.refHtml}</div>
                            ${isListen ? `<div class="sp-ref-hint" style="margin-top:6px;">${this.direction === 'listen2en' ? '中文参考：' + esc(item.zh) : '英文原句：' + esc(item.en)}</div>` : ''}
                        </div>
                        ${ev.keywordResults.length ? `
                        <div class="sp-kw-results">
                            <span>核心词覆盖：</span>
                            ${ev.keywordResults.map(k => `<span class="sp-kw-res ${k.hit ? 'is-hit' : 'is-miss'}">${k.hit ? '✓' : '○'} ${esc(k.word)}</span>`).join('')}
                        </div>` : ''}
                        ${item.hint ? `<div class="sp-ref-hint">💡 句型解析：${esc(item.hint)}</div>` : ''}
                        <div class="sp-self-eval">
                            <span class="sp-eval-prompt">自然语言翻译有多种地道表达，请结合参考译文自评：</span>
                            <div class="sp-eval-btns">
                                <button type="button" class="btn btn-success btn-small" data-sp-rate="good">✅ 准确掌握</button>
                                <button type="button" class="btn btn-warning btn-small" data-sp-rate="ok">🤔 基本达意</button>
                                <button type="button" class="btn btn-danger btn-small" data-sp-rate="again">❌ 需重练</button>
                            </div>
                        </div>
                    </div>` : ''}
                </div>
            `;
        }

        host.innerHTML = `<div class="sp-wrap">${headerHtml}${stageHtml}</div>`;
        this.bindEvents(host);
    },

    bindEvents(host) {
        const dir = document.getElementById('spDirection');
        if (dir) dir.onchange = () => { this.direction = dir.value; this.session = null; this.render(); };
        const src = document.getElementById('spSource');
        if (src) src.onchange = () => { this.source = src.value; this.category = 'all'; this.session = null; this.render(); };
        const cat = document.getElementById('spCategory');
        if (cat) cat.onchange = () => { this.category = cat.value; this.session = null; this.render(); };

        document.getElementById('spToggleComposer')?.addEventListener('click', () => {
            this.composerOpen = !this.composerOpen;
            this.render();
        });
        document.getElementById('spCancelComposer')?.addEventListener('click', () => {
            this.composerOpen = false;
            this.render();
        });
        document.getElementById('spComposerForm')?.addEventListener('submit', e => {
            e.preventDefault();
            this.addCustomSentence(
                document.getElementById('spNewEn').value,
                document.getElementById('spNewZh').value,
                document.getElementById('spNewHint').value,
                document.getElementById('spNewKeywords').value
            );
        });

        document.getElementById('spStartRound')?.addEventListener('click', () => this.startRound());
        document.getElementById('spBigStart')?.addEventListener('click', () => this.startRound());
        document.getElementById('spNextRound')?.addEventListener('click', () => this.startRound());
        document.getElementById('spRetryMissed')?.addEventListener('click', () => {
            if (this.session?.retryItems?.length) this.startRound(this.session.retryItems);
        });
        document.getElementById('spExitRound')?.addEventListener('click', () => {
            this.session = null;
            this.render();
        });

        host.querySelectorAll('[data-sp-speak]').forEach(btn => {
            btn.onclick = () => { if (typeof VoiceManager !== 'undefined') VoiceManager.speak(btn.dataset.spSpeak); };
        });
        host.querySelectorAll('[data-sp-del]').forEach(btn => {
            btn.onclick = () => this.deleteCustomSentence(btn.dataset.spDel);
        });

        const item = this.session && this.session.queue[this.session.idx];
        document.getElementById('spHintBtn')?.addEventListener('click', () => {
            if (!this.session) return;
            this.session.userAnswer = document.getElementById('spAnswerInput')?.value || '';
            this.session.revealedHint = true;
            this.render();
        });
        document.getElementById('spSpeakPrompt')?.addEventListener('click', () => {
            if (item && typeof VoiceManager !== 'undefined') VoiceManager.speak(item.en);
        });
        document.getElementById('spSpeakRef')?.addEventListener('click', () => {
            if (item && typeof VoiceManager !== 'undefined') VoiceManager.speak(item.en);
        });
        document.getElementById('spOpenSourceNote')?.addEventListener('click', () => {
            if (item?.noteKey && typeof StudyNotes !== 'undefined') StudyNotes.openNote(item.noteKey);
        });

        const runCheck = allowEmpty => {
            if (!this.session || !item) return;
            const val = (document.getElementById('spAnswerInput')?.value || '').trim();
            if (!val && !allowEmpty) {
                Utils.showNotification('请先输入你的翻译，或点击“直接看参考译文”', 'info');
                return;
            }
            this.session.userAnswer = val;
            this.session.evaluated = this.evaluate(val, item, this.direction);
            this.render();
        };

        document.getElementById('spCheckBtn')?.addEventListener('click', () => runCheck(false));
        document.getElementById('spRevealBtn')?.addEventListener('click', () => runCheck(true));
        document.getElementById('spAnswerInput')?.addEventListener('keydown', e => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !this.session?.evaluated) {
                e.preventDefault();
                runCheck(false);
            }
        });

        host.querySelectorAll('[data-sp-rate]').forEach(btn => {
            btn.onclick = () => this.rateCurrent(btn.dataset.spRate);
        });
    },

    openStudio() {
        if (typeof StudyNotes !== 'undefined') {
            StudyNotes.open();
            StudyNotes.pane('translate');
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('openSentencePracticeBtn')?.addEventListener('click', () => SentencePractice.openStudio());
    document.getElementById('openClozePracticeQuickBtn')?.addEventListener('click', () => {
        if (typeof StudyNotes !== 'undefined') {
            StudyNotes.open();
            StudyNotes.pane('quiz');
        }
    });
});
