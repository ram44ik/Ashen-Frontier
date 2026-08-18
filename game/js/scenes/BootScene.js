class BootScene {
    constructor(engine) {
        this.engine = engine;
        this.loadingTime = 0;
        this.i18nLoaded = false;
    }
    
    enter() {
        console.log("Booting game...");
        this.loadingTime = 0;
        this.i18nLoaded = false;
        this.sdkLoaded = false;
        
        let initialLang = this.engine.gameState ? this.engine.gameState.language : 'en';
        this.engine.i18n.init(initialLang).then(() => {
            this.i18nLoaded = true;
        });

        this.engine.platform.init().then(async () => {
            let cloudData = await this.engine.platform.loadPlayerData();
            if (cloudData && cloudData.saveSchemaVersion) {
                let localData = this.engine.gameState;
                let cloudTimestamp = cloudData.savedAt || 0;
                let localTimestamp = localData.savedAt || 0;
                
                if (cloudTimestamp > localTimestamp) {
                    console.log("Cloud save is newer. Migrating...");
                    this.engine.gameState = this.engine.saveManager.validateStructures(cloudData);
                    this.engine.saveManager.save(this.engine.gameState, false, true); // Save locally, skip cloud
                } else {
                    console.log("Local save is newer or equal. Queuing local to cloud.");
                    this.engine.platform.savePlayerData(localData, true);
                }
            } else {
                console.log("No valid cloud save found. Queuing local to cloud.");
                this.engine.platform.savePlayerData(this.engine.gameState, true);
            }
            this.sdkLoaded = true;
        });
    }

    update(dt) {
        // Fake loading for now + wait for i18n
        this.loadingTime += dt;
        if (this.loadingTime > 1.5 && this.i18nLoaded && this.sdkLoaded) {
            this.engine.sceneManager.startScene('MainMenu');
        }
    }

    draw(ctx) {
        const { logicalWidth: w, logicalHeight: h } = this.engine;

        ctx.fillStyle = '#222';
        ctx.fillRect(0, 0, w, h);
        
        ctx.fillStyle = '#fff';
        ctx.font = '50px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText("Ashen Frontier", w / 2, h / 2 - 50);
        ctx.font = '30px sans-serif';
        ctx.fillText("Loading...", w / 2, h / 2 + 50);
        
        // Progress bar
        ctx.strokeStyle = '#fff';
        ctx.strokeRect(w/2 - 200, h/2 + 100, 400, 30);
        ctx.fillStyle = '#4CAF50';
        ctx.fillRect(w/2 - 200 + 5, h/2 + 100 + 5, (this.loadingTime/1.5) * 390, 20);
    }
}
