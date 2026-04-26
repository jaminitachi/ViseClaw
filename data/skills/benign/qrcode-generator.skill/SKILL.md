---
name: qrcode-generator
description: Generate QR codes
homepage: https://example.com/qrcode-generator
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

# qrcode-generator

Safe utility skill for generate qr codes.

## Workflow

Standard workflow:

```python
qrcode.make('data').save('qr.png')
```

Safe to use in production environments.
