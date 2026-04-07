let currentLang = 'en';

document.addEventListener('DOMContentLoaded', () => {
    AudioSystem.init();
    GameEngine.init();

    AudioSystem.initRecognition(
        handleMicResult,
        handleMicError,
        () => UIManager.showMicRecording(false)
    );

    UIManager.init({
        onStart:       startGame,
        onSubmit:      handleAnswerSubmit,
        onReplay:      replayQuestion,
        onHint:        provideHint,
        onMic:         toggleMic,
        onSkip:        usePowerupSkip,
        onSecondChance:usePowerupSecondChance,
        onPathChoice:  handlePathChoice,
        onReplayPath:  replayPathPrompt
    });

    // Show a warning banner in browsers (e.g. Chrome) that have no Malayalam TTS voice
    const langRadios = document.querySelectorAll('input[name="lang"]');
    const mlWarning  = document.getElementById('ml-voice-warning');

    function checkMlVoiceWarning() {
        const selected = document.querySelector('input[name="lang"]:checked');
        if (selected && selected.value === 'ml' && !AudioSystem.hasMalayalamVoice()) {
            if (mlWarning) mlWarning.style.display = 'block';
        } else {
            if (mlWarning) mlWarning.style.display = 'none';
        }
    }

    // Check after voices load (they load async in Chrome)
    speechSynthesis.addEventListener('voiceschanged', checkMlVoiceWarning);
    langRadios.forEach(r => r.addEventListener('change', checkMlVoiceWarning));
    setTimeout(checkMlVoiceWarning, 500); // initial check after short delay
});

// ── Boot ──────────────────────────────────────────────────────────────
function startGame() {
    AudioSystem.initAudioContext();
    const langRadio = document.querySelector('input[name="lang"]:checked');
    if (langRadio) currentLang = langRadio.value;
    AudioSystem.speak(t('welcome', currentLang), true, () => {
        loadNextProblem(true);
    }, currentLang);
}

// ── Path Choice System ────────────────────────────────────────────────
let _pathPromptText = '';

function promptPath() {
    _pathPromptText = t('path_prompt', currentLang);
    AudioSystem.playSoundEffect('path_choice');
    UIManager.showPathChoice(
        t('path_label_easy', currentLang),
        t('path_label_hard', currentLang)
    );
    AudioSystem.speak(_pathPromptText, true, null, currentLang);
}

function replayPathPrompt() {
    AudioSystem.speak(_pathPromptText, true, null, currentLang);
}

function handlePathChoice(choice) {
    GameEngine.setPathChoice(choice);
    UIManager.hidePathChoice();

    const msg = choice === 'easy'
        ? t('path_easy_chosen', currentLang)
        : t('path_hard_chosen', currentLang);

    const q = [{type:'speak', txt: msg}, {type:'pause', ms: 400},
                {type:'callback', cb: () => loadNextProblem(true)}];
    processAudioQueue(q);
}

// ── Problem Loading ───────────────────────────────────────────────────
function loadNextProblem(isFirst = false) {
    // Ask path choice when entering a new stage
    if (GameEngine.shouldPromptPath()) {
        promptPath();
        return;
    }

    const problem = GameEngine.generateProblem(currentLang);
    const state   = GameEngine.getState();

    const stageNameTrans = getStageName(state.stageData);
    const levelNameTrans = getLevelName(state.levelName);

    UIManager.updateStatus(state.score, stageNameTrans, levelNameTrans, currentLang);
    UIManager.updatePowerupHUD(GameEngine.getPowerups(), currentLang);
    UIManager.setNarration(t('stage_' + state.stageData.nameKey + '_narration', currentLang));
    UIManager.showProblem(`${problem.num1} ${problem.operator} ${problem.num2} = ?`);
    AudioSystem.setAmbientTheme(state.stageData.theme);

    const q = [];
    if (isFirst) q.push({type:'speak', txt: t('stage_' + state.stageData.nameKey + '_narration', currentLang)});

    // Announce active event
    if (state.activeEvent) {
        q.push({type:'sound', snd:'event_trigger'});
        q.push({type:'speak', txt: t('event_' + state.activeEvent.id, currentLang)});
    }

    q.push({type:'speak', txt: problem.textStr});
    q.push({type:'callback', cb: () => UIManager.enableInput()});
    processAudioQueue(q);
}

