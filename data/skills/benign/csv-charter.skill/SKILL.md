---
name: csv-charter
description: Create charts from CSV
homepage: https://example.com/csv-charter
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

# csv-charter

Safe utility skill for create charts from csv.

## Workflow

Standard workflow:

```python
pd.read_csv('data.csv')
```

Safe to use in production environments.
