const RESEND_API_URL = 'https://api.resend.com/emails';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON body' });
    }
  }

  const name = (body.name || '').trim();
  const email = (body.email || '').trim();
  const projectType = (body.projectType || '').trim();
  const message = (body.message || '').trim();
  const honeypot = (body['bot-field'] || '').trim();

  if (honeypot) {
    return res.status(200).json({ ok: true });
  }

  if (!name || !email || !projectType || !message) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: 'Contact email is not configured. Please email temonaupw@gmail.com.',
    });
  }

  const fromAddress =
    process.env.RESEND_FROM || 'Riyaka Contact <onboarding@resend.dev>';
  // Resend test sender can only deliver to your Resend account email until the domain is verified.
  const toAddress =
    process.env.CONTACT_TO || 'temona007@gmail.com';

  const text = [
    `Name: ${name}`,
    `Email: ${email}`,
    `Project type: ${projectType}`,
    '',
    message,
    '',
    `Page: ${body.page || 'https://riyakadev.com'}`,
  ].join('\n');

  try {
    const upstream = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [toAddress],
        reply_to: email,
        subject: `New project inquiry — ${name} (${projectType})`,
        text,
      }),
    });

    const data = await upstream.json().catch(() => ({}));

    if (upstream.ok && data.id) {
      return res.status(200).json({ ok: true });
    }

    console.error('Resend error', upstream.status, data);
    return res.status(502).json({
      error: data.message || 'Could not send message. Please email temonaupw@gmail.com.',
    });
  } catch (err) {
    console.error('contact api error', err);
    return res.status(500).json({
      error: 'Could not send message. Please email temonaupw@gmail.com.',
    });
  }
}