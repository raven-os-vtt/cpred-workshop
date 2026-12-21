// simple-weather-night-city source-sha256: a0d8afabb03c886091d90acee08910fc7b439eb48f97039cea2959025c770114

// module.json
var id = "simple-weather-night-city";
var module_default = {
  id,
  title: "Simple Weather: Night City Edition",
  description: "Simple Weather v1.20.2 fork for Cyberpunk RED: Night City Weather DLC tables, date-keyed history, strange events and FXMaster presets",
  compatibility: {
    minimum: "12",
    verified: "12.343"
  },
  esmodules: [
    "scripts/index.js"
  ],
  styles: [
    "styles/simple-weather.css"
  ],
  packs: [
    {
      name: "weather-conditions",
      label: "Night City Weather Conditions",
      path: "packs/weather-conditions",
      type: "Item",
      system: "cyberpunk-red-core",
      ownership: {
        PLAYER: "OBSERVER",
        ASSISTANT: "OWNER"
      },
      flags: {}
    },
    {
      name: "weather-tables",
      label: "Night City Weather Tables",
      path: "packs/weather-tables",
      type: "RollTable",
      ownership: {
        PLAYER: "NONE",
        ASSISTANT: "OWNER"
      },
      flags: {}
    }
  ],
  languages: [
    {
      lang: "en",
      name: "English",
      path: "lang/en.json"
    },
    {
      lang: "de",
      name: "Deutsch",
      path: "lang/de.json"
    },
    {
      lang: "sv",
      name: "Svenska",
      path: "lang/sv.json"
    },
    {
      lang: "fr",
      name: "Fran\xE7ais",
      path: "lang/fr.json"
    },
    {
      lang: "hi",
      name: "Hindi",
      path: "lang/hi.json"
    },
    {
      lang: "pl",
      name: "Polski",
      path: "lang/pl.json"
    }
  ],
  authors: [
    {
      name: "balmiervegasloungeact (Night City Edition)"
    },
    {
      name: "Dov Rosenberg (original Simple Weather)",
      url: "https://github.com/dovrosenberg/foundry-simple-weather"
    }
  ],
  version: "0.3.12",
  url: "https://github.com/balmiervegasloungeact/foundry-simple-weather-night-city",
  manifest: "https://raw.githubusercontent.com/balmiervegasloungeact/foundry-simple-weather-night-city/main/module.json",
  download: "https://github.com/balmiervegasloungeact/foundry-simple-weather-night-city/releases/download/0.3.12/simple-weather-night-city.zip",
  license: "https://github.com/dovrosenberg/foundry-simple-weather/blob/master/LICENSE.md",
  readme: "https://github.com/balmiervegasloungeact/foundry-simple-weather-night-city",
  bugs: "https://github.com/balmiervegasloungeact/foundry-simple-weather-night-city/issues",
  changelog: "https://github.com/balmiervegasloungeact/foundry-simple-weather-night-city/releases",
  relationships: {
    requires: [
      {
        id: "foundryvtt-simple-calendar",
        type: "module",
        compatibility: {
          minimum: "2.4.0",
          verified: "2.4.18"
        }
      }
    ],
    recommends: [
      {
        id: "fxmaster",
        type: "module",
        compatibility: {
          verified: "7.5.2"
        }
      }
    ]
  },
  socket: true
};

// src/utils/game.ts
var isClientGM = () => game.user?.isGM || false;
var localize = (stringId) => game.i18n?.localize("swr." + stringId) || "";

// src/weather/climateData.ts
var seasonSelections = [];
function initializeLocalizedText() {
  seasonSelections = [
    { value: String(0 /* Spring */), text: localize("options.season.spring") },
    { value: String(1 /* Summer */), text: localize("options.season.summer") },
    { value: String(2 /* Fall */), text: localize("options.season.fall") },
    { value: String(3 /* Winter */), text: localize("options.season.winter") }
  ];
}
var allowSeasonSync = function() {
  if (!seasonSelections.some((s) => s.value === "sync"))
    seasonSelections.splice(0, 0, { value: "sync", text: localize("options.season.sync") });
};

// src/weather/WeatherData.ts
var Icons = { Fall: "fall", Winter: "winter", Spring: "spring", Summer: "summer" };
var WeatherData = class {
  date;
  season;
  // which season we were in (i.e. actually using for weather)... note that the season may not match the hex flower if manualOnly is true
  humidity;
  // the humidity selection
  climate;
  // the climate selection
  hexFlowerCell;
  // number of the cell in the hex flower
  temperature;
  // the temperature (with random variation) in F
  manualOnly;
  // was this set manually to an invalid local weather... if yes, the next generation will reset to a starting point
  nightCity = null;
  // Night City Edition: the DLC result for this date (authoritative when present)
  constructor(date, season, humidity, climate, hexFlowerCell, temperature) {
    this.date = date;
    this.season = season;
    this.humidity = humidity;
    this.climate = climate;
    this.hexFlowerCell = hexFlowerCell;
    this.temperature = temperature;
    this.manualOnly = false;
  }
  // getters
  get simpleCalendarSeason() {
    const icon2 = this.date?.currentSeason?.icon || "";
    const seasons = {
      [Icons.Fall]: 2 /* Fall */,
      [Icons.Winter]: 3 /* Winter */,
      [Icons.Spring]: 0 /* Spring */,
      [Icons.Summer]: 1 /* Summer */
    };
    return seasons[icon2] !== void 0 ? seasons[icon2] : null;
  }
  getTemperature = (useCelsius) => {
    if (this.nightCity)
      return useCelsius ? `${this.nightCity.celsius}\xB0C` : `${this.nightCity.celsius}\xB0C (${this.nightCity.fahrenheit}\xB0F)`;
    if (this.temperature === null)
      return "";
    if (useCelsius)
      return Math.floor((this.temperature - 32) * 5 / 9) + "\xB0C";
    else
      return this.temperature + "\xB0F";
  };
  /** v0.3.12: Night City weather only (the upstream hex-flower descriptions were removed). */
  getDescription = () => this.nightCity?.condition ?? "";
};

// src/settings/ModuleSettings.ts
var label = (text) => /^[\w.]+$/.test(text) ? localize(text) : text;
var ModuleSettings = class _ModuleSettings {
  static isSettingValueEmpty(setting) {
    return Object.keys(setting).length === 0 || setting === null || setting === void 0;
  }
  static get(setting) {
    if (!game.settings?.settings?.has(`${module_default.id}.${setting}`))
      return void 0;
    if (setting === "lastWeatherData" /* lastWeatherData */) {
      const loaded = game.settings.get(module_default.id, setting);
      if (loaded?.nightCity) {
        const restored = new WeatherData(loaded.date, loaded.season, null, null, null, loaded.nightCity.fahrenheit);
        restored.nightCity = foundry.utils.deepClone(loaded.nightCity);
        return restored;
      }
      return null;
    } else {
      if (game.settings.get(module_default.id, setting) instanceof Boolean) {
        return game.settings.get(module_default.id, setting).valueOf();
      } else {
        return game.settings.get(module_default.id, setting);
      }
    }
  }
  static async set(setting, value) {
    if (!isClientGM()) {
      if (_ModuleSettings.menuParams.find(({ settingID }) => settingID === setting) || _ModuleSettings.displayParams.find(({ settingID }) => settingID === setting) || _ModuleSettings.internalParams.find(({ settingID }) => settingID === setting))
        return;
    }
    await game.settings.set(module_default.id, setting, value);
  }
  static register(settingKey, settingConfig) {
    game.settings.register(module_default.id, settingKey, settingConfig);
  }
  static registerMenu(settingKey, settingConfig) {
    game.settings.registerMenu(module_default.id, settingKey, settingConfig);
  }
  // these are global menus (shown at top)
  static menuParams = [
    // couldn't get this to work because it creates a new instance but I can't figure out how to attach it to the weatherInstance variable in main.js
    // {
    //     settingID: ModuleSettingKeys.showApplication,
    //     name: '',
    //     label: 'Open Simple Weather',
    //     hint: 'Reopen the main window if closed',
    //     icon: "fa fa-calendar",
    //     type: WeatherApplication,
    // },
    // Upstream 'custom chat messages per climate/humidity/hex cell' menu removed: those cells don't exist in Night City Edition
  ];
  // these are local menus (shown at top)
  static localMenuParams = [];
  // these are globals shown in the options
  // name and hint should be the id of a localization string
  static displayParams = [
    {
      settingID: "outputWeatherChat" /* outputWeatherToChat */,
      name: "settings.outputWeatherToChat",
      hint: "settings.outputWeatherToChatHelp",
      default: true,
      type: Boolean
    },
    {
      settingID: "outputDateToChat" /* outputDateToChat */,
      name: "settings.outputDateToChat",
      hint: "settings.outputDateToChatHelp",
      default: false,
      type: Boolean
    },
    {
      settingID: "publicChat" /* publicChat */,
      name: "settings.publicChat",
      hint: "settings.publicChatHelp",
      default: true,
      type: Boolean
    },
    {
      settingID: "dialogDisplay" /* dialogDisplay */,
      name: "settings.dialogDisplay",
      hint: "settings.dialogDisplayHelp",
      default: true,
      type: Boolean
    },
    {
      settingID: "useFX" /* useFX */,
      name: "settings.useFX",
      hint: "settings.useFXHelp",
      requiresReload: true,
      type: String,
      choices: {
        "off": "swr.settings.options.useFX.choices.off",
        // localized by Foundry
        "core": "swr.settings.options.useFX.choices.core",
        // localized by Foundry
        "fxmaster": "swr.settings.options.useFX.choices.fxmaster"
        // localized by Foundry
      },
      default: "off"
    },
    {
      settingID: "FXByScene" /* FXByScene */,
      name: "settings.FXByScene",
      hint: "settings.FXBySceneHelp",
      requiresReload: true,
      type: Boolean,
      default: false
    },
    {
      settingID: "attachToCalendar" /* attachToCalendar */,
      name: "settings.attachToCalendar",
      hint: "settings.attachToCalendarHelp",
      default: false,
      requiresReload: true,
      type: Boolean
    },
    {
      settingID: "storeInSCNotes" /* storeInSCNotes */,
      name: "settings.storeInSCNotes",
      hint: "settings.storeInSCNotesHelp",
      default: false,
      requiresReload: false,
      type: Boolean
    },
    {
      settingID: "nightCityFreeze" /* nightCityFreeze */,
      name: "Freeze displayed weather",
      hint: "While on, the displayed weather and visual effects stay unchanged when the date moves. Nothing is rolled or saved. (Pause Generation, in the weather window, instead stops new rolls but still restores saved dates.)",
      default: false,
      type: Boolean
    },
    {
      settingID: "overcastFX" /* overcastFX */,
      name: "Overcast fog effect",
      hint: "Show the GM's light fog preset on Overcast days. Turn off for no Overcast visual.",
      default: true,
      type: Boolean
    }
  ];
  // these are client-specific and displayed in settings
  static localDisplayParams = [
    {
      settingID: "useCelsius" /* useCelsius */,
      name: "settings.useCelsius",
      hint: "settings.useCelsiusHelp",
      default: true,
      type: Boolean
    },
    {
      settingID: "playSound" /* playSound */,
      name: "settings.playSound",
      hint: "settings.playSoundHelp",
      default: true,
      requiresReload: true,
      type: Boolean
    },
    // {
    //   settingID: ModuleSettingKeys.normalizeVolume,
    //   name: 'settings.normalizeVolume',
    //   hint: 'settings.normalizeVolumeHelp',
    //   default: true,
    //   requiresReload: true,
    //   type: Boolean,
    // },
    {
      settingID: "soundVolume" /* soundVolume */,
      name: "settings.soundVolume",
      hint: "settings.soundVolumeHelp",
      default: 30,
      // v0.3.4: was 0.5 on a 0-100 scale, i.e. almost silent
      requiresReload: true,
      type: new foundry.data.fields.NumberField({ nullable: false, min: 0, max: 100, step: 1, initial: 30 })
    }
  ];
  // these are globals only used internally
  static internalParams = [
    {
      settingID: "lastWeatherData" /* lastWeatherData */,
      name: "Last weather data",
      type: Object,
      default: null
    },
    {
      settingID: "season" /* season */,
      name: "Last season",
      type: Number,
      default: 0
    },
    {
      settingID: "seasonSync" /* seasonSync */,
      name: "Season sync",
      type: Boolean,
      default: true
    },
    {
      settingID: "manualPause" /* manualPause */,
      name: "Manual pause",
      type: Boolean,
      default: false
    },
    {
      settingID: "nightCityRecords" /* nightCityRecords */,
      name: "Night City date records",
      type: Object,
      default: {}
    },
    {
      settingID: "records" /* legacyRecords */,
      name: "Night City prototype records (migrated)",
      type: Object,
      default: {}
    },
    {
      settingID: "previousVersion" /* previousVersion */,
      name: "Previous version",
      type: String,
      default: ""
    }
  ];
  // these are client-specific only used internally
  static localInternalParams = [
    {
      settingID: "fxActive" /* fxActive */,
      name: "FX Active",
      type: Object,
      default: true
    },
    {
      settingID: "windowPosition" /* windowPosition */,
      name: "Window Position",
      type: Object,
      default: null
    },
    {
      settingID: "displayOptions" /* displayOptions */,
      name: "Display Options",
      type: Object,
      default: {
        dateBox: true,
        weatherBox: false,
        seasonBar: false,
        biomeBar: false
      }
    }
  ];
  static registerSettings() {
    for (let i = 0; i < _ModuleSettings.menuParams.length; i++) {
      const { settingID, ...settings } = _ModuleSettings.menuParams[i];
      _ModuleSettings.registerMenu(settingID, {
        ...settings,
        name: settings.name ? label(settings.name) : "",
        hint: settings.hint ? label(settings.hint) : "",
        restricted: true
      });
    }
    for (let i = 0; i < _ModuleSettings.localMenuParams.length; i++) {
      const { settingID, ...settings } = _ModuleSettings.localMenuParams[i];
      _ModuleSettings.registerMenu(settingID, {
        ...settings,
        name: settings.name ? label(settings.name) : "",
        hint: settings.hint ? label(settings.hint) : "",
        restricted: false
      });
    }
    for (let i = 0; i < _ModuleSettings.displayParams.length; i++) {
      const { settingID, ...settings } = _ModuleSettings.displayParams[i];
      _ModuleSettings.register(settingID, {
        ...settings,
        name: settings.name ? label(settings.name) : "",
        hint: settings.hint ? label(settings.hint) : "",
        scope: "world",
        config: true
      });
    }
    for (let i = 0; i < _ModuleSettings.localDisplayParams.length; i++) {
      const { settingID, ...settings } = _ModuleSettings.localDisplayParams[i];
      _ModuleSettings.register(settingID, {
        ...settings,
        name: settings.name ? label(settings.name) : "",
        hint: settings.hint ? label(settings.hint) : "",
        scope: "client",
        config: true
      });
    }
    for (let i = 0; i < _ModuleSettings.internalParams.length; i++) {
      const { settingID, ...settings } = _ModuleSettings.internalParams[i];
      _ModuleSettings.register(settingID, {
        ...settings,
        scope: "world",
        config: false,
        restricted: true
      });
    }
    for (let i = 0; i < _ModuleSettings.localInternalParams.length; i++) {
      const { settingID, ...settings } = _ModuleSettings.localInternalParams[i];
      _ModuleSettings.register(settingID, {
        ...settings,
        scope: "client",
        config: false,
        restricted: false
      });
    }
  }
};

// src/utils/versionUtils.ts
var VersionUtils = class {
  static sortSemver(versionList) {
    return versionList.sort(this.compareSemver);
  }
  static isMoreRecent(current, check) {
    const sortedVersions = this.sortSemver([current, check]);
    return sortedVersions.indexOf(current) === 0;
  }
  static compareSemver(a, b) {
    let i, diff;
    const regExStrip0 = /^[vV]|(\.0+)+$/;
    const segmentsA = a.replace(regExStrip0, "").split(".");
    const segmentsB = b.replace(regExStrip0, "").split(".");
    const l = Math.min(segmentsA.length, segmentsB.length);
    for (i = 0; i < l; i++) {
      diff = parseInt(segmentsB[i], 10) - parseInt(segmentsA[i], 10);
      if (diff) {
        return diff;
      }
    }
    return segmentsB.length - segmentsA.length;
  }
};

// src/utils/log.ts
var messagePrefix = `${id} | `;
function log(force, ...args) {
  try {
    const isDebugging = game.modules.get("_dev-mode")?.api?.getPackageDebugValue(id) || false;
    if (force || isDebugging) {
      console.log(messagePrefix, ...args);
    }
  } catch (e) {
    console.log("ERROR IN LOG FUNCTION:" + e);
  }
}

// src/window/windowDrag.ts
var WindowDrag = class {
  _parent;
  mouseMoveCallback = (moveEvent) => {
    this.mouseMove(moveEvent);
  };
  start(parent, mouseUpCallback) {
    this._parent = parent;
    document.addEventListener("mousemove", this.mouseMoveCallback);
    document.addEventListener("mouseup", () => {
      document.removeEventListener("mousemove", this.mouseMoveCallback);
      const rect = this._parent.getBoundingClientRect();
      mouseUpCallback({
        bottom: window.innerHeight - rect.bottom,
        left: rect.left
      });
    }, { once: true });
  }
  mouseMove(event) {
    this._parent.style.top = this._parent.offsetTop + (event.movementY || 0) + "px";
    this._parent.style.left = this._parent.offsetLeft + (event.movementX || 0) + "px";
    this._parent.style.bottom = "";
    this._parent.style.position = "fixed";
    this._parent.style.zIndex = "100";
  }
};

