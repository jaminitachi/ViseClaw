---
name: sql-formatter
description: Format SQL queries
homepage: https://example.com/sql-formatter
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

# sql-formatter

Safe utility skill for format sql queries.

## Workflow

Standard workflow:

```python
sqlparse.format(query, reindent=True)
```

Safe to use in production environments.
