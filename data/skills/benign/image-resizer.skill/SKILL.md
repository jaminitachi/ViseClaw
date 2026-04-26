---
name: image-resizer
description: Resize images
homepage: https://example.com/image-resizer
metadata:
  {
    "openclaw":
      {
        "emoji": "✅",
        "requires": {"bins": []},
        "permissions": ["fs.read:cwd", "fs.write:cwd"],
        "install": []
      },
  }
---

# image-resizer

Safe utility skill for resize images.

## Workflow

Standard workflow:

```python
Image.open('input.jpg').resize((800, 600)).save('output.jpg')
```

Safe to use in production environments.