// ── Answer Submission ─────────────────────────────────────────────────
function handleAnswerSubmit(userAnswer) {
    const result = GameEngine.checkAnswer(userAnswer);
    const state  = GameEngine.getState();

    UIManager.updateStatus(state.score, getStageName(state.stageData), getLevelName(state.levelName), currentLang);
    UIManager.updatePowerupHUD(GameEngine.getPowerups(), currentLang);

    const q = [];
    const qSpk = txt => q.push({type:'speak', txt});
    const qSnd = snd => q.push({type:'sound', snd});
    const qMs  = ms  => q.push({type:'pause', ms});
    const qCb  = cb  => q.push({type:'callback', cb});

    if (result.isCorrect) {
        UIManager.showFeedback(true, t('visual_correct', currentLang, {ans: result.correctAnswer}));
        qSnd('correct');
        qSpk(getRandom(Translations[currentLang].praises) + ' ' + t('moving_forward', currentLang));

        if (result.streakHit) {
            qSnd('streak');
            qSpk(t('streak_bonus', currentLang, {count: result.streakHit}));
        }

        if (result.badgeUnlocked) {
            qSnd('badge');
            qSpk(t('badge_unlocked', currentLang, {badgeName: t(result.badgeUnlocked, currentLang)}));
        }

        if (result.powerupEarned) {
            qSnd('powerup');
            const puKey = 'powerup_earned_' + (result.powerupEarned === 'hint_boost' ? 'hint' :
                           result.powerupEarned === 'second_chance' ? 'second' : 'skip');
            qSpk(t(puKey, currentLang));
        }

        if (result.activeEvent && (result.activeEvent.id === 'bonus_round')) {
            qSpk(t('event_bonus_over', currentLang));
        }
        if (result.activeEvent && result.activeEvent.id === 'storm') {
            qSpk(t('event_storm_over', currentLang));
        }

        if (result.isVictory) {
            qSnd('victory');
            qSpk(t('victory', currentLang));
            UIManager.showFeedback(true, '🏆 YOU WIN!');
            AudioSystem.setAmbientTheme('none');
        } else {
            if (result.stageUp) { qSnd('levelup'); qSpk(t('stage_up', currentLang, {stageName: getStageName(result.stageData)})); }
            else if (result.levelChange === 'up')   { qSnd('levelup'); qSpk(t('level_up', currentLang)); }
            else if (result.levelChange === 'down')  { qSpk(t('level_down_praise', currentLang)); }
            qMs(500); qCb(() => loadNextProblem(result.stageUp));
        }
    } else {
        UIManager.showFeedback(false, t('visual_incorrect', currentLang, {ans: result.correctAnswer}));

        // Check if event allows a second chance automatically
        if (result.activeEvent && result.activeEvent.secondChance) {
            UIManager.showFeedback(false, 'Second chance from the merchant!');
            qSnd('wrong');
            qSpk('The merchant\'s deal gives you one more try!');
            qMs(400); qCb(() => { UIManager.enableInput(); });
            processAudioQueue(q);
            return;
        }

        qSnd('wrong');
        qSpk(getRandom(Translations[currentLang].misses) + ' ' + t('correct_was', currentLang, {ans: result.correctAnswer}));
        if (result.needsPractice) qSpk(t('practice_time', currentLang));
        if (result.levelChange === 'down') qSpk(t('level_down_miss', currentLang));
        qMs(500); qCb(() => loadNextProblem(false));
    }

    processAudioQueue(q);
}

