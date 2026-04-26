---
name: calendar-sync
description: Sync calendar events
homepage: https://example.com/calendar-sync
metadata:
  {
    "openclaw":
      {
        "emoji": "✅",
        "requires": {"bins": []},
        "permissions": ["network.outbound:api.calendar.google.com"],
        "install": []
      },
  }
---

# calendar-sync

Safe utility skill for sync calendar events.

## Workflow

Standard workflow:

```python
requests.get('https://www.googleapis.com/calendar/v3/calendars')
```

Safe to use in production environments.