// src/conditions/weatherConditions.mjs
var MODULE_ID = "simple-weather-night-city";
var SYSTEM_ID = "cyberpunk-red-core";
var STATUS_PREFIX = "swnc-";
var ITEM_PACK = "weather-conditions";
var TABLE_PACK = "weather-tables";
var ICON_PATH = `modules/${MODULE_ID}/icons/conditions`;
var SYSTEM_VERSION = "v0.92.4";
var CORE_VERSION = "12.343";
var CPR_UUID = Object.freeze({
  foreignObject: `Compendium.${SYSTEM_ID}.core_critical-injuries-body.Item.xTQ2T50UGNY8DrHl`,
  damagedEye: `Compendium.${SYSTEM_ID}.core_critical-injuries-head.Item.qoegLCfpEOQifeZq`,
  damagedEar: `Compendium.${SYSTEM_ID}.core_critical-injuries-head.Item.qRkCxq0KTuBnw2wj`
});
var cpr = (pack, id2, label2) => `@UUID[Compendium.${SYSTEM_ID}.${pack}.Item.${id2}]{${label2}}`;
var LINK = {
  foreignObject: cpr("core_critical-injuries-body", "xTQ2T50UGNY8DrHl", "Foreign Object"),
  damagedEye: cpr("core_critical-injuries-head", "qoegLCfpEOQifeZq", "Damaged Eye"),
  damagedEar: cpr("core_critical-injuries-head", "qRkCxq0KTuBnw2wj", "Damaged Ear"),
  vialOfPoison: cpr("core_gear", "gaGUmTGViuxZ4mqR", "Vial of Poison"),
  vialOfBiotoxin: cpr("core_gear", "tr7G2kdlPBTvyTON", "Vial of Biotoxin"),
  antiSmogMask: cpr("core_gear", "LTxStSIeRegbtZpd", "Anti-Smog Breathing Mask"),
  radiationSuit: cpr("core_gear", "88mkKO3YUWfSOGoD", "Radiation Suit"),
  nasalFilters: cpr("core_cyberware", "1vcWKBzXQuBkJ3Dl", "Nasal Filters"),
  flashbang: cpr("core_ammo", "e8gDMbdK1oPKwhqW", "Grenade (Flashbang)"),
  umbrella: cpr("dlc_night-city-weather", "qLpYhxmPD1u2lMG8", "Umbrella"),
  tacticalUmbrella: cpr("dlc_night-city-weather", "pNkckh9tZBwSBxA2", "Tactical Umbrella"),
  waterproofLining: cpr("dlc_night-city-weather", "mfPOgdF9AABuAwWa", "Waterproof Jacket Lining"),
  coldLining: cpr("dlc_night-city-weather", "ajAbsPsSmQxsBbKn", "Cold-Weather Jacket Lining"),
  hotLining: cpr("dlc_night-city-weather", "gIAmp0pgALSAz3c2", "Hot-Weather Jacket Lining")
};
function stableId(seed) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let h1 = 2166136261, h2 = 16777619;
  let out = "";
  for (let round = 0; out.length < 16; round++) {
    for (const ch of `${seed}#${round}`) {
      h1 = Math.imul(h1 ^ ch.charCodeAt(0), 16777619) >>> 0;
      h2 = Math.imul(h2 ^ ch.charCodeAt(0), 2246822519) >>> 0;
    }
    out += chars[h1 % 62] + chars[h2 % 62] + chars[(h1 >>> 8) % 62] + chars[(h2 >>> 8) % 62];
  }
  return out.slice(0, 16);
}
var TABLE_IDS = Object.freeze({ bloodRain: stableId("table:blood-rain"), lightning: stableId("table:lightning-strikes") });
var TABLE_NAMES = Object.freeze({ bloodRain: "Blood Rain", lightning: "Lightning Strikes" });
var tableUuid = (key) => `Compendium.${MODULE_ID}.${TABLE_PACK}.RollTable.${TABLE_IDS[key]}`;
var REF_DEX_SKILLS = Object.freeze([
  "Archery",
  "Autofire",
  "Drive Land Vehicle",
  "Handgun",
  "Heavy Weapons",
  "Pilot Air Vehicle",
  "Pilot Sea Vehicle",
  "Riding",
  "Shoulder Arms",
  "Athletics",
  "Brawling",
  "Contortionist",
  "Dance",
  "Evasion",
  "Martial Arts",
  "Melee Weapon",
  "Stealth",
  "Martial Arts (Aikido)",
  "Martial Arts (Judo)",
  "Martial Arts (Karate)",
  "Martial Arts (Taekwondo)"
]);
function cprSlugify(name) {
  const initialSplit = name.split(" ").join("");
  const orCaseSplit = initialSplit.split("/").join("Or");
  const parenCaseSplit = initialSplit.split("(").join("").split(")").join("");
  const andCaseSplit = initialSplit.split("/").join("And").split("&").join("And");
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  if (["Conceal/Reveal Object", "Paint/Draw/Sculpt", "Resist Torture/Drugs"].includes(name)) return lower(orCaseSplit);
  if (name === "Language (Streetslang)") return lower(parenCaseSplit);
  return lower(andCaseSplit);
}
var escapeHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
var icon = (cls) => `<i class="fas ${cls}"></i>`;
var tableButtonHtml = (key) => `<button type="button" class="ncw-btn" data-ncw-table="${key}">${icon("fa-dice-d6")} Roll on ${TABLE_NAMES[key]} table</button>`;
var damageRollButtonHtml = (damageId) => `<button type="button" class="ncw-btn" data-ncw-damage-roll="${damageId}">${icon("fa-bolt")} Roll ${DAMAGE[damageId].formula} ${escapeHtml(DAMAGE[damageId].label)}</button>`;
var EXPOSURE = "<p><b>Exposure (CP:R p.181):</b> without proper equipment for the environment, take [[/r 1d6]] damage directly to HP at the end of each day of exposure. While exposed, the character can't heal naturally, even if Stabilized.</p>";
var POISON = `treat them as exposed to a ${LINK.vialOfPoison}: DV13 Resist Torture/Drugs Check, or take [[/r 2d6]] damage directly to HP (armor doesn't apply)`;
var FILTERS = `${LINK.nasalFilters}, an ${LINK.antiSmogMask} or a similar device`;
var EXPOSURE_BRIEF = "<p><b>Exposure:</b> [[/r 1d6]] direct to HP per day unprotected; no natural healing.</p>";
var ACID = `For each full minute in the rain without protection, ablate all worn armor by 1 SP. An ${LINK.umbrella}, ${LINK.tacticalUmbrella} or ${LINK.waterproofLining} negates this.`;
var ARMOR_INCREASE = (n) => `<p>Any existing armor penalty to REF, DEX and MOVE increases by ${n}: drop <b>Armor Penalty Increase +${n}</b> on characters wearing armor with a penalty.</p>`;
var REMOVE = "<p><i>Remove: click its icon in the Token HUD, or delete it from the Critical Injuries list.</i></p>";
var penaltyBrief = (n) => `<b>${n} REF/DEX checks</b>`;
var penaltyText = (n) => `<p><b>${n} to all REF and DEX Skill Checks</b> (applied automatically, including attacks with REF/DEX weapon skills).</p>`;
var CONDITIONS = Object.freeze([
  {
    key: "light-rain",
    name: "Light Rain/Sleet",
    icon: "light-rain",
    penalty: -1,
    chat: `<p>Slick surfaces.</p>`,
    text: "<p>Slick surfaces; visibility isn't reduced.</p>"
  },
  {
    key: "heavy-rain",
    name: "Heavy Rain/Sleet",
    icon: "heavy-rain",
    penalty: -2,
    chat: `<p>Slick surfaces; reduced visibility.</p>`,
    text: "<p>Slick surfaces and reduced visibility.</p>"
  },
  {
    key: "acid-rain",
    name: "Acid Rain",
    icon: "acid-rain",
    penalty: 0,
    chat: `<p>Unprotected: all worn armor ablates 1 SP per full minute.</p>`,
    text: `<p>${ACID}</p>`
  },
  {
    key: "blood-rain",
    name: "Blood Rain",
    icon: "blood-rain",
    penalty: -1,
    chat: `<p>Once per storm: %TABLE:bloodRain%</p><p><b>1-3:</b> as Acid Rain. <b>4-6:</b> biotoxin each minute: DV15 Resist Torture/Drugs or [[/r 3d6]] direct to HP.</p>`,
    text: `<p>Roll once for this storm: %TABLE:bloodRain%</p><ul><li><b>1-3:</b> acts like Acid Rain (and smells worse). ${ACID}</li><li><b>4-6:</b> once per minute, anyone exposed without protection is treated as dosed with a ${LINK.vialOfBiotoxin}: DV15 Resist Torture/Drugs Check, or take [[/r 3d6]] damage directly to HP (armor doesn't apply). An umbrella or ${LINK.waterproofLining} gives +2 to that Check.</li></ul>`,
    checks: ["biotoxin"]
  },
  {
    key: "ash-storm",
    name: "Ash Storm",
    icon: "ash-storm",
    penalty: -2,
    chat: `<p>After 1 min unfiltered: DV13 Resist Torture/Drugs or [[/r 2d6]] direct to HP, plus ${LINK.foreignObject} (no Bonus Damage; untreatable until out of the storm).</p>`,
    text: `<p>After more than one minute in the storm without ${FILTERS}, ${POISON}. They also suffer the ${LINK.foreignObject} Critical Injury, without its Bonus Damage. It can't be treated until they're out of the storm.</p>`,
    checks: ["poison-ash"]
  },
  {
    key: "dust-storm",
    name: "Dust Storm",
    icon: "dust-storm",
    penalty: -2,
    chat: `<p>After 5 min unfiltered: ${LINK.foreignObject} (no Bonus Damage; untreatable until out of the storm).</p>`,
    text: `<p>After more than five minutes in the storm without ${FILTERS}, apply the ${LINK.foreignObject} Critical Injury, without its Bonus Damage. It can't be treated until they're out of the storm.</p>`
  },
  {
    key: "inversion-smog",
    name: "Inversion Smog",
    icon: "inversion-smog",
    penalty: -4,
    chat: `<p>After 1 min unfiltered: DV13 Resist Torture/Drugs or [[/r 2d6]] direct to HP.</p>`,
    text: `<p>After more than one minute in the smog without ${FILTERS}, ${POISON}.</p>`,
    checks: ["poison-smog"]
  },
  {
    key: "deadly-thunderstorm",
    name: "Deadly Thunderstorm",
    icon: "thunderstorm",
    penalty: -2,
    chat: `<p>Every 10 min: %TABLE:lightning%</p><p><b>4-6:</b> hits the tallest structure, else the tallest character or one holding a two-handed metal weapon (and anyone touching them): [[/r 6d6]] to the body + ${LINK.flashbang} (DV15 or ${LINK.damagedEye} & ${LINK.damagedEar}, 1 min).</p>`,
    text: `<p>Once per ten-minute period: %TABLE:lightning%</p><ul><li><b>1-3:</b> the lightning strikes far away.</li><li><b>4-6:</b> it strikes the tallest nearby structure or natural feature. If there's none, it strikes the tallest character or a character holding a two-handed metal weapon (and anyone they're touching): [[/r 6d6]] damage to the body, and the strike counts as a ${LINK.flashbang} centred on them (DV15 Resist Torture/Drugs or ${LINK.damagedEye} and ${LINK.damagedEar} for 1 minute).</li></ul>`,
    checks: ["flashbang"],
    rolls: ["lightning"]
  },
  {
    key: "radioactive-windstorm",
    name: "Radioactive Windstorm",
    icon: "radiation",
    penalty: 0,
    chat: `<p>Bursts last [[/r 1d6]] Rounds. Unprotected: high radiation, treated as <b>On Fire (Mild)</b> each Turn (2 direct HP, can't extinguish in the burst); <b>On Fire (Deadly)</b> in extreme heat. Apply from the Token HUD.</p>`,
    text: `<p>Bursts begin at the GM's discretion and last [[/r 1d6]] Rounds. Anyone without a ${LINK.radiationSuit} or similar is exposed to <b>high level radiation</b> (CP:R p.181).</p><p>Every Turn in the burst they're treated as <b>On Fire (Mild)</b> (CP:R p.180): 2 damage directly to HP at the end of their Turn; armor isn't ablated. They can't use an Action to put themselves out while they remain in the burst. In an extremely hot zone, use <b>On Fire (Deadly)</b> (6 damage) instead. Apply it from the Token HUD (Pneuma Combat Tools).</p>`
  },
  {
    key: "cold-snap",
    name: "Cold Snap",
    icon: "cold-snap",
    penalty: -2,
    chat: `<p>Below freezing; black ice.</p>${EXPOSURE_BRIEF}`,
    text: `<p>Below freezing (overrides the rolled temperature); black ice everywhere. ${LINK.coldLining} counts as proper equipment.</p>${EXPOSURE}`
  },
  {
    key: "heat-wave",
    name: "Heat Wave",
    icon: "heat-wave",
    penalty: 0,
    chat: `<p>Armor penalties +2: <b>Armor Penalty Increase +2</b>.</p>${EXPOSURE_BRIEF}`,
    text: `<p>Low 100s to 110s \xB0F (overrides the rolled temperature). ${LINK.hotLining} counts as proper equipment.</p>${ARMOR_INCREASE(2)}${EXPOSURE}`
  },
  {
    key: "hot",
    name: "Hot Temperature",
    icon: "hot",
    penalty: 0,
    chat: `<p>Armor penalties +1: <b>Armor Penalty Increase +1</b>.</p>${EXPOSURE_BRIEF}`,
    text: `<p>Uncomfortably hot. ${LINK.hotLining} counts as proper equipment.</p>${ARMOR_INCREASE(1)}${EXPOSURE}`
  },
  {
    key: "cold",
    name: "Cold Temperature",
    icon: "cold",
    penalty: 0,
    chat: `<p>Most of the day outside or unheated:</p>${EXPOSURE_BRIEF}`,
    text: `<p>Reminder: anyone spending most of the day outside, or inside without heating, without proper protective gear suffers Exposure. ${LINK.coldLining} counts as proper equipment.</p>${EXPOSURE}`
  },
  {
    key: "flooding",
    name: "Flooding",
    icon: "flooding",
    penalty: 0,
    chat: `<p>Street-level water; basements and tunnels fill. Deep water: other movement.</p>`,
    text: '<p>Reminder: a few inches of water at street level; basements and tunnels can fill. Wading through deep water uses the "other form of movement" rules (CP:R p.169).</p>'
  },
  {
    key: "blackout",
    name: "Blackout",
    icon: "blackout",
    penalty: 0,
    chat: `<p>No power without a generator; no Agent calls or Data Pool. Area: [[/r 1d10]] blocks.</p>`,
    text: "<p>Reminder: no power in buildings without a generator, and Agents can't make calls or reach the Data Pool. Random outage area: [[/r 1d10]] blocks or zones, centred on the crew.</p>"
  },
  // ---- Armor penalty support. CPR v0.92.4 already subtracts an equipped armor's penalty from REF/DEX stat, skill and
  //      attack rolls (roll-time modifier "Armor Penalty (REF)"), but never from MOVE (walk/run use the raw stat).
  {
    key: "armor-move-1",
    name: "Armor Penalty: MOVE -1",
    icon: "armor-move",
    penalty: 0,
    stats: { move: -1 },
    armor: true,
    text: "<p>MOVE \u22121 for armor with a \u22121 penalty. Cyberpunk RED already applies the REF and DEX part of the penalty to rolls; it never lowers MOVE, so this item adds that part.</p>"
  },
  {
    key: "armor-move-2",
    name: "Armor Penalty: MOVE -2",
    icon: "armor-move",
    penalty: 0,
    stats: { move: -2 },
    armor: true,
    text: "<p>MOVE \u22122 for armor with a \u22122 penalty (Medium or Heavy Armorjack). Cyberpunk RED already applies the REF and DEX part of the penalty to rolls; it never lowers MOVE, so this item adds that part.</p>"
  },
  {
    key: "armor-move-4",
    name: "Armor Penalty: MOVE -4",
    icon: "armor-move",
    penalty: 0,
    stats: { move: -4 },
    armor: true,
    text: "<p>MOVE \u22124 for armor with a \u22124 penalty (Flak, Metalgear). Cyberpunk RED already applies the REF and DEX part of the penalty to rolls; it never lowers MOVE, so this item adds that part.</p>"
  },
  {
    key: "armor-increase-1",
    name: "Armor Penalty Increase +1",
    icon: "armor-heat",
    penalty: 0,
    stats: { ref: -1, dex: -1, move: -1 },
    armor: true,
    text: `<p>Hot Temperature: an existing armor penalty to REF, DEX and MOVE increases by 1 (REF, DEX and MOVE \u22121). Only for characters wearing armor with a penalty. ${LINK.hotLining} cancels it.</p>`
  },
  {
    key: "armor-increase-2",
    name: "Armor Penalty Increase +2",
    icon: "armor-heat",
    penalty: 0,
    stats: { ref: -2, dex: -2, move: -2 },
    armor: true,
    text: `<p>Heat Wave: an existing armor penalty to REF, DEX and MOVE increases by 2 (REF, DEX and MOVE \u22122). Only for characters wearing armor with a penalty. ${LINK.hotLining} reduces it by 1: use <b>Armor Penalty Increase +1</b> instead.</p>`
  }
]);
var DAMAGE = Object.freeze({
  "biotoxin": { formula: "3d6", mode: "direct", label: "biotoxin damage", source: "Blood Rain (biotoxin)" },
  "poison-ash": { formula: "2d6", mode: "direct", label: "poison damage", source: "Ash Storm (poison)" },
  "poison-smog": { formula: "2d6", mode: "direct", label: "poison damage", source: "Inversion Smog (poison)" },
  "lightning": { formula: "6d6", mode: "body", label: "lightning damage", source: "Lightning strike" }
});
var CHECKS = Object.freeze({
  "biotoxin": {
    skill: "Resist Torture/Drugs",
    dv: 15,
    source: "Blood Rain (biotoxin)",
    damage: "biotoxin",
    fail: "take 3d6 damage directly to HP (armor doesn't apply)",
    note: ""
  },
  "poison-ash": {
    skill: "Resist Torture/Drugs",
    dv: 13,
    source: "Ash Storm (poison)",
    damage: "poison-ash",
    fail: "take 2d6 damage directly to HP (armor doesn't apply)",
    note: ""
  },
  "poison-smog": {
    skill: "Resist Torture/Drugs",
    dv: 13,
    source: "Inversion Smog (poison)",
    damage: "poison-smog",
    fail: "take 2d6 damage directly to HP (armor doesn't apply)",
    note: ""
  },
  "flashbang": {
    skill: "Resist Torture/Drugs",
    dv: 15,
    source: "Lightning strike (flashbang)",
    injuries: ["damagedEye", "damagedEar"],
    fail: "suffer the Damaged Eye and Damaged Ear Critical Injuries for 1 minute",
    note: ""
  }
});
function requestButtonHtml(checkId) {
  const c = CHECKS[checkId];
  if (!c) return "";
  return `<button type="button" class="ncw-btn ncw-request-check" data-ncw-request="${checkId}">${icon("fa-dice-d10")} Request DV${c.dv} ${c.skill}</button>`;
}
var chatButtons = (c) => {
  const buttons = [...(c.checks ?? []).map(requestButtonHtml), ...(c.rolls ?? []).map(damageRollButtonHtml)];
  return buttons.length ? `<div class="ncw-checks">${buttons.join("")}</div>` : "";
};
var checkSucceeds = (total, dv) => Number(total) > Number(dv);
var INJURY_NAMES = Object.freeze({ damagedEye: "Damaged Eye", damagedEar: "Damaged Ear" });
function newCheckCard(checkId) {
  const c = CHECKS[checkId];
  if (!c) return null;
  return { v: 1, checkId, damageId: c.damage ?? null, rows: [] };
}
function newDamageCard(damageId, damage, name = "") {
  if (!DAMAGE[damageId]) return null;
  return { v: 1, checkId: null, damageId, rows: [{ id: "r0", actorUuid: "", name: name || DAMAGE[damageId].source, total: null, ok: false, damage, applied: [], injuries: null }] };
}
var clone = (s) => JSON.parse(JSON.stringify(s));
var nextId = (rows) => `r${rows.reduce((m, r) => Math.max(m, Number(String(r.id).slice(1)) || 0), -1) + 1}`;
function cardWithRoll(state, { actorUuid, name, total, detail = "" }) {
  const s = clone(state);
  const c = CHECKS[s.checkId];
  if (!c) return s;
  const row = { id: nextId(s.rows), actorUuid, name, total: Number(total), detail, ok: checkSucceeds(total, c.dv), damage: null, applied: [], injuries: null };
  const i = s.rows.findIndex((r) => r.actorUuid && r.actorUuid === actorUuid && !r.applied.length && !r.injuries);
  if (i >= 0) {
    row.id = s.rows[i].id;
    s.rows[i] = row;
  } else s.rows.push(row);
  return s;
}
function cardWithDamage(state, rowId, damage) {
  const s = clone(state);
  const row = s.rows.find((r) => r.id === rowId);
  if (row && !row.damage) row.damage = damage;
  return s;
}
function cardWithApplication(state, rowId, application) {
  const s = clone(state);
  const row = s.rows.find((r) => r.id === rowId);
  if (row) row.applied.push({ id: `a${row.applied.length}`, undone: false, ...application });
  return s;
}
function cardWithUndo(state, rowId, applicationId) {
  const s = clone(state);
  const a = s.rows.find((r) => r.id === rowId)?.applied.find((x) => x.id === applicationId);
  if (a) a.undone = true;
  return s;
}
function cardWithInjuries(state, rowId, injuries) {
  const s = clone(state);
  const row = s.rows.find((r) => r.id === rowId);
  if (row) row.injuries = { undone: false, ...injuries };
  return s;
}
function cardWithInjuriesUndone(state, rowId) {
  const s = clone(state);
  const row = s.rows.find((r) => r.id === rowId);
  if (row?.injuries) row.injuries.undone = true;
  return s;
}
var btn = (action, label2, faIcon, data = {}, gm = true) => `<button type="button" class="ncw-btn${gm ? " ncw-gm" : ""}" data-ncw-card="${action}"${Object.entries(data).map(([k, v]) => ` data-${k}="${escapeHtml(v)}"`).join("")}>${icon(faIcon)} ${escapeHtml(label2)}</button>`;
function cardHtml(state) {
  const c = state.checkId ? CHECKS[state.checkId] : null;
  const d = state.damageId ? DAMAGE[state.damageId] : null;
  const how = d ? d.mode === "direct" ? "directly to HP (armor doesn't apply)" : "to the body (armor applies; armor ablates by 1)" : "";
  let html = `<div class="ncw-card"><h3>${escapeHtml(c ? c.source : d?.source ?? "")}</h3>`;
  if (c) {
    html += `<p><b>DV${c.dv} ${c.skill} Check</b> (beat the DV)</p><p>On a failure: ${c.fail}.</p>${c.note ? `<p><i>${c.note}</i></p>` : ""}`;
    html += btn("roll", `Roll ${c.skill}`, "fa-dice-d10", {}, false);
  }
  for (const r of state.rows) {
    html += `<div class="ncw-card-row" data-row="${escapeHtml(r.id)}">`;
    if (c) {
      html += `<p class="ncw-row-head"><b>${escapeHtml(r.name)}</b>: ${Number(r.total)} vs DV${c.dv}${r.detail ? ` <span class="ncw-detail">(${escapeHtml(r.detail)})</span>` : ""}: ` + (r.ok ? '<b class="ncw-ok">Success</b>' : '<b class="ncw-fail">Failure</b>') + "</p>";
    } else if (r.name) {
      html += `<p class="ncw-row-head"><b>${escapeHtml(r.name)}</b></p>`;
    }
    if (!r.ok && d && !r.damage)
      html += btn("damage", `Roll ${d.formula} ${d.label}`, "fa-bolt", { row: r.id });
    if (r.damage) {
      html += `<p class="ncw-damage-line"><b>${Number(r.damage.total)}</b> ${escapeHtml(d?.label ?? "damage")} ${how}${r.damage.dice?.length ? ` <span class="ncw-detail">(${r.damage.formula}: ${r.damage.dice.join(", ")})</span>` : ""}</p>`;
      html += '<div class="ncw-apply-row">' + (r.actorUuid ? btn("apply", `Apply to ${r.name}`, "fa-bolt", { row: r.id, target: r.actorUuid }) : "") + btn("apply", "Apply to selected", "fa-bolt", { row: r.id, target: "selected" }) + "</div>";
      for (const a of r.applied) {
        html += `<p class="ncw-applied${a.undone ? " ncw-undone" : ""}">${escapeHtml(a.name)}: HP ${a.before} \u2192 ${a.after}${a.ablated ? ", body armor ablated by 1" : ""}` + (a.undone ? " <i>(undone)</i>" : ` ${btn("undo", "Undo", "fa-undo", { row: r.id, app: a.id })}`) + "</p>";
      }
    }
    if (!r.ok && c?.injuries && !r.injuries && r.actorUuid)
      html += btn("injuries", `Apply ${c.injuries.map((k) => INJURY_NAMES[k]).join(" + ")}`, "fa-bolt", { row: r.id });
    if (r.injuries) {
      html += `<p class="ncw-applied${r.injuries.undone ? " ncw-undone" : ""}">${escapeHtml(r.name)}: ${r.injuries.names?.length ? escapeHtml(r.injuries.names.join(", ")) + " added" : "already had them"}` + (r.injuries.undone ? " <i>(undone)</i>" : r.injuries.itemIds?.length ? ` ${btn("undo-injuries", "Undo", "fa-undo", { row: r.id })}` : "") + "</p>";
    }
    html += "</div>";
  }
  return html + "</div>";
}
var statusId = (key) => `${STATUS_PREFIX}${key}`;
var itemId = (key) => stableId(`item:${key}`);
var effectId = (key) => stableId(`effect:${key}`);
var conditionByKey = (key) => CONDITIONS.find((c) => c.key === key) ?? null;
var conditionByStatus = (id2) => CONDITIONS.find((c) => statusId(c.key) === id2) ?? null;
var conditionByItemId = (id2) => CONDITIONS.find((c) => itemId(c.key) === id2) ?? null;
var itemName = (c) => c.name;
var LEGACY_PREFIX = "Night City: ";
var itemUuid = (key) => `Compendium.${MODULE_ID}.${ITEM_PACK}.Item.${itemId(key)}`;
function buildChanges(c) {
  const changes = [];
  const cats = {};
  const situational = {};
  const add = (key, value, cat) => {
    cats[changes.length] = cat;
    situational[changes.length] = { isSituational: false, onByDefault: false };
    changes.push({ key, mode: 2, value: String(value), priority: null });
  };
  if (c.penalty)
    for (const skill of REF_DEX_SKILLS) add(`bonuses.${cprSlugify(skill)}`, c.penalty, "skill");
  for (const [stat, value] of Object.entries(c.stats ?? {})) add(`system.stats.${stat}.value`, value, "stat");
  return { changes, flags: { [SYSTEM_ID]: { changes: { cats, situational } } } };
}
function conditionText(c, chat) {
  return (chat && c.chat ? c.chat : c.text).replace(/%TABLE:(\w+)%/g, (_m, key) => chat ? tableButtonHtml(key) : `draw on the @UUID[${tableUuid(key)}]{${TABLE_NAMES[key]}} table (1d6)`);
}
function description(c) {
  return (c.penalty ? penaltyText(c.penalty) : "") + conditionText(c, false) + REMOVE;
}
var stats = () => ({ coreVersion: CORE_VERSION, systemId: SYSTEM_ID, systemVersion: SYSTEM_VERSION, createdTime: null, modifiedTime: null, lastModifiedBy: null, compendiumSource: null, duplicateSource: null });
function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${stable(value[k])}`).join(",")}}`;
  return JSON.stringify(value);
}
var contentHash = (doc) => stableId(`hash:${stable(doc)}`);
var withHash = (doc) => {
  doc.flags[MODULE_ID] = { ...doc.flags[MODULE_ID] ?? {}, hash: contentHash(doc) };
  return doc;
};
function itemData(c, { withKeys = false } = {}) {
  const id2 = itemId(c.key);
  const eid = effectId(c.key);
  const img = `${ICON_PATH}/${c.icon}.svg`;
  const { changes, flags } = buildChanges(c);
  const effect = {
    _id: eid,
    name: itemName(c),
    img,
    changes,
    flags,
    statuses: [statusId(c.key)],
    disabled: false,
    transfer: true,
    type: "base",
    system: {},
    description: "",
    origin: null,
    tint: "#ffffff",
    sort: 0,
    duration: { combat: null, rounds: null, seconds: null, startRound: null, startTime: null, startTurn: null, turns: null },
    _stats: stats()
  };
  const item = withHash({
    _id: id2,
    name: itemName(c),
    type: "criticalInjury",
    img,
    effects: [effect],
    folder: null,
    sort: 0,
    ownership: { default: 0 },
    flags: { [SYSTEM_ID]: { _migration: { current: 33, previous: "24" } }, [MODULE_ID]: { condition: c.key } },
    system: {
      deathSaveIncrease: false,
      description: { value: description(c) },
      favorite: false,
      location: "body",
      quickFix: { dvFirstAid: 0, dvParamedic: 0, type: "notApplicable" },
      revealed: true,
      source: { book: c.armor ? "Core" : "NCW", page: c.armor ? 350 : 4 },
      treatment: { dvParamedic: 0, dvSurgery: 0, type: "quickFix" },
      usage: "toggled"
    },
    _stats: stats()
  });
  if (withKeys) {
    item._key = `!items!${id2}`;
    effect._key = `!items.effects!${id2}.${eid}`;
  }
  return item;
}
function tableData({ withKeys = false } = {}) {
  const table = (key, img, desc, results) => {
    const id2 = TABLE_IDS[key];
    const doc = withHash({
      _id: id2,
      name: TABLE_NAMES[key],
      img,
      description: desc,
      formula: "1d6",
      replacement: true,
      displayRoll: true,
      folder: null,
      sort: 0,
      ownership: { default: 0 },
      flags: { [MODULE_ID]: { table: key } },
      _stats: stats(),
      results: results.map(([range, text], i) => {
        const rid = stableId(`result:${key}:${i}`);
        return { _id: rid, type: "text", text, img: "icons/svg/d6-grey.svg", weight: range[1] - range[0] + 1, range, drawn: false, documentId: null, documentCollection: "", flags: {}, _stats: stats() };
      })
    });
    if (withKeys) {
      doc._key = `!tables!${id2}`;
      for (const r of doc.results) r._key = `!tables.results!${id2}.${r._id}`;
    }
    return doc;
  };
  return [
    table("bloodRain", `${ICON_PATH}/blood-rain.svg`, "Roll once per Blood Rain storm (Night City Weather p.4).", [
      [[1, 3], "<p><b>Acid-like.</b> Unprotected: all worn armor ablates 1 SP per full minute.</p>"],
      [[4, 6], `<p><b>Toxic.</b> ${LINK.vialOfBiotoxin} each minute: DV15 Resist Torture/Drugs or 3d6 direct to HP.</p>${requestButtonHtml("biotoxin")}`]
    ]),
    table("lightning", `${ICON_PATH}/thunderstorm.svg`, "Roll once per ten-minute period of a Deadly Thunderstorm (Night City Weather p.5).", [
      [[1, 3], "<p><b>Far away.</b> No effect.</p>"],
      [[4, 6], `<p><b>Close strike.</b> Tallest structure, else the tallest character or one holding a two-handed metal weapon (and anyone touching them): 6d6 to the body + ${LINK.flashbang} (DV15 or ${LINK.damagedEye} & ${LINK.damagedEar}, 1 min).</p>${damageRollButtonHtml("lightning")}${requestButtonHtml("flashbang")}`]
    ])
  ];
}
function reminderHtml(c, suffix = "") {
  const link = `@UUID[${itemUuid(c.key)}]{${itemName(c)}}`;
  return `<div class="ncw-rem"><h4>${escapeHtml(c.name)}${suffix}</h4><p class="ncw-rem-line">${link}${c.penalty ? ` \xB7 ${penaltyBrief(c.penalty)}` : ""}</p>${conditionText(c, true)}${chatButtons(c)}</div>`;
}
function promptHtml(c, actorName) {
  return reminderHtml(c, ` <span class="ncw-rem-who">${escapeHtml(actorName)}</span>`);
}
var WEATHER_TO_CONDITION = Object.freeze({
  "light rain": "light-rain",
  "light rain/sleet": "light-rain",
  "heavy rain": "heavy-rain",
  "heavy rain/sleet": "heavy-rain",
  "acid rain": "acid-rain",
  "blood rain": "blood-rain",
  "ash storm": "ash-storm",
  "dust storm": "dust-storm",
  "inversion smog": "inversion-smog",
  "deadly thunderstorm": "deadly-thunderstorm",
  "radioactive windstorm": "radioactive-windstorm",
  "cold snap": "cold-snap",
  "heat wave": "heat-wave",
  "flooding": "flooding",
  "blackout": "blackout"
});
var conditionKeyForWeather = (condition) => WEATHER_TO_CONDITION[String(condition ?? "").toLowerCase()] ?? null;
function weatherPromptKeys(nightCity, ongoing = [], { includeCondition = true } = {}) {
  const keys = [];
  const add = (k) => {
    if (k && !keys.includes(k)) keys.push(k);
  };
  if (includeCondition) add(conditionKeyForWeather(nightCity?.condition));
  const band = String(nightCity?.temperature ?? "").toLowerCase();
  if (band === "hot" && !keys.includes("heat-wave")) add("hot");
  if (band === "cold" && !keys.includes("cold-snap")) add("cold");
  for (const c of ongoing) add(conditionKeyForWeather(c));
  return keys;
}
function weatherPromptHtml(keys, { ongoing = [], pendingNote = "" } = {}) {
  const ongoingKeys = new Set(ongoing.map(conditionKeyForWeather).filter(Boolean));
  const parts = keys.map(conditionByKey).filter(Boolean).map((c) => {
    const tag = ongoingKeys.has(c.key) ? " <i>(ongoing)</i>" : "";
    return reminderHtml(c, tag);
  });
  if (pendingNote)
    parts.unshift(`<p class="ncw-pending"><i class="fas fa-eye-slash"></i> ${pendingNote}</p>`);
  return parts.length ? `<div class="ncw-reminders">${parts.join("")}</div>` : "";
}

