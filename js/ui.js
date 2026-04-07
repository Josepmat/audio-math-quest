const UIManager = (function() {

    const startBtn       = document.getElementById('start-btn');
    const gameArea       = document.getElementById('game-area');
    const controlsArea   = document.getElementById('controls');
    const statusPanel    = document.getElementById('status-panel');
    const narrationText  = document.getElementById('narration-text');
    const questionDisplay= document.getElementById('question-display');
    const answerInput    = document.getElementById('answer-input');
    const feedbackDisplay= document.getElementById('feedback-display');
    const scoreDisplay   = document.getElementById('score-display');
    const stageDisplay   = document.getElementById('stage-display');
    const levelDisplay   = document.getElementById('level-display');
    const langSection    = document.getElementById('language-selection');
    const micStatus      = document.getElementById('mic-status');
    const pathChoiceArea = document.getElementById('path-choice-area');
    const pathBtn1       = document.getElementById('path-btn-1');
    const pathBtn2       = document.getElementById('path-btn-2');
    const powerupHUD     = document.getElementById('powerup-hud');

    let cbs = {};
    let inPathChoice = false; // flag to gate normal keys

    function init(callbacks) {
        cbs = callbacks;
        startBtn.addEventListener('click', handleStart);
        pathBtn1.addEventListener('click', () => { if (cbs.onPathChoice) cbs.onPathChoice('easy'); });
        pathBtn2.addEventListener('click', () => { if (cbs.onPathChoice) cbs.onPathChoice('hard'); });
        document.addEventListener('keydown', handleGlobalKey);
        answerInput.addEventListener('keydown', handleInputKey);
    }

    function handleStart() {
        startBtn.classList.add('hidden');
        if (langSection) langSection.classList.add('hidden');
        gameArea.classList.remove('hidden');
        controlsArea.classList.remove('hidden');
        statusPanel.classList.remove('hidden');
        setTimeout(() => answerInput.focus(), 100);
        if (cbs.onStart) cbs.onStart();
    }

    function handleGlobalKey(e) {
        // Start screen: Enter to start
        if (!startBtn.classList.contains('hidden')) {
            if (e.key === 'Enter') handleStart();
            return;
        }

        // Path choice phase: only 1, 2, R
        if (inPathChoice) {
            if (e.key === '1') { if (cbs.onPathChoice) cbs.onPathChoice('easy'); }
            else if (e.key === '2') { if (cbs.onPathChoice) cbs.onPathChoice('hard'); }
            else if (e.code === 'KeyR' || e.code === 'Keyr') { if (cbs.onReplayPath) cbs.onReplayPath(); }
            return;
        }

        // Normal gameplay keys
        if (e.code === 'Space') {
            e.preventDefault();
            if (cbs.onReplay) cbs.onReplay();
        } else if (e.code === 'KeyH' || e.code === 'Keyh') {
            if (cbs.onHint) cbs.onHint();
        } else if (e.code === 'KeyM' || e.code === 'Keym') {
            if (cbs.onMic) cbs.onMic();
        } else if (e.code === 'KeyS' || e.code === 'Keys') {
            if (cbs.onSkip) cbs.onSkip();
        } else if (e.code === 'KeyC' || e.code === 'Keyc') {
            if (cbs.onSecondChance) cbs.onSecondChance();
        }
    }

    function handleInputKey(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            const val = answerInput.value.trim();
            if (val !== '') {
                disableInput();
                if (cbs.onSubmit) cbs.onSubmit(val);
            }
        }
    }

    function showPathChoice(label1, label2) {
        inPathChoice = true;
        pathChoiceArea.classList.remove('hidden');
        document.getElementById('path-choice-text').textContent = `${label1}  vs  ${label2}`;
        disableInput();
    }

    function hidePathChoice() {
        inPathChoice = false;
        pathChoiceArea.classList.add('hidden');
    }

    function updateStatus(score, stageName, levelName, lang) {
        scoreDisplay.textContent = t('score_label', lang, {score});
        stageDisplay.textContent = t('stage_label', lang, {stage: stageName});
        levelDisplay.textContent = t('level_label', lang, {level: levelName});
    }

    function updatePowerupHUD(powerups, lang) {
        const label = t('powerup_label', lang, {
            skip: powerups.skip,
            hint: powerups.hint_boost,
            second: powerups.second_chance
        });
        powerupHUD.textContent = label;
        powerupHUD.classList.remove('hidden');
    }

    function showProblem(visualText) {
        feedbackDisplay.textContent = '';
        feedbackDisplay.className = '';
        answerInput.value = '';
        enableInput();
        questionDisplay.textContent = visualText;
        questionDisplay.classList.remove('fade-in');
        void questionDisplay.offsetWidth;
        questionDisplay.classList.add('fade-in');
    }

    function setNarration(text) { narrationText.textContent = text; }
    function showFeedback(isCorrect, msg) {
        feedbackDisplay.textContent = msg;
        feedbackDisplay.className = isCorrect ? 'correct-text' : 'wrong-text';
    }
    function enableInput() { answerInput.disabled = false; answerInput.focus(); }
    function disableInput() { answerInput.disabled = true; }
    function showMicRecording(on) {
        on ? micStatus.classList.remove('hidden') : micStatus.classList.add('hidden');
    }

    return {
        init, updateStatus, updatePowerupHUD,
        showProblem, setNarration, showFeedback,
        enableInput, disableInput, showMicRecording,
        showPathChoice, hidePathChoice
    };

})();
