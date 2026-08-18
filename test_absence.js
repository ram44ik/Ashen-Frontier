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

// SDK is ABSENT
// global.YaGames = ...;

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
        engine.init();
        engine.sceneManager.startScene('Boot');
        
        await new Promise(r => setTimeout(r, 100));
        for(let i = 0; i < 150; i++) engine.update(0.016);
        
        console.log("Current Scene:", engine.sceneManager.activeScene.constructor.name);
    } catch(e) {
        console.error("TEST FAILED", e);
    }
})();
`;
eval(code);
