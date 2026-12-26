var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
import { DurableObject } from "cloudflare:workers";

// ../merkez/oku.mjs
var ADRES = {
  Instagram: /* @__PURE__ */ __name((u) => u.replace(/\/?$/, "/embed/"), "Instagram"),
  TikTok: /* @__PURE__ */ __name((u) => u.replace("/@", "/embed/@"), "TikTok"),
  YouTube: /* @__PURE__ */ __name((u, yt) => "https://www.youtube.com/feeds/videos.xml?channel_id=" + yt, "YouTube")
};
var coz = /* @__PURE__ */ __name((s) => {
  try {
    return JSON.parse(`"${s}"`);
  } catch {
    return "";
  }
}, "coz");
var OKU = {
  Instagram: /* @__PURE__ */ __name((m) => m.replace(/\\/g, "").split(/"shortcode":\s*/).slice(1).flatMap((p) => {
    const k = p.match(/^"([\w-]+)"/), t = p.match(/"taken_at_timestamp":\s*(\d+)/);
    return k && t ? [[+t[1], `https://www.instagram.com/reel/${k[1]}/`, ""]] : [];
  }), "Instagram"),
  TikTok: /* @__PURE__ */ __name((m, u) => {
    const i = m.indexOf('"videoList":[');
    return i < 0 ? [] : [...m.slice(i).matchAll(/"id":"(\d{17,})","desc":"((?:[^"\\]|\\.)*)"/g)].map((x) => [Number(BigInt(x[1]) >> 32n), `${u}/video/${x[1]}`, coz(x[2])]);
  }, "TikTok"),
  YouTube: /* @__PURE__ */ __name((m) => [...m.matchAll(/<yt:videoId>([^<]+)<\/yt:videoId>[\s\S]*?<title>([^<]*)<\/title>[\s\S]*?<published>([^<]+)/g)].map((x) => [Date.parse(x[3]) / 1e3, `https://www.youtube.com/shorts/${x[1]}`, x[2]]), "YouTube")
};

