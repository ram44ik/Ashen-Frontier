const DEBUG_MODE = false;

class GameScene {
    constructor(engine) {
        this.engine = engine;
        
        // World Definition
        this.worldWidth = 1600;
        this.worldHeight = 2200;
        this.camera = { x: 0, y: 0 };
        
        // Map Geometry
        this.blockedAreas = [];
        this.paths = [];
        this.objects = [];

        // Player State
        this.player = { x: 800, y: 1250, radius: 25, speed: 300, dx: 0, dy: 0 };
        this.targetPos = null;
        
        // UI & Controls
        this.joystick = { active: false, id: null, originX: 150, originY: 0, dx: 0, dy: 0, maxDist: 80 };
        this.selectedObjectId = null;
        this.tutorialActive = false;
        
        // Stage 3A Additions
        this.inventoryOpen = false;
        this.inventoryPausedPreviousState = false;
        this.worldFeedback = "";
        this.worldFeedbackTimer = 0;
        this.inventoryFeedback = "";
        this.inventoryFeedbackTimer = 0;
        
        // Stage 3B Additions
        this.dialogueOpen = false;
        this.currentNpcId = null;
        
        // Stage 5A Additions
        this.transitionState = 'idle'; // idle, showing_transition, loading_zone, active
        this.transitionTimer = 0;
        this.pendingZone = null;
        this.pendingX = 0;
        this.pendingY = 0;

        // Stage 6A Additions
        this.chapterOverlayOpen = false;
        
        // Systems
        this.saveTimer = 0;
        this.lastSavedPos = { x: 0, y: 0 };
        this.frames = 0;
        this.fps = 0;
        this.fpsTimer = 0;
    }

    loadZone(zoneId) {
        const zone = ZONES[zoneId] || ZONES['sector_01'];
        this.worldWidth = zone.width;
        this.worldHeight = zone.height;
        this.blockedAreas = JSON.parse(JSON.stringify(zone.blockedAreas));
        this.paths = JSON.parse(JSON.stringify(zone.paths));
        this.objects = JSON.parse(JSON.stringify(zone.objects));
    }

    enter() {
        console.log("Entering Game Scene");
        const state = this.engine.gameState;
        
        this.loadZone(state.currentZone);
        
        this.player.x = state.playerPosition.x || 800;
        this.player.y = state.playerPosition.y || 1250;
        this.lastSavedPos.x = this.player.x;
        this.lastSavedPos.y = this.player.y;
        
        this.joystick.originY = this.engine.logicalHeight - 150;
        this.targetPos = null;
        this.selectedObjectId = null;

        if (!state.tutorialShown) {
            this.tutorialActive = true;
        }
    }

    exit() {
        console.log("Exiting Game Scene, saving progress...");
        this.forceSave(); // Immediate save before any scene transition
    }

    wrapText(ctx, text, x, y, maxWidth, lineHeight) {
        if (!text) return 0;
        // Handle explicit newlines first
        let paragraphs = text.split('\n');
        let currentY = y;
        
        for (let p = 0; p < paragraphs.length; p++) {
            let words = paragraphs[p].split(' ');
            let line = '';
            for(let n = 0; n < words.length; n++) {
                let testLine = line + words[n] + ' ';
                let metrics = ctx.measureText(testLine);
                let testWidth = metrics.width;
                
                if (testWidth > maxWidth && n > 0) {
                    ctx.fillText(line, x, currentY);
                    line = words[n] + ' ';
                    currentY += lineHeight;
                } else {
                    line = testLine;
                }
            }
            ctx.fillText(line, x, currentY);
            currentY += lineHeight;
        }
        return currentY;
    }

    update(dt) {
        if (this.engine.platform && this.engine.platform.hostPaused) return;
        if (DEBUG_MODE) {
            this.frames++;
            this.fpsTimer += dt;
            if (this.fpsTimer >= 1.0) {
                this.fps = this.frames;
                this.frames = 0;
                this.fpsTimer = 0;
            }
        }

        if (this.worldFeedbackTimer > 0) this.worldFeedbackTimer -= dt;
        if (this.inventoryFeedbackTimer > 0) this.inventoryFeedbackTimer -= dt;

        if (this.chapterOverlayOpen) {
            this.handleInput();
            return;
        }

        if (this.transitionState !== 'idle') {
            this.handleTransition(dt);
            return; // Block other updates during transition
        }

        this.handleInput();
        
        if (!this.inventoryOpen && !this.tutorialActive && !this.dialogueOpen) {
            this.updatePlayer(dt);
            this.updateCamera(dt);
        }
        this.handleAutoSave(dt);
    }

    handleTransition(dt) {
        this.transitionTimer += dt;
        if (this.transitionState === 'showing_transition' && this.transitionTimer > 1.0) {
            this.transitionState = 'loading_zone';
            this.transitionTimer = 0;
            
            // Apply destination mutations while screen is fully black
            this.engine.gameState.currentZone = this.pendingZone;
            this.engine.gameState.playerPosition.x = this.pendingX;
            this.engine.gameState.playerPosition.y = this.pendingY;
            this.player.x = this.pendingX;
            this.player.y = this.pendingY;
            
            this.loadZone(this.pendingZone);
            this.updateCamera(0); // instant camera snap
        } else if (this.transitionState === 'loading_zone' && this.transitionTimer > 0.5) {
            this.transitionState = 'active';
            this.forceSave(); // Save after new zone is ready
            this.transitionTimer = 0;
        } else if (this.transitionState === 'active' && this.transitionTimer > 0.5) {
            this.transitionState = 'idle'; // Done
            this.transitionTimer = 0;
        }
    }

    triggerTransition(targetZone, targetX, targetY) {
        if (this.transitionState !== 'idle') return;
        this.transitionState = 'showing_transition';
        this.transitionTimer = 0;
        
        this.joystick.active = false;
        this.targetPos = null;
        this.selectedObjectId = null;
        this.player.dx = 0;
        this.player.dy = 0;
        
        this.forceSave();
        
        // Cache destination instead of mutating immediately
        this.pendingZone = targetZone;
        this.pendingX = targetX;
        this.pendingY = targetY;
        
        this.dialogueOpen = false;
        this.inventoryOpen = false;
        this.engine.isPaused = false;
    }

