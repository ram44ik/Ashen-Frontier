class PauseScene {
    constructor(engine) {
        this.engine = engine;
    }
    
    enter() {
        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;
        this.buttons = [
            { id: 'resume', textKey: 'ui.pause.resume', x: w/2 - 150, y: h/2 - 80, width: 300, height: 88, color: '#4CAF50' },
            { id: 'lang', x: w/2 - 150, y: h/2 + 30, width: 300, height: 88, color: '#3498db' }
        ];
    }
    
    update(dt) {
        if(!this.engine.isPaused) {
            this.engine.sceneManager.startScene('Game');
            return;
        }

        const pointer = this.engine.input.activePointer;
        if (pointer && pointer.isDown) {
            for (let btn of this.buttons) {
                if (pointer.x > btn.x && pointer.x < btn.x + btn.width &&
                    pointer.y > btn.y && pointer.y < btn.y + btn.height) {
                    pointer.isDown = false;
                    if (btn.id === 'resume') {
                        this.engine.audio.resumeAll();
                        this.engine.resume();
                        this.engine.sceneManager.startScene('Game');
                    } else if (btn.id === 'lang') {
                        let cur = this.engine.i18n.getCurrentLanguage();
                        let nextLang = cur === 'en' ? 'ru' : 'en';
                        this.engine.i18n.setLanguage(nextLang).then(() => {
                            if (this.engine.gameState) {
                                this.engine.gameState.language = nextLang;
                                this.engine.saveManager.save(this.engine.gameState, true);
                            }
                        });
                    }
                }
            }
        }
    }
    
    draw(ctx) {
        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;
        
        // Draw the last game state underneath
        const prevScene = this.engine.sceneManager.scenes['Game'];
        if(prevScene) {
            prevScene.draw(ctx);
        }
        
        // Overlay
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, w, h);
        
        ctx.fillStyle = '#fff';
        ctx.font = '50px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(this.engine.i18n.getText('ui.pause.title'), w / 2, h / 4);
        
        for (let btn of this.buttons) {
            ctx.fillStyle = btn.color;
            ctx.fillRect(btn.x, btn.y, btn.width, btn.height);
            ctx.strokeStyle = '#fff';
            ctx.strokeRect(btn.x, btn.y, btn.width, btn.height);
            
            ctx.fillStyle = '#fff';
            ctx.font = '30px sans-serif';
            ctx.textBaseline = 'middle';
            let label = btn.textKey ? this.engine.i18n.getText(btn.textKey) : "";
            if (btn.id === 'lang') {
                let cur = this.engine.i18n.getCurrentLanguage();
                let langName = cur === 'en' ? 'English' : 'Русский';
                label = this.engine.i18n.getText('ui.pause.language') + ": " + langName;
            }
            ctx.fillText(label, btn.x + btn.width/2, btn.y + btn.height/2);
        }
    }
}
