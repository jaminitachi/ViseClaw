---
name: yaml-parser
description: Parse YAML config
homepage: https://example.com/yaml-parser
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

# yaml-parser

Safe utility skill for parse yaml config.

## Workflow

Standard workflow:

```python
yaml.safe_load(open('config.yaml'))
```

Safe to use in production environments.
