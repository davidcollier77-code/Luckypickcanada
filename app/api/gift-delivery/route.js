import Stripe from 'stripe';
import { deliverGiftEmailForSession } from '../../gift-email';
import { recordLuckyRevealCreated } from '../../lucky-reveal-tally';

export const runtime = 'nodejs';

function redirectHome(request, params) {
  const url = new URL('/', request.url);

  Object.entries(params).forEach(([key, value]) => {
    if (value) {
      url.searchParams.set(key, value);
    }
  });

  return Response.redirect(url, 303);
}

async function findCheckoutSession(stripe, paymentId) {
  if (!paymentId) {
    return null;
  }

  if (paymentId.startsWith('cs_')) {
    return stripe.checkout.sessions.retrieve(paymentId);
  }

  if (!paymentId.startsWith('pi_')) {
    return null;
  }

  const sessions = await stripe.checkout.sessions.list({
    payment_intent: paymentId,
    limit: 1,
  });

  return sessions.data[0] || null;
}

export async function GET(request) {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const paymentId = new URL(request.url).searchParams.get('session_id') || new URL(request.url).searchParams.get('payment_id');

  if (!secretKey || !paymentId) {
    return redirectHome(request, { giftError: 'Unable to verify the gift payment.' });
  }

  const stripe = new Stripe(secretKey);

  try {
    const session = await findCheckoutSession(stripe, paymentId);

    if (!session) {
      return redirectHome(request, { giftError: 'Unable to find the paid gift checkout session.' });
    }

    const metadata = session.metadata || {};

    // If it's not a gift package, or not paid, redirect to home
    if (session.payment_status !== 'paid' || metadata.checkoutType !== 'gift_package') {
      return redirectHome(request, { giftError: 'Unable to verify the gift payment.' });
    }

    // The paid Gift Reveal counts once for the homepage counter. A repeated visit
    // to this redirect, or the webhook also seeing the purchase, inserts nothing.
    await recordLuckyRevealCreated({ sessionId: session.id, revealType: metadata.checkoutType });

    // We should strictly rely on webhook or try local fallback but ensure idempotency is respected
    let isDelivered = !!metadata.giftDeliveredAt;

    // If webhook hasn't processed it yet, attempt delivery here as fallback,
    // but this is mostly handled by webhook now. Let's just do it securely.
    let result;
    if (!isDelivered) {
      result = await deliverGiftEmailForSession(stripe, session.id);
      if (result.ok) {
        isDelivered = true;
      } else if (!result.alreadyDelivered) {
        return redirectHome(request, { giftError: result.reason || 'Unable to send this lucky pick gift right now.' });
      } else {
        isDelivered = true;
      }
    }

    if (isDelivered) {
      // Keep recipient email addresses and checkout identifiers out of the
      // reveal URL; the reveal page receives the verified email from the
      // server-side session metadata instead.
      const url = new URL(`/reveal/${session.id}`, request.url);
      return Response.redirect(url, 303);
    }

    return redirectHome(request, { giftError: result.reason || 'Unable to send this lucky pick gift right now.' });
  } catch (error) {
    console.error('Gift delivery failed', error);
    return redirectHome(request, { giftError: 'Unable to send this lucky pick gift right now.' });
  }
}
