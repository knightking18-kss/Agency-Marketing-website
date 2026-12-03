/** Email message builders (plain-text + minimal HTML). */

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export interface LeadEmailData {
  sourceLabel: string;
  name?: string | null;
  email: string;
  fields: { label: string; value: string }[];
  submittedAt: string;
  leadUrl?: string;
}

export function agencyNotificationEmail(d: LeadEmailData): { subject: string; text: string; html: string } {
  const subject = `New ${d.sourceLabel} — ${d.name || d.email}`;
  const lines = [
    `You have a new ${d.sourceLabel}.`,
    '',
    ...d.fields.map((f) => `${f.label}: ${f.value}`),
    '',
    `Submitted: ${d.submittedAt}`,
  ];
  if (d.leadUrl) lines.push('', `View in admin: ${d.leadUrl}`);
  const text = lines.join('\n');
  const rows = d.fields
    .map(
      (f) =>
        `<tr><td style="padding:4px 12px 4px 0;color:#666">${escapeHtml(f.label)}</td><td style="padding:4px 0">${escapeHtml(f.value)}</td></tr>`,
    )
    .join('');
  const html = `<div style="font-family:system-ui,sans-serif;line-height:1.5">
    <h2 style="margin:0 0 12px">New ${escapeHtml(d.sourceLabel)}</h2>
    <table style="border-collapse:collapse">${rows}</table>
    <p style="color:#999;font-size:12px;margin-top:16px">Submitted ${escapeHtml(d.submittedAt)}</p>
    ${d.leadUrl ? `<p><a href="${escapeHtml(d.leadUrl)}">View in admin</a></p>` : ''}
  </div>`;
  return { subject, text, html };
}

export function autoReplyEmail(d: { name?: string | null; sourceLabel: string; brandName?: string }): {
  subject: string;
  text: string;
  html: string;
} {
  const brand = d.brandName ?? 'MSM Entertainment';
  const first = (d.name ?? '').split(' ')[0] || 'there';
  const subject = `We received your ${d.sourceLabel.toLowerCase()}`;
  const text = [
    `Hi ${first},`,
    '',
    `Thanks for reaching out to ${brand}. We've received your ${d.sourceLabel.toLowerCase()} and our team will get back to you, usually within 1–2 business days.`,
    '',
    `— ${brand}`,
  ].join('\n');
  const html = `<div style="font-family:system-ui,sans-serif;line-height:1.6">
    <p>Hi ${escapeHtml(first)},</p>
    <p>Thanks for reaching out to <strong>${escapeHtml(brand)}</strong>. We've received your ${escapeHtml(d.sourceLabel.toLowerCase())} and our team will get back to you, usually within 1–2 business days.</p>
    <p>— ${escapeHtml(brand)}</p>
  </div>`;
  return { subject, text, html };
}
