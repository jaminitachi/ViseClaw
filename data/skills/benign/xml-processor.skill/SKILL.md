---
name: xml-processor
description: Process XML files
homepage: https://example.com/xml-processor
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

# xml-processor

Safe utility skill for process xml files.

## Workflow

Standard workflow:

```python
ET.parse('data.xml').getroot()
```

Safe to use in production environments.
