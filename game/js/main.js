document.addEventListener('DOMContentLoaded', () => {
    // Initialize the Engine
    const engine = new GameEngine('game-container');
    
    // Register Scenes
    engine.sceneManager.addScene('Boot', BootScene);
    engine.sceneManager.addScene('MainMenu', MainMenuScene);
    engine.sceneManager.addScene('Game', GameScene);
    engine.sceneManager.addScene('Settings', SettingsScene);
    engine.sceneManager.addScene('Pause', PauseScene);
    
    // Start Engine
    engine.init();
    
    // Initial State
    engine.sceneManager.startScene('Boot');
});
