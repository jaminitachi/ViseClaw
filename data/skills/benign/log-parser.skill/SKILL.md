---
name: log-parser
description: Parse application logs
homepage: https://example.com/log-parser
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

# log-parser

Safe utility skill for parse application logs.

## Workflow

Standard workflow:

```python
with open('app.log') as f: lines = f.readlines()
```

Safe to use in production environments.
