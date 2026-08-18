class InputManager {
    constructor(canvas) {
        this.canvas = canvas;
        this.pointers = new Map(); // id -> { id, x, y, isDown, handled }
    }

    init() {
        this.canvas.addEventListener('touchstart', this.onStart.bind(this), { passive: false });
        this.canvas.addEventListener('touchmove', this.onMove.bind(this), { passive: false });
        this.canvas.addEventListener('touchend', this.onEnd.bind(this), { passive: false });
        this.canvas.addEventListener('touchcancel', this.onEnd.bind(this), { passive: false });

        this.canvas.addEventListener('mousedown', this.onMouseStart.bind(this));
        this.canvas.addEventListener('mousemove', this.onMouseMove.bind(this));
        this.canvas.addEventListener('mouseup', this.onMouseEnd.bind(this));
        this.canvas.addEventListener('mouseleave', this.onMouseEnd.bind(this));
        this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    }

    getScale() {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: this.canvas.width / rect.width,
            y: this.canvas.height / rect.height,
            left: rect.left,
            top: rect.top
        };
    }

    onStart(e) {
        e.preventDefault();
        const s = this.getScale();
        for (let t of e.changedTouches) {
            this.pointers.set(t.identifier, {
                id: t.identifier,
                x: (t.clientX - s.left) * s.x,
                y: (t.clientY - s.top) * s.y,
                isDown: true,
                handled: false
            });
        }
    }

    onMove(e) {
        e.preventDefault();
        const s = this.getScale();
        for (let t of e.changedTouches) {
            if (this.pointers.has(t.identifier)) {
                let p = this.pointers.get(t.identifier);
                p.x = (t.clientX - s.left) * s.x;
                p.y = (t.clientY - s.top) * s.y;
            }
        }
    }

    onEnd(e) {
        e.preventDefault();
        for (let t of e.changedTouches) {
            this.pointers.delete(t.identifier);
        }
    }

    onMouseStart(e) {
        const s = this.getScale();
        this.pointers.set('mouse', {
            id: 'mouse',
            x: (e.clientX - s.left) * s.x,
            y: (e.clientY - s.top) * s.y,
            isDown: true,
            handled: false
        });
    }

    onMouseMove(e) {
        if (this.pointers.has('mouse')) {
            const s = this.getScale();
            let p = this.pointers.get('mouse');
            p.x = (e.clientX - s.left) * s.x;
            p.y = (e.clientY - s.top) * s.y;
        }
    }

    onMouseEnd(e) {
        this.pointers.delete('mouse');
    }

    // Helper for backward compatibility (menus mostly use this)
    get activePointer() {
        if (this.pointers.size > 0) {
            return this.pointers.values().next().value;
        }
        return null;
    }
}
