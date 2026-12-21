// CPR V13 Fixes
// Fix 5: a new container keeps the ownership and container type its creator asked for.
//
// Problem: in Cyberpunk RED-Core 0.93.2 (same code in 0.92.4), `CPRContainerActor.create` always
// stamps its "new container" defaults, whatever the caller asked for:
//   - with no `system` in the data, it replaces `ownership` with `{ default: 3 }` (every player
//     an Owner) and sets the token to neutral;
//   - always, it then calls `setContainerType("shop")`, which turns off items-free and the player
//     create/delete/modify/move permissions and turns on players-sell.
// That's right for an empty container made from the sidebar, but wrong when a module or a
// duplicate/import says what it wants. Pneuma Crew Tools creates headquarters storage as a
// "stash" with default ownership 2; it came out as a shop every player owns, so taking gear out
// of HQ storage would cost money. Duplicating a stash locker gives a shop the same way.
//
// Rule: only where the caller gave them, keep the caller's choices:
//   - caller gave `ownership` (and no `system`): pass an empty `system` so RED skips its
//     ownership/token defaults (token stays neutral unless the caller set a disposition);
//   - caller gave flags["cyberpunk-red-core"]["container-type"]: RED's `setContainerType("shop")`
//     for that new actor is replaced by `setContainerType(<caller's type>)`, so RED sets the
//     matching permission flags for that type.
// Containers made from the sidebar (name and type only) are unchanged: still a shop owned by all.
//
// End condition: remove when RED-Core applies its container defaults only where the data has none.

const MODULE = "cpr-v13-fixes";
const PATCHED = Symbol.for("cpr-v13-fixes.containerCreateDefaults");
const KEEP_KEY = "cprV13KeepContainerType";
const SYSTEM_ID = "cyberpunk-red-core";

// actor id -> container type its creator asked for (set by the createActor hook below)
const keepType = new Map();

Hooks.on("createActor", (actor, options) => {
  const type = options?.[KEEP_KEY];
  if (type && actor?.type === "container") keepType.set(actor.id, type);
});

function wrapContainer(cls) {
  if (!cls || !Object.hasOwn(cls, "create") || !cls.prototype?.setContainerType) return false;
  if (Object.hasOwn(cls, PATCHED)) return true;

  const originalCreate = cls.create;
  const createWrapper = async function (data, options = {}, ...rest) {
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return originalCreate.call(this, data, options, ...rest);
    }
    let createData = data;
    let createOptions = options;
    // Keep the caller's ownership: with a `system` present RED leaves ownership and token alone.
    if (data.system === undefined && data.ownership && typeof data.ownership === "object") {
      createData = {
        ...data,
        system: {},
        prototypeToken: { disposition: 0, ...(data.prototypeToken ?? {}) }
      };
    }
    // Keep the caller's container type.
    const askedType = foundry.utils.getProperty(data, `flags.${SYSTEM_ID}.container-type`);
    if (typeof askedType === "string" && askedType) {
      createOptions = { ...options, [KEEP_KEY]: askedType };
    }
    return originalCreate.call(this, createData, createOptions, ...rest);
  };

  const originalSetType = cls.prototype.setContainerType;
  const setTypeWrapper = async function (containerType, ...rest) {
    const asked = keepType.get(this.id);
    if (asked !== undefined) {
      keepType.delete(this.id);
      // RED's create always asks for "shop"; use the creator's type instead.
      if (containerType === "shop") return originalSetType.call(this, asked, ...rest);
    }
    return originalSetType.call(this, containerType, ...rest);
  };

  Object.defineProperty(cls, "create", { value: createWrapper, writable: true, configurable: true });
  Object.defineProperty(cls.prototype, "setContainerType", { value: setTypeWrapper, writable: true, configurable: true });
  Object.defineProperty(cls, PATCHED, { value: true });
  return true;
}

async function installContainerDefaultsFix() {
  if (game.system.id !== SYSTEM_ID) return;
  const url = foundry.utils.getRoute(`systems/${SYSTEM_ID}/modules/actor/cpr-container.js`);
  try {
    const cls = (await import(url)).default;
    if (!wrapContainer(cls)) throw new Error("CPRContainerActor.create or setContainerType not found");
    console.log(`${MODULE} | container create defaults fix installed on ${cls.name}`);
  } catch (err) {
    const msg = `${MODULE}: container create defaults fix not installed (${err.message}). New containers made by modules may become shops owned by every player.`;
    console.warn(msg, err);
    Hooks.once("ready", () => { if (game.user.isGM) ui.notifications.warn(msg, { permanent: true }); });
  }
}

Hooks.once("init", installContainerDefaultsFix);
