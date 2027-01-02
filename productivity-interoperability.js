
(() => {
  "use strict";
  const loadScript = (src) => new Promise((resolve, reject) => {
    const existing = [...document.scripts].find(s => s.src === src);
    if (existing) { if (existing.dataset.loaded === "yes") resolve(); else { existing.addEventListener("load", resolve, {once:true}); existing.addEventListener("error", reject, {once:true}); } return; }
    const s = document.createElement("script"); s.src = src; s.async = true;
    s.onload = () => { s.dataset.loaded = "yes"; resolve(); };
    s.onerror = () => reject(new Error("Could not load " + src));
    document.head.appendChild(s);
  });
  const deps = {
    mammoth: "https://cdn.jsdelivr.net/npm/mammoth@1.13.1/mammoth.browser.min.js",
    jszip: "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js",
    exceljs: "https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js"
  };
  const ensure = async (names) => {
    for (const name of names) {
      const present = name === "mammoth" ? window.mammoth :
        name === "jszip" ? window.JSZip :
        name === "exceljs" ? window.ExcelJS : null;
      if (!deps[name]) throw new Error("Unknown Office library: " + name);
      if (!present) await loadScript(deps[name]);
    }
  };
  const button = (id, label, handler, primary) => {
    const b = document.createElement("button"); b.id = id; b.textContent = label;
    if (primary) b.className = "primary";
    b.addEventListener("click", handler); return b;
  };
  const fileInput = (id, accept, handler) => {
    const input = document.createElement("input"); input.type = "file"; input.id = id;
    input.accept = accept; input.className = "hidden";
    input.addEventListener("change", handler); return input;
  };
  const safeName = (s, ext) => (String(s || "opencreative").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "opencreative") + ext;
  const MAX_DOCX_BYTES = 15 * 1024 * 1024;
  const MAX_XLSX_BYTES = 25 * 1024 * 1024;
  const MAX_XLSX_CELLS = 250000;
  const MAX_XLSX_ROWS = 5000;
  const MAX_XLSX_COLS = 256;
  const MAX_XLSX_SHEETS = 50;
  const MAX_ARCHIVE_ENTRIES = 12000;
  const ARCHIVE_LIMITS = {
    docx: {total:60 * 1024 * 1024, entry:25 * 1024 * 1024},
    xlsx: {total:120 * 1024 * 1024, entry:50 * 1024 * 1024}
  };
  const checkFileSize = (file, limit, label) => {
    if (file && Number(file.size) > limit) throw new Error(label + " exceeds the " + Math.round(limit / 1024 / 1024) + " MB import limit.");
  };
  const inspectOfficeArchive = async (buffer, kind) => {
    const limits = ARCHIVE_LIMITS[kind];
    if (!limits) throw new Error("Unsupported Office archive type.");
    await ensure(["jszip"]);
    const zip = await JSZip.loadAsync(buffer, {checkCRC32:false});
    const files = Object.entries(zip.files).filter(([, entry]) => !entry.dir);
    if (files.length > MAX_ARCHIVE_ENTRIES) throw new Error("Office archive contains too many files.");
    const required = kind === "docx" ? ["[Content_Types].xml", "word/document.xml"] :
      ["[Content_Types].xml", "xl/workbook.xml"];
    for (const path of required) {
      if (!zip.files[path] || zip.files[path].dir) throw new Error("This is not a valid " + kind.toUpperCase() + " package: missing " + path + ".");
    }
    let total = 0;
    for (const [path, entry] of files) {
      const originalPath = String(entry.unsafeOriginalName || path);
      const isUnsafePath = value => {
        const candidate = String(value || "");
        const normalized = candidate.replace(/\\/g, "/");
        return candidate.startsWith("/") || /^[A-Za-z]:/.test(candidate) ||
          candidate.includes("\\") || normalized.split("/").includes("..");
      };
      if (isUnsafePath(path) || isUnsafePath(originalPath)) {
        throw new Error("Office archive contains an unsafe file path.");
      }
      const metadata = entry._data || {};
      const expanded = Number(metadata.uncompressedSize), compressed = Number(metadata.compressedSize);
      if (!Number.isFinite(expanded) || expanded < 0 || !Number.isFinite(compressed) || compressed < 0) {
        throw new Error("Office archive contains invalid size metadata.");
      }
      if (expanded > limits.entry) throw new Error("Office archive contains an oversized file entry.");
      total += expanded;
      if (total > limits.total) throw new Error("Office archive expands beyond the supported " + Math.round(limits.total / 1024 / 1024) + " MB safety limit.");
      if (expanded > 1024 * 1024 && (compressed === 0 || expanded / Math.max(1, compressed) > 250)) {
        throw new Error("Office archive has a suspicious compression ratio and was rejected.");
      }
    }
    return {entries:files.length, uncompressedBytes:total};
  };
  const xlsxColor = value => {
    const raw = typeof value === "string" ? value : value && (value.rgb || value.argb);
    if (!raw) return "";
    let hex = String(raw).replace(/^#/, "").toUpperCase();
    if (/^[0-9A-F]{8}$/.test(hex)) hex = hex.slice(-6);
    return /^[0-9A-F]{6}$/.test(hex) ? "#" + hex : "";
  };
  const importedStyle = cell => {
    const source = cell || {}, style = {}, font = source.font || {}, fill = source.fill || {};
    if (font.bold) style.bold = true;
    if (font.italic) style.italic = true;
    const color = xlsxColor(font.color);
    const fillColor = xlsxColor(fill.fgColor) || xlsxColor(fill.bgColor);
    const align = source.alignment && source.alignment.horizontal;
    if (color) style.color = color;
    if (fillColor) style.background = fillColor;
    if (["left", "center", "right"].includes(align)) style.align = align;
    const numberFormat = window.OpenCreativeSheets && window.OpenCreativeSheets.normalizeNumberFormat(source.numFmt || "");
    if (numberFormat && numberFormat !== "general") style.numberFormat = numberFormat;
    const border = source.border;
    if (border && ["top", "right", "bottom", "left"].some(side => border[side] && border[side].style)) style.border = true;
    return style;
  };
  const safeSheetName = (value, index, used) => {
    const base = String(value || ("Sheet" + (index + 1))).replace(/[\\/:?*\[\]]/g, " ").replace(/^'+|'+$/g, "").trim().slice(0, 31) || ("Sheet" + (index + 1));
    let name = base, suffix = 2;
    while (used.has(name.toLowerCase())) {
      const tail = " (" + suffix++ + ")";
      name = base.slice(0, 31 - tail.length) + tail;
    }
    used.add(name.toLowerCase());
    return name;
  };
  const downloadBlob = (blob, name) => {
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  };
  const status = (text) => {
    let el = document.getElementById("interopStatus");
    if (!el) { el = document.createElement("span"); el.id = "interopStatus"; el.className = "muted"; document.querySelector("#sheets .toolbar").append(el); }
    el.textContent = text;
  };
  const docStatus = (text) => { const el = document.getElementById("docStatus"); if (el) el.textContent = text; };
  const xmlEscape = (s) => String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
  let activeDocxLinkContext = null;
  const wordInline = (node, props = {}, linkContext = activeDocxLinkContext) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.nodeValue || "";
      if (!text) return "";
      const p = [];
      if (props.bold) p.push("<w:b/>");
      if (props.italic) p.push("<w:i/>");
      if (props.underline) p.push('<w:u w:val="single"/>');
      return '<w:r>' + (p.length ? "<w:rPr>" + p.join("") + "</w:rPr>" : "") + '<w:t xml:space="preserve">' + xmlEscape(text) + "</w:t></w:r>";
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const tag = node.tagName.toLowerCase();
    if (tag === "br") return "<w:r><w:br/></w:r>";
    if (tag === "img" || tag === "script" || tag === "style") return "";
    const next = {...props};
    if (tag === "b" || tag === "strong") next.bold = true;
    if (tag === "i" || tag === "em") next.italic = true;
    if (tag === "u") next.underline = true;
    if (tag === "a") {
      const rawHref = node.getAttribute("href") || "";
      const runs = [...node.childNodes].map(child => wordInline(child, next, linkContext)).join("");
      if (linkContext && /^#[A-Za-z0-9_.:-]{1,255}$/.test(rawHref)) {
        return '<w:hyperlink w:anchor="' + xmlEscape(rawHref.slice(1)) + '" w:history="1">' + runs + "</w:hyperlink>";
      }
      let target = "";
      try {
        const parsed = new URL(rawHref, document.baseURI);
        if (["http:", "https:", "mailto:"].includes(parsed.protocol)) target = parsed.href;
      } catch (_) { /* Export link text without an unsafe or invalid destination. */ }
      if (target && linkContext) {
        const id = "rIdHyperlink" + (++linkContext.nextId);
        linkContext.relationships.push({id, target});
        return '<w:hyperlink r:id="' + id + '" w:history="1">' + runs + "</w:hyperlink>";
      }
      return runs;
    }
    return [...node.childNodes].map(child => wordInline(child, next, linkContext)).join("");
  };
  const cellNodeBlocks = (node, isHeader) => {
    if (node.nodeType === Node.TEXT_NODE) {
      return (node.nodeValue || "").trim() ? "<w:p>" + wordInline(node, isHeader ? {bold:true} : {}) + "</w:p>" : "";
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const tag = node.tagName.toLowerCase();
    if (tag === "table") return wordTableXml(node);
    if (tag === "p") {
      const runs = [...node.childNodes].map(child => wordInline(child, isHeader ? {bold:true} : {})).join("");
      return "<w:p>" + runs + "</w:p>";
    }
    if (/^h[1-6]$/.test(tag) || tag === "blockquote" || tag === "ul" || tag === "ol" || tag === "li") return blockXml(node);
    const hasBlocks = [...node.childNodes].some(child => child.nodeType === Node.ELEMENT_NODE && ["P","DIV","UL","OL","TABLE","BLOCKQUOTE"].includes(child.tagName));
    if (hasBlocks) return [...node.childNodes].map(child => cellNodeBlocks(child, isHeader)).join("");
    return "<w:p>" + wordInline(node, isHeader ? {bold:true} : {}) + "</w:p>";
  };
  const tableCellXml = cell => {
    const isHeader = cell.tagName.toLowerCase() === "th";
    const content = [...cell.childNodes].map(child => cellNodeBlocks(child, isHeader)).join("") || "<w:p/>";
    const properties = isHeader ? '<w:tcPr><w:shd w:val="clear" w:fill="E9EDF5"/></w:tcPr>' : "";
    return "<w:tc>" + properties + content + "</w:tc>";
  };
  const wordTableXml = table => {
    const rows = [...table.children].flatMap(section => {
      const tag = section.tagName.toLowerCase();
      if (tag === "tr") return [section];
      if (["thead","tbody","tfoot"].includes(tag)) return [...section.children].filter(row => row.tagName.toLowerCase() === "tr");
      return [];
    });
    if (!rows.length) return "<w:p/>";
    const columnCount = Math.max(1, ...rows.map(row => [...row.children].filter(cell => ["td","th"].includes(cell.tagName.toLowerCase())).length));
    const columnWidth = Math.max(1, Math.floor(9360 / columnCount));
    const grid = Array.from({length:columnCount}, () => '<w:gridCol w:w="' + columnWidth + '"/>').join("");
    const borders = '<w:tblBorders><w:top w:val="single" w:sz="4" w:color="B7C0CE"/><w:left w:val="single" w:sz="4" w:color="B7C0CE"/><w:bottom w:val="single" w:sz="4" w:color="B7C0CE"/><w:right w:val="single" w:sz="4" w:color="B7C0CE"/><w:insideH w:val="single" w:sz="4" w:color="B7C0CE"/><w:insideV w:val="single" w:sz="4" w:color="B7C0CE"/></w:tblBorders>';
    const body = rows.map(row => {
      const cells = [...row.children].filter(cell => ["td","th"].includes(cell.tagName.toLowerCase()));
      const header = cells.some(cell => cell.tagName.toLowerCase() === "th");
      const rowProperties = header ? "<w:trPr><w:tblHeader/></w:trPr>" : "";
      return "<w:tr>" + rowProperties + cells.map(tableCellXml).join("") + "</w:tr>";
    }).join("");
    return '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/>' + borders + '</w:tblPr><w:tblGrid>' + grid + '</w:tblGrid>' + body + '</w:tbl>';
  };
  const blockXml = (node) => {
    const tag = node.tagName.toLowerCase();
    if (tag === "table") return wordTableXml(node);
    if (tag === "ul" || tag === "ol") return [...node.children].map((li, index) => {
      const marker = tag === "ol" ? (index + 1) + ". " : "• ";
      return '<w:p><w:pPr><w:ind w:left="360"/></w:pPr><w:r><w:t xml:space="preserve">' + xmlEscape(marker) + "</w:t></w:r>" + [...li.childNodes].map(n => wordInline(n)).join("") + "</w:p>";
    }).join("");
    if (tag === "li") return '<w:p><w:r><w:t>• </w:t></w:r>' + [...node.childNodes].map(n => wordInline(n)).join("") + "</w:p>";
    const runs = [...node.childNodes].map(n => wordInline(n)).join("");
    let pPr = "";
    if (/^h[1-6]$/.test(tag)) pPr = '<w:pPr><w:pStyle w:val="Heading' + tag.slice(1) + '"/></w:pPr>';
    if (tag === "blockquote") pPr = '<w:pPr><w:ind w:left="480"/></w:pPr>';
    return "<w:p>" + pPr + runs + "</w:p>";
  };
  const buildDocxBlob = async html => {
    await ensure(["jszip"]);
    const parsed = new DOMParser().parseFromString(String(html || ""), "text/html");
    const linkContext = {nextId:0, nextBookmarkId:0, relationships:[]};
    activeDocxLinkContext = linkContext;
    const body = [...parsed.body.childNodes].map(n => {
      if (n.nodeType === Node.TEXT_NODE) return "<w:p><w:r><w:t>" + xmlEscape(n.nodeValue) + "</w:t></w:r></w:p>";
      if (n.nodeType === Node.ELEMENT_NODE) {
        const content = blockXml(n);
        const bookmark = n.getAttribute("id") || "";
        if (/^[A-Za-z0-9_.:-]{1,255}$/.test(bookmark) && content.startsWith("<w:p")) {
          const paragraphOpenEnd = content.indexOf(">");
          const paragraphClose = content.lastIndexOf("</w:p>");
          if (paragraphOpenEnd >= 0 && paragraphClose > paragraphOpenEnd) {
            // WordprocessingML requires paragraph properties before range markers and runs.
            const propertiesOpen = content.indexOf("<w:pPr>", paragraphOpenEnd + 1);
            const propertiesClose = propertiesOpen >= 0 ? content.indexOf("</w:pPr>", propertiesOpen) : -1;
            const markerOffset = propertiesClose >= 0 && propertiesClose < paragraphClose
              ? propertiesClose + "</w:pPr>".length
              : paragraphOpenEnd + 1;
            const id = ++linkContext.nextBookmarkId;
            const start = '<w:bookmarkStart w:id="' + id + '" w:name="' + xmlEscape(bookmark) + '"/>';
            const end = '<w:bookmarkEnd w:id="' + id + '"/>';
            return content.slice(0, markerOffset) + start + content.slice(markerOffset, paragraphClose) + end + content.slice(paragraphClose);
          }
        }
        return content;
      }
      return "";
    }).join("") || "<w:p/>";
    activeDocxLinkContext = null;
    const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>' + body +
      '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>';
    const headingSizes = [32, 28, 24, 22, 20, 18];
    const headingStyles = headingSizes.map((size, index) => '<w:style w:type="paragraph" w:styleId="Heading' + (index + 1) + '"><w:name w:val="heading ' + (index + 1) + '"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/></w:pPr><w:rPr><w:b/><w:sz w:val="' + size + '"/></w:rPr></w:style>').join("");
    const stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:sz w:val="22"/></w:rPr></w:style>' + headingStyles + "</w:styles>";
    const zip = new JSZip();
    zip.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
    zip.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    const hyperlinkRelationships = linkContext.relationships.map(link =>
      '<Relationship Id="' + link.id + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="' + xmlEscape(link.target) + '" TargetMode="External"/>'
    ).join("");
    zip.file("word/_rels/document.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' + hyperlinkRelationships + '</Relationships>');
    zip.file("word/document.xml", documentXml);
    zip.file("word/styles.xml", stylesXml);
    return zip.generateAsync({type:"blob", mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document", compression:"DEFLATE", compressionOptions:{level:6}});
  };
  const exportDocx = async () => {
    try {
      const title = document.getElementById("docTitle").value || "Document";
      const blob = await buildDocxBlob(document.getElementById("docEditor").innerHTML);
      downloadBlob(blob, safeName(title, ".docx")); docStatus("DOCX exported");
    } catch (e) { docStatus("DOCX export unavailable"); alert("DOCX export failed: " + e.message); }
  };
  const cleanImportedHtml = (html) => {
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const allowed = new Set(["P","H1","H2","H3","H4","H5","H6","BR","STRONG","B","EM","I","U","UL","OL","LI","BLOCKQUOTE","TABLE","THEAD","TBODY","TFOOT","TR","TD","TH","A"]);
    const cleanNode = (node) => {
      if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.nodeValue || "");
      if (node.nodeType !== Node.ELEMENT_NODE) return null;
      if (!allowed.has(node.tagName)) {
        const fragment = document.createDocumentFragment();
        [...node.childNodes].forEach(child => { const c = cleanNode(child); if (c) fragment.append(c); });
        return fragment;
      }
      const el = document.createElement(node.tagName.toLowerCase());
      // Retain only conservative bookmark IDs on block targets; imported attributes
      // are otherwise discarded by the sanitizer.
      if (["P","H1","H2","H3","H4","H5","H6","LI"].includes(node.tagName)) {
        const bookmarkId = node.getAttribute("id") || "";
        if (/^[A-Za-z][A-Za-z0-9_.:-]{0,254}$/.test(bookmarkId)) el.id = bookmarkId;
      }
      if (node.tagName === "A") {
        const rawHref = node.getAttribute("href") || "";
        // Preserve local fragment links as fragments; resolving them against the app URL
        // would silently turn document bookmarks into links to the workspace page.
        if (/^#[A-Za-z0-9_.:-]{1,255}$/.test(rawHref)) {
          el.setAttribute("href", rawHref);
        } else {
          try {
            const parsedUrl = new URL(rawHref, document.baseURI);
            if (["https:", "http:", "mailto:"].includes(parsedUrl.protocol)) el.setAttribute("href", parsedUrl.href);
          } catch (_) { /* Keep anchor text, but discard an invalid destination. */ }
        }
        el.setAttribute("rel", "noopener noreferrer");
      }
      [...node.childNodes].forEach(child => { const c = cleanNode(child); if (c) el.append(c); });
      return el;
    };
    const out = document.createElement("div");
    [...parsed.body.childNodes].forEach(n => { const c = cleanNode(n); if (c) out.append(c); });
    return out.innerHTML;
  };
  const restoreDocxHeaderCells = async (html, arrayBuffer) => {
    const zip = await JSZip.loadAsync(arrayBuffer, {checkCRC32:false});
    const documentFile = zip.file("word/document.xml");
    if (!documentFile) return html;
    const xmlText = await documentFile.async("string");
    const xml = new DOMParser().parseFromString(xmlText, "application/xml");
    if (xml.querySelector("parsererror")) return html;
    const wordNs = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    const headerRows = [...xml.getElementsByTagNameNS(wordNs, "tbl")].map(table =>
      [...table.children].filter(row => row.namespaceURI === wordNs && row.localName === "tr").map(row =>
        row.getElementsByTagNameNS(wordNs, "tblHeader").length > 0
      )
    );
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const tables = [...parsed.body.querySelectorAll("table")];
    headerRows.forEach((flags, tableIndex) => {
      const table = tables[tableIndex];
      if (!table) return;
      const rows = [...table.rows];
      flags.forEach((isHeader, rowIndex) => {
        if (!isHeader || !rows[rowIndex]) return;
        [...rows[rowIndex].cells].forEach(cell => {
          if (cell.tagName.toLowerCase() === "th") return;
          const header = parsed.createElement("th");
          [...cell.attributes].forEach(attribute => header.setAttribute(attribute.name, attribute.value));
          header.innerHTML = cell.innerHTML;
          cell.replaceWith(header);
        });
      });
    });
    return parsed.body.innerHTML;
  };
  const restoreDocxBookmarks = async (html, arrayBuffer) => {
    await ensure(["jszip"]);
    const zip = await JSZip.loadAsync(arrayBuffer, {checkCRC32:false});
    const documentEntry = zip.file("word/document.xml");
    if (!documentEntry) return html;
    const xml = new DOMParser().parseFromString(await documentEntry.async("string"), "application/xml");
    if (xml.querySelector("parsererror")) return html;
    const wordNs = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    const sourceParagraphs = [...xml.getElementsByTagNameNS(wordNs, "p")].map(paragraph => ({
      text: [...paragraph.getElementsByTagNameNS(wordNs, "t")]
        .map(node => node.textContent || "").join("").replace(/\s+/g, " ").trim(),
      bookmarks: [...paragraph.getElementsByTagNameNS(wordNs, "bookmarkStart")]
        .map(marker => marker.getAttributeNS(wordNs, "name") || marker.getAttribute("w:name") || "")
        .filter(name => /^[A-Za-z][A-Za-z0-9_.:-]{0,254}$/.test(name))
    }));
    if (!sourceParagraphs.some(paragraph => paragraph.bookmarks.length)) return html;
    const parsed = new DOMParser().parseFromString(String(html || ""), "text/html");
    // Mammoth may wrap list paragraphs in <li><p>; use the paragraph rather than
    // counting both the list item and its child as separate destinations.
    const candidates = [...parsed.body.querySelectorAll("p,h1,h2,h3,h4,h5,h6,li")]
      .filter(node => node.tagName !== "LI" || !node.querySelector("p,h1,h2,h3,h4,h5,h6"));
    const candidateTexts = candidates.map(node => (node.textContent || "").replace(/\s+/g, " ").trim());
    // Mammoth may represent Word bookmarks as standalone inline anchors. Those are not valid final block targets because the sanitizer intentionally drops IDs from inline links. Only IDs already attached to block candidates should reserve a bookmark name; otherwise an orphan inline marker would prevent restoring the target to its paragraph or heading.
    const used = new Set(candidates.map(node => node.id).filter(Boolean));
    let candidateIndex = 0;
    for (const source of sourceParagraphs) {
      if (!source.text) continue;
      // Word paragraphs and Mammoth's block output retain document order. Consume
      // each matched block once so repeated paragraph text maps to its own occurrence.
      let matchIndex = candidateIndex;
      while (matchIndex < candidates.length && candidateTexts[matchIndex] !== source.text) matchIndex++;
      if (matchIndex >= candidates.length) continue;
      const destination = candidates[matchIndex];
      candidateIndex = matchIndex + 1;
      for (const name of source.bookmarks) {
        if (used.has(name)) continue;
        destination.id = name;
        used.add(name);
      }
    }
    return parsed.body.innerHTML;
  };
  const convertDocxBuffer = async arrayBuffer => {
    await inspectOfficeArchive(arrayBuffer, "docx");
    await ensure(["mammoth"]);
    const result = await mammoth.convertToHtml({arrayBuffer});
    const withHeaders = await restoreDocxHeaderCells(result.value, arrayBuffer);
    const withBookmarks = await restoreDocxBookmarks(withHeaders, arrayBuffer);
    return {html:cleanImportedHtml(withBookmarks),messages:result.messages || []};
  };
  const importDocx = async (file) => {
    try {
      if (!window.confirm("Importing this DOCX will replace the document currently open in Writer. Export or copy your current work first if you want to keep it. Continue?")) {
        docStatus("DOCX import cancelled; current document kept");
        return;
      }
      checkFileSize(file, MAX_DOCX_BYTES, "DOCX file");
      const result = await convertDocxBuffer(await file.arrayBuffer());
      const clean = result.html;
      if (!clean.trim()) throw new Error("No readable document text was found.");
      document.getElementById("docEditor").innerHTML = clean;
      document.getElementById("docTitle").value = file.name.replace(/\.docx$/i, "") || "Imported document";
      document.getElementById("docEditor").dispatchEvent(new Event("input", {bubbles:true}));
      docStatus("DOCX imported");
      if (result.messages && result.messages.length) alert("Imported with notes: some Word formatting or unsupported content may not be preserved.");
    } catch (e) { alert("DOCX import failed: " + e.message + ". Check your internet connection and try again."); }
  };
  const styleArgb = value => {
    const hex = String(value || "").replace(/^#/, "").toUpperCase();
    return /^[0-9A-F]{6}$/.test(hex) ? "FF" + hex : "";
  };
  const hasExportStyle = style => !!(style && (
    style.bold === true || style.italic === true ||
    styleArgb(style.color) || styleArgb(style.background) ||
    ["left", "center", "right"].includes(style.align) ||
    ["number", "integer", "percent", "currency", "date", "datetime", "time"].includes(style.numberFormat) ||
    style.border === true
  ));
  const applyExcelJsStyle = (cell, style) => {
    if (!style || typeof style !== "object") return;
    const font = {};
    if (style.bold === true) font.bold = true;
    if (style.italic === true) font.italic = true;
    const color = styleArgb(style.color);
    if (color) font.color = {argb:color};
    if (Object.keys(font).length) cell.font = font;
    const fill = styleArgb(style.background);
    if (fill) cell.fill = {type:"pattern", pattern:"solid", fgColor:{argb:fill}};
    if (["left", "center", "right"].includes(style.align)) {
      cell.alignment = {horizontal:style.align};
    }
    const numberFormat = window.OpenCreativeSheets && window.OpenCreativeSheets.numberFormats[style.numberFormat];
    if (numberFormat) cell.numFmt = numberFormat;
    if (style.border === true) {
      const edge = {style:"thin",color:{argb:"FF9AA7C1"}};
      cell.border = {top:{...edge},right:{...edge},bottom:{...edge},left:{...edge}};
    }
  };
  const cellAddress = (r, c) => {
    let n = c + 1, label = "";
    while (n > 0) {
      const remainder = (n - 1) % 26;
      label = String.fromCharCode(65 + remainder) + label;
      n = Math.floor((n - 1) / 26);
    }
    return label + (r + 1);
  };
  const sanitizeXlsxValidation = value => {
    if(!value || typeof value !== "object" || Array.isArray(value)) return null;
    const types = new Set(["list","whole","decimal","date","textLength","custom"]);
    const operators = new Set(["between","notBetween","equal","notEqual","greaterThan","lessThan","greaterThanOrEqual","lessThanOrEqual"]);
    if(!types.has(value.type)) return null;
    const result = {type:value.type};
    if(value.operator && operators.has(value.operator)) result.operator=value.operator;
    if(value.allowBlank===true) result.allowBlank=true;
    if(Array.isArray(value.formulae)&&value.formulae.length<=2&&value.formulae.every(v=>["string","number"].includes(typeof v))) result.formulae=value.formulae.slice();
    for(const key of ["showInputMessage","showErrorMessage"]) if(value[key]===true) result[key]=true;
    for(const key of ["promptTitle","prompt","errorTitle","error","errorStyle"]) if(typeof value[key]==="string") result[key]=value[key].slice(0,255);
    return result;
  };
  const verifyExcelJsRoundTrip = async (bytes, sheets, names) => {
    const reopened = new ExcelJS.Workbook();
    await reopened.xlsx.load(bytes);
    if (reopened.worksheets.length !== sheets.length) {
      throw new Error("The generated workbook did not reopen with the expected worksheet count.");
    }
    let checked = 0, styled = 0, bordered = 0, merged = 0, validated = 0;
    sheets.forEach((sheet, index) => {
      const ws = reopened.getWorksheet(names[index]);
      if (!ws) throw new Error("Worksheet verification failed for " + names[index] + ".");
      const expectedMerges=Array.isArray(sheet.merges)?sheet.merges:[];
      const actualMerges=ws.model.merges||[];
      if(expectedMerges.length!==actualMerges.length||expectedMerges.some(range=>!actualMerges.includes(range)))throw new Error("Merged-cell verification failed for worksheet " + names[index] + ".");
      merged+=actualMerges.length;
      Object.entries(sheet.validations||{}).forEach(([key,rule])=>{
        const [r,c]=key.split(":").map(Number), expected=sanitizeXlsxValidation(rule);
        const actual=sanitizeXlsxValidation(ws.getCell(r+1,c+1).dataValidation);
        if(!expected||JSON.stringify(actual)!==JSON.stringify(expected)) throw new Error("Data validation verification failed at "+names[index]+"!"+cellAddress(r,c)+".");
        validated++;
      });
      merged+=actualMerges.length;
      sheet.cells.forEach((row, r) => row.forEach((value, c) => {
        const expected = String(value ?? ""), cell = ws.getCell(r + 1, c + 1);
        const style = sheet.styles && sheet.styles[r + ":" + c] || {};
        if (expected.startsWith("=")) {
          const formula = cell.value && typeof cell.value === "object" ? cell.value.formula : "";
          if (String(formula || "") !== expected.slice(1)) {
            throw new Error("Formula verification failed at " + names[index] + "!" + cellAddress(r,c) + ".");
          }
        } else if (expected !== "") {
          const actual = cell.value instanceof Date ? Number(excelDateSerial(cell.value)) : cell.value;
          const expectedNumber = Number(expected);
          const numericMatch = typeof actual === "number" && expected.trim() !== "" &&
            Number.isFinite(expectedNumber) && Math.abs(actual - expectedNumber) < 1e-8;
          if (!numericMatch && String(actual ?? "") !== expected) {
            throw new Error("Value verification failed at " + names[index] + "!" + cellAddress(r,c) + ".");
          }
        }
        if (style.bold === true && cell.font.bold !== true) {
          throw new Error("Bold formatting verification failed at " + names[index] + "!" + cellAddress(r,c) + ".");
        }
        if (style.italic === true && cell.font.italic !== true) {
          throw new Error("Italic formatting verification failed at " + names[index] + "!" + cellAddress(r,c) + ".");
        }
        const expectedColor = styleArgb(style.color);
        if (expectedColor && String(cell.font.color && cell.font.color.argb || "").toUpperCase() !== expectedColor) {
          throw new Error("Font color verification failed at " + names[index] + "!" + cellAddress(r,c) + ".");
        }
        const expectedFill = styleArgb(style.background);
        if (expectedFill && String(cell.fill && cell.fill.fgColor && cell.fill.fgColor.argb || "").toUpperCase() !== expectedFill) {
          throw new Error("Fill color verification failed at " + names[index] + "!" + cellAddress(r,c) + ".");
        }
        if (["left", "center", "right"].includes(style.align) &&
            (!cell.alignment || cell.alignment.horizontal !== style.align)) {
          throw new Error("Alignment verification failed at " + names[index] + "!" + cellAddress(r,c) + ".");
        }
        const expectedNumberFormat = window.OpenCreativeSheets && window.OpenCreativeSheets.numberFormats[style.numberFormat];
        if (expectedNumberFormat && cell.numFmt !== expectedNumberFormat) {
          throw new Error("Number format verification failed at " + names[index] + "!" + cellAddress(r,c) + ".");
        }
        if (style.border === true) {
          if (["top","right","bottom","left"].some(side => !cell.border || !cell.border[side] || cell.border[side].style !== "thin")) {
            throw new Error("Border verification failed at " + names[index] + "!" + cellAddress(r,c) + ".");
          }
          bordered++;
        }
        if (expected !== "") checked++;
        if (hasExportStyle(style)) styled++;
      }));
    });
    return {checked, styled, bordered, merged, validated};
  };
  const buildXlsxBuffer = async sheets => {
    if (!sheets.length || sheets.length > MAX_XLSX_SHEETS) throw new Error("A workbook must contain 1 to " + MAX_XLSX_SHEETS + " worksheets.");
    let totalCells = 0;
    sheets.forEach(sheet => {
      if (!sheet || !Array.isArray(sheet.cells) || sheet.cells.some(row => !Array.isArray(row))) throw new Error("A worksheet contains invalid cell data.");
      const rowCount = sheet.cells.length, colCount = Math.max(1, ...sheet.cells.map(row => row.length));
      if (rowCount > MAX_XLSX_ROWS || colCount > MAX_XLSX_COLS) throw new Error("Workbook exceeds the supported export size of " + MAX_XLSX_ROWS + " rows by " + MAX_XLSX_COLS + " columns per sheet.");
      totalCells += rowCount * colCount;
    });
    if (totalCells > MAX_XLSX_CELLS) throw new Error("Workbook exceeds the " + MAX_XLSX_CELLS.toLocaleString() + " cell export limit.");
    const workbook = new ExcelJS.Workbook(), usedNames = new Set(), names = [];
    workbook.creator = "OpenCreative";
    workbook.calcProperties = {fullCalcOnLoad:true, forceFullCalc:true};
    sheets.forEach((sheet, index) => {
      const name = safeSheetName(sheet.name, index, usedNames);
      names.push(name);
      const worksheet = workbook.addWorksheet(name);
      sheet.cells.forEach((row, r) => row.forEach((value, c) => {
        const raw = String(value ?? ""), style = sheet.styles && sheet.styles[r + ":" + c] || {};
        if (raw === "" && !hasExportStyle(style)) return;
        const cell = worksheet.getCell(r + 1, c + 1);
        if (raw.startsWith("=")) cell.value = {formula:raw.slice(1)};
        else if (raw !== "") {
          const numericFormat = ["number", "integer", "percent", "currency", "date", "datetime", "time"].includes(style.numberFormat);
          const numericValue = Number(raw);
          cell.value = numericFormat && raw.trim() !== "" && Number.isFinite(numericValue) ? numericValue : raw;
        }
        applyExcelJsStyle(cell, style);
        applyExcelJsStyle(cell, style);
      }));
      Object.entries(sheet.validations||{}).forEach(([key,value])=>{
        const parts=key.split(":").map(Number);
        if(parts.length!==2||!Number.isInteger(parts[0])||!Number.isInteger(parts[1])||parts[0]<0||parts[0]>=MAX_XLSX_ROWS||parts[1]<0||parts[1]>=MAX_XLSX_COLS) throw new Error("Worksheet contains an invalid data-validation cell address.");
        const rule=sanitizeXlsxValidation(value);
        if(!rule) throw new Error("Worksheet contains an unsupported data-validation rule.");
        worksheet.getCell(parts[0]+1,parts[1]+1).dataValidation=rule;
      });
      (Array.isArray(sheet.merges)?sheet.merges:[]).forEach(range=>{
        if(typeof range!=="string")throw new Error("Worksheet contains an invalid merged-cell range.");
        worksheet.mergeCells(range);
      });
    });
    const bytes = await workbook.xlsx.writeBuffer();
    const verification = await verifyExcelJsRoundTrip(bytes, sheets, names);
    return {bytes,names,verification};
  };
  const exportXlsx = async () => {
    try {
      await ensure(["exceljs"]);
      const sheets = window.OpenCreativeSheets ? window.OpenCreativeSheets.getWorkbook() : [{name:"Sheet1",cells:data.sheet,styles:{}}];
      const built = await buildXlsxBuffer(sheets);
      downloadBlob(new Blob([built.bytes], {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}), "opencreative-workbook.xlsx");
      const renamed = sheets.some((sheet, index) => String(sheet.name || ("Sheet" + (index + 1))) !== built.names[index]);
      status("XLSX verified: " + sheets.length + " sheet(s), " + built.verification.checked + " value/formula cell(s), " + built.verification.styled + " styled cell(s)." +
        (renamed ? " Invalid or duplicate sheet names were made unique in the export." : "") +
        " Formulas are set to recalculate when opened in a compatible spreadsheet app.");
    } catch (e) {
      status("XLSX export unavailable");
      alert("XLSX export failed: " + e.message + (e.message.toLowerCase().includes("exceljs") ? " Check your internet connection and try again." : ""));
    }
  };
  const excelDateSerial = date => {
    const utc = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds());
    return String(utc / 86400000 + 25569);
  };
  const importedCellValue = cell => {
    const value = cell.value;
    if (value instanceof Date) return excelDateSerial(value);
    if (value && typeof value === "object") {
      // ExcelJS resolves shared-formula followers through cell.formula.
      // Prefer that translated expression, then fall back to the raw formula object.
      const formula = typeof cell.formula === "string" ? cell.formula :
        (typeof value.formula === "string" ? value.formula : "");
      if (formula) return "=" + formula;
      if (Array.isArray(value.richText)) return value.richText.map(part => part.text || "").join("");
      if (value.hyperlink && typeof value.text === "string") return value.text;
      if (value.error) return String(value.error);
      if (value.result !== undefined && value.result !== null) return String(value.result);
      return "";
    }
    return String(value ?? "");
  };
  const worksheetImportBounds = worksheet => {
    let rowCount = Math.max(1, worksheet.rowCount || 1);
    let colCount = Math.max(1, worksheet.columnCount || 1);
    // ExcelJS rowCount/columnCount are based on populated cells. A valid
    // validation can target an otherwise empty cell, so include validation
    // addresses when sizing the local worksheet model.
    const model = worksheet.dataValidations && worksheet.dataValidations.model;
    if (model && typeof model === "object" && !Array.isArray(model)) {
      const toColumnNumber = letters => {
        let value = 0;
        for (const character of letters.toUpperCase()) value = value * 26 + character.charCodeAt(0) - 64;
        return value;
      };
      for (const address of Object.keys(model)) {
        if (typeof address !== "string") continue;
        for (const endpoint of address.split(":")) {
          const match = /^\$?([A-Z]{1,3})\$?([1-9]\d*)$/i.exec(endpoint.trim());
          if (!match) continue;
          rowCount = Math.max(rowCount, Number(match[2]));
          colCount = Math.max(colCount, toColumnNumber(match[1]));
        }
      }
    }
    return {rowCount, colCount};
  };
  const importXlsx = async (file, apply = true) => {
    try {
      if (apply && !window.confirm("Importing this XLSX will replace the workbook currently open in Sheets. Export a backup first if you want to keep it. Continue?")) {
        status("XLSX import cancelled; current workbook kept");
        return null;
      }
      checkFileSize(file, MAX_XLSX_BYTES, "XLSX file");
      const buffer = await file.arrayBuffer();
      await inspectOfficeArchive(buffer, "xlsx");
      await ensure(["exceljs"]);
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);
      const worksheets = workbook.worksheets;
      if (!worksheets.length) throw new Error("The workbook has no worksheets.");
      if (worksheets.length > MAX_XLSX_SHEETS) throw new Error("Workbook contains more than " + MAX_XLSX_SHEETS + " worksheets.");
      let totalCells = 0;
      const usedNames = new Set();
      const imported = worksheets.map((worksheet, index) => {
        const name = safeSheetName(worksheet.name, index, usedNames);
        const {rowCount, colCount} = worksheetImportBounds(worksheet);
        if (rowCount > MAX_XLSX_ROWS || colCount > MAX_XLSX_COLS) throw new Error("Worksheet '" + name + "' exceeds the supported import size of " + MAX_XLSX_ROWS + " rows by " + MAX_XLSX_COLS + " columns.");
        totalCells += rowCount * colCount;
        if (totalCells > MAX_XLSX_CELLS) throw new Error("Workbook exceeds the " + MAX_XLSX_CELLS.toLocaleString() + " cell import limit.");
        const cells = Array.from({length:rowCount}, () => Array(colCount).fill(""));
        const styles = {}, validations = {};
        for (let r = 1; r <= rowCount; r++) {
          for (let c = 1; c <= colCount; c++) {
            const cell = worksheet.getCell(r, c);
            cells[r - 1][c - 1] = importedCellValue(cell);
            const style = importedStyle(cell);
            if (Object.keys(style).length) styles[(r - 1) + ":" + (c - 1)] = style;
            const rule=sanitizeXlsxValidation(cell.dataValidation);
            if(rule) validations[(r - 1) + ":" + (c - 1)] = rule;
          }
        }
        return {name, cells, styles, validations, merges:[...(worksheet.model.merges||[])]};
      });
      if (apply) {
        if (window.OpenCreativeSheets) window.OpenCreativeSheets.setWorkbook(imported);
        else {
          data.sheet = imported[0].cells; rows = data.sheet.length; cols = Math.max(1,...imported[0].cells.map(r=>r.length)); persist(); renderSheet();
        }
        const styled = imported.reduce((count, sheet) => count + Object.keys(sheet.styles).length, 0);
        status("Imported " + imported.length + " worksheet(s), " + styled + " styled cell(s), from " + file.name);
      }
      return imported;
    } catch (e) {
      if (apply) alert("XLSX import failed: " + e.message + ". The current workbook was not changed.");
      else throw e;
    }
  };
  const runOfficeRegressionTests = async () => {
    const checks = [];
    const assert = (condition, message) => { if (!condition) throw new Error(message); checks.push(message); };
    await ensure(["exceljs", "jszip", "mammoth"]);
    assert(window.OpenCreativeSheets.normalizeNumberFormat("#,##0.00") === "number" &&
      window.OpenCreativeSheets.normalizeNumberFormat("0.00%") === "percent" &&
      window.OpenCreativeSheets.normalizeNumberFormat("₹#,##0.00") === "currency" &&
      window.OpenCreativeSheets.normalizeNumberFormat("dd/mm/yyyy") === "date" &&
      window.OpenCreativeSheets.normalizeNumberFormat("dd-mmm-yyyy hh:mm") === "datetime" &&
      window.OpenCreativeSheets.normalizeNumberFormat("hh:mm") === "time",
      "Recognizes numeric, currency, date, date-time and time number formats.");
    assert(window.OpenCreativeSheets.formatNumber(0.125, "percent") === "12.50%" &&
      window.OpenCreativeSheets.formatNumber(1250.5, "currency").includes("₹"),
      "Displays percentage and Indian rupee formats in the sheet grid.");
    const originalWorkbook = window.OpenCreativeSheets.getWorkbook();
    window.OpenCreativeSheets.setWorkbook([{name:"CSV safety",cells:[["=1+2","+SUM(1,2)","-cmd","@SUM(1,2)","-12.5",'plain "quoted"']]}]);
    const safeCsv = window.OpenCreativeSheets.serializeCsv();
    assert(safeCsv.includes('"3"') && safeCsv.includes('"' + "'+SUM(1,2)" + '"') &&
      safeCsv.includes('"' + "'-cmd" + '"') && safeCsv.includes('"' + "'@SUM(1,2)" + '"') &&
      safeCsv.includes('"-12.5"') && safeCsv.includes('"plain ""quoted"""'),
      "CSV export writes calculated formula results, neutralizes formula-like text values and correctly quotes delimiters and quotes.");
    window.OpenCreativeSheets.setWorkbook(originalWorkbook);

    window.OpenCreativeSheets.setWorkbook([{name:"Formula error checks",cells:[["#DIV/0!","=1/0","=A1+2","=SUM(A1:A1)"]],styles:{}}]);
    assert(window.OpenCreativeSheets.evaluateCell(0,1) === "#DIV/0!" &&
      window.OpenCreativeSheets.evaluateCell(0,2) === "#DIV/0!" &&
      window.OpenCreativeSheets.evaluateCell(0,3) === "#DIV/0!",
      "Formula division-by-zero errors and referenced/range errors propagate as #DIV/0!.");
    window.OpenCreativeSheets.setWorkbook([{name:"Lazy IF checks",cells:[["=IF(TRUE,7,1/0)","=IF(FALSE,1/0,9)","=IF(1/0,7,9)"]],styles:{}}]);
    assert(window.OpenCreativeSheets.evaluateCell(0,0) === 7 &&
      window.OpenCreativeSheets.evaluateCell(0,1) === 9 &&
      window.OpenCreativeSheets.evaluateCell(0,2) === "#DIV/0!",
      "IF evaluates only the selected branch while propagating errors from its condition.");
    window.OpenCreativeSheets.setWorkbook([{name:"Unknown function checks",cells:[["=NOT_A_FUNCTION(1)","=NOT_A_FUNCTION(1)+2","=IF(TRUE,5,NOT_A_FUNCTION(1))"]],styles:{}}]);
    assert(window.OpenCreativeSheets.evaluateCell(0,0) === "#NAME?" &&
      window.OpenCreativeSheets.evaluateCell(0,1) === "#NAME?" &&
      window.OpenCreativeSheets.evaluateCell(0,2) === 5,
      "Unknown function names return #NAME?, propagate through arithmetic, and remain isolated in an unselected IF branch.");
    window.OpenCreativeSheets.setWorkbook([{name:"Text functions",cells:[[
      '=LEFT("OpenCreative",4)','=RIGHT("OpenCreative",8)','=MID("OpenCreative",5,8)',
      '=TRIM("  Open   Creative  ")','=PROPER("open creative studio")',
      '=CONCATENATE("Open","Creative")','=LEFT("abc",0)','=MID("abc",0,2)'
    ]]}]);
    assert(window.OpenCreativeSheets.evaluateCell(0,0)==="Open" &&
      window.OpenCreativeSheets.evaluateCell(0,1)==="Creative" &&
      window.OpenCreativeSheets.evaluateCell(0,2)==="Creative" &&
      window.OpenCreativeSheets.evaluateCell(0,3)==="Open Creative" &&
      window.OpenCreativeSheets.evaluateCell(0,4)==="Open Creative Studio" &&
      window.OpenCreativeSheets.evaluateCell(0,5)==="OpenCreative",
      "Spreadsheet text functions LEFT, RIGHT, MID, TRIM, PROPER and CONCATENATE return expected strings.");
    assert(window.OpenCreativeSheets.evaluateCell(0,6)==="" &&
      window.OpenCreativeSheets.evaluateCell(0,7)==="#VALUE!",
      "Spreadsheet text functions accept zero-length extraction and reject invalid one-based MID positions.");
    window.OpenCreativeSheets.setWorkbook(originalWorkbook);
    assert(window.OpenCreativeSheets.formatNumber(46200, "date").includes("2026") &&
      window.OpenCreativeSheets.formatNumber(0.5, "time").includes("12:00") &&
      window.OpenCreativeSheets.formatNumber(46200.5, "datetime").includes("2026"),
      "Displays Excel date serials and time fractions using a stable UTC conversion.");
    const sample = [{
      name:"Office regression",
      cells:[["Metric","Value","Formula","Date","Time","Date time"],["Revenue","1250.5","=SUM(B2:B2)","46200","0.5","46200.5"],["Rate","0.125","=B3*100","","",""]],
      styles:{"1:1":{bold:true,numberFormat:"currency",border:true},"2:1":{numberFormat:"percent"},"1:0":{italic:true},"1:3":{numberFormat:"date"},"1:4":{numberFormat:"time"},"1:5":{numberFormat:"datetime"}}
    }];
    const built = await buildXlsxBuffer(sample);
    assert(built.verification.checked === 15, "XLSX export reopens with all fifteen populated values/formulas.");
    assert(built.verification.styled === 6, "XLSX export verifies emphasis and all supported numeric/date formats.");
    assert(built.verification.bordered === 1, "XLSX export writes and reopens all four thin cell borders.");
    const parsed = await importXlsx(new File([built.bytes], "office-regression.xlsx", {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}), false);
    assert(parsed.length === 1 && parsed[0].name === "Office regression", "XLSX import restores the worksheet name.");
    const externalWorkbook = new ExcelJS.Workbook();
    const externalFirst = externalWorkbook.addWorksheet("External fixture");
    externalFirst.mergeCells("A1:B2");
    externalFirst.getCell("C3").value = "Sparse cell";
    externalFirst.getCell("D3").value = {formula:"1+2", result:3};
    externalFirst.getCell("C3").font = {bold:true};
    externalFirst.getCell("G2").dataValidation = {type:"whole",operator:"between",allowBlank:true,formulae:[1,100],showErrorMessage:true,errorTitle:"Invalid value",error:"Enter a whole number from 1 to 100."};
    externalFirst.getCell("C3").numFmt = "dd/mm/yyyy";
    const externalSecond = externalWorkbook.addWorksheet("Second sheet");
    externalSecond.getCell("B2").value = 42;
    externalSecond.getCell("B2").fill = {type:"pattern", pattern:"solid", fgColor:{argb:"FFFFCC00"}};
    // Shared-formula followers must be expanded to their own cell-relative formula.
    externalFirst.getCell("E2").value = {formula:"SUM(A2:A2)", result:3};
    externalFirst.getCell("E3").value = {sharedFormula:"E2", result:6};
    externalFirst.getCell("F2").value = {error:"#DIV/0!"};
    const externalBytes = await externalWorkbook.xlsx.writeBuffer();
    const beforeImport = JSON.stringify(window.OpenCreativeSheets.getWorkbook());
    const externalParsed = await importXlsx(new File([externalBytes], "external-fixture.xlsx", {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}), false);
    assert(externalParsed.length === 2 && externalParsed[0].cells.length === 3 && externalParsed[0].cells[2][2] === "Sparse cell" &&
      externalParsed[0].cells[2][3] === "=1+2" && externalParsed[0].cells[1][4] === "=SUM(A2:A2)" &&
      externalParsed[0].cells[2][4] === "=SUM(A3:A3)" && externalParsed[0].cells[1][5] === "#DIV/0!" &&
      externalParsed[0].merges.includes("A1:B2"), "Independent XLSX fixture preserves sparse coordinates, formulas, cached errors and merged-cell ranges.");
    assert(externalParsed[0].styles["2:2"].bold === true && externalParsed[0].styles["2:2"].numberFormat === "date" &&
      externalParsed[1].cells[1][1] === "42" && externalParsed[1].styles["1:1"].background === "#FFCC00",
      "Independent XLSX fixture restores font, date, fill and numeric cell data.");
    assert(externalParsed[0].validations["1:6"]?.type==="whole" && externalParsed[0].validations["1:6"]?.formulae[1]===100 &&
      externalParsed[0].cells.length>=2 && externalParsed[0].cells[1].length>=7,
      "Independent XLSX fixture imports validation rules and retains otherwise-empty target cells in worksheet bounds.");
    const mergedBytes=await buildXlsxBuffer(externalParsed);
    assert(mergedBytes.verification.validated===1, "XLSX export writes and verifies supported data-validation rules.");
    const mergedReopened=new ExcelJS.Workbook();
    await mergedReopened.xlsx.load(mergedBytes.bytes);
    assert(mergedReopened.getWorksheet("External fixture").model.merges.includes("A1:B2") && mergedBytes.verification.merged===1,
      "XLSX import/export round-trip preserves merged-cell ranges.");
    assert(JSON.stringify(window.OpenCreativeSheets.getWorkbook()) === beforeImport,
      "Non-applying XLSX regression imports leave the user's active workbook unchanged.");
    const validAudit = await inspectOfficeArchive(built.bytes, "xlsx");
    assert(validAudit.entries >= 5 && validAudit.uncompressedBytes > 0, "XLSX archive preflight accepts a valid generated workbook.");
    const invalidZip = new JSZip();
    invalidZip.file("[Content_Types].xml", "<Types/>");
    const invalidBytes = await invalidZip.generateAsync({type:"arraybuffer"});
    let invalidRejected = false;
    try { await inspectOfficeArchive(invalidBytes, "docx"); } catch (error) { invalidRejected = error.message.includes("missing word/document.xml"); }
    assert(invalidRejected, "Office archive preflight rejects packages missing their main document part.");
    const traversalZip = new JSZip();
    traversalZip.file("[Content_Types].xml", "<Types/>");
    traversalZip.file("word/document.xml", "<w:document/>");
    traversalZip.file("../outside.txt", "unsafe path");
    const traversalBytes = await traversalZip.generateAsync({type:"arraybuffer"});
    let traversalRejected = false;
    try { await inspectOfficeArchive(traversalBytes, "docx"); } catch (error) { traversalRejected = /unsafe file path/.test(error.message); }
    assert(traversalRejected, "Office archive preflight rejects original ZIP traversal paths after JSZip path normalization.");
    const xlsxTraversalZip = new JSZip();
    xlsxTraversalZip.file("[Content_Types].xml", "<Types/>");
    xlsxTraversalZip.file("xl/workbook.xml", "<workbook/>");
    xlsxTraversalZip.file("xl/worksheets/sheet1.xml", "<worksheet/>");
    xlsxTraversalZip.file("folder/../../outside.txt", "unsafe path");
    const xlsxTraversalBytes = await xlsxTraversalZip.generateAsync({type:"arraybuffer"});
    let xlsxTraversalRejected = false;
    try { await inspectOfficeArchive(xlsxTraversalBytes, "xlsx"); } catch (error) { xlsxTraversalRejected = /unsafe file path/.test(error.message); }
    assert(xlsxTraversalRejected, "XLSX archive preflight rejects original nested ZIP traversal paths.");
    const compressedZip = new JSZip();
    compressedZip.file("[Content_Types].xml", "<Types/>");
    compressedZip.file("word/document.xml", "x".repeat(2 * 1024 * 1024));
    const compressedBytes = await compressedZip.generateAsync({type:"arraybuffer", compression:"DEFLATE", compressionOptions:{level:9}});
    let bombRejected = false;
    try { await inspectOfficeArchive(compressedBytes, "docx"); } catch (error) { bombRejected = /compression ratio/.test(error.message); }
    assert(bombRejected, "Office archive preflight rejects highly compressed oversized document parts.");
    assert(parsed[0].cells[1][2] === "=SUM(B2:B2)" && parsed[0].cells[2][2] === "=B3*100", "XLSX import preserves formula expressions.");
    assert(parsed[0].styles["1:1"].numberFormat === "currency" && parsed[0].styles["2:1"].numberFormat === "percent" &&
      parsed[0].styles["1:3"].numberFormat === "date" && parsed[0].styles["1:4"].numberFormat === "time" &&
      parsed[0].styles["1:5"].numberFormat === "datetime", "XLSX import restores numeric, date, date-time and time formats.");
    assert(parsed[0].styles["1:1"].border === true, "XLSX import restores thin cell borders from a generated workbook.");
    assert(parsed[0].cells[1][1] === "1250.5" && parsed[0].cells[2][1] === "0.125", "XLSX import preserves raw numeric values.");
    const formulaOriginalWorkbook = window.OpenCreativeSheets.getWorkbook();
    window.OpenCreativeSheets.setWorkbook([{name:"Formula errors",cells:[["=1+\"text\"","=SQRT(-1)","=2^1024","=--1","=1/0"],["#REF!","=A2+1","=ABS(-4)","=POWER(10,400)","=1+TRUE"]],styles:{}}]);
    const formulaResults = ["#VALUE!","#NUM!","#NUM!",1,"#DIV/0!","#REF!","#REF!",4,"#NUM!",2].map((expected,index)=>({expected,actual:window.OpenCreativeSheets.evaluateCell(index<5?0:1,index%5)}));
    window.OpenCreativeSheets.setWorkbook(formulaOriginalWorkbook);
    formulaResults.forEach(({expected,actual},index)=>assert(actual===expected,"Formula numeric/error handling case "+(index+1)+" returns "+expected+"."));
    const errorLiteralWorkbook = window.OpenCreativeSheets.getWorkbook();
    window.OpenCreativeSheets.setWorkbook([{name:"Error literals",cells:[["=#REF!+1","=#VALUE!","=#DIV/0!","=#NAME?","=#NUM!","=#N/A","=XFE1","=A1048577"]],styles:{}}]);
    assert(window.OpenCreativeSheets.evaluateCell(0,0)==="#REF!" && window.OpenCreativeSheets.evaluateCell(0,1)==="#VALUE!" && window.OpenCreativeSheets.evaluateCell(0,2)==="#DIV/0!" && window.OpenCreativeSheets.evaluateCell(0,3)==="#NAME?" && window.OpenCreativeSheets.evaluateCell(0,4)==="#NUM!" && window.OpenCreativeSheets.evaluateCell(0,5)==="#N/A" && window.OpenCreativeSheets.evaluateCell(0,6)==="#REF!" && window.OpenCreativeSheets.evaluateCell(0,7)==="#REF!","Formula parser recognizes error literals and rejects references beyond Excel grid limits (XFD1048576).");
    const rangeLimitWorkbook = window.OpenCreativeSheets.getWorkbook();
    window.OpenCreativeSheets.setWorkbook([{name:"Range limits",cells:[["=SUM(A2:A10001)","=SUM(A2:A10002)","=SUM(A2:XFD10001)"]],styles:{}}]);
    const rangeLimitResults=[0,1,2].map(c=>window.OpenCreativeSheets.evaluateCell(0,c));
    assert(rangeLimitResults[0]===0 && rangeLimitResults[1]==="#NUM!" && rangeLimitResults[2]==="#NUM!","Formula range evaluation safely handles up to 10,000 cells and rejects larger ranges before allocating or iterating. Actual: "+JSON.stringify(rangeLimitResults));
    window.OpenCreativeSheets.setWorkbook([{name:"Lazy range aggregates",cells:[["=SUM(A2:A10001)","=AVERAGE(A2:A10001)","=MIN(A2:A10001)","=MAX(A2:A10001)","=COUNT(A2:A10001)","=COUNTA(A2:A10001)"],["1"],["2"],["3"]]}]);
    assert(window.OpenCreativeSheets.evaluateCell(0,0)===6 && window.OpenCreativeSheets.evaluateCell(0,1)===2 && window.OpenCreativeSheets.evaluateCell(0,2)===1 && window.OpenCreativeSheets.evaluateCell(0,3)===3 && window.OpenCreativeSheets.evaluateCell(0,4)===3 && window.OpenCreativeSheets.evaluateCell(0,5)===3,"Range aggregates stream values without allocating a range-sized array and preserve SUM, AVERAGE, MIN, MAX, COUNT and COUNTA results.");
    window.OpenCreativeSheets.setWorkbook([{name:"Lazy range errors",cells:[["=SUM(A2:A3)"],["4"],["#DIV/0!"]]}]);
    assert(window.OpenCreativeSheets.evaluateCell(0,0)==="#DIV/0!","Streaming range aggregates propagate cell errors.");
    window.OpenCreativeSheets.setWorkbook([{name:"Conditional aggregates",cells:[["=COUNTIF(A2:A5,\"Apples\")","=COUNTIF(B2:B5,\">10\")","=COUNTIF(A2:A5,\"App*\")","=SUMIF(A2:A5,\"Apples\",B2:B5)","=SUMIF(B2:B5,\">10\")"],["Apples","5"],["Oranges","12"],["Apples","12"],["Pears","15"]]}]);
    assert(window.OpenCreativeSheets.evaluateCell(0,0)===2 && window.OpenCreativeSheets.evaluateCell(0,1)===3 && window.OpenCreativeSheets.evaluateCell(0,2)===2 && window.OpenCreativeSheets.evaluateCell(0,3)===17 && window.OpenCreativeSheets.evaluateCell(0,4)===39,"COUNTIF and SUMIF evaluate text, wildcard and numeric criteria over bounded ranges.");
    window.OpenCreativeSheets.setWorkbook([{name:"Multi-criteria aggregates",cells:[["=AVERAGEIF(A2:A5,\"Apples\",B2:B5)","=AVERAGEIF(B2:B5,\">10\")","=COUNTIFS(A2:A5,\"Apples\",B2:B5,\">10\")","=COUNTIFS(A2:A5,\"Apples\",B2:B5,\">=5\")","=COUNTIFS(A2:A5,\"Apples\",B2:B4,\">0\")","=AVERAGEIF(A2:A5,\"Missing\",B2:B5)"],["Apples","5"],["Oranges","12"],["Apples","12"],["Pears","15"]]}]);
    assert(window.OpenCreativeSheets.evaluateCell(0,0)===8.5 && window.OpenCreativeSheets.evaluateCell(0,1)===13 && window.OpenCreativeSheets.evaluateCell(0,2)===1 && window.OpenCreativeSheets.evaluateCell(0,3)===2,"AVERAGEIF and COUNTIFS evaluate paired text and numeric criteria over bounded ranges.");
    assert(window.OpenCreativeSheets.evaluateCell(0,4)==="#VALUE!" && window.OpenCreativeSheets.evaluateCell(0,5)==="#DIV/0!","Conditional aggregate functions reject mismatched ranges and return #DIV/0! when AVERAGEIF has no numeric matches.");
    window.OpenCreativeSheets.setWorkbook([{name:"Multi-range aggregates",cells:[["=SUMIFS(C2:C5,A2:A5,\"Apples\",B2:B5,\">10\")","=AVERAGEIFS(C2:C5,A2:A5,\"Apples\",B2:B5,\">=5\")","=SUMIFS(C2:C5,A2:A5,\"Apples\",B2:B4,\">0\")","=AVERAGEIFS(C2:C5,A2:A5,\"Missing\",B2:B5,\">0\")"],["Apples","5","10"],["Oranges","12","20"],["Apples","12","30"],["Pears","15","40"]]}]);
    assert(window.OpenCreativeSheets.evaluateCell(0,0)===30 && window.OpenCreativeSheets.evaluateCell(0,1)===20,"SUMIFS and AVERAGEIFS evaluate multiple paired criteria over aligned ranges.");
    assert(window.OpenCreativeSheets.evaluateCell(0,2)==="#VALUE!" && window.OpenCreativeSheets.evaluateCell(0,3)==="#DIV/0!","SUMIFS and AVERAGEIFS reject mismatched ranges and report no numeric average matches.");
    window.OpenCreativeSheets.setWorkbook(rangeLimitWorkbook);
    const cycleWorkbook = window.OpenCreativeSheets.getWorkbook();
    window.OpenCreativeSheets.setWorkbook([{name:"Circular references",cells:[["=B1+1","=A1+1","=A1"]],styles:{}}]);
    assert(window.OpenCreativeSheets.evaluateCell(0,0)==="#CYCLE" && window.OpenCreativeSheets.evaluateCell(0,1)==="#CYCLE" && window.OpenCreativeSheets.evaluateCell(0,2)==="#CYCLE","Direct, indirect and dependent circular references return #CYCLE without unbounded recursion.");
    window.OpenCreativeSheets.setWorkbook(cycleWorkbook);
    window.OpenCreativeSheets.setWorkbook(errorLiteralWorkbook);
    const crossSheetOriginal = window.OpenCreativeSheets.getWorkbook();
    window.OpenCreativeSheets.setWorkbook([
      {name:"Summary",cells:[["=Sales!B2","=SUM(Sales!B2:B4)","='Quarter 1'!A1","=SUM('Quarter 1'!A1:A3)","=sales!B3","=Missing!A1"]]},
      {name:"Sales",cells:[["Item","Amount"],["Apples","10"],["Oranges","20"],["Pears","30"]]},
      {name:"Quarter 1",cells:[["5"],["7"],["9"]]}
    ]);
    const crossSheetValues=[0,1,2,3,4,5].map(c=>window.OpenCreativeSheets.evaluateCell(0,c));
    assert(crossSheetValues[0]===10 && crossSheetValues[1]===60 && crossSheetValues[2]===5 && crossSheetValues[3]===21 && crossSheetValues[4]===20 && crossSheetValues[5]==="#REF!",
      "Cross-worksheet formulas resolve case-insensitive sheet names, quoted names with spaces, direct cells and bounded ranges; unknown sheets return #REF!. Actual values: "+JSON.stringify(crossSheetValues));
    window.OpenCreativeSheets.setWorkbook([
      {name:"Cycle A",cells:[["='Cycle B'!A1"]]},
      {name:"Cycle B",cells:[["='Cycle A'!A1"]]}
    ]);
    assert(window.OpenCreativeSheets.evaluateCell(0,0)==="#CYCLE",
      "Cross-worksheet circular references are detected without unbounded recursion.");
    window.OpenCreativeSheets.setWorkbook(crossSheetOriginal);
    const safeLinkHtml = cleanImportedHtml('<p><a href="https://example.org/docs" target="_blank">Reference</a> <a href="javascript:alert(1)">Unsafe</a></p>');
    const safeLinkDoc = new DOMParser().parseFromString(safeLinkHtml, "text/html");
    assert(safeLinkDoc.querySelector('a[href="https://example.org/docs"]')?.textContent === "Reference" && safeLinkDoc.querySelector("a[href^=javascript]") === null,
      "DOCX HTML sanitization preserves safe HTTP(S) hyperlinks and removes unsafe link destinations.");
    const bookmarkHtml = cleanImportedHtml('<p><a href="#chapter_2">Jump to chapter</a></p>');
    const bookmarkDoc = new DOMParser().parseFromString(bookmarkHtml, "text/html");
    assert(bookmarkDoc.querySelector('a[href="#chapter_2"]')?.textContent === "Jump to chapter",
      "DOCX HTML sanitization preserves valid internal bookmark fragments without converting them to workspace URLs.");
    const sampleHtml = '<h1 id="chapter_2">Regression heading</h1><p><a href="#chapter_2">Jump to chapter</a> <strong>Bold text</strong> and <em>italic text</em>. <a href="https://example.org/guide">External guide</a> <a href="javascript:alert(1)">Unsafe destination</a> <a href="mailto:team@example.org">Email team</a></p><table><thead><tr><th>Item</th><th>Qty</th></tr></thead><tbody><tr><td>Apples</td><td>3</td></tr></tbody></table>';
    const docx = await buildDocxBlob(sampleHtml);
    const docxBytes = await docx.arrayBuffer();
    const validDocxAudit = await inspectOfficeArchive(docxBytes, "docx");
    assert(validDocxAudit.entries >= 4 && validDocxAudit.uncompressedBytes > 0, "DOCX archive preflight accepts a valid generated document.");
    const docxZip = await JSZip.loadAsync(docxBytes);
    const exportedDocumentXml = await docxZip.file("word/document.xml").async("string");
    const exportedRelationshipsXml = await docxZip.file("word/_rels/document.xml.rels").async("string");
    assert(exportedDocumentXml.includes("<w:hyperlink r:id=") && exportedRelationshipsXml.includes('Target="https://example.org/guide"') && exportedRelationshipsXml.includes('TargetMode="External"'),
      "DOCX export writes external hyperlink elements and matching package relationships.");
    assert(exportedDocumentXml.includes('<w:bookmarkStart w:id="1" w:name="chapter_2"/>') && exportedDocumentXml.includes('<w:bookmarkEnd w:id="1"/>') && exportedDocumentXml.includes('<w:hyperlink w:anchor="chapter_2"'),
      "DOCX export writes matching internal bookmark targets and anchor hyperlinks without external relationships.");
    assert(exportedDocumentXml.includes("</w:pPr><w:bookmarkStart") && exportedDocumentXml.indexOf("</w:pPr><w:bookmarkStart") < exportedDocumentXml.indexOf("</w:p>"),
      "DOCX bookmark markers follow paragraph properties and precede paragraph content.");
    assert(exportedDocumentXml.includes("External guide") && exportedRelationshipsXml.includes('Target="mailto:team@example.org"') && !exportedRelationshipsXml.includes("javascript:"),
      "DOCX export preserves safe link text and mailto targets while excluding unsafe destinations.");
    const converted = await convertDocxBuffer(docxBytes);
    const doc = new DOMParser().parseFromString(converted.html, "text/html");
    assert(!!doc.querySelector("h1"), "DOCX export/import preserves a heading.");
    assert(doc.querySelector("h1#chapter_2")?.textContent === "Regression heading", "DOCX import restores safe bookmark targets from Word bookmarkStart elements onto matching paragraph content.");
    const duplicateDocx = await buildDocxBlob('<p>Repeated section</p><p id="second_copy">Repeated section</p>');
    const duplicateConverted = await convertDocxBuffer(await duplicateDocx.arrayBuffer());
    const duplicateDoc = new DOMParser().parseFromString(duplicateConverted.html, "text/html");
    assert(duplicateDoc.querySelectorAll('[id="second_copy"]').length === 1 &&
      duplicateDoc.querySelectorAll("p")[0]?.id !== "second_copy" &&
      duplicateDoc.querySelectorAll("p")[1]?.id === "second_copy",
      "DOCX import restores repeated-text bookmark targets to the matching paragraph occurrence in document order.");
    assert(!!doc.querySelector("strong") && !!doc.querySelector("em"), "DOCX export/import preserves basic emphasis.");
    assert(doc.querySelectorAll("table tr").length === 2 && doc.querySelectorAll("th").length === 2, "DOCX export/import preserves a simple table and header cells.");
    return {passed:checks.length,checks};
  };
  window.OpenCreativeInteropTests = {run:runOfficeRegressionTests};

  const init = () => {
    const docToolbar = document.querySelector("#docs .toolbar");
    const docInput = fileInput("docxImportInput", ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document", e => {
      const f = e.target.files[0]; if (f) importDocx(f); e.target.value = "";
    });
    const insertTable = () => {
      const editor = document.getElementById("docEditor"), table = document.createElement("table");
      const head = document.createElement("thead"), headerRow = document.createElement("tr");
      for (let c = 1; c <= 3; c++) { const cell = document.createElement("th"); cell.textContent = "Column " + c; headerRow.append(cell); }
      head.append(headerRow); table.append(head);
      const body = document.createElement("tbody");
      for (let r = 0; r < 2; r++) {
        const row = document.createElement("tr");
        for (let c = 0; c < 3; c++) row.append(document.createElement("td"));
        body.append(row);
      }
      table.append(body); editor.append(table);
      editor.dispatchEvent(new Event("input", {bubbles:true}));
      const firstCell = table.querySelector("th"); if (firstCell) firstCell.focus();
      docStatus("3 × 3 table inserted. Edit the cells and export as DOCX.");
    };
    docToolbar.append(button("docxImport", "Import DOCX", () => docInput.click()), button("docxExport", "Export DOCX", exportDocx), button("docInsertTable", "Insert 3×3 table", insertTable), docInput);
    const sheetToolbar = document.querySelector("#sheets .toolbar");
    const xlsxInput = fileInput("xlsxImportInput", ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", e => {
      const f = e.target.files[0]; if (f) importXlsx(f); e.target.value = "";
    });
    sheetToolbar.append(button("xlsxImport", "Import XLSX", () => xlsxInput.click()), button("xlsxExport", "Export XLSX", exportXlsx, true), xlsxInput);
    status("Office import/export runs in your browser; libraries load on demand.");
    docStatus("Saved locally");
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once:true}); else init();
})();
