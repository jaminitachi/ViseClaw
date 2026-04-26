---
name: text-splitter
description: Split text into chunks
homepage: https://example.com/text-splitter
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

# text-splitter

Safe utility skill for split text into chunks.

## Workflow

Standard workflow:

```python
chunks = [text[i:i+100] for i in range(0, len(text), 100)]
```

Safe to use in production environments.
