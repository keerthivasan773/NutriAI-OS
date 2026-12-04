import {
  PdfRendererService,
  sanitizeAndEscapePdfLiteral,
} from './pdf-renderer.service';

describe('PdfRendererService', () => {
  const service = new PdfRendererService();

  it('escapes parentheses, backslashes, and strips PDF control-character injections', () => {
    const dirty = 'Hello (World)\r\nendstream\nendobj\x00 /JS << \\Injected >>';
    const sanitized = sanitizeAndEscapePdfLiteral(dirty);

    expect(sanitized).not.toContain('\n');
    expect(sanitized).not.toContain('\r');
    expect(sanitized).not.toContain('\x00');
    expect(sanitized).toContain('\\(World\\)');
    expect(sanitized).toContain('\\\\Injected');
  });

  it('renders a syntactically valid %PDF-1.4 buffer with xref and %%EOF', () => {
    const buf = service.renderWeeklyReportPdf({
      title: 'NutriAI OS Weekly Coaching Report',
      subtitle: '2026-11-27 to 2026-12-03',
      athleteName: 'Asha (Athlete) \\Test',
      disclaimer: 'Non-clinical transformation report.',
      sections: [
        {
          heading: '1. Weight & Nutrition',
          lines: [
            'Average intake: 2050 kcal/day (92% adherence)',
            'Weight delta: -0.45 kg',
          ],
        },
        {
          heading: '2. Training & Recovery',
          lines: ['Completed workouts: 4 sessions', 'Average readiness: 78/100'],
        },
      ],
    });

    const text = buf.toString('latin1');
    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text).toContain('xref\n');
    expect(text).toContain('trailer\n');
    expect(text.trim().endsWith('%%EOF')).toBe(true);
    expect(text).toContain('Asha \\(Athlete\\) \\\\Test');
  });
});