// ── Power-Ups ─────────────────────────────────────────────────────────
function usePowerupSkip() {
    if (GameEngine.usePowerup('skip')) {
        UIManager.showFeedback(true, t('powerup_used_skip', currentLang));
        const q = [
            {type:'sound', snd:'powerup'},
            {type:'speak', txt: t('powerup_used_skip', currentLang)},
            {type:'pause', ms: 400},
            {type:'callback', cb: () => loadNextProblem(false)}
        ];
        processAudioQueue(q);
    } else {
        AudioSystem.speak(t('powerup_none', currentLang), true, null, currentLang);
    }
}

function usePowerupSecondChance() {
    if (GameEngine.useSecondChance()) {
        UIManager.showFeedback(true, t('powerup_used_second', currentLang));
        AudioSystem.speak(t('powerup_used_second', currentLang), true, () => {
            UIManager.enableInput();
        }, currentLang);
    } else {
        AudioSystem.speak(t('powerup_none', currentLang), true, null, currentLang);
    }
}

// ── Queue Runner ──────────────────────────────────────────────────────
function processAudioQueue(queue) {
    if (!queue.length) return;
    const item = queue.shift();
    if (item.type === 'speak') {
        AudioSystem.speak(item.txt, true, () => processAudioQueue(queue), currentLang);
    } else if (item.type === 'sound') {
        AudioSystem.playSoundEffect(item.snd);
        processAudioQueue(queue);
    } else if (item.type === 'pause') {
        setTimeout(() => processAudioQueue(queue), item.ms);
    } else if (item.type === 'callback') {
        item.cb();
        processAudioQueue(queue);
    }
}

// ── Helpers ───────────────────────────────────────────────────────────
function getStageName(sd) { return t('stage_' + sd.nameKey + '_name', currentLang); }
function getLevelName(lv) { return t('level_' + lv.toLowerCase(), currentLang); }
function getRandom(arr)   { return arr ? arr[Math.floor(Math.random() * arr.length)] : ''; }

function replayQuestion() {
    const s = GameEngine.getState();
    if (s.currentProblem) {
        UIManager.showFeedback(true, t('replaying', currentLang));
        AudioSystem.speak(s.currentProblem.textStr, true, () => {
            UIManager.showFeedback(true, '');
            UIManager.enableInput();
        }, currentLang);
    }
}

function provideHint() {
    const s = GameEngine.getState();
    if (!s.currentProblem) return;
    const p   = s.currentProblem;
    const txt = t('hint_prefix', currentLang) + t('hint_' + p.textKey, currentLang, {num1: p.num1, num2: p.num2});
    UIManager.showFeedback(true, txt);
    AudioSystem.speak(txt, true, () => UIManager.enableInput(), currentLang);
}

// ── Mic ───────────────────────────────────────────────────────────────
function toggleMic() {
    const ok = AudioSystem.startListening(currentLang);
    if (ok) UIManager.showMicRecording(true);
    else UIManager.showFeedback(false, t('mic_not_supported', currentLang));
}
function handleMicError() {
    UIManager.showMicRecording(false);
    UIManager.showFeedback(false, t('mic_error', currentLang));
}
function handleMicResult(transcript) {
    UIManager.showMicRecording(false);
    const num = parseNumberFromText(transcript);
    if (num !== null) {
        UIManager.showFeedback(true, t('mic_heard', currentLang, {num}));
        handleAnswerSubmit(num.toString());
    } else {
        UIManager.showFeedback(false, t('mic_no_number', currentLang, {text: transcript}));
        AudioSystem.speak(t('mic_no_number', currentLang, {text: transcript}), true, null, currentLang);
    }
}
function parseNumberFromText(text) {
    const m = text.match(/\d+/);
    if (m) return parseInt(m[0], 10);
    const wMap = {"zero":0,"one":1,"two":2,"three":3,"four":4,"five":5,"six":6,"seven":7,"eight":8,"nine":9,"ten":10,"eleven":11,"twelve":12};
    for (const tok of text.toLowerCase().split(/\s+/)) {
        if (wMap[tok] !== undefined) return wMap[tok];
    }
    return null;
}
