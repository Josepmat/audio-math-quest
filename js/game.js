const GameEngine = (function() {
    
    const LEVELS = {
        ADDITION: 1,
        SUBTRACTION: 2,
        MULTIPLICATION: 3,
        DIVISION: 4,
        MIXED: 5
    };

    const STAGES = [
        { nameKey: "village", minScore: 0,   theme: "village" },
        { nameKey: "forest",  minScore: 80,  theme: "forest" },
        { nameKey: "river",   minScore: 160, theme: "river" },
        { nameKey: "mountain",minScore: 260, theme: "mountain" }
    ];

    // Random Events definition
    const EVENTS = [
        { id: 'bonus_round', scoreMultiplier: 2, secondChance: false },
        { id: 'storm',       scoreMultiplier: 1, secondChance: false },
        { id: 'shortcut',    scoreMultiplier: 1, secondChance: false, bonusScore: 40 },
        { id: 'double_chance', scoreMultiplier: 1, secondChance: true }
    ];

    let state = {
        score: 0,
        level: LEVELS.ADDITION,
        stageIndex: 0,
        history: [],
        currentProblem: null,
        streakCount: 0,
        badges: [],
        stats: {
            '+': { correct: 0, total: 0 },
            '-': { correct: 0, total: 0 },
            '*': { correct: 0, total: 0 },
            '/': { correct: 0, total: 0 }
        },
        focusOp: null,
        // Path system
        pathChoice: null,        // null = not asked yet / 'easy' / 'hard'
        pathMultiplier: 1,
        pathMaxNumBoost: 0,
        // Power-up inventory
        powerups: { skip: 0, hint_boost: 0, second_chance: 0 },
        // Event system
        questionCount: 0,        // counts since last event
        nextEventIn: _rollNextEvent(),
        activeEvent: null,       // current event object or null
        secondChanceUsed: false,
        isSurprise: false
    };

    function _rollNextEvent() {
        return Math.floor(Math.random() * 4) + 5; // fire every 5-8 questions
    }

    function init() {
        const saved = localStorage.getItem('audioMathQuestSaveV3');
        if (saved) {
            try {
                const p = JSON.parse(saved);
                state.score    = p.score    || 0;
                state.level    = p.level    || LEVELS.ADDITION;
                state.badges   = p.badges   || [];
                state.stats    = p.stats    || state.stats;
                state.powerups = p.powerups || { skip: 0, hint_boost: 0, second_chance: 0 };
                state.stageIndex = updateStageByScore();
            } catch(e) {}
        }
    }

    function saveState() {
        localStorage.setItem('audioMathQuestSaveV3', JSON.stringify({
            score: state.score, level: state.level,
            badges: state.badges, stats: state.stats,
            powerups: state.powerups
        }));
    }

    function updateStageByScore() {
        let idx = 0;
        for (let i = STAGES.length - 1; i >= 0; i--) {
            if (state.score >= STAGES[i].minScore) { idx = i; break; }
        }
        return idx;
    }

    // ── Path Choice ──────────────────────────────────────────────────
    function shouldPromptPath() {
        // Prompt once per stage, only if we just entered a new stage (stageIndex > 0)
        return state.stageIndex > 0 && state.pathChoice === null;
    }

    function setPathChoice(choice) { // 'easy' | 'hard'
        state.pathChoice = choice;
        if (choice === 'easy') {
            state.pathMultiplier = 1;
            state.pathMaxNumBoost = -2; // smaller numbers
        } else {
            state.pathMultiplier = 2;
            state.pathMaxNumBoost = 5; // bigger numbers
        }
    }

    function resetPathForNewStage() {
        state.pathChoice = null; // Will re-prompt next stage
        state.pathMultiplier = 1;
        state.pathMaxNumBoost = 0;
    }

    // ── Problem Generation ────────────────────────────────────────────
    function generateProblem(lang = 'en') {
        state.questionCount++;

        // Check for event trigger
        state.activeEvent = null;
        state.secondChanceUsed = false;
        if (state.questionCount >= state.nextEventIn) {
            state.activeEvent = EVENTS[Math.floor(Math.random() * EVENTS.length)];
            state.questionCount = 0;
            state.nextEventIn = _rollNextEvent();
        }

        let num1, num2, operator, textKey, answer;
        const maxNum = Math.max(2, state.level * 10 + state.pathMaxNumBoost);

        let availableOps = [];
        if (state.level >= LEVELS.ADDITION)       availableOps.push('+');
        if (state.level >= LEVELS.SUBTRACTION)    availableOps.push('-');
        if (state.level >= LEVELS.MULTIPLICATION) availableOps.push('*');
        if (state.level >= LEVELS.DIVISION)       availableOps.push('/');

        if (state.focusOp) {
            operator = state.focusOp;
            state.focusOp = null;
        } else {
            let opIndex = Math.floor(Math.random() * availableOps.length);
            if (state.level === LEVELS.SUBTRACTION    && Math.random() < 0.6) operator = '-';
            else if (state.level === LEVELS.MULTIPLICATION && Math.random() < 0.6) operator = '*';
            else if (state.level === LEVELS.DIVISION  && Math.random() < 0.6) operator = '/';
            else operator = availableOps[opIndex];
        }

        switch(operator) {
            case '+': num1 = rand(maxNum); num2 = rand(maxNum); answer = num1+num2; textKey='plus'; break;
            case '-': num1 = rand(maxNum)+5; num2 = rand(num1)+1; answer=num1-num2; textKey='minus'; break;
            case '*': { const m=Math.min(12,state.level*3+state.pathMaxNumBoost); num1=rand(m)+2; num2=rand(m)+2; answer=num1*num2; textKey='times'; break; }
            case '/': { const div=rand(10)+2; answer=rand(10)+2; num1=div*answer; num2=div; textKey='divided'; break; }
        }

        const text = t(textKey, lang, { num1, num2 });
        state.currentProblem = { num1, num2, operator, answer, textStr: text, textKey };
        return state.currentProblem;
    }

    function rand(n) { return Math.floor(Math.random() * n) + 1; }

    // ── Answer Checking ────────────────────────────────────────────────
    function checkAnswer(userAnswer) {
        const isCorrect = parseInt(userAnswer, 10) === state.currentProblem.answer;

        state.history.push(isCorrect);
        if (state.history.length > 5) state.history.shift();

        state.stats[state.currentProblem.operator].total++;

        let streakHit = null;
        let powerupEarned = null;
        let eventBonusScore = 0;

        const evt = state.activeEvent;

        if (isCorrect) {
            state.stats[state.currentProblem.operator].correct++;
            state.streakCount++;

            if (state.streakCount === 3 || state.streakCount === 5 || state.streakCount === 10) {
                streakHit = state.streakCount;
            }

            let pts = state.level * 10 * state.pathMultiplier;
            if (evt) {
                if (evt.id === 'bonus_round') pts *= 2;
                if (evt.id === 'shortcut')    { eventBonusScore = evt.bonusScore; pts += eventBonusScore; }
            }
            state.score += pts;

            // Award power-up randomly (15% chance or streak)
            const puRoll = Math.random();
            if (streakHit || puRoll < 0.15) {
                const puTypes = ['skip', 'hint_boost', 'second_chance'];
                const pu = puTypes[Math.floor(Math.random() * puTypes.length)];
                state.powerups[pu] = Math.min(3, state.powerups[pu] + 1);
                powerupEarned = pu;
            }
        } else {
            state.streakCount = 0;
            state.score = Math.max(0, state.score - 5);
        }

        // Badge checks
        let badgeUnlocked = null;
        if (state.score >= 100 && !state.badges.includes('badge_explorer')) {
            state.badges.push('badge_explorer'); badgeUnlocked = 'badge_explorer';
        } else if (state.streakCount >= 5 && !state.badges.includes('badge_accuracy')) {
            state.badges.push('badge_accuracy'); badgeUnlocked = 'badge_accuracy';
        } else if (state.score >= 300 && !state.badges.includes('badge_perfection')) {
            state.badges.push('badge_perfection'); badgeUnlocked = 'badge_perfection';
        }

        // Personalization
        let needsPractice = false;
        if (!isCorrect) {
            for (let op of Object.keys(state.stats)) {
                const s = state.stats[op];
                if (s.total >= 3 && (s.correct / s.total) <= 0.4) {
                    state.focusOp = op;
                    needsPractice = true;
                    s.correct++; s.total++;
                    break;
                }
            }
        }

        saveState();

        const oldStageIndex = state.stageIndex;
        const newStageIndex = updateStageByScore();
        let stageUp = false;
        if (newStageIndex > oldStageIndex) {
            state.stageIndex = newStageIndex;
            stageUp = true;
            resetPathForNewStage(); // Prompt path for new stage
        }

        const levelChange = updateDifficulty();
        const isVictory = (state.stageIndex === STAGES.length - 1 && state.score >= 400);

        return {
            isCorrect, correctAnswer: state.currentProblem.answer,
            score: state.score, stageUp, isVictory,
            stageData: STAGES[state.stageIndex],
            levelChange, levelName: getLevelName(state.level),
            streakHit, badgeUnlocked,
            powerupEarned,
            activeEvent: evt,
            needsPractice
        };
    }

    // ── Power-Up Consumption ──────────────────────────────────────────
    function usePowerup(type) {
        if (state.powerups[type] > 0) {
            state.powerups[type]--;
            saveState();
            return true;
        }
        return false;
    }

    function useSecondChance() {
        if (!state.secondChanceUsed && usePowerup('second_chance')) {
            state.secondChanceUsed = true;
            return true;
        }
        return false;
    }

    function getPowerups() { return { ...state.powerups }; }

    // ── Difficulty Adaptation ─────────────────────────────────────────
    function updateDifficulty() {
        if (state.history.length < 3) return null;
        const correct = state.history.filter(Boolean).length;
        const acc = correct / state.history.length;
        if (acc >= 0.8 && state.level < 5 && state.history.length === 5) {
            state.level++; state.history = []; return 'up';
        } else if (acc <= 0.4 && state.level > 1 && state.history.length >= 3) {
            state.level--; state.history = []; return 'down';
        }
        return null;
    }

    function getLevelName(lvl) {
        return Object.keys(LEVELS).find(k => LEVELS[k] === lvl);
    }

    function getState() {
        return {
            ...state,
            stageData: STAGES[state.stageIndex],
            levelName: getLevelName(state.level)
        };
    }

    return {
        init, generateProblem, checkAnswer,
        getState, shouldPromptPath, setPathChoice,
        usePowerup, useSecondChance, getPowerups
    };

})();
