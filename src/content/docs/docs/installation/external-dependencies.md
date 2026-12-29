---
title: External Dependencies
excerpt: Services outside the cluster that Kyverno can contact, how to avoid them, and what happens when they are unavailable.
sidebar:
  order: 40
---

Once its container images are available, Kyverno needs only the Kubernetes API server to start and to enforce policies. It contacts services outside the cluster only when a policy or a setting requires it.

This page lists those services, how Kyverno uses them, how to avoid or replace them, and what happens when they can't be reached.

## Summary

| Dependency                                                   | Used when                                                                         | Default endpoint                                   | How to avoid or replace it                                                                                     |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| [Kyverno images and charts](#kyverno-images-and-helm-charts) | Installing, upgrading, or rescheduling Kyverno                                    | `ghcr.io` or `reg.kyverno.io`, `kyverno.github.io` | Mirror the images and charts                                                                                   |
| [OCI registries](#oci-registries)                            | A policy verifies images or reads image metadata                                  | The registry in each image reference               | Use an internal registry                                                                                       |
| [Cloud credential services](#cloud-credential-services)      | Kyverno authenticates to a cloud registry with a credential provider              | The cloud provider's identity service              | Use registry pull secrets                                                                                      |
| [Sigstore TUF repository](#sigstore-tuf-repository)          | An `ImageValidatingPolicy` verifies Cosign signatures                             | `tuf-repo-cdn.sigstore.dev`                        | Provide a trusted root in the policy, use a TUF mirror, or verify with a key or certificate and ignore the log |
| [Rekor transparency log](#rekor-transparency-log)            | `ctlog.url` is set and the signature doesn't include proof that it was logged     | The URL in `ctlog.url`                             | Use signatures that include the proof, or a private Rekor instance                                             |
| [Key management services](#key-management-services)          | A Cosign attestor sets `key.kms`                                                  | The KMS in the key URI                             | Provide the public key in the policy                                                                           |
| [Certificate revocation](#certificate-revocation-for-notary) | A Notary signing certificate lists OCSP or CRL endpoints                          | The endpoints in the certificate                   | Host the endpoints where Kyverno can reach them                                                                |
| [HTTP services](#http-services-called-by-policies)           | A policy calls the HTTP library, or a `GlobalContextEntry` sets `apiCall.service` | The URL in the policy or entry                     | Don't use these features, or restrict them                                                                     |
| [Telemetry backends](#telemetry-backends)                    | Tracing or OpenTelemetry metrics are configured                                   | None, both are off by default                      | Leave them off                                                                                                 |

The [Kyverno CLI](#kyverno-cli) has its own dependencies.

## Kyverno images and Helm charts

**Use:** Nodes pull the Kyverno images, and Helm downloads the chart from `https://kyverno.github.io/kyverno/`. The default image registry depends on the chart version. To list the images for your version and values, including those used by Helm hooks, run:

```sh
helm template kyverno kyverno/kyverno -n kyverno | grep 'image:' | sort -u
```

**Avoid or replace:** Mirror the images and set `global.image.registry` to your registry. Kyverno then uses it for every image that doesn't set its own registry, and keeps the repository paths, such as `kyverno/kyverno`. The image for `helm test` sets its own, so also set `test.image.registry` if you run the chart's tests.

**If unavailable:** Running Pods aren't affected. New Pods can't start on Nodes that don't already have the images, which can leave Kyverno unavailable after a restart.

## OCI registries

**Use:** Kyverno contacts the registry of the image being checked in order to:

- fetch signatures and attestations for an [ImageValidatingPolicy](/docs/policy-types/image-validating-policy)
- resolve tags to digests
- read metadata with [`image.GetMetadata()`](/docs/policy-types/cel-libraries#imagedata-library)

Registries often redirect downloads to another host. For example, `ghcr.io` redirects to `pkg-containers.githubusercontent.com`, so firewalls must allow both.

**Avoid or replace:** Mirror the images to an internal registry along with their signatures and attestations. Policies that only inspect the image reference, for example with the [Image library](/docs/policy-types/cel-libraries#image-library), don't contact a registry.

**If unavailable:** The check can't be completed. See [What happens to requests](#what-happens-to-requests).

## Cloud credential services

**Use:** For a private registry in Amazon ECR, Google Artifact Registry, or Azure Container Registry, a credential provider can get a token from the cloud's identity service. `ImageValidatingPolicy` uses only the providers in its own [`spec.credentials.providers`](/docs/policy-types/image-validating-policy#credentials). Other policy types use the `features.registryClient.credentialHelpers` Helm value.

**Avoid or replace:** Use registry pull secrets, and remove the providers you don't need.

**If unavailable:** Kyverno can't authenticate, so requests to private registries fail.

## Sigstore TUF repository

**Use:** To verify a Cosign signature, Kyverno needs Sigstore's trusted certificates and keys. By default it downloads them from Sigstore's public TUF repository. This applies to keyless verification. It also applies to verification with a key or certificate, unless the transparency log is ignored.

**Avoid or replace:** Set one of these on the Cosign attestor:

- **Trusted root:** Set `trustedRoot` to the trusted root JSON, either as an inline `value` or as an `expression` that reads it from the cluster. Kyverno then doesn't contact a TUF repository. You must update the trusted root yourself when Sigstore rotates its keys. See [Sigstore Trusted Root](/docs/policy-types/image-validating-policy#sigstore-trusted-root).
- **TUF mirror:** Set `tuf.mirror` to the URL of your mirror. If the mirror has its own root, also set `tuf.root`.
- **Key or certificate without the log:** Set `ctlog.insecureIgnoreTlog: true`. Kyverno then uses only the key or certificate in the policy. This removes the evidence of when the image was signed, so use it only for keys you control.

This example verifies a public key without contacting Sigstore:

```yaml
attestors:
  - name: internal-key
    cosign:
      key:
        data: |
          -----BEGIN PUBLIC KEY-----
          ...
          -----END PUBLIC KEY-----
      ctlog:
        insecureIgnoreTlog: true
        insecureIgnoreSCT: true
```

:::caution[Global TUF settings]
The `features.tuf` Helm values don't change which TUF repository an `ImageValidatingPolicy` uses. Configure it on each attestor.

If `features.tuf.enabled` is `true`, the admission and reports controllers also contact the TUF mirror when they start, and exit if they can't reach it. Leave it off in a cluster without access to the mirror.
:::

**If unavailable:** Verification fails, even if the image is correctly signed.

## Rekor transparency log

**Use:** Most Cosign signatures include proof that they were recorded in the log, and Kyverno checks that proof without contacting Rekor. If the proof is missing and the attestor sets `ctlog.url`, Kyverno searches that Rekor instance.

**Avoid or replace:** Upload to the log when you sign, so that the signature includes the proof. To use a private Rekor instance, set `ctlog.url` and `ctlog.rekorPubKey`.

**If unavailable:** Signatures that include the proof still verify. Others fail.

## Key management services

**Use:** If a Cosign attestor sets `key.kms`, Kyverno gets the public key from AWS KMS, Azure Key Vault, Google Cloud KMS, or HashiCorp Vault.

**Avoid or replace:** Export the public key and set it in `key.data`, or read it from the cluster with `key.expression`.

**If unavailable:** Verification with that attestor fails.

## Certificate revocation for Notary

**Use:** When Kyverno verifies a Notary signature, it checks whether the signing certificates were revoked. It contacts the OCSP or CRL endpoints listed in the certificates. Certificates that list no endpoints don't cause any requests.

**Avoid or replace:** The check can't be turned off. If you run your own certificate authority, host its endpoints where Kyverno can reach them.

**If unavailable:** The revocation status is unknown, so verification fails.

## HTTP services called by policies

**Use:** Policies can call any HTTP service with the [HTTP library](/docs/policy-types/cel-libraries#http-library). A [GlobalContextEntry](/docs/policy-types/global-context-caching) with `apiCall.service` calls one on a schedule and caches the response.

**Avoid or replace:** Kyverno makes these calls only if you create such policies or entries. To limit the allowed destinations, see [HTTP Calls](/docs/installation/customization#http-calls). Prefer a `GlobalContextEntry` for data that changes slowly, because policies then read the cached response instead of waiting for the service.

**If unavailable:** A policy that uses the HTTP library can't be evaluated. See [Behavior on Cache Failure](/docs/policy-types/global-context-caching#behavior-on-cache-failure) for `GlobalContextEntry`.

## Telemetry backends

**Use:** Kyverno sends [traces](/docs/guides/tracing) and [OpenTelemetry metrics](/docs/guides/monitoring#opentelemetry-setup) to the collector you configure. By default, tracing is off and metrics are only exposed for Prometheus to collect.

**Avoid or replace:** Leave both off, or run the collector in the cluster.

**If unavailable:** You lose telemetry data. Policies are still enforced.

## Kyverno CLI

The CLI downloads policies and resources when you pass it a URL or a Git repository. [`kyverno oci`](/docs/kyverno-cli/reference/kyverno_oci) commands contact the registry you name. Verifying images with the CLI uses the same registry, Sigstore, and Notary services as in the cluster. Use local files and an internal registry to avoid external calls.

## What happens to requests

When a policy can't reach a dependency during admission, the result depends on whether Kyverno responds before the webhook times out. The [default timeout](/docs/installation/customization#container-flags) is 10 seconds.

**The webhook times out.** This is common when a firewall silently drops traffic. The API server applies the policy's `failurePolicy`: `Fail` rejects the request, even if the policy only audits, and `Ignore` admits it.

**Kyverno responds with an error.** The result depends on the policy type:

| Policy type             | `Deny` with `failurePolicy: Fail` | `Deny` with `failurePolicy: Ignore` | `Audit` or `Warn` |
| ----------------------- | --------------------------------- | ----------------------------------- | ----------------- |
| `ValidatingPolicy`      | Rejected                          | Admitted                            | Admitted          |
| `ImageValidatingPolicy` | Rejected                          | **Rejected**                        | Admitted          |

:::caution[Ignore doesn't cover image verification errors]
With `validationActions: [Deny]`, an `ImageValidatingPolicy` rejects images it can't verify, even with `failurePolicy: Ignore`. To admit them while a dependency is unavailable, change the action to `Audit`.
:::

## Air-gapped clusters

To run Kyverno without internet access:

1. Mirror the [Kyverno chart and images](#kyverno-images-and-helm-charts), and set `global.image.registry`.
2. Leave `features.tuf.enabled`, tracing, and OpenTelemetry metrics off, or point them at internal services.
3. Mirror the images your policies verify, along with their signatures and attestations.
4. Set `trustedRoot` or `tuf.mirror` on each Cosign attestor, or use a key with `ctlog.insecureIgnoreTlog: true`.
5. If a Cosign attestor uses `key.kms`, replace it with the public key, or use a key management service that Kyverno can reach inside your network.
6. If you verify Notary signatures, make the OCSP and CRL endpoints listed in the signing certificates reachable inside your network.
7. Block outbound traffic with network policies. See the [egress requirements](/docs/guides/security#networking) for examples.

If the cluster reaches the internet through a proxy, see [Proxy](/docs/installation/customization#proxy).
