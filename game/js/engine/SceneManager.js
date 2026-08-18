class SceneManager {
    constructor(engine) {
        this.engine = engine;
        this.scenes = {};
        this.activeScene = null;
    }

    addScene(name, sceneClass) {
        this.scenes[name] = new sceneClass(this.engine);
    }

    startScene(name) {
        if (this.activeScene && this.activeScene.exit) {
            this.activeScene.exit();
        }

        const scene = this.scenes[name];
        if (scene) {
            this.activeScene = scene;
            if (scene.enter) {
                scene.enter();
            }
            console.log(`Started scene: ${name}`);
        } else {
            console.error(`Scene ${name} not found!`);
        }
    }

    update(dt) {
        if (this.activeScene && this.activeScene.update) {
            this.activeScene.update(dt);
        }
    }

    draw(ctx) {
        if (this.activeScene && this.activeScene.draw) {
            this.activeScene.draw(ctx);
        }
    }
}
