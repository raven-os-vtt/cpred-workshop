// CPR V13 Fixes
// Fix 2: never delete a spare ammo stack together with the gun that has it loaded.
//
// Why: in Cyberpunk RED-Core 0.93.x a loaded weapon points at an ammo item (its "installed" ammo).
// That item is the actor's normal spare stack: the rounds in the gun are the magazine value, the
// stack amount is the spares. When a loaded gun is dropped into a locker that already holds the
// same ammo, the gun is linked to the locker's spare stack. RED then deletes that whole stack when
// the gun is removed with the container "take" button, sold to a vendor, or deleted with
// "delete installed items" ticked. (RED's own drag-and-drop already keeps stacks with rounds in
// them; this applies the same rule to every other path.)
//
// Rule: when an Item deletion includes a gun AND an ammo stack loaded in it, and that stack still
// has rounds (amount > 0), the stack is kept and only unlinked from the deleted gun. Deleting an
// ammo stack on its own still works as before, and empty (amount 0) placeholder stacks are still
// deleted with their gun.

const MODULE = "cpr-v13-fixes";
const PATCHED = Symbol.for("cpr-v13-fixes.ammoGuard");

function sparesToKeep(actor, ids) {
  const requested = new Set(ids);
  const keep = [];
  for (const id of ids) {
    const item = actor.items.get(id);
    if (item?.type !== "ammo") continue;
    const amount = Number.parseInt(item.system?.amount, 10);
    if (!(amount > 0)) continue;
    const parentIds = actor.items
      .filter(p => requested.has(p.id) && p.id !== id && p.system?.installedItems?.list?.includes(id))
      .map(p => p.id);
    if (parentIds.length) keep.push({ item, amount, parentIds });
  }
  return keep;
}

// RED has two actor classes with their own deleteEmbeddedDocuments: CPRActor (characters, mooks)
// and CPRContainerActor (lockers, stashes, shops). CONFIG.Actor.documentClass is a Proxy, so the
// classes are imported from RED's own files (the same module instances RED already loaded).
const RED_ACTOR_FILES = ["cpr-actor.js", "cpr-container.js"];

function wrapDelete(cls) {
  const proto = cls?.prototype;
  if (!proto || !Object.hasOwn(proto, "deleteEmbeddedDocuments")) return false;
  if (Object.hasOwn(proto, PATCHED)) return true;
  const original = proto.deleteEmbeddedDocuments;

  proto.deleteEmbeddedDocuments = async function (embeddedName, ids, ...rest) {
    const options = rest[0];
    if (embeddedName !== "Item" || !Array.isArray(ids) || options?.cprIsMigrating) {
      return original.call(this, embeddedName, ids, ...rest);
    }
    const keep = sparesToKeep(this, ids);
    if (!keep.length) return original.call(this, embeddedName, ids, ...rest);

    const keepIds = new Set(keep.map(k => k.item.id));
    const result = await original.call(this, embeddedName, ids.filter(id => !keepIds.has(id)), ...rest);

    // The gun is gone: remove it from the kept stack's "installed in" list.
    const updates = [];
    for (const { item, parentIds } of keep) {
      if (!this.items.has(item.id)) continue;
      const installedIn = (item.system.installedIn ?? []).filter(pid => !parentIds.includes(pid) || this.items.has(pid));
      if (installedIn.length !== (item.system.installedIn ?? []).length) {
        updates.push({ _id: item.id, "system.installedIn": installedIn });
      }
    }
    if (updates.length) await this.updateEmbeddedDocuments("Item", updates);

    const kept = keep.map(k => `${k.item.name} ×${k.amount}`).join(", ");
    console.log(`${MODULE} | ammo guard: kept ${kept} on ${this.name}`);
    return result;
  };
  Object.defineProperty(proto, PATCHED, { value: true });
  return true;
}

async function installAmmoGuard() {
  if (game.system.id !== "cyberpunk-red-core") return;
  const base = foundry.utils.getRoute(`systems/${game.system.id}/modules/actor`) + "/";
  const patched = [];
  for (const file of RED_ACTOR_FILES) {
    try {
      const cls = (await import(base + file)).default;
      if (wrapDelete(cls)) patched.push(cls.name);
    } catch (err) {
      console.warn(`${MODULE} | ammo guard: could not load ${file}`, err);
    }
  }
  if (patched.length === RED_ACTOR_FILES.length) {
    console.log(`${MODULE} | ammo guard installed on ${patched.join(", ")}`);
  } else {
    const msg = `${MODULE}: ammo guard only partly installed (${patched.join(", ") || "none"}). Spare ammo in lockers may not be protected.`;
    console.warn(msg);
    Hooks.once("ready", () => { if (game.user.isGM) ui.notifications.warn(msg, { permanent: true }); });
  }
}

Hooks.once("init", installAmmoGuard);