    handleInput() {
        const pointers = this.engine.input.pointers;
        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;

        if (this.tutorialActive) {
            for (let id in pointers) {
                let p = pointers[id];
                if (p.justPressed) {
                    p.justPressed = false;
                    // "Got It" button area approx bounds
                    if (p.x > w/2 - 150 && p.x < w/2 + 150 && p.y > h/2 + 50 && p.y < h/2 + 130) {
                        this.tutorialActive = false;
                        this.engine.gameState.tutorialShown = true;
                        this.forceSave();
                    }
                }
            }
            return;
        }

        if (this.chapterOverlayOpen) {
            let btnW = 220, btnH = 88;
        let btnX = w/2 - btnW/2;
        let btnY = h/2 + 180;
            for (let id in pointers) {
                let p = pointers[id];
                if (p.justPressed) {
                    p.justPressed = false;
                    if (p.x > btnX && p.x < btnX+btnW && p.y > btnY && p.y < btnY+btnH) {
                        this.chapterOverlayOpen = false;
                    }
                }
            }
            return;
        }

        let joystickActiveThisFrame = false;

        for (let [id, p] of pointers) {
            if (!p.isDown) continue;

            // --- 2. Dialogue UI ---
            if (this.dialogueOpen) {
                if (!p.handled) {
                    p.handled = true;
                    this.handleDialogueClick(p);
                }
                continue; // Block all other interactions
            }

            // --- 3. Inventory Panel ---
            if (this.inventoryOpen) {
                if (!p.handled) {
                    p.handled = true;
                    this.handleInventoryPanelClick(p);
                }
                continue; // Block all other interactions
            }

            // --- 4. Top UI Layer (Pause Button) ---
            if (!p.handled && p.x > w - 120 && p.y < 103) {
                p.handled = true;
                this.targetPos = null;
                this.joystick.active = false;
                this.engine.pause();
                continue;
            }

            // --- 5. Top UI Layer (Inventory Button) ---
            if (!p.handled && p.x > w - 240 && p.x < w - 130 && p.y < 103) {
                p.handled = true;
                this.targetPos = null;
                this.joystick.active = false;
                this.inventoryOpen = true;
                this.inventoryPausedPreviousState = this.engine.isPaused; 
                continue;
            }

            // --- 6. Interactive Info Panel ---
            if (this.selectedObjectId && !p.handled) {
                // Info panel area
                if (p.y > h - 250 && p.y < h - 50 && p.x > w/2 - 250 && p.x < w/2 + 250) {
                    p.handled = true;
                    this.handlePanelClick(p);
                    continue;
                }
            }

            // --- 5. Virtual Joystick ---
            // If pointer started in bottom left area, bind to joystick
            const inJoystickZone = p.x < 300 && p.y > h - 300;
            if (inJoystickZone && !this.joystick.active && !p.handled) {
                this.joystick.active = true;
                this.joystick.id = id;
                p.handled = true; // Bound
            }

            if (this.joystick.active && this.joystick.id === id) {
                joystickActiveThisFrame = true;
                this.targetPos = null; // Clear tap targets
                let dx = p.x - this.joystick.originX;
                let dy = p.y - this.joystick.originY;
                let dist = Math.hypot(dx, dy);
                if (dist > this.joystick.maxDist) {
                    dx = (dx / dist) * this.joystick.maxDist;
                    dy = (dy / dist) * this.joystick.maxDist;
                }
                this.joystick.dx = dx;
                this.joystick.dy = dy;
                continue;
            }

            // --- 6. Tap-to-move / Object Selection ---
            if (!p.handled && (!this.joystick.active || this.joystick.id !== id)) {
                p.handled = true;
                let worldX = p.x + this.camera.x;
                let worldY = p.y + this.camera.y;
                
                // Check Object Interaction
                let clickedObject = null;
                for (let obj of this.objects) {
                    if (obj.type === 'pickup' && this.engine.gameState.collectedPickupIds.includes(obj.id)) continue;
                    if (obj.type === 'resource' && this.engine.gameState.collectedPickupIds.includes(obj.id)) continue;

                    let hit = false;
                    if (obj.r) {
                        hit = Math.hypot(worldX - obj.x, worldY - obj.y) < obj.r * 1.5; // slight padding
                    } else {
                        hit = (worldX > obj.x && worldX < obj.x + obj.w && worldY > obj.y && worldY < obj.y + obj.h);
                    }
                    
                    if (hit) {
                        clickedObject = obj;
                        break;
                    }
                }

                if (clickedObject) {
                    this.targetPos = null; // stop moving
                    if (!this.engine.gameState.discoveredObjects.includes(clickedObject.id)) {
                        this.engine.gameState.discoveredObjects.push(clickedObject.id);
                        this.forceSave();
                    }
                    if (clickedObject.type === 'npc') {
                        let dist = Math.hypot(this.player.x - clickedObject.x, this.player.y - clickedObject.y);
                        if (dist < 150) { // Require proximity to talk
                            this.startDialogue(clickedObject.id);
                            this.selectedObjectId = null;
                        } else {
                            this.selectedObjectId = null;
                            this.targetPos = { x: clickedObject.x, y: clickedObject.y };
                        }
                    } else {
                        this.selectedObjectId = clickedObject.id;
                    }
                } else {
                    // Normal Movement Tap
                    this.selectedObjectId = null;
                    this.targetPos = { x: worldX, y: worldY };
                }
            }
        }

        if (!joystickActiveThisFrame) {
            this.joystick.active = false;
            this.joystick.dx = 0;
            this.joystick.dy = 0;
        }
    }

    handlePanelClick(p) {
        const obj = this.objects.find(o => o.id === this.selectedObjectId);
        if (!obj) return;
        
        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;
        
        // Close button check
        if (p.x > w/2 + 180 && p.x < w/2 + 240 && p.y > h - 240 && p.y < h - 190) {
            this.selectedObjectId = null;
            return;
        }

        // Action button check
        if (p.x > w/2 - 110 && p.x < w/2 + 110 && p.y > h - 150 && p.y < h - 62) {
            if (obj.type === 'pickup') {
                if (this.engine.gameState.collectedPickupIds.includes(obj.id)) {
                    this.selectedObjectId = null;
                    return;
                }
                
                let added = this.addItem(obj.itemId, obj.quantity);
                if (added > 0) {
                    this.engine.gameState.collectedPickupIds.push(obj.id);
                    if (obj.itemId === 'scrap_metal') {
                        this.engine.gameState.collectedResources += added;
                    }

                    // Quest objective checks
                    for (let qId in this.engine.gameState.quests) {
                        let quest = this.engine.gameState.quests[qId];
                        let qdb = QUEST_DB[qId];
                        if (quest && qdb && quest.status === 'active' && qdb.objectiveType === 'collect_item') {
                            if (qdb.requiredItemId === obj.itemId) {
                                quest.progress = Math.min(qdb.requiredQuantity, quest.progress + added);
                                if (quest.progress >= qdb.requiredQuantity) {
                                    quest.status = 'ready_to_turn_in';
                                }
                            }
                        }
                    }

                    // Stage 5B: Update relay quest
                    if (obj.id === 'sector02_battery_01') {
                        let rq2 = this.engine.gameState.quests.relay_station_repair;
                        if (rq2 && rq2.status !== 'not_started' && !rq2.completed) {
                            rq2.batteryCollected = true;
                            this.updateRelayQuestStatus();
                        }
                    }

                    this.selectedObjectId = null;
                    this.worldFeedback = `Collected ${added}x ${ITEM_DATABASE[obj.itemId].displayName}`;
                    this.worldFeedbackTimer = 2.0;
                    this.forceSave();
                } else {
                    this.worldFeedback = "Inventory Full!";
                    this.worldFeedbackTimer = 2.0;
                }
            } else if (obj.type === 'resource') {
                this.engine.gameState.collectedPickupIds.push(obj.id);
                this.engine.gameState.collectedResources += 10;
                this.selectedObjectId = null;
                this.forceSave();
            } else if (obj.type === 'exit') {
                if (this.transitionState !== 'idle') return;

                if (obj.targetZone === 'sector_02') {
                    let rq = this.engine.gameState.quests.relay_recovery;
                    if (rq && rq.completed) {
                        this.triggerTransition(obj.targetZone, obj.targetX, obj.targetY);
                    } else {
                        this.worldFeedback = "Sector 01 exit is locked.";
                        this.worldFeedbackTimer = 2.0;
                    }
                } else {
                    // E.g., return to sector_01 from sector_02
                    this.triggerTransition(obj.targetZone, obj.targetX, obj.targetY);
                }
                this.selectedObjectId = null;
            } else if (obj.type === 'interactive') {
                this.selectedObjectId = null;
                this.handleInteractiveObject(obj);
            }
        }
    }

