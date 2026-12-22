---
title: Overview
excerpt: Kyverno policy types and supporting resources.
sidebar:
  order: 1
---

Kyverno uses [Common Expression Language (CEL)](https://kubernetes.io/docs/reference/using-api/cel/) to validate, mutate, generate, and delete resources, and to verify container images. Policies can be applied in Kubernetes clusters and, where supported, to JSON payloads outside Kubernetes.

## Policy Types

All policy types below use `policies.kyverno.io/v1`.

| Policy Type                                                         | Description                                          |
| ------------------------------------------------------------------- | ---------------------------------------------------- |
| [ValidatingPolicy](/docs/policy-types/validating-policy)            | Validate Kubernetes resources or JSON payloads       |
| [MutatingPolicy](/docs/policy-types/mutating-policy)                | Mutate new or existing resources                     |
| [GeneratingPolicy](/docs/policy-types/generating-policy)            | Create or clone resources based on flexible triggers |
| [DeletingPolicy](/docs/policy-types/deleting-policy)                | Delete matching resources based on a schedule        |
| [ImageValidatingPolicy](/docs/policy-types/image-validating-policy) | Verify container image signatures and attestations   |

Each policy type also has a namespaced variant: `NamespacedValidatingPolicy`, `NamespacedMutatingPolicy`, `NamespacedGeneratingPolicy`, `NamespacedDeletingPolicy`, and `NamespacedImageValidatingPolicy`. These apply only to resources in the namespace in which the policy is created.

### Disabling namespaced policies

Namespaced policies let namespace admins author policies for their own namespace. Clusters that don't need that can turn them off with the Helm value `features.namespacedPolicies.enabled=false`. Each controller's `<controller>.featuresOverride.namespacedPolicies.enabled` takes precedence over the global value, so remove any override set to `true`. Without Helm, set the `--enableNamespacedPolicies=false` container flag on every controller (admission, background, cleanup and reports): the flag only affects the controller that receives it. They are enabled by default; a future release disables them by default, so set the value explicitly to keep them.

While they are disabled:

- Kyverno does not load or enforce them, and queued background work for them is dropped.
- Creating a namespaced policy that Kyverno would evaluate, or changing the spec of one so that Kyverno would evaluate it, is denied. Policies whose evaluation mode hands them to another engine, such as Kyverno Authz, are still admitted. Labeling and deleting still work, so existing ones can be cleaned up.
- With the global Helm value `features.namespacedPolicies.enabled=false`, the aggregated namespace admin role no longer grants write access to them. The role follows only the global value: per-controller overrides and the container flag don't change it.
- Existing namespaced policies are kept, but report `ready: false` with a `NamespacedPoliciesEnabled=False` condition. `NamespacedValidatingPolicy`, `NamespacedMutatingPolicy` and `NamespacedImageValidatingPolicy` are only marked when Kyverno evaluates them, not when their evaluation mode hands them to another engine such as Kyverno Authz.

`helm install` and `helm upgrade` fail when namespaced policies that Kyverno evaluates exist on the cluster while they would be disabled, so enforcement isn't dropped silently. Set `upgrade.acknowledgeNamespacedPoliciesNotEnforced=true` to proceed anyway. The check also runs as a pre-install/pre-upgrade hook Job (`upgrade.namespacedPolicyCheck.enabled`), for GitOps tools that don't evaluate Helm's `lookup`.

The check can't run when the chart is rendered offline with `global.templating.enabled=true`: `lookup` can't see the cluster and the hook Job is omitted. The same applies when `upgrade.namespacedPolicyCheck.enabled=false` and the tool doesn't evaluate `lookup`. In those cases, check for existing namespaced policies yourself before applying the manifests, for example with `kubectl get nvpol,nmpol,ngpol,ndpol,nivpol -A`.

For existing installations using earlier policy APIs, see [Migrating to CEL Policies](/docs/guides/migration-to-cel). Use the version selector to access reference documentation for older Kyverno releases.

## Supporting Resource Types

| Resource Type                                                   | Description                                                      | API Version               |
| --------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------- |
| [PolicyException](/docs/guides/exceptions)                      | Exempt resources from policies using CEL match conditions        | `policies.kyverno.io/v1`  |
| [GlobalContextEntry](/docs/policy-types/global-context-caching) | Cache Kubernetes resources or external API data for policies     | `kyverno.io/v2`           |
| UpdateRequest                                                   | Internal type used for background generate and mutate processing | `kyverno.io/v2`           |
| [PolicyReport / ClusterPolicyReport](/docs/guides/reports)      | Policy results reporting                                         | `wgpolicyk8s.io/v1alpha2` |
| EphemeralReport / ClusterEphemeralReport                        | Internal intermediary report types                               | `reports.kyverno.io/v1`   |

## API Versions

Use `policies.kyverno.io/v1` in policy and exception manifests, and `kyverno.io/v2` for GlobalContextEntry. Consult the [upgrade guide](/docs/installation/upgrading) before changing Kyverno versions. The [`kyverno migrate`](/docs/kyverno-cli/reference/kyverno_migrate) command rewrites stored objects to their current storage version; it does not translate policy logic between policy types.
