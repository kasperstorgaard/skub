# Previews come from Workers Builds

Implements decision 69. Workers Builds builds web/ previews; GitHub CI waits for
its "Workers Builds: skub" check run instead of deploying its own.

## Approach

- The puzzle list reads only the app environment at module load. Upload
  validation runs without secrets, so reading the signing key there failed
  every preview build.
- `web/scripts/preview-deploy.sh` is the Preview command. It deploys the
  per-push `<branch>-<sha7>` preview and then the branch-named one, named from
  `WORKERS_CI_BRANCH` and `WORKERS_CI_COMMIT_SHA` with `preview-slug.sh`.
- `web-verify.yml`: the `deploy` job becomes `preview`, which waits for the
  check run, derives the URL and waits for it to answer. The secrets file and
  its GitHub secrets go. `cleanup` deletes the push preview on every PR after
  e2e ran or was skipped; the old-tip branch preview deletion is dropped.

## Non-goals

- No Cloudflare or GitHub settings change; the owner steps are in the PR body.
