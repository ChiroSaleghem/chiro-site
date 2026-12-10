// Wachtwoord voor /fotos (Cloudflare Pages Function).
// Het wachtwoord staat NIET in de code: zet het in Cloudflare onder
// Pages > chiro-site > Settings > Variables and Secrets als secret "SHARED_PASSWORD".
// Wachtwoord veranderen = iedereen moet opnieuw inloggen.

const COOKIE = "fotos";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 dagen ingelogd blijven

async function token(password) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(password), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode("chiro-fotos-v1"));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function same(a, b) {
  const enc = new TextEncoder();
  const x = enc.encode(a), y = enc.encode(b);
  if (x.byteLength !== y.byteLength) return false;
  return crypto.subtle.timingSafeEqual(x, y);
}

function getCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return "";
}

function withPrivateHeaders(response) {
  const r = new Response(response.body, response);
  r.headers.set("Cache-Control", "private, no-store");
  r.headers.set("X-Robots-Tag", "noindex, nofollow");
  return r;
}

function loginPage(message = "", status = 401) {
  const html = `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Foto's | Chiro Saleghem Meerdonk</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body class="login-body">
  <main class="login-card">
    <a class="login-back" href="/">&larr; Terug naar de site</a>
    <h1>Foto's</h1>
    <p>De foto's zijn alleen voor leden en ouders. Vul het wachtwoord in dat je van de leiding kreeg.</p>
    <form method="post">
      <label for="wachtwoord">Wachtwoord</label>
      <input id="wachtwoord" name="wachtwoord" type="password" autocomplete="current-password" required autofocus>
      ${message ? `<p class="login-error" role="alert">${message}</p>` : ""}
      <button class="button button-red" type="submit">Bekijk de foto's</button>
    </form>
  </main>
</body>
</html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const password = env.SHARED_PASSWORD;

  if (!password) {
    return withPrivateHeaders(loginPage("De fotopagina is nog niet ingesteld.", 503));
  }

  const expected = await token(password);
  const cookieBase = `${COOKIE}=; Path=/fotos; HttpOnly; Secure; SameSite=Lax`;

  if (url.pathname.replace(/\/$/, "") === "/fotos/uitloggen") {
    return new Response(null, {
      status: 303,
      headers: { Location: "/fotos/", "Set-Cookie": `${cookieBase}; Max-Age=0` },
    });
  }

  if (request.method === "POST") {
    const form = await request.formData();
    const given = String(form.get("wachtwoord") || "");
    if (same(given, password)) {
      return new Response(null, {
        status: 303,
        headers: {
          Location: url.pathname,
          "Set-Cookie": `${COOKIE}=${expected}; Path=/fotos; HttpOnly; Secure; SameSite=Lax; Max-Age=${MAX_AGE}`,
        },
      });
    }
    await new Promise((r) => setTimeout(r, 1000)); // gokken vertragen
    return withPrivateHeaders(loginPage("Dat wachtwoord klopt niet."));
  }

  if (same(getCookie(request, COOKIE), expected)) {
    return withPrivateHeaders(await context.next());
  }
  return withPrivateHeaders(loginPage());
}
