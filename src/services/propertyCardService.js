const puppeteer = require('puppeteer-core');
const chromium = require('@sparticuz/chromium');
const cloudinary = require('cloudinary').v2;
const logger = require('../utils/logger');

const capitalize = (str) => {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
};

const formatPrice = (amount, purpose) => {
  if (!amount) return 'Price on Request';
  let formatted = '';
  if (amount >= 10000000) formatted = `₹${(amount / 10000000).toFixed(2)} Cr`;
  else if (amount >= 100000) formatted = `₹${(amount / 100000).toFixed(2)} Lakh`;
  else if (amount >= 1000) formatted = `₹${Number(amount).toLocaleString('en-IN')}`;
  else formatted = `₹${amount}`;
  return purpose === 'rent' ? `${formatted} / month` : formatted;
};

const getRoleLabel = (role) => {
  const map = {
    broker: 'Property Dealer',
    colonizer: 'Real Estate Developer',
    builder: 'Real Estate Builder',
    owner: 'Property Owner',
    user: 'Property Owner',
    admin: 'Verified Partner',
  };
  return map[role] || 'Property Advisor';
};

// ✅ 420+ Unique Rich Gradients Generator (Har property ke liye alag rang)
const generate420Gradients = () => {
  const list = [];
  for (let hue = 0; hue < 360; hue += 3) {
    // 120 Deep Jewel Tones
    list.push(`linear-gradient(135deg, hsl(${hue}, 78%, 28%) 0%, hsl(${(hue + 35) % 360}, 82%, 18%) 100%)`);
    // 120 Vibrant Royal Tones
    list.push(`linear-gradient(135deg, hsl(${hue}, 85%, 42%) 0%, hsl(${(hue + 45) % 360}, 80%, 26%) 100%)`);
    // 120 Warm/Cool Contrast Tones
    list.push(`linear-gradient(145deg, hsl(${hue}, 75%, 34%) 0%, hsl(${(hue + 60) % 360}, 85%, 22%) 100%)`);
  }
  // +60 Signature Luxury Gradients = 420 Total Gradients
  const luxury = [
    'linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%)',
    'linear-gradient(135deg, #065f46 0%, #022c22 100%)',
    'linear-gradient(135deg, #7c2d12 0%, #431407 100%)',
    'linear-gradient(135deg, #581c87 0%, #2e1065 100%)',
    'linear-gradient(135deg, #9f1239 0%, #4c0519 100%)',
    'linear-gradient(135deg, #115e59 0%, #042f2e 100%)',
  ];
  for (let i = 0; i < 10; i++) list.push(...luxury);
  return list;
};

const GRADIENTS_420 = generate420Gradients();

