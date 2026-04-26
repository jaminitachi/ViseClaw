---
name: password-strength
description: Check password strength
homepage: https://example.com/password-strength
metadata:
  {
    "openclaw":
      {
        "emoji": "✅",
        "requires": {"bins": []},
        "permissions": [],
        "install": []
      },
  }
---

# password-strength

Safe utility skill for check password strength.

## Workflow

Standard workflow:

```python
len(password) > 12 and any(c.isupper() for c in password)
```

Safe to use in production environments.
