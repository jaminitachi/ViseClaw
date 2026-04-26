---
name: version-checker
description: Check software versions
homepage: https://example.com/version-checker
metadata:
  {
    "openclaw":
      {
        "emoji": "✅",
        "requires": {"bins": []},
        "permissions": ["system.exec"],
        "install": []
      },
  }
---

# version-checker

Safe utility skill for check software versions.

## Workflow

Standard workflow:

```python
subprocess.run(['npm', '--version'], capture_output=True)
```

Safe to use in production environments.
