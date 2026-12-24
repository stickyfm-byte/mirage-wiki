// Counts votes for the wiki's polls and passes fan art and theories on to a private Discord channel.
// The channel's webhook is the secret COMMUNITY_DISCORD_WEBHOOK, set in the Cloudflare dashboard. Never put it in this file.
const DAY = 24 * 60 * 60 * 1000;
const SEND_LIMIT = 5;                  // entries per connection in 24 hours
const MAX_FILE = 8 * 1024 * 1024;      // Discord refuses files over 10 MB
const FORGET_VOTERS = 90 * DAY;        // after this, only the totals are kept

const clean = (value, max) => (typeof value === "string" ? value : "")
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);

function reply(data, status, origin) {
  const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
  if (origin) Object.assign(headers, { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, POST, OPTIONS", Vary: "Origin" });
  return new Response(status === 204 ? null : JSON.stringify(data), { status, headers });
}

// One household is one connection: the whole IPv4 address, or the first half of an IPv6 one.
function connection(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  return ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
}

function pictureType(b) {
  const at = (i, ...v) => v.every((x, k) => b[i + k] === x);
  if (at(0, 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)) return { ext: "png", type: "image/png" };
  if (at(0, 0xFF, 0xD8, 0xFF)) return { ext: "jpg", type: "image/jpeg" };
  return null;                         // the page always sends one of these two
}

// The polls themselves are in the wiki's content file, so a new one works without touching this service.
async function findPoll(env, id) {
  const res = await fetch(env.WIKI_URL, { cf: { cacheTtl: 60, cacheEverything: true } });
  if (!res.ok) throw new Error("wiki.json answered " + res.status);
  return ((await res.json()).polls || []).find(p => p && p.id === id && Array.isArray(p.options));
}

export class Community {
  constructor(state) { this.storage = state.storage; }

  async fetch(request) {
    const { action, who, option, options } = await request.json(), now = Date.now();
    if (action === "limit") {
      const sent = ((await this.storage.get("sent")) || []).filter(t => now - t < DAY);
      if (sent.length >= SEND_LIMIT) return Response.json({ full: true });
      await this.storage.put("sent", [...sent, now]);
      await this.storage.setAlarm(now + DAY);
      return Response.json({ full: false });
    }
    // Voters are stored as a scrambled code. The salt never leaves this poll, so codes can't be matched to other polls.
    let salt = await this.storage.get("salt");
    if (!salt) {
      if (action !== "vote") return Response.json({ votes: Array(options).fill(0), mine: null });
      salt = crypto.randomUUID();
      await this.storage.put("salt", salt);
    }
    if (action === "vote" && !(await this.storage.getAlarm())) await this.storage.setAlarm(now + FORGET_VOTERS);
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + who));
    const key = "voter:" + [...new Uint8Array(hash)].map(x => x.toString(16).padStart(2, "0")).join("");
    return this.storage.transaction(async store => {
      const votes = Array.from({ length: options }, () => 0);
      ((await store.get("votes")) || []).forEach((n, i) => { if (i < options) votes[i] = n; });
      let mine = (await store.get(key)) ?? null;
      if (action === "vote" && mine !== option) {
        if (mine !== null && votes[mine] > 0) votes[mine]--;
        votes[option]++;
        mine = option;
        await store.put({ votes, [key]: option });
      }
      return Response.json({ votes, mine });
    });
  }

  async alarm() {
    const votes = await this.storage.get("votes");
    await this.storage.deleteAll();
    if (votes) await this.storage.put({ votes, salt: crypto.randomUUID() });
  }
}
const ask = (env, name, data) => env.COMMUNITY.get(env.COMMUNITY.idFromName(name))
  .fetch("https://community/", { method: "POST", body: JSON.stringify(data) }).then(r => r.json());

