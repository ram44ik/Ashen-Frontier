class GameEngine {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.canvas = document.createElement('canvas');
        this.ctx = this.canvas.getContext('2d', { alpha: false }); // Optimize for no transparency on base canvas
        this.container.appendChild(this.canvas);
        
        // Logical resolution for the game (e.g. standard 16:9 or similar portrait aspect)
        // Since it's mobile-first portrait, let's use 720x1280 base resolution.
        this.logicalWidth = 720;
        this.logicalHeight = 1280;

        this.lastTime = performance.now();
        this.isRunning = false;

        // Subsystems
        this.audio = new AudioManager();
        this.platform = new YandexGamesAdapter();
        this.platform.engine = this;
        this.saveManager = new SaveManager();
        this.saveManager.engine = this;
        this.i18n = new LocalizationManager();
        this.input = new InputManager(this.canvas);
        this.sceneManager = new SceneManager(this);

        this.gameState = null; // Will hold the loaded save data
        this.isPaused = false;
        
        this.resize();
        window.addEventListener('resize', () => this.resize());
        
        // Handle pause on tab hidden
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.audio.pauseAll();
                this.pause();
            }
        });
    }

    init() {
        this.audio.init();
        this.input.init();
        this.gameState = this.saveManager.load();
        
        // Start loop
        this.isRunning = true;
        requestAnimationFrame((t) => this.loop(t));
    }

    resize() {
        // We want to fill the screen but preserve aspect ratio, or just fill screen 
        // with dynamic logical resolution.
        // For a top-down RPG, we can scale the canvas to fit the window and adjust logical size or apply CSS scaling.
        // Let's use CSS to scale the canvas to fit window perfectly, keeping logical resolution fixed.
        
        const windowWidth = window.innerWidth;
        const windowHeight = window.innerHeight;
        
        const windowRatio = windowWidth / windowHeight;
        const gameRatio = this.logicalWidth / this.logicalHeight;

        let newWidth, newHeight;

        // We will letterbox/pillarbox the canvas to preserve aspect ratio
        if (windowRatio < gameRatio) {
            newWidth = windowWidth;
            newHeight = windowWidth / gameRatio;
        } else {
            newHeight = windowHeight;
            newWidth = windowHeight * gameRatio;
        }

        this.canvas.style.width = `${newWidth}px`;
        this.canvas.style.height = `${newHeight}px`;
        
        this.canvas.width = this.logicalWidth;
        this.canvas.height = this.logicalHeight;

        // Check orientation (mobile landscape unsupported)
        const wasValid = this.isOrientationValid !== undefined ? this.isOrientationValid : true;
        this.isOrientationValid = !(windowWidth > windowHeight && windowWidth < 1024);
        
        // Immediate save on orientation change if it becomes unsupported
        if (wasValid && !this.isOrientationValid && this.gameState) {
            if (this.sceneManager.activeScene && this.sceneManager.activeScene.forceSave) {
                this.sceneManager.activeScene.forceSave();
            } else {
                this.saveManager.save(this.gameState, true);
            }
        }
    }
    
    pause() {
        if(!this.isPaused && this.sceneManager.activeScene !== this.sceneManager.scenes['Boot']) {
            this.isPaused = true;
            this.sceneManager.startScene('Pause');
        }
    }
    
    resume() {
        this.isPaused = false;
    }

    loop(currentTime) {
        if (!this.isRunning) return;

        const deltaTime = (currentTime - this.lastTime) / 1000; // in seconds
        this.lastTime = currentTime;

        // Cap deltaTime to prevent huge jumps if tab was suspended
        const dt = Math.min(deltaTime, 0.1); 
        
        this.update(dt);
        this.draw();

        requestAnimationFrame((t) => this.loop(t));
    }

    update(dt) {
        if (this.platform && this.platform.updateGameplayIndicator) {
            this.platform.updateGameplayIndicator();
        }
        if (!this.isOrientationValid) return;
        this.sceneManager.update(dt);
    }

    draw() {
        // Clear screen
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);

        if (!this.isOrientationValid) {
            this.ctx.fillStyle = '#fff';
            this.ctx.font = '40px sans-serif';
            this.ctx.textAlign = 'center';
            this.ctx.fillText("Please rotate your device", this.logicalWidth / 2, this.logicalHeight / 2 - 20);
            this.ctx.fillText("to portrait mode.", this.logicalWidth / 2, this.logicalHeight / 2 + 30);
            return;
        }

        this.sceneManager.draw(this.ctx);
    }
}
