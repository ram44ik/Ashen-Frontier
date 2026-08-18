const fs = require('fs');

global.window = global;
global.window.addEventListener = (evt, cb) => {};
global.document = {
    createElement: () => ({ getContext: () => ({ fillRect: () => {}, fillText: () => {}, measureText: () => ({width: 10}), drawImage: () => {}, strokeRect: () => {}, beginPath: () => {}, arc: () => {}, fill: () => {}, stroke: () => {}, moveTo: () => {}, lineTo: () => {}, save: () => {}, restore: () => {}, clip: () => {} }), width: 800, height: 600, style: {}, addEventListener: () => {} }),
    getElementById: () => ({ appendChild: () => {} }),
    addEventListener: (evt, cb) => {},
    hidden: false
};
global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
global.fetch = async (url) => {
    let data = {};
    if (url.includes('en.json')) data = JSON.parse(fs.readFileSync('game/i18n/en.json', 'utf8'));
    else if (url.includes('ru.json')) data = JSON.parse(fs.readFileSync('game/i18n/ru.json', 'utf8'));
    return { ok: true, json: async () => data };
};
global.requestAnimationFrame = () => {};
global.AudioContext = class { createGain() { return { gain: { value: 1 }, connect: () => {} }; } createBufferSource() { return { connect: () => {}, start: () => {}, stop: () => {} }; } resume() { return Promise.resolve(); } };
global.window.AudioContext = global.AudioContext;

// Global trackers
let readyCalls = 0;
let startCalls = 0;
let stopCalls = 0;
let pauseCb = null;
let resumeCb = null;

global.YaGames = {
    init: async () => {
        return {
            features: {
                LoadingAPI: { ready: () => { readyCalls++; } },
                GameplayAPI: { 
                    start: () => { startCalls++; },
                    stop: () => { stopCalls++; }
                }
            },
            getPlayer: async () => {
                return {
                    getData: async () => ({ saveSchemaVersion: 2, savedAt: 100, tutorialShown: true }),
                    setData: async (d, flush) => {}
                };
            },
            onEvent: (evt, cb) => {
                if (evt === 'GAME_API_PAUSE') pauseCb = cb;
                if (evt === 'GAME_API_RESUME') resumeCb = cb;
            }
        };
    }
};

const files = [
    'game/js/platform/YandexGamesAdapter.js',
    'game/js/engine/AudioManager.js',
    'game/js/engine/LocalizationManager.js',
    'game/js/engine/SaveManager.js',
    'game/js/engine/InputManager.js',
    'game/js/engine/SceneManager.js',
    'game/js/engine/GameEngine.js',
    'game/js/data/ItemDatabase.js',
    'game/js/data/QuestDatabase.js',
    'game/js/data/DialogueDatabase.js',
    'game/js/data/ZoneDatabase.js',
    'game/js/scenes/BootScene.js',
    'game/js/scenes/MainMenuScene.js',
    'game/js/scenes/GameScene.js',
    'game/js/scenes/SettingsScene.js',
    'game/js/scenes/PauseScene.js'
];

let code = files.map(f => fs.readFileSync(f, 'utf8')).join('\n;\n');
code += `
(async () => {
    try {
        let engine = new GameEngine('container');
        engine.sceneManager.addScene('Boot', BootScene);
        engine.sceneManager.addScene('MainMenu', MainMenuScene);
        engine.sceneManager.addScene('Game', GameScene);
        engine.sceneManager.addScene('Pause', PauseScene);
        engine.init();
        engine.sceneManager.startScene('Boot');
        
        await new Promise(r => setTimeout(r, 100));
        
        console.log("=== Boot ===");
        console.log("Ready calls:", readyCalls, "| Start:", startCalls, "| Stop:", stopCalls);
        
        for(let i = 0; i < 150; i++) engine.update(0.016);
        console.log("=== MainMenu ===");
        console.log("Ready calls:", readyCalls, "| Start:", startCalls, "| Stop:", stopCalls);
        
        engine.sceneManager.startScene('Game');
        for(let i = 0; i < 10; i++) engine.update(0.016);
        console.log("=== Game ===");
        console.log("Ready calls:", readyCalls, "| Start:", startCalls, "| Stop:", stopCalls);
        
        // Modal 1: Dialogue
        engine.sceneManager.activeScene.dialogueOpen = true;
        for(let i = 0; i < 5; i++) engine.update(0.016);
        console.log("=== Dialogue Open ===");
        console.log("Ready calls:", readyCalls, "| Start:", startCalls, "| Stop:", stopCalls);
        
        // Host pause while dialogue open
        pauseCb();
        for(let i = 0; i < 5; i++) engine.update(0.016);
        console.log("=== Host Pause (while dialogue) ===");
        console.log("Ready calls:", readyCalls, "| Start:", startCalls, "| Stop:", stopCalls);
        
        // Host resume while dialogue open
        resumeCb();
        for(let i = 0; i < 5; i++) engine.update(0.016);
        console.log("=== Host Resume (while dialogue) ===");
        console.log("Ready calls:", readyCalls, "| Start:", startCalls, "| Stop:", stopCalls);
        
        // Close dialogue
        engine.sceneManager.activeScene.dialogueOpen = false;
        for(let i = 0; i < 5; i++) engine.update(0.016);
        console.log("=== Dialogue Close ===");
        console.log("Ready calls:", readyCalls, "| Start:", startCalls, "| Stop:", stopCalls);

        // User Pause
        engine.pause();
        for(let i = 0; i < 5; i++) engine.update(0.016);
        console.log("=== User Pause Open ===");
        console.log("Ready calls:", readyCalls, "| Start:", startCalls, "| Stop:", stopCalls);
        
        engine.resume();
        engine.sceneManager.startScene('Game');
        for(let i = 0; i < 5; i++) engine.update(0.016);
        console.log("=== User Pause Close ===");
        console.log("Ready calls:", readyCalls, "| Start:", startCalls, "| Stop:", stopCalls);
        
        // Zone transition
        engine.sceneManager.activeScene.transitionState = 'showing_transition';
        for(let i = 0; i < 5; i++) engine.update(0.016);
        console.log("=== Zone Transition Start ===");
        console.log("Ready calls:", readyCalls, "| Start:", startCalls, "| Stop:", stopCalls);
        
        engine.sceneManager.activeScene.transitionState = 'idle';
        for(let i = 0; i < 5; i++) engine.update(0.016);
        console.log("=== Zone Transition End ===");
        console.log("Ready calls:", readyCalls, "| Start:", startCalls, "| Stop:", stopCalls);
        
        // Repeated pauses
        pauseCb();
        pauseCb();
        for(let i = 0; i < 5; i++) engine.update(0.016);
        resumeCb();
        resumeCb();
        for(let i = 0; i < 5; i++) engine.update(0.016);
        console.log("=== Repeated Pause/Resume ===");
        console.log("Ready calls:", readyCalls, "| Start:", startCalls, "| Stop:", stopCalls);
        
    } catch(e) {
        console.error("TEST FAILED", e);
    }
})();
`;
eval(code);
