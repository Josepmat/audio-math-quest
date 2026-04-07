const AudioSystem = (function() {
    let synth = window.speechSynthesis;
    let voices = [];
    
    // Web Audio API context
    let audioCtx = null;
    let ambientOscillators = [];
    let ambientGain = null;
    let currentTheme = null;

    function init() {
        function populateVoiceList() {
            voices = synth.getVoices();
        }
        populateVoiceList();
        if (speechSynthesis.onvoiceschanged !== undefined) {
            speechSynthesis.onvoiceschanged = populateVoiceList;
        }

        try {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.warn("Web Audio API not supported");
        }
    }

    function initAudioContext() {
        if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
    }

    function hasMalayalamVoice() {
        return voices.some(v => v.lang.startsWith('ml-IN') || v.lang.startsWith('ml'));
    }

    function speak(text, interrupt = true, callback = null, lang = 'en') {
        if (!synth) {
            if (callback) callback();
            return;
        }

        if (interrupt) {
            synth.cancel();
        }

        const utterThis = new SpeechSynthesisUtterance(text);

        // Always set lang so the browser knows the language of the text.
        // This is critical for Chrome, which relies on utterThis.lang
        // when no installed ml-IN voice is found.
        utterThis.lang = (lang === 'ml') ? 'ml-IN' : 'en-US';

        let preferredVoice;
        if (lang === 'ml') {
            // Prefer a male Malayalam voice; fall back to any Malayalam voice
            preferredVoice = voices.find(v => (v.lang.startsWith('ml-IN') || v.lang.startsWith('ml')) && (v.name.toLowerCase().includes('male') || !v.name.toLowerCase().includes('female')))
                          || voices.find(v => v.lang.startsWith('ml-IN') || v.lang.startsWith('ml'));
            // Do NOT fall back to an English voice for Malayalam text —
            // an English voice reading Malayalam Unicode is unintelligible.
            // Instead, leave voice unset so the browser uses utterThis.lang.
        } else {
            // For English: prefer male voice
            preferredVoice = voices.find(v => v.lang.startsWith('en') && v.name.toLowerCase().includes('male') && !v.name.toLowerCase().includes('female'))
                          || voices.find(v => v.lang.startsWith('en') && !v.name.toLowerCase().includes('female'))
                          || voices.find(v => v.lang.startsWith('en'));
        }

        if (preferredVoice) {
            utterThis.voice = preferredVoice;
        }

        utterThis.rate = 0.95;
        utterThis.pitch = 1.0;

        if (callback) {
            utterThis.onend = callback;
        }

        synth.speak(utterThis);
    }

    function stopSpeech() {
        if (synth) synth.cancel();
    }

    // Sound effect synthesizer patterns
    function playSoundEffect(type) {
        if (!audioCtx) return;
        initAudioContext();

        const curT = audioCtx.currentTime;

        function playTone(freq, typeStr, timeStart, duration, volNode) {
            const osc = audioCtx.createOscillator();
            osc.type = typeStr;
            osc.frequency.setValueAtTime(freq, timeStart);
            osc.connect(volNode);
            osc.start(timeStart);
            osc.stop(timeStart + duration);
        }

        const masterGain = audioCtx.createGain();
        masterGain.connect(audioCtx.destination);

        if (type === 'correct') {
            masterGain.gain.setValueAtTime(0, curT);
            masterGain.gain.linearRampToValueAtTime(0.2, curT + 0.05);
            masterGain.gain.exponentialRampToValueAtTime(0.01, curT + 0.3);
            playTone(440, 'sine', curT, 0.3, masterGain);
            setTimeout(() => playTone(880, 'sine', curT + 0.1, 0.2, masterGain), 100);
            
        } else if (type === 'wrong') {
            masterGain.gain.setValueAtTime(0, curT);
            masterGain.gain.linearRampToValueAtTime(0.15, curT + 0.05);
            masterGain.gain.exponentialRampToValueAtTime(0.01, curT + 0.3);
            playTone(300, 'triangle', curT, 0.3, masterGain);
            playTone(250, 'sawtooth', curT + 0.1, 0.2, masterGain);

        } else if (type === 'levelup') {
            masterGain.gain.setValueAtTime(0, curT);
            masterGain.gain.linearRampToValueAtTime(0.2, curT + 0.1);
            masterGain.gain.setValueAtTime(0.2, curT + 0.3);
            masterGain.gain.exponentialRampToValueAtTime(0.01, curT + 0.6);
            playTone(440, 'square', curT, 0.6, masterGain); // A
            playTone(554.37, 'square', curT + 0.1, 0.5, masterGain); // C#
            playTone(659.25, 'square', curT + 0.2, 0.4, masterGain); // E
            playTone(880, 'square', curT + 0.3, 0.3, masterGain); // A high
        } else if (type === 'streak') {
            masterGain.gain.setValueAtTime(0, curT);
            masterGain.gain.linearRampToValueAtTime(0.15, curT + 0.05);
            masterGain.gain.exponentialRampToValueAtTime(0.01, curT + 0.4);
            [523.25, 659.25, 783.99, 1046.50].forEach((freq, idx) => {
                playTone(freq, 'sine', curT + (idx * 0.08), 0.2, masterGain); // Fast C major arpeggio
            });
        } else if (type === 'badge') {
            masterGain.gain.setValueAtTime(0, curT);
            masterGain.gain.linearRampToValueAtTime(0.2, curT + 0.2);
            masterGain.gain.exponentialRampToValueAtTime(0.01, curT + 1.2);
            [440, 554.37, 659.25, 880].forEach(freq => {
                playTone(freq, 'sine', curT, 1.2, masterGain); // Rich sustained A major chord
            });
        } else if (type === 'surprise') {
            masterGain.gain.setValueAtTime(0, curT);
            masterGain.gain.linearRampToValueAtTime(0.2, curT + 0.05);
            masterGain.gain.exponentialRampToValueAtTime(0.01, curT + 0.4);
            playTone(600, 'square', curT, 0.2, masterGain);
            playTone(800, 'square', curT + 0.1, 0.2, masterGain);
            playTone(1200, 'triangle', curT + 0.2, 0.2, masterGain);
        } else if (type === 'victory') {
            masterGain.gain.setValueAtTime(0, curT);
            masterGain.gain.linearRampToValueAtTime(0.3, curT + 0.2);
            masterGain.gain.setValueAtTime(0.3, curT + 1.0);
            masterGain.gain.exponentialRampToValueAtTime(0.01, curT + 3.0);
            [
                {f: 523.25, t: 0, d: 0.3},
                {f: 523.25, t: 0.3, d: 0.3},
                {f: 523.25, t: 0.6, d: 0.3},
                {f: 659.25, t: 0.9, d: 2.1},
                {f: 783.99, t: 0.9, d: 2.1},
                {f: 1046.50, t: 0.9, d: 2.1}
            ].forEach(n => playTone(n.f, 'square', curT + n.t, n.d, masterGain));
        } else if (type === 'powerup') {
            // Sparkly rising arpeggio
            masterGain.gain.setValueAtTime(0, curT);
            masterGain.gain.linearRampToValueAtTime(0.18, curT + 0.05);
            masterGain.gain.exponentialRampToValueAtTime(0.01, curT + 0.5);
            [523.25, 659.25, 783.99, 1046.50, 1318.51].forEach((freq, i) => {
                playTone(freq, 'sine', curT + i * 0.07, 0.15, masterGain);
            });
        } else if (type === 'event_trigger') {
            // Dramatic two-note stab
            masterGain.gain.setValueAtTime(0, curT);
            masterGain.gain.linearRampToValueAtTime(0.25, curT + 0.05);
            masterGain.gain.exponentialRampToValueAtTime(0.01, curT + 0.5);
            playTone(220, 'sawtooth', curT, 0.2, masterGain);
            playTone(440, 'square', curT + 0.15, 0.35, masterGain);
        } else if (type === 'path_choice') {
            // Two-note chime
            masterGain.gain.setValueAtTime(0, curT);
            masterGain.gain.linearRampToValueAtTime(0.15, curT + 0.05);
            masterGain.gain.exponentialRampToValueAtTime(0.01, curT + 0.5);
            playTone(523.25, 'sine', curT,        0.2, masterGain); // C
            playTone(659.25, 'sine', curT + 0.2, 0.3, masterGain); // E
        }
    }

    // Synthesize ambient themes
    function stopAmbient() {
        ambientOscillators.forEach(osc => {
            try { osc.stop(); } catch(e) {}
            try { osc.disconnect(); } catch(e) {}
        });
        ambientOscillators = [];
        if (ambientGain) {
            try { ambientGain.disconnect(); } catch(e) {}
            ambientGain = null;
        }
    }

    function createNoiseBuffer() {
        if (!audioCtx) return null;
        const bufferSize = audioCtx.sampleRate * 2;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const output = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
        }
        return buffer;
    }

    function setAmbientTheme(theme) {
        if (!audioCtx || currentTheme === theme) return;
        initAudioContext();
        stopAmbient();
        currentTheme = theme;

        if (theme === 'none') return;

        ambientGain = audioCtx.createGain();
        ambientGain.connect(audioCtx.destination);
        ambientGain.gain.value = 0.05; // Keep background noise quiet

        const noiseBuffer = createNoiseBuffer();
        if (!noiseBuffer) return;

        const noiseSource = audioCtx.createBufferSource();
        noiseSource.buffer = noiseBuffer;
        noiseSource.loop = true;

        const filter = audioCtx.createBiquadFilter();
        
        if (theme === 'village') {
            filter.type = 'lowpass';
            filter.frequency.value = 400; // gentle breeze
            ambientGain.gain.value = 0.02;
        } else if (theme === 'forest') {
            filter.type = 'lowpass';
            filter.frequency.value = 800; // rustling leaves
            ambientGain.gain.value = 0.03;
        } else if (theme === 'river') {
            filter.type = 'bandpass';
            filter.frequency.value = 600; // flowing water focus
            filter.Q.value = 0.5; // generic wide band
            ambientGain.gain.value = 0.06;
            // Add a slow LFO to simulate rolling water current
            const lfo = audioCtx.createOscillator();
            lfo.type = 'sine';
            lfo.frequency.value = 0.2; 
            const lfoGain = audioCtx.createGain();
            lfoGain.gain.value = 200;
            lfo.connect(lfoGain);
            lfoGain.connect(filter.frequency);
            lfo.start();
            ambientOscillators.push(lfo);
        } else if (theme === 'mountain') {
            filter.type = 'lowpass';
            filter.frequency.value = 1200; 
            const lfo = audioCtx.createOscillator();
            lfo.type = 'sine';
            lfo.frequency.value = 0.5; 
            const lfoGain = audioCtx.createGain();
            lfoGain.gain.value = 800;
            lfo.connect(lfoGain);
            lfoGain.connect(filter.frequency);
            lfo.start();
            ambientOscillators.push(lfo);
            ambientGain.gain.value = 0.04;
        }

        noiseSource.connect(filter);
        filter.connect(ambientGain);
        try { noiseSource.start(); } catch(e){}
        ambientOscillators.push(noiseSource);
    }

    // Speech Recognition
    let recognition = null;
    let onRecognizedCb = null;
    let onErrorCb = null;
    let onEndCb = null;

    function initRecognition(onRecognized, onError, onEnd) {
        onRecognizedCb = onRecognized;
        onErrorCb = onError;
        onEndCb = onEnd;

        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRec) {
            recognition = new SpeechRec();
            recognition.continuous = false;
            recognition.interimResults = false;
            
            recognition.onresult = function(event) {
                const transcript = event.results[0][0].transcript.trim();
                if (onRecognizedCb) onRecognizedCb(transcript);
            };
            
            recognition.onerror = function(event) {
                if (onErrorCb) onErrorCb(event.error);
            };

            recognition.onend = function() {
                if (onEndCb) onEndCb();
            };
        }
    }

    function startListening(lang = 'en') {
        if (!recognition) return false;
        
        stopSpeech(); // Stop TTS from hearing itself
        
        if (lang === 'en') {
            recognition.lang = 'en-US';
        } else if (lang === 'ml') {
            recognition.lang = 'ml-IN';
        }

        try {
            recognition.start();
            return true;
        } catch(e) {
            return true;
        }
    }

    function stopListening() {
        if (recognition) {
            try { recognition.stop(); } catch(e){}
        }
    }

    return {
        init,
        initAudioContext,
        speak,
        stopSpeech,
        playSoundEffect,
        setAmbientTheme,
        initRecognition,
        startListening,
        stopListening,
        hasMalayalamVoice
    };
})();
