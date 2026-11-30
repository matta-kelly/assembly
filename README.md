# assembly

assembly's door: the way in for a caller with no shell, such as loke's agent. Its forced command runs `door --caller <name>` in the door's container, and the door runs one verb of work per call, on a worktree of one of assembly's clones (`door/work.ts`):

- `worktrees`, `worktree <repo> <name>`: list the worktrees, or make one off main
- `read`, `write`, `edit`, `search`, `diff`: a worktree's files and its change
- `run`, `check`: a command, or the repo's full suite, in the worktree's crate workspace (walled, no network)
- `commit`, `land`, `close`: commit, land through crate's merge queue, remove the worktree

Each call is recorded with its caller in `door.log` in the door's home, never its stdin.

## Run and check

Node runs in a pinned image, never on the host. You need `just` and `podman`.

- `just check`: the check set, `scripts/check.sh`: types, lint, format and the tests. crate's merge queue runs the same file
- `just image`: the door's image (`Containerfile`)
- `just run <command>`: a command in the Node image

## Ship

crate tags each move of main whose commits ask one (`v<x.y.z>`), and that tag is the release. The server builds the door's image from its clone at the tag and runs it as a Quadlet, declared in dazoo (`users/assembly/`).
