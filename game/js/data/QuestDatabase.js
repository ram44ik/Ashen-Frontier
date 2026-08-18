const QUEST_DB = {
    "relay_recovery": {
        id: "relay_recovery",
        title: "quests.relay_recovery.title",
        description: "quests.relay_recovery.desc",
        giverNpcId: "npc_mara",
        objectiveType: "collect_item",
        requiredItemId: "old_battery",
        requiredQuantity: 1,
        reward: {
            resources: 25,
            energy: 10
        },
        dialogueNodes: {
            offer: "quest_relay_offer",
            inProgress: "quest_relay_progress",
            turnIn: "quest_relay_turnin",
            completed: "quest_relay_completed"
        }
    }
};