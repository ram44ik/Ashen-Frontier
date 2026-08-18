const SCHEMA_VERSION_LEGACY = 1;
const SCHEMA_VERSION_V2 = 2;

const INVENTORY_MAX_STACKS = {
    "scrap_metal": 99,
    "dry_food": 99,
    "water_bottle": 99,
    "medical_kit": 10,
    "old_battery": 99,
    "sealed_document": 1
};

const DEFAULT_INVENTORY = {
    "scrap_metal": 0,
    "dry_food": 0,
    "water_bottle": 0,
    "medical_kit": 0,
    "old_battery": 0,
    "sealed_document": 0
};

class SaveManager {
    constructor() {
        this.saveKey = 'ashen_frontier_save';
        this.engine = null;
    }

    // Default starting state
    getDefaultState() {
        return {
            level: 1,
            experience: 0,
            gold: 0,
            currentZone: 'sector_01',
            questsCompleted: [],
            inventory: { ...DEFAULT_INVENTORY },
            equipmentLevel: 1,
            
            // Stage 2 Additions
            health: 100,
            energy: 100,
            collectedResources: 0,
            collectedPickupIds: [],
            discoveredObjects: [],
            playerPosition: { x: 800, y: 1200 },
            tutorialShown: false,
            savedAt: 0,
            
            // Stage 3A Additions
            selectedInventoryItemId: null,
            
            // Stage 3B Additions
            dialogueFlags: {},
            npcStates: {},
            lastDialogueChoice: null,
            language: "en",
            
            // Stage 4 & 5B Additions
            quests: {
                "relay_recovery": {
                    status: "not_started",
                    progress: 0,
                    required: 1,
                    rewardClaimed: false,
                    accepted: false,
                    completed: false
                },
                "relay_station_repair": {
                    status: "not_started",
                    progress: 0,
                    required: 1,
                    rewardClaimed: false,
                    accepted: false,
                    completed: false,
                    generatorInspected: false,
                    batteryCollected: false,
                    antennaActivated: false
                }
            },
            
            // Stage 6A Additions
            chapterProgress: {
                chapter01: {
                    status: "active",
                    completionShown: false,
                    completedAt: null
                }
            },
            
            saveSchemaVersion: SCHEMA_VERSION_V2
        };
    }

    save(gameState, flushCloud = false, skipCloud = false) {
        try {
            gameState.savedAt = Date.now();
            const data = JSON.stringify(gameState);
            localStorage.setItem(this.saveKey, data);
            
            if (!skipCloud && this.engine && this.engine.platform) {
                this.engine.platform.savePlayerData(gameState, flushCloud);
            }
        } catch (e) {
            console.error("Failed to save game data.", e);
        }
    }

    load() {
        try {
            const data = localStorage.getItem(this.saveKey);
            if (data) {
                console.log("Game loaded successfully.");
                let parsed = JSON.parse(data);
                let needsImmediateSave = false;
                
                // 1. Stage 2 saves are recognized as version 1 or as legacy saves.
                const version = parsed.saveSchemaVersion || SCHEMA_VERSION_LEGACY;
                
                // 11. Future schema versions do not get overwritten blindly.
                if (version > SCHEMA_VERSION_V2) {
                    console.warn(`Future save schema detected (${version}). Proceeding without migration.`);
                    const state = { ...this.getDefaultState(), ...parsed };
                    return this.validateStructures(state);
                }
                
                // 3. Migration from Stage 2 to Stage 3A runs exactly once.
                if (version === SCHEMA_VERSION_LEGACY) {
                    console.log("Migrating save schema from Legacy/V1 to V2...");
                    
                    // 5. Existing collectedItems are copied to collectedPickupIds.
                    if (parsed.collectedItems !== undefined) {
                        parsed.collectedPickupIds = parsed.collectedItems;
                        // 6. The old collectedItems key is removed from the migrated state.
                        delete parsed.collectedItems;
                    }
                    
                    // 2. The new Stage 3A schema uses saveSchemaVersion = 2.
                    parsed.saveSchemaVersion = SCHEMA_VERSION_V2;
                    needsImmediateSave = true;
                }
                
                // 7. Missing inventory becomes an empty inventory. (handled by getDefaultState + validateStructures)
                // 8. Missing selectedInventoryItemId becomes null. (handled by getDefaultState)
                // 9. Missing collectedPickupIds becomes an empty array. (handled by getDefaultState + validateStructures)
                const state = { ...this.getDefaultState(), ...parsed };
                
                const finalState = this.validateStructures(state);
                
                // 4. After migration, the saved data is written back using the new schema version.
                if (needsImmediateSave) {
                    this.save(finalState);
                }
                
                return finalState;
            }
        } catch (e) {
            console.error("Save data corrupted. Falling back to default state.", e);
        }
        return this.getDefaultState();
    }
    
