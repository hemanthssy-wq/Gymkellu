// First-time setup: creates your admin account, then adds the starter
// exercise pictures. Safe to run again. Run with: npm run setup
import { createInterface } from "node:readline/promises";
import { connect, must, stop } from "./lib.mjs";
import { uploadImages } from "./upload-images.mjs";

const supabase = connect();
const group = must(await supabase.from("groups").select("id, name").limit(1).maybeSingle(), "Reading the group");
if (!group) stop("The database has no group yet. Run supabase/setup.sql in Supabase's SQL Editor first.");

const admins = must(await supabase.from("group_members").select("id").eq("role", "admin"), "Looking for an admin");
if (admins.length) {
  console.log("✓ An admin account already exists. Skipping that step.");
} else {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  console.log("\nLet's create your admin account.\n");
  const name = (ADMIN_NAME ?? (await rl.question("Your name: "))).trim();
  const email = (ADMIN_EMAIL ?? (await rl.question("Your email: "))).trim().toLowerCase();
  const password = ADMIN_PASSWORD ?? (await rl.question("Choose a password (at least 8 characters, shown as you type): "));
  rl.close();
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) stop("Enter a name and a valid email address.");
  if (password.length < 8) stop("The password needs at least 8 characters.");

  const { user } = must(
    await supabase.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: name } }),
    "Creating the account",
  );
  const joined = await supabase.from("group_members").insert({ group_id: group.id, user_id: user.id, role: "admin" });
  if (joined.error) await supabase.auth.admin.deleteUser(user.id);
  must(joined, "Making you the admin");
  console.log(`✓ ${name} is now the admin.`);
}

await uploadImages(supabase);
console.log("\nAll done. Start the app with: npm run dev\n");
