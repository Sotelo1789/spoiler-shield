export function notice(
  kind: "blocked" | "media" | "lock" | "error",
  toggle?: (e: MouseEvent) => void,
) {
  const host = document.createElement("spoiler-shield");
  const root = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  const full = kind === "lock" || kind === "error";
  const small = kind === "media";
  host.style.cssText =
    "all:initial!important;display:block!important;box-sizing:border-box!important;min-width:0!important;max-width:100%!important;position:relative!important;z-index:2!important;";
  if (full)
    host.style.cssText +=
      "position:fixed!important;inset:0!important;z-index:2147483647!important;";
  style.textContent = `
  div{display:flex;align-items:center;justify-content:center;gap:9px;flex-wrap:wrap;box-sizing:border-box;
    font:550 13px/1.45 system-ui,sans-serif;color:#21443c;background:#eff6f3;color:light-dark(#21443c,#cef6e6);color-scheme:light dark;
    background:light-dark(#eff6f3,#162c26);padding:16px 10px;border-radius:12px;margin:4px 0;text-align:center;cursor:default}
  svg{width:19px;height:19px;flex-shrink:0}
  button{font:inherit;font-weight:650;color:inherit;background:transparent;padding:5px 10px;
    border-radius:20px;border:1px solid currentColor;cursor:pointer}
  button:hover{background:#62d5ad33}button:focus-visible{outline:3px solid #48bd99;outline-offset:2px}
  ${small ? "div{padding:4px 8px;font-size:12px;gap:6px}button{padding:2px 8px}" : ""}
  ${full ? "div{height:100%;margin:0;background:#103f38;color:#cbffe7;flex-direction:column;border-radius:0;font-size:16px}svg{width:50px;height:50px}strong{font-size:28px;letter-spacing:-1px;color:white}" : ""}`;
  const box = document.createElement("div");
  const ns = "http://www.w3.org/2000/svg";
  const shield = document.createElementNS(ns, "svg");
  shield.setAttribute("viewBox", "0 0 24 24");
  shield.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M12 2 21 5v6q0 7-9 11-9-4-9-11V5Z M8 12l3 3 5-6");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke-width", "1.8");
  shield.append(path);
  box.append(shield);
  const text = document.createElement(full ? "strong" : "span");
  const button = document.createElement("button");
  button.type = "button";
  box.append(text);
  if (full) {
    text.textContent =
      kind === "lock" ? "Site locked" : "Protection needs attention";
    box.append(
      kind === "lock"
        ? "Open SpoilerShield in the toolbar to change this setting."
        : "Reload this tab and check your SpoilerShield settings.",
    );
  } else box.append(button);
  function update(revealed: boolean) {
    text.textContent = revealed
      ? small
        ? "Media visible"
        : "Item revealed"
      : small
        ? "Media hidden"
        : "Potential spoiler blocked";
    button.textContent = revealed
      ? "Hide again"
      : small
        ? "Show media"
        : "Reveal anyway";
  }
  if (!full) update(false);
  host.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  button.addEventListener("click", (e) => {
    if (e.isTrusted) toggle?.(e);
  });
  root.append(style, box);
  return { host, update };
}
