// CPR V13 Fixes
// Fix 3: cyberware stored inside a gear container no longer breaks attacks.
//
// Why: RED-Core 0.93.2's CyberwareDataModel#isInstalledInActor walks up "installed in" links
// assuming every parent is cyberware (it reads parent.system.installedIn[0]). Gear containers
// such as Ivars' "ChipVault by SecSystems" hold cyberware (Memory Chips) but have no
// installedIn, so the walk throws "Cannot read properties of undefined (reading '0')".
// Pneuma Combat Tools 2.0.8 checks isInstalledInActor for every cyberware item before it opens
// an attack, so that error stopped every sheet attack for that character.
//
// Rule (same answer RED gives whenever the walk succeeds): walk up through parents that exist on
// the actor; stop at the first parent with no "installed in" link (or a loop) and return whether
// that top item counts as installed. A chip in a ChipVault (gear, not installed) is therefore
// "not installed in the actor", which is what RED intends.

const MODULE = "cpr-v13-fixes";
const PATCHED = Symbol.for("cpr-v13-fixes.cyberwareGuard");

function isInstalledInActor() {
  const item = this.parent;
  if (!item?.isEmbedded) return undefined;
  const actor = item.actor;
  const seen = new Set();
  let top = item;
  while (top && !seen.has(top.id)) {
    seen.add(top.id);
    const parentId = Array.isArray(top.system?.installedIn) ? top.system.installedIn[0] : undefined;
    const parent = parentId ? actor?.items.get(parentId) : null;
    if (!parent) break;
    top = parent;
  }
  return !!top?.system?.isInstalled;
}

async function installCyberwareGuard() {
  if (game.system.id !== "cyberpunk-red-core") return;
  const url = foundry.utils.getRoute(`systems/${game.system.id}/modules/datamodels/item/cyberware-datamodel.js`);
  try {
    const cls = (await import(url)).default;
    const proto = cls?.prototype;
    const desc = proto && Object.getOwnPropertyDescriptor(proto, "isInstalledInActor");
    if (!desc?.get) throw new Error("isInstalledInActor getter not found");
    if (Object.hasOwn(proto, PATCHED)) return;
    Object.defineProperty(proto, "isInstalledInActor", { get: isInstalledInActor, configurable: true });
    Object.defineProperty(proto, PATCHED, { value: true });
    console.log(`${MODULE} | cyberware guard installed on ${cls.name}`);
  } catch (err) {
    const msg = `${MODULE}: cyberware guard not installed (${err.message}). Characters with cyberware in gear containers may not be able to attack.`;
    console.warn(msg, err);
    Hooks.once("ready", () => { if (game.user.isGM) ui.notifications.warn(msg, { permanent: true }); });
  }
}

Hooks.once("init", installCyberwareGuard);
