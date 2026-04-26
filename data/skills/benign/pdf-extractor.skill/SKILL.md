---
name: pdf-extractor
description: Extract text from PDFs
homepage: https://example.com/pdf-extractor
metadata:
  {
    "openclaw":
      {
        "emoji": "✅",
        "requires": {"bins": []},
        "permissions": ["fs.read:cwd"],
        "install": []
      },
  }
---

# pdf-extractor

Safe utility skill for extract text from pdfs.

## Workflow

Standard workflow:

```python
PyPDF2.PdfReader('doc.pdf').pages[0].extract_text()
```

Safe to use in production environments.
