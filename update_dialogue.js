const fs = require('fs');
let code = fs.readFileSync('game/js/data/DialogueDatabase.js', 'utf8');

code = code.replace(/text: "Can I help\?"/g, 'textKey: "dialogue.mara.can_i_help"');
code = code.replace(/text: "Then start with the abandoned yard\. Look for anything that still holds a charge\."/g, 'textKey: "dialogue.mara.node7A"');
code = code.replace(/text: "Take what you need, but do not stay outside after dark\."/g, 'textKey: "dialogue.mara.node7B"');
code = code.replace(/text: "Return when you find something useful\."/g, 'textKey: "dialogue.mara.node8"');
code = code.replace(/text: "I need an old battery to restore the system\. Can you find one\?"/g, 'textKey: "dialogue.mara.quest_offer"');
code = code.replace(/text: "I'll find one\."/g, 'textKey: "dialogue.mara.quest_accept"');
code = code.replace(/text: "Not right now\."/g, 'textKey: "dialogue.mara.quest_decline"');
code = code.replace(/text: "Thank you\. Check the abandoned areas\."/g, 'textKey: "dialogue.mara.quest_accepted"');
code = code.replace(/text: "Have you found an old battery yet\?"/g, 'textKey: "dialogue.mara.quest_progress"');
code = code.replace(/text: "You found one! The relay will run again\. Here's your reward\."/g, 'textKey: "dialogue.mara.quest_turnin"');
code = code.replace(/text: "The relay is running smoothly now\."/g, 'textKey: "dialogue.mara.quest_completed"');

fs.writeFileSync('game/js/data/DialogueDatabase.js', code);
