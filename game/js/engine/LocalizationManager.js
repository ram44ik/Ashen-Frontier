class LocalizationManager {
    constructor() {
        this.language = 'en';
        this.translations = {};
        this.defaultLanguage = 'en';
        this.loadedLanguages = new Set();
    }

    async init(initialLanguage = 'en') {
        // Always load English as fallback first
        await this.loadLanguage('en');
        if (initialLanguage !== 'en') {
            await this.loadLanguage(initialLanguage);
        }
        this.language = initialLanguage;
    }

    async loadLanguage(lang) {
        if (this.loadedLanguages.has(lang)) return;
        try {
            let response = await fetch(`i18n/${lang}.json`);
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            let data = await response.json();
            this.translations[lang] = this.flattenObject(data);
            this.loadedLanguages.add(lang);
        } catch (e) {
            console.error(`Failed to load language ${lang}:`, e);
        }
    }

    flattenObject(ob) {
        var toReturn = {};
        for (var i in ob) {
            if (!ob.hasOwnProperty(i)) continue;
            if ((typeof ob[i]) == 'object' && ob[i] !== null) {
                var flatObject = this.flattenObject(ob[i]);
                for (var x in flatObject) {
                    if (!flatObject.hasOwnProperty(x)) continue;
                    toReturn[i + '.' + x] = flatObject[x];
                }
            } else {
                toReturn[i] = ob[i];
            }
        }
        return toReturn;
    }

    async setLanguage(lang) {
        if (!this.loadedLanguages.has(lang)) {
            await this.loadLanguage(lang);
        }
        this.language = lang;
    }

    getCurrentLanguage() {
        return this.language;
    }

    getText(key, params = {}) {
        let text = null;
        if (this.translations[this.language] && this.translations[this.language][key] !== undefined) {
            text = this.translations[this.language][key];
        } else if (this.translations[this.defaultLanguage] && this.translations[this.defaultLanguage][key] !== undefined) {
            text = this.translations[this.defaultLanguage][key];
        } else {
            return key; // Fallback to key itself
        }

        // Apply parameters (e.g. {amount}, {item})
        for (let param in params) {
            text = text.replace(new RegExp(`{${param}}`, 'g'), params[param]);
        }
        return text;
    }
}