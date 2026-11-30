/**
 * The door: the way in for a caller with no shell. A caller's certificate principal is forced to `door --caller <name>`
 * in the door's container, and ssh hands it the command typed as SSH_ORIGINAL_COMMAND: `<verb> [args...]`. The door runs
 * a verb of work (work.ts) and refuses anything else. Each call is recorded with its caller (door.log in the door's
 * home), never its stdin.
 */

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { type Desk, type Worked, work, workVerbs } from "./work.ts";

/** What the door needs besides the command: who called, where work happens, stdin, and where each call is recorded. */
export interface Way {
  caller: string;
  desk: Desk;
  input: () => Promise<string>;
  log: string;
}

/** Writes a verb's result: its output to stdout, its failure to stderr. Gives back its code. */
const print = (w: Worked) => {
  if (w.out) process.stdout.write(w.out.endsWith("\n") ? w.out : `${w.out}\n`);
  if (w.err) process.stderr.write(w.err.endsWith("\n") ? w.err : `${w.err}\n`);
  return w.code;
};

/**
 * Runs the command ssh was given, a verb of work on the desk. Gives back its exit code, or 1 with why on stderr. Words
 * are split on blanks, as ssh hands them over.
 */
export async function door(env: NodeJS.ProcessEnv, way: Way): Promise<number> {
  const [verb, ...rest] = (env["SSH_ORIGINAL_COMMAND"] ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!verb || !workVerbs.includes(verb)) {
    console.error(
      `door: this key runs only: <verb> [args...], the verbs ${workVerbs.join(", ")}`,
    );
    return 1;
  }
  mkdirSync(dirname(way.log), { recursive: true });
  appendFileSync(
    way.log,
    `${JSON.stringify({ at: new Date().toISOString(), caller: way.caller, verb, args: rest })}\n`,
  );
  return print(await work(way.desk, verb, rest, way.input));
}
