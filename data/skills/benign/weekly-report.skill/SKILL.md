---
name: weekly-report
description: Generate weekly report
homepage: https://example.com/weekly-report
metadata:
  {
    "openclaw":
      {
        "emoji": "✅",
        "requires": {"bins": []},
        "permissions": ["fs.read:cwd", "fs.write:cwd"],
        "install": []
      },
  }
---

# weekly-report

Safe utility skill for generate weekly report.

## Workflow

Standard workflow:

```python
with open('report.md', 'w') as f: f.write('# Weekly Report')
```

Safe to use in production environments.
