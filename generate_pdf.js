import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import fs from 'fs';

async function createPresentation() {
  const pdfDoc = await PDFDocument.create();
  const timesRomanFont = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const timesRomanBoldFont = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);

  const page = pdfDoc.addPage();
  const { width, height } = page.getSize();
  
  let y = height - 50;
  
  const drawText = (text, size, font) => {
    page.drawText(text, { x: 50, y, size, font, color: rgb(0, 0, 0) });
    y -= size + 10;
  };
  
  const drawHeading = (text) => { y -= 10; drawText(text, 24, timesRomanBoldFont); };
  const drawSubHeading = (text) => { y -= 5; drawText(text, 18, timesRomanBoldFont); };
  const drawLine = (text) => drawText(text, 12, timesRomanFont);
  
  drawHeading('SchemeSakhi');
  drawSubHeading('The Last-Mile AI Welfare Concierge');
  
  y -= 20;
  drawSubHeading('1. The Problem');
  drawLine('India distributes ~2.5 lakh crore/year through 5,000+ schemes.');
  drawLine('~80% of eligible citizens never claim them due to lack of awareness');
  drawLine('and language barriers.');
  
  y -= 10;
  drawSubHeading('2. Our Solution');
  drawLine('A WhatsApp and voice-call AI didi that helps citizens discover,');
  drawLine('apply to, and receive benefits in 22 languages.');
  
  y -= 10;
  drawSubHeading('3. How It Works');
  drawLine('- Multilingual Intake (Bhashini)');
  drawLine('- Deterministic Matching (JSON-Logic)');
  drawLine('- Application Auto-Fill (PDF)');
  drawLine('- Offline Routing (PostGIS)');
  drawLine('- Delivery Tracking (D+7, D+15, D+30 pings)');
  drawLine('- Grievance Escalation (Auto-drafts RTI/CPGRAMS)');
  
  y -= 10;
  drawSubHeading('4. Tech Stack');
  drawLine('Bhashini, Sarvam AI, Hono, Supabase, Meta WhatsApp API.');
  
  const pdfBytes = await pdfDoc.save();
  fs.writeFileSync('SchemeSakhi_Presentation.pdf', pdfBytes);
  console.log('PDF Created Successfully');
}

createPresentation().catch(console.error);
