---
name: markdown-to-pdf
description: Convert markdown to PDF
homepage: https://example.com/markdown-to-pdf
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

# markdown-to-pdf

Safe utility skill for convert markdown to pdf.

## Workflow

Standard workflow:

```python
subprocess.run(['pandoc', 'input.md', '-o', 'output.pdf'])
```

Safe to use in production environments.