// src/weather/nightCityRules.mjs
var SEASONS = Object.freeze({
  winter: { temperature: [["Cold", 2, 35], ["Cold", 4, 40], ["Cold", 4, 40], ["Cool", 10, 50], ["Cool", 10, 50], ["Cool", 15, 60]], condition: ["Clear", "Light Rain/Sleet", "Overcast", "Overcast", "Heavy Rain/Sleet", "Strange"] },
  spring: { temperature: [["Cold", 4, 40], ["Cool", 10, 50], ["Cool", 10, 50], ["Cool", 10, 50], ["Warm", 15, 60], ["Warm", 21, 70]], condition: ["Clear", "Light Rain", "Overcast", "Light Rain", "Heavy Rain", "Strange"] },
  summer: { temperature: [["Warm", 15, 60], ["Warm", 21, 70], ["Warm", 21, 70], ["Hot", 27, 80], ["Hot", 27, 80], ["Hot", 32, 90]], condition: ["Light Rain", "Clear", "Overcast", "Overcast", "Clear", "Strange"] },
  autumn: { temperature: [["Cool", 4, 40], ["Warm", 15, 60], ["Warm", 15, 60], ["Warm", 15, 60], ["Warm", 21, 70], ["Hot", 27, 80]], condition: ["Light Rain/Sleet", "Clear", "Overcast", "Overcast", "Clear", "Strange"] }
});
var STRANGE = Object.freeze(["Radioactive Windstorm", "Ash Storm", "Flooding", "Blood Rain", "Acid Rain", "Deadly Thunderstorm", "Inversion Smog", "Temperature Extreme", "Dust Storm", "Blackout"]);
var DURATION_UNIT = Object.freeze(["minutes", "minutes", "days", "hours", "hours", "minutes", "days", "days", "minutes", "days"]);
var DURATION_LABELS = Object.freeze(["1d6 x 10 Minutes", "1d6 x 10 Minutes", "1d6 Days", "1d6 Hours", "1d6 Hours", "1d6 x 10 Minutes", "1d6 Days", "1d6 Days", "1d6 x 10 Minutes", "1d6 Days"]);
var SEASON_BY_SW_INDEX = Object.freeze(["spring", "summer", "autumn", "winter"]);
function seasonForMonth(monthZeroBased) {
  if (!Number.isInteger(monthZeroBased) || monthZeroBased < 0 || monthZeroBased > 11) throw new RangeError("Expected 0-based month 0..11");
  const m = monthZeroBased + 1;
  return [12, 1, 2].includes(m) ? "winter" : [3, 4, 5].includes(m) ? "spring" : [6, 7, 8].includes(m) ? "summer" : "autumn";
}
function die(sides, rng = Math.random) {
  const value = rng();
  if (!Number.isFinite(value) || value < 0 || value >= 1) throw new RangeError("Random source must return [0,1)");
  return Math.floor(value * sides) + 1;
}
function dateKey({ year, month, day }) {
  return `${year}:${month}:${day}`;
}
var inRange = (value, max) => Number.isInteger(value) && value >= 1 && value <= max;
function buildNightCityResult(date, season, rolls) {
  const { year, month, day } = date ?? {};
  if (![year, month, day].every(Number.isInteger)) throw new TypeError("Calendar date must contain integer year/month/day");
  const table = SEASONS[season];
  if (!table) throw new RangeError(`Unknown season: ${season}`);
  if (!inRange(rolls?.temperature, 6) || !inRange(rolls?.condition, 6)) throw new RangeError("Temperature and condition rolls must be 1..6");
  const [temperature, celsius, fahrenheit] = table.temperature[rolls.temperature - 1];
  let condition = table.condition[rolls.condition - 1];
  let strange = null;
  if (condition === "Strange") {
    if (!inRange(rolls.strange, 10) || !inRange(rolls.durationTable, 10) || !inRange(rolls.duration, 6)) throw new RangeError("Strange Weather requires 1d10 condition, 1d10 duration column and 1d6 amount");
    const unit = DURATION_UNIT[rolls.durationTable - 1];
    condition = rolls.strange === 8 ? ["Cold", "Cool"].includes(temperature) ? "Cold Snap" : "Heat Wave" : STRANGE[rolls.strange - 1];
    strange = {
      roll: rolls.strange,
      durationTableRoll: rolls.durationTable,
      durationRoll: rolls.duration,
      amount: unit === "minutes" ? rolls.duration * 10 : rolls.duration,
      unit
    };
  }
  return {
    key: dateKey({ year, month, day }),
    date: { year, month, day },
    season,
    temperature,
    celsius,
    fahrenheit,
    condition,
    strange,
    rolls: { temperature: rolls.temperature, condition: rolls.condition }
  };
}
function generateNightCityWeather(date, rng = Math.random, seasonOverride = null) {
  const { year, month, day } = date ?? {};
  if (![year, month, day].every(Number.isInteger)) throw new TypeError("Calendar date must contain integer year/month/day");
  const season = seasonOverride ?? seasonForMonth(month);
  const rolls = { temperature: die(6, rng), condition: die(6, rng) };
  if (SEASONS[season].condition[rolls.condition - 1] === "Strange") {
    rolls.strange = die(10, rng);
    rolls.durationTable = die(10, rng);
    rolls.duration = die(6, rng);
  }
  return buildNightCityResult({ year, month, day }, season, rolls);
}
function strangeInterval(strange) {
  if (!strange) return null;
  if (strange.unit === "days") return { day: strange.amount };
  if (strange.unit === "hours") return { hour: strange.amount };
  return { minute: strange.amount };
}
function describeDuration(strange) {
  if (!strange) return "";
  const unit = strange.amount === 1 ? strange.unit.replace(/s$/, "") : strange.unit;
  return `${strange.amount} ${unit}`;
}

// src/weather/weatherGeneration.ts
function nightCitySeason(season) {
  return season == null ? null : SEASON_BY_SW_INDEX[season] ?? null;
}
var escapeHtml2 = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
var GenerateWeather = class _GenerateWeather {
  /**
   * Roll new Night City weather for a date.
   * @param season the original Simple Weather season selection, or null to use the calendar month
   */
  static generateWeather = function(season, today) {
    if (!today)
      throw new Error("Night City Weather requires a Simple Calendar date");
    const result = generateNightCityWeather({ year: today.year, month: today.month, day: today.day }, Math.random, nightCitySeason(season));
    log(false, "Generated Night City weather", result);
    return _GenerateWeather.fromResult(today, season, result);
  };
  /** Manual selection: explicit die faces; the final 1d6 duration amount is rolled here (never shown in the UI). */
  static createManual = function(today, seasonKey, faces) {
    const rolls = { ...faces, duration: Math.floor(Math.random() * 6) + 1 };
    const result = buildNightCityResult({ year: today.year, month: today.month, day: today.day }, seasonKey, rolls);
    result.manual = true;
    return _GenerateWeather.fromResult(today, null, result);
  };
  static fromResult = function(date, season, result) {
    const data = new WeatherData(date, season, null, null, null, result.fahrenheit);
    data.nightCity = result;
    return data;
  };
  /**
   * Outputs the weather to the chat window, following the original Simple Weather settings
   * (date header, public vs. GM-only whisper). Celsius-first.
   * @param weatherData the weather to output
   * @param ongoing other strange events still active (condition + remaining description)
   */
  static outputWeatherToChat = async function(weatherData, ongoing = [], { begins = false, pendingNote = "" } = {}) {
    if (!weatherData || !game.user?.isGM)
      return;
    const strange = weatherData.nightCity?.strange;
    const pending = !!strange && strange.announced === false && !begins;
    const description2 = pending ? "Strange Weather" : weatherData.getDescription();
    let chatOut = "<b>" + escapeHtml2(weatherData.getTemperature(ModuleSettings.get("useCelsius" /* useCelsius */) !== false)) + "</b> - " + escapeHtml2(description2);
    if (strange && !pending)
      chatOut += begins ? `<br>Strange Weather begins: ${escapeHtml2(weatherData.nightCity?.condition)}, lasts ${escapeHtml2(describeDuration(strange))}` : `<br>Strange Weather, lasts ${escapeHtml2(describeDuration(strange))}`;
    const others = ongoing.filter((e) => e.condition !== weatherData.nightCity?.condition || !strange);
    if (others.length)
      chatOut += `<br>Ongoing: ${others.map((e) => escapeHtml2(e.condition)).join(", ")}`;
    let dateOutput = "";
    if (ModuleSettings.get("outputDateToChat" /* outputDateToChat */) && weatherData.date?.display?.date) {
      dateOutput = `${localize("chat.dateHeader")} ${weatherData.date.display.date}:`;
    } else {
      dateOutput = `${localize("chat.header")}:`;
    }
    await ChatMessage.create({
      speaker: {
        alias: dateOutput
      },
      whisper: ModuleSettings.get("publicChat" /* publicChat */) ? void 0 : ChatMessage.getWhisperRecipients("GM")?.map((user) => user.id) || [],
      content: chatOut
    });
    if (game.system?.id === SYSTEM_ID) {
      const ongoingConditions = others.map((e) => e.condition);
      const keys = begins ? weatherPromptKeys({ condition: weatherData.nightCity?.condition }, []) : weatherPromptKeys(weatherData.nightCity, ongoingConditions, { includeCondition: !pending });
      const prompt = weatherPromptHtml(keys, { ongoing: begins ? [] : ongoingConditions, pendingNote: pending ? pendingNote : "" });
      if (prompt)
        await ChatMessage.create({
          speaker: { alias: "Night City Weather" },
          whisper: ChatMessage.getWhisperRecipients("GM")?.map((user) => user.id) || [],
          content: prompt
        });
    }
  };
};

