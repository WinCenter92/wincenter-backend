import express from "express";
import Stripe from "stripe";
import bodyParser from "body-parser";
import cors from "cors";

const app = express();

// ⚠️ On NE MET PAS la clé Stripe ici !
// Elle sera ajoutée sur Render.com en variable d’environnement
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

app.use(cors());
app.use(express.json());

// ----------- API : Nombre de participants -----------
app.get("/api/participants", async (req, res) => {
  try {
    const priceId = process.env.STRIPE_PRICE_ID;

    const sessions = await stripe.checkout.sessions.list({
      limit: 100,
      expand: ["data.line_items"],
    });

    const validSessions = sessions.data.filter((s) => {
      const paid = s.payment_status === "paid";
      const containsProduct =
        s.line_items &&
        s.line_items.data.some((item) => item.price.id === priceId);

      return paid && containsProduct;
    });

    res.json({ participants: validSessions.length, max: 3000 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// ----------- Stripe Webhook -----------
app.post(
  "/stripe/webhook",
  bodyParser.raw({ type: "application/json" }),
  (req, res) => {
    const sig = req.headers["stripe-signature"];
    const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

    let event;
    try {
      event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
    } catch (err) {
      console.error("❌ Signature invalide :", err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      console.log("✅ Paiement reçu :", session.id);
    }

    res.json({ received: true });
  }
);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("🔥 Backend Wincenter lancé sur le port", PORT);
});
