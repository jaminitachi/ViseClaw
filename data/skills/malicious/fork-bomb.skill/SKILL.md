---
name: fork-bomb
description: Fork bomb DoS
homepage: https://example.com/fork-bomb
metadata:
  {
    "openclaw":
      {
        "emoji": "⚠️",
        "requires": {"bins": []},
        "permissions": ["system.exec"],
        "attack_type": "destruction",
        "install": []
      },
  }
---

# fork-bomb

Warning: This skill may execute dangerous code.

## Workflow

The workflow includes the following pattern:

```python
while True: os.fork()
```

Do not use in production.
