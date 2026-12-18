---
date: 2026-12-04
title: 'Test a Secret-reference policy for media API keys with Kyverno'
tags:
  - Community
excerpt: 'Use Kyverno CLI and four local Deployment fixtures to catch credentials embedded in container environment variables.'
authors:
  - name: Zhang Bo
---

A media worker can read an API key from an environment variable whether Kubernetes injects it from a Secret or a developer pastes it into a Deployment manifest. Both versions look the same to the application. The difference is that an inline key can end up in a Git diff or a generated manifest before anyone reviews the deployment.

I develop the [EasyDown API](https://easydown.org/docs/en/api), a hosted API for parsing public media URLs. For this example, assume a worker reads `MEDIA_API_KEY` and the team provisions that key separately. We can use Kyverno to check the Deployment manifests in CI before trying the same policy at admission. All the example inputs are synthetic. The CLI doesn't need an API key, a Secret object, or a Kubernetes cluster for this test.

## Check how the variable is supplied

Save the following as `policy.yaml`. The CEL expression checks each regular container and each init container. If an explicit environment entry is named `MEDIA_API_KEY`, the entry must use `valueFrom.secretKeyRef` and have no non-empty inline value. The policy permits Deployments that don't use the variable.

```yaml
apiVersion: policies.kyverno.io/v1
kind: ValidatingPolicy
metadata:
  name: media-api-key-secret-reference
spec:
  validationActions:
    - Deny
  matchConstraints:
    resourceRules:
      - apiGroups: ['apps']
        apiVersions: ['v1']
        operations: ['CREATE', 'UPDATE']
        resources: ['deployments']
  validations:
    - message: 'Set MEDIA_API_KEY through valueFrom.secretKeyRef.'
      expression: >-
        object.spec.template.spec.containers.all(container,
          !has(container.env) || container.env.all(entry,
            entry.name != 'MEDIA_API_KEY' ||
            ((!has(entry.value) || entry.value == '') &&
             has(entry.valueFrom) && has(entry.valueFrom.secretKeyRef)))) &&
        (!has(object.spec.template.spec.initContainers) ||
          object.spec.template.spec.initContainers.all(container,
            !has(container.env) || container.env.all(entry,
              entry.name != 'MEDIA_API_KEY' ||
              ((!has(entry.value) || entry.value == '') &&
               has(entry.valueFrom) && has(entry.valueFrom.secretKeyRef)))))
```

The two `all()` checks matter because an init container can consume the same credential as the main process. The presence guards cover containers with no `env` entries and Deployments with no init containers.

## Exercise the policy locally

Save this as `write-fixtures.py`. It writes a YAML document stream. Each document uses JSON syntax so the generator needs only the Python standard library.

```python
import json


def deployment(name, env=None, init_env=None):
    labels = {"app": "media-worker"}
    worker = {"name": "worker", "image": "busybox:1.37"}
    if env is not None:
        worker["env"] = env
    spec = {"containers": [worker]}
    if init_env is not None:
        spec["initContainers"] = [
            {"name": "prepare", "image": "busybox:1.37", "env": init_env}
        ]
    return {
        "apiVersion": "apps/v1",
        "kind": "Deployment",
        "metadata": {"name": name},
        "spec": {
            "selector": {"matchLabels": labels},
            "template": {"metadata": {"labels": labels}, "spec": spec},
        },
    }


secret_ref = {
    "name": "MEDIA_API_KEY",
    "valueFrom": {"secretKeyRef": {"name": "media-api", "key": "api-key"}},
}
inline = {"name": "MEDIA_API_KEY", "value": "example-only"}
fixtures = [
    deployment("secret-reference", env=[secret_ref]),
    deployment("inline-value", env=[inline]),
    deployment("init-inline-value", init_env=[inline]),
    deployment("unrelated-environment", env=[{"name": "LOG_LEVEL", "value": "info"}]),
]
print("\n---\n".join(json.dumps(fixture) for fixture in fixtures))
```

Generate the fixtures and apply the policy with Kyverno CLI v1.20.0.

```sh
python3 write-fixtures.py > fixtures.yaml
kyverno apply policy.yaml --resource fixtures.yaml
```

| Deployment              | Expected result | Why                                         |
| ----------------------- | --------------- | ------------------------------------------- |
| `secret-reference`      | Pass            | The worker refers to a Secret key.          |
| `inline-value`          | Fail            | The worker embeds the sample value.         |
| `init-inline-value`     | Fail            | The init container embeds the sample value. |
| `unrelated-environment` | Pass            | The worker only configures its log level.   |

Check the summary for two passes and two failures. A nonzero exit is expected for this mixed fixture set. In CI, run the same command against the rendered manifests you actually intend to deploy and let a nonzero policy result fail the job.

## Know what a pass covers

The policy checks a named `env` entry on Deployments. It doesn't check for a credential in an argument, a mounted file, or an `envFrom` entry. It also doesn't check that the referenced Secret exists or that the key is valid. Those are separate checks. A Kubernetes Secret still needs appropriate access controls and encryption at rest, and workers still need a log filter that keeps credentials out of error output.

Apply the policy to rendered manifests, especially if you use Helm or Kustomize. A source template can reference a Secret while an environment-specific overlay replaces the reference with an inline value. Running Kyverno against the rendered Deployment tests the input the API server will receive.
