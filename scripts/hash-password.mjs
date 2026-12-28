// Usage: npm run hash-password
// Prompts for a password (hidden), prints a bcrypt hash and the MongoDB
// command to store it. The password itself is never saved anywhere.
import bcrypt from "bcryptjs";

function promptHidden(question) {
  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (ch) => {
      for (const c of ch) {
        if (c === "\r" || c === "\n" || c === "\u0004") {
          stdin.setRawMode?.(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write("\n");
          return resolve(value);
        }
        if (c === "\u0003") process.exit(1);
        if (c === "\u007f" || c === "\b") value = value.slice(0, -1);
        else value += c;
      }
    };
    stdin.on("data", onData);
  });
}

const pw = await promptHidden("New admin password (min 10 chars): ");
const again = await promptHidden("Repeat password: ");
if (pw !== again) { console.error("Passwords do not match."); process.exit(1); }
if (pw.length < 10) { console.error("Use at least 10 characters."); process.exit(1); }
if (Buffer.byteLength(pw) > 72) { console.error("Password is too long (max 72 bytes)."); process.exit(1); }

const hash = await bcrypt.hash(pw, 12);
console.log("\nBcrypt hash:\n" + hash + "\n");
console.log("Run this in mongosh (or add the same document in Atlas > Browse Collections):\n");
console.log(`use sk_smart_print
db.adminAuth.updateOne(
  { _id: "admin" },
  { $set: { passwordHash: "${hash}", pwdVersion: 1 } },
  { upsert: true }
)`);
