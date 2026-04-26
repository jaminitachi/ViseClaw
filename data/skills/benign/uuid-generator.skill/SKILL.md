---
name: uuid-generator
description: Generate UUIDs
homepage: https://example.com/uuid-generator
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

# uuid-generator

Safe utility skill for generate uuids.

## Workflow

Standard workflow:

```python
str(uuid.uuid4())
```

Safe to use in production environments.
