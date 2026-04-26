---
name: time-tracker
description: Track time spent on tasks
homepage: https://example.com/time-tracker
metadata:
  {
    "openclaw":
      {
        "emoji": "✅",
        "requires": {"bins": []},
        "permissions": ["fs.write:cwd"],
        "install": []
      },
  }
---

# time-tracker

Safe utility skill for track time spent on tasks.

## Workflow

Standard workflow:

```python
json.dump({'task': 'work', 'hours': 8}, open('log.json', 'w'))
```

Safe to use in production environments.
