# Rule 06: Git Workflow Before Any Code Change

Every agent must run this checklist every time a new change is requested, **before editing any code**:

1. **Inspect Git State**:
   - Check the current branch: `git branch --show-current`
   - Check the working tree status: `git status`

2. **Decide Whether the Current Branch Fits**:
   - The branch **fits** if its name and purpose match the requested change (e.g., the request continues the same feature or fix).
   - The branch **does not fit** if the request is unrelated to it, or if the active branch is `develop` or `main`.

3. **If the Branch Fits**:
   - Pull the latest changes from `origin` for the current branch:
     ```bash
     git pull origin <current-branch>
     ```
   - Proceed with the change.

4. **If the Branch Does Not Fit**:
   - If there is uncommitted work on the current branch, ask the user before committing and pushing it to `origin` (unless the user already approved committing).
   - Switch to `develop` and pull the latest changes from `origin`:
     ```bash
     git checkout develop && git pull origin develop
     ```
   - Create a new branch from `develop` with a descriptive name (e.g. `feature/match-profile-colours`, `fix/room-progress`):
     ```bash
     git checkout -b <type>/<descriptive-name>
     ```
   - Proceed with the change on the new branch.

---

## After Making Changes (Commit Confirmation)

- **Always ask first**: After completing changes, ask the user whether they want to commit (and push) the changes.
- **Only commit on confirmation**: Run `git add`, `git commit`, and `git push` only after the user explicitly says yes. If the user says no, skip the commit workflow.

