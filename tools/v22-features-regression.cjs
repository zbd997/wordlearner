const { chromium } = require('playwright');
const { pathToFileURL } = require('url');
const path = require('path');
const assert = require('assert/strict');

(async () => {
    const browser = await chromium.launch({
        executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
        headless: true
    });
    try {
        const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
        const errors = [];
        p.on('pageerror', e => errors.push(e.message));
        await p.goto(pathToFileURL(path.resolve('index.html')).href);
        await p.waitForTimeout(600);

        // Seed initial data
        await p.evaluate(() => {
            AppState.wordList = [
                { id: 1, word: 'resilient', phonetic: '/rɪˈzɪliənt/', translation: 'adj. 有韧性的', selected: true, learned: true, reviewCount: 3 },
                { id: 2, word: 'mitigate', phonetic: '/ˈmɪtɪɡeɪt/', translation: 'v. 缓和；减轻', selected: true, learned: false, reviewCount: 1 }
            ];
            AppState.groups = [{ id: 1, name: '阅读核心词', wordIndexes: [0, 1], createdAt: new Date().toISOString() }];
            AppState.wrongWordsBook = [{ word: 'mitigate', translation: 'v. 缓和；减轻', wrongCount: 4, mastered: false, lastWrongTime: new Date().toISOString() }];
            HistoryManager.addHistory(8, 2, 'en2zh');
            StudyNotes.commit('seed-v22', () => {
                StudyNotes.state.notes['word:1'] = {
                    id: 'word:1', word: 'resilient', phonetic: '/rɪˈzɪliənt/', translation: 'adj. 有韧性的',
                    memo: 're(回)+sil(跳)→弹回来的', example: 'Cities build resilient infrastructure.', exampleTranslation: '城市建设有韧性的基础设施。',
                    tags: '高频, 阅读', updatedAt: new Date().toISOString()
                };
            });
            WordManager.renderWordList();
            GroupManager.renderGroupsList();
            updateStatistics();
        });

        // 1. Article Reader: tap-to-pick chip + word card + capture + Android share receiver
        await p.evaluate(() => StudyNotes.receiveSharedText('Cities are investing in resilient systems to mitigate urban heat islands.'));
        await p.locator('#snArticleSave').click();
        assert.equal(await p.locator('#snArticleWordStrip').isVisible(), true);
        await p.locator('#snArticleWordStrip .sn-article-chip.is-noted').first().click();
        assert.equal(await p.locator('#snWordCard').isVisible(), true);
        assert.match(await p.locator('#snWordCard').textContent(), /已有笔记/);
        await p.locator('#snWcCapture').click();
        assert.equal(await p.evaluate(() => StudyNotes.state.inbox[0].word), 'resilient');
        await p.locator('#snClose').click();

        // 2. Audio Review listening mode
        await p.locator('.right-column [data-tab="practice"]').click();
        await p.locator('#openAudioReviewBtn').click();
        assert.equal(await p.locator('#audioReviewModal').isVisible(), true);
        assert.equal(await p.locator('#arWord').textContent(), 'resilient');
        await p.locator('#arRevealNow').click();
        assert.match(await p.locator('#arNote').textContent(), /弹回来的/);
        await p.locator('#arNext').click();
        assert.equal(await p.locator('#arWord').textContent(), 'mitigate');
        await p.locator('#arClose').click();
        assert.equal(await p.locator('#audioReviewModal').isVisible(), false);

        // 3. Flashcard back-side phonetic/notes + keyboard rating (1 = know)
        await p.locator('#practiceMode').selectOption('flashcard');
        await p.locator('#enableVoice').uncheck();
        await p.locator('#startPracticeBtn').click();
        assert.equal(await p.locator('#flashcardPhonetic').textContent(), '/rɪˈzɪliənt/');
        await p.locator('#flashcard').click();
        assert.match(await p.locator('#flashcardBackNote').textContent(), /弹回来的/);
        await p.keyboard.press('1');
        assert.match(await p.locator('#feedback').textContent(), /记住了/);
        await p.locator('#endPracticeBtn').click();
        await p.locator('#confirmModalOk').click();
        await p.locator('#closeModalBtn').click();

        // 4. Sentence Translation: persistent missed sentence + listening-dictation mode
        await p.evaluate(() => SentencePractice.openStudio());
        await p.locator('#spDirection').selectOption('listen2en');
        await p.locator('#spSource').selectOption('notes');
        await p.locator('#spStartRound').click();
        assert.match(await p.locator('#spPromptText').textContent(), /朗读英文原句/);
        await p.locator('#spAnswerInput').fill('Cities build resilient infrastructure.');
        await p.locator('#spCheckBtn').click();
        await p.locator('[data-sp-rate="again"]').click();
        await p.reload();
        await p.waitForTimeout(500);
        assert.equal(await p.evaluate(() => SentencePractice.getMissedSentences().length), 1);

        // 5. 12-week heatmap + group progress + stubborn weak words
        assert.equal(await p.locator('#studyHeatmapContainer .heatmap-grid .heatmap-cell').count(), 84);
        assert.match(await p.locator('#groupMasteryInsights').textContent(), /阅读核心词/);
        assert.match(await p.locator('#weakWordsInsights').textContent(), /mitigate/);

        // 6. Anki TSV export builder + Incremental merge backup (preserves existing, adds new without dups)
        const tsv = await p.evaluate(() => ExportManager.buildAnkiTsv(AppState.wordList));
        assert.match(tsv, /^#separator:tab/);
        assert.match(tsv, /resilient/);
        assert.match(tsv, /弹回来的/);
        assert.match(tsv, /wordlearner/);

        const mergeResult = await p.evaluate(() => new Promise(resolve => {
            const incoming = {
                data: {
                    wordLearnerData: {
                        wordList: [
                            { id: 99, word: 'resilient', translation: 'adj. 有韧性的', selected: true },
                            { id: 100, word: 'pragmatic', translation: 'adj. 务实的', phonetic: '/præɡˈmætɪk/', selected: true }
                        ],
                        groups: [{ id: 88, name: '新设备词组', wordIndexes: [0, 1] }],
                        wrongWordsBook: []
                    },
                    studyNotes: {
                        notes: { n_new: { id: 'n_new', word: 'pragmatic', translation: 'adj. 务实的', memo: '实用主义的' } },
                        articles: [{ id: 'a_new', title: 'Merged Article', text: 'A pragmatic approach works.' }],
                        sentences: [{ id: 'cs_new', en: 'Take a pragmatic approach.', zh: '采取务实的方法。' }]
                    }
                }
            };
            Utils.mergeBackup(new File([JSON.stringify(incoming)], 'merge.json', { type: 'application/json' }), resolve);
        }));
        assert.equal(mergeResult.ok, true);
        assert.equal(mergeResult.addedWords, 1);
        assert.equal(mergeResult.addedNotes, 1);
        assert.equal(mergeResult.addedArticles, 1);
        assert.equal(mergeResult.addedSentences, 1);
        assert.equal(await p.evaluate(() => AppState.wordList.length), 3);

        // 7. AndroidTTS fallback hook check
        const ttsCalled = await p.evaluate(() => {
            let called = null;
            window.AndroidTTS = { speak: (text, rate, lang) => { called = { text, rate, lang }; return true; }, stop: () => {} };
            const ok = VoiceManager.speakWithBrowserTTS('resilient', true);
            delete window.AndroidTTS;
            return { ok, called };
        });
        assert.equal(ttsCalled.ok, true);
        assert.equal(ttsCalled.called.text, 'resilient');

        assert.deepEqual(errors, []);
        console.log('PASS: v2.2 features (article tap-to-pick & share, Audio Review, flashcard notes & keys, persistent sentence dictation, 12-week heatmap & insights, Anki TSV export, incremental merge backup, AndroidTTS bridge)');
    } finally {
        await browser.close();
    }
})().catch(e => { console.error(e); process.exit(1); });
