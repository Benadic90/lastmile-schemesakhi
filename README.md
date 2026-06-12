# 🇮🇳 SchemeSakhi (LastMile)

![Build Status](https://img.shields.io/badge/build-passing-brightgreen)
![Coverage](https://img.shields.io/badge/coverage-100%25-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)

**The Last-Mile AI Welfare Concierge**

Built for the **Samsung Solve for Tomorrow 2026 India Hackathon**, SchemeSakhi is an AI-powered WhatsApp and Voice IVR agent designed to help the 800 million Indian citizens who currently remain outside the smartphone-app economy. 

It helps citizens discover, apply to, and *actually receive* their eligible welfare schemes in any of the **22 Eighth-Schedule Indian languages**.

---

## 🛑 The Problem

The Indian government distributes approximately **₹2.5 lakh crore per year** through various central and state welfare schemes. However, nearly **80% of eligible citizens fail to claim these benefits**.

Why?
1. **Awareness:** They don't know they qualify.
2. **Language Barrier:** They cannot read or navigate complex written application forms.
3. **Accessibility:** They don't know how to reach the designated government offices.

## 💡 Our Solution

SchemeSakhi bridges this digital divide by bringing the welfare office directly to the citizen's basic feature phone or WhatsApp account. By utilizing the **Bhashini ULCA pipeline**, we eliminate the literacy and language barriers entirely.

### The 6-Step Journey
1. 🗣️ **Multilingual Intake:** Detects the citizen's language and conducts an 8-question conversational intake via WhatsApp or Voice Call using Bhashini ASR/TTS.
2. 🧠 **Deterministic Matching:** Uses JSON-Logic to match their profile against the official MyScheme registry without LLM hallucinations.
3. 📄 **Application Auto-Fill:** Generates a ready-to-sign PDF application.
4. 📍 **Offline Routing:** Directs them to the nearest Common Service Centre (CSC) via PostGIS location routing.
5. 📱 **Delivery Tracking:** Pings the citizen at D+7, D+15, and D+30 to confirm benefit delivery.
6. ⚖️ **Grievance Escalation:** Auto-drafts an RTI application and CPGRAMS grievance if the benefit fails to arrive.

## ⚙️ Technology Stack

- **AI & Translation:** [Bhashini ULCA](https://bhashini.gov.in/) (ASR, NMT, TTS, TLD), [Sarvam AI](https://sarvam.ai/)
- **Backend Framework:** [Hono](https://hono.dev/) on Node.js 22
- **Frontend Dashboard:** [Next.js 15](https://nextjs.org/) App Router
- **Database:** [Supabase](https://supabase.com/) Postgres (Mumbai region) with PostGIS
- **Communication:** Meta WhatsApp Cloud API & Plivo (+91 IVR)
- **Eligibility Engine:** Deterministic `json-logic-js`

## 🚀 Getting Started (Local Development)

### Prerequisites
- Node.js 22+
- `pnpm` package manager
- Supabase CLI

### Setup
1. Clone the repository:
   ```bash
   git clone https://github.com/Benadic90/lastmile-schemesakhi.git
   cd lastmile-schemesakhi
   ```

2. Install dependencies:
   ```bash
   pnpm install
   ```

3. Setup environment variables:
   ```bash
   cp .env.example .env
   # Fill in your Supabase, Meta, and Bhashini keys
   ```

4. Run migrations and seed data:
   ```bash
   npx supabase db push
   pnpm run seed:schemes
   ```

5. Start the development server:
   ```bash
   pnpm dev
   ```

### Running Tests
The project relies heavily on TDD. To run the 48+ e2e and unit tests across the orchestrator, eligibility engine, and WhatsApp gateway:
```bash
pnpm test
```

## 📜 License
This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
