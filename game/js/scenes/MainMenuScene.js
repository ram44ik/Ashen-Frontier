class MainMenuScene {
    constructor(engine) {
        this.engine = engine;
        this.buttons = [];
    }

    enter() {
        this.engine.platform.signalGameReady();
        
        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;
        
        this.buttons = [
            { id: 'play', textKey: 'ui.main_menu.play', fallback: 'START EXPEDITION', x: w/2 - 200, y: h/2 - 50, width: 400, height: 88, color: '#4CAF50' },
            { id: 'settings', textKey: 'ui.main_menu.settings', fallback: 'SETTINGS', x: w/2 - 200, y: h/2 + 60, width: 400, height: 88, color: '#333' }
        ];
    }

    update(dt) {
        const pointer = this.engine.input.activePointer;
        if (pointer && pointer.isDown) {
            for (let btn of this.buttons) {
                if (pointer.x > btn.x && pointer.x < btn.x + btn.width &&
                    pointer.y > btn.y && pointer.y < btn.y + btn.height) {
                    pointer.isDown = false; // consume input
                    this.handleButton(btn.id);
                }
            }
        }
    }
    
    handleButton(id) {
        if (id === 'play') {
            this.engine.sceneManager.startScene('Game');
        } else if (id === 'settings') {
            this.engine.sceneManager.startScene('Settings');
        }
    }

    draw(ctx) {
        const { logicalWidth: w, logicalHeight: h } = this.engine;
        
        ctx.fillStyle = '#111';
        ctx.fillRect(0, 0, w, h);
        
        ctx.fillStyle = '#ff8800';
        ctx.font = '60px serif';
        ctx.textAlign = 'center';
        let title1 = this.engine.i18n.getText("ui.main_menu.title1") !== "ui.main_menu.title1" ? this.engine.i18n.getText("ui.main_menu.title1") : "Ashen Frontier:";
        ctx.fillText(title1, w / 2, h / 4);
        ctx.fillStyle = '#ccc';
        ctx.font = '40px serif';
        let title2 = this.engine.i18n.getText("ui.main_menu.title2") !== "ui.main_menu.title2" ? this.engine.i18n.getText("ui.main_menu.title2") : "Expedition";
        ctx.fillText(title2, w / 2, h / 4 + 60);

        for (let btn of this.buttons) {
            ctx.fillStyle = btn.color;
            ctx.fillRect(btn.x, btn.y, btn.width, btn.height);
            ctx.strokeStyle = '#fff';
            ctx.strokeRect(btn.x, btn.y, btn.width, btn.height);
            
            ctx.fillStyle = '#fff';
            ctx.font = '30px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            let btnText = this.engine.i18n.getText(btn.textKey) !== btn.textKey ? this.engine.i18n.getText(btn.textKey) : btn.fallback;
            ctx.fillText(btnText, btn.x + btn.width/2, btn.y + btn.height/2);
        }
    }
}
