import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const endpoint = execFileSync(
  "docker",
  ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"],
  { encoding: "utf8" },
).trim();
assert.match(endpoint, /^(?:unix|npipe):\/\//, "Local Docker required");
assert.ok(!process.env.DOCKER_HOST, "Use a local Docker context");
const container = "supabase_db_ChitkaraConnect";
const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
const source = "chit_v2_source_" + suffix,
  target = "chit_v2_restore_" + suffix;
const command = (args, input) =>
  execFileSync("docker", ["exec", "-i", container, ...args], {
    input,
    maxBuffer: 16 * 1024 * 1024,
    stdio: ["pipe", "pipe", "pipe"],
  });
const psql = (db, input) =>
  command(
    ["psql", "-U", "postgres", "-d", db, "-X", "-v", "ON_ERROR_STOP=1", "-Atq"],
    input,
  )
    .toString()
    .trim();
const created = [];
try {
  for (const name of [source, target]) {
    psql("postgres", `create database ${name} template template0;`);
    created.push(name);
  }
  const fixtures = fs.readFileSync("scripts/fixtures/schema.sql", "utf8");
  psql(source, fixtures.replace(/^create role[^\n]+\n/, "\n"));
  for (const file of fs
    .readdirSync("supabase/migrations")
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    psql(source, fs.readFileSync("supabase/migrations/" + file));
  }
  const student = randomUUID(),
    operator = randomUUID();
  psql(
    source,
    `insert into auth.users(id,email) values('${student}','restore-student@chitkara.edu.in'),('${operator}','restore-operator@chitkara.edu.in');
    insert into private.recovery_admins(user_id) values('${operator}');
    select set_config('app.id','${student}',false);
    insert into public.campus_groups(name,description) values('Restore test','Synthetic group');`,
  );
  const encrypted = process.argv.includes("--encrypted");
  const snapshot = encrypted
    ? execFileSync("python", ["-B", "scripts/test-backup.py", source], {
        maxBuffer: 16 * 1024 * 1024,
        stdio: ["ignore", "pipe", "inherit"],
      })
    : command(["pg_dump", "-U", "postgres", "--format=custom", source]);
  command(
    ["pg_restore", "-U", "postgres", "--exit-on-error", "-d", target],
    snapshot,
  );
  assert.equal(
    psql(
      target,
      `select count(*) from auth.users; select count(*) from public.profiles; select count(*) from public.campus_groups where member_count=1;
  select count(*) from public.group_members;
  select must_change and factor_id is null from private.recovery_admins;
  select not has_function_privilege('authenticated','public.recovery_command(text,jsonb)','EXECUTE');`,
    ),
    "2\n2\n1\n1\nt\nt",
  );
  assert.equal(
    psql(
      target,
      `set role authenticated; select set_config('app.id','${student}',false); select count(*) from public.profiles;`,
    )
      .split(/\r?\n/)
      .at(-1),
    "1",
  );
  console.log(
    "Restored synthetic Auth users, profiles, a group, operator state and RLS. No plaintext backup file was written.",
  );
} catch (e) {
  console.error(
    "Synthetic database drill failed",
    e.stderr?.toString().split("\n")[0] ?? e.message,
  );
  process.exitCode = 1;
} finally {
  for (const name of created.reverse())
    psql("postgres", `drop database ${name};`);
}
