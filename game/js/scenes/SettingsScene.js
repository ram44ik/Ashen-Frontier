class SettingsScene {
    constructor(engine) {
        this.engine = engine;
    }
    
    enter() {
        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;
        this.buttons = [
            { id: 'audio', text: this.engine.audio.isMuted ? this.engine.i18n.getText('ui.settings.unmute') : this.engine.i18n.getText('ui.settings.mute'), x: w/2 - 200, y: h/2 - 110, width: 400, height: 88, color: '#555' },
            { id: 'clear', text: this.engine.i18n.getText('ui.settings.clear'), x: w/2 - 200, y: h/2, width: 400, height: 88, color: '#cc0000' },
            { id: 'back', text: this.engine.i18n.getText('ui.settings.back'), x: w/2 - 200, y: h/2 + 110, width: 400, height: 88, color: '#333' }
        ];
    }
    
    update(dt) {
        const pointer = this.engine.input.activePointer;
        if (pointer && pointer.isDown) {
            for (let btn of this.buttons) {
                if (pointer.x > btn.x && pointer.x < btn.x + btn.width &&
                    pointer.y > btn.y && pointer.y < btn.y + btn.height) {
                    pointer.isDown = false;
                    this.handleButton(btn.id);
                }
            }
        }
    }
    
    handleButton(id) {
        if (id === 'back') {
            this.engine.sceneManager.startScene('MainMenu');
        } else if (id === 'audio') {
            this.engine.audio.toggleMute();
            this.buttons[0].text = this.engine.audio.isMuted ? this.engine.i18n.getText("ui.settings.unmute") : this.engine.i18n.getText("ui.settings.mute");
        } else if (id === 'clear') {
            this.engine.saveManager.clear();
            this.engine.gameState = this.engine.saveManager.getDefaultState();
            alert(this.engine.i18n.getText("ui.settings.cleared"));
        }
    }
    
    draw(ctx) {
        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;
        
        ctx.fillStyle = '#111';
        ctx.fillRect(0, 0, w, h);
        
        ctx.fillStyle = '#fff';
        ctx.font = '50px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(this.engine.i18n.getText("ui.settings.title"), w / 2, h / 4);
        
        for (let btn of this.buttons) {
            ctx.fillStyle = btn.color;
            ctx.fillRect(btn.x, btn.y, btn.width, btn.height);
            ctx.strokeStyle = '#fff';
            ctx.strokeRect(btn.x, btn.y, btn.width, btn.height);
            
            ctx.fillStyle = '#fff';
            ctx.font = '30px sans-serif';
            ctx.textBaseline = 'middle';
            ctx.fillText(btn.text, btn.x + btn.width/2, btn.y + btn.height/2);
        }
    }
}