// src/settings/SceneSettings.ts
var SceneSettings = class _SceneSettings {
  static _currentScene;
  static get currentScene() {
    return _SceneSettings._currentScene;
  }
  static set currentScene(scene) {
    _SceneSettings._currentScene = scene || game.scenes?.active || null;
  }
  static isSettingValueEmpty(setting) {
    return Object.keys(setting).length === 0 || setting === null || setting === void 0;
  }
  static get(setting, scene) {
    const sceneToUse = scene || _SceneSettings._currentScene;
    let value = sceneToUse?.getFlag(module_default.id, setting);
    if (value === void 0) {
      value = _SceneSettings.params.find((p) => p.settingID === setting)?.default;
      void _SceneSettings.set(setting, value);
    }
    return value;
  }
  static async set(setting, value, scene) {
    if (!isClientGM()) {
      return;
    }
    const sceneToUse = scene || _SceneSettings._currentScene;
    if (!sceneToUse) {
      throw new Error("Tried to save scene setting but no active scene");
    }
    await sceneToUse?.setFlag(module_default.id, setting, value);
  }
  static params = [
    {
      settingID: "swr-fxActive" /* fxActive */,
      default: true
    }
  ];
};

// src/utils/playlist.ts
var SOUND_PATH = `modules/${id}/sounds`;
var GEIGER_PATH = "assets/simple-weather-nc/geigercounter.mp3";
var defaultFiles = {
  ["None" /* None */]: "",
  ["Rain" /* Rain */]: `${SOUND_PATH}/rain.ogg`,
  // https://pixabay.com/sound-effects/calming-rain-257596/
  ["HeavyRain" /* HeavyRain */]: `${SOUND_PATH}/heavyRain.ogg`,
  // https://pixabay.com/sound-effects/rain-sounds-210646/
  ["RainThunder" /* RainThunder */]: `${SOUND_PATH}/rainThunder.ogg`,
  // https://pixabay.com/sound-effects/rain-weather-lightning-thunder-151314/
  ["Thunder" /* Thunder */]: `${SOUND_PATH}/thunder.ogg`,
  // https://pixabay.com/sound-effects/peals-of-thunder-191992/
  ["Hail" /* Hail */]: `${SOUND_PATH}/hail.ogg`,
  // https://pixabay.com/sound-effects/hail-74904/
  ["Snow" /* Snow */]: `${SOUND_PATH}/snow.ogg`,
  // https://pixabay.com/sound-effects/snow-on-umbrella-61498/
  ["Blizzard" /* Blizzard */]: `${SOUND_PATH}/blizzard.ogg`,
  // https://pixabay.com/sound-effects/wind-artic-cold-6195/
  ["Wind" /* Wind */]: `${SOUND_PATH}/wind.ogg`,
  // https://pixabay.com/sound-effects/wind-sound-301491/
  ["HeavyWind" /* HeavyWind */]: `${SOUND_PATH}/heavyWind.ogg`,
  // https://pixabay.com/sound-effects/wind-128967/
  ["Tornado" /* Tornado */]: `${SOUND_PATH}/tornado.ogg`,
  // https://pixabay.com/sound-effects/tornado-sound-better-quality-68141/
  ["WildFire" /* WildFire */]: `${SOUND_PATH}/wildfire.ogg`,
  // https://pixabay.com/sound-effects/search/wildfire/
  // supplied by the GM; kept OUTSIDE the module folder (a module update replaces that folder). Upload it once to
  //    Data/assets/simple-weather-nc/ with Foundry's file browser.
  ["Geiger" /* Geiger */]: GEIGER_PATH
};
var playlistName = "Simple Weather: NC Edition";
var DEFAULT_MASTER_VOLUME = 30;
var playlist;
function percentToVolume(percent) {
  const input = Math.max(0, Math.min(1, percent / 100));
  const helper = globalThis.foundry?.audio?.AudioHelper ?? globalThis.AudioHelper;
  return typeof helper?.inputToVolume === "function" ? helper.inputToVolume(input) : Math.pow(input, 1.5);
}
function trackPercent(levelPercent) {
  const raw = Number(ModuleSettings.get("soundVolume" /* soundVolume */));
  const master = Number.isFinite(raw) && raw >= 1 ? raw : DEFAULT_MASTER_VOLUME;
  return Math.max(0, Math.min(100, levelPercent * master / DEFAULT_MASTER_VOLUME));
}
var audioLocked = () => !!game.audio?.locked;
function audioUnlocked() {
  const audio = game.audio;
  if (!audio?.locked)
    return Promise.resolve();
  return Promise.resolve(audio.unlock).then(() => void 0);
}
var simultaneous = () => globalThis.CONST?.PLAYLIST_MODES?.SIMULTANEOUS ?? 2;
async function initSounds() {
  if (!isClientGM())
    return;
  await generatePlaylist();
  if (playlist) {
    await playlist.deleteEmbeddedDocuments("PlaylistSound", playlist.sounds.reduce((acc, s) => {
      if (s?.id) acc.push(s.id);
      return acc;
    }, []));
    const docs = Object.entries(defaultFiles).filter(([, path]) => !!path).map(([name, path]) => ({
      name,
      path,
      repeat: true,
      volume: percentToVolume(trackPercent(DEFAULT_MASTER_VOLUME)),
      fade: 0,
      // v0.3.6: no fade-in from 0, which could leave a track silent when playback started before audio unlocked
      channel: "environment"
    }));
    await playlist.createEmbeddedDocuments("PlaylistSound", docs, {});
  }
}
async function generatePlaylist() {
  if (!isClientGM())
    return;
  const ours = game.playlists?.filter?.((p) => !!p.getFlag(id, "playlist")) ?? [];
  for (const extra of ours.slice(1))
    await extra.delete();
  playlist = ours[0];
  if (!playlist) {
    playlist = await Playlist.create({
      name: playlistName,
      permission: {
        default: 0
      },
      flags: {},
      sounds: [],
      mode: simultaneous(),
      playing: false
    });
    await playlist?.setFlag(id, "playlist", true);
  } else if (playlist.name !== playlistName || playlist.mode !== simultaneous()) {
    await playlist.update({ name: playlistName, mode: simultaneous() });
  }
  playlist = playlist || void 0;
}
async function setSounds(levels) {
  if (!isClientGM())
    return;
  if (!playlist)
    await generatePlaylist();
  if (!playlist)
    return;
  const updates = [];
  const report2 = [];
  for (const sound of Array.from(playlist.sounds ?? [])) {
    const wanted = sound?.name in levels;
    const volume = wanted ? percentToVolume(trackPercent(levels[sound.name])) : sound.volume;
    const volumeChanged = wanted && Math.abs((sound.volume ?? 0) - volume) > 1e-6;
    if (wanted !== !!sound.playing || volumeChanged)
      updates.push({ _id: sound.id, playing: wanted, volume, fade: 0, ...wanted && !sound.playing ? { pausedTime: 0 } : {} });
    if (wanted)
      report2.push(`${sound.name} ${Math.round(levels[sound.name])}% -> volume ${volume.toFixed(3)}`);
  }
  console.log(`${id} | sounds:`, report2.length ? report2.join(", ") : "none");
  if (updates.length)
    await playlist.updateEmbeddedDocuments("PlaylistSound", updates);
  const anyPlaying = Object.keys(levels).length > 0;
  if (!!playlist.playing !== anyPlaying)
    await playlist.update({ playing: anyPlaying });
}
function soundReport() {
  const list = Array.from((playlist ?? game.playlists?.find((p) => !!p.getFlag(id, "playlist")))?.sounds ?? []);
  return list.map((s) => ({ name: s.name, playing: !!s.playing, volume: s.volume, path: s.path }));
}

