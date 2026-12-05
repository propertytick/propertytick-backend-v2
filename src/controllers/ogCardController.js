const puppeteer = require('puppeteer-core');
const chromium = require('@sparticuz/chromium');
const Property = require('../models/Property');

const generatePropertyOgCard = async (req, res) => {
  let browser = null;
  try {
    const property = await Property.findById(req.params.id)
      .populate('listedBy', 'fullName phone role')
      .lean();

    if (!property) {
      return res.status(404).send('Property not found');
    }

    const owner = property.listedBy || property.owner || {};
    const dealerName = owner.fullName || 'Verified Partner';
    const cleanPhone = String(owner.phone || '').replace(/\D/g, '').slice(-10);
    const photoUrl = property.photos?.[0] || '';
    const isRent = property.listingPurpose === 'rent';
    const propType = (property.propertyType || 'Property').toUpperCase();
    const title = (property.title || 'Verified Property').slice(0, 48);
    const size = `${property.area?.value || 0} ${property.area?.unit || ''}`.trim();
    const cityStr = [property.location?.city, property.location?.state].filter(Boolean).join(', ') || 'India';

    const roleMap = {
      broker: 'PROPERTY DEALER',
      colonizer: 'REAL ESTATE DEVELOPER',
      builder: 'REAL ESTATE BUILDER',
      owner: 'PROPERTY OWNER',
      buyer: 'PROPERTY OWNER',
      advocate: 'LEGAL ADVISOR',
      typist: 'DOCUMENT WRITER',
      stamp_vendor: 'STAMP VENDOR',
      rent: 'PROPERTY OWNER',
    };
    const roleLabel = roleMap[owner.role] || 'VERIFIED PARTNER';

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; }
          body {
            width: 1080px;
            height: 1350px;
            background: linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%);
            padding: 36px;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
          }
          .header {
            background: rgba(255,255,255,0.14);
            border-radius: 24px;
            padding: 20px 28px;
            display: flex;
            align-items: center;
            justify-content: space-between;
          }
          .brand { display: flex; align-items: center; gap: 18px; }
          .logo-box {
            width: 74px; height: 74px; background: #fff; border-radius: 18px;
            display: flex; align-items: center; justify-content: center;
            font-size: 34px; font-weight: 900; color: #1d4ed8;
          }
          .brand-title { font-size: 38px; font-weight: 900; color: #fff; }
          .brand-sub { font-size: 18px; font-weight: 600; color: #fde68a; margin-top: 4px; }
          .pill {
            background: #fff; color: #0f172a; font-size: 23px; font-weight: 800;
            padding: 14px 28px; border-radius: 30px;
          }
          .card {
            background: #fff;
            border-radius: 32px;
            overflow: hidden;
            flex: 1;
            margin: 24px 0;
            display: flex;
            flex-direction: column;
          }
          .photo-wrap {
            position: relative;
            width: 100%;
            height: 550px;
            background: #cbd5e1;
          }
          .photo-wrap img {
            width: 100%; height: 100%; object-fit: cover;
          }
          .badge-purpose {
            position: absolute; top: 24px; left: 24px;
            background: ${isRent ? '#2563eb' : '#ea580c'};
            color: #fff; font-size: 24px; font-weight: 800;
            padding: 12px 26px; border-radius: 14px;
          }
          .badge-verified {
            position: absolute; top: 24px; right: 24px;
            background: rgba(15,23,42,0.88);
            color: #34d399; font-size: 22px; font-weight: 800;
            padding: 12px 24px; border-radius: 14px;
          }
          .body { padding: 30px 34px; flex: 1; display: flex; flex-direction: column; justify-content: space-between; }
          .type-tag {
            display: inline-block; background: #eff6ff; color: #1d4ed8;
            font-size: 22px; font-weight: 800; padding: 10px 20px; border-radius: 12px;
            width: fit-content;
          }
          .title { font-size: 38px; font-weight: 900; color: #0f172a; margin-top: 14px; line-height: 1.2; }
          .grid { display: flex; gap: 24px; margin-top: 20px; }
          .box {
            flex: 1; background: #f8fafc; border: 2px solid #e2e8f0;
            border-radius: 18px; padding: 20px 24px;
          }
          .box-label { font-size: 19px; font-weight: 800; color: #64748b; }
          .box-val { font-size: 29px; font-weight: 900; color: #0f172a; margin-top: 8px; }
          .dealer-bar {
            background: #0f172a; border-radius: 22px; padding: 22px 28px;
            display: flex; align-items: center; justify-content: space-between;
            margin-top: 22px;
          }
          .dealer-role { font-size: 19px; font-weight: 800; color: #fb923c; }
          .dealer-name { font-size: 32px; font-weight: 900; color: #fff; margin-top: 6px; }
          .phone-btn {
            background: #16a34a; color: #fff; font-size: 28px; font-weight: 800;
            padding: 18px 28px; border-radius: 16px;
          }
          .card-note { text-align: center; font-size: 21px; font-weight: 700; color: #475569; margin-top: 16px; }
          .footer { text-align: center; color: #fff; font-size: 28px; font-weight: 900; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="brand">
            <div class="logo-box">PT</div>
            <div>
              <div class="brand-title">PropertyTick</div>
              <div class="brand-sub">India's Trusted Real Estate Network</div>
            </div>
          </div>
          <div class="pill">propertytick.com</div>
        </div>

        <div class="card">
          <div class="photo-wrap">
            ${photoUrl ? `<img src="${photoUrl}" />` : ''}
            <div class="badge-purpose">${isRent ? 'FOR RENT' : 'FOR SALE'}</div>
            <div class="badge-verified">✓ Verified</div>
          </div>
          <div class="body">
            <div>
              <div class="type-tag">🏷️ ${propType}</div>
              <div class="title">${title}</div>
              <div class="grid">
                <div class="box">
                  <div class="box-label">📐 PROPERTY SIZE</div>
                  <div class="box-val">${size}</div>
                </div>
                <div class="box">
                  <div class="box-label">🏙️ CITY / LOCATION</div>
                  <div class="box-val">${cityStr}</div>
                </div>
              </div>
            </div>

            <div>
              <div class="dealer-bar">
                <div>
                  <div class="dealer-role">${roleLabel}</div>
                  <div class="dealer-name">👤 ${dealerName}</div>
                </div>
                ${cleanPhone ? `<div class="phone-btn">📱 +91 ${cleanPhone}</div>` : ''}
              </div>
              <div class="card-note">Click link in message to view all photos, price & full details</div>
            </div>
          </div>
        </div>

        <div class="footer">✓ Verified & OTP-Secured Listing • PropertyTick.com</div>
      </body>
      </html>
    `;

    browser = await puppeteer.launch({
      args: chromium.args,
      defaultViewport: { width: 1080, height: 1350 },
      executablePath: await chromium.executablePath(),
      headless: chromium.headless,
    });

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0', timeout: 15000 });
    const imageBuffer = await page.screenshot({ type: 'png' });

    res.set({
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=86400',
    });
    return res.send(imageBuffer);
  } catch (err) {
    console.error('OG Card Error:', err);
    return res.status(500).send('Failed to generate card');
  } finally {
    if (browser) await browser.close();
  }
};

module.exports = { generatePropertyOgCard };