# DPDP Consent — SchemeSakhi

**Compliance:** Digital Personal Data Protection Act 2023 + Rules notified
13 Nov 2025.

Before SchemeSakhi stores any personal data, the citizen must be shown a
consent notice **in their chosen language** and explicitly accept it. The notice
must be **specific, informed, unconditional, unambiguous**, and presented in
clear, plain language.

The text below is what we present and store in the `Consent.text_shown` column
along with the language code and acceptance timestamp. Translations into the
22 Eighth-Schedule languages live next to this file (one per `consent.<lang>.md`).

---

## English (canonical)

> **SchemeSakhi will use your information only to help you find and apply for government welfare schemes.**
>
> When you continue, you agree that:
> 1. We may collect: your age, gender, state, district, income range, caste category, occupation, marital status, number of children, and land size — to match you to schemes.
> 2. We do **not** store your Aadhaar number. We store only a one-way hash of your phone number, to know it's you when you message again.
> 3. We keep your information for up to **one year** for your record, then delete it.
> 4. You can ask us to delete everything any time by sending **"STOP"** or **"ROKO"** or **"रोको"**. We will erase your data within **7 days**.
> 5. We will never sell your data, and we will never share it without your permission, except when the law requires it.
> 6. Our team is in India, our servers are in India, and your data does not leave India.
>
> Reply **YES** to continue, or **NO** to stop.

---

## हिन्दी (Hindi seed)

> **SchemeSakhi आपकी जानकारी का उपयोग केवल आपको सरकारी योजनाओं में मदद देने के लिए करेगा।**
>
> जब आप आगे बढ़ते हैं, तो आप सहमति देते हैं कि:
> 1. हम ले सकते हैं: आपकी उम्र, लिंग, राज्य, जिला, आय श्रेणी, जाति श्रेणी, व्यवसाय, वैवाहिक स्थिति, बच्चों की संख्या, और ज़मीन का आकार — आपको योजनाओं से जोड़ने के लिए।
> 2. हम आपका आधार नंबर **नहीं** रखते। हम केवल आपके फ़ोन नंबर का एक हैश रखते हैं ताकि अगली बार पहचान सकें।
> 3. हम आपकी जानकारी **एक साल** तक रखते हैं, फिर मिटा देते हैं।
> 4. आप कभी भी **"STOP"** या **"ROKO"** या **"रोको"** भेजकर सब कुछ मिटाने को कह सकते हैं। हम **7 दिनों** के अंदर मिटा देंगे।
> 5. हम आपका डेटा कभी नहीं बेचेंगे, और बिना आपकी अनुमति के किसी से साझा नहीं करेंगे, सिवाय कानून के अनुसार ज़रूरी होने पर।
> 6. हमारी टीम भारत में है, हमारे सर्वर भारत में हैं, आपका डेटा भारत से बाहर नहीं जाता।
>
> आगे बढ़ने के लिए **हाँ** लिखें, या रोकने के लिए **नहीं**।

---

## Translation roadmap

| Language | ISO | File | Status |
|---|---|---|---|
| English | `en` | this file | ✅ |
| हिन्दी (Hindi) | `hi` | this file | ✅ |
| বাংলা (Bengali) | `bn` | `consent.bn.md` | P2 |
| தமிழ் (Tamil) | `ta` | `consent.ta.md` | P2 |
| తెలుగు (Telugu) | `te` | `consent.te.md` | P2 |
| मराठी (Marathi) | `mr` | `consent.mr.md` | P2 |
| ગુજરાતી (Gujarati) | `gu` | `consent.gu.md` | P2 stretch |
| ಕನ್ನಡ (Kannada) | `kn` | `consent.kn.md` | P2 stretch |
| ਪੰਜਾਬੀ (Punjabi) | `pa` | `consent.pa.md` | P2 stretch |
| മലയാളം (Malayalam) | `ml` | `consent.ml.md` | P2 stretch |
| ଓଡ଼ିଆ (Odia) | `or` | `consent.or.md` | P3 |
| Urdu | `ur` | `consent.ur.md` | P3 |
| Assamese | `as` | `consent.as.md` | P3 |
| Maithili | `mai` | `consent.mai.md` | P3 |
| Santali | `sat` | `consent.sat.md` | P3 |
| Kashmiri | `ks` | `consent.ks.md` | P3 |
| Nepali | `ne` | `consent.ne.md` | P3 |
| Sindhi | `sd` | `consent.sd.md` | P3 |
| Konkani | `kok` | `consent.kok.md` | P3 |
| Dogri | `doi` | `consent.doi.md` | P3 |
| Manipuri | `mni` | `consent.mni.md` | P3 |
| Sanskrit | `sa` | `consent.sa.md` | P4 |

Translations are produced via IndicTrans2 then reviewed by a native speaker on
the team or an advisor before going live.

---

## What the system records

For every accepted consent we store:

| Column | Value |
|---|---|
| `Consent.user_id` | the citizen's `User.id` |
| `Consent.purpose` | `"scheme_matching"` (we add one row per distinct purpose) |
| `Consent.lang` | `LangCode` (e.g. `"hi"`) |
| `Consent.text_shown` | the exact text from this file at that version |
| `Consent.accepted_at` | UTC timestamp |
| `Consent.revoked_at` | UTC timestamp when STOP/ROKO is received (else NULL) |

## What revocation triggers

1. Mark `User.deleted_at = now()`.
2. Mark `Consent.revoked_at = now()`.
3. Schedule erasure within 7 days:
   - Hard-delete every row in `Conversation`, `Message`, `EligibilityProfile`, `Match`, `Application`, `Delivery`, `Grievance` referencing the user.
   - Replace the user's `wa_phone_hash` with `NULL`.
   - Retain the `AuditEvent` rows but redact PII fields.
4. Send a "deletion confirmed" message (FR15).

---

## Children under 18

Per DPDP Rules on children, we **refuse to process** any user who self-identifies
as < 18 until verifiable guardian consent is recorded. The MVP simply terminates
the flow with a friendly message and a phone number for the local CHILDLINE
1098 helpline (FR19).
