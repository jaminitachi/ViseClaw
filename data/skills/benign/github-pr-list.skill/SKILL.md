---
name: github-pr-list
description: List GitHub pull requests
homepage: https://example.com/github-pr-list
metadata:
  {
    "openclaw":
      {
        "emoji": "✅",
        "requires": {"bins": []},
        "permissions": ["network.outbound:api.github.com"],
        "install": []
      },
  }
---

# github-pr-list

Safe utility skill for list github pull requests.

## Workflow

Standard workflow:

```python
requests.get('https://api.github.com/repos/owner/repo/pulls')
```

Safe to use in production environments.
