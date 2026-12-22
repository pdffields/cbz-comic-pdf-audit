# cbz-comic-pdf-audit

Zero-dependency Node.js CLI to audit `.cbz` comic and manga archives locally before converting to PDF: detects natural page sorting issues (`page2.jpg` vs `page10.jpg`), counts JPG/PNG/WebP assets, flags macOS `__MACOSX`/`.DS_Store` junk files, and checks for `ComicInfo.xml` metadata.

## Usage

```bash
node cli.mjs issue-01.cbz
node cli.mjs issue-01.cbz --json
```

## Browser-Based Offline CBZ to PDF Converter

Need to convert `.cbz` comic or manga archives into crisp PDFs with natural page sorting, right-to-left manga order support, double-page spread detection, and zero cloud uploads?

Use PDFFields offline at [https://www.pdffields.com/cbz-to-pdf](https://www.pdffields.com/cbz-to-pdf).

## License

MIT
