import { randomBytes, scryptSync } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const envFile = fileURLToPath(new URL("../.env", import.meta.url));
const password = randomBytes(18).toString("base64url");
const accounts = [
  { email: "admin@example.com", role: "ADMIN" },
  { email: "client@example.com", role: "CLIENT" },
  { email: "professional@example.com", role: "BARBER", peluqueroId: "ana" },
].map((account) => {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return { ...account, passwordHash: `scrypt$${salt.toString("base64url")}$${hash.toString("base64url")}` };
});
const config = [
  "PORT=3011",
  "SCHEDULO_DB_PATH=../../data/schedulo.sqlite",
  "WEB_ORIGIN=http://localhost:3010",
  `AUTH_SESSION_SECRET=${randomBytes(32).toString("hex")}`,
  `AUTH_USERS_JSON=${JSON.stringify(accounts)}`,
  "",
].join("\n");
try {
  writeFileSync(envFile, config, { flag: "wx", mode: 0o600 });
} catch (error) {
  if (error.code === "EEXIST") {
    console.error("An .env file already exists; nothing was changed.");
    process.exit(1);
  }
  throw error;
}
console.log("Local demo accounts created. Save the generated password for this session.");
for (const { email, role } of accounts) console.log(`${role}: ${email}`);
console.log(`Password (all three accounts): ${password}`);
console.log("Start the API, run npm run demo:seed, then start the web app.");
console.log("Never commit .env or use these demo accounts in production.");
