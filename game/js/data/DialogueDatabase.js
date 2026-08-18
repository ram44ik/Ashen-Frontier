const DIALOGUE_MARA = {
    "start": { speaker: "Mara", textKey: "dialogue.mara.intro", next: "node2" },
    "node2": { speaker: "Player", textKey: "dialogue.mara.intro_choice1", next: "node3" },
    "node3": { speaker: "Mara", textKey: "dialogue.mara.missing_scrap", next: "node4" },
    "node4": { speaker: "Player", textKey: "dialogue.mara.intro_choice2", next: "node5" },
    "node5": { speaker: "Mara", textKey: "dialogue.mara.repeat", next: "node6" },
    "node6": { speaker: "Player", textKey: "dialogue.mara.can_i_help", type: "choice", choices: [
        { id: "choiceA", textKey: "dialogue.mara.missing_scrap_choice1", next: "node7A" },
        { id: "choiceB", textKey: "dialogue.mara.missing_scrap_choice2", next: "node7B" }
    ]},
    "node7A": { speaker: "Mara", textKey: "dialogue.mara.node7A", next: "node8" },
    "node7B": { speaker: "Mara", textKey: "dialogue.mara.node7B", next: "node8" },
    "node8": { speaker: "Mara", textKey: "dialogue.mara.node8", next: "end", endConversation: true },
    "repeat": { speaker: "Mara", textKey: "dialogue.mara.repeat", next: "end" },
    
    "quest_relay_offer": { speaker: "Mara", textKey: "dialogue.mara.quest_offer", type: "choice", choices: [
        { id: "accept_quest", textKey: "dialogue.mara.quest_accept", next: "quest_relay_accepted" },
        { id: "decline_quest", textKey: "dialogue.mara.quest_decline", next: "end" }
    ]},
    "quest_relay_accepted": { speaker: "Mara", textKey: "dialogue.mara.quest_accepted", next: "end", acceptQuest: "relay_recovery" },
    "quest_relay_progress": { speaker: "Mara", textKey: "dialogue.mara.quest_progress", next: "end" },
    "quest_relay_turnin": { speaker: "Mara", textKey: "dialogue.mara.quest_turnin", next: "end", turnInQuest: "relay_recovery" },
    "quest_relay_completed": { speaker: "Mara", textKey: "dialogue.mara.quest_completed", next: "end" }
};

const DIALOGUE_DB = {
    "npc_mara": DIALOGUE_MARA
};