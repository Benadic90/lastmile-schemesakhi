---
title: SchemeSakhi — The AI Welfare Concierge
author: LastMile Team
---

# SchemeSakhi — The Last-Mile AI Welfare Concierge

## 1. The Problem
India distributes **~₹2.5 lakh crore/year** through over 5,000 welfare schemes. However, **~80% of eligible citizens never claim them**. 
Why?
- They don't know they qualify.
- They cannot read or understand the complex forms.
- They don't know how to reach the designated government offices.

## 2. Our Solution: SchemeSakhi
SchemeSakhi is a **WhatsApp and voice-call AI didi** that acts as a personalized welfare concierge. It helps citizens discover, apply to, and *actually receive* their benefits in any of **22 Indian languages**.

## 3. How It Works (The 6-Step Journey)
1. **Multilingual Intake**: Detects the citizen's language and conducts an 8-question conversational intake via WhatsApp or Voice Call using **Bhashini ASR/TTS**.
2. **Deterministic Matching**: Uses JSON-Logic to match their profile against the official MyScheme registry without LLM hallucinations.
3. **Application Auto-Fill**: Generates a ready-to-sign PDF application.
4. **Offline Routing**: Directs them to the nearest Common Service Centre (CSC) via PostGIS location routing.
5. **Delivery Tracking**: Pings the citizen at D+7, D+15, and D+30 to confirm benefit delivery.
6. **Grievance Escalation**: Auto-drafts an RTI application and CPGRAMS grievance if the benefit fails to arrive.

## 4. Technology Stack
- **AI/Language**: Bhashini ULCA Pipeline, Sarvam AI APIs.
- **Backend & Logic**: Hono, Next.js, Node.js, JSON-Logic.
- **Database**: Supabase Postgres (Mumbai region) + PostGIS.
- **Channels**: Meta WhatsApp Cloud API, Plivo (+91 IVR).

## 5. Impact & Scalability
- Operates entirely on the cloud with stateless edge functions.
- Fully compliant with the **DPDP Act 2023** (explicit consent, 7-day data erasure).
- Built to scale to millions of citizens, bridging the digital divide for the 800M Indians outside the smartphone-app economy.
