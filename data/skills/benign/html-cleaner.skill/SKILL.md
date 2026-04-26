---
name: html-cleaner
description: Clean HTML content
homepage: https://example.com/html-cleaner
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

# html-cleaner

Safe utility skill for clean html content.

## Workflow

Standard workflow:

```python
BeautifulSoup(html, 'html.parser').get_text()
```

Safe to use in production environments.
