import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const password = process.env.SCHEDULO_SCREENSHOT_PASSWORD;
if (!password) throw new Error("Set SCHEDULO_SCREENSHOT_PASSWORD for the local demo accounts.");
const edge = process.env.EDGE_PATH ?? "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const profile = await mkdtemp(join(tmpdir(), "schedulo-edge-"));
const browser = spawn(edge, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank"], { windowsHide: true, stdio: "ignore" });
const demoFiles = new Map([
  ["/", ["index.html", "text/html"]], ["/style.css", ["style.css", "text/css"]],
  ["/brand.css", ["brand.css", "text/css"]], ["/app.mjs", ["app.mjs", "text/javascript"]],
  ["/model.mjs", ["model.mjs", "text/javascript"]], ["/schedulo-mark.svg", ["schedulo-mark.svg", "image/svg+xml"]],
]);
const demoServer = createServer(async (req, res) => {
  const entry = demoFiles.get(new URL(req.url, "http://localhost").pathname);
  if (!entry) { res.writeHead(404).end(); return; }
  try {
    res.writeHead(200, { "content-type": entry[1] });
    res.end(await readFile(join("demo", "public", entry[0])));
  } catch { res.end(); }
});
await new Promise(resolve => demoServer.listen(0, "127.0.0.1", resolve));
let socket;
try {
  let port;
  for (let i = 0; i < 100; i++) {
    try { port = (await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]; break; } catch { await delay(150); }
  }
  if (!port) throw new Error("Edge debugging port did not become available.");
  const targets = await (await fetch("http://127.0.0.1:" + port + "/json/list")).json();
  socket = new WebSocket(targets.find(t => t.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let id = 0;
  const pending = new Map();
  socket.onmessage = event => {
    const msg = JSON.parse(event.data);
    if (!msg.id) return;
    const entry = pending.get(msg.id);
    if (!entry) return;
    pending.delete(msg.id);
    msg.error ? entry.reject(new Error(msg.error.message)) : entry.resolve(msg.result);
  };
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const key = ++id;
      pending.set(key, { resolve, reject });
      socket.send(JSON.stringify({ id: key, method, params }));
    });
  }
  await send("Page.enable");
  await send("Network.enable");
  async function capture(url, selector, file) {
    await send("Page.navigate", { url });
    let ready = false;
    for (let i = 0; i < 100; i++) {
      await delay(200);
      const r = await send("Runtime.evaluate", { expression: "location.href === " + JSON.stringify(url) + " && !!document.querySelector(" + JSON.stringify(selector) + ") && document.readyState === 'complete'", returnByValue: true });
      if (r.result.value) { ready = true; break; }
    }
    if (!ready) throw new Error("Page did not render: " + url);
    await delay(600);
    await send("Runtime.evaluate", { expression: "document.activeElement?.blur()" });
    const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    await writeFile(join("docs", "screenshots", file), Buffer.from(shot.data, "base64"));
    console.log("Captured " + file);
  }
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await capture("http://localhost:3010/", ".login-layout", "login.png");
  const cases = [
    ["admin-dashboard.png", "admin@example.com", "/admin", 1440, 900],
    ["professional-schedule.png", "professional@example.com", "/professional/schedule", 1440, 900],
    ["client-booking.png", "client@example.com", "/client/book", 1440, 900],
    ["mobile-dashboard.png", "admin@example.com", "/admin", 390, 844],
  ];
  for (const [file, email, path, width, height] of cases) {
    const login = await fetch("http://localhost:3011/api/v1/auth/login", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password })
    });
    if (!login.ok) throw new Error("Local login failed for " + email);
    const cookie = login.headers.getSetCookie().find(c => c.startsWith("schedulo_session="))?.split(";")[0].split("=")[1];
    if (!cookie) throw new Error("Session cookie missing.");
    await send("Network.setCookie", { name: "schedulo_session", value: cookie, url: "http://localhost:3010/", httpOnly: true, sameSite: "Lax" });
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: "http://localhost:3010" + path });
    let ready = false;
    for (let i = 0; i < 100; i++) {
      await delay(200);
      const r = await send("Runtime.evaluate", { expression: "location.pathname === " + JSON.stringify(path) + " && !!document.querySelector('.workspace-shell') && document.readyState === 'complete'", returnByValue: true });
      if (r.result.value) { ready = true; break; }
    }
    if (!ready) throw new Error("Page did not render: " + path);
    await delay(600);
    await send("Runtime.evaluate", { expression: "document.activeElement?.blur()" });
    const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    await writeFile(join("docs", "screenshots", file), Buffer.from(shot.data, "base64"));
    console.log("Captured " + file);
  }
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await capture("http://127.0.0.1:" + demoServer.address().port + "/", ".shell .hero", "demo-overview.png");
} finally {
  demoServer.close();
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ id: 999999, method: "Browser.close" }));
    await delay(1000);
  }
  socket?.close();
  browser.kill();
  await delay(1000);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }).catch(() => {});
}
