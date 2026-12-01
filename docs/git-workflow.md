# Git workflow — MediChannel team rules

Every member follows these rules for every commit and pull request (PR). They keep `main`
deployable, keep `develop` working, and make sure **every member's commits are counted**:
the brief asks for at least 60 meaningful commits, with commits from every member.

---

## 1. Branches

```
main ──●────────────────────────────────●──────── tag v1.0
        \                              / (PR at CP6, again at CP7)
develop  ●──────●──────────●──────────●──────────
              \ /         \ /        \ /
   feature/m1-scaffold  feature/m2-ui-kit  feature/m3-...   (each one: PR → develop)
```

| Branch | Purpose | How it changes |
|---|---|---|
| `main` | Deployed code only. Vercel and Render deploy from it. | Only by a PR from `develop`, opened by member1 at CP6 and CP7. Never push to it directly. |
| `develop` | Integration branch. Every feature PR targets it. | Only by PRs. Never push to it directly. |
| `feature/m<N>-<area>` | One block of work: 2–6 commits from your prompts in the team plan. | Only by the member who owns it. |
| `chore/m<N>-<area>`, `perf/m<N>-<area>` | Same as feature branches, for non-feature work (deploy, docs, caching). | Only by the member who owns it. |

Use the exact branch name that your prompt in the team plan gives you (for example
`feature/m2-ui-kit`, `perf/m2-cache`).

---

## 2. One-time setup (each member)

```powershell
git clone https://github.com/Medichannel-Group-6/medichannel.git
cd medichannel
git config user.name  "Your Name"
git config user.email "the-email-linked-to-your-github-account"
```

> **Important:** if `user.email` is not an address on your GitHub account, GitHub does not
> count your commits as yours. Check it under GitHub → Settings → Emails.

Put `PROJECT_KNOWLEDGE.md` (and optionally `CLAUDE.md`) in the repo root. Both are gitignored, so
`git status` must not list them.

---

## 3. Daily flow

**1. Start a new branch from the latest `develop`** (only for the first prompt of a branch):

```powershell
git checkout develop
git pull
git checkout -b feature/m2-ui-kit
```

**2. Continue an existing branch.** Pick up teammates' merged work first. Merge `develop` into
your branch; do not rebase:

```powershell
git checkout feature/m2-ui-kit
git pull
git merge develop
```

**3. Run one prompt = one commit.** Use the exact commit message the prompt gives you
(`type(scope): summary`, where type is `feat | fix | chore | docs | test | perf | refactor`).
Stage only the files the prompt lists.

**4. Push after the branch's last prompt** and open a PR into **`develop`**:

```powershell
git push -u origin feature/m2-ui-kit
```

On GitHub: **Compare & pull request** → base **`develop`** (not `main`) → add one teammate as
reviewer.

**5. Review and merge.**
- The reviewer checks the changes, then approves.
- Merge with **"Create a merge commit"**. This is the only merge method enabled.
- After merging, everyone pulls `develop`. Deleting the merged feature branch is safe: its
  commits stay in `develop` through the merge commit.

**Don't run a prompt** until every item in its `DEPENDS ON` line has been merged into `develop`.

---

## 4. Rules: never do these

| Never | Why |
|---|---|
| Push directly to `main` or `develop` | The branch rules reject it. All changes go through a PR. |
| Use "Squash and merge" or "Rebase and merge" | Squashing turns a whole branch into one commit, so we lose commits from the count. |
| Force-push (`git push --force`) or rebase a branch that is already on GitHub | It rewrites history and breaks teammates' clones. |
| Commit `.env`, `.env.local`, keys, passwords, `PROJECT_KNOWLEDGE.md`, `CLAUDE.md`, `node_modules/`, `.next/`, `target/` | Secrets must never reach GitHub. If one is pushed by mistake, tell member1 and **generate a new key**. Deleting the file in a later commit is not enough, because the old value stays in history. |
| Edit files another member owns | Ask the owner instead (see the ownership list in `PROJECT_KNOWLEDGE.md`). A repository interface may get new methods from another member, added at the end under `// --- added by mX ---`. |
| Commit code that doesn't build | Backend: `cd backend; .\mvnw.cmd -q -DskipTests package`. Frontend: `cd frontend; npm run lint; npx tsc --noEmit`. |

---

## 5. Reviewing a PR

- **Review within about 15 minutes.** With one approval required, every PR waits for a reviewer. Checkpoint PRs (CP1, CP2 and so on) block the whole team.
- **Check four things:** the PR targets `develop`, only the files the prompts list changed, no secrets are in the diff, and the commit messages match the plan.
- **Request changes if something is wrong.** The author fixes it with a new commit on the same branch. Never force-push.

---

## 6. Check commit counts (any time)

```powershell
git checkout develop
git pull
git shortlog -sn --no-merges develop
git rev-list --count --no-merges develop
```

---

## 7. Fixing common problems

| Problem | Fix |
|---|---|
| Push rejected on `develop` or `main` | Expected. Move your work to a branch: `git checkout -b feature/m<N>-<area>`, push that branch and open a PR. Then reset your local `develop`: `git checkout develop; git reset --hard origin/develop`. |
| Merge conflict after `git merge develop` | Open the conflicted files, keep both changes where needed, then `git add <file>` and `git commit`. If the file belongs to someone else, ask them. |
| Committed on the wrong branch (not pushed yet, and the right branch doesn't exist yet) | `git branch correct-branch-name` (it keeps the commit), then `git reset --hard HEAD~1` on the wrong branch, then `git checkout correct-branch-name`. |
| My commits don't show on my GitHub profile | Your `user.email` isn't linked to your account. Add the email in GitHub → Settings → Emails. |

---

## 8. Repository settings (member1 only, done once)

These settings enforce the rules above. **Note:** branch rules are free only on **public**
repositories. For a private repository owned by a free organization, GitHub doesn't enforce
them unless the organization is on a paid plan or GitHub Education's free Team plan.

### 8.1 Allow merge commits only

**Settings → General → Pull Requests:**
- ☑ Allow merge commits
- ☐ Allow squash merging
- ☐ Allow rebase merging
- ☑ Automatically delete head branches (optional)

### 8.2 Ruleset for `main`

**Settings → Rules → Rulesets → New ruleset → New branch ruleset:**
1. Name `protect-main`. Enforcement status **Active**. Leave the bypass list empty.
2. Target branches → **Add target → Include by pattern** → `main`.
3. Tick:
   - ☑ Restrict deletions
   - ☑ Block force pushes
   - ☑ Require a pull request before merging
     - Required approvals: **1**
     - ☑ Dismiss stale pull request approvals when new commits are pushed
     - Allowed merge methods: **Merge** only
4. Leave **Require linear history unticked**. It blocks merge commits.
5. **Create**.

### 8.3 Ruleset for `develop`

Repeat 8.2 with name `protect-develop` and pattern `develop`. Optionally also tick
☑ **Require conversation resolution before merging**.

### 8.4 Collaborators

**Settings → Collaborators and teams** (or the organization's **People** page): give member2–4
**Write** access. Write lets them push branches and open PRs. The rulesets still block direct
pushes to `main` and `develop`.

### 8.5 Older screen

If **Rules** isn't shown, use **Settings → Branches → Add branch protection rule**. Set the pattern
`main`, tick **Require a pull request before merging** with **Require approvals: 1**, and leave
**Allow force pushes** and **Allow deletions** unticked. Repeat for `develop`.

### 8.6 Check that it works

```powershell
git checkout develop
git commit --allow-empty -m "test"
git push
```

GitHub must reject the push. Then undo the local test commit:

```powershell
git reset --hard origin/develop
```