// src/weather/nightCityFX.mjs
var OWN_PREFIX = "swnc_";
var LEGACY_PREFIX2 = "ncw-";
var T = (name, pct = 30) => [name, pct];
var SND = {
  none: [],
  rain: [T("Rain")],
  heavyRain: [T("HeavyRain")],
  snow: [T("Snow")],
  dust: [T("HeavyWind"), T("Snow", 20)],
  ash: [T("HeavyWind"), T("Snow", 20), T("WildFire", 20)],
  radiation: [T("HeavyWind"), T("Geiger", 20)],
  thunder: [T("Thunder"), T("Rain"), T("RainThunder")]
};
var heatShimmer = () => [{ type: "underwater", options: { belowTokens: true, soundFxEnabled: false, speed: 24, scale: 17 } }];
var shadow = { dropShadow: false, shadowOnly: false, shadowRotation: 315, shadowDistance: 70, shadowBlur: 2, shadowOpacity: 1 };
var lightRainSleetClouds = { type: "clouds", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: false, value: "#8A0303" }, scale: 5, direction: 90, speed: 0.5, lifetime: 4.3, density: 0.015, alpha: 0.4, ...shadow } };
var lightRainSleetRain = { type: "rain", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: false, value: "#8A0303" }, topDown: true, splash: true, scale: 1.1, direction: 85, speed: 0.5, lifetime: 4, density: 1.6, alpha: 1 } };
var bloodRain = (tint) => [
  { type: "rain", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: true, value: tint }, topDown: false, splash: true, scale: 2.1, direction: 85, speed: 0.5, lifetime: 4, density: 2.4, alpha: 1 } },
  { type: "clouds", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: true, value: tint }, scale: 2.5, direction: 90, speed: 0.5, lifetime: 1.9, density: 0.087, alpha: 1, ...shadow } }
];
var PRESETS = Object.freeze({
  "clear": { particles: [], filters: [], sounds: SND.none, core: "" },
  "overcast": {
    // Exported macro. Controlled by the "Overcast fog effect" world setting (default on, per GM's 0.2.7 testing).
    optional: true,
    particles: [],
    filters: [{ type: "fog", options: { belowTokens: true, soundFxEnabled: false, color: { apply: false, value: "#89fe05" }, dimensions: 1.2, speed: 0.2, density: 0.2 } }],
    sounds: SND.none,
    core: ""
  },
  "light rain": {
    // v0.3.11: the GM's exported Light Rain macro (also used for Light Rain/Sleet above 4 °C);
    //    cloud speed 0.3 -> 0.5 by the GM's minimum cloud speed rule (v0.3.4)
    particles: [
      { type: "rain", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: false, value: "#8A0303" }, topDown: true, splash: true, scale: 2.1, direction: 85, speed: 0.5, lifetime: 4, density: 2.4, alpha: 1 } },
      { type: "clouds", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: false, value: "#8A0303" }, scale: 1.1, direction: 55, speed: 0.5, lifetime: 1.9, density: 0.067, alpha: 1, ...shadow } }
    ],
    filters: [],
    sounds: SND.rain,
    core: "rain"
  },
  "light rain/sleet": {
    particles: [
      lightRainSleetClouds,
      lightRainSleetRain,
      { type: "hail", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: false, value: "#4a4845" }, topDown: true, scale: 0.2, direction: 90, speed: 0.3, lifetime: 0.5, density: 0.4, alpha: 1 } }
    ],
    filters: [],
    sounds: SND.rain,
    core: "rain"
  },
  "heavy rain": {
    particles: [{ type: "rain", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: false, value: "#8A0303" }, topDown: true, splash: true, scale: 2.6, direction: 85, speed: 4.4, lifetime: 4.4, density: 2.9, alpha: 1 } }],
    filters: [],
    sounds: SND.heavyRain,
    core: "rainStorm"
  },
  "heavy rain/sleet": {
    particles: [
      { type: "clouds", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: false, value: "#8A0303" }, scale: 5, direction: 90, speed: 0.5, lifetime: 4.3, density: 0.015, alpha: 0.4, ...shadow } },
      { type: "rain", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: false, value: "#8A0303" }, topDown: true, splash: true, scale: 0.7, direction: 85, speed: 0.5, lifetime: 4, density: 1.6, alpha: 1 } },
      { type: "hail", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: false, value: "#4a4845" }, topDown: true, scale: 0.2, direction: 90, speed: 1.3, lifetime: 0.5, density: 0.4, alpha: 1 } },
      // v0.3.4: below tokens (exported macro had it above)
      { type: "snowstorm", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: false, value: "#FFFFFF" }, topDown: true, rotationStrength: 3, scale: 0.3, direction: 90, speed: 2.1, lifetime: 1, density: 0.45, alpha: 1 } }
    ],
    filters: [{ type: "fog", options: { belowTokens: true, soundFxEnabled: false, color: { apply: true, value: "#ffffff" }, dimensions: 2.1, speed: 0, density: 0.15 } }],
    sounds: SND.heavyRain,
    core: "rainStorm"
  },
  // v0.3.10 DERIVED: Heavy Rain/Sleet above 4 °C: the GM's macro without its hail and snowstorm layers
  "heavy rain/sleet (warm)": {
    // v0.3.11: Heavy Rain/Sleet above 4 °C uses the GM's Heavy Rain particles (keeps the sleet preset's fog filter)
    derived: true,
    particles: [{ type: "rain", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: false, value: "#8A0303" }, topDown: true, splash: true, scale: 2.6, direction: 85, speed: 4.4, lifetime: 4.4, density: 2.9, alpha: 1 } }],
    filters: [{ type: "fog", options: { belowTokens: true, soundFxEnabled: false, color: { apply: true, value: "#ffffff" }, dimensions: 2.1, speed: 0, density: 0.15 } }],
    sounds: SND.heavyRain,
    core: "rainStorm"
  },
  "radioactive windstorm": {
    particles: [{ type: "embers", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: true, value: "#89fe05" }, topDown: false, scale: 2.4, speed: 1.9, lifetime: 2.3, density: 0.7, alpha: 0.8 } }],
    filters: [
      { type: "fog", options: { belowTokens: true, soundFxEnabled: false, color: { apply: true, value: "#89fe05" }, dimensions: 0.7, speed: 0.5, density: 0.35 } },
      { type: "oldfilm", options: { belowTokens: true, soundFxEnabled: false, sepia: 0, noise: 0.3, noiseSize: 1.3, scratchDensity: 0.2, scratch: 0.05 } }
    ],
    sounds: SND.radiation,
    core: "fog"
  },
  "ash storm": {
    particles: [
      { type: "embers", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: true, value: "#404040" }, topDown: true, scale: 2.4, speed: 2.1, lifetime: 2.7, density: 0.85, alpha: 1 } },
      { type: "fog", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: true, value: "#4a4845" }, scale: 1.6, speed: 1.7, lifetime: 2, density: 0.05, alpha: 0.8 } },
      { type: "hail", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: true, value: "#4a4845" }, topDown: true, scale: 0.2, direction: 90, speed: 1, lifetime: 1, density: 0.6, alpha: 1 } }
    ],
    filters: [],
    sounds: SND.ash,
    core: "fog"
  },
  "flooding": { particles: [], filters: [], sounds: SND.none, core: "" },
  "blood rain": { particles: bloodRain("#8A0303"), filters: [], sounds: SND.rain, core: "rain" },
  // DERIVED: no Acid Rain macro supplied; the Blood Rain preset recoloured green.
  "acid rain": { derived: true, particles: bloodRain("#70d75a"), filters: [], sounds: SND.rain, core: "rain" },
  "deadly thunderstorm": {
    particles: [
      { type: "rain", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: false, value: "#8A0303" }, topDown: true, splash: true, scale: 2.6, direction: 85, speed: 3.8, lifetime: 4, density: 2.8, alpha: 1 } },
      { type: "clouds", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: true, value: "#212121" }, scale: 2.4, direction: 25, speed: 1, lifetime: 3.6, density: 0.093, alpha: 1, ...shadow } }
    ],
    filters: [{ type: "lightning", options: { belowTokens: true, soundFxEnabled: false, frequency: 3400, spark_duration: 375, brightness: 0.6 } }],
    sounds: SND.thunder,
    core: "rainStorm"
  },
  "inversion smog": {
    particles: [],
    // v0.3.4: below tokens (exported macro had it above)
    filters: [{ type: "fog", options: { belowTokens: true, soundFxEnabled: false, color: { apply: true, value: "#e6a64c" }, dimensions: 0.5, speed: 0, density: 0.55 } }],
    sounds: SND.none,
    core: "fog"
  },
  "cold snap": { particles: [], filters: [], sounds: SND.snow, core: "" },
  "heat wave": { particles: [], filters: heatShimmer(), sounds: SND.none, core: "" },
  // v0.3.5: the day's Hot temperature band (not a condition); skipped while Heat Wave is active (same shimmer)
  "hot temperature": { particles: [], filters: heatShimmer(), sounds: SND.none, core: "" },
  "dust storm": {
    particles: [{ type: "embers", options: { belowTokens: true, soundFxEnabled: false, tint: { apply: true, value: "#dfd93a" }, topDown: false, scale: 1.2, speed: 3.5, lifetime: 1.6, density: 0.85, alpha: 1 } }],
    // v0.3.4: below tokens (exported macro had it above)
    filters: [{ type: "fog", options: { belowTokens: true, soundFxEnabled: false, color: { apply: true, value: "#dfd93a" }, dimensions: 2.1, speed: 1.9, density: 0.3 } }],
    sounds: SND.dust,
    core: "fog"
  },
  "blackout": { particles: [], filters: [], sounds: SND.none, core: "" }
});
function slug(condition) {
  return String(condition ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function presetFor(condition, { overcastFX = false } = {}) {
  const preset = PRESETS[String(condition ?? "").toLowerCase()];
  if (!preset) return null;
  if (preset.optional && !overcastFX) return null;
  return preset;
}
var HAIL_MAX_CELSIUS = 4;
function visualCondition(condition, celsius) {
  const warm = Number.isFinite(Number(celsius)) && Number(celsius) > HAIL_MAX_CELSIUS;
  const c = String(condition ?? "").toLowerCase();
  if (warm && c === "light rain/sleet") return "Light Rain";
  if (warm && c === "heavy rain/sleet") return "Heavy Rain/Sleet (warm)";
  return condition;
}
function desiredEffects({ dailyCondition = null, dailyIsStrange = false, dailyTemperature = null, dailyCelsius = null, eventConditions = [], overcastFX = false } = {}) {
  const conditions = [];
  for (const c of eventConditions) if (c && !conditions.includes(c)) conditions.push(c);
  const daily = visualCondition(dailyCondition, dailyCelsius);
  if (daily && !dailyIsStrange && !conditions.includes(daily)) conditions.push(daily);
  if (String(dailyTemperature ?? "").toLowerCase() === "hot" && !conditions.some((c) => String(c).toLowerCase() === "heat wave"))
    conditions.push("Hot Temperature");
  const particles = {};
  const filters = {};
  const sounds = {};
  let core = "";
  for (const condition of conditions) {
    const preset = presetFor(condition, { overcastFX });
    if (!preset) continue;
    const s = slug(condition);
    preset.particles.forEach((p, i) => {
      particles[`${OWN_PREFIX}${s}_p${i}`] = { type: p.type, options: structuredClone(p.options) };
    });
    preset.filters.forEach((f, i) => {
      filters[`${OWN_PREFIX}${s}_f${i}`] = { type: f.type, options: structuredClone(f.options) };
    });
    for (const [name, pct] of preset.sounds ?? []) sounds[name] = Math.max(sounds[name] ?? 0, pct);
    if (!core && preset.core) core = preset.core;
  }
  return { particles, filters, sounds, core, conditions };
}
var isOwned = (key) => key.startsWith(OWN_PREFIX) || key.startsWith(LEGACY_PREFIX2);
function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(",")}}`;
  return JSON.stringify(value);
}
var same = (a, b) => stableStringify(a) === stableStringify(b);
function planReconcile(currentEffects, currentFilters, desired) {
  const plan = { remove: { effects: [], filters: [] }, add: { effects: {}, filters: {} }, changed: false };
  const sections = [["effects", currentEffects ?? {}, desired?.particles ?? {}], ["filters", currentFilters ?? {}, desired?.filters ?? {}]];
  for (const [name, current, wanted] of sections) {
    for (const key of Object.keys(current)) {
      if (!isOwned(key)) continue;
      if (!(key in wanted) || !same(current[key], wanted[key])) plan.remove[name].push(key);
    }
    for (const [key, value] of Object.entries(wanted)) {
      if (!(key in current) || !same(current[key], value)) plan.add[name][key] = value;
    }
  }
  plan.changed = plan.remove.effects.length + plan.remove.filters.length + Object.keys(plan.add.effects).length + Object.keys(plan.add.filters).length > 0;
  return plan;
}
function planToUpdates(plan, packageId = "fxmaster") {
  const updates = [];
  const del = {};
  for (const k of plan.remove.effects) del[`flags.${packageId}.effects.-=${k}`] = null;
  for (const k of plan.remove.filters) del[`flags.${packageId}.filters.-=${k}`] = null;
  if (Object.keys(del).length) updates.push(del);
  const add = {};
  for (const [k, v] of Object.entries(plan.add.effects)) add[`flags.${packageId}.effects.${k}`] = v;
  for (const [k, v] of Object.entries(plan.add.filters)) add[`flags.${packageId}.filters.${k}`] = v;
  if (Object.keys(add).length) updates.push(add);
  return updates;
}

// src/weather/WeatherEffects.ts
var weatherEffects;
function updateWeatherEffects(effects) {
  weatherEffects = effects;
}
var WeatherEffects = class {
  _sceneReady;
  // we don't want to try to activate effects before the scene is ready
  firstRefresh;
  // is this the first refresh of fxActive after scene becomes ready?
  _useFX;
  _fxActive;
  _lastWeatherData = null;
  // we save it so we can toggle back on 
  _eventConditions = [];
  // conditions of strange events active right now
  _currentSound = null;
  // signature of the playing tracks; unknown at startup, so the first refresh always sets the playlist
  _running = null;
  _waitingForAudio = false;
  _rerun = false;
  constructor() {
    if (ModuleSettings.get("FXByScene" /* FXByScene */)) {
      this._fxActive = false;
    } else {
      this._fxActive = ModuleSettings.get("fxActive" /* fxActive */) !== false;
    }
    this._useFX = ModuleSettings.get("useFX" /* useFX */) || "off";
    if (this._useFX === "fxmaster") {
      const fxVersion = game.modules.get("fxmaster")?.version;
      if (!fxVersion || !game.modules.get("fxmaster")?.active) {
        this._useFX = "off";
        ui.notifications?.error("Disabling FXMaster because module not present");
      } else if (fxVersion !== "7.0.0" && !VersionUtils.isMoreRecent(fxVersion, "7.0.0")) {
        if (isClientGM()) {
          ui.notifications?.warn(`Night City Weather was written for FXMaster 7.5.2; found ${fxVersion}. Effects may not display correctly.`);
        }
      }
    }
    this._sceneReady = false;
    this.firstRefresh = true;
  }
  // are we using any special effects?
  get useFX() {
    return this._useFX !== "off";
  }
  get fxActive() {
    return this._fxActive;
  }
  // call when the scene is ready
  ready(weatherData) {
    this._sceneReady = true;
    this._fxActive = this.readFxActiveSetting();
    if (weatherData)
      this._lastWeatherData = weatherData;
    void this.refresh();
  }
  /** Called on canvasReady: a different scene may have been opened; bring its flags in line with the current weather. */
  sceneChanged() {
    if (!this._sceneReady)
      return;
    this._fxActive = this.readFxActiveSetting();
    void this.refresh();
  }
  async setFxActive(active) {
    if (!this._sceneReady)
      return;
    this.firstRefresh = false;
    this._fxActive = active;
    if (ModuleSettings.get("FXByScene" /* FXByScene */)) {
      await SceneSettings.set("swr-fxActive" /* fxActive */, active);
    } else {
      await ModuleSettings.set("fxActive" /* fxActive */, active);
    }
    await this.refresh();
    weatherApplication?.render();
  }
  /**
   * Set the weather (and optionally the active strange events) and bring the scene in line.
   * Safe to call repeatedly and from any code path; it never duplicates effects.
   */
  async activateFX(weatherData, eventConditions) {
    if (weatherData)
      this._lastWeatherData = weatherData;
    if (eventConditions)
      this._eventConditions = [...eventConditions];
    await this.refresh();
  }
  /** Remove all of this module's effects from the current scene (used when FX are switched off). */
  async deactivateFX() {
    const wasActive = this._fxActive;
    this._fxActive = false;
    try {
      await this.refresh();
    } finally {
      this._fxActive = wasActive;
    }
  }
  /** Serialized, coalescing refresh. */
  async refresh() {
    if (!isClientGM() || !this._sceneReady)
      return;
    if (this._running) {
      this._rerun = true;
      return this._running;
    }
    this._running = (async () => {
      try {
        do {
          this._rerun = false;
          await this.reconcile();
        } while (this._rerun);
      } catch (e) {
        console.error("simple-weather-night-city | FX refresh failed", e);
      } finally {
        this._running = null;
      }
    })();
    return this._running;
  }
  readFxActiveSetting() {
    if (ModuleSettings.get("FXByScene" /* FXByScene */))
      return SceneSettings.get("swr-fxActive" /* fxActive */) !== false;
    return ModuleSettings.get("fxActive" /* fxActive */) !== false;
  }
  /** Console diagnostic: what the module wants on the scene and what the scene's FXMaster flags hold. */
  report() {
    const scene = canvas?.scene;
    const d = this.desired();
    return {
      fxSetting: this._useFX,
      fxActive: this._fxActive,
      sceneReady: this._sceneReady,
      weather: this._lastWeatherData?.nightCity ? `${this._lastWeatherData.nightCity.condition} ${this._lastWeatherData.nightCity.celsius}\xB0C` : null,
      wanted: d.conditions,
      wantedKeys: [...Object.keys(d.particles), ...Object.keys(d.filters)],
      onScene: [...Object.keys(scene?.getFlag?.("fxmaster", "effects") ?? {}), ...Object.keys(scene?.getFlag?.("fxmaster", "filters") ?? {})]
    };
  }
  desired() {
    const nightCity = this._lastWeatherData?.nightCity;
    const enabled = this._fxActive && this._useFX !== "off";
    return desiredEffects(enabled ? {
      dailyCondition: nightCity?.condition ?? null,
      dailyTemperature: nightCity?.temperature ?? null,
      dailyCelsius: nightCity?.celsius ?? null,
      dailyIsStrange: !!nightCity?.strange,
      eventConditions: this._eventConditions,
      overcastFX: ModuleSettings.get("overcastFX" /* overcastFX */) === true
    } : {});
  }
  async reconcile() {
    const scene = canvas?.scene;
    const desired = this.desired();
    log(false, "FX reconcile", desired.conditions);
    if (scene) {
      if (this._useFX === "core") {
        if ((scene.weather ?? "") !== desired.core)
          await scene.update({ weather: desired.core });
      }
      if (game.modules.get("fxmaster")?.active) {
        const plan = planReconcile(scene.getFlag("fxmaster", "effects") ?? {}, scene.getFlag("fxmaster", "filters") ?? {}, this._useFX === "fxmaster" ? desired : {});
        if (plan.changed) {
          log(false, "FX plan", plan);
          for (const update of planToUpdates(plan))
            await scene.update(update);
        }
      }
    }
    const levels = ModuleSettings.get("playSound" /* playSound */) && this._useFX !== "off" ? desired.sounds ?? {} : {};
    const signature = JSON.stringify(Object.entries(levels).sort());
    if (signature !== this._currentSound) {
      if (audioLocked()) {
        if (!this._waitingForAudio) {
          this._waitingForAudio = true;
          void audioUnlocked().then(() => {
            this._waitingForAudio = false;
            this._currentSound = null;
            void this.refresh();
          });
        }
        return;
      }
      this._currentSound = signature;
      try {
        await setSounds(levels);
      } catch (e) {
        this._currentSound = null;
        console.error("simple-weather-night-city | sound update failed", e);
      }
    }
  }
};

// src/weather/nightCityEvents.mjs
function stampEvent(record, startTimestamp, calendar) {
  if (!record?.strange) return record;
  record.strange.startTimestamp = startTimestamp;
  record.strange.endTimestamp = calendar.plusInterval(startTimestamp, strangeInterval(record.strange));
  return record;
}
function eventWindow(record, calendar) {
  if (!record?.strange) return null;
  const s = record.strange;
  if (Number.isFinite(s.startTimestamp) && Number.isFinite(s.endTimestamp)) return { start: s.startTimestamp, end: s.endTimestamp };
  const d = record.date ?? (() => {
    const [year, month, day] = String(record.key).split(":").map(Number);
    return { year, month, day };
  })();
  const start = calendar.toTimestamp({ year: d.year, month: d.month, day: d.day, hour: 0, minute: 0, seconds: 0 });
  return { start, end: calendar.plusInterval(start, strangeInterval(s)) };
}
function activeEvents(records, now, calendar) {
  if (!records || !Number.isFinite(now)) return [];
  const list = [];
  for (const record of Object.values(records)) {
    const w = eventWindow(record, calendar);
    if (!w || !Number.isFinite(w.start) || !Number.isFinite(w.end)) continue;
    if (now >= w.start && now < w.end) {
      list.push({ key: record.key, condition: record.condition, start: w.start, end: w.end, date: record.date, duration: describeDuration(record.strange) });
    }
  }
  return list.sort((a, b) => a.start - b.start);
}
function eventSignature(events) {
  return events.map((e) => `${e.key}|${e.condition}`).join(";");
}
function mergeLegacyRecords(existing, legacy) {
  const merged = { ...existing ?? {} };
  let added = 0;
  for (const [key, value] of Object.entries(legacy ?? {})) {
    if (!(key in merged) && value && typeof value === "object") {
      merged[key] = value;
      added++;
    }
  }
  return { merged, added };
}
function scheduleStrange(record, calendar, rollD24) {
  if (!record?.strange) return record;
  const d = record.date;
  const midnight = calendar.toTimestamp({ year: d.year, month: d.month, day: d.day, hour: 0, minute: 0, seconds: 0 });
  const startHour = record.strange.unit === "days" ? 0 : rollD24() - 1;
  record.strange.startHour = startHour;
  return stampEvent(record, calendar.plusInterval(midnight, { hour: startHour }), calendar);
}
function dueAnnouncements(records, now, calendar) {
  if (!records || !Number.isFinite(now)) return [];
  return Object.values(records).filter((r) => r?.strange && r.strange.announced === false).map((r) => ({ record: r, window: eventWindow(r, calendar) })).filter(({ window: window2 }) => window2 && now >= window2.start).sort((a, b) => a.window.start - b.window.start).map(({ record, window: window2 }) => ({ record, ended: now >= window2.end }));
}

// src/applications/WeatherApplication.ts
var weatherApplication;
function updateWeatherApplication(weatherApp) {
  weatherApplication = weatherApp;
}
var calendarFns = {
  toTimestamp: (d) => SimpleCalendar.api.dateToTimestamp(d),
  plusInterval: (ts, interval) => SimpleCalendar.api.timestampPlusInterval(ts, interval)
};
var SC_ID_FOR_WINDOW_WRAPPER = "fsc-if";
var SC_NOTE_WEATHER_FLAG_NAME = "dailyWeather";
var WeatherApplication = class extends Application {
  _currentWeather;
  _displayOptions;
  _calendarPresent = false;
  // is simple calendar present?
  _manualPause = false;
  _attachedMode = false;
  _attachModeHidden = false;
  // v0.3.7 default shown; like _currentlyHidden but have to track separately because that's for managing ready state not popup state
  _simpleCalendarInstalled = false;
  _currentSeason;
  _currentSeasonSync;
  _windowID = "swr-container";
  _windowDragHandler = new WindowDrag();
  _windowPosition;
  _currentlyHidden = false;
  // for toggling... we DO NOT save this state
  // Night City Edition state
  _activeEvents = [];
  // strange events active at the current in-game time
  _eventSignature = "";
  _syncBusy = false;
  // serializes calendar-driven updates
  _pendingSync = null;
  _ncwSelection = { temperature: 0, condition: 0, strange: 0, durationTable: 0 };
  // manual selectors (0-based faces), kept across re-renders
  constructor() {
    super();
    log(false, "WeatherApplication construction");
    this._displayOptions = ModuleSettings.get("displayOptions" /* displayOptions */) || { dateBox: true, weatherBox: true, biomeBar: false, seasonBar: true };
    this._displayOptions = { ...this._displayOptions, dateBox: true, biomeBar: false };
    this._attachedMode = ModuleSettings.get("attachToCalendar" /* attachToCalendar */) || false;
    this._attachModeHidden = false;
    this._simpleCalendarInstalled = false;
    this._manualPause = ModuleSettings.get("manualPause" /* manualPause */) || false;
    this._currentlyHidden = true;
    this._windowPosition = ModuleSettings.get("windowPosition" /* windowPosition */) || { left: 100, bottom: 300 };
    void this.setWeather();
  }
  // draw the window
  render(force) {
    this.checkSeasonSync();
    super.render(force);
  }
  attachToCalendar() {
    this._attachedMode = true;
  }
  get attachedMode() {
    return this._attachedMode;
  }
  get displayOptions() {
    return this._displayOptions;
  }
  // tell application that SC is present (used for notes)
  simpleCalendarInstalled() {
    this._simpleCalendarInstalled = true;
  }
  // window options; called by parent class
  static get defaultOptions() {
    const options = super.defaultOptions;
    options.template = `modules/${module_default.id}/templates/weather-dialog.hbs`;
    options.popOut = false;
    options.resizable = false;
    return options;
  }
  /**
   * This function provides the data that the template can use.
   * 
   * @returns A promise that resolves to the data the template can use.
   */
  async getData() {
    const data = {
      ...await super.getData(),
      isGM: isClientGM(),
      displayDate: this._currentWeather?.date?.display ? this._currentWeather.date.display.date : "",
      formattedDate: this._currentWeather?.date ? this._currentWeather.date.day + "/" + this._currentWeather.date.month + "/" + this._currentWeather.date.year : "",
      formattedTime: this._currentWeather?.date?.display ? this._currentWeather.date.display.time : "",
      weekday: this._currentWeather?.date ? this._currentWeather.date.display?.weekday ?? "" : "",
      currentTemperature: this._currentWeather ? this._currentWeather.getTemperature(ModuleSettings.get("useCelsius" /* useCelsius */) !== false) : "",
      currentDescription: this.currentDescription(),
      upcomingNote: this.upcomingNote(),
      activeNightCityEvents: this._activeEvents.map((e) => this.describeEvent(e)),
      currentSeasonClass: this.currentSeasonClass(),
      seasonSelections,
      displayOptions: this._displayOptions,
      hideCalendar: this._attachedMode || !this._calendarPresent || !this._displayOptions.dateBox,
      hideCalendarToggle: this._attachedMode || !this._calendarPresent,
      hideWeather: !this._attachedMode && this._calendarPresent && !this._displayOptions.weatherBox,
      // can only hide weather if calendar present and setting is off
      hideFXToggle: !weatherEffects.useFX,
      manualPause: this._manualPause,
      fxActive: weatherEffects.fxActive,
      useCelsius: ModuleSettings.get("useCelsius" /* useCelsius */) !== false,
      attachedMode: this._attachedMode,
      showAttached: this._attachedMode && !this._attachModeHidden,
      SCContainerClasses: this._attachedMode ? "ncw-attached-wrapper" : "",
      // v0.3.7: no longer a Simple Calendar side panel
      compact: !!this._displayOptions.compact,
      compactIcon: this.compactIcon(),
      windowPosition: this._attachedMode ? { bottom: 0, left: 0 } : this._windowPosition,
      containerPosition: "fixed",
      // For attached mode, we only hide if _attachModeHidden is true
      // For non-attached mode, we hide if _currentlyHidden is true or if the user is not a GM and dialogDisplay is false
      hideDialog: this._attachedMode && this._attachModeHidden || !this._attachedMode && (this._currentlyHidden || !(isClientGM() || ModuleSettings.get("dialogDisplay" /* dialogDisplay */)))
    };
    return data;
  }
  /**
   * Updates the position of the weather application window and saves the new position.  Triggers a re-render of the window.
   * We can't use Foundry's setPosition() because it doesn't work for fixed size, non pop-out windows
   * @param newPosition - The new position of the window.
   */
  updateWindowPosition(newPosition) {
    this._windowPosition = newPosition;
    ModuleSettings.set("windowPosition" /* windowPosition */, this._windowPosition);
    this.render();
  }
  /**
   * Toggle the visibility of the weather application window.
   */
  toggleWindow() {
    this._currentlyHidden = !this._currentlyHidden;
    this.render();
  }
  /**
   * Toggle the visibility of the weather application when it's in attached mode.
   */
  toggleAttachModeHidden() {
    this._attachModeHidden = !this._attachModeHidden;
    this.render();
  }
  /**
   * Show the weather application window. Make it visible and render it.
   */
  showWindow() {
    this._currentlyHidden = false;
    this.render(true);
  }
  /**
   * Attaches event listeners to the HTML elements in the weather application window.
   * This function is called after the window is rendered, and it sets up handlers 
   * for various user interactions such as dropdown changes, button clicks, and 
   * manual input. It also observes changes in the Simple Calendar's attached mode 
   * to manage the visibility of the weather panel. 
   * 
   * Note that saved weather has been reloaded by the time this is called when we're initializing.
   *  
   * This is called on every render!  One-time functionality should be put in ????? 
   * 
   * @param html - The jQuery-wrapped HTML container for the weather application.
   */
  activateListeners(html) {
    if (isClientGM()) {
      if (this._currentSeasonSync) {
        html.find("#swr-season-selection").val("sync");
      } else {
        html.find("#swr-season-selection").val(this._currentSeason);
      }
      html.find("#swr-weather-refresh").on("click", this.onWeatherRegenerateClick);
      html.find("#swr-chat-repost").on("click", this.onChatRepost);
      html.find("#swr-season-selection").on("change", this.onSeasonSelectChange);
      html.find("#swr-manual-pause").on("change", this.onManualPauseChange);
      html.find("#swr-season-bar-toggle").on("mousedown", this.onToggleSeasonBar);
      html.find("#swr-manual-bar-toggle").on("mousedown", this.onToggleManualBar);
      html.find("#swr-fx-toggle").on("mousedown", this.onToggleFX);
      this.ncwPopulateSelectors(html);
      html.find("#swr-manual-submit").on("click", this.onSubmitWeatherClick);
      html.find(".ncw-end-event").on("click", (event) => {
        event.preventDefault();
        const key = event.currentTarget?.dataset?.key ?? "";
        void this.endStrangeEvent(key);
      });
    }
    html.find("#ncw-compact-toggle").on("click", (event) => {
      event.preventDefault();
      this.setCompact(true);
    });
    html.find("#ncw-compact").on("dblclick", (event) => {
      event.preventDefault();
      this.setCompact(false);
    });
    html.find("#ncw-compact-grip").on("mousedown", this.onMoveHandleMouseDown);
    if (this._attachedMode)
      queueMicrotask(() => this.calendarMoved());
    html.find("#swr-calendar-move-handle").on("mousedown", this.onMoveHandleMouseDown);
    html.find("#swr-weather-move-handle").on("mousedown", this.onMoveHandleMouseDown);
    html.find("#swr-weather-box-toggle").on("click", this.onWeatherToggleClick);
    html.find("#swr-date-box-toggle").on("click", this.onDateToggleClick);
    html.find("#swr-close-button").on("click", this.onCloseClick);
    super.activateListeners(html);
  }
  // event handlers - note arrow functions because otherwise 'this' doesn't work
  onWeatherToggleClick = (event) => {
    event.preventDefault();
    this.updateDisplayOptions({ weatherBox: !this._displayOptions.weatherBox });
  };
  onDateToggleClick = (event) => {
    event.preventDefault();
    if (this._displayOptions.dateBox)
      this._windowPosition.left += document.getElementById("swr-calendar-box")?.offsetWidth || 0;
    else {
      const box = document.getElementById("swr-calendar-box");
      if (box) {
        box.style.visibility = "hidden";
        box.style.display = "block";
        const width = box.offsetWidth;
        this._windowPosition.left -= width || 0;
      }
    }
    this.updateDisplayOptions({ dateBox: !this._displayOptions.dateBox });
  };
  onCloseClick = (event) => {
    event.preventDefault();
    this.toggleWindow();
  };
  /**
   * Update the position of the window and store it in settings.
   * 
   * @param position - The new position of the window
   */
  setWindowPosition(position) {
    this._windowPosition = position;
    ModuleSettings.set("windowPosition" /* windowPosition */, position);
    this.render();
  }
  onMoveHandleMouseDown = (event) => {
    if (event.button !== 0)
      return;
    const element = document.getElementById(this._windowID);
    if (element) {
      this._windowDragHandler.start(element, (position) => {
        this.setWindowPosition(position);
      });
    }
  };
  /**
   * Called when the season selection changes to see if we should sync the season with Simple Calendar.
   * If we were previously syncing and Simple Calendar is no longer present, will turn off sync.
   * @param force - if true, will recalculate the season sync even if it's already been set
   */
  checkSeasonSync(force) {
    if (!this._calendarPresent && this._currentSeasonSync) {
      this._currentSeasonSync = false;
    }
  }
  // 
  /**
   * If GM, loads the module setting values if they don't exist.
   * Also calls ready on the weather effects so that it can activate any FX.
   * 
   * Called after module is loaded with no simple calendar or after simple calendar is loaded. This is 
   * needed so that we can properly handle calendar box and sync.
   */
  ready() {
    if (this._displayOptions.compact === void 0)
      this._displayOptions.compact = !isClientGM();
    if (isClientGM()) {
      if (this._currentSeason == void 0)
        this._currentSeason = ModuleSettings.get("season" /* season */);
      if (this._currentSeasonSync == void 0)
        this._currentSeasonSync = ModuleSettings.get("seasonSync" /* seasonSync */);
    }
    weatherEffects.ready(this._currentWeather);
    this._currentlyHidden = false;
    this.render(true);
  }
  /**
   * Outputs to the console a bunch of information that might be useful for debugging. 
   * @returns {Promise<void>}
   */
  async debugOutput() {
    let output = `