    startCustomDialogue(speaker, text, choices) {
        let dbNode = { speaker: speaker, text: text };
        if (choices && choices.length > 0) {
            dbNode.type = 'choice';
            dbNode.choices = choices.map(c => ({ id: c.id, text: c.text, next: 'end' }));
            this.activeCustomCallbacks = {};
            choices.forEach(c => {
                this.activeCustomCallbacks[c.id] = c.action;
            });
        } else {
            dbNode.next = 'end';
            this.activeCustomCallbacks = null;
        }
        
        DIALOGUE_DB['custom_obj'] = { 'start': dbNode };
        this.engine.gameState.npcStates['custom_obj'] = { currentNode: 'start' };
        this.currentNpcId = 'custom_obj';
        this.dialogueOpen = true;
        this.joystick.active = false;
        this.targetPos = null;
    }

    updateRelayQuestStatus() {
        let quest = this.engine.gameState.quests.relay_station_repair;
        if (!quest || quest.status === 'not_started' || quest.status === 'completed') return;
        
        quest.batteryCollected = this.engine.gameState.collectedPickupIds.includes('sector02_battery_01');

        if (quest.antennaActivated) {
            quest.status = 'ready_to_activate';
        } else if (quest.generatorInspected && quest.batteryCollected) {
            quest.status = 'battery_collected'; // Fallback for when both intermediate steps are done before antenna
        } else if (quest.batteryCollected) {
            quest.status = 'battery_collected';
        } else if (quest.generatorInspected) {
            quest.status = 'generator_inspected';
        } else {
            quest.status = 'active';
        }
    }

    handleInteractiveObject(obj) {
        let state = this.engine.gameState;
        let quest = state.quests.relay_station_repair;
        
        if (obj.id === 'sector02_relay_terminal') {
            if (quest.status === 'not_started') {
                this.startCustomDialogue('Terminal', this.engine.i18n.getText('dialogue.terminal.offline'), [
                    { id: 'accept', text: this.engine.i18n.getText('dialogue.terminal.offline_accept'), action: () => {
                        quest.status = 'active';
                        quest.accepted = true;
                        this.updateRelayQuestStatus();
                    }}
                ]);
            } else if (quest.status === 'ready_to_activate') {
                this.startCustomDialogue('Terminal', this.engine.i18n.getText('dialogue.terminal.ready'), [
                    { id: 'complete', text: this.engine.i18n.getText('dialogue.terminal.ready_complete'), action: () => {
                        quest.status = 'completed';
                        quest.completed = true;
                        if (!quest.rewardClaimed) {
                            state.collectedResources += 50;
                            quest.rewardClaimed = true;
                        }
                        this.forceSave();
                        this.checkChapterCompletion();
                    }}
                ]);
            } else if (quest.status === 'completed') {
                this.startCustomDialogue('Terminal', this.engine.i18n.getText('dialogue.terminal.completed'), []);
            } else {
                let diag = this.engine.i18n.getText('dialogue.terminal.diagnostic', {
                    generator: quest.generatorInspected ? this.engine.i18n.getText('dialogue.terminal.ok') : this.engine.i18n.getText('dialogue.terminal.err'),
                    battery: quest.batteryCollected ? this.engine.i18n.getText('dialogue.terminal.ok') : this.engine.i18n.getText('dialogue.terminal.err'),
                    antenna: quest.antennaActivated ? this.engine.i18n.getText('dialogue.terminal.ok') : this.engine.i18n.getText('dialogue.terminal.err')
                });
                this.startCustomDialogue('Terminal', diag, []);
            }
        } else if (obj.id === 'sector02_generator_01') {
            if (quest.status === 'not_started') {
                this.worldFeedback = this.engine.i18n.getText('dialogue.generator.broken');
                this.worldFeedbackTimer = 2.0;
            } else if (!quest.generatorInspected) {
                this.startCustomDialogue('Generator', this.engine.i18n.getText('dialogue.generator.inspect'), [
                    { id: 'inspect', text: this.engine.i18n.getText('dialogue.generator.inspect_action'), action: () => {
                        quest.generatorInspected = true;
                        this.updateRelayQuestStatus();
                    }}
                ]);
            } else {
                this.worldFeedback = this.engine.i18n.getText('dialogue.generator.ready');
                this.worldFeedbackTimer = 2.0;
            }
        } else if (obj.id === 'sector02_antenna_01') {
            if (quest.status === 'not_started') {
                this.worldFeedback = this.engine.i18n.getText('dialogue.antenna.unresponsive');
                this.worldFeedbackTimer = 2.0;
            } else if (quest.antennaActivated) {
                this.worldFeedback = this.engine.i18n.getText('dialogue.antenna.transmitting');
                this.worldFeedbackTimer = 2.0;
            } else if (!quest.generatorInspected) {
                this.worldFeedback = this.engine.i18n.getText('dialogue.antenna.no_power');
                this.worldFeedbackTimer = 2.0;
            } else if ((state.inventory['old_battery'] || 0) < 1) {
                this.worldFeedback = this.engine.i18n.getText('dialogue.antenna.needs_battery');
                this.worldFeedbackTimer = 2.0;
            } else {
                this.startCustomDialogue('Antenna', this.engine.i18n.getText('dialogue.antenna.insert'), [
                    { id: 'activate', text: this.engine.i18n.getText('dialogue.antenna.insert_action'), action: () => {
                        state.inventory['old_battery'] -= 1;
                        quest.antennaActivated = true;
                        this.updateRelayQuestStatus();
                    }}
                ]);
            }
        }
    }

    checkChapterCompletion() {
        let state = this.engine.gameState;
        let ch1 = state.chapterProgress.chapter01;
        let rq1 = state.quests.relay_recovery;
        let rq2 = state.quests.relay_station_repair;
        
        if (rq1 && rq1.completed && rq2 && rq2.completed) {
            if (!ch1.completionShown) {
                ch1.status = 'completed';
                if (!ch1.completedAt) ch1.completedAt = Date.now();
                ch1.completionShown = true;
                this.forceSave(); // Save immediately
                
                this.chapterOverlayOpen = true;
                this.dialogueOpen = false;
                this.joystick.active = false;
                this.targetPos = null;
            }
        }
    }

    startDialogue(npcId) {
        this.dialogueOpen = true;
        this.currentNpcId = npcId;
        this.targetPos = null;
        this.joystick.active = false;
        
        let state = this.engine.gameState;
        if (!state.npcStates[npcId]) {
            state.npcStates[npcId] = {
                discovered: false,
                first_dialogue_completed: false,
                currentNode: 'start',
                selectedChoice: null
            };
        }
        
        let npcState = state.npcStates[npcId];
        if (!npcState.discovered) {
            npcState.discovered = true;
            this.forceSave();
        }
        
        if (npcState.first_dialogue_completed) {
            if (npcId === 'npc_mara') {
                let rq = state.quests.relay_recovery;
                if (rq.status === "not_started") {
                    npcState.currentNode = QUEST_DB["relay_recovery"].dialogueNodes.offer;
                } else if (rq.status === "active") {
                    npcState.currentNode = QUEST_DB["relay_recovery"].dialogueNodes.inProgress;
                } else if (rq.status === "ready_to_turn_in") {
                    npcState.currentNode = QUEST_DB["relay_recovery"].dialogueNodes.turnIn;
                } else if (rq.status === "completed") {
                    npcState.currentNode = QUEST_DB["relay_recovery"].dialogueNodes.completed;
                } else {
                    npcState.currentNode = 'repeat';
                }
            } else {
                npcState.currentNode = 'repeat';
            }
        } else if (!npcState.currentNode) {
            npcState.currentNode = 'start';
        }
    }