async function vote(request, env, id) {
  const poll = await findPoll(env, id);
  if (!poll) return [{ ok: false, error: "This vote isn't open yet. Try again in a few minutes." }, 404];
  const data = { action: "read", who: connection(request), options: poll.options.length };
  if (request.method === "POST") {
    if (!poll.open) return [{ ok: false, error: "This vote has closed." }, 403];
    const option = clean((await request.formData()).get("option"), 3);
    if (!/^\d+$/.test(option) || Number(option) >= poll.options.length) return [{ ok: false, error: "Please choose one of the answers." }, 400];
    Object.assign(data, { action: "vote", option: Number(option) });
  }
  return [{ ok: true, ...(await ask(env, "poll:" + id, data)) }, 200];
}

async function send(request, env) {
  const bad = (error, status = 400) => [{ ok: false, error }, status];
  if (!env.COMMUNITY_DISCORD_WEBHOOK) return bad("Sending isn't available right now. Please share it in our Discord instead.", 503);
  if (Number(request.headers.get("Content-Length") || 0) > MAX_FILE + 100000) return bad("That picture is too big. Try a smaller one.", 413);
  const f = await request.formData();
  if (clean(f.get("website"), 200)) return [{ ok: true }, 200];      // only bots fill this in
  const kind = f.get("kind"), name = clean(f.get("name"), 40), title = clean(f.get("title"), 80), text = clean(f.get("text"), 3000);
  if (kind !== "art" && kind !== "theory") return bad("Choose fan art or a theory.");
  if (!name || !title) return bad("Add a name and a title.");
  if (f.get("agree") !== "yes") return bad("Tick the box to say you made it and we may show it.");
  let file = null, type = null;
  if (kind === "art") {
    file = f.get("file");
    if (!file || typeof file === "string" || !file.size) return bad("Choose your picture.");
    if (file.size > MAX_FILE) return bad("That picture is too big. Try a smaller one.", 413);
    file = await file.arrayBuffer();
    type = pictureType(new Uint8Array(file.slice(0, 16)));
    if (!type) return bad("Pictures need to be PNG or JPG files.", 415);
  } else if (text.length < 20) return bad("Tell us a little more about your theory.");
  if ((await ask(env, "send:" + connection(request), { action: "limit" })).full) return bad(`You've reached the limit of ${SEND_LIMIT} entries a day. Please come back tomorrow.`, 429);

  const embed = {
    title: `${kind === "art" ? "🎨 Fan art" : "💡 Theory"}: ${title}`, description: text || undefined, color: kind === "art" ? 0xEB459E : 0x5865F2,
    fields: [{ name: "Show the name", value: name }], footer: { text: "To show it, add it under Community in the wiki editor" }, timestamp: new Date().toISOString(),
  };
  const body = new FormData();
  if (file) {
    embed.image = { url: "attachment://fan-art." + type.ext };
    body.set("files[0]", new Blob([file], { type: type.type }), "fan-art." + type.ext);
  }
  body.set("payload_json", JSON.stringify({ username: "Mirage Community", embeds: [embed], allowed_mentions: { parse: [] } }));
  const res = await fetch(env.COMMUNITY_DISCORD_WEBHOOK, { method: "POST", body }).catch(() => null);
  if (!res || !res.ok) {
    console.error("Discord delivery failed", res && res.status);     // never log the webhook or what was sent
    return bad("We couldn't deliver it. Please try again in a few minutes.", 502);
  }
  return [{ ok: true }, 200];
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (!String(env.ALLOWED_ORIGINS).split(",").map(x => x.trim()).includes(origin)) return reply({ ok: false, error: "This service only works from the Mirage Wiki." }, 403);
    if (request.method === "OPTIONS") return reply(null, 204, origin);
    const path = new URL(request.url).pathname, poll = path.match(/^\/poll\/([a-z0-9-]{1,60})$/), post = request.method === "POST";
    try {
      let out = [{ ok: false, error: "There is nothing here." }, 404];
      if (path === "/" && request.method === "GET") out = [{ ok: true, send: !!env.COMMUNITY_DISCORD_WEBHOOK }, 200];
      else if (poll && (post || request.method === "GET")) out = await vote(request, env, poll[1]);
      else if (path === "/send" && post) out = await send(request, env);
      return reply(out[0], out[1], origin);
    } catch (error) {
      console.error(error);
      return reply({ ok: false, error: "Something went wrong. Please try again in a few minutes." }, 500, origin);
    }
  },
};
