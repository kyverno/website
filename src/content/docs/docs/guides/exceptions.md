---
title: Policy Exceptions
excerpt: Create an exception to an existing policy using a PolicyException.
sidebar:
  order: 110
---

:::caution[Warning]
PolicyExceptions are disabled by default. To enable them, set the `enablePolicyException` flag to `true`. When enabling PolicyExceptions, you must also specify which namespaces they can be used in by setting the `exceptionNamespace` flag. If you leave `exceptionNamespace` unset, Kyverno applies no exception to CEL policies, and the Helm chart fails to render when exceptions are enabled without a namespace. See [Scope of a PolicyException](#scope-of-a-policyexception).
For more information, see [Container Flags](/docs/installation/customization#container-flags).
:::

Although Kyverno policies contain multiple methods to provide fine-grained control as to which resources they act upon, all these mechanisms have in common that the resources which they are intended to exclude must occur in the same rule definition. This may be limiting in situations where policies may not be directly editable, or doing so imposes an operational burden.

For example, in organizations where multiple teams must interact with the same cluster, a team responsible for policy authoring and administration may not be the same team responsible for submission of resources. In these cases, it can be advantageous to decouple the policy definition from certain exclusions. Additionally, there are often times where an organization or team must allow certain exceptions which would violate otherwise valid rules but on a one-time basis if the risks are known and acceptable. Both of these are use cases for a **PolicyException** resource.

A `PolicyException` is a Namespaced Custom Resource which allows a resource(s) to be allowed past a given policy and rule combination. The current PolicyException is defined in the `policies.kyverno.io` API group and works with all CEL-based [policy types](/docs/policy-types/overview) such as `ValidatingPolicy` and `ImageValidatingPolicy`.

## PolicyExceptions for CEL Policies

PolicyExceptions in the `policies.kyverno.io` group (introduced in Kyverno 1.14) support **CEL expressions** to selectively skip policy enforcement for policy types like `ValidatingPolicy` and `ImageValidatingPolicy` in both **admission** and **background** modes.

- A **CEL expression** under `matchConditions` dynamically matches target resources (e.g., by name, namespace, or labels).
- The `policyRefs` field specifies the **policy name** and **policy kind** being excluded from enforcement.
- If the match condition evaluates to `true`, the referenced rule is **skipped** and logged accordingly in **PolicyReports**.
- Optional **CEL validations** under `validations` define [compensating controls](#compensating-controls) that a matched resource must also satisfy before the exception is granted.

### Scope of a PolicyException

Two fields decide which policies an exception can affect:

| Field                | Meaning                                                                         | Checked against                             |
| -------------------- | ------------------------------------------------------------------------------- | ------------------------------------------- |
| `metadata.namespace` | The namespace the exception lives in. It tells Kyverno who wrote the exception. | The `exceptionNamespace` flag               |
| `spec.namespaces`    | The namespaces whose policies the exception targets.                            | The namespace of the policy being evaluated |

The `exceptionNamespace` flag sets which namespaces Kyverno trusts to author exceptions:

| `exceptionNamespace`                     | Exceptions accepted from | A namespaced policy in `tenant-a` accepts                                     | A cluster-scoped policy accepts     |
| ---------------------------------------- | ------------------------ | ----------------------------------------------------------------------------- | ----------------------------------- |
| Unset (default)                          | No namespace             | No exception                                                                  | No exception                        |
| A namespace, such as `policy-exceptions` | That namespace only      | Exceptions from `policy-exceptions` that list `tenant-a` in `spec.namespaces` | Exceptions from `policy-exceptions` |
| `*`                                      | Every namespace          | Exceptions from `tenant-a` that list `tenant-a` in `spec.namespaces`          | Exceptions from any namespace       |

A concrete namespace is also the central namespace. One exception there can cover policies in many namespaces, and `spec.namespaces` selects which ones. A policy author whose namespace is not the central namespace can't exempt their own policy, because exceptions written anywhere else are ignored.

For a namespaced policy, such as a `NamespacedValidatingPolicy`, Kyverno applies two checks, and both must pass:

1. The exception lives in a namespace that `exceptionNamespace` accepts. With `*`, that is the policy's own namespace.
2. The policy's namespace is in `spec.namespaces`.

A cluster-scoped policy, such as a `ValidatingPolicy`, has no namespace, so only the first check applies and `spec.namespaces` is ignored.

`spec.namespaces` only narrows reach. It can't extend the reach that `exceptionNamespace` allows. With a concrete central namespace, listing `tenant-a` lets the exception target policies in `tenant-a`. With `*`, `spec.namespaces` must contain only the exception's own namespace; listing another namespace is rejected.

`policyRefs` names a policy by `name` and `kind` only, so `spec.namespaces` is how you say which namespace's copy of a namespaced policy you mean. This matters when two namespaces each have a policy with the same name.

For example, with `exceptionNamespace` set to `policy-exceptions`, this exception exempts the `require-team-label` policy in `tenant-a` and leaves a policy of the same name in `tenant-b` enforced:

```yaml
apiVersion: policies.kyverno.io/v1
kind: PolicyException
metadata:
  name: allow-unlabelled
  namespace: policy-exceptions
spec:
  namespaces:
    - tenant-a
  policyRefs:
    - name: require-team-label
      kind: NamespacedValidatingPolicy
  matchConditions:
    - name: skip-by-name
      expression: "object.metadata.name == 'unlabelled'"
```

An exception that references a namespaced policy kind and omits `spec.namespaces` is rejected:

```text
spec.namespaces: Required value: must be set when policyRefs[0] references a namespaced policy
```

With `exceptionNamespace` set to `*`, an exception for a namespaced policy can list only its own namespace. An exception in `tenant-a` that lists `tenant-b` is rejected:

```text
spec.namespaces[1]: Invalid value: "tenant-b": exceptionNamespace is "*": a namespaced policy only accepts exceptions from its own namespace, so this entry must equal the exception namespace "tenant-a"
```

Each entry in `spec.namespaces` must be a valid namespace name.

:::caution[Warning]
With `exceptionNamespace` set to `*`, an exception from any namespace can still exempt a cluster-scoped policy in every namespace. Set `exceptionNamespace` to a dedicated namespace and limit who can create PolicyExceptions there.
:::

#### Upgrading

- If `exceptionNamespace` was empty and exceptions were enabled, Kyverno used to accept exceptions from every namespace. It now accepts none. Set a namespace, or set `*` to keep the previous reach for cluster-scoped policies. Under `*`, namespaced policies accept only exceptions from their own namespace.
- With `*`, an exception in one namespace stops applying to a namespaced policy in another namespace. Move the exception into the policy's namespace and set `spec.namespaces` to only that namespace. Otherwise, keep `exceptionNamespace` set to the concrete central namespace and list the policy's namespace in `spec.namespaces`.
- An existing exception for a namespaced policy that doesn't set `spec.namespaces` stops applying until you add the field.
- If you manage the PolicyException CRDs separately from the Helm chart, upgrade them before the Kyverno controllers. An older CRD prunes `spec.namespaces`.

### Using PolicyException with ValidatingPolicy in Admission Mode

The following `ValidatingPolicy` enforces that all `Deployment` resources must include the label `env=prod`. If this condition is not met, the policy denies the request.

```yaml
apiVersion: policies.kyverno.io/v1
kind: ValidatingPolicy
metadata:
  name: require-prod-label
spec:
  validationActions:
    - Deny
  matchConstraints:
    resourceRules:
      - apiGroups: ['apps']
        apiVersions: ['v1']
        resources: ['deployments']
        operations: ['CREATE', 'UPDATE']
  validations:
    - expression: >-
        has(object.metadata.labels) && object.metadata.labels.env == 'prod'
      messageExpression: "'Deployment must have label env=prod.'"
```

To exclude a specific `Deployment` from the above policy enforcement, a `PolicyException` can be defined. This example uses a CEL expression to match the `Deployment` named `skipped-deployment`, allowing it to bypass the validation.

```yaml
apiVersion: policies.kyverno.io/v1
kind: PolicyException
metadata:
  name: exclude-skipped-deployment
  namespace: default
spec:
  policyRefs:
    - name: require-prod-label
      kind: ValidatingPolicy
  matchConditions:
    - name: skip-by-name
      expression: "object.metadata.name == 'skipped-deployment'"
```

This exception lives in the `default` namespace, so it applies to the cluster-scoped `ValidatingPolicy` only when `exceptionNamespace` is `default` or `*`.

When the exception is triggered during a live admission request, Kyverno logs the decision in a `PolicyReport`. Below is an example showing the policy rule was skipped due to the matching `PolicyException`.

```yaml
apiVersion: wgpolicyk8s.io/v1alpha2
kind: PolicyReport
metadata:
  namespace: default
  labels:
    app.kubernetes.io/managed-by: kyverno
  ownerReferences:
    - apiVersion: apps/v1
      kind: Deployment
      name: skipped-deployment
results:
  - policy: vpol-report-background-sample
    rule: exception
    result: skip
    message: 'rule is skipped due to policy exception: default/exclude-skipped-deployment'
    properties:
      exceptions: exclude-skipped-deployment
      process: admission review
    source: KyvernoValidatingPolicy
    scored: true
scope:
  apiVersion: apps/v1
  kind: Deployment
  name: skipped-deployment
  namespace: default
summary:
  pass: 0
  fail: 0
  warn: 0
  error: 0
  skip: 1
```

#### Interpreting PolicyReport Results from PolicyException

- **result: skip** — indicates the rule was not applied.
- **process: admission review** — confirms the evaluation occurred during a live admission request.
- **exceptions: exclude-skipped-deployment** — references the applied `PolicyException`.

Just like in admission mode, `PolicyException` also functions in background mode and supports other policy type `ImageValidatingPolicy`.

### Using PolicyException with ImageValidatingPolicy in Background Mode

In this example, a Pod named `skipped-pod` meets the match criteria of the policy. It is located in the default namespace, includes the label `prod: true`, and references an unsigned image from ghcr.io. As a result, this image should fail the background policy evaluation due to missing or invalid attestations and signatures.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: skipped-pod
  namespace: default
  labels:
    prod: 'true'
spec:
  containers:
    - name: nginx
      image: 'ghcr.io/kyverno/test-verify-image:unsigned'
```

The `ImageValidatingPolicy` shown below is configured to run only during background scans, not during admission. It targets Pod resources that have the label `prod: true`. When such a resource is encountered, the policy performs three layers of validation: it verifies the image signature using a provided notary certificate, checks for the presence of an SBOM attestation of type `CycloneDX`, and confirms that the payload format matches the expected structure.

```yaml
apiVersion: policies.kyverno.io/v1
kind: ImageValidatingPolicy
metadata:
  name: ivpol-sample
spec:
  webhookConfiguration:
    timeoutSeconds: 20
  failurePolicy: Ignore
  evaluation:
    admission:
      enabled: false
    background:
      enabled: true
  validationActions:
    - Audit
  matchConstraints:
    resourceRules:
      - apiGroups: ['']
        apiVersions: ['v1']
        operations: ['CREATE']
        resources: ['pods']
  matchConditions:
    - name: 'check-prod-label'
      expression: >-
        has(object.metadata.labels) && has(object.metadata.labels.prod) && object.metadata.labels.prod == 'true'
  matchImageReferences:
    - glob: ghcr.io/*
  attestors:
    - name: notary
      notary:
        certs:
          value: |-
            -----BEGIN CERTIFICATE-----
            MIIDTTCCAjWgAwIBAgIJAPI+zAzn4s0xMA0GCSqGSIb3DQEBCwUAMEwxCzAJB
            ...
            -----END CERTIFICATE-----
  attestations:
    - name: sbom
      referrer:
        type: sbom/cyclone-dx
  validations:
    - expression: >-
        images.containers.map(image, verifyImageSignatures(image, [attestors.notary])).all(e, e > 0)
      message: failed to verify image with notary cert
    - expression: >-
        images.containers.map(image, verifyAttestationSignatures(image, attestations.sbom, [attestors.notary])).all(e, e > 0)
      message: failed to verify attestation with notary cert
    - expression: >-
        images.containers.map(image, extractPayload(image, attestations.sbom).bomFormat == 'CycloneDX').all(e, e)
      message: sbom is not a cyclone dx sbom
```

This `PolicyException` is defined to exempt this pod from enforcement. The exception uses a CEL `expression—object.metadata.name == 'skipped-pod'`to identify the specific resource. It links to the `ImageValidatingPolicy` named `ivpol-sample`, and when the reports controller processes the pod, it detects that the exception applies. As a result, none of the image validation rules are executed for this resource.

```yaml
apiVersion: policies.kyverno.io/v1
kind: PolicyException
metadata:
  name: check-name
spec:
  policyRefs:
    - name: ivpol-sample
      kind: ImageValidatingPolicy
  matchConditions:
    - name: 'check-name'
      expression: "object.metadata.name == 'skipped-pod'"
```

Kyverno reports controller evaluates the pod as a result of [background scan](/docs/guides/reports). It detects that the resource matches the `PolicyException` and Kyverno logs the decision in a `PolicyReport`

```yaml
apiVersion: wgpolicyk8s.io/v1alpha2
kind: PolicyReport
metadata:
  namespace: default
  labels:
    app.kubernetes.io/managed-by: kyverno
  ownerReferences:
    - apiVersion: v1
      kind: Pod
      name: skipped-pod
results:
  - policy: ivpol-sample
    rule: exception
    result: skip
    message: 'rule is skipped due to policy exception: '
    properties:
      exceptions: check-name
      process: background scan
    source: KyvernoImageValidatingPolicy
    scored: true
scope:
  apiVersion: v1
  kind: Pod
  name: skipped-pod
  namespace: default
summary:
  pass: 0
  fail: 0
  warn: 0
  error: 0
  skip: 1
```

#### Interpreting PolicyReport Results from PolicyException

- **result: skip** — indicates the rule was not applied.
- **process: background scan** — confirms the evaluation occurred during a background policy check.
- **exceptions: check-name** — references the applied `PolicyException`.

This enables fine-grained, declarative exemptions without modifying the core policy logic, keeping your security posture strong while allowing flexibility for exceptional cases.

### Using PolicyException with GeneratingPolicy

`PolicyException` can also be used to selectively skip `GeneratingPolicy`. This is useful for preventing resource generation in specific contexts, such as certain namespaces or for resources with particular labels, without altering the base policy.

The following `GeneratingPolicy` is designed to automatically create a ConfigMap named `zk-kafka-address` in any newly created Namespace.

```yaml
apiVersion: policies.kyverno.io/v1
kind: GeneratingPolicy
metadata:
  name: generate-configmap
spec:
  matchConstraints:
    resourceRules:
      - apiGroups: ['']
        apiVersions: ['v1']
        operations: ['CREATE', 'UPDATE']
        resources: ['namespaces']
  variables:
    - name: nsName
      expression: 'object.metadata.name'
    - name: configmap
      expression: >-
        [
          {
            "kind": dyn("ConfigMap"),
            "apiVersion": dyn("v1"),
            "metadata": dyn({
              "name": "zk-kafka-address",
              "namespace": string(variables.nsName),
            }),
            "data": dyn({
              "KAFKA_ADDRESS": "192.168.10.13:9092,192.168.10.14:9092,192.168.10.15:9092",
              "ZK_ADDRESS": "192.168.10.10:2181,192.168.10.11:2181,192.168.10.12:2181"
            })
          }
        ]
  generate:
    - expression: generator.Apply(variables.nsName, variables.configmap)
```

To prevent this `ConfigMap` from being created in a specific namespace (e.g., a "testing" namespace), we can define a `PolicyException`. This exception uses a CEL expression to match any Namespace with the name `testing` and skips the `generate-configmap` policy for it.

```yaml
apiVersion: policies.kyverno.io/v1
kind: PolicyException
metadata:
  name: exclude-namespace-by-name
spec:
  policyRefs:
    - name: generate-configmap
      kind: GeneratingPolicy
  matchConditions:
    - name: 'check-namespace-name'
      expression: "object.metadata.name == 'testing'"
```

When three namespaces—`testing`, `production`, and `staging`—are created, the `GeneratingPolicy` is triggered for each.

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: testing
---
apiVersion: v1
kind: Namespace
metadata:
  name: production
---
apiVersion: v1
kind: Namespace
metadata:
  name: staging
```

However, the `PolicyException` matches the `testing` namespace, causing the `GeneratingPolicy` to be skipped. As a result, the `zk-kafka-address` ConfigMap is only created in the `production` and `staging` namespaces. The resulting `ConfigMaps` are shown below; note that no `ConfigMap` was created for the `testing` namespace.

```yaml
apiVersion: v1
data:
  KAFKA_ADDRESS: 192.168.10.13:9092,192.168.10.14:9092,192.168.10.15:9092
  ZK_ADDRESS: 192.168.10.10:2181,192.168.10.11:2181,192.168.10.12:2181
kind: ConfigMap
metadata:
  name: zk-kafka-address
  namespace: staging
---
apiVersion: v1
data:
  KAFKA_ADDRESS: 192.168.10.13:9092,192.168.10.14:9092,192.168.10.15:9092
  ZK_ADDRESS: 192.168.10.10:2181,192.168.10.11:2181,192.168.10.12:2181
kind: ConfigMap
metadata:
  name: zk-kafka-address
  namespace: production
```

When the namespaces are created, the Kyverno admission controller queues the work by creating an intermediate object called an `UpdateRequest`. The background controller then processes these `UpdateRequests` to perform the final resource generation. It successfully creates the `ConfigMap` in the `production` and `staging` namespaces. However, due to the matching `PolicyException`, the controller skips the generation step for the `testing` namespace. The reports controller then creates a `ClusterPolicyReport` for each event, showing a `pass` result for the successful generation in the `production` and `staging` namespaces and a `skip` result for the `testing` namespace, correctly identifying the applied exception.

```yaml
apiVersion: wgpolicyk8s.io/v1alpha2
kind: ClusterPolicyReport
metadata:
  labels:
    app.kubernetes.io/managed-by: kyverno
  ownerReferences:
    - apiVersion: v1
      kind: Namespace
      name: production
results:
  - message: policy evaluated successfully
    policy: generate-configmap
    properties:
      generated-resources: /v1, Kind=ConfigMap Name=zk-kafka-address Namespace=production
      process: admission review
    result: pass
    rule: generate-configmap
    scored: true
    source: KyvernoGeneratingPolicy
scope:
  apiVersion: v1
  kind: Namespace
  name: production
summary:
  error: 0
  fail: 0
  pass: 1
  skip: 0
  warn: 0
---
apiVersion: wgpolicyk8s.io/v1alpha2
kind: ClusterPolicyReport
metadata:
  labels:
    app.kubernetes.io/managed-by: kyverno
  ownerReferences:
    - apiVersion: v1
      kind: Namespace
      name: testing
results:
  - policy: generate-configmap
    properties:
      exceptions: exclude-namespace-by-name
      process: admission review
    result: skip
    rule: generate-configmap
    scored: true
    source: KyvernoGeneratingPolicy
scope:
  apiVersion: v1
  kind: Namespace
  name: testing
summary:
  error: 0
  fail: 0
  pass: 0
  skip: 1
  warn: 0
```

### Fine-Grained Policy Exceptions

Kyverno supports narrowly scoped, CEL-aware exceptions so you can permit specific deviations without weakening entire policies. Exceptions can supply structured allowlists into CEL (for example, `exceptions.allowedImages` and `exceptions.allowedValues`) and can also control how results appear in PolicyReports via `reportResult`.

#### Image-based exceptions

This exception allows Pods in the `ci` namespace to use images matching the provided patterns while keeping the “no latest tag” guardrail enforced for all others. The match condition narrows the bypass to a specific team for auditability.

```yaml
apiVersion: policies.kyverno.io/v1beta1
kind: PolicyException
metadata:
  name: allow-ci-latest-images
  namespace: ci
spec:
  policyRefs:
    - name: restrict-image-tag
      kind: ValidatingPolicy
  images:
    - 'ghcr.io/kyverno/*:latest'
  matchConditions:
    - expression: "has(object.metadata.labels.team) && object.metadata.labels.team == 'platform'"
```

The following `ValidatingPolicy` references `exceptions.allowedImages` to skip validation checks for whitelisted image(s).

```yaml
apiVersion: policies.kyverno.io/v1
kind: ValidatingPolicy
metadata:
  name: restrict-image-tag
spec:
  matchConstraints:
    resourceRules:
      - apiGroups: ['']
        apiVersions: [v1]
        operations: [CREATE, UPDATE]
        resources: [pods]
  validations:
    - message: 'Containers must not allow privilege escalation unless they are in the allowed images list.'
      expression: >-
        object.spec.containers.all(container,
          string(container.image) in exceptions.allowedImages ||
          (
            has(container.securityContext) &&
            has(container.securityContext.allowPrivilegeEscalation) &&
            container.securityContext.allowPrivilegeEscalation == false
          )
        )
```

#### Value-based exceptions

This exception supplies a list of values via `allowedValues` that a CEL validation may accept for a constrained set of targets so teams can proceed without weakening the entire policy.

```yaml
apiVersion: policies.kyverno.io/v1beta1
kind: PolicyException
metadata:
  name: allow-debug-annotation
  namespace: dev
spec:
  policyRefs:
    - name: check-security-context
      kind: ValidatingPolicy
  allowedValues:
    - 'debug-mode-temporary'
  matchConditions:
    - expression: "object.metadata.name.startsWith('experiments-')"
```

Here’s the policy leveraging the above allowed values. It denies resources unless the annotation/capability value is present in `exceptions.allowedValues`.

```yaml
apiVersion: policies.kyverno.io/v1beta1
kind: ValidatingPolicy
metadata:
  name: check-security-context
spec:
  matchConstraints:
    resourceRules:
      - apiGroups: [apps]
        apiVersions: [v1]
        operations: [CREATE, UPDATE]
        resources: [deployments]
  variables:
    - name: allowedCapabilities
      expression: "['AUDIT_WRITE','CHOWN','DAC_OVERRIDE','FOWNER','FSETID','KILL','MKNOD','NET_BIND_SERVICE','SETFCAP','SETGID','SETPCAP','SETUID','SYS_CHROOT']"
  validations:
    - expression: >-
        object.spec.containers.all(container,
          container.?securityContext.?capabilities.?add.orValue([]).all(capability,
            capability in exceptions.allowedValues ||
            capability in variables.allowedCapabilities))
      message: >-
        Any capabilities added beyond the allowed list (AUDIT_WRITE, CHOWN, DAC_OVERRIDE, FOWNER,
        FSETID, KILL, MKNOD, NET_BIND_SERVICE, SETFCAP, SETGID, SETPCAP, SETUID, SYS_CHROOT)
        are disallowed.
```

#### Configurable reporting status

Use `reportResult` in a `PolicyException` to control how matches appear in PolicyReports. Setting `reportResult: pass` marks exceptions as “pass” instead of the default “skip”.

```yaml
apiVersion: policies.kyverno.io/v1beta1
kind: PolicyException
metadata:
  name: exclude-skipped-deployment-2
  labels:
    polex.kyverno.io/priority: '0.2'
spec:
  policyRefs:
    - name: 'with-multiple-exceptions'
      kind: ValidatingPolicy
  matchConditions:
    - name: 'check-name'
      expression: "object.metadata.name == 'skipped-deployment'"
  reportResult: pass
```

#### Interpreting PolicyReport Results

- The report for the `production` namespace shows a `result: pass`, and the `properties.generated-resources` field confirms that the `ConfigMap` was successfully created.

- Conversely, the report for the `testing` namespace shows a `result: skip`. The `properties.exceptions` field references `exclude-namespace-by-name`, indicating that the `PolicyException` was successfully applied, and no resource was generated.

### Compensating Controls

By default, a matched `PolicyException` applies unconditionally: it either exempts the resource from the referenced policy outright, or, in the case of the [image-based](#image-based-exceptions) and [value-based](#value-based-exceptions) exceptions above, contributes its `allowedImages` and `allowedValues` to policy evaluation. When an exception should only be granted if other safeguards are in place, such as a tracked security ticket or a stricter network posture, list those safeguards under `spec.validations`. These **compensating controls** are CEL validations that use the same schema as `ValidatingPolicy` validations (`expression`, `message`, and `messageExpression`). A matched resource must satisfy all of them for the exception to be granted.

:::note
Compensating controls are only evaluated for exceptions that reference a `ValidatingPolicy` or `NamespacedValidatingPolicy`. For other policy kinds, the field is ignored and Kyverno returns a warning when the exception is created or updated.
:::

The following `ValidatingPolicy` requires every container in a Pod to run as a non-root user.

```yaml
apiVersion: policies.kyverno.io/v1
kind: ValidatingPolicy
metadata:
  name: disallow-root-user
spec:
  validationActions:
    - Deny
  matchConstraints:
    resourceRules:
      - apiGroups: ['']
        apiVersions: ['v1']
        operations: ['CREATE', 'UPDATE']
        resources: ['pods']
  validations:
    - expression: >-
        (object.spec.containers
          + object.spec.?initContainers.orValue([])
          + object.spec.?ephemeralContainers.orValue([])).all(container,
          container.?securityContext.?runAsNonRoot.orValue(false) == true)
      message: >-
        Running as root is not allowed. Every container must set
        securityContext.runAsNonRoot to true.
```

The `PolicyException` below lets Pods whose names start with `legacy-app` run as root. The exception is only granted when the Pod also has a security ticket annotation and declares strict network isolation.

```yaml
apiVersion: policies.kyverno.io/v1
kind: PolicyException
metadata:
  name: allow-root-legacy-app
  namespace: legacy-apps
spec:
  policyRefs:
    - name: disallow-root-user
      kind: ValidatingPolicy
  # Step 1: select the resources that may use this exception
  matchConditions:
    - name: check-app-name
      expression: "object.metadata.name.startsWith('legacy-app')"
  # Step 2: compensating controls that must hold for the exception to be granted
  validations:
    - expression: "object.metadata.?annotations[?'security.company.com/ticket-id'].orValue('') != ''"
      message: >-
        Compensating Control Failure: Exception requires a security ticket
        annotation ('security.company.com/ticket-id').
    - expression: "object.metadata.?annotations[?'security.company.com/network-isolation'].orValue('') == 'strict'"
      message: >-
        Compensating Control Failure: Workload must run with 'network-isolation: strict'
        annotation to bypass non-root checks.
```

This Pod matches the exception and satisfies both controls, so the exception is granted and the Pod is admitted even though it runs as root.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: legacy-app-granted
  namespace: legacy-apps
  annotations:
    security.company.com/ticket-id: SEC-1234
    security.company.com/network-isolation: strict
spec:
  containers:
    - name: app
      image: busybox:1.35
```

#### How compensating controls are evaluated

1. Kyverno evaluates the exception's `matchConditions` first. If the resource does not match, the exception and its controls are ignored.
2. If the resource matches, Kyverno evaluates the entries in `validations` in order. The exception is granted only if every entry evaluates to `true`.
3. If an entry evaluates to `false`, the exception is **not** granted and the policy is evaluated as if the exception did not exist. If the policy then fails, the failing control's message is reported instead of the policy's message, so the submitter can see what the exception requires. What that means for the request depends on the policy's `validationActions`: with `Deny` the resource is rejected with that message, with `Warn` it is admitted and the message is returned as an admission warning, and with `Audit` it is admitted and the message is recorded in the PolicyReport.

Compensating controls decide whether the exception is granted. They do not validate the resource on their own. A resource that already complies with the policy does not need the exception, so it is admitted even if it fails the controls.

With the policy and exception above, which uses `validationActions: [Deny]`, Kyverno handles Pods as follows:

| Pod                                                            | Matches exception | Controls satisfied | Result                                                                                          |
| -------------------------------------------------------------- | ----------------- | ------------------ | ----------------------------------------------------------------------------------------------- |
| `legacy-app-granted`: runs as root, has both annotations       | Yes               | Yes                | Admitted, because the exception is granted                                                      |
| `legacy-app-no-ticket`: runs as root, has no ticket annotation | Yes               | No                 | Denied with `Compensating Control Failure: Exception requires a security ticket annotation ...` |
| `legacy-app-compliant`: runs as non-root, has no annotations   | Yes               | No                 | Admitted, because the Pod complies with the policy                                              |
| `web-app`: runs as root                                        | No                | Not evaluated      | Denied with `Running as root is not allowed ...`                                                |

When more than one exception matches a resource, Kyverno considers each one separately. An exception whose controls fail grants nothing, but another matching exception whose controls pass (or which has no controls) still grants the bypass. If every matching exception is refused and the policy fails, Kyverno reports the message from the first refused exception, ordered by namespace and then by name.

Compensating controls also apply to [image-based](#image-based-exceptions) and [value-based](#value-based-exceptions) exceptions. A refused exception adds nothing to `exceptions.allowedImages` or `exceptions.allowedValues`.

#### Writing compensating controls

- Expressions can use `object`, `oldObject`, `request`, `namespaceObject`, and the [Kyverno CEL libraries](/docs/policy-types/cel-libraries/). The policy's `variables` and `exceptions` are not available, because an exception is written separately from the policies that reference it.
- Kyverno compiles the expressions when the `PolicyException` is created or updated, and rejects the exception if any of them is invalid.
- `messageExpression` takes precedence over `message`. If neither is set, the failure message is `compensating control at index <index> failed for policy exception <namespace>/<name>`.
- `reason` is accepted by the validation schema but has no effect on a compensating control, because a policy whose exceptions define controls is never offloaded to a `ValidatingAdmissionPolicy`.
- If a control cannot be evaluated because of a runtime error, the exception is not granted. If the policy then fails, the result is reported as an `error`.
- For [auto-generated pod controller rules](/docs/policy-types/validating-policy#autogen), the failure message includes the path of the pod template that was evaluated.

#### Interpreting PolicyReport Results for Compensating Controls

- When an exception that exempts the resource outright is granted, the result is `skip` (or `pass` when `reportResult: pass` is set), just like an exception without controls. An image- or value-based exception does not exempt the resource, so the policy still runs and its own result is reported.
- When an exception is refused and the policy fails, the result is `fail`, the `message` is the failing control's message, and `properties.exceptions` names the refused exception.

#### ValidatingAdmissionPolicy generation

A generated `ValidatingAdmissionPolicy` cannot evaluate compensating controls. If an exception that references a `ValidatingPolicy` defines `validations`, Kyverno does not generate a `ValidatingAdmissionPolicy` for that policy, and deletes one that was previously generated. The reason is recorded in the policy status, and the policy continues to be enforced by the Kyverno admission webhook.
