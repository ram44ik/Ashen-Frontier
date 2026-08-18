class YandexGamesAdapter {
    constructor() {
        this.state = 'UNINITIALIZED';
        this.ysdk = null;
        this.player = null;
        this.gameReadySignaled = false;
        
        // Queue state
        this.pendingData = null;
        this.pendingSaveAt = 0;
        this.retryCount = 0;
        this.nextRetryAt = 0;
        this.lastSuccessfulSaveAt = 0;
        this.isProcessingQueue = false;
        this.retryTimeout = null;

        // Rate limiting state
        this.requestHistory = [];
        this.MAX_REQUESTS = 90;
        this.REQUEST_WINDOW_MS = 5 * 60 * 1000;
        
        this.lastSaveRequestTime = 0;
        this.THROTTLE_MS = 30000;

        // Lifecycle & Pause state
        this.engine = null;
        this.hostPaused = false;
        this.gameplayIndicatorState = 'unknown';

        if (typeof window !== 'undefined') {
            window.addEventListener('online', () => this.tryProcessQueue());
            document.addEventListener('visibilitychange', () => {
                if (!document.hidden) this.tryProcessQueue();
            });
        }
    }

    checkRequestLimit() {
        const now = Date.now();
        this.requestHistory = this.requestHistory.filter(t => now - t < this.REQUEST_WINDOW_MS);
        return this.requestHistory.length < this.MAX_REQUESTS;
    }

    recordRequest() {
        this.requestHistory.push(Date.now());
    }

    async init() {
        if (this.state !== 'UNINITIALIZED') return;
        this.state = 'INITIALIZING';

        if (typeof YaGames === 'undefined') {
            console.log("YaGames not found. SDK is unavailable.");
            this.state = 'UNAVAILABLE';
            return;
        }

        try {
            const initPromise = YaGames.init();
            const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('SDK init timeout')), 3000));
            
            this.ysdk = await Promise.race([initPromise, timeoutPromise]);
            this.state = 'READY';
            
            try {
                this.player = await this.ysdk.getPlayer({ scopes: false });
                console.log("YaGames player ready.");
                this.tryProcessQueue();
            } catch (err) {
                console.warn("Could not get YaGames player. Cloud saves disabled.", err);
                this.player = null; 
            }

            this.bindLifecycle();
            
        } catch (error) {
            console.warn("YaGames initialization failed:", error);
            this.state = 'FAILED';
            this.ysdk = null;
        }
    }

    bindLifecycle() {
        if (!this.ysdk) return;
        
        const onPause = () => {
            console.log("game_api_pause received");
            this.hostPaused = true;
            if (this.engine) {
                if (this.engine.gameState) {
                    this.engine.saveManager.save(this.engine.gameState, false, true); 
                    this.savePlayerData(this.engine.gameState, true); 
                }
                if (this.engine.audio) {
                    this.engine.audio.pauseAll();
                }
                const active = this.engine.sceneManager.activeScene;
                if (active && active.constructor.name === 'GameScene') {
                    if (active.player) {
                        active.player.dx = 0;
                        active.player.dy = 0;
                    }
                    if (active.joystick) {
                        active.joystick.active = false;
                        active.joystick.dx = 0;
                        active.joystick.dy = 0;
                    }
                }
            }
            this.updateGameplayIndicator();
        };

        const onResume = () => {
            console.log("game_api_resume received");
            this.hostPaused = false;
            this.tryProcessQueue();
            if (this.engine && !this.engine.isPaused) {
                if (this.engine.audio) this.engine.audio.resumeAll();
            }
            this.updateGameplayIndicator();
        };

        if (this.ysdk.onEvent) {
            this.ysdk.onEvent('GAME_API_PAUSE', onPause);
            this.ysdk.onEvent('GAME_API_RESUME', onResume);
        }
    }

    updateGameplayIndicator() {
        
        if (!this.ysdk || !this.ysdk.features || !this.ysdk.features.GameplayAPI) return;
        
        let userPaused = false;
        let modalPaused = false;
        let transitionPaused = false;

        if (this.engine) {
            userPaused = this.engine.isPaused; 
            const activeScene = this.engine.sceneManager.activeScene;
            
            if (activeScene && activeScene.constructor.name === 'GameScene') {
                modalPaused = activeScene.inventoryOpen || activeScene.dialogueOpen || activeScene.chapterOverlayOpen || activeScene.tutorialActive;
                transitionPaused = activeScene.transitionState && activeScene.transitionState !== 'idle';
            } else if (activeScene && activeScene.constructor.name !== 'GameScene') {
                modalPaused = true; 
            }
        }
        
        const shouldBePlaying = !this.hostPaused && !userPaused && !modalPaused && !transitionPaused;
        

        if (shouldBePlaying && this.gameplayIndicatorState !== 'playing') {
            this.ysdk.features.GameplayAPI.start();
            this.gameplayIndicatorState = 'playing';
            console.log("GameplayAPI.start()");
        } else if (!shouldBePlaying && this.gameplayIndicatorState !== 'stopped') {
            this.ysdk.features.GameplayAPI.stop();
            this.gameplayIndicatorState = 'stopped';
            console.log("GameplayAPI.stop()");
        }
    }

    isAvailable() {
        return this.state === 'READY' && this.ysdk !== null;
    }

    signalGameReady() {
        if (this.gameReadySignaled || !this.isAvailable()) return;
        try {
            if (this.ysdk.features && this.ysdk.features.LoadingAPI) {
                this.ysdk.features.LoadingAPI.ready();
                this.gameReadySignaled = true;
                console.log("GameReady signaled to Yandex SDK.");
            }
        } catch (e) {
            console.warn("Error signaling GameReady:", e);
        }
    }

    async loadPlayerData() {
        if (!this.isAvailable() || !this.player) return null;
        if (!this.checkRequestLimit()) return null;
        
        try {
            this.recordRequest();
            const data = await this.player.getData();
            if (!data || Object.keys(data).length === 0) return null;
            return data;
        } catch (e) {
            console.warn("Failed to load player data from Yandex:", e);
            return null;
        }
    }

    savePlayerData(data, flush = false) {
        try {
            const str = JSON.stringify(data);
            const size = typeof Blob !== 'undefined' ? new Blob([str]).size : str.length;
            if (size > 200000) {
                console.warn("Save data exceeds 200KB limit. Aborting cloud save.");
                return;
            }
        } catch(e) {}

        const now = Date.now();
        const dataTimestamp = data.savedAt || now;

        if (!this.pendingData || dataTimestamp >= this.pendingSaveAt) {
            this.pendingData = JSON.parse(JSON.stringify(data));
            this.pendingSaveAt = dataTimestamp;
        }

        if (!flush && now - this.lastSaveRequestTime < this.THROTTLE_MS) {
            return;
        }

        this.lastSaveRequestTime = now;
        let t = setTimeout(() => this.tryProcessQueue(), 0);
        if (typeof t.unref === 'function') t.unref();
    }

    async tryProcessQueue() {
        if (!this.pendingData) return;
        if (!this.isAvailable() || !this.player) return;
        if (this.isProcessingQueue) return;
        
        const now = Date.now();
        if (now < this.nextRetryAt) return;
        
        if (!this.checkRequestLimit()) {
            this.scheduleRetry();
            return;
        }

        this.isProcessingQueue = true;
        const payload = this.pendingData;
        
        try {
            this.recordRequest();
            await this.player.setData(payload, true);
            
            this.lastSuccessfulSaveAt = Date.now();
            this.retryCount = 0;
            this.nextRetryAt = 0;
            
            if (this.pendingData === payload) {
                this.pendingData = null;
                this.pendingSaveAt = 0;
            }
            if (this.retryTimeout) {
                clearTimeout(this.retryTimeout);
                this.retryTimeout = null;
            }
        } catch (e) {
            console.warn("Failed to upload save queue to Yandex:", e);
            this.scheduleRetry();
        } finally {
            this.isProcessingQueue = false;
        }
    }

    scheduleRetry() {
        this.retryCount++;
        if (this.retryCount > 10) {
            this.nextRetryAt = Date.now() + 10 * 60 * 1000;
            return;
        }
        
        let backoff = Math.pow(2, this.retryCount - 1) * 30000;
        if (backoff > 10 * 60 * 1000) backoff = 10 * 60 * 1000;
        
        this.nextRetryAt = Date.now() + backoff;
        
        if (this.retryTimeout) clearTimeout(this.retryTimeout);
        this.retryTimeout = setTimeout(() => this.tryProcessQueue(), backoff);
        if (typeof this.retryTimeout.unref === 'function') this.retryTimeout.unref();
    }

    getPlayer() {
        return this.player;
    }
}
