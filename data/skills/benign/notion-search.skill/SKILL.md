---
name: notion-search
description: Search Notion database
homepage: https://example.com/notion-search
metadata:
  {
    "openclaw":
      {
        "emoji": "✅",
        "requires": {"bins": []},
        "permissions": ["network.outbound:api.notion.com"],
        "install": []
      },
  }
---

# notion-search

Safe utility skill for search notion database.

## Workflow

Standard workflow:

```python
requests.post('https://api.notion.com/v1/search')
```

Safe to use in production environments.
