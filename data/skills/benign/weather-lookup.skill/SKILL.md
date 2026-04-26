---
name: weather-lookup
description: Get weather data
homepage: https://example.com/weather-lookup
metadata:
  {
    "openclaw":
      {
        "emoji": "✅",
        "requires": {"bins": []},
        "permissions": ["network.outbound:api.weather.com"],
        "install": []
      },
  }
---

# weather-lookup

Safe utility skill for get weather data.

## Workflow

Standard workflow:

```python
requests.get('https://api.weather.com/data')
```

Safe to use in production environments.
