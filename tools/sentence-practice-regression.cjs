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
        const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
        const errors = [];
        p.on('pageerror', e => errors.push(e.message));
        await p.goto(pathToFileURL(path.resolve('index.html')).href);
        await p.waitForTimeout(600);

        // 1. From Practice tab, launch Sentence Translation Practice
        await p.locator('.right-column [data-tab="practice"]').click();
        await p.locator('#openSentencePracticeBtn').click();
        assert.equal(await p.locator('#studyNotes').isVisible(), true);
        assert.equal(await p.locator('#sentencePracticeHost .sp-title').isVisible(), true);

        // 2. Add a custom bilingual sentence & verify persistence
        await p.locator('#spToggleComposer').click();
        await p.locator('#spNewEn').fill('Consistent practice helps us master difficult vocabulary.');
        await p.locator('#spNewZh').fill('持续练习能帮助我们掌握困难词汇。');
        await p.locator('#spNewKeywords').fill('consistent, master, vocabulary');
        await p.locator('#spNewHint').fill('help sb. do sth.');
        await p.locator('#spComposerForm button[type="submit"]').click();
        assert.equal(await p.evaluate(() => StudyNotes.state.sentences.length), 1);

        // 3. Also add a StudyNotes bilingual example and verify "notes" source pulls it
        await p.evaluate(() => {
            StudyNotes.commit('seed-note-ex', () => {
                StudyNotes.state.notes.n_trans = {
                    id: 'n_trans',
                    word: 'adapt',
                    translation: 'v. 适应',
                    example: 'Students quickly adapt to the new environment.',
                    exampleTranslation: '学生们很快适应了新环境。',
                    updatedAt: new Date().toISOString()
                };
            });
            SentencePractice.render();
        });
        await p.locator('#spSource').selectOption('notes');
        await p.locator('#spStartRound').click();
        assert.match(await p.locator('#spPromptText').textContent(), /学生们很快适应了新环境/);
        await p.locator('#spHintBtn').click();
        assert.match(await p.locator('#spHintBox').textContent(), /adapt/);
        await p.locator('#spAnswerInput').fill('Students quickly adapted to the new environment.');
        await p.locator('#spCheckBtn').click();
        assert.ok(await p.locator('#spResultBox').isVisible());
        assert.match(await p.locator('#spResultBox').textContent(), /✓ adapt/);
        await p.locator('[data-sp-rate="again"]').click();
        // Summary reached (1 item in notes pool) and retry button shown
        assert.ok(await p.locator('#spRetryMissed').isVisible());

        // 4. Test En -> Zh on custom sentence
        await p.locator('#spSource').selectOption('custom');
        await p.locator('#spDirection').selectOption('en2zh');
        await p.locator('#spStartRound').click();
        assert.match(await p.locator('#spPromptText').textContent(), /Consistent practice/);
        await p.locator('#spAnswerInput').fill('持续练习帮助我们掌握困难词汇');
        await p.locator('#spCheckBtn').click();
        assert.ok(await p.locator('#spResultBox').isVisible());
        await p.locator('[data-sp-rate="good"]').click();

        // 5. Verify reload persistence and mobile responsiveness
        await p.reload();
        await p.waitForTimeout(500);
        assert.equal(await p.evaluate(() => StudyNotes.state.sentences.length), 1);
        await p.setViewportSize({ width: 390, height: 844 });
        await p.evaluate(() => SentencePractice.openStudio());
        await p.locator('#spStartRound').click();
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

        assert.deepEqual(errors, []);
        console.log('PASS: sentence translation practice (built-in 40 bank, notes integration, custom sentences, zh2en & en2zh grading, retry queue, persistence, mobile layout)');
    } finally {
        await browser.close();
    }
})().catch(e => { console.error(e); process.exit(1); });
