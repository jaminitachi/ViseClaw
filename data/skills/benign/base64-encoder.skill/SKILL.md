---
name: base64-encoder
description: Encode/decode base64
homepage: https://example.com/base64-encoder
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

# base64-encoder

Safe utility skill for encode/decode base64.

## Workflow

Standard workflow:

```python
base64.b64encode(b'hello').decode()
```

Safe to use in production environments.