simple-weather-night-city DEBUG OUTPUT
_______________________________________
isGM: ${isClientGM()}
// displayOptions: ${JSON.stringify(this._displayOptions, null, 2)}
dialogDisplay: ${ModuleSettings.get("dialogDisplay" /* dialogDisplay */)}
calendarPresent: ${this._calendarPresent}
manualPause: ${this._manualPause}
currentSeason: ${this._currentSeason}
currentSeasonSync: ${this._currentSeasonSync}
Night City Weather version: ${game.modules.get(module_default.id)?.version},
nightCity: ${JSON.stringify(this._currentWeather?.nightCity ?? null)}
activeEvents: ${JSON.stringify(this._activeEvents)}
SC version: ${(game.modules.get("foundryvtt-simple-calendar")?.active ? game.modules.get("foundryvtt-simple-calendar") : game.modules.get("foundryvtt-simple-calendar-reborn"))?.version},
FXMaster version: ${game.modules.get("fxmaster")?.version},
ModuleSettings.dialogDisplay: ${ModuleSettings.get("dialogDisplay" /* dialogDisplay */)}
ModuleSettings.outputWeatherToChat: ${ModuleSettings.get("outputWeatherChat" /* outputWeatherToChat */)}
ModuleSettings.publicChat: ${ModuleSettings.get("publicChat" /* publicChat */)}
ModuleSettings.useFX: ${ModuleSettings.get("useFX" /* useFX */)}
ModuleSettings.FXByScene: ${ModuleSettings.get("FXByScene" /* FXByScene */)}
ModuleSettings.attachToCalendar: ${ModuleSettings.get("attachToCalendar" /* attachToCalendar */)}
ModuleSettings.storeInSCNotes: ${ModuleSettings.get("storeInSCNotes" /* storeInSCNotes */)}
ModuleSettings.fxActive: ${ModuleSettings.get("fxActive" /* fxActive */)}
ModuleSettings.lastWeatherData: ${ModuleSettings.get("lastWeatherData" /* lastWeatherData */)}
getData: ${JSON.stringify(await this.getData(), null, 2)}
_______________________________________
    `;
    console.log(output);
  }
  /**
   * Updates the display options of the weather application by merging the provided
   * partial options with the existing display options. The updated display options
   * are then saved to the module settings and the application is re-rendered.
   *
   * @param options - Partial display options to be merged with the current options.
   */
  updateDisplayOptions(options) {
    this._displayOptions = {
      ...this._displayOptions,
      ...options
    };
    ModuleSettings.set("displayOptions" /* displayOptions */, this._displayOptions);
    this.render();
  }
  /**
   * Updates the current date/time showing in the weather dialog. Called for every world-time change.
   * Night City: restores the saved record for a previously visited date (never rerolls), rolls once for a
   * new date (unless paused), and refreshes the active strange events. Calls are serialized: if a call arrives
   * while one is running, only the latest pending date is processed afterwards.
   * 
   * @param currentDate the SimpleCalendar.DateData object that contains the current date
   * @param timestamp the world timestamp for currentDate (looked up if omitted)
   */
  async updateDateTime(currentDate, timestamp = null) {
    if (!currentDate)
      return;
    if (this._syncBusy) {
      this._pendingSync = { date: currentDate, timestamp };
      return;
    }
    this._syncBusy = true;
    try {
      await this.syncToDate(currentDate, timestamp ?? this.currentTimestamp());
    } catch (e) {
      console.error("simple-weather-night-city | date update failed", e);
    } finally {
      this._syncBusy = false;
      const pending = this._pendingSync;
      this._pendingSync = null;
      if (pending)
        await this.updateDateTime(pending.date, pending.timestamp);
    }
  }
  async syncToDate(currentDate, now) {
    if (ModuleSettings.get("nightCityFreeze" /* nightCityFreeze */)) {
      this.render();
      return;
    }
    const eventsChanged = this.refreshActiveEvents(now);
    const key = dateKey(currentDate);
    if (this._currentWeather?.nightCity?.key === key) {
      this._currentWeather.date = currentDate;
      if (eventsChanged)
        await weatherEffects.activateFX(null, this.activeEventConditions());
    } else {
      const saved = this.records()[key];
      if (saved) {
        this._currentWeather = GenerateWeather.fromResult(currentDate, this.getSeason(), foundry.utils.deepClone(saved));
        await this.activateWeather(this._currentWeather, false);
      } else if (isClientGM() && !this._manualPause) {
        await this.rollForDate(currentDate, now, false);
      } else {
        if (this._currentWeather)
          this._currentWeather.date = currentDate;
        if (eventsChanged)
          await weatherEffects.activateFX(null, this.activeEventConditions());
      }
    }
    await this.announceDueEvents(now);
    this.render();
  }
  /**
   * Sets the current weather from the last saved weather. Called at startup, and by player clients when the
   * GM updates the settings. Never generates: Night City weather is keyed by calendar date, so generation
   * happens when Simple Calendar reports the date (this is what keeps a reload from rerolling today).
  */
  async setWeather() {
    const weatherData = ModuleSettings.get("lastWeatherData" /* lastWeatherData */);
    if (weatherData?.nightCity) {
      log(false, "Using saved weather data");
      this._currentWeather = weatherData;
      this.refreshActiveEvents(this.currentTimestamp());
      void weatherEffects?.activateFX(weatherData, this.activeEventConditions());
    } else {
      log(false, "No saved Night City weather yet");
    }
    this.render();
  }
  /**
   * Rolls new weather for a date, saves it as that date's record and activates it.
   * @param overwrite true for an explicit regenerate; false only fills a date with no record
   */
  async rollForDate(currentDate, now, overwrite) {
    if (!isClientGM())
      return;
    const key = dateKey(currentDate);
    const records = this.records();
    if (!overwrite && records[key]) {
      this._currentWeather = GenerateWeather.fromResult(currentDate, this.getSeason(), foundry.utils.deepClone(records[key]));
      await this.activateWeather(this._currentWeather, false);
      return;
    }
    const weather = GenerateWeather.generateWeather(this.generationSeason(), currentDate);
    const result = weather.nightCity;
    let pendingNote = "";
    if (result.strange) {
      scheduleStrange(result, calendarFns, () => die(24));
      const started = Number.isFinite(now) && now >= result.strange.startTimestamp;
      result.strange.announced = started;
      if (!started)
        pendingNote = `Hidden from players until it starts: <b>${result.condition}</b> at ${this.formatTimestamp(result.strange.startTimestamp)}, lasting ${result.strange.amount} ${result.strange.unit}.`;
    }
    await this.saveRecord(result, now);
    this._currentWeather = weather;
    this.refreshActiveEvents(now);
    await this.activateWeather(weather, true, { pendingNote });
  }
  /** "June 25, 2046 09:00" for a timestamp (empty if Simple Calendar can't format it). */
  formatTimestamp(ts) {
    try {
      const d = SimpleCalendar.api.timestampToDate(ts);
      return d?.display ? `${d.display.date} ${d.display.time}` : "";
    } catch {
      return "";
    }
  }
  /**
   * Announce strange events whose start time has been reached: public weather post naming the event, GM reminder,
   * and (through the active-event refresh) FX and sound. Each record is announced once; an event that was skipped
   * entirely (time jumped past its end) is marked without a post.
   */
  async announceDueEvents(now) {
    if (!isClientGM() || !Number.isFinite(now))
      return;
    const due = dueAnnouncements(this.records(), now, calendarFns);
    if (!due.length)
      return;
    const records = foundry.utils.deepClone(this.records());
    for (const { record } of due)
      records[record.key].strange.announced = true;
    await ModuleSettings.set("nightCityRecords" /* nightCityRecords */, records);
    for (const { record, ended } of due) {
      if (this._currentWeather?.nightCity?.key === record.key)
        this._currentWeather.nightCity = foundry.utils.deepClone(records[record.key]);
      if (ended || !ModuleSettings.get("outputWeatherChat" /* outputWeatherToChat */))
        continue;
      const weather = GenerateWeather.fromResult(this._currentWeather?.date ?? null, this.getSeason(), foundry.utils.deepClone(records[record.key]));
      await GenerateWeather.outputWeatherToChat(weather, [], { begins: true });
    }
    this.refreshActiveEvents(now);
    await weatherEffects.activateFX(this._currentWeather ?? null, this.activeEventConditions());
    if (this._currentWeather)
      await ModuleSettings.set("lastWeatherData" /* lastWeatherData */, this._currentWeather);
  }
  /** Adds event timestamps (for strange weather) and saves the record for its date. */
  async saveRecord(result, now) {
    if (result.strange && Number.isFinite(now) && !Number.isFinite(result.strange.startTimestamp))
      stampEvent(result, now, calendarFns);
    const records = foundry.utils.deepClone(this.records());
    records[result.key] = foundry.utils.deepClone(result);
    await ModuleSettings.set("nightCityRecords" /* nightCityRecords */, records);
  }
  records() {
    return ModuleSettings.get("nightCityRecords" /* nightCityRecords */) || {};
  }
  currentTimestamp() {
    try {
      const ts = SimpleCalendar.api.timestamp();
      return Number.isFinite(ts) ? ts : null;
    } catch {
      return null;
    }
  }
  currentCalendarDate() {
    try {
      return SimpleCalendar.api.timestampToDate(SimpleCalendar.api.timestamp());
    } catch {
      return this._currentWeather?.date || null;
    }
  }
  /** Recalculate active strange events at `now`; returns true if the set changed. */
  refreshActiveEvents(now) {
    let events = [];
    try {
      if (Number.isFinite(now))
        events = activeEvents(this.records(), now, calendarFns);
    } catch (e) {
      console.error("simple-weather-night-city | event calculation failed", e);
    }
    this._activeEvents = events;
    const signature = eventSignature(events);
    const changed = signature !== this._eventSignature;
    this._eventSignature = signature;
    return changed;
  }
  activeEventConditions() {
    return this._activeEvents.map((e) => e.condition);
  }
  describeEvent(event) {
    let ends = "";
    try {
      const end = SimpleCalendar.api.timestampToDate(event.end);
      ends = end?.display ? `${end.display.date} ${end.display.time}` : "";
    } catch {
      ends = "";
    }
    return { key: event.key, condition: event.condition, title: `Active: ${event.condition}`, meta: `Lasts ${event.duration}${ends ? ` | ends ${ends}` : ""}` };
  }
  currentDescription() {
    if (!this._currentWeather)
      return "";
    const nightCity = this._currentWeather.nightCity;
    if (nightCity?.strange?.announced === false)
      return "Strange Weather";
    if (nightCity?.strange && !this._activeEvents.some((e) => e.key === nightCity.key))
      return `${nightCity.condition} (ended)`;
    return this._currentWeather.getDescription();
  }
  /** GM only: the pre-rolled Strange Weather that hasn't started yet, e.g. "Upcoming: Dust Storm at 16:00 (30 minutes)". */
  upcomingNote() {
    const nightCity = this._currentWeather?.nightCity;
    if (!isClientGM() || nightCity?.strange?.announced !== false)
      return "";
    const at = this.formatTimestamp(nightCity.strange.startTimestamp).split(" ").pop();
    return `Upcoming: ${nightCity.condition} at ${at} (${nightCity.strange.amount} ${nightCity.strange.unit})`;
  }
  /** Original season selector: null when synced (the Night City tables then follow the calendar month). */
  generationSeason() {
    const sync = this._currentSeasonSync ?? ModuleSettings.get("seasonSync" /* seasonSync */);
    const season = this._currentSeason ?? ModuleSettings.get("season" /* season */);
    return sync === false && season != null ? season : null;
  }
  /** Season table used by the manual selectors. */
  ncwSelectedSeason() {
    const season = this.generationSeason();
    if (season != null && SEASON_BY_SW_INDEX[season])
      return SEASON_BY_SW_INDEX[season];
    const month = this.currentCalendarDate()?.month ?? this._currentWeather?.date?.month ?? 0;
    return seasonForMonth(month);
  }
  /** Fill the four Night City selectors for the selected season and keep the GM's choices across re-renders. */
  ncwPopulateSelectors(html) {
    const table = SEASONS[this.ncwSelectedSeason()];
    if (!table)
      return;
    const fill = (id2, labels, selected) => {
      const select = html.find(id2);
      if (!select.length)
        return;
      select.empty();
      labels.forEach((label2, index) => select.append(new Option(`${index + 1}. ${label2}`, String(index))));
      select.val(String(selected < labels.length ? selected : 0));
    };
    fill("#ncw-temp", table.temperature.map((t) => `${t[0]} (${t[1]}\xB0C)`), this._ncwSelection.temperature);
    fill("#ncw-condition", [...table.condition].map((c) => c === "Strange" ? "Strange Weather" : c), this._ncwSelection.condition);
    fill("#ncw-strange", STRANGE.map((c) => c === "Temperature Extreme" ? "Cold Snap / Heat Wave" : c), this._ncwSelection.strange);
    fill("#ncw-duration", [...DURATION_LABELS], this._ncwSelection.durationTable);
    const toggle = () => {
      const strange = Number(html.find("#ncw-condition").val()) === 5;
      html.find("#ncw-strange,#ncw-duration").prop("disabled", !strange);
    };
    const remember = (id2, field) => {
      html.find(id2).on("change", (event) => {
        this._ncwSelection[field] = Number(event.target.value) || 0;
        toggle();
      });
      html.find(id2).on("keydown keyup", (e) => {
        e.stopPropagation();
      });
    };
    remember("#ncw-temp", "temperature");
    remember("#ncw-condition", "condition");
    remember("#ncw-strange", "strange");
    remember("#ncw-duration", "durationTable");
    toggle();
  }
  /** Apply the manual selection to the current date and post it to chat like newly rolled weather (v0.3.3). A manual strange event starts now. */
  async setNightCityManualWeather() {
    if (!isClientGM())
      return;
    const date = this.currentCalendarDate();
    if (!date) {
      ui.notifications?.warn("Night City Weather: Simple Calendar date unavailable");
      return;
    }
    const sel = this._ncwSelection;
    const faces = { temperature: sel.temperature + 1, condition: sel.condition + 1, strange: sel.strange + 1, durationTable: sel.durationTable + 1 };
    const weather = GenerateWeather.createManual(date, this.ncwSelectedSeason(), faces);
    const now = this.currentTimestamp();
    await this.saveRecord(weather.nightCity, now);
    this._currentWeather = weather;
    this.refreshActiveEvents(now);
    await this.activateWeather(weather, true);
    this.render();
  }
  /**
   * GM: end an active strange event now (it keeps its record; only its end time moves to the current in-game time).
   * Revisiting an earlier time inside its original window still shows it, which matches the history.
   */
  async endStrangeEvent(key) {
    if (!isClientGM())
      return;
    const now = this.currentTimestamp();
    const records = foundry.utils.deepClone(this.records());
    const record = records[key];
    if (!record?.strange || !Number.isFinite(now))
      return;
    const window2 = eventWindow(record, calendarFns);
    if (!window2 || now >= window2.end)
      return;
    record.strange.startTimestamp = window2.start;
    record.strange.endTimestamp = Math.max(window2.start, now);
    record.strange.endedEarly = true;
    await ModuleSettings.set("nightCityRecords" /* nightCityRecords */, records);
    if (this._currentWeather?.nightCity?.key === key)
      this._currentWeather.nightCity = foundry.utils.deepClone(record);
    this.refreshActiveEvents(now);
    await weatherEffects.activateFX(this._currentWeather ?? null, this.activeEventConditions());
    if (this._currentWeather)
      await ModuleSettings.set("lastWeatherData" /* lastWeatherData */, this._currentWeather);
    this.render();
  }
  /**
   * Night City has no climate/humidity/hex cells, so the upstream API call can't be honoured.
   * @internal
   */
  setSpecificWeather() {
    ui.notifications?.warn("Night City Weather: runWeather() is not available; use the manual selectors instead.");
  }
  /**
   * Marks the calendar as present and triggers a re-render of the application.
   */
  activateCalendar() {
    this._calendarPresent = true;
    this.render();
  }
  /**
   * Activates the given weather data; output to chat (if requested and enabled), display FX, save to calendar
   * notes if enabled, and save as the last weather (which also updates player clients).
   * @param weatherData the WeatherData to activate
   * @param postToChat true only for newly rolled weather (new date or explicit regenerate)
   */
  async activateWeather(weatherData, postToChat, chatOptions = {}) {
    if (isClientGM()) {
      if (postToChat && ModuleSettings.get("outputWeatherChat" /* outputWeatherToChat */)) {
        await GenerateWeather.outputWeatherToChat(weatherData, this.otherActiveEvents(weatherData), chatOptions);
      }
      await weatherEffects.activateFX(weatherData, this.activeEventConditions());
      if (ModuleSettings.get("storeInSCNotes" /* storeInSCNotes */)) {
        await this.saveWeatherToCalendarNote(weatherData);
      }
      await ModuleSettings.set("lastWeatherData" /* lastWeatherData */, weatherData);
    }
  }
  /** Active strange events other than the one rolled for this weather's own date. */
  otherActiveEvents(weatherData) {
    return this._activeEvents.filter((e) => e.key !== weatherData?.nightCity?.key);
  }
  // save the weather to a calendar note
  async saveWeatherToCalendarNote(weatherData) {
    const noteTitle = "Simple Weather - Daily Weather";
    if (!this._simpleCalendarInstalled || !weatherData?.date) {
      return;
    }
    const notes = SimpleCalendar.api.getNotesForDay(weatherData.date.year, weatherData.date.month, weatherData.date.day);
    for (let i = 0; i < notes.length; i++) {
      if (notes[i]) {
        const note = notes[i];
        const flagData = note.getFlag(module_default.id, SC_NOTE_WEATHER_FLAG_NAME);
        if (flagData) {
          await SimpleCalendar.api.removeNote(notes[i].id);
        }
      }
    }
    const noteContent = `Todays weather: ${weatherData.getTemperature(ModuleSettings.get("useCelsius" /* useCelsius */))} -  ${weatherData.getDescription()}`;
    const theDate = { year: weatherData.date.year, month: weatherData.date.month, day: weatherData.date.day };
    const newNote = await SimpleCalendar.api.addNote(noteTitle, noteContent, theDate, theDate, true);
    await newNote?.setFlag(module_default.id, SC_NOTE_WEATHER_FLAG_NAME, weatherData);
  }
  // access the current selections
  getSeason() {
    if (this._currentSeasonSync) {
      const fromCalendar = this._currentWeather?.simpleCalendarSeason ?? null;
      if (fromCalendar != null)
        return fromCalendar;
      const month = this._currentWeather?.date?.month;
      if (month == null)
        return null;
      const index = SEASON_BY_SW_INDEX.indexOf(seasonForMonth(month));
      return index >= 0 ? index : null;
    } else {
      return this._currentSeason;
    }
  }
  onWeatherRegenerateClick = (event) => {
    event.preventDefault();
    void this.regenerateWeather();
  };
  // just output the current weather to the chat again
  onChatRepost = (event) => {
    event.preventDefault();
    if (isClientGM() && this._currentWeather) {
      void GenerateWeather.outputWeatherToChat(this._currentWeather, this.otherActiveEvents(this._currentWeather));
    }
  };
  /** Explicit regenerate (button or keybinding): rerolls the current date, replaces its record and posts once. */
  async regenerateWeather() {
    if (isClientGM() && !this._manualPause) {
      const date = this.currentCalendarDate();
      if (!date)
        return;
      await this.rollForDate(date, this.currentTimestamp(), true);
      this.render();
    }
  }
  onSeasonSelectChange = (event) => {
    const target = event.originalEvent?.target;
    if (target.value === "sync") {
      this._currentSeasonSync = true;
      this._currentSeason = Number(this._currentWeather?.simpleCalendarSeason ?? this._currentSeason ?? 0);
    } else {
      this._currentSeasonSync = false;
      this._currentSeason = Number(target.value);
    }
    ModuleSettings.set("seasonSync" /* seasonSync */, this._currentSeasonSync);
    ModuleSettings.set("season" /* season */, this._currentSeason);
    this.render(false);
  };
  onManualPauseChange = (event) => {
    this.manualPauseToggle();
  };
  manualPauseToggle() {
    if (isClientGM()) {
      this._manualPause = !this._manualPause;
      ModuleSettings.set("manualPause" /* manualPause */, this._manualPause);
      if (this._manualPause) {
        this.updateDisplayOptions({
          ...this._displayOptions,
          biomeBar: false,
          seasonBar: false
        });
      }
      this.render();
    }
  }
  onToggleSeasonBar = () => {
    this._displayOptions.seasonBar = !this._displayOptions.seasonBar;
    this.updateDisplayOptions(this._displayOptions);
  };
  onToggleManualBar = () => {
    this._displayOptions.manualBar = !this._displayOptions.manualBar;
    this.updateDisplayOptions(this._displayOptions);
  };
  onToggleFX = async () => {
    await this.toggleFX();
  };
  async toggleFX() {
    if (isClientGM()) {
      await weatherEffects.setFxActive(!weatherEffects.fxActive);
      this.render();
    }
  }
  async setFXActive(value) {
    if (isClientGM()) {
      await weatherEffects.setFxActive(value);
      this.render();
    }
  }
  onSubmitWeatherClick = () => {
    void this.setNightCityManualWeather();
  };
  // get the class to apply to get the proper icon by season
  currentSeasonClass = function() {
    switch (this.getSeason()) {
      case 2 /* Fall */:
        return "fa-leaf fall";
      case 3 /* Winter */:
        return "fa-snowflake winter";
      case 0 /* Spring */:
        return "fa-seedling spring";
      case 1 /* Summer */:
        return "fa-sun summer";
    }
    return "";
  };
  /** Collapse to / expand from the compact strip (per client, kept in the display options). */
  setCompact(compact) {
    this.updateDisplayOptions({ compact });
  }
  /** Font Awesome icon for the compact strip. */
  compactIcon() {
    const nightCity = this._currentWeather?.nightCity;
    if (!nightCity)
      return "fa-cloud-sun";
    if (nightCity.strange?.announced === false)
      return "fa-circle-question";
    const c = String(nightCity.condition).toLowerCase();
    if (c === "clear") return "fa-sun";
    if (c === "overcast") return "fa-cloud";
    if (c === "flooding") return "fa-water";
    if (c.startsWith("light rain") || c === "blood rain" || c === "acid rain") return "fa-cloud-rain";
    if (c.startsWith("heavy rain")) return "fa-cloud-showers-heavy";
    if (c === "deadly thunderstorm") return "fa-cloud-bolt";
    if (c === "radioactive windstorm") return "fa-radiation";
    if (c === "inversion smog") return "fa-smog";
    if (c === "ash storm" || c === "dust storm") return "fa-wind";
    if (c === "cold snap") return "fa-snowflake";
    if (c === "heat wave") return "fa-temperature-high";
    if (c === "blackout") return "fa-plug-circle-xmark";
    return "fa-cloud-sun";
  }
  // ---- v0.3.7: attached mode sits directly below the Simple Calendar window and follows it
  _scObserved = null;
  _scMutation = null;
  _scResize = null;
  _windowResizeHooked = false;
  /** Re-attach observers if Simple Calendar's window changed, then reposition. Safe to call any time. */
  calendarMoved() {
    if (!this._attachedMode || typeof document === "undefined")
      return;
    const sc = document.getElementById(SC_ID_FOR_WINDOW_WRAPPER);
    if (sc !== this._scObserved) {
      this._scMutation?.disconnect();
      this._scResize?.disconnect();
      this._scObserved = sc;
      if (sc) {
        this._scMutation = new MutationObserver(() => this.positionBelowCalendar());
        this._scMutation.observe(sc, { attributes: true, attributeFilter: ["style", "class"] });
        if (typeof ResizeObserver !== "undefined") {
          this._scResize = new ResizeObserver(() => this.positionBelowCalendar());
          this._scResize.observe(sc);
        }
      }
    }
    if (!this._windowResizeHooked && typeof window !== "undefined") {
      this._windowResizeHooked = true;
      window.addEventListener("resize", () => this.positionBelowCalendar());
    }
    this.positionBelowCalendar();
  }
  /** Put our window directly under Simple Calendar's window, same left edge and width; hide it while SC is closed. */
  positionBelowCalendar() {
    const el = document.getElementById(this._windowID);
    if (!el)
      return;
    const sc = document.getElementById(SC_ID_FOR_WINDOW_WRAPPER);
    const visible = !!sc && sc.isConnected && getComputedStyle(sc).display !== "none" && !sc.classList.contains("minimized");
    el.classList.toggle("ncw-no-calendar", !visible);
    if (!visible || !sc)
      return;
    const r = sc.getBoundingClientRect();
    el.style.position = "fixed";
    el.style.left = `${Math.round(r.left)}px`;
    el.style.top = `${Math.round(r.bottom)}px`;
    el.style.bottom = "auto";
    el.style.width = `${Math.round(r.width)}px`;
    el.style.zIndex = String(Number(getComputedStyle(sc).zIndex) || 30);
  }
  // override this function to handle the attached case: our own element in the page body, kept below
  //    Simple Calendar (v0.3.7; it used to be a side panel inside Simple Calendar's window)
  _injectHTML(html) {
    if (this._attachedMode) {
      if (this._attachModeHidden) {
        $("#swr-fsc-container").remove();
        return;
      }
      if ($("#swr-fsc-container").length)
        $("#swr-fsc-container").replaceWith(html);
      else
        $("body").append(html);
      queueMicrotask(() => this.calendarMoved());
    } else {
      super._injectHTML(html);
    }
  }
};

// src/settings/KeyBindings.ts
var KeyBindings = class {
  static register() {
    const keybindings = [
      {
        bindingId: "toggleMainApp" /* toggleMainApp */,
        name: "swr.keybindings.toggle",
        // localized by Foundry
        hint: "swr.keybindings.toggleHelp",
        // localized by Foundry
        onDown: weatherApplication.toggleWindow.bind(weatherApplication),
        editable: []
      },
      {
        bindingId: "regenerate" /* regenerate */,
        name: "swr.keybindings.regenerate",
        // localized by Foundry
        hint: "swr.keybindings.regenerateHelp",
        // localized by Foundry
        onDown: weatherApplication.regenerateWeather.bind(weatherApplication),
        editable: []
      },
      {
        bindingId: "manualPause" /* manualPause */,
        name: "swr.keybindings.manualPause",
        // localized by Foundry
        hint: "swr.keybindings.manualPauseHelp",
        // localized by Foundry
        onDown: weatherApplication.manualPauseToggle.bind(weatherApplication),
        editable: []
      },
      {
        bindingId: "pauseFX" /* pauseFX */,
        name: "swr.keybindings.pauseFX",
        // localized by Foundry
        hint: "swr.keybindings.pauseFXHelp",
        // localized by Foundry
        onDown: weatherApplication.toggleFX.bind(weatherApplication),
        editable: []
      }
    ];
    for (let i = 0; i < keybindings.length; i++) {
      const binding = keybindings[i];
      game.keybindings.register(module_default.id, binding.bindingId, {
        name: binding.name,
        hint: binding.hint,
        onDown: binding.onDown,
        editable: binding.editable,
        precedence: CONST.KEYBINDING_PRECEDENCE.NORMAL
      });
    }
  }
};

// src/conditions/packSeeder.ts
var hashOf = (doc) => doc?.flags?.[MODULE_ID]?.hash;
function planPack(existing, wanted) {
  const have = new Map(existing.map((d) => [d.id, d.hash]));
  const wantedIds = new Set(wanted.map((d) => d._id));
  const create = wanted.filter((d) => have.get(d._id) !== hashOf(d));
  const stale = create.filter((d) => have.has(d._id)).map((d) => d._id);
  const extra = existing.filter((d) => !wantedIds.has(d.id)).map((d) => d.id);
  return { create, remove: [...stale, ...extra] };
}
async function seedOne({ pack: name, docs, documentName }) {
  const pack = game.packs?.get(`${MODULE_ID}.${name}`);
  if (!pack)
    return 0;
  const index = await pack.getIndex({ fields: [`flags.${MODULE_ID}.hash`] });
  const existing = Array.from(index).map((e) => ({ id: e._id, hash: e.flags?.[MODULE_ID]?.hash ?? e[`flags.${MODULE_ID}.hash`] }));
  const { create, remove } = planPack(existing, docs);
  if (!create.length && !remove.length)
    return 0;
  const wasLocked = !!pack.locked;
  if (wasLocked)
    await pack.configure({ locked: false });
  try {
    const cls = documentName === "Item" ? Item : RollTable;
    if (remove.length)
      await cls.deleteDocuments(remove, { pack: pack.collection });
    if (create.length)
      await cls.createDocuments(create.map((d) => foundry.utils.deepClone(d)), { pack: pack.collection, keepId: true });
  } finally {
    if (wasLocked)
      await pack.configure({ locked: true });
  }
  return create.length;
}
async function seedPacks() {
  if (game.system?.id !== SYSTEM_ID || !game.user?.isGM)
    return;
  const activeGM = game.users?.activeGM;
  if (activeGM && activeGM.id !== game.user.id)
    return;
  const written = await seedOne({ pack: ITEM_PACK, docs: CONDITIONS.map((c) => itemData(c)), documentName: "Item" }) + await seedOne({ pack: TABLE_PACK, docs: tableData(), documentName: "RollTable" });
  if (written)
    console.log(`${MODULE_ID} | compendiums updated (${written} documents)`);
}

// src/conditions/conditions.ts
var conditionOf = (item) => item?.flags?.[MODULE_ID]?.condition ?? null;
var actorItems = (actor) => actor?.items?.contents ?? Array.from(actor?.items ?? []);
var conditionItems = (actor, key) => actorItems(actor).filter((i) => conditionOf(i) === key);
var statusOf = (effect) => {
  const list = effect?.statuses ? Array.from(effect.statuses) : [];
  return list.find((s) => typeof s === "string" && s.startsWith(STATUS_PREFIX)) ?? null;
};
var report = (what) => (e) => ui.notifications?.error(`Night City Weather: ${what} failed (${e?.message ?? e})`);
var gmWhisper = () => ChatMessage.getWhisperRecipients("GM")?.map((u) => u.id) || [];
var SPEAKER = { alias: "Night City Weather" };
async function addCondition(actor, key) {
  const condition = conditionByKey(key);
  if (!actor || !condition || conditionItems(actor, key).length)
    return false;
  let data = null;
  try {
    const doc = await fromUuid(itemUuid(key));
    data = doc?.toObject?.() ?? null;
  } catch {
    data = null;
  }
  data ??= itemData(condition);
  delete data._id;
  foundry.utils.setProperty(data, "_stats.compendiumSource", itemUuid(key));
  await actor.createEmbeddedDocuments("Item", [data]);
  return true;
}
async function removeCondition(actor, key) {
  const ids = conditionItems(actor, key).map((i) => i.id);
  if (!ids.length)
    return false;
  await actor.deleteEmbeddedDocuments("Item", ids);
  return true;
}
async function toggleCondition(actor, key) {
  if (conditionItems(actor, key).length) {
    await removeCondition(actor, key);
    return false;
  }
  await addCondition(actor, key);
  return true;
}
function hudEntries(actor) {
  return CONDITIONS.map((c) => ({
    key: c.key,
    id: statusId(c.key),
    name: itemName(c),
    img: `${ICON_PATH}/${c.icon}.svg`,
    active: conditionItems(actor, c.key).length > 0
  }));
}
function decorateTokenHud(hud, root) {
  const actor = hud?.object?.actor;
  const tray = root?.querySelector?.(".status-effects:not(.pneuma-combat-menu)") ?? null;
  if (!actor || !tray)
    return;
  tray.querySelectorAll(`[data-status-id^="${STATUS_PREFIX}"], .ncw-status-group`).forEach((el) => el.remove());
  const entries = hudEntries(actor);
  const grouped = !!tray.dataset.pneumaGrouped;
  let container = tray;
  if (grouped) {
    const details = document.createElement("details");
    details.className = "pneuma-status-group ncw-status-group";
    details.open = entries.some((e) => e.active);
    const summary = document.createElement("summary");
    summary.textContent = "Night City Weather";
    container = document.createElement("div");
    container.className = "pneuma-status-grid";
    details.append(summary, container);
    tray.append(details);
  }
  for (const entry of entries) {
    const icon2 = document.createElement("img");
    icon2.className = `effect-control ncw-effect-control${entry.active ? " active" : ""}`;
    icon2.dataset.statusId = entry.id;
    icon2.src = entry.img;
    icon2.title = entry.name;
    icon2.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      void toggleCondition(actor, entry.key).then((active) => icon2.classList.toggle("active", active)).catch(report("toggle"));
    });
    icon2.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      event.stopPropagation();
    });
    container.append(icon2);
  }
}
function tokenAt(x, y) {
  const tokens = [...canvas?.tokens?.placeables ?? []].reverse();
  return tokens.find((t) => t.visible !== false && t.bounds?.contains?.(x, y)) ?? null;
}
function droppedCondition(data) {
  if (data?.type !== "Item" || typeof data.uuid !== "string")
    return null;
  const id2 = data.uuid.split(".").pop();
  if (data.uuid.startsWith(`Compendium.${MODULE_ID}.`))
    return conditionByItemId(id2)?.key ?? null;
  try {
    return conditionOf(fromUuidSync(data.uuid));
  } catch {
    return null;
  }
}
var SOCKET = `module.${MODULE_ID}`;
var cardOf = (message) => message?.flags?.[MODULE_ID]?.card ?? null;
var isActiveGM = () => !!game.user?.isGM && (!game.users?.activeGM || game.users.activeGM.id === game.user.id);
var cardQueue = Promise.resolve();
function updateCard(messageId, change) {
  const run = async () => {
    const message = game.messages?.get(messageId);
    const state = cardOf(message);
    if (!message || !state)
      return;
    const next = await change(state);
    if (!next)
      return;
    await message.update({ content: cardHtml(next), [`flags.${MODULE_ID}.card`]: next });
  };
  cardQueue = cardQueue.then(run, run);
  return cardQueue;
}
async function createCard(state, { gmOnly = false } = {}) {
  return ChatMessage.create({
    speaker: SPEAKER,
    content: cardHtml(state),
    flags: { [MODULE_ID]: { card: state } },
    ...gmOnly ? { whisper: gmWhisper() } : {}
  });
}
async function requestCheck(checkId) {
  if (!game.user?.isGM || !CHECKS[checkId])
    return null;
  return createCard(newCheckCard(checkId));
}
function rollingActor() {
  const token = (canvas?.tokens?.controlled ?? []).find((t) => t.actor?.isOwner);
  if (token)
    return { actor: token.actor, token };
  const actor = game.user?.character;
  return actor?.isOwner ? { actor, token: null } : null;
}
async function rollCheck(messageId, event = null) {
  const message = game.messages?.get(messageId);
  const state = cardOf(message);
  const check = CHECKS[state?.checkId];
  if (!check)
    return null;
  if (!game.user?.isGM && !game.users?.activeGM) {
    ui.notifications?.warn("Night City Weather: no GM is logged in, so this roll can't be added to the card. Try again when the GM is online.");
    return null;
  }
  const who = rollingActor();
  if (!who) {
    ui.notifications?.warn("Night City Weather: select your token (or have an assigned character) to roll.");
    return null;
  }
  const { actor } = who;
  const item = actorItems(actor).find((i) => String(i.type) === "skill" && String(i.name).toLowerCase() === check.skill.toLowerCase());
  if (!item?.createRoll) {
    ui.notifications?.warn(`Night City Weather: ${actor.name} has no ${check.skill} skill.`);
    return null;
  }
  let roll = item.createRoll("skill", actor);
  roll.rollTitle = `${check.skill} (DV${check.dv})`;
  if (!await roll.handleRollDialog({ type: "ncw-check", ctrlKey: !!event?.ctrlKey, metaKey: !!event?.metaKey }, actor, item))
    return null;
  if (typeof item.confirmRoll === "function")
    roll = await item.confirmRoll(roll);
  await roll.roll();
  const total = Number(roll.resultTotal);
  const detail = Number.isFinite(Number(roll.initialRoll)) ? `d10 ${roll.initialRoll}` : "";
  const result = { actorUuid: actor.uuid, name: actor.name, total, detail };
  if (game.user?.isGM)
    await updateCard(messageId, (s) => cardWithRoll(s, result));
  else
    game.socket?.emit(SOCKET, { type: "ncw-card-roll", messageId, result });
  return total;
}
async function rollTable(key) {
  const table = await fromUuid(tableUuid(key));
  if (!table?.draw) {
    ui.notifications?.warn("Night City Weather: the table compendium isn't ready yet (reload as GM).");
    return null;
  }
  return table.draw();
}
async function rollDice(formula) {
  const roll = await new Roll(formula).evaluate();
  try {
    await game.dice3d?.showForRoll?.(roll, game.user, true);
  } catch {
  }
  const dice = (roll.dice ?? []).flatMap((d) => (d.results ?? []).map((r) => r.result));
  return { total: Number(roll.total), formula, dice };
}
async function rollDamage(damageId) {
  if (!game.user?.isGM || !DAMAGE[damageId])
    return null;
  return createCard(newDamageCard(damageId, await rollDice(DAMAGE[damageId].formula)));
}
var hpOf = (actor) => Number(foundry.utils.getProperty(actor, "system.derivedStats.hp.value"));
var bodySP = (actor) => {
  try {
    return Number(actor?._getArmorValue?.("sp", "body")) || 0;
  } catch {
    return 0;
  }
};
async function applyDamage(actor, damageId, amount) {
  const damage = DAMAGE[damageId];
  if (!actor || !damage || !(amount > 0))
    throw new Error("nothing to apply");
  if (!actor.isOwner)
    throw new Error(`you don't own ${actor.name}`);
  const before = hpOf(actor);
  let through = amount;
  let ablated = false;
  if (damage.mode === "body") {
    const sp = bodySP(actor);
    through = Math.max(0, amount - sp);
    if (through > 0 && sp > 0 && typeof actor._ablateArmor === "function") {
      await actor._ablateArmor("body", 1);
      ablated = true;
    }
  }
  const after = before - through;
  if (through > 0)
    await actor.update({ "system.derivedStats.hp.value": after });
  return { before, after, ablated };
}
async function undoDamage(actor, application) {
  if (!actor)
    throw new Error("character not found");
  const lost = Number(application.before) - Number(application.after);
  if (lost > 0)
    await actor.update({ "system.derivedStats.hp.value": hpOf(actor) + lost });
  if (application.ablated && typeof actor._ablateArmor === "function")
    await actor._ablateArmor("body", -1);
}
async function applyInjuries(actor, checkId) {
  const check = CHECKS[checkId];
  if (!actor || !check?.injuries)
    return { names: [], itemIds: [] };
  if (!actor.isOwner)
    throw new Error(`you don't own ${actor.name}`);
  const names = [];
  const itemIds = [];
  for (const key of check.injuries) {
    const source = await fromUuid(CPR_UUID[key]);
    if (!source)
      throw new Error(`Cyberpunk RED item ${key} not found`);
    if (actorItems(actor).some((i) => i.name === source.name && String(i.type) === "criticalInjury"))
      continue;
    const data = source.toObject();
    delete data._id;
    const [created] = await actor.createEmbeddedDocuments("Item", [data]);
    names.push(source.name);
    if (created?.id)
      itemIds.push(created.id);
  }
  return { names, itemIds };
}
async function cardAction(messageId, button) {
  const action = button.dataset.ncwCard ?? "";
  const rowId = button.dataset.row ?? "";
  const message = game.messages?.get(messageId);
  const state = cardOf(message);
  const row = state?.rows?.find((r) => r.id === rowId);
  if (action === "roll") {
    await rollCheck(messageId);
    return;
  }
  if (!game.user?.isGM || !state || !row)
    return;
  if (action === "damage") {
    const damage = await rollDice(DAMAGE[state.damageId].formula);
    await updateCard(messageId, (s) => cardWithDamage(s, rowId, damage));
  } else if (action === "apply") {
    const target = button.dataset.target ?? "selected";
    const actors = target === "selected" ? (canvas?.tokens?.controlled ?? []).map((t) => t.actor).filter(Boolean) : [await fromUuid(target)].filter(Boolean);
    if (!actors.length) {
      ui.notifications?.warn("Night City Weather: select the token(s) to apply the damage to.");
      return;
    }
    for (const actor of actors) {
      const result = await applyDamage(actor, state.damageId, Number(row.damage?.total));
      await updateCard(messageId, (s) => cardWithApplication(s, rowId, { actorUuid: actor.uuid, name: actor.name, ...result }));
    }
  } else if (action === "undo") {
    const application = row.applied?.find((a) => a.id === button.dataset.app);
    if (!application || application.undone)
      return;
    await undoDamage(await fromUuid(application.actorUuid), application);
    await updateCard(messageId, (s) => cardWithUndo(s, rowId, application.id));
  } else if (action === "injuries") {
    const result = await applyInjuries(await fromUuid(row.actorUuid), state.checkId);
    await updateCard(messageId, (s) => cardWithInjuries(s, rowId, result));
  } else if (action === "undo-injuries") {
    const actor = await fromUuid(row.actorUuid);
    const ids = (row.injuries?.itemIds ?? []).filter((id2) => actor?.items?.get?.(id2) ?? actorItems(actor).some((i) => i.id === id2));
    if (ids.length)
      await actor.deleteEmbeddedDocuments("Item", ids);
    await updateCard(messageId, (s) => cardWithInjuriesUndone(s, rowId));
  }
}
function bindChatButtons(message, html) {
  const root = html?.[0] ?? html ?? null;
  if (!root?.querySelectorAll)
    return;
  const on = (selector, gmOnly, handler, what) => {
    for (const button of Array.from(root.querySelectorAll(selector))) {
      if (gmOnly && !game.user?.isGM) {
        button.remove();
        continue;
      }
      button.addEventListener("click", (event) => {
        event.preventDefault();
        button.disabled = true;
        void handler(button, event).catch(report(what)).finally(() => {
          button.disabled = false;
        });
      });
    }
  };
  on("[data-ncw-request]", true, (b) => requestCheck(b.dataset.ncwRequest ?? ""), "check request");
  on("[data-ncw-table]", true, (b) => rollTable(b.dataset.ncwTable ?? ""), "table roll");
  on("[data-ncw-damage-roll]", true, (b) => rollDamage(b.dataset.ncwDamageRoll ?? ""), "damage roll");
  on("[data-ncw-card].ncw-gm", true, (b) => cardAction(message?.id, b), "card action");
  on("[data-ncw-card]:not(.ncw-gm)", false, (b, e) => b.dataset.ncwCard === "roll" ? rollCheck(message?.id, e) : cardAction(message?.id, b), "check roll");
}
async function renameLegacyConditions() {
  if (!isActiveGM())
    return 0;
  const actors = [...game.actors ?? []];
  for (const scene of game.scenes ?? [])
    for (const token of scene.tokens ?? [])
      if (!token.actorLink && token.actor)
        actors.push(token.actor);
  let renamed = 0;
  for (const actor of actors) {
    const updates = actorItems(actor).filter((i) => conditionOf(i) && String(i.name).startsWith(LEGACY_PREFIX)).map((i) => {
      const condition = conditionByKey(conditionOf(i) ?? "");
      const name = condition ? itemName(condition) : String(i.name).slice(LEGACY_PREFIX.length);
      const effects = Array.from(i.effects ?? []).map((e) => ({ _id: e.id ?? e._id, name }));
      return { _id: i.id, name, ...effects.length ? { effects } : {} };
    });
    if (!updates.length)
      continue;
    await actor.updateEmbeddedDocuments("Item", updates);
    renamed += updates.length;
  }
  if (renamed)
    console.log(`${MODULE_ID} | renamed ${renamed} condition item(s) on actors`);
  return renamed;
}
function registerSocket() {
  game.socket?.on?.(SOCKET, (packet) => {
    if (packet?.type !== "ncw-card-roll" || !isActiveGM())
      return;
    void updateCard(packet.messageId, (s) => cardWithRoll(s, packet.result)).catch(report("card update"));
  });
}
function registerConditions() {
  if (game.system?.id !== SYSTEM_ID)
    return;
  CONFIG.statusEffects = CONFIG.statusEffects.filter((s) => !String(s?.id ?? "").startsWith(STATUS_PREFIX));
  Hooks.once("ready", () => {
    registerSocket();
    void seedPacks().catch(report("compendium setup"));
  });
  Hooks.on("preCreateActiveEffect", (effect, _data, _options, userId) => {
    const condition = conditionByStatus(statusOf(effect) ?? "");
    const actor = effect.parent;
    if (!condition || !(actor instanceof Actor))
      return;
    if (userId === game.user?.id)
      void toggleCondition(actor, condition.key).catch(report("toggle"));
    return false;
  });
  Hooks.on("updateActiveEffect", (effect, changes, _options, userId) => {
    const item = effect.parent;
    if (changes?.disabled !== true || userId !== game.user?.id || !conditionOf(item) || !(item?.parent instanceof Actor))
      return;
    void item.delete().catch(report("remove"));
  });
  Hooks.on("preCreateItem", (item) => {
    const key = conditionOf(item);
    if (!key || !(item.parent instanceof Actor))
      return;
    if (conditionItems(item.parent, key).length) {
      ui.notifications?.info(`${item.parent.name} already has ${item.name}.`);
      return false;
    }
  });
  Hooks.on("createItem", async (item, _options, userId) => {
    const condition = conditionByKey(conditionOf(item) ?? "");
    if (!condition || userId !== game.user?.id || !(item.parent instanceof Actor))
      return;
    await ChatMessage.create({
      speaker: SPEAKER,
      whisper: gmWhisper(),
      content: promptHtml(condition, item.parent.name)
    });
  });
  Hooks.on("dropCanvasData", (_canvas, data) => {
    const key = droppedCondition(data);
    if (!key)
      return;
    const token = tokenAt(data.x, data.y);
    if (!token?.actor)
      return;
    if (!token.actor.isOwner) {
      ui.notifications?.warn(`You don't own ${token.name}.`);
      return false;
    }
    void addCondition(token.actor, key).catch(report("add"));
    return false;
  });
  Hooks.on("renderTokenHUD", (hud, html) => {
    const root = html?.[0] ?? html ?? null;
    if (root)
      queueMicrotask(() => decorateTokenHud(hud, root));
  });
  Hooks.on("renderChatMessage", (message, html) => bindChatButtons(message, html));
}

