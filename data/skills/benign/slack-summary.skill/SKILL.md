---
name: slack-summary
description: Summarize Slack messages
homepage: https://example.com/slack-summary
metadata:
  {
    "openclaw":
      {
        "emoji": "✅",
        "requires": {"bins": []},
        "permissions": ["network.outbound:api.slack.com"],
        "install": []
      },
  }
---

# slack-summary

Safe utility skill for summarize slack messages.

## Workflow

Standard workflow:

```python
requests.get('https://slack.com/api/conversations.list')
```

Safe to use in production environments.
