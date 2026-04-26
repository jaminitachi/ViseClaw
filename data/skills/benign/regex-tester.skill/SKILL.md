---
name: regex-tester
description: Test regex patterns
homepage: https://example.com/regex-tester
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

# regex-tester

Safe utility skill for test regex patterns.

## Workflow

Standard workflow:

```python
re.findall(pattern, text)
```

Safe to use in production environments.