// worker.js
var b64 = /* @__PURE__ */ __name((b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), "b64");
var json = /* @__PURE__ */ __name((x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { "content-type": "application/json" } }), "json");
var TEKRAR = 30 * 6e4;
var EN_COK = 2;
var bitti = /* @__PURE__ */ __name((r) => !!r.sil || r.p.every((p) => r.y?.[p] && r.y[p].d !== "g"), "bitti");
var worker_default = {
  async fetch(r, env) {
    const k = r.headers.get("origin"), izin = k === env.SITE || /^http:\/\/localhost(:\d+)?$/.test(k || "") ? k : env.SITE;
    const cors = { "access-control-allow-origin": izin, "access-control-allow-headers": "content-type,x-anahtar", "access-control-allow-methods": "GET,POST", "access-control-max-age": "86400", vary: "origin" };
    if (r.method === "OPTIONS") return new Response(null, { headers: cors });
    const o = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(r.headers.get("x-anahtar") || "")))].map((x) => x.toString(16).padStart(2, "0")).join("");
    let y;
    if (o !== env.ANAHTAR_OZET) y = json({ hata: "anahtar" }, 401);
    else try {
      y = await env.PLAN.get(env.PLAN.idFromName("tek")).fetch(r);
    } catch (e) {
      y = json({ hata: String(e.message || e) }, 500);
    }
    y = new Response(y.body, y);
    for (const [a, b] of Object.entries(cors)) y.headers.set(a, b);
    return y;
  }
};
var Plan = class extends DurableObject {
  static {
    __name(this, "Plan");
  }
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("create table if not exists kayit(id text primary key, v text, z integer, s integer); create table if not exists abone(u text primary key); create table if not exists bil(id text primary key, t integer, n integer, son integer); create table if not exists ayar(k text primary key, v text)");
  }
  hepsi(ek = "", ...a) {
    return this.sql.exec("select v from kayit " + ek, ...a).toArray().map((x) => JSON.parse(x.v));
  }
  plan() {
    return this.hepsi("where id<>'ayar'").filter((r) => !bitti(r));
  }
  async fetch(r) {
    const yol = new URL(r.url).pathname;
    if (yol === "/esitle" && r.method === "POST") return json(await this.esitle(await r.json()));
    if (yol === "/alarm") {
      const an = Date.now();
      return json(this.plan().filter((x) => x.t > an - 36e5 && x.t < an + 7 * 864e5).map(({ id, t, b, ha, u }) => ({ id, t, b, ha, u })));
    }
    if (yol === "/zamani") return json(this.plan().filter((x) => x.t <= Date.now() + 6e4 && x.t > Date.now() - TEKRAR * EN_COK).map(({ id, t, b, ha, v }) => ({ id, t, b, ha, v })));
    if (yol === "/anahtar") return json({ k: (await this.vapid()).acik });
    if (yol === "/abone" && r.method === "POST") {
      const { u, sil } = await r.json();
      if (!/^https:\/\/[\w.-]+\.(googleapis\.com|mozilla\.com|windows\.com|apple\.com)\//.test(u)) return json({ hata: "abone" }, 400);
      this.sql.exec(sil ? "delete from abone where u=?" : "insert or ignore into abone values(?)", u);
      return json({ tamam: 1 });
    }
    if (yol === "/dene" && r.method === "POST") return json({ gonderilen: await this.bildir() });
    if (yol === "/son") return this.son(new URL(r.url).searchParams);
    return json({ hata: "yol" }, 404);
  }
  // Son yazan kazanır (z). s: her değişikliğin sırası; cihaz yalnız kendi görmediklerini alır.
  async esitle({ s = 0, d = [] }) {
    if (!Array.isArray(d) || d.length > 500) throw new Error("liste");
    let n = this.sql.exec("select max(s) m from kayit").one().m || 0;
    for (const r of d) {
      const v = JSON.stringify(r);
      if (typeof r.id !== "string" || r.id.length > 60 || !Number.isFinite(r.z) || v.length > 2e4 || r.id !== "ayar" && !(Number.isFinite(r.t) && Array.isArray(r.p) && r.p.length)) throw new Error("kay\u0131t");
      const e = this.sql.exec("select z from kayit where id=?", r.id).toArray()[0];
      if (!e || r.z > e.z) this.sql.exec("insert or replace into kayit values(?,?,?,?)", r.id, v, r.z, ++n);
    }
    if (d.length) await this.kur();
    return { s: n, d: this.hepsi("where s>?", s) };
  }
  async kur() {
    const an = Date.now(), bil = new Map(this.sql.exec("select * from bil").toArray().map((x) => [x.id, x]));
    let en = Infinity;
    for (const r of this.plan()) {
      const b = bil.get(r.id), yeni = !b || b.t !== r.t;
      if (yeni ? r.t > an - TEKRAR : b.n < EN_COK) en = Math.min(en, yeni ? r.t : b.son + TEKRAR);
    }
    if (en < Infinity) await this.ctx.storage.setAlarm(Math.max(en, an + 500));
    else await this.ctx.storage.deleteAlarm();
  }
  async alarm() {
    const an = Date.now();
    let var_ = false;
    for (const r of this.plan()) {
      if (r.t > an + 1e3 || r.t < an - TEKRAR * EN_COK) continue;
      const b = this.sql.exec("select * from bil where id=?", r.id).toArray()[0], yeni = !b || b.t !== r.t;
      if (yeni || b.n < EN_COK && b.son + TEKRAR <= an + 1e3) {
        this.sql.exec("insert or replace into bil values(?,?,?,?)", r.id, r.t, yeni ? 1 : b.n + 1, an);
        var_ = true;
      }
    }
    if (var_) await this.bildir();
    await this.kur();
  }
  async vapid() {
    if (this.vk) return this.vk;
    let k = this.sql.exec("select v from ayar where k='vapid'").toArray()[0]?.v;
    if (!k) {
      const c = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
      k = JSON.stringify({ g: await crypto.subtle.exportKey("jwk", c.privateKey), acik: b64(await crypto.subtle.exportKey("raw", c.publicKey)) });
      this.sql.exec("insert into ayar values('vapid',?)", k);
    }
    k = JSON.parse(k);
    return this.vk = { acik: k.acik, gizli: await crypto.subtle.importKey("jwk", k.g, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]) };
  }
  // İçeriksiz bildirim: tarayıcıdaki sw.js uyanınca ne göstereceğini /zamani'dan okur, böylece içerik şifrelemesi gerekmez.
  async bildir() {
    const { acik, gizli } = await this.vapid(), y = /* @__PURE__ */ __name((x) => b64(new TextEncoder().encode(JSON.stringify(x))), "y");
    const L = this.sql.exec("select u from abone").toArray();
    const S = await Promise.allSettled(L.map(async ({ u }) => {
      const g = y({ typ: "JWT", alg: "ES256" }) + "." + y({ aud: new URL(u).origin, exp: Math.floor(Date.now() / 1e3) + 43200, sub: this.env.SITE });
      const r = await fetch(u, { method: "POST", headers: { TTL: "3600", Urgency: "high", Authorization: `vapid t=${g}.${b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, gizli, new TextEncoder().encode(g)))}, k=${acik}` } });
      if (r.status === 404 || r.status === 410) this.sql.exec("delete from abone where u=?", u);
      if (!r.ok) throw new Error(r.status);
    }));
    return S.filter((x) => x.status === "fulfilled").length;
  }
  async son(q) {
    const s = q.get("s"), u = q.get("u") || "", yt = q.get("yt") || "";
    if (!OKU[s] || !/^https:\/\/www\.(instagram|tiktok|youtube)\.com\/@?[\w.%-]+$/.test(u) && !(s === "YouTube" && /^UC[\w-]{22}$/.test(yt))) return json({ hata: "adres" }, 400);
    const r = await fetch(ADRES[s](u, yt), { headers: { "accept-language": "tr" } });
    return json({ d: r.status, L: OKU[s](await r.text(), u) });
  }
};

// ../../wr/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../wr/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-NUecyS/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// ../../wr/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-NUecyS/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  Plan,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  bitti,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=worker.js.map