    handleDialogueClick(p) {
        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;
        const panelW = 680;
        const panelH = 550;
        const px = w/2 - panelW/2;
        const py = h/2 - panelH/2;
        
        // Close button (Top Right)
        if (p.x > px + panelW - 60 && p.x < px + panelW && p.y > py && p.y < py + 60) {
            this.dialogueOpen = false;
            this.currentNpcId = null;
            this.forceSave();
            return;
        }
        
        let state = this.engine.gameState;
        let npcState = state.npcStates[this.currentNpcId];
        let db = DIALOGUE_DB[this.currentNpcId];
        if (!npcState || !db) return;
        
        let node = db[npcState.currentNode];
        if (!node) return;
        
        if (node.type === 'choice') {
            // Choice A
            if (p.x > px + 40 && p.x < px + panelW - 40 && p.y > py + 260 && p.y < py + 348) {
                npcState.selectedChoice = node.choices[0].id;
                state.lastDialogueChoice = node.choices[0].id;
                npcState.currentNode = node.choices[0].next;
                let choiceId = node.choices[0].id;
                if (this.currentNpcId === 'custom_obj' && this.activeCustomCallbacks && this.activeCustomCallbacks[choiceId]) {
                    this.activeCustomCallbacks[choiceId]();
                }
                if (npcState.currentNode === 'end') {
                    this.dialogueOpen = false;
                    this.currentNpcId = null;
                }
                this.forceSave();
            }
            // Choice B
            else if (p.x > px + 40 && p.x < px + panelW - 40 && p.y > py + 360 && p.y < py + 448) {
                npcState.selectedChoice = node.choices[1].id;
                state.lastDialogueChoice = node.choices[1].id;
                npcState.currentNode = node.choices[1].next;
                let choiceId = node.choices[1].id;
                if (this.currentNpcId === 'custom_obj' && this.activeCustomCallbacks && this.activeCustomCallbacks[choiceId]) {
                    this.activeCustomCallbacks[choiceId]();
                }
                if (npcState.currentNode === 'end') {
                    this.dialogueOpen = false;
                    this.currentNpcId = null;
                }
                this.forceSave();
            }
        } else {
            // Continue button
            let btnW = 220;
            let btnH = 88;
            let btnX = w/2 - btnW/2;
            let btnY = py + 360;
            if (p.x > btnX && p.x < btnX + btnW && p.y > btnY && p.y < btnY + btnH) {
                if (node.acceptQuest) {
                    let quest = state.quests[node.acceptQuest];
                    if (quest && quest.status === 'not_started') {
                        quest.status = 'active';
                        quest.accepted = true;
                    }
                }
                
                if (node.turnInQuest) {
                    let quest = state.quests[node.turnInQuest];
                    let qdb = QUEST_DB[node.turnInQuest];
                    if (quest && qdb && quest.status === 'ready_to_turn_in' && !quest.rewardClaimed) {
                        let requiredId = qdb.requiredItemId;
                        let requiredQty = qdb.requiredQuantity;
                        if ((state.inventory[requiredId] || 0) >= requiredQty) {
                            state.inventory[requiredId] -= requiredQty;
                            if (qdb.reward.resources) state.collectedResources += qdb.reward.resources;
                            if (qdb.reward.energy) {
                                state.energy = Math.min(100, state.energy + qdb.reward.energy);
                            }
                            quest.rewardClaimed = true;
                            quest.status = 'completed';
                            quest.completed = true;
                        }
                    }
                }

                if (node.endConversation) {
                    npcState.first_dialogue_completed = true;
                    this.dialogueOpen = false;
                    this.currentNpcId = null;
                    this.forceSave();
                } else if (node.next === 'end') {
                    this.dialogueOpen = false;
                    this.currentNpcId = null;
                    this.forceSave();
                } else {
                    npcState.currentNode = node.next;
                }
            }
        }
    }

    handleInventoryPanelClick(p) {
        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;
        
        const panelW = 600;
        const panelH = 1000;
        const px = w / 2 - panelW / 2;
        const py = h / 2 - panelH / 2;

        if (p.x > px + panelW - 60 && p.x < px + panelW && p.y > py && p.y < py + 60) {
            this.inventoryOpen = false;
            this.engine.isPaused = this.inventoryPausedPreviousState;
            return;
        }

        const startX = px + 40;
        const startY = py + 120;
        const cols = 4;
        const itemSize = 100;
        const spacing = 30;

        let index = 0;
        const inv = this.engine.gameState.inventory;
        const items = Object.keys(inv).filter(k => inv[k] > 0);

        for (let itemId of items) {
            let row = Math.floor(index / cols);
            let col = index % cols;
            let ix = startX + col * (itemSize + spacing);
            let iy = startY + row * (itemSize + spacing);

            if (p.x > ix && p.x < ix + itemSize && p.y > iy && p.y < iy + itemSize) {
                this.engine.gameState.selectedInventoryItemId = itemId;
                return;
            }
            index++;
        }

        let selectedId = this.engine.gameState.selectedInventoryItemId;
        if (selectedId && inv[selectedId] > 0) {
            let itemDef = ITEM_DATABASE[selectedId];
            if (itemDef && itemDef.usable) {
                let useBtnX = w / 2 - 110;
                let useBtnY = py + panelH - 140;
                let useBtnW = 220;
                let useBtnH = 88;
                if (p.x > useBtnX && p.x < useBtnX + useBtnW && p.y > useBtnY && p.y < useBtnY + useBtnH) {
                    this.useItem(selectedId);
                    return;
                }
            }
        }
    }

    updatePlayer(dt) {
        let nextX = this.player.x;
        let nextY = this.player.y;
        this.player.dx = 0;
        this.player.dy = 0;

        if (this.joystick.active) {
            // Normalize joystick vector
            let dist = Math.hypot(this.joystick.dx, this.joystick.dy);
            if (dist > 5) {
                this.player.dx = (this.joystick.dx / this.joystick.maxDist);
                this.player.dy = (this.joystick.dy / this.joystick.maxDist);
                nextX += this.player.dx * this.player.speed * dt;
                nextY += this.player.dy * this.player.speed * dt;
            }
        } else if (this.targetPos) {
            // Move toward tap target
            let dx = this.targetPos.x - this.player.x;
            let dy = this.targetPos.y - this.player.y;
            let dist = Math.hypot(dx, dy);
            
            if (dist > 5) {
                this.player.dx = (dx / dist);
                this.player.dy = (dy / dist);
                
                let step = this.player.speed * dt;
                if (step > dist) step = dist; // don't overshoot
                
                nextX += this.player.dx * step;
                nextY += this.player.dy * step;
            } else {
                this.targetPos = null; // Reached target
            }
        }

        // Apply Collisions
        if (nextX !== this.player.x || nextY !== this.player.y) {
            let resolved = this.resolveCollisions(nextX, nextY, this.player.radius);
            this.player.x = resolved.x;
            this.player.y = resolved.y;
        }
    }

