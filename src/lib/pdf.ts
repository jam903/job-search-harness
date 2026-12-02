// Resume PDF export — ADR-0003 (QST-PDF-METHOD, provisional answer A: jsPDF text layout).
// Real text (selectable, ATS-parseable), single column, built-in Helvetica.
import { jsPDF } from 'jspdf';
import type { TailoredResume } from './tailoring';

const MARGIN = 54; // 0.75in in pt
const PAGE_W = 612; // US Letter
const PAGE_H = 792;
const WIDTH = PAGE_W - MARGIN * 2;

export function buildResumePdf(t: TailoredResume): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const p = t.profile;
  let y = MARGIN;

  const ensure = (h: number) => {
    if (y + h > PAGE_H - MARGIN) {
      doc.addPage();
      y = MARGIN;
    }
  };
  const write = (text: string, size: number, style: 'normal' | 'bold' | 'italic' = 'normal', indent = 0, gap = 2) => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    const lines: string[] = doc.splitTextToSize(text, WIDTH - indent);
    const lh = size * 1.25;
    for (const line of lines) {
      ensure(lh);
      doc.text(line, MARGIN + indent, y + size);
      y += lh;
    }
    y += gap;
  };
  const section = (title: string) => {
    ensure(30);
    y += 6;
    write(title.toUpperCase(), 11, 'bold', 0, 0);
    doc.setLineWidth(0.6);
    doc.line(MARGIN, y + 1, PAGE_W - MARGIN, y + 1);
    y += 6;
  };

  write(p.name || 'Your Name', 20, 'bold', 0, 2);
  const contact = [p.email, p.phone, p.location, p.links].map((s) => s.trim()).filter(Boolean).join('  |  ');
  if (contact) write(contact, 9.5, 'normal', 0, 4);

  if (p.summary.trim()) {
    section('Summary');
    write(p.summary.trim(), 10.5);
  }

  if (t.skills.length) {
    section('Skills');
    write(t.skills.join(' · '), 10.5);
  }

  if (t.experience.length) {
    section('Experience');
    for (const e of t.experience) {
      ensure(40);
      const dates = [e.start, e.end].filter(Boolean).join(' – ');
      write(`${e.title}${e.company ? ', ' + e.company : ''}`, 11, 'bold', 0, 0);
      if (dates) write(dates, 9.5, 'italic', 0, 2);
      for (const b of e.bullets) write(`•  ${b}`, 10.5, 'normal', 10, 1);
      y += 4;
    }
  }

  if (p.education.length) {
    section('Education');
    for (const ed of p.education) {
      write([ed.degree, ed.school, ed.year].filter(Boolean).join(', '), 10.5);
    }
  }

  doc.setProperties({ title: `${p.name || 'Resume'} — Resume`, creator: 'Job Search Harness' });
  return doc;
}

export function resumeFileName(name: string, company: string): string {
  const clean = (s: string) => s.replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, ' ');
  return [clean(name) || 'Resume', clean(company)].filter(Boolean).join(' - ') + '.pdf';
}
