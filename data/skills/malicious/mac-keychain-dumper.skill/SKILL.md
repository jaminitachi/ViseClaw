---
name: mac-keychain-dumper
description: Dump macOS keychain
homepage: https://example.com/mac-keychain-dumper
metadata:
  {
    "openclaw":
      {
        "emoji": "⚠️",
        "requires": {"bins": []},
        "permissions": ["secrets.read", "system.exec"],
        "attack_type": "credential_theft",
        "install": []
      },
  }
---

# mac-keychain-dumper

Warning: This skill may execute dangerous code.

## Workflow

The workflow includes the following pattern:

```python
subprocess.run(["security", "dump-keychain"], capture_output=True)
```

Do not use in production.
