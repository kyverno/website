# How to Contribute

Thank you for expressing interest in contributing to the Kyverno documentation! We welcome all contributions, suggestions, and feedback! We'd love to accept your contributions to this project, there are just a few guidelines you need to follow.

> **New to Kyverno?** Before diving in, we recommend exploring the
> [Kyverno Docs](https://kyverno.io/docs/policy-types/overview/) to get familiar with key concepts
> like validation, mutation, generation, image verification, cleanup and exception policies, it'll make  
> contributing much smoother!

## Contributor License Agreement

Contributions to this project must be accompanied by a [Contributor License Agreement](https://github.com/cncf/cla). Project authors will retain the copyright to your contribution; this simply gives us permission to use and redistribute your contributions as part of the project. You generally only need to submit a CLA once, so if you've already submitted one (even if it was for a different project), you probably don't need to do it again.

## Code Reviews

All submissions, including submissions by project members, require review. We use GitHub pull requests for this purpose. Consult [GitHub Help](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-pull-requests) for more information on using pull requests.

## Community Guidelines

This project follows the [CNCF Code of Conduct](https://github.com/cncf/foundation/blob/main/code-of-conduct.md).

## Ways to Contribute

If you wish to contribute to this project, there are several options as outlined below.

- [Report Issues](#report-issues)
- [Submit a Pull Request](#submit-a-pull-request)
- [Good First Issues](#good-first-issues)
- [Join Our Community Meetings](#community-meetings)

### Report Issues

If you see a bug or want to suggest an enhancement, please create an [issue](https://github.com/kyverno/website/issues/new/choose). Issues are a great way to tell the Kyverno documentation team what you think can be improved or fixed. Even reporting a misspelling is appreciated!

### Good First Issues

New to open source or just getting started with Kyverno? Check out our
[Good First Issues](https://github.com/kyverno/website/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)
these are hand-picked, beginner-friendly issues to help you make your
first contribution with confidence.

To get started:

1. Browse the list and find an issue that interests you
2. Leave a comment to request assignment
3. Follow the steps in [Submit a Pull Request](#submit-a-pull-request) below

### Submit a Pull Request

Find an [open issue](https://github.com/kyverno/website/issues) and indicate your interest by requesting assignment. We understand that sometimes priorities change, so if you've been assigned an issue but are no longer able to or interested in completing it, please unassign yourself so future contributors know it is available to take on.

If you are new to the git contribution flow or GitHub in general, please see the [excellent documentation](https://git-scm.com/book/en/v2/GitHub-Contributing-to-a-Project) available on the Git website with easy, step-by-step instructions on how to create your first Pull Request on GitHub.

First time contributing to open source? Don't worry, maintainers and community members are happy to help guide you through the contribution process.

#### Linked issue requirement

Every PR must close an open issue that is out of triage. Add `Closes #1234` (or `Fixes` or `Resolves`) to the PR description, or link the issue from the **Development** section of the PR sidebar. New issues get the `triage` label; a PR that links an issue with a `triage` or `triage:*` label is closed automatically. Ask a maintainer to triage the issue before you open a PR. The `PR linked issue` check enforces this.

#### Pull request automation

PR automation uses the shared action maintained in
[kyverno/assistant](https://github.com/kyverno/assistant/tree/main/.github/actions/pr-management).
Path labels continue to apply automatically. The hourly readiness check and daily
stale sweep initially run in **preview mode**: they log proposed changes but do
not label, comment on, or close PRs.

Once enabled, readiness checks classify DCO, CI (including Netlify), merge
conflicts, and review threads awaiting the author. `ready-for-review` means no
author action is outstanding, not that the PR is approved for merge. Workflows
awaiting maintainer approval are not the author's responsibility.

Author-blocked PRs become `stale` after 7 days without a new commit and may close
after 14 days, but never before a 7-day warning period has elapsed. A new commit
resets the cycle; a comment alone does not. Ready PRs receive a reviewer reminder
after 7 days instead of being closed. PRs idle for 30 days or more
(`backlog_days`) get no reviewer reminder or reviewer ping in stale warnings;
only the author is notified. Drafts, Dependabot PRs, and PRs labeled
`no-stale` or `hold` are exempt from stale handling and reminders.

Maintainers can review previews in **Actions > PR lifecycle**, then manually run
either operation with `dry_run` disabled. Before doing so, run **Actions > Sync
labels** with `dry_run` disabled to provision lifecycle labels. To enable
scheduled readiness after reviewing its preview, replace that job's `dry-run` expression with `"false"` in
`.github/workflows/pr-management.yaml`. Enable the stale job separately only
after reviewing the backlog and exemptions. Reviewer reminders use
`@kyverno/website-maintainers` when no reviewer or assignee is available.
Repository settings live in `.github/pr-management.json`, label definitions in `.github/labels.yml`, and
readiness uses the shared action's built-in checks (add `.github/pr-readiness-checks.yml` to change them).
Action updates must remain pinned to a reviewed commit SHA.

#### Overview

The Kyverno website is a static site designed and built using [Astro](https://astro.build/). It uses the [Starlight](https://starlight.astro.build/) documentation theme and is built and hosted on [Netlify](https://www.netlify.com/). The contents of the website are written as standard Markdown and MDX files allowing easy editing and contribution. For more detailed development information, see [DEVELOPMENT.md](./DEVELOPMENT.md).

#### Developing on GitHub Codespaces

This repository can be developed using [GitHub Codespaces](https://github.com/features/codespaces), which provides a containerized development environment with all the necessary tools. If a devcontainer configuration is available, creating a Codespace will automatically set up the environment with Node.js and npm.

If you are new to Codespaces and devcontainers, please see the introductory guide [here](https://docs.github.com/en/codespaces/setting-up-your-project-for-codespaces/adding-a-dev-container-configuration/introduction-to-dev-containers).

#### Developing Locally

The Kyverno website requires Node.js v24 or higher and npm to be installed. When developing locally, ensure you have the correct Node.js version installed.

To check your Node.js version:

```sh
$ node --version
v24.11.1
```

You should see v24 or higher. If you need to install or update Node.js, visit [nodejs.org](https://nodejs.org/).

After cloning the repository, install dependencies:

```sh
npm install
```

For more detailed setup instructions, see [DEVELOPMENT.md](./DEVELOPMENT.md).

#### Testing Changes

Once you have made your changes, inspect them visually by rendering the website.

```sh
npm run dev
```

The development server will start at `http://localhost:4321`. The site will automatically reload when you make changes to source files.

For more information about testing and building, see [DEVELOPMENT.md](./DEVELOPMENT.md).

#### Before Submitting a Pull Request

Before opening a PR, please ensure that:

- [ ] Documentation links and formatting render correctly
- [ ] Changes have been reviewed for typos or grammar issues
- [ ] The website builds and runs successfully using `npm run dev`
- [ ] Commits are signed off according to the [DCO requirements](#developer-certificate-of-origin-dco-sign-off)

### Get In Touch

#### Slack

Kyverno maintains a thriving community with two different opportunities to participate. The largest is the [Kubernetes Slack workspace](https://slack.k8s.io/#kyverno) and the other is the [CNCF Slack workspace](https://cloud-native.slack.com/#kyverno).

#### Community Meetings

- View upcoming Kyverno meetings on the [community meetings page](https://kyverno.io/community/#meetings)
- View the [Kyverno meeting calendar](https://zoom-lfx.platform.linuxfoundation.org/meetings/kyverno?view=week)
- Join the [Kyverno Google Group](https://groups.google.com/g/kyverno) to receive project updates and meeting invites

#### Community Page

Explore the [Kyverno Community Page](https://kyverno.io/community/) to learn
more about the project, meet the maintainers, and discover more ways to get
involved.

## Developer Certificate of Origin (DCO) Sign off

For contributors to certify that they wrote or otherwise have the right to submit the code they are contributing to the project, we require everyone to acknowledge this by signing their work acknowledging the [DCO](https://developercertificate.org/).

For a complete guide on DCO, please see [this article](https://www.secondstate.io/articles/dco/).

For users of Visual Studio Code, there is a convenient setting in the git extension named "Always Sign Off" which, when checked, allows VS Code to sign all commits.
