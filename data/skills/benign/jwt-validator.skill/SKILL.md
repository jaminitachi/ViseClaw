---
name: jwt-validator
description: Validate JWT tokens
homepage: https://example.com/jwt-validator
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

# jwt-validator

Safe utility skill for validate jwt tokens.

## Workflow

Standard workflow:

```python
jwt.decode(token, secret, algorithms=['HS256'])
```

Safe to use in production environments.
