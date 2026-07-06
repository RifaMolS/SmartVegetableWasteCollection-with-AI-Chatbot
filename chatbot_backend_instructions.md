# 🤖 Chatbot Backend Integration (AI Assistant)
# Copy-paste this into your backend implementation notes.

The VeggieLoop chatbot is designed to assist **Homepage Users** and **Buyers** with fertilizer knowledge, waste segregation, and platform usage.

### 📍 Endpoint: `POST /api/chatbot/`

**Request Body:**
```json
{
  "message": "How do I use organic fertilizer?"
}
```

**Expected Response Format:**
The frontend expects a JSON response with a `reply` or `response` field.

```json
{
  "reply": "Our organic fertilizer is best applied twice a month near the root zone. It increases soil microbial activity and water retention."
}
```

**Implementation Suggestions:**
1. **Simple Implementation**: Use a set of keyword-based rules or a simple local NLP model.
2. **Advanced Implementation**: Integrate with an LLM (like Gemini or OpenAI) using a system prompt focused on "Smart Vegetable Waste & Organic Fertilizers".
3. **Knowledge Base**: Ensure the bot can answer:
    - How to segregate waste (Greens vs Browns).
    - Benefits of NPK-rich fertilizer.
    - How the "Money from Waste" system works.
    - Help with platform navigation.

---

### 🎨 Design Update Note:
The chatbot UI has been upgraded to **VeggieBot v2.0** with a high-end futuristic "Intelligence Console" design. It is now exclusively available on:
1.  **Landing Page (Home)** — For general onboarding and curiosity.
2.  **Buyer Dashboard** — As a "Fertilizer Growth Assistant".

*Note: The Chatbot has been removed from Admin, Provider, and Worker modules to keep their interfaces focused on operational tasks.*
