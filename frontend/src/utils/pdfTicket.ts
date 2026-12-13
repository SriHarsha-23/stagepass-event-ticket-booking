import { BookingItem } from '../types';

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function drawText(
  font: 'F1' | 'F2',
  size: number,
  rgb: [number, number, number],
  x: number,
  y: number,
  text: string
): string {
  return `BT /${font} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg 1 0 0 1 ${x} ${y} Tm (${escapePdfText(
    text
  )}) Tj ET`;
}

export function downloadPdfTicketPass(booking: BookingItem, attendeeName: string): void {
  const refCode = booking.id.slice(0, 8).toUpperCase();
  const eventDateStr = new Date(booking.event.eventDate).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
  const bookedAtStr = new Date(booking.bookedAt).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });

  const discountText =
    booking.couponCode && Number(booking.discountAmount) > 0
      ? `${booking.couponCode} (-INR ${Number(booking.discountAmount).toFixed(2)})`
      : 'None';

  // Generate deterministic 7x7 visual verification matrix from booking ID
  const matrixCommands: string[] = [];
  const startX = 472;
  const startY = 342;
  const cell = 8;
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const charCode = booking.id.charCodeAt((r * 7 + c) % booking.id.length) || 65;
      const isCorner = (r < 2 && c < 2) || (r < 2 && c > 4) || (r > 4 && c < 2);
      if (isCorner || charCode % 2 === 0) {
        const px = startX + c * cell;
        const py = startY + (6 - r) * cell;
        matrixCommands.push(`0.067 0.094 0.153 rg ${px} ${py} ${cell - 1.5} ${cell - 1.5} re f`);
      }
    }
  }

  const ops: string[] = [
    // Outer ticket card border
    '0.82 0.85 0.90 RG 1 w',
    '48 320 516 430 re S',

    // Top dark header banner
    '0.067 0.094 0.153 rg',
    '48 630 516 120 re f',

    // Indigo accent bar
    '0.310 0.275 0.898 rg',
    '48 625 516 5 re f',

    // Header text (absolute coordinates)
    drawText('F2', 9, [0.647, 0.706, 0.988], 72, 725, 'STAGEPASS OFFICIAL ENTRY PASS'),
    drawText('F2', 18, [1, 1, 1], 72, 696, booking.event.name.slice(0, 44)),
    drawText('F1', 11, [0.82, 0.85, 0.92], 72, 672, booking.event.venue.slice(0, 60)),
    drawText(
      'F1',
      9.5,
      [0.70, 0.75, 0.86],
      72,
      650,
      `CATEGORY: ${booking.event.category.toUpperCase()}   |   EVENT CODE: ${booking.event.eventCode}`
    ),

    // Row dividers
    '0.92 0.94 0.96 RG 0.75 w',
    '72 582 468 0 re S',
    '72 544 468 0 re S',
    '72 506 468 0 re S',
    '72 468 468 0 re S',
    '72 430 468 0 re S',

    // Ticket detail rows (absolute X/Y coordinates)
    drawText('F2', 9.5, [0.42, 0.46, 0.53], 72, 596, 'ATTENDEE NAME'),
    drawText('F2', 11.5, [0.07, 0.09, 0.15], 235, 596, attendeeName.slice(0, 36)),

    drawText('F2', 9.5, [0.42, 0.46, 0.53], 72, 558, 'EVENT DATE & TIME'),
    drawText('F1', 11, [0.07, 0.09, 0.15], 235, 558, eventDateStr),

    drawText('F2', 9.5, [0.42, 0.46, 0.53], 72, 520, 'ADMIT QUANTITY'),
    drawText(
      'F2',
      11.5,
      [0.07, 0.09, 0.15],
      235,
      520,
      `${booking.tickets} Seat${booking.tickets > 1 ? 's' : ''}`
    ),

    drawText('F2', 9.5, [0.42, 0.46, 0.53], 72, 482, 'PROMO DISCOUNT'),
    drawText('F1', 11, [0.04, 0.52, 0.34], 235, 482, discountText),

    drawText('F2', 9.5, [0.42, 0.46, 0.53], 72, 444, 'TOTAL AMOUNT PAID'),
    drawText('F2', 12.5, [0.07, 0.09, 0.15], 235, 444, `INR ${booking.totalPrice.toFixed(2)}`),

    drawText('F2', 9.5, [0.42, 0.46, 0.53], 72, 408, 'BOOKING STATUS'),
    drawText(
      'F2',
      11,
      booking.status === 'CONFIRMED' ? [0.02, 0.59, 0.41] : [0.82, 0.18, 0.18],
      235,
      408,
      booking.status
    ),

    // Dashed tear-off line
    '[4 4] 0 d 0.78 0.82 0.88 RG 1 w',
    '48 395 516 0 re S',
    '[] 0 d',

    // Bottom verification stub
    '0.97 0.98 0.99 rg',
    '49 321 514 73 re f',
    drawText('F2', 11, [0.07, 0.09, 0.15], 72, 368, `PASS REFERENCE: ${refCode}`),
    drawText('F1', 9.5, [0.42, 0.46, 0.53], 72, 350, `Issued on ${bookedAtStr}`),
    drawText(
      'F1',
      9.5,
      [0.31, 0.27, 0.90],
      72,
      334,
      'Present this PDF pass or reference code at the venue gate.'
    ),

    // Visual verification matrix
    ...matrixCommands
  ];

  const contentStream = ops.join('\n');

  const objects: string[] = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
    `6 0 obj << /Length ${contentStream.length} >> stream\n${contentStream}\nendstream endobj`
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj + '\n';
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }

  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `StagePass-${booking.event.eventCode}-${refCode}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}