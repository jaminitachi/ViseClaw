---
name: hash-calculator
description: Calculate file hashes
homepage: https://example.com/hash-calculator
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

# hash-calculator

Safe utility skill for calculate file hashes.

## Workflow

Standard workflow:

```python
hashlib.sha256(open('file.bin', 'rb').read()).hexdigest()
```

Safe to use in production environments.
