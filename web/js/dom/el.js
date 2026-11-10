// web/js/dom/el.js: membuat elemen tanpa innerHTML. String anak menjadi teks, jadi aman dari XSS.
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === false || value === null || value === undefined) {
      continue;
    }
    if (name.startsWith("on")) {
      node.addEventListener(name.slice(2).toLowerCase(), value);
    } else if (name === "class") {
      node.className = value;
    } else {
      node.setAttribute(name, value === true ? "" : value);
    }
  }
  // flat() agar daftar hasil map() bisa langsung dipakai sebagai anak.
  node.append(...children.flat());
  return node;
}