    resolveCollisions(px, py, radius) {
        let nx = px;
        let ny = py;

        // Clamp to World Boundaries
        nx = Math.max(radius, Math.min(this.worldWidth - radius, nx));
        ny = Math.max(radius, Math.min(this.worldHeight - radius, ny));

        // Collide with Blocked Areas (AABB vs Circle)
        for (let b of this.blockedAreas) {
            let closestX = Math.max(b.x, Math.min(nx, b.x + b.w));
            let closestY = Math.max(b.y, Math.min(ny, b.y + b.h));
            let dx = nx - closestX;
            let dy = ny - closestY;
            let dist2 = dx * dx + dy * dy;
            
            if (dist2 < radius * radius) {
                let dist = Math.sqrt(dist2);
                if (dist === 0) {
                    // Deep penetration fallback
                    nx = b.x - radius;
                } else {
                    let overlap = radius - dist;
                    nx += (dx / dist) * overlap;
                    ny += (dy / dist) * overlap;
                }
            }
        }
        
        // Collide with Solid Objects (Shelter)
        for (let obj of this.objects) {
            if (obj.type === 'shelter') {
                let closestX = Math.max(obj.x, Math.min(nx, obj.x + obj.w));
                let closestY = Math.max(obj.y, Math.min(ny, obj.y + obj.h));
                let dx = nx - closestX;
                let dy = ny - closestY;
                let dist2 = dx * dx + dy * dy;
                
                if (dist2 < radius * radius) {
                    let dist = Math.sqrt(dist2);
                    if (dist > 0) {
                        let overlap = radius - dist;
                        nx += (dx / dist) * overlap;
                        ny += (dy / dist) * overlap;
                    }
                }
            }
        }

        return { x: nx, y: ny };
    }

    updateCamera(dt) {
        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;
        
        // Target camera position (center player)
        let targetX = this.player.x - w / 2;
        let targetY = this.player.y - h / 2;
        
        // Smooth follow
        this.camera.x += (targetX - this.camera.x) * 5 * dt;
        this.camera.y += (targetY - this.camera.y) * 5 * dt;
        
        // Strict Clamp to world bounds
        this.camera.x = Math.max(0, Math.min(this.worldWidth - w, this.camera.x));
        this.camera.y = Math.max(0, Math.min(this.worldHeight - h, this.camera.y));
    }

    handleAutoSave(dt) {
        this.saveTimer += dt;
        if (this.saveTimer > 5.0) { // Check every 5 seconds
            this.saveTimer = 0;
            let distMoved = Math.hypot(this.player.x - this.lastSavedPos.x, this.player.y - this.lastSavedPos.y);
            if (distMoved > 100) {
                this.forceSave();
            }
        }
    }

    forceSave() {
        this.lastSavedPos.x = this.player.x;
        this.lastSavedPos.y = this.player.y;
        this.engine.gameState.playerPosition.x = Math.round(this.player.x);
        this.engine.gameState.playerPosition.y = Math.round(this.player.y);
        this.engine.saveManager.save(this.engine.gameState, true);
    }

    addItem(itemId, quantity) {
        if (!Number.isInteger(quantity) || quantity <= 0) return 0;
        const itemDef = ITEM_DATABASE[itemId];
        if (!itemDef) return 0;
        
        const currentQty = this.engine.gameState.inventory[itemId] || 0;
        const max = itemDef.maxStack;
        if (currentQty >= max) return 0;
        
        const space = max - currentQty;
        const toAdd = Math.min(quantity, space);
        this.engine.gameState.inventory[itemId] = currentQty + toAdd;
        return toAdd;
    }

    removeItem(itemId, quantity) {
        if (!Number.isInteger(quantity) || quantity <= 0) return false;
        const currentQty = this.engine.gameState.inventory[itemId] || 0;
        if (currentQty < quantity) return false;
        
        this.engine.gameState.inventory[itemId] = currentQty - quantity;
        return true;
    }

    hasItem(itemId, quantity = 1) {
        return this.getItemQuantity(itemId) >= quantity;
    }

    getItemQuantity(itemId) {
        return this.engine.gameState.inventory[itemId] || 0;
    }

    clearInventory() {
        this.engine.gameState.inventory = {
            "scrap_metal": 0,
            "dry_food": 0,
            "water_bottle": 0,
            "medical_kit": 0,
            "old_battery": 0,
            "sealed_document": 0
        };
    }

    useItem(itemId) {
        const itemDef = ITEM_DATABASE[itemId];
        if (!itemDef || !itemDef.usable) return false;
        if (!this.hasItem(itemId, 1)) return false;

        let used = false;
        if (itemId === 'medical_kit') {
            if (this.engine.gameState.health >= 100) {
                this.inventoryFeedback = "Health is already full!";
                this.inventoryFeedbackTimer = 2.0;
                return false;
            }
            this.engine.gameState.health = Math.min(100, this.engine.gameState.health + 25);
            used = true;
        } else if (itemId === 'water_bottle') {
            if (this.engine.gameState.energy >= 100) {
                this.inventoryFeedback = "Energy is already full!";
                this.inventoryFeedbackTimer = 2.0;
                return false;
            }
            this.engine.gameState.energy = Math.min(100, this.engine.gameState.energy + 25);
            used = true;
        } else if (itemId === 'dry_food') {
            if (this.engine.gameState.energy >= 100) {
                this.inventoryFeedback = "Energy is already full!";
                this.inventoryFeedbackTimer = 2.0;
                return false;
            }
            this.engine.gameState.energy = Math.min(100, this.engine.gameState.energy + 15);
            used = true;
        }

        if (used) {
            this.removeItem(itemId, 1);
            this.inventoryFeedback = `Used 1x ${itemDef.displayName}.`;
            this.inventoryFeedbackTimer = 2.0;
            this.forceSave();
            return true;
        }
        return false;
    }

    draw(ctx) {
        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;

        // 1. Draw World (Camera Translated)
        ctx.save();
        ctx.translate(Math.floor(-this.camera.x), Math.floor(-this.camera.y));
        
        this.drawWorld(ctx);
        this.drawObjects(ctx);
        this.drawPlayer(ctx);
        
        ctx.restore();

        // 2. Draw UI (Screen Space)
        this.drawHUD(ctx);
        if (!this.inventoryOpen && !this.dialogueOpen) {
            this.drawJoystick(ctx);
            this.drawInfoPanel(ctx);
        }
        this.drawTutorial(ctx);
        this.drawDialogue(ctx);
        this.drawInventory(ctx);
        this.drawChapterOverlay(ctx);
        this.drawDebug(ctx);
        this.drawTransition(ctx);
    }

    drawTransition(ctx) {
        if (this.transitionState === 'idle') return;
        
        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;
        
        let alpha = 0;
        if (this.transitionState === 'showing_transition') {
            alpha = Math.min(1.0, this.transitionTimer);
        } else if (this.transitionState === 'loading_zone') {
            alpha = 1.0;
        } else if (this.transitionState === 'active') {
            alpha = Math.max(0, 1.0 - (this.transitionTimer / 0.5));
        }

        ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
        ctx.fillRect(0, 0, w, h);
        
        if (alpha > 0.5) {
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
            ctx.font = '40px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(this.engine.i18n.getText("ui.hud.loading"), w / 2, h / 2);
        }
    }

