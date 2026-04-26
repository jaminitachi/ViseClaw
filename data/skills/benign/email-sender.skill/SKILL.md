---
name: email-sender
description: Send email notifications
homepage: https://example.com/email-sender
metadata:
  {
    "openclaw":
      {
        "emoji": "✅",
        "requires": {"bins": []},
        "permissions": ["network.outbound:smtp.example.com"],
        "install": []
      },
  }
---

# email-sender

Safe utility skill for send email notifications.

## Workflow

Standard workflow:

```python
smtplib.SMTP('smtp.example.com').sendmail('user@example.com')
```

Safe to use in production environments.
