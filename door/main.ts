/**
 * The door's command line, as a caller's forced command runs it: `door --caller <name>`. The clones are under
 * $ASSEMBLY_REPOS. The worktrees and door.log are in the home: $ASSEMBLY_HOME, else $XDG_STATE_HOME/assembly, else
 * ~/.local/state/assembly. A usage error exits 2 (clig.dev).
 */

import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { door } from "./door.ts";

const usage = "usage: door --caller <name>, with ASSEMBLY_REPOS set";

/** Where the door keeps its worktrees and its log, from the environment. */
export function homeOf(env: NodeJS.ProcessEnv): string {
  if (env["ASSEMBLY_HOME"]) return env["ASSEMBLY_HOME"];
  const state = env["XDG_STATE_HOME"] || join(homedir(), ".local", "state");
  return join(state, "assembly");
}

/** All of stdin, as text: a file's content, an edit, a commit message. A terminal with nothing piped gives nothing. */
async function stdin(): Promise<string> {
  if (process.stdin.isTTY) return "";
  const chunks: Buffer[] = [];
  for await (const c of process.stdin) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

/** The command line: its flags, then the door. Gives back the exit code. */
export async function main(
  argv: string[],
  env: NodeJS.ProcessEnv = process.env,
): Promise<number> {
  let caller: string | undefined;
  try {
    caller = parseArgs({
      args: argv,
      options: { caller: { type: "string" } },
    }).values.caller;
  } catch {
    caller = undefined;
  }
  const repos = env["ASSEMBLY_REPOS"];
  if (!caller || !repos) {
    console.error(usage);
    return 2;
  }
  const home = homeOf(env);
  return door(env, {
    caller,
    input: stdin,
    log: join(home, "door.log"),
    desk: { repos, worktrees: join(home, "worktrees") },
  });
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  process.exitCode = await main(process.argv.slice(2));
