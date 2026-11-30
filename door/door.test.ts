import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { door } from "./door.ts";
import { main } from "./main.ts";
import { workVerbs } from "./work.ts";

const wayIn = () => {
  const home = mkdtempSync(join(tmpdir(), "door-"));
  return {
    caller: "loke",
    input: async () => "the secret body",
    log: join(home, "door.log"),
    desk: { repos: join(home, "repos"), worktrees: join(home, "worktrees") },
  };
};

afterEach(() => vi.restoreAllMocks());

describe("door", () => {
  it("lets the verbs of work through, and nothing else", () => {
    expect(workVerbs).toEqual([
      "worktrees",
      "worktree",
      "read",
      "write",
      "edit",
      "search",
      "diff",
      "run",
      "check",
      "commit",
      "land",
      "close",
    ]);
  });

  it("refuses an unknown verb, a shell, and no command", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const c of ["status", "rm -rf /", "bash", "", undefined]) {
      const env = c === undefined ? {} : { SSH_ORIGINAL_COMMAND: c };
      expect(await door(env, wayIn())).toBe(1);
    }
    expect(err).toHaveBeenCalledWith(
      expect.stringMatching(
        /runs only: <verb> \[args...\], the verbs worktrees/,
      ),
    );
  });

  it("records each call with its caller, never its stdin", async () => {
    const way = wayIn();
    expect(await door({ SSH_ORIGINAL_COMMAND: "worktrees" }, way)).toBe(0);
    expect(await door({ SSH_ORIGINAL_COMMAND: "diff nope" }, way)).toBe(1);
    const lines = readFileSync(way.log, "utf8")
      .trim()
      .split("\n")
      .map(
        (l) =>
          JSON.parse(l) as { caller: string; verb: string; args: string[] },
      );
    expect(lines.map((l) => [l.caller, l.verb, l.args])).toEqual([
      ["loke", "worktrees", []],
      ["loke", "diff", ["nope"]],
    ]);
    expect(readFileSync(way.log, "utf8")).not.toContain("secret body");
  });
});

describe("the door's command line", () => {
  it("needs a caller and the clones, else a usage error", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await main([], { ASSEMBLY_REPOS: "/repos" })).toBe(2);
    expect(await main(["--caller", "loke"], {})).toBe(2);
    expect(await main(["--nope"], { ASSEMBLY_REPOS: "/repos" })).toBe(2);
    expect(err).toHaveBeenCalledWith(expect.stringMatching(/^usage: door/));
  });

  it("runs the command ssh was given, with the home from the environment", async () => {
    const home = mkdtempSync(join(tmpdir(), "door-home-"));
    const env = {
      ASSEMBLY_REPOS: join(home, "repos"),
      ASSEMBLY_HOME: home,
      SSH_ORIGINAL_COMMAND: "worktrees",
    };
    expect(await main(["--caller", "loke"], env)).toBe(0);
    expect(readFileSync(join(home, "door.log"), "utf8")).toContain(
      '"caller":"loke"',
    );
  });
});