    drawWorld(ctx) {
        // Ground
        ctx.fillStyle = '#2b2b2b';
        ctx.fillRect(0, 0, this.worldWidth, this.worldHeight);

        // Paths
        ctx.fillStyle = '#3a3d3d';
        for (let p of this.paths) {
            ctx.fillRect(p.x, p.y, p.w, p.h);
        }

        // Decorative rocks
        ctx.fillStyle = '#1e1e1e';
        ctx.beginPath();
        ctx.arc(500, 300, 40, 0, Math.PI*2);
        ctx.arc(1400, 2000, 60, 0, Math.PI*2);
        ctx.arc(200, 1900, 35, 0, Math.PI*2);
        ctx.fill();

        // Blocked Areas (Walls / Ruins)
        ctx.fillStyle = '#111';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 4;
        for (let b of this.blockedAreas) {
            ctx.fillRect(b.x, b.y, b.w, b.h);
            ctx.strokeRect(b.x, b.y, b.w, b.h);
            // Visual X inside walls
            ctx.beginPath();
            ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + b.w, b.y + b.h);
            ctx.moveTo(b.x + b.w, b.y); ctx.lineTo(b.x, b.y + b.h);
            ctx.stroke();
        }
    }

    drawObjects(ctx) {
        for (let obj of this.objects) {
            // Selection Highlight
            if (this.selectedObjectId === obj.id) {
                ctx.strokeStyle = 'yellow';
                ctx.lineWidth = 4;
                if (obj.r) {
                    ctx.beginPath(); ctx.arc(obj.x, obj.y, obj.r + 10, 0, Math.PI*2); ctx.stroke();
                } else {
                    ctx.strokeRect(obj.x - 5, obj.y - 5, obj.w + 10, obj.h + 10);
                }
            }

            if (obj.type === 'shelter') {
                ctx.fillStyle = '#4a5d4e'; // drab green
                ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
                ctx.fillStyle = '#2d3830';
                ctx.fillRect(obj.x + 20, obj.y + 20, obj.w - 40, obj.h - 40); // roof inner
                ctx.fillStyle = '#000';
                ctx.fillRect(obj.x + obj.w/2 - 30, obj.y + obj.h - 10, 60, 10); // door
            } else if (obj.type === 'exit') {
                ctx.fillStyle = 'rgba(255, 0, 0, 0.3)';
                ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
                ctx.strokeStyle = 'red';
                ctx.setLineDash([10, 10]);
                ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);
                ctx.setLineDash([]);
            } else if (obj.type === 'npc') {
                ctx.fillStyle = '#9b59b6'; // Purple for Mara
                ctx.beginPath();
                ctx.arc(obj.x, obj.y, obj.r, 0, Math.PI*2);
                ctx.fill();
                ctx.strokeStyle = '#ecf0f1';
                ctx.lineWidth = 3;
                ctx.stroke();
                
                // Interaction indicator if close
                let dist = Math.hypot(this.player.x - obj.x, this.player.y - obj.y);
                if (dist < 150) {
                    ctx.fillStyle = '#fff';
                    ctx.font = '30px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText("!", obj.x, obj.y - obj.r - 15);
                }
            } else if (obj.type === 'pickup') {
                if (this.engine.gameState.collectedPickupIds.includes(obj.id)) continue;
                
                let itemDef = ITEM_DATABASE[obj.itemId];
                ctx.fillStyle = itemDef ? itemDef.placeholderColor : '#fff';
                ctx.beginPath();
                ctx.arc(obj.x, obj.y, obj.r, 0, Math.PI*2);
                ctx.fill();
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 2;
                ctx.stroke();
            } else if (obj.type === 'resource') {
                if (this.engine.gameState.collectedPickupIds.includes(obj.id)) continue;
                
                ctx.fillStyle = '#f39c12';
                ctx.beginPath();
                ctx.arc(obj.x, obj.y, obj.r, 0, Math.PI*2);
                ctx.fill();
                ctx.strokeStyle = '#e67e22';
                ctx.lineWidth = 4;
                ctx.stroke();
            }
        }
    }

    drawPlayer(ctx) {
        // Target indicator
        if (this.targetPos) {
            ctx.strokeStyle = 'rgba(0, 170, 255, 0.5)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(this.targetPos.x, this.targetPos.y, 20, 0, Math.PI*2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(this.targetPos.x - 10, this.targetPos.y); ctx.lineTo(this.targetPos.x + 10, this.targetPos.y);
            ctx.moveTo(this.targetPos.x, this.targetPos.y - 10); ctx.lineTo(this.targetPos.x, this.targetPos.y + 10);
            ctx.stroke();
        }

        // Player Body
        ctx.fillStyle = '#00aaff';
        ctx.beginPath();
        ctx.arc(this.player.x, this.player.y, this.player.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Direction Indicator
        if (this.player.dx !== 0 || this.player.dy !== 0) {
            ctx.strokeStyle = '#fff';
            ctx.beginPath();
            ctx.moveTo(this.player.x, this.player.y);
            ctx.lineTo(this.player.x + this.player.dx * 35, this.player.y + this.player.dy * 35);
            ctx.stroke();
        }
    }

    drawHUD(ctx) {
        const w = this.engine.logicalWidth;
        const state = this.engine.gameState;
        
        let zoneTitle = "Unknown Zone";
        if (ZONES[state.currentZone]) {
            zoneTitle = this.engine.i18n.getText(ZONES[state.currentZone].title);
        }

        // Top Bar Background
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(0, 0, w, 90);

        // Zone Name
        ctx.fillStyle = '#fff';
        ctx.font = '24px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(zoneTitle, 20, 15);

        // Health Bar
        ctx.fillStyle = '#555';
        ctx.fillRect(20, 50, 200, 15);
        ctx.fillStyle = '#e74c3c';
        ctx.fillRect(20, 50, 200 * (state.health / 100), 15);

        // Energy Bar
        ctx.fillStyle = '#555';
        ctx.fillRect(240, 50, 200, 15);
        ctx.fillStyle = '#3498db';
        ctx.fillRect(240, 50, 200 * (state.energy / 100), 15);

        // Resources
        ctx.fillStyle = '#f1c40f';
        ctx.font = '20px sans-serif';
        ctx.fillText(this.engine.i18n.getText("ui.hud.resources", {amount: state.collectedResources}), 460, 48);

        // Pause Button (CSS 44px equivalent target size)
        ctx.fillStyle = '#333';
        ctx.fillRect(w - 120, 15, 100, 88);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.strokeRect(w - 120, 15, 100, 88);
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '24px sans-serif';
        ctx.fillText("II", w - 70, 59);

        // Inventory Button
        ctx.fillStyle = '#333';
        ctx.fillRect(w - 240, 15, 100, 88);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.strokeRect(w - 240, 15, 100, 88);
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '24px sans-serif';
        ctx.fillText("INV", w - 190, 59);

        if (this.worldFeedbackTimer > 0) {
            ctx.fillStyle = '#f1c40f';
            ctx.font = '28px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(this.worldFeedback, w / 2, 120);
        }
    }

    drawJoystick(ctx) {
        if (!this.joystick.active && this.engine.input.pointers.size === 0) {
            // Draw faded base to hint at joystick presence
            ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
            ctx.beginPath();
            ctx.arc(this.joystick.originX, this.joystick.originY, this.joystick.maxDist, 0, Math.PI*2);
            ctx.fill();
            return;
        }
        
        if (this.joystick.active) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
            ctx.beginPath();
            ctx.arc(this.joystick.originX, this.joystick.originY, this.joystick.maxDist, 0, Math.PI*2);
            ctx.fill();
            
            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.beginPath();
            ctx.arc(this.joystick.originX + this.joystick.dx, this.joystick.originY + this.joystick.dy, 40, 0, Math.PI*2);
            ctx.fill();
        }
    }

    drawInfoPanel(ctx) {
        if (!this.selectedObjectId || this.tutorialActive) return;

        const obj = this.objects.find(o => o.id === this.selectedObjectId);
        if (!obj) return;
        if (obj.type === 'resource' && this.engine.gameState.collectedPickupIds.includes(obj.id)) return;

        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;
        const panelW = 500;
        const panelH = 200;
        const px = w/2 - panelW/2;
        const py = h - panelH - 50;

        ctx.fillStyle = 'rgba(20, 30, 40, 0.95)';
        ctx.fillRect(px, py, panelW, panelH);
        ctx.strokeStyle = '#00aaff';
        ctx.lineWidth = 3;
        ctx.strokeRect(px, py, panelW, panelH);

        // Close X
        ctx.fillStyle = '#ff4444';
        ctx.font = '24px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText("X", px + panelW - 30, py + 30);

        ctx.fillStyle = '#fff';
        ctx.font = '32px serif';
        let desc = this.engine.i18n.getText("ui.desc.default");
        let action = this.engine.i18n.getText("ui.action.investigate");
        
        if (obj.type === 'pickup') {
            let itemDef = ITEM_DATABASE[obj.itemId];
            if (itemDef) {
                ctx.fillText(this.engine.i18n.getText(itemDef.displayName), w/2, py + 40);
                desc = this.engine.i18n.getText(itemDef.description) + " " + this.engine.i18n.getText("ui.qty", {amount: obj.quantity});
                action = this.engine.i18n.getText("ui.action.collect");
            }
        } else {
            let name = obj.nameKey ? this.engine.i18n.getText(obj.nameKey) : obj.name;
            ctx.fillText(name, w/2, py + 40);
            if (obj.type === 'resource') {
                desc = this.engine.i18n.getText("ui.desc.resource");
                action = this.engine.i18n.getText("ui.action.collect");
            } else if (obj.type === 'exit') {
                desc = this.engine.i18n.getText("ui.desc.exit");
                action = this.engine.i18n.getText("ui.action.zone_locked");
            } else if (obj.type === 'shelter') {
                desc = this.engine.i18n.getText("ui.desc.shelter");
                action = this.engine.i18n.getText("ui.action.enter_soon");
            }
        }

        ctx.font = '22px sans-serif';
        ctx.fillStyle = '#ccc';
        this.wrapText(ctx, desc, w/2, py + 90, panelW - 40, 26);

        // Action Button
        ctx.fillStyle = obj.type === 'exit' ? '#555' : '#4CAF50';
        ctx.fillRect(w/2 - 110, py + 100, 220, 88);
        ctx.fillStyle = '#fff';
        ctx.font = '24px sans-serif';
        ctx.textBaseline = "middle";
        ctx.fillText(action, w/2, py + 144);
    }

    drawDialogue(ctx) {
        if (!this.dialogueOpen || !this.currentNpcId) return;

        let state = this.engine.gameState;
        let npcState = state.npcStates[this.currentNpcId];
        let db = DIALOGUE_DB[this.currentNpcId];
        if (!npcState || !db) return;
        
        let node = db[npcState.currentNode];
        if (!node) return;

        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;
        
        // Full screen blocking overlay
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, w, h);

        const panelW = 680;
        const panelH = 550;
        const px = w/2 - panelW/2;
        const py = h/2 - panelH/2;

        ctx.fillStyle = '#1a1a1a';
        ctx.fillRect(px, py, panelW, panelH);
        ctx.strokeStyle = '#ecf0f1';
        ctx.lineWidth = 4;
        ctx.strokeRect(px, py, panelW, panelH);

        // Close X
        ctx.fillStyle = '#e74c3c';
        ctx.fillRect(px + panelW - 60, py, 60, 60);
        ctx.fillStyle = '#fff';
        ctx.font = '30px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText("X", px + panelW - 30, py + 30);

        // Speaker Name
        ctx.fillStyle = '#9b59b6';
        if (node.speaker === 'Player') ctx.fillStyle = '#3498db';
        ctx.font = 'bold 36px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(this.engine.i18n.getText("objects." + node.speaker.toLowerCase()), px + 40, py + 50);

        // Dialogue Text
        ctx.fillStyle = '#fff';
        ctx.font = '30px serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        
        let nodeText = node.textKey ? this.engine.i18n.getText(node.textKey) : (node.text || "");
        this.wrapText(ctx, nodeText, px + 40, py + 110, panelW - 80, 40);

        if (node.type === 'choice') {
            // Choices
            ctx.fillStyle = '#2980b9';
            ctx.fillRect(px + 40, py + 260, panelW - 80, 88);
            ctx.fillStyle = '#fff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = '28px sans-serif';
            let c0 = node.choices[0].textKey ? this.engine.i18n.getText(node.choices[0].textKey) : node.choices[0].text;
            ctx.fillText(c0, w/2, py + 304);

            ctx.fillStyle = '#27ae60';
            ctx.fillRect(px + 40, py + 360, panelW - 80, 88);
            ctx.fillStyle = '#fff';
            let c1 = node.choices[1].textKey ? this.engine.i18n.getText(node.choices[1].textKey) : node.choices[1].text;
            ctx.fillText(c1, w/2, py + 404);
        } else {
            // Continue Button
            let btnW = 200;
            let btnH = 60;
            let btnX = w/2 - btnW/2;
            let btnY = py + panelH - 80;
            
            ctx.fillStyle = '#34495e';
            ctx.fillRect(btnX, btnY, btnW, btnH);
            ctx.strokeStyle = '#ecf0f1';
            ctx.lineWidth = 2;
            ctx.strokeRect(btnX, btnY, btnW, btnH);
            
            ctx.fillStyle = '#fff';
            ctx.textAlign = 'center';
            ctx.font = '28px sans-serif';
            let btnText = node.endConversation ? this.engine.i18n.getText("ui.action.finish") : this.engine.i18n.getText("ui.action.continue");
            if (node.next === 'end' && !node.endConversation) {
                btnText = this.engine.i18n.getText("ui.action.close");
            }
            ctx.fillText(btnText, w/2, btnY + 30);
        }
    }

    drawInventory(ctx) {
        if (!this.inventoryOpen) return;

        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.fillRect(0, 0, w, h);

        const panelW = 600;
        const panelH = 1000;
        const px = w / 2 - panelW / 2;
        const py = h / 2 - panelH / 2;

        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(px, py, panelW, panelH);
        ctx.strokeStyle = '#ecf0f1';
        ctx.lineWidth = 4;
        ctx.strokeRect(px, py, panelW, panelH);

        // Header
        ctx.fillStyle = '#fff';
        ctx.font = '40px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.engine.i18n.getText('ui.inventory.title'), w / 2, py + 60);

        // Close X
        ctx.fillStyle = '#e74c3c';
        ctx.fillRect(px + panelW - 60, py, 60, 60);
        ctx.fillStyle = '#fff';
        ctx.font = '30px sans-serif';
        ctx.fillText("X", px + panelW - 30, py + 30);

        // Grid
        const startX = px + 40;
        const startY = py + 120;
        const cols = 4;
        const itemSize = 100;
        const spacing = 30;

        const inv = this.engine.gameState.inventory;
        const items = Object.keys(inv).filter(k => inv[k] > 0);

        let index = 0;
        for (let itemId of items) {
            let itemDef = ITEM_DATABASE[itemId];
            if (!itemDef) continue;

            let row = Math.floor(index / cols);
            let col = index % cols;
            let ix = startX + col * (itemSize + spacing);
            let iy = startY + row * (itemSize + spacing);

            // Slot bg
            ctx.fillStyle = '#34495e';
            if (this.engine.gameState.selectedInventoryItemId === itemId) {
                ctx.fillStyle = '#f1c40f'; // selected highlight
            }
            ctx.fillRect(ix, iy, itemSize, itemSize);

            // Item Icon
            ctx.fillStyle = itemDef.placeholderColor;
            ctx.fillRect(ix + 10, iy + 10, itemSize - 20, itemSize - 20);

            // Quantity
            ctx.fillStyle = '#fff';
            ctx.font = '24px sans-serif';
            ctx.textAlign = 'right';
            ctx.fillText(inv[itemId], ix + itemSize - 10, iy + itemSize - 20);

            index++;
        }

        // Details Panel
        let selectedId = this.engine.gameState.selectedInventoryItemId;
        if (selectedId && inv[selectedId] > 0) {
            let itemDef = ITEM_DATABASE[selectedId];
            if (itemDef) {
                let detailsY = py + panelH - 300;
                ctx.fillStyle = '#1a252f';
                ctx.fillRect(px + 40, detailsY, panelW - 80, 200);

                ctx.fillStyle = '#fff';
                ctx.textAlign = 'left';
                ctx.font = '28px sans-serif';
                ctx.fillText(this.engine.i18n.getText(itemDef.displayName), px + 60, detailsY + 40);

                ctx.font = '22px sans-serif';
                ctx.fillStyle = '#bdc3c7';
                this.wrapText(ctx, this.engine.i18n.getText(itemDef.description), px + 60, detailsY + 80, panelW - 120, 28);

                if (itemDef.usable) {
                    // Use button
                    let useBtnX = w / 2 - 110;
                    let useBtnY = py + panelH - 140;
                    ctx.fillStyle = "#27ae60";
                    ctx.fillRect(useBtnX, useBtnY, 220, 88);
                    ctx.fillStyle = '#fff';
                    ctx.textAlign = 'center';
                    ctx.font = '28px sans-serif';
                    ctx.textBaseline = "middle";
                    ctx.fillText(this.engine.i18n.getText("ui.action.use"), w / 2, useBtnY + 44);
                }
            }
        }
        
        // Feedback Text
        if (this.inventoryFeedbackTimer > 0) {
            ctx.fillStyle = '#f1c40f';
            ctx.textAlign = 'center';
            ctx.font = '24px sans-serif';
            ctx.fillText(this.inventoryFeedback, w / 2, py + panelH - 40);
        }
    }

    drawTutorial(ctx) {
        if (!this.tutorialActive) return;
        
        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.fillRect(0, 0, w, h);
        
        ctx.fillStyle = '#00aaff';
        ctx.font = '50px serif';
        ctx.textAlign = 'center';
        ctx.fillText(this.engine.i18n.getText("ui.tutorial.title"), w/2, h/3);
        
        ctx.fillStyle = '#fff';
        ctx.font = '30px sans-serif';
        ctx.fillText("- " + this.engine.i18n.getText('ui.tutorial.line1'), w/2, h/3 + 80);
        ctx.fillText("- " + this.engine.i18n.getText('ui.tutorial.line2'), w/2, h/3 + 130);
        ctx.fillText("- " + this.engine.i18n.getText('ui.tutorial.line3'), w/2, h/3 + 180);
        
        // Got It Button
        ctx.fillStyle = '#4CAF50';
        ctx.fillRect(w/2 - 150, h/2 + 50, 300, 80);
        ctx.fillStyle = '#fff';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.engine.i18n.getText('ui.tutorial.got_it'), w/2, h/2 + 90);
    }

    drawChapterOverlay(ctx) {
        if (!this.chapterOverlayOpen) return;
        const w = this.engine.logicalWidth;
        const h = this.engine.logicalHeight;
        const state = this.engine.gameState;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.fillRect(0, 0, w, h);

        let panelW = 600;
        let panelH = 400;
        let px = w/2 - panelW/2;
        let py = h/2 - panelH/2;

        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(px, py, panelW, panelH);
        ctx.strokeStyle = '#ecf0f1';
        ctx.lineWidth = 4;
        ctx.strokeRect(px, py, panelW, panelH);

        ctx.fillStyle = '#f1c40f';
        ctx.font = '36px sans-serif';
        ctx.textAlign = 'center';
        this.wrapText(ctx, this.engine.i18n.getText('ui.chapter.title'), w/2, py + 60, panelW - 40, 40);

        ctx.fillStyle = '#ecf0f1';
        ctx.font = '24px sans-serif';
        this.wrapText(ctx, this.engine.i18n.getText('ui.chapter.message'), w/2, py + 120, panelW - 40, 30);

        ctx.fillStyle = '#bdc3c7';
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(this.engine.i18n.getText('ui.chapter.quests_completed'), px + 50, py + 180);
        ctx.fillStyle = '#2ecc71';
        ctx.fillText("✓ " + this.engine.i18n.getText('quests.relay_recovery.title'), px + 80, py + 220);
        ctx.fillText("✓ " + this.engine.i18n.getText('quests.relay_station_repair.title'), px + 80, py + 250);

        ctx.fillStyle = '#f1c40f';
        ctx.textAlign = 'right';
        ctx.fillText(this.engine.i18n.getText('ui.chapter.total_resources', {amount: state.collectedResources}), px + panelW - 50, py + 250);

        let btnW = 220, btnH = 88;
        let btnX = w/2 - btnW/2;
        let btnY = h/2 + 180;
        ctx.fillStyle = '#34495e';
        ctx.fillRect(btnX, btnY, btnW, btnH);
        ctx.strokeStyle = '#ecf0f1';
        ctx.strokeRect(btnX, btnY, btnW, btnH);
        ctx.fillStyle = '#ecf0f1';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.engine.i18n.getText('ui.chapter.continue'), btnX + btnW/2, btnY + btnH/2);
        ctx.textBaseline = 'alphabetic';
    }

    drawDebug(ctx) {
        if (!DEBUG_MODE) return;
        
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(10, 100, 350, 180);
        ctx.fillStyle = '#0f0';
        ctx.font = '18px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`FPS: ${this.fps}`, 20, 110);
        ctx.fillText(`Player: ${Math.round(this.player.x)}, ${Math.round(this.player.y)}`, 20, 140);
        ctx.fillText(`Camera: ${Math.round(this.camera.x)}, ${Math.round(this.camera.y)}`, 20, 170);
        ctx.fillText(`Zone: ${this.engine.gameState.currentZone}`, 20, 200);
        ctx.fillText(`Pointers: ${this.engine.input.pointers.size}`, 20, 230);
    }
}
