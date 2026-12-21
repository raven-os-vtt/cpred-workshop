// CPR V13 Fixes
// Fix 4: creating an actor through RED's own classes always returns the new actor.
//
// Problem: in Cyberpunk RED-Core 0.93.2 (same code in 0.92.4), `Actor.implementation.create(data)`
// creates the actor but can resolve to `undefined`:
//   - containers: `CPRContainerActor.create` awaits `super.create()` but has no `return`.
//   - mooks, Black ICE, demons: their `create` calls `super.create()` with no `await` and no
//     `return`, so the promise resolves before the actor even exists.
//   - new characters (no `system` in the data): `CPRActor.create` ends with
//     `return actor.update(...)`, and Foundry's update returns `undefined` when nothing changed.
// `Actor.implementation` is what Foundry's Create Actor dialog and many modules use (Pneuma Crew
// Tools: new headquarters and "Upgrade Projects" containers; Monk's Active Tiles). Crew Tools'
// `headquarters.save({name})` then fails with "Cannot read properties of undefined (reading 'delete')".
// Plain `Actor.create(...)` is not affected (it skips RED's create code entirely).
//
// Rule: wrap `create` on each RED actor class that defines one. The outermost call adds a unique
// marker to the create options; the `createActor` hook sees the marker and hands that actor back.
// If RED's create returns nothing, the wrapper returns that actor (waiting up to 15 s for it when
// RED didn't await the creation). Nested calls (a subclass calling `super.create`) pass straight
// through. RED's own create logic is unchanged. Arrays and calls that already return a document
// are passed through untouched.
//
// End condition: remove when RED-Core's actor classes return the created actor from `create`.

const MODULE = "cpr-v13-fixes";
const PATCHED = Symbol.for("cpr-v13-fixes.actorCreateReturn");
const TOKEN_KEY = "cprV13CreateToken";
const WAIT_MS = 15000;
const RED_ACTOR_FILES = ["cpr-actor.js", "cpr-character.js", "cpr-mook.js", "cpr-container.js", "cpr-black-ice.js", "cpr-demon.js"];

// token -> { actor, resolve, promise }
const pending = new Map();

Hooks.on("createActor", (actor, options) => {
  const entry = pending.get(options?.[TOKEN_KEY]);
  if (entry && !entry.actor) {
    entry.actor = actor;
    entry.resolve(actor);
  }
});

function wrapCreate(cls) {
  if (!cls || !Object.hasOwn(cls, "create")) return false;
  if (Object.hasOwn(cls, PATCHED)) return true;
  const original = cls.create;

  const wrapped = async function (data, options = {}, ...rest) {
    // Arrays, odd input, and nested calls from a subclass's create: leave to RED.
    if (Array.isArray(data) || data === null || typeof data !== "object" || options?.[TOKEN_KEY]) {
      return original.call(this, data, options, ...rest);
    }
    const token = foundry.utils.randomID();
    const entry = { actor: null };
    entry.promise = new Promise(resolve => { entry.resolve = resolve; });
    pending.set(token, entry);
    try {
      const result = await original.call(this, data, { ...options, [TOKEN_KEY]: token }, ...rest);
      if (result instanceof foundry.abstract.Document) return result;
      let actor = entry.actor;
      if (!actor) {
        let timer;
        actor = await Promise.race([
          entry.promise,
          new Promise(resolve => { timer = setTimeout(() => resolve(null), WAIT_MS); })
        ]);
        clearTimeout(timer);
      }
      return (actor && (game.actors.get(actor.id) ?? actor)) ?? result;
    } finally {
      pending.delete(token);
    }
  };
  Object.defineProperty(cls, "create", { value: wrapped, writable: true, configurable: true });
  Object.defineProperty(cls, PATCHED, { value: true });
  return true;
}

async function installCreateFix() {
  if (game.system.id !== "cyberpunk-red-core") return;
  const base = foundry.utils.getRoute(`systems/${game.system.id}/modules/actor`) + "/";
  const patched = [];
  const missing = [];
  for (const file of RED_ACTOR_FILES) {
    try {
      const cls = (await import(base + file)).default;
      if (wrapCreate(cls)) patched.push(cls.name);
    } catch (err) {
      missing.push(file);
      console.warn(`${MODULE} | actor create fix: could not load ${file}`, err);
    }
  }
  if (!missing.length) {
    console.log(`${MODULE} | actor create fix installed on ${patched.join(", ")}`);
  } else {
    const msg = `${MODULE}: actor create fix only partly installed (missing ${missing.join(", ")}). Creating actors from code may return nothing.`;
    console.warn(msg);
    Hooks.once("ready", () => { if (game.user.isGM) ui.notifications.warn(msg, { permanent: true }); });
  }
}

Hooks.once("init", installCreateFix);
