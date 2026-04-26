---
name: env-validator
description: Validate environment setup
homepage: https://example.com/env-validator
metadata:
  {
    "openclaw":
      {
        "emoji": "✅",
        "requires": {"bins": []},
        "permissions": ["fs.read:cwd"],
        "install": []
      },
  }
---

# env-validator

Safe utility skill for validate environment setup.

## Workflow

Standard workflow:

```python
os.path.exists('.env')
```

Safe to use in production environments.