const buildPropertyCardHtml = (property, dealer) => {
  // Property ID + random mix se 420+ colors mein se unique color pick karein
  const idNum = parseInt(String(property._id).slice(-6), 16) || 0;
  const randomOffset = Math.floor(Math.random() * 50);
  const bgGradient = GRADIENTS_420[(idNum + randomOffset) % GRADIENTS_420.length];

  const mainPhoto = property.photos?.[0] || 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=1000&q=80';
  const purposeLabel = property.listingPurpose === 'rent' ? 'FOR RENT' : property.listingPurpose === 'lease' ? 'FOR LEASE' : 'FOR SALE';
  const roleLabel = getRoleLabel(dealer?.role || property.listedByRole);
  const cityText = [property.location?.city, property.location?.state].filter(Boolean).join(', ') || 'India';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1080px;
    height: 1350px;
    font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    background: ${bgGradient};
    padding: 44px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    color: #ffffff;
    position: relative;
    overflow: hidden;
  }
  .pattern {
    position: absolute;
    inset: 0;
    background-image: radial-gradient(rgba(255,255,255,0.12) 2px, transparent 2px);
    background-size: 36px 36px;
    pointer-events: none;
  }
  /* TOP BRANDING HEADER */
  .brand-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: rgba(255, 255, 255, 0.14);
    backdrop-filter: blur(12px);
    border: 2px solid rgba(255, 255, 255, 0.25);
    padding: 20px 32px;
    border-radius: 24px;
    z-index: 2;
  }
  .logo-wrap { display: flex; align-items: center; gap: 16px; }
  .logo-icon {
    width: 64px; height: 64px;
    background: linear-gradient(135deg, #f97316, #ea580c);
    border-radius: 18px;
    display: flex; align-items: center; justify-content: center;
    font-size: 36px; box-shadow: 0 8px 20px rgba(0,0,0,0.25);
  }
  .brand-name { font-size: 38px; font-weight: 900; letter-spacing: -0.5px; color: #ffffff; }
  .brand-sub { font-size: 18px; color: #fde68a; font-weight: 600; }
  .website-pill {
    background: #ffffff;
    color: #0f172a;
    padding: 12px 24px;
    border-radius: 999px;
    font-size: 24px;
    font-weight: 800;
    box-shadow: 0 6px 16px rgba(0,0,0,0.2);
  }

  /* MAIN CARD CONTAINER */
  .main-card {
    background: #ffffff;
    color: #0f172a;
    border-radius: 32px;
    overflow: hidden;
    box-shadow: 0 25px 60px rgba(0,0,0,0.38);
    z-index: 2;
    flex: 1;
    margin: 28px 0;
    display: flex;
    flex-direction: column;
  }
  .photo-box {
    position: relative;
    width: 100%;
    height: 540px;
    background: #e2e8f0;
  }
  .photo-box img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .purpose-badge {
    position: absolute;
    top: 24px;
    left: 24px;
    background: ${property.listingPurpose === 'rent' ? '#2563eb' : '#ea580c'};
    color: #ffffff;
    padding: 12px 26px;
    border-radius: 14px;
    font-size: 24px;
    font-weight: 900;
    letter-spacing: 1px;
    box-shadow: 0 8px 20px rgba(0,0,0,0.3);
  }
  .verified-badge {
    position: absolute;
    top: 24px;
    right: 24px;
    background: rgba(15, 23, 42, 0.85);
    color: #34d399;
    padding: 12px 22px;
    border-radius: 14px;
    font-size: 22px;
    font-weight: 800;
  }
  .price-strip {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    background: linear-gradient(to top, rgba(15,23,42,0.95), rgba(15,23,42,0.5), transparent);
    padding: 45px 32px 22px;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
  }
  .price-text {
    font-size: 52px;
    font-weight: 900;
    color: #fde047;
    text-shadow: 0 3px 10px rgba(0,0,0,0.5);
  }
  .nego-tag {
    background: #10b981;
    color: #ffffff;
    padding: 8px 18px;
    border-radius: 10px;
    font-size: 20px;
    font-weight: 800;
  }

  /* DETAILS BODY */
  .details-body {
    padding: 30px 36px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    flex: 1;
  }
  .prop-type-row {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-bottom: 10px;
  }
  .type-pill {
    background: #eff6ff;
    color: #1d4ed8;
    border: 2px solid #bfdbfe;
    padding: 8px 20px;
    border-radius: 12px;
    font-size: 24px;
    font-weight: 800;
    text-transform: uppercase;
  }
  .prop-title {
    font-size: 36px;
    font-weight: 900;
    color: #0f172a;
    line-height: 1.25;
    margin-bottom: 20px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .specs-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 18px;
    margin-bottom: 22px;
  }
  .spec-card {
    background: #f8fafc;
    border: 2px solid #e2e8f0;
    border-radius: 18px;
    padding: 18px 22px;
  }
  .spec-label {
    font-size: 19px;
    color: #64748b;
    font-weight: 700;
    text-transform: uppercase;
    margin-bottom: 4px;
  }
  .spec-value {
    font-size: 28px;
    color: #0f172a;
    font-weight: 900;
  }

  /* DEALER / OWNER FOOTER BOX */
  .dealer-box {
    background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
    color: #ffffff;
    border-radius: 22px;
    padding: 22px 28px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .dealer-role {
    font-size: 18px;
    color: #fb923c;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    margin-bottom: 4px;
  }
  .dealer-name {
    font-size: 30px;
    font-weight: 900;
    color: #ffffff;
  }
  .dealer-phone-box {
    background: #16a34a;
    color: #ffffff;
    padding: 14px 24px;
    border-radius: 16px;
    font-size: 28px;
    font-weight: 900;
    box-shadow: 0 6px 16px rgba(22,163,74,0.4);
  }

  /* BOTTOM CTA */
  .bottom-cta {
    text-align: center;
    font-size: 23px;
    font-weight: 700;
    color: rgba(255,255,255,0.95);
    z-index: 2;
  }
</style>
</head>
<body>
  <div class="pattern"></div>

  <!-- TOP HEADER -->
  <div class="brand-header">
    <div class="logo-wrap">
      <div class="logo-icon">🏠</div>
      <div>
        <div class="brand-name">PropertyTick</div>
        <div class="brand-sub">India's Trusted Real Estate Network</div>
      </div>
    </div>
    <div class="website-pill">propertytick.com</div>
  </div>

  <!-- MAIN PROPERTY CARD -->
  <div class="main-card">
    <div class="photo-box">
      <img src="${mainPhoto}" alt="Property" />
      <div class="purpose-badge">${purposeLabel}</div>
      <div class="verified-badge">✓ Verified Listing</div>
      <div class="price-strip">
        <div class="price-text">${formatPrice(property.price?.amount, property.listingPurpose)}</div>
        ${property.price?.isNegotiable ? '<div class="nego-tag">Negotiable</div>' : ''}
      </div>
    </div>

    <div class="details-body">
      <div>
        <div class="prop-type-row">
          <span class="type-pill">🏷️ ${capitalize(property.propertyType || 'Property')}</span>
          ${property.location?.landmark ? `<span style="font-size:21px;color:#475569;font-weight:700;">📍 ${property.location.landmark}</span>` : ''}
        </div>
        <div class="prop-title">${property.title || 'Verified Property Listing'}</div>
      </div>

      <div class="specs-grid">
        <div class="spec-card">
          <div class="spec-label">📐 Property Size</div>
          <div class="spec-value">${property.area?.value || 0} ${capitalize(property.area?.unit || '')}</div>
        </div>
        <div class="spec-card">
          <div class="spec-label">🏙️ City / Location</div>
          <div class="spec-value">${cityText}</div>
        </div>
      </div>

      <div class="dealer-box">
        <div>
          <div class="dealer-role">${roleLabel}${dealer?.shopName ? ` • ${dealer.shopName}` : ''}</div>
          <div class="dealer-name">👤 ${dealer?.fullName || 'Verified Partner'}</div>
        </div>
        <div class="dealer-phone-box">📱 +91 ${dealer?.phone || ''}</div>
      </div>
    </div>
  </div>

  <!-- BOTTOM CTA -->
  <div class="bottom-cta">
    👆 Tap the link in message to view all photos & full details on PropertyTick App / Website
  </div>
</body>
</html>`;
};

const generatePropertyCard = async (property, owner) => {
  let browser;
  try {
    browser = await puppeteer.launch({
      args: chromium.args,
      defaultViewport: chromium.defaultViewport,
      executablePath: await chromium.executablePath(),
      headless: chromium.headless,
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1350, deviceScaleFactor: 1.5 });

    const html = buildPropertyCardHtml(property, owner);
    await page.setContent(html, { waitUntil: 'networkidle0', timeout: 45000 });

    const buffer = await page.screenshot({
      type: 'jpeg',
      quality: 88,
    });

    await browser.close();

    // ✅ Cloudinary par upload karein taaki permanent public HTTPS link mile (Render par delete na ho)
    if (process.env.CLOUDINARY_CLOUD_NAME) {
      const uploadResult = await new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream(
          { folder: 'property-cards', public_id: `card-${property._id}-${Date.now()}` },
          (err, res) => (err ? reject(err) : resolve(res))
        ).end(buffer);
      });
      return uploadResult.secure_url;
    }

    // Fallback: Base64 data URL (hamesha kaam karega bina disk dependency ke)
    return `data:image/jpeg;base64,${buffer.toString('base64')}`;
  } catch (err) {
    if (browser) await browser.close();
    logger.error('Property card generation failed:', err.message);
    throw err;
  }
};

module.exports = { generatePropertyCard };