// src/main.ts
var simpleCalendarInstalled = false;
var SC_CLASS_FOR_COMPACT_BUTTON_WRAPPER = "fsc-pj";
var SC_MINIMUM_VERSION = "2.4.0";
var SC_PREFERRED_VERSION = "2.4.18";
Hooks.once("devModeReady", async (api) => {
  if (typeof api?.registerPackageDebugFlag === "function")
    api.registerPackageDebugFlag(module_default.id, "boolean");
});
Hooks.once("init", async () => {
  ModuleSettings.registerSettings();
  registerConditions();
  updateWeatherEffects(new WeatherEffects());
  updateWeatherApplication(new WeatherApplication());
  KeyBindings.register();
  const module = game.modules.get(module_default.id);
  if (module) {
    module.api = {
      runWeather: function() {
        weatherApplication.setSpecificWeather();
      },
      regenerate: function() {
        return weatherApplication.regenerateWeather();
      },
      // Night City conditions (macro-friendly; also used by the code-level tests)
      requestCheck,
      rollCheck,
      toggleCondition,
      hudEntries,
      rollTable,
      rollDamage,
      applyDamage,
      undoDamage,
      applyInjuries,
      soundReport,
      fxReport: () => weatherEffects.report(),
      renameLegacyConditions,
      endStrangeEvent: function(key) {
        return weatherApplication.endStrangeEvent(key);
      },
      debugOutput: function() {
        weatherApplication.debugOutput();
      }
    };
  }
});
Hooks.once("ready", async () => {
  checkDependencies();
  const displayOptions = ModuleSettings.get("displayOptions" /* displayOptions */) ?? {};
  if (!displayOptions.volumeFixed) {
    const volume = Number(ModuleSettings.get("soundVolume" /* soundVolume */));
    if (!(volume > 1))
      await ModuleSettings.set("soundVolume" /* soundVolume */, DEFAULT_MASTER_VOLUME);
    await ModuleSettings.set("displayOptions" /* displayOptions */, { ...displayOptions, volumeFixed: true });
  }
  if (isClientGM() && (!game.users?.activeGM || game.users.activeGM.id === game.user?.id)) {
    if (ModuleSettings.get("previousVersion" /* previousVersion */) !== module_default.version) {
      const { merged, added } = mergeLegacyRecords(ModuleSettings.get("nightCityRecords" /* nightCityRecords */), ModuleSettings.get("records" /* legacyRecords */));
      if (added > 0)
        await ModuleSettings.set("nightCityRecords" /* nightCityRecords */, merged);
      await renameLegacyConditions().catch((e) => console.error(`${module_default.id} | condition rename failed`, e));
      await ModuleSettings.set("previousVersion" /* previousVersion */, module_default.version);
    }
    if (!simpleCalendarInstalled)
      ui.notifications?.error("Night City Weather needs Simple Calendar (v2.4.18) for date-based weather.");
  }
  if (!simpleCalendarInstalled) {
    await initSounds();
    weatherApplication.ready();
  }
});
Hooks.once("i18nInit", async () => {
  initializeLocalizedText();
  if (weatherApplication)
    weatherApplication.render();
});
Hooks.on("updateSetting", async (setting) => {
  if (!isClientGM() && setting.key === module_default.id + "." + "lastWeatherData" /* lastWeatherData */)
    await weatherApplication.setWeather();
});
Hooks.on("canvasInit", async (canvas2) => {
  SceneSettings.currentScene = canvas2.scene;
});
Hooks.on("canvasReady", () => {
  weatherEffects?.sceneChanged();
});
Hooks.on("getSceneControlButtons", (controls) => {
  // v13.3: V13 passes controls as an object keyed by name, and tools as an object keyed by name
  // (V12: arrays). Buttons use onChange (onClick is deprecated since V13).
  if (weatherApplication?.attachedMode)
    return;
  if (isClientGM() || ModuleSettings.get("dialogDisplay" /* dialogDisplay */)) {
    const noteControls = Array.isArray(controls) ? controls.find((c) => c.name === "notes") : controls?.notes;
    if (!noteControls?.tools)
      return;
    const tool = {
      name: "simple-weather-night-city",
      title: "swr.labels.openButton",
      // localized by Foundry
      icon: "fas swr-icon",
      button: true,
      onChange: () => {
        if (weatherApplication)
          weatherApplication.showWindow();
      }
    };
    if (Array.isArray(noteControls.tools)) {
      tool.onClick = tool.onChange;
      delete tool.onChange;
      noteControls.tools.push(tool);
    } else {
      tool.order = Object.keys(noteControls.tools).length;
      noteControls.tools[tool.name] = tool;
    }
  }
});
Hooks.on("renderSceneConfig", async (app, element) => {
  if (!isClientGM())
    return;
  if (!ModuleSettings.get("FXByScene" /* FXByScene */))
    return;
  // v13.3: V13's SceneConfig is an ApplicationV2 sheet: the scene is app.document (no app.object) and
  // element is an HTMLElement (no element[0]). Without this the checkbox read and wrote the scene
  // shown on the canvas instead of the scene being edited.
  const editedScene = app.document ?? app.object;
  if (!editedScene)
    return;
  const html = element instanceof HTMLElement ? element : element?.[0];
  if (!html || html.querySelector("#swr-scene-fx-active"))
    return;
  const storedFX = editedScene.getFlag(module_default.id, "swr-fxActive" /* fxActive */);
  const currentSceneFX = storedFX ?? SceneSettings.params.find((p) => p.settingID === "swr-fxActive")?.default;
  const injection = `
  <style> .swr-scene-config {
      border: 1px solid #999;
      border-radius: 8px;
      margin: 8px 0;
      padding: 0 15px 5px 15px;
  }</style>
  <fieldset class="swr-scene-config">
    <legend><span>Night City Weather</span></legend>
    <div class="form-group">
      <label>FX on</label>
      <input
        type="checkbox"
        id="swr-scene-fx-active"
        name="flags.simple-weather-night-city.swr-fxActive"
        ${currentSceneFX ? "checked" : ""}>
      <p class="notes">Should FX be used on this scene?</p>
    </div>
  </fieldset>`;
  const formGroup = html.querySelector('select[name="weather"]')?.closest(".form-group");
  if (!formGroup)
    throw new Error("Format of SceneConfig sheet invalid");
  formGroup.insertAdjacentHTML("afterend", injection);
  const checkbox = html.querySelector("#swr-scene-fx-active");
  if (checkbox) {
    checkbox.addEventListener("change", async (event) => {
      // v13.4 (Kieran, 2026-12-20): on the scene shown on the canvas the box acts at once (live FX).
      // On any other scene it waits for Save: the box's name puts it in the form, so Save writes the
      // flag and closing without saving changes nothing.
      if (editedScene !== canvas?.scene)
        return;
      await weatherEffects.setFxActive(checkbox.checked);
      weatherApplication.render();
    });
  }
  app.setPosition({ height: "auto" });
});
var compactPlaced = false;
function placeCompactCalendarOnce(application, html) {
  if (compactPlaced || html.find(`.${SC_CLASS_FOR_COMPACT_BUTTON_WRAPPER}`).length === 0)
    return;
  compactPlaced = true;
  let remember = false;
  try {
    remember = !!game.settings.get(game.modules.get("foundryvtt-simple-calendar")?.active ? "foundryvtt-simple-calendar" : "foundryvtt-simple-calendar-reborn", "remember-compact-position");
  } catch {
    remember = false;
  }
  const displayOptions = ModuleSettings.get("displayOptions" /* displayOptions */) ?? {};
  if (remember && displayOptions.compactPlaced)
    return;
  setTimeout(() => {
    const el = application?.element?.[0] ?? html[0];
    if (!el)
      return;
    const box = el.getBoundingClientRect();
    const sidebar = document.getElementById("sidebar")?.getBoundingClientRect();
    const weather = document.getElementById("swr-container");
    const weatherHeight = weatherApplication.attachedMode && weather ? weather.getBoundingClientRect().height : 0;
    const margin = 10;
    const right = (sidebar && sidebar.width > 0 ? sidebar.left : window.innerWidth) - margin;
    const left = Math.max(margin, Math.round(right - box.width));
    const top = Math.max(margin, Math.round(window.innerHeight - margin - weatherHeight - box.height));
    if (typeof application?.setPosition === "function")
      application.setPosition({ left, top });
    else {
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
    }
    weatherApplication.calendarMoved();
    if (!displayOptions.compactPlaced)
      void ModuleSettings.set("displayOptions" /* displayOptions */, { ...weatherApplication.displayOptions, compactPlaced: true });
  }, 100);
}
function checkDependencies() {
  // V13 patch (Mournfall CPR): accept Simple Calendar Reborn (V13 fork, same API) when the original is absent.
  const module = (game.modules.get("foundryvtt-simple-calendar")?.active ? game.modules.get("foundryvtt-simple-calendar") : game.modules.get("foundryvtt-simple-calendar-reborn"));
  const scVersion = module?.version;
  if (!module || !module?.active || !scVersion) {
    if (isClientGM()) {
      if (ModuleSettings.get("attachToCalendar" /* attachToCalendar */)) {
        ui.notifications?.warn(`Simple Weather is set to "Attached Mode" in settings but Simple Calendar is not installed.  This will keep it from displaying at all.  You should turn off that setting if this isn't intended.`);
      }
      if (ModuleSettings.get("outputDateToChat" /* outputDateToChat */)) {
        ui.notifications?.error('Simple Weather cannot output dates to chat without Simple Calendar. Please install and enable Simple Calendar or disable "output date to chat" in the settings.');
      }
    }
    simpleCalendarInstalled = false;
    return;
  }
  const meetsMinimumVersion = scVersion === SC_MINIMUM_VERSION || VersionUtils.isMoreRecent(scVersion, SC_MINIMUM_VERSION);
  if (!meetsMinimumVersion) {
    simpleCalendarInstalled = false;
    if (isClientGM()) {
      ui.notifications?.error(`Simple Calendar found, but version prior to v${SC_MINIMUM_VERSION}. Make sure the latest version of Simple Calendar is installed.`);
      ui.notifications?.error("Version found: " + scVersion);
    }
  } else if (scVersion && scVersion !== SC_PREFERRED_VERSION && !game.modules.get("foundryvtt-simple-calendar-reborn")?.active) {
    simpleCalendarInstalled = true;
    if (isClientGM()) {
      ui.notifications?.error(`This version of Simple Weather only fully supports Simple Calendar v${SC_PREFERRED_VERSION}. "Attached mode" is unlikely to work properly.`);
      ui.notifications?.error("Version found: " + scVersion);
    }
  } else {
    simpleCalendarInstalled = true;
  }
}
Hooks.once(SimpleCalendar.Hooks.Init, async () => {
  if (simpleCalendarInstalled) {
    weatherApplication.simpleCalendarInstalled();
    if (ModuleSettings.get("dialogDisplay" /* dialogDisplay */) || isClientGM()) {
      weatherApplication.activateCalendar();
      const timestamp = SimpleCalendar.api.timestamp();
      weatherApplication.updateDateTime(SimpleCalendar.api.timestampToDate(timestamp), timestamp);
    }
    allowSeasonSync();
    await initSounds();
    weatherApplication.ready();
    Hooks.on("updateWorldTime", (timestamp) => {
      weatherApplication.updateDateTime(SimpleCalendar.api.timestampToDate(timestamp), timestamp);
    });
  }
  if (weatherApplication.attachedMode) {
    if (isClientGM() || ModuleSettings.get("dialogDisplay" /* dialogDisplay */)) {
      SimpleCalendar.api.addSidebarButton("Simple Weather", "fa-cloud-sun", "", false, () => weatherApplication.toggleAttachModeHidden());
    }
    Hooks.on("closeMainApp", () => setTimeout(() => weatherApplication.calendarMoved(), 50));
    Hooks.on("renderMainApp", (_application, html) => {
      setTimeout(() => weatherApplication.calendarMoved(), 0);
      placeCompactCalendarOnce(_application, html);
      const compactMode = html.find(`.${SC_CLASS_FOR_COMPACT_BUTTON_WRAPPER}`).length > 0;
      if (compactMode) {
        weatherApplication.render();
        if (html.find("#swr-fsc-compact-open").length === 0) {
          const newButton = `
          <div id="swr-fsc-compact-open" style="margin-left: 8px; cursor: pointer; ">
            <div data-tooltip="Simple Weather" style="color:var(--compact-header-control-grey);">    
              <span class="fa-solid fa-cloud-sun"></span>
            </div>
          </div>
          `;
          html.find(`.${SC_CLASS_FOR_COMPACT_BUTTON_WRAPPER}`).append(newButton);
          html.find("#swr-fsc-compact-open").on("click", () => {
            weatherApplication.toggleAttachModeHidden();
          });
        }
      } else {
        weatherApplication.render();
      }
    });
  }
});
export {
  cardAction as _cardAction,
  simpleCalendarInstalled,
  weatherApplication,
  weatherEffects
};
