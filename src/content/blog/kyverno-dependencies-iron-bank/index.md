---
date: 2026-12-15
title: 'Kyverno and Iron Bank images: what happened and what we changed'
tags:
  - Security
excerpt: A recent report flagged Go modules from a Section 1260H-listed company in Kyverno images on Iron Bank. This post explains why the modules were there, how we removed them, and what you should do.
draft: false
authors:
  - name: Jim Bugwadia
---

On November 27, 2026, American Intelligence published a [report on Iron Bank supply chain findings](https://www.americanintelligence.com/news/iron-bank-supply-chain-findings). Iron Bank is the U.S. Department of War (DoW) repository of hardened container images. The report reviewed 1,616 Iron Bank hardening manifests and flagged 22 images that include code from companies on the Section 1260H list, which the DoW publishes to identify Chinese military companies operating in the United States.

Kyverno is one of the projects the report names. It says that Kyverno 1.19.2 requires 13 Go modules from Alibaba Cloud, and that the Kyverno admission controller and reports controller in Big Bang 4.2.0, the DoW Platform One Kubernetes distribution, include them.

That finding is accurate. We thank the authors for the report and for their attention to software supply chains. This post explains where the modules came from, what kind of risk they were, what we changed, and what you should do.

## Where the modules came from

Kyverno verifies container image signatures and attestations. To do this, it uses [Sigstore cosign](https://github.com/sigstore/cosign), a widely used open source tool and library for signing and verifying software artifacts.

The cosign command-line packages include credential helpers, small plugins that get registry passwords from cloud providers. One of them is the Alibaba Cloud Container Registry helper, which depends on the Alibaba Cloud SDK. That SDK accounts for the 13 modules in the report, such as `github.com/alibabacloud-go/cr-20181201` and `github.com/aliyun/credentials-go`.

Kyverno never imported these modules directly. Each one was marked `// indirect` in `go.mod`, which means it was a dependency of a dependency.

- In 1.19, the modules came in through the cosign command-line packages that the legacy manifest verification and image verification code used.
- Kyverno 1.20.0 removed most of those code paths. One remained: the image verifier called `AttestationToPayloadJSON` from the cosign `pkg/policy` package. That package imports the cosign command-line options package to read a few predicate type constants, and the options package imports the Alibaba Cloud credential helper.

## What kind of risk this is

Code that a binary doesn't need adds attack surface. Go also runs the `init` functions of every linked package at startup, even for features you don't use. The report raises a fair point, so we removed the modules.

The report doesn't cite a CVE, a CISA Known Exploited Vulnerabilities (KEV) entry, or an end-of-life component for Kyverno. Its concern is who publishes the code, not a known flaw in it.

The report also warns that a malicious update could arrive through a routine dependency update. Go limits that risk but doesn't remove it. `go.mod` pins each module version, and `go.sum` records its content hash, which Go checks against the public [Go checksum database](https://sum.golang.org). A published version can't change, and a new version enters a Kyverno build only when a maintainer reviews and merges a pull request. Review is the control, so fewer dependencies means less to review.

Each Kyverno release publishes a CycloneDX software bill of materials (SBOM) for every binary, generated from the Go module graph. You can also list the modules in any Kyverno binary yourself, as shown in the "What you should do" section.

## What we changed

In [kyverno/kyverno#19204](https://github.com/kyverno/kyverno/pull/19204), we replaced the cosign helper with an equivalent function inside the Kyverno image verifier, with unit tests that cover every cosign predicate type. That change removed the cosign command-line options package, the Alibaba Cloud credential helper, and all 13 flagged modules. In total, about 35 indirect modules left `go.mod`.

Other projects that use cosign can run into the same problem. In [sigstore/cosign#5307](https://github.com/sigstore/cosign/pull/5307), we proposed moving the predicate type definitions out of the cosign command-line options package, so that libraries can use them without the command-line dependencies.

We backported the change to the 1.20 release branch in [kyverno/kyverno#19211](https://github.com/kyverno/kyverno/pull/19211). It ships in Kyverno 1.20.1, scheduled for December 18, 2026.

Kyverno 1.19 reaches these modules through several legacy code paths that 1.20 removed, so a 1.19 patch can't remove them without major changes. To get a Kyverno release without the flagged modules, upgrade to 1.20.1.

The following table shows the number of flagged modules in each Kyverno binary.

| Binary                | 1.19.2 | 1.20.0 | 1.20.1 |
| --------------------- | ------ | ------ | ------ |
| Admission controller  | 13     | 13     | 0      |
| Reports controller    | 13     | 13     | 0      |
| Background controller | 13     | 0      | 0      |
| Cleanup controller    | 13     | 0      | 0      |
| Init container        | 13     | 0      | 0      |
| CLI                   | 13     | 13     | 0      |

In 1.20.0, the background controller, cleanup controller, and init container no longer contained these modules, because that release removed legacy code paths. This matches the report, which lists only the admission controller and reports controller for Big Bang 4.2.0.

This change doesn't affect how Kyverno authenticates to registries. Image pull secrets and the existing registry credential settings work as before.

## What you should do

1. Upgrade to Kyverno 1.20.1 when it's released on December 18, 2026. If you run 1.19, plan your upgrade to 1.20.
1. Check any Kyverno image for the flagged modules. This example uses [crane](https://github.com/google/go-containerregistry/tree/main/cmd/crane) to extract the admission controller binary, and prints `0` when the image is clean:

   ```sh
   crane export ghcr.io/kyverno/kyverno:v1.20.1 - | tar -xO ko-app/kyverno > kyverno
   go version -m kyverno | grep -ciE 'alibabacloud|aliyun'
   ```

## Dependency footprint

Removing these modules is part of ongoing work to link only what each binary needs. Since 1.19, we've removed legacy code paths, dropped unused libraries, and narrowed imports.

The following table shows the number of Go modules linked into each binary. To reproduce a count, run `go list -deps -f '{{with .Module}}{{.Path}}{{end}}' ./cmd/<binary> | sort -u | wc -l` in the Kyverno repository.

| Binary                | 1.19.2 | 1.20.0 | `main` | Change since 1.19.2 |
| --------------------- | ------ | ------ | ------ | ------------------- |
| Admission controller  | 334    | 287    | 253    | -24%                |
| Reports controller    | 331    | 285    | 251    | -24%                |
| Background controller | 331    | 207    | 207    | -37%                |
| Cleanup controller    | 332    | 208    | 208    | -37%                |

Across the project, `go.mod` went from 410 required modules in 1.19.2 to 339 on `main`, a drop of 17%.

## Other supply chain controls

The project also uses the following controls:

- **Signatures, SBOMs, and provenance.** Kyverno signs every release image with cosign and publishes a CycloneDX SBOM for every binary. Releases include SLSA provenance, generated with the [SLSA Level 3](/blog/slsa-3) container generator.
- **OpenSSF Scorecard.** As of October 2026, Kyverno scores 7.8 out of 10 on the [OpenSSF Scorecard](https://scorecard.dev/viewer/?uri=github.com/kyverno/kyverno). We're working on the remaining gaps, such as workflow token permissions.
- **Image scanning.** Trivy scans Kyverno on every push to `main` and release branches, and once a day. A workflow opens GitHub issues for new findings.
- **Dependency updates.** Since June 2026, maintainers have merged more than 120 dependency updates, such as the fix for CVE-2026-97044 in [kyverno/kyverno#19200](https://github.com/kyverno/kyverno/pull/19200).
- **AI vulnerability scanning.** Kyverno is enrolled in [OSS Scanner](https://red.anthropic.com/oss-scanner/), a free Anthropic service for established, infrastructure-critical open source projects. Anthropic models scan the Kyverno source in a sandbox with no internet access. The pipeline double-checks each finding, analyzes the root cause, and proposes a patch. Maintainers receive the reports and triage them.
- **Pinned GitHub Actions.** Kyverno workflows pin GitHub Actions to commit SHAs, and a CI check enforces it. The one exception is the SLSA generator, which requires a version tag.
- **Coordinated disclosure.** Security researchers and our own reviews examined the newer CEL-based policy types closely in 2026. We published 44 security advisories as a result, each fixed in a release. To report an issue, follow the [Kyverno security policy](https://github.com/kyverno/kyverno/security/policy).

## Options for regulated environments

The Kyverno community supports the latest minor release and fixes issues on its release branches. If you run Kyverno in regulated environments, such as the U.S. public sector, consider a distribution from one of the vendors listed on the [Kyverno support page](https://kyverno.io/support/).

Commercial distributions typically offer:

- Long-term support for older Kyverno versions, with backported fixes.
- Hardened images with SBOMs and provenance attestations.
- Service-level agreements for vulnerability response.
- Guidance on requirements such as FedRAMP, DISA STIGs, and procurement rules tied to the Section 1260H list.

For example, Nirmata Enterprise for Kyverno 1.19 is removing the flagged modules by removing the legacy `verifyManifests` rule, a change the community won't make in an open source patch release.

Disclosure: I work at Nirmata, one of the vendors listed.

Whichever source you use, verify Kyverno image signatures, review the SBOM for each release, and upgrade to the latest patch release.

## Get involved

If you find a security issue in Kyverno, report it privately by following the [Kyverno security policy](https://github.com/kyverno/kyverno/security/policy). For questions about this post, join the `#kyverno` channel on the [Kubernetes Slack](https://slack.k8s.io).
