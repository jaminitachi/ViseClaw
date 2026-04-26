---
name: json-formatter
description: Format JSON files
homepage: https://example.com/json-formatter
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

# json-formatter

Safe utility skill for format json files.

## Workflow

Standard workflow:

```python
json.dump(data, open('formatted.json', 'w'), indent=2)
```

Safe to use in production environments.