    validateStructures(state) {
        if (state.language !== 'en' && state.language !== 'ru') {
            state.language = 'en';
        }

        // 10. Invalid nested playerPosition is replaced with the default position.
        if (!state.playerPosition || typeof state.playerPosition.x !== 'number' || typeof state.playerPosition.y !== 'number') {
            state.playerPosition = { x: 800, y: 1200 };
        }
        
        // 1-8. Validate and Migrate Inventory Schema
        let oldInv = state.inventory;
        state.inventory = { ...DEFAULT_INVENTORY };
        
        if (oldInv && typeof oldInv === 'object') {
            if (Array.isArray(oldInv)) {
                // Safely migrate array format
                for (let item of oldInv) {
                    if (typeof item === 'string' && DEFAULT_INVENTORY.hasOwnProperty(item)) {
                        state.inventory[item] += 1;
                    } else if (item && typeof item === 'object' && item.id && DEFAULT_INVENTORY.hasOwnProperty(item.id)) {
                        let qty = Number(item.qty || item.quantity || item.amount || 1);
                        if (Number.isFinite(qty) && qty > 0) state.inventory[item.id] += Math.floor(qty);
                    }
                }
            } else {
                // Safely migrate/validate object format
                for (let key in oldInv) {
                    if (DEFAULT_INVENTORY.hasOwnProperty(key)) {
                        let qty = Number(oldInv[key]);
                        if (Number.isFinite(qty) && qty > 0) state.inventory[key] += Math.floor(qty);
                    }
                }
            }
        }
        
        // Clamp all inventory items to 0 - maxStack
        for (let key in state.inventory) {
            let max = INVENTORY_MAX_STACKS[key] || 99;
            if (state.inventory[key] > max) {
                state.inventory[key] = max;
            }
        }
        
        // Ensure core arrays exist (Point 9 strict fallback)
        if (!Array.isArray(state.collectedPickupIds)) state.collectedPickupIds = [];
        if (!Array.isArray(state.discoveredObjects)) state.discoveredObjects = [];
        
        if (state.currentZone !== 'sector_01' && state.currentZone !== 'sector_02') {
            state.currentZone = 'sector_01';
        }
        
        // Stage 3B Object validations
        if (!state.dialogueFlags || typeof state.dialogueFlags !== 'object' || Array.isArray(state.dialogueFlags)) state.dialogueFlags = {};
        if (!state.npcStates || typeof state.npcStates !== 'object' || Array.isArray(state.npcStates)) state.npcStates = {};
        if (state.lastDialogueChoice === undefined) state.lastDialogueChoice = null;

        // Clear transient dialogue node progress if conversation isn't completed to prevent stale mid-dialogue restores
        for (let npcId in state.npcStates) {
            let npc = state.npcStates[npcId];
            if (npc && typeof npc === 'object') {
                if (!npc.first_dialogue_completed) {
                    npc.currentNode = null;
                    npc.selectedChoice = null;
                }
            }
        }

        // Stage 4 & 5B Quest Validations
        if (!state.quests || typeof state.quests !== 'object' || Array.isArray(state.quests)) {
            state.quests = {};
        }
        
        let validStatuses = ["not_started", "active", "objective_complete", "ready_to_turn_in", "completed"];
        let defaultQuest = { status: "not_started", progress: 0, required: 1, rewardClaimed: false, accepted: false, completed: false };
        
        if (!state.quests.relay_recovery || typeof state.quests.relay_recovery !== 'object') {
            state.quests.relay_recovery = { ...defaultQuest };
        } else {
            let rq = state.quests.relay_recovery;
            if (!validStatuses.includes(rq.status)) rq.status = "not_started";
            rq.required = 1;
            rq.progress = Number.isFinite(Number(rq.progress)) ? Math.floor(Number(rq.progress)) : 0;
            if (rq.progress < 0) rq.progress = 0;
            if (rq.progress > rq.required) rq.progress = rq.required;
            rq.rewardClaimed = Boolean(rq.rewardClaimed);
            rq.accepted = Boolean(rq.accepted);
            rq.completed = Boolean(rq.completed);
        }

        let validStatuses2 = ["not_started", "active", "generator_inspected", "battery_collected", "ready_to_activate", "completed"];
        let defaultQuest2 = { status: "not_started", progress: 0, required: 1, rewardClaimed: false, accepted: false, completed: false, generatorInspected: false, batteryCollected: false, antennaActivated: false };
        
        if (!state.quests.relay_station_repair || typeof state.quests.relay_station_repair !== 'object') {
            state.quests.relay_station_repair = { ...defaultQuest2 };
        } else {
            let rq2 = state.quests.relay_station_repair;
            if (rq2.status === "ready_to_turn_in") rq2.status = "ready_to_activate"; // Migrate old alias
            if (!validStatuses2.includes(rq2.status)) rq2.status = "not_started";
            rq2.required = 1;
            rq2.progress = Number.isFinite(Number(rq2.progress)) ? Math.floor(Number(rq2.progress)) : 0;
            if (rq2.progress < 0) rq2.progress = 0;
            if (rq2.progress > rq2.required) rq2.progress = rq2.required;
            rq2.rewardClaimed = Boolean(rq2.rewardClaimed);
            rq2.accepted = Boolean(rq2.accepted);
            rq2.completed = Boolean(rq2.completed);
            rq2.generatorInspected = Boolean(rq2.generatorInspected);
            rq2.batteryCollected = Boolean(rq2.batteryCollected);
            rq2.antennaActivated = Boolean(rq2.antennaActivated);
        }

        // Stage 6A Chapter Validations
        if (!state.chapterProgress || typeof state.chapterProgress !== 'object' || Array.isArray(state.chapterProgress)) {
            state.chapterProgress = {};
        }
        
        let defaultChapter = { status: "active", completionShown: false, completedAt: null };
        
        if (!state.chapterProgress.chapter01 || typeof state.chapterProgress.chapter01 !== 'object') {
            state.chapterProgress.chapter01 = { ...defaultChapter };
        } else {
            let ch1 = state.chapterProgress.chapter01;
            if (ch1.status !== "completed") ch1.status = "active";
            ch1.completionShown = Boolean(ch1.completionShown);
            if (ch1.completedAt !== null && typeof ch1.completedAt !== 'number') ch1.completedAt = null;
        }

        return state;
    }

    clear() {
        localStorage.removeItem(this.saveKey);
        console.log("Save data cleared.");
    }
}
