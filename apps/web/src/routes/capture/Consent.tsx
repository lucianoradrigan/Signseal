/** Texto de consentimiento v1.1 (EN/ES) desde docs/t3/consentimiento_v1.1.md; markdown mínimo, sin HTML crudo. */
import md from "./consentimiento_v1.1.md?raw";

function inline(s: string) {
  return s.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).map((p, i) =>
    p.startsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : p.startsWith("`") ? <code key={i}>{p.slice(1, -1)}</code>
      : p.startsWith("*") ? <em key={i}>{p.slice(1, -1)}</em> : p);
}
export function ConsentText({ lang }: { lang: "en" | "es" }) {
  const parts = md.split(/\n## /);
  const note = parts[0].split("\n").filter((l) => l.startsWith(">")).map((l) => l.replace(/^>\s?/, "")).join(" ");
  const sec = parts.find((p) => p.startsWith(lang === "en" ? "English" : "Español")) ?? "";
  const lines = sec.split("\n").slice(1).filter((l) => !l.startsWith("---") && !l.startsWith("- [ ]") && !/^\s{6}\S/.test(l));
  const out: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => { if (list.length) { out.push(<ul key={out.length} className="list-disc space-y-1 pl-6">{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>); list = []; } };
  for (const l of lines) {
    if (/^\s*(-|\d+\.)\s/.test(l)) { list.push(l.replace(/^\s*(-|\d+\.)\s/, "")); continue; }
    flush();
    if (l.trim()) out.push(<p key={out.length}>{inline(l)}</p>);
  }
  flush();
  return (
    <div lang={lang} className="space-y-3 text-[0.95rem] leading-relaxed">
      <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-[#5c2c05]">{inline(note)}</p>
      {out}
    </div>
  );
}
