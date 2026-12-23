#!/usr/bin/env node
// Seeds local development data. Safe to re-run: upserts by natural keys.
// Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });

async function main() {
  const demoUsers = [
    { email: "alice@example.com", username: "alice", display_name: "Alice Chen" },
    { email: "bob@example.com", username: "bob", display_name: "Bob Martinez" },
  ];

  for (const u of demoUsers) {
    const { data: created, error } = await supabase.auth.admin.createUser({
      email: u.email,
      password: "DevPassword123!",
      email_confirm: true,
      user_metadata: { username: u.username, full_name: u.display_name },
    });
    if (error && !error.message.includes("already been registered")) {
      console.error(`Failed to create ${u.email}:`, error.message);
      continue;
    }
    console.log(`Seeded user ${u.email}${created ? "" : " (already existed)"}`);
  }

  console.log("Seed complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
