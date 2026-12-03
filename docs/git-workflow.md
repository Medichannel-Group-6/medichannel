# Git workflow — MediChannel

These rules apply to every commit and pull request (PR). They keep `main` deployable and
`develop` working, and they keep the full commit history.

---

## 1. Branches

```
main ──●────────────────────────────────●──────── tag v1.0
        \                              / (PR from develop for each release)
develop  ●──────●──────────●──────────●──────────
              \ /         \ /        \ /
      feature/auth   feature/admin   chore/deploy   (each one: PR → develop)
```

| Branch | Purpose | How it changes |
|---|---|---|
| `main` | Deployed code only. Vercel and Render deploy from it. | Only by a PR from `develop` when a release is ready. Never push to it directly. |
| `develop` | Integration branch. Every feature PR targets it. | Only by PRs. Never push to it directly. |
| `feature/<area>` | One block of work, usually 2–6 commits (for example `feature/auth`). | Commits on the branch, then a PR into `develop`. |
| `chore/<area>`, `perf/<area>`, `docs/<area>` | Same as feature branches, for non-feature work (deploy, caching, documentation). | Commits on the branch, then a PR into `develop`. |

---

## 2. One-time setup

```powershell
git clone https://github.com/Medichannel-Group-6/medichannel.git
cd medichannel
git config user.name  "Your Name"
git config user.email "the-email-linked-to-your-github-account"
```

> **Important:** if `user.email` is not an address on your GitHub account, GitHub does not
> link the commits to your profile. Check it under GitHub → Settings → Emails.

---

## 3. Daily flow

**1. Start a new branch from the latest `develop`:**

```powershell
git checkout develop
git pull
git checkout -b feature/admin
```

**2. Continue an existing branch.** Pick up the latest merged work first. Merge `develop` into
the branch; do not rebase:

```powershell
git checkout feature/admin
git pull
git merge develop
```

**3. One logical change = one commit.** Write the message as `type(scope): summary`, where type
is `feat | fix | chore | docs | test | perf | refactor`. Stage only the files that change needs.

**4. Push when the branch is ready** and open a PR into **`develop`**:

```powershell
git push -u origin feature/admin
```

On GitHub: **Compare & pull request** → base **`develop`** (not `main`).

**5. Review and merge.**
- Check the changes, then approve.
- Merge with **"Create a merge commit"**. This is the only merge method enabled.
- After merging, pull `develop`. Deleting the merged branch is safe: its commits stay in
  `develop` through the merge commit.

---

## 4. Rules: never do these

| Never | Why |
|---|---|
| Push directly to `main` or `develop` | The branch rules reject it. All changes go through a PR. |
| Use "Squash and merge" or "Rebase and merge" | Squashing turns a whole branch into one commit and loses the individual commits. |
| Force-push (`git push --force`) or rebase a branch that is already on GitHub | It rewrites history and breaks other clones and open PRs. |
| Commit `.env`, `.env.local`, keys, passwords, `node_modules/`, `.next/`, `target/` | Secrets must never reach GitHub. If one is pushed by mistake, **generate a new key**. Deleting the file in a later commit is not enough, because the old value stays in history. |
| Commit code that doesn't build | Backend: `cd backend; .\mvnw.cmd -q -DskipTests package`. Frontend: `cd frontend; npm run lint; npx tsc --noEmit`. |

---

## 5. Reviewing a PR

- **Check four things:** the PR targets `develop`, only the files the change needs are in it, no
  secrets are in the diff, and the commit messages follow the convention above.
- **Request changes if something is wrong.** Fix it with a new commit on the same branch. Never
  force-push.

---

## 6. Fixing common problems

| Problem | Fix |
|---|---|
| Push rejected on `develop` or `main` | Expected. Move the work to a branch: `git checkout -b feature/<area>`, push that branch and open a PR. Then reset your local `develop`: `git checkout develop; git reset --hard origin/develop`. |
| Merge conflict after `git merge develop` | Open the conflicted files, keep both changes where needed, then `git add <file>` and `git commit`. |
| Committed on the wrong branch (not pushed yet, and the right branch doesn't exist yet) | `git branch correct-branch-name` (it keeps the commit), then `git reset --hard HEAD~1` on the wrong branch, then `git checkout correct-branch-name`. |
| Commits don't show on your GitHub profile | Your `user.email` isn't linked to your account. Add the email in GitHub → Settings → Emails. |

---

## 7. Repository settings (done once)

These settings enforce the rules above. **Note:** branch rules are free only on **public**
repositories. For a private repository owned by a free organization, GitHub doesn't enforce
them unless the organization is on a paid plan or GitHub Education's free Team plan.

### 7.1 Allow merge commits only

**Settings → General → Pull Requests:**
- ☑ Allow merge commits
- ☐ Allow squash merging
- ☐ Allow rebase merging
- ☑ Automatically delete head branches (optional)

### 7.2 Ruleset for `main`

**Settings → Rules → Rulesets → New ruleset → New branch ruleset:**
1. Name `protect-main`. Enforcement status **Active**. Leave the bypass list empty.
2. Target branches → **Add target → Include by pattern** → `main`.
3. Tick:
   - ☑ Restrict deletions
   - ☑ Block force pushes
   - ☑ Require a pull request before merging
     - Allowed merge methods: **Merge** only
4. Leave **Require linear history unticked**. It blocks merge commits.
5. **Create**.

### 7.3 Ruleset for `develop`

Repeat 7.2 with name `protect-develop` and pattern `develop`. Optionally also tick
☑ **Require conversation resolution before merging**.

### 7.4 Older screen

If **Rules** isn't shown, use **Settings → Branches → Add branch protection rule**. Set the pattern
`main`, tick **Require a pull request before merging**, and leave **Allow force pushes** and
**Allow deletions** unticked. Repeat for `develop`.

### 7.5 Check that it works

```powershell
git checkout develop
git commit --allow-empty -m "test"
git push
```

GitHub must reject the push. Then undo the local test commit:

```powershell
git reset --hard origin/develop
```
