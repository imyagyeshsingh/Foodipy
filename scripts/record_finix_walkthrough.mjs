import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);
const { chromium } = require('../apps/web/node_modules/playwright');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function installMouseHelper(page) {
  try {
    await page.evaluate(() => {
      if (window._hasMouseHelper) return;
      window._hasMouseHelper = true;
      const box = document.createElement('div');
      box.id = 'cursor-pointer-helper';
      box.style.position = 'fixed';
      box.style.top = '0px';
      box.style.left = '0px';
      box.style.width = '18px';
      box.style.height = '18px';
      box.style.borderRadius = '50%';
      box.style.backgroundColor = 'rgba(140, 96, 87, 0.7)';
      box.style.border = '2px solid #ffffff';
      box.style.pointerEvents = 'none';
      box.style.zIndex = '999999';
      box.style.transition = 'transform 0.08s ease, background-color 0.12s ease';
      box.style.transform = 'translate(-50%, -50%)';
      box.style.boxShadow = '0 2px 10px rgba(0,0,0,0.35)';
      document.body.appendChild(box);

      window.addEventListener('mousemove', (e) => {
        box.style.left = e.clientX + 'px';
        box.style.top = e.clientY + 'px';
      });
      window.addEventListener('mousedown', () => {
        box.style.backgroundColor = 'rgba(217, 83, 79, 0.9)';
        box.style.transform = 'translate(-50%, -50%) scale(0.8)';
      });
      window.addEventListener('mouseup', () => {
        box.style.backgroundColor = 'rgba(140, 96, 87, 0.7)';
        box.style.transform = 'translate(-50%, -50%) scale(1)';
      });
    });
  } catch (err) {}
}

async function showStepOverlay(page, stepNumber, title, subtitle) {
  try {
    await page.evaluate(({ stepNumber, title, subtitle }) => {
      let el = document.getElementById('demo-step-overlay');
      if (!el) {
        el = document.createElement('div');
        el.id = 'demo-step-overlay';
        el.style.position = 'fixed';
        el.style.top = '16px';
        el.style.left = '16px';
        el.style.zIndex = '999998';
        el.style.padding = '10px 18px';
        el.style.borderRadius = '16px';
        el.style.backgroundColor = 'rgba(29, 25, 24, 0.90)';
        el.style.backdropFilter = 'blur(12px)';
        el.style.border = '1px solid rgba(255, 255, 255, 0.18)';
        el.style.boxShadow = '0 12px 32px rgba(0, 0, 0, 0.4)';
        el.style.fontFamily = 'system-ui, -apple-system, sans-serif';
        el.style.color = '#fff';
        el.style.pointerEvents = 'none';
        el.style.transition = 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)';
        document.body.appendChild(el);
      }
      el.innerHTML = `
        <div style="display: flex; align-items: center; gap: 8px;">
          <span style="background: #8C6057; color: #fff; font-size: 10px; font-weight: 800; padding: 2px 8px; border-radius: 9999px; text-transform: uppercase; letter-spacing: 0.5px;">STEP ${stepNumber}</span>
          <span style="font-size: 13px; font-weight: 700; color: #FAF7F2;">${title}</span>
        </div>
        ${subtitle ? `<div style="font-size: 11px; color: #D5CFC7; margin-top: 3px; font-weight: 500;">${subtitle}</div>` : ''}
      `;
      el.style.opacity = '1';
    }, { stepNumber, title, subtitle });
  } catch (err) {}
}

async function clickSmooth(page, selectorOrLocator, options = {}) {
  const loc = typeof selectorOrLocator === 'string' ? page.locator(selectorOrLocator).first() : selectorOrLocator;
  await loc.waitFor({ state: 'visible', timeout: 12000 });
  const box = await loc.boundingBox();
  if (box) {
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y, { steps: 8 });
    await sleep(200);
  }
  await loc.click(options);
  await sleep(350);
}

async function typeSmooth(page, selectorOrLocator, text, delayMs = 35) {
  const loc = typeof selectorOrLocator === 'string' ? page.locator(selectorOrLocator).first() : selectorOrLocator;
  await loc.waitFor({ state: 'visible', timeout: 12000 });
  await clickSmooth(page, loc);
  await loc.fill(text);
  await sleep(300);
}

async function runWalkthrough() {
  console.log('🚀 Starting Finix Cafe Walkthrough Recording...');

  const recordingsDir = path.resolve(__dirname, '../recordings');
  if (!fs.existsSync(recordingsDir)) {
    fs.mkdirSync(recordingsDir, { recursive: true });
  }

  // Clean old webm/mp4 files
  const existingFiles = fs.readdirSync(recordingsDir);
  for (const file of existingFiles) {
    if (file.endsWith('.webm') || file.endsWith('.mp4')) {
      try {
        fs.unlinkSync(path.join(recordingsDir, file));
      } catch {}
    }
  }

  const browser = await chromium.launch({
    headless: true,
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: {
      dir: recordingsDir,
      size: { width: 1280, height: 720 },
    },
  });

  const page = await context.newPage();
  page.setDefaultNavigationTimeout(120000);
  page.setDefaultTimeout(60000);

  page.on('load', async () => {
    await installMouseHelper(page);
  });

  page.on('console', (msg) => {
    const text = msg.text();
    if (msg.type() === 'error' || text.includes('Failed') || text.includes('Error')) {
      console.log('BROWSER CONSOLE:', text);
    }
  });

  let recordedVideoPath = null;

  try {
    // ==========================================
    // SCENE 1: Admin Portal Login & Dashboard
    // ==========================================
    console.log('📍 Scene 1: Navigating to Admin Login...');
    await page.goto('http://localhost:3000/login', { waitUntil: 'domcontentloaded' });
    const slugInputSelector = 'input[placeholder*="finix"], input[placeholder="Enter cafe identifier"]';
    await page.locator(slugInputSelector).first().waitFor({ timeout: 15000 });
    await installMouseHelper(page);
    await showStepOverlay(page, 1, 'Admin Portal Login', 'Authenticating with Finix Cafe credentials (slug: finix, PIN: f1234)');
    await sleep(1500);

    await typeSmooth(page, slugInputSelector, 'finix', 45);
    await sleep(300);
    await typeSmooth(page, 'input[placeholder="Enter 4-digit PIN"]', 'f1234', 45);
    await sleep(400);

    console.log('👉 Submitting login form...');
    await clickSmooth(page, 'button[type="submit"]');
    await page.waitForFunction(() => window.location.pathname.includes('/admin/menu'), null, { timeout: 120000 });
    await page.locator('#admin-promo-banners-btn').waitFor({ timeout: 15000 });
    await installMouseHelper(page);
    await showStepOverlay(page, 1, 'Finix Cafe Menu Management', 'Admin dashboard loaded successfully');
    await sleep(2000);

    // ==========================================
    // SCENE 2: Adding New Offer Promo Banner
    // ==========================================
    console.log('📍 Scene 2: Adding Promo Banner...');
    await showStepOverlay(page, 2, 'Create Offer Banner', 'Publishing high-converting promo banner for dining tables');
    await sleep(1000);

    // Click Offer Banners button
    await clickSmooth(page, '#admin-promo-banners-btn');
    await sleep(1000);

    // Click Add New Banner
    await clickSmooth(page, '#btn-add-new-promo-banner');
    await sleep(800);

    // Fill Title
    await typeSmooth(page, 'input[placeholder="Flat 20% OFF or Buy 1 Get 1 Free"]', 'Weekend Feast: 25% OFF! ✨', 30);
    await sleep(300);

    // Fill Subtitle
    await typeSmooth(page, 'input[placeholder="On all Woodfired Neapolitan Pizzas today!"]', 'Chef special discount on all artisan pizzas & coolers', 25);
    await sleep(300);

    // Fill Badge Tag
    await typeSmooth(page, 'input[placeholder="SPECIAL OFFER 🔥"]', 'CHEF\'S PICK 🍕', 30);
    await sleep(300);

    // Fill Promo Code
    await typeSmooth(page, 'input[placeholder="PIZZA20"]', 'FEAST25', 35);
    await sleep(300);

    // Select category "Pizzas" if available
    const categorySelect = page.locator('select').first();
    if (await categorySelect.isVisible()) {
      await categorySelect.selectOption({ label: 'Pizzas' }).catch(async () => {
        const options = await categorySelect.locator('option').all();
        if (options.length > 1) {
          const val = await options[1].getAttribute('value');
          if (val) await categorySelect.selectOption(val);
        }
      });
    }
    await sleep(400);

    // Click preset image (Woodfired Pizza)
    const pizzaPresetBtn = page.locator('button:has-text("Woodfired Pizza")').first();
    if (await pizzaPresetBtn.isVisible()) {
      await clickSmooth(page, pizzaPresetBtn);
      await sleep(500);
    }

    // Scroll slightly to show mobile preview card
    await page.mouse.wheel(0, 160);
    await sleep(1000);

    // Publish Banner
    await clickSmooth(page, 'button[type="submit"]');
    await sleep(2500);

    // Close banner modal
    const closeBannerBtn = page.locator('button:has(.lucide-x)').first();
    if (await closeBannerBtn.isVisible()) {
      await clickSmooth(page, closeBannerBtn);
      await sleep(800);
    } else {
      await page.keyboard.press('Escape');
      await sleep(800);
    }

    // ==========================================
    // SCENE 3: Adding New Culinary Dish with Social Reel
    // ==========================================
    console.log('📍 Scene 3: Adding New Dish with Social Reel...');
    await showStepOverlay(page, 3, 'Add Signature Dish with Reel', 'Creating "Finix Truffle Burrata Pizza" with YouTube Reel');
    await sleep(1200);

    // Click Add Dish
    await clickSmooth(page, 'button:has-text("Add Dish")');
    await sleep(1000);

    // Select category Pizzas if available
    const dishCategorySelect = page.locator('select').first();
    if (await dishCategorySelect.isVisible()) {
      await dishCategorySelect.selectOption({ label: 'Pizzas' }).catch(() => {});
      await sleep(400);
    }

    // Fill Dish Name
    await typeSmooth(page, 'input[placeholder="Truffle Infused Tagliolini"]', 'Finix Truffle Burrata Pizza', 30);
    await sleep(300);

    // Fill Description
    await typeSmooth(
      page,
      'textarea[placeholder*="Fresh hand-rolled pasta"]',
      'Artisan sourdough crust, black truffle emulsion, wild forest porcini, creamy Fior di Latte & fresh basil',
      20
    );
    await sleep(300);

    // Fill Price (480.00)
    await typeSmooth(page, 'input[placeholder="520.00"]', '480', 35);
    await sleep(300);

    // Add Dietary Tag: Chef's Special
    const chefBtn = page.locator('button:has-text("Chef\'s Special")').first();
    if (await chefBtn.isVisible()) await clickSmooth(page, chefBtn);
    await sleep(400);

    // Photo URL
    const photoInput = page.locator('input[placeholder*="unsplash"]').first();
    if (await photoInput.isVisible()) {
      await typeSmooth(page, photoInput, 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80', 10);
      await sleep(300);
    }

    // Reel Video URL
    const videoInput = page.locator('input[placeholder*="instagram.com/reel"]').first();
    if (await videoInput.isVisible()) {
      await typeSmooth(page, videoInput, 'https://www.youtube.com/shorts/dQw4w9WgXcQ', 15);
      await sleep(400);
    }

    // Submit Dish Form
    await clickSmooth(page, 'button:has-text("Create Culinary Dish")');
    await sleep(2500);

    await showStepOverlay(page, 3, 'Dish Created Successfully', 'New dish appears in Pizzas category with [▶ Reel] badge');
    await sleep(1500);

    // ==========================================
    // SCENE 4: Customer Table QR Experience
    // ==========================================
    console.log('📍 Scene 4: Customer Table 1 QR Scan & Ordering...');
    await page.goto('http://localhost:3000/menu/D0XsYA47YOdRJ2pkRQ2RtA', { waitUntil: 'domcontentloaded' });
    await page.locator('[id^="dish-card-"]').first().waitFor({ timeout: 60000 });
    await installMouseHelper(page);
    await showStepOverlay(page, 4, 'Table 1 QR Menu Scan', 'Customer opens menu from Table 1 QR token');
    await sleep(2000);

    // Notice the promo banner carousel
    await showStepOverlay(page, 4, 'Live Promo Banner', 'New "Weekend Feast: 25% OFF!" banner is live at the top');
    await sleep(2000);

    // Scroll down or click Pizzas category to ensure visibility
    console.log('👉 Navigating to Pizzas category...');
    const pizzaNavBtn = page.locator('a[href*="category-"]:has-text("Pizzas"), button:has-text("Pizzas")').first();
    if (await pizzaNavBtn.isVisible()) {
      await clickSmooth(page, pizzaNavBtn);
      await sleep(1000);
    }

    // Scroll down to the newly created dish
    console.log('👉 Scrolling to new dish...');
    const newDishCard = page.locator('[id^="dish-card-"]:has-text("Finix Truffle Burrata Pizza")').first();
    await newDishCard.waitFor({ state: 'visible', timeout: 30000 });
    await newDishCard.scrollIntoViewIfNeeded();
    await sleep(1500);

    await showStepOverlay(page, 4, 'Interactive Dish Experience', 'Tapping "Finix Truffle Burrata Pizza" with Reel badge');
    await clickSmooth(page, newDishCard);
    await sleep(1500);

    // Modal is open - show reel tab
    console.log('👉 Viewing Reel video tab...');
    const watchReelBtn = page.locator('button:has-text("Making Reel"), button:has-text("Watch Reel"), button:has-text("Reel")').first();
    if (await watchReelBtn.isVisible()) {
      await clickSmooth(page, watchReelBtn);
      await sleep(2500); // Let viewer see video container
    }

    // Switch back to photo tab
    const photoTabBtn = page.locator('button:has-text("Photo"), button:has-text("Photo View")').first();
    if (await photoTabBtn.isVisible()) {
      await clickSmooth(page, photoTabBtn);
      await sleep(800);
    }

    // Add to Feast
    console.log('👉 Adding to cart...');
    await clickSmooth(page, '#modal-add-to-cart, button:has-text("Add to Feast")');
    await sleep(1200);

    // Open Floating Cart Drawer
    console.log('👉 Opening cart drawer...');
    await clickSmooth(page, '#floating-cart-btn');
    await sleep(1200);

    // Mandatory Customer Name
    await showStepOverlay(page, 4, 'Mandatory Customer Name', 'Entering diner name "Ashu Singh" before order dispatch');
    const nameInput = page.locator('#cart-customer-name');
    await nameInput.scrollIntoViewIfNeeded();
    await typeSmooth(page, nameInput, 'Ashu Singh', 45);
    await sleep(600);

    // Place Order
    console.log('👉 Placing order...');
    const submitBtn = page.locator('#cart-submit-order-btn');
    await submitBtn.scrollIntoViewIfNeeded();
    const sBox = await submitBtn.boundingBox();
    if (sBox) {
      await page.mouse.move(sBox.x + sBox.width / 2, sBox.y + sBox.height / 2, { steps: 6 });
      await sleep(250);
    }
    await submitBtn.click();

    console.log('👉 Waiting for order URL navigation...');
    try {
      await page.waitForFunction(() => window.location.pathname.startsWith('/orders/'), null, { timeout: 120000 });
    } catch (e) {
      const errText = await page.locator('.bg-rose-50').allInnerTexts().catch(() => []);
      console.log('🚨 On-screen cart error if any:', errText);
      throw e;
    }
    const orderUrl = page.url();
    console.log('✅ Order placed successfully! Order URL:', orderUrl);
    const publicOrderToken = orderUrl.split('/orders/')[1];

    let orderCode = null;
    try {
      const resp = await fetch(`http://127.0.0.1:8001/api/v1/public/orders/${publicOrderToken}`);
      const data = await resp.json();
      orderCode = data.order_code;
      console.log('🏷️ Target Order Code:', orderCode);
    } catch (e) {
      console.log('Could not fetch order code:', e.message);
    }

    await page.locator('text=Table').first().waitFor({ timeout: 15000 });
    await installMouseHelper(page);
    await showStepOverlay(page, 4, 'Order Dispatched!', `Live ticket ${orderCode || ''} created for Table 1 with customer name "Ashu Singh"`);
    await sleep(2500);

    // ==========================================
    // SCENE 5: Kitchen Service & Dispatch
    // ==========================================
    console.log('📍 Scene 5: Admin Kitchen Serves the Order...');
    await page.goto('http://localhost:3000/admin/orders', { waitUntil: 'domcontentloaded' });
    await page.locator('text=Kitchen').first().waitFor({ timeout: 15000 });
    await installMouseHelper(page);
    await showStepOverlay(page, 5, 'Kitchen POS & Dispatch', `Live ticket #${orderCode || 'ORD'} received from Table 1 for Ashu Singh`);
    await sleep(2000);

    // Locate the specific order card
    const getTargetCard = () => {
      if (orderCode) {
        return page.locator(`[data-order-code="${orderCode}"], div.rounded-2xl:has-text("#${orderCode}")`).first();
      }
      return page.locator('div.rounded-2xl:has-text("Ashu Singh")').first();
    };

    console.log(`👉 Waiting for order card #${orderCode || 'Ashu Singh'}...`);
    await getTargetCard().waitFor({ state: 'visible', timeout: 60000 });
    await getTargetCard().scrollIntoViewIfNeeded();
    await sleep(1000);

    // Advance order through kitchen stages ON THIS SPECIFIC CARD
    console.log(`👉 Waiting for Accept Ticket button for ${orderCode}...`);
    const acceptTicketBtn = getTargetCard().locator('button:has-text("Accept Ticket")').first();
    await acceptTicketBtn.waitFor({ state: 'visible', timeout: 60000 });
    await clickSmooth(page, acceptTicketBtn);
    await sleep(3000);

    console.log(`👉 Waiting for Start Cooking button for ${orderCode}...`);
    const startCookingBtn = getTargetCard().locator('button:has-text("Start Cooking")').first();
    await startCookingBtn.waitFor({ state: 'visible', timeout: 60000 });
    await clickSmooth(page, startCookingBtn);
    await sleep(3000);

    console.log(`👉 Waiting for Mark Ready button for ${orderCode}...`);
    const markReadyBtn = getTargetCard().locator('button:has-text("Mark Ready")').first();
    await markReadyBtn.waitFor({ state: 'visible', timeout: 60000 });
    await clickSmooth(page, markReadyBtn);
    await sleep(3000);

    console.log(`👉 Waiting for Delivered / Served button for ${orderCode}...`);
    const servedBtn = getTargetCard().locator('button:has-text("Delivered / Served")').first();
    await servedBtn.waitFor({ state: 'visible', timeout: 60000 });
    await clickSmooth(page, servedBtn);
    await sleep(3500);

    await showStepOverlay(page, 5, 'Dishes Delivered to Table 1', 'Order status marked SERVED — unlocking diner ratings & reviews');
    await sleep(1500);

    // ==========================================
    // SCENE 6: Customer Reviews & Real-Time Sync
    // ==========================================
    console.log('📍 Scene 6: Diner Rating & Review Submission...');
    await page.goto(orderUrl, { waitUntil: 'domcontentloaded' });
    await page.locator('text=Table').first().waitFor({ timeout: 60000 });
    await installMouseHelper(page);
    await showStepOverlay(page, 6, 'Diner Feedback Activated', 'Dishes served! Customer submits 5-star rating & review comment');
    await sleep(1500);

    // Wait for feedback section to be visible
    console.log('👉 Waiting for Rate Your Dishes & Feedback section...');
    const feedbackHeader = page.locator('text=Rate Your Dishes & Feedback').first();
    await feedbackHeader.waitFor({ state: 'visible', timeout: 60000 });
    await feedbackHeader.scrollIntoViewIfNeeded();
    await sleep(1000);

    // Click 5th Star
    console.log('👉 Rating 5 stars...');
    const star5Btn = page.locator('button[title="Rate 5 stars"]').first();
    await star5Btn.waitFor({ state: 'visible', timeout: 15000 });
    await clickSmooth(page, star5Btn);
    await sleep(1500);

    // Click quick reaction: "😍 Love it"
    const reactionBtn = page.locator('button:has-text("Love it")').first();
    if (await reactionBtn.isVisible()) {
      await clickSmooth(page, reactionBtn);
      await sleep(1000);
    }

    // Click Add Note / Edit Note
    const addNoteBtn = page.locator('button:has-text("Add Note"), button:has-text("Edit Note")').first();
    await addNoteBtn.waitFor({ state: 'visible', timeout: 15000 });
    await clickSmooth(page, addNoteBtn);
    await sleep(800);
    const noteInput = page.locator('textarea[placeholder*="Share specific flavor notes"]').first();
    await typeSmooth(
      page,
      noteInput,
      'Best artisan truffle burrata pizza ever! Incredible aroma, sourdough crust is perfection ✨',
      25
    );
    await sleep(600);
    await clickSmooth(page, 'button:has-text("Save Note")');
    await sleep(2500);

    await showStepOverlay(page, 6, 'Review Submitted!', 'Rating & comment saved. Now verifying live sync on the Table Menu');
    await sleep(2000);

    // Navigate back to Customer Table Menu
    console.log('👉 Returning to Table 1 Menu to verify live rating display...');
    await page.goto('http://localhost:3000/menu/D0XsYA47YOdRJ2pkRQ2RtA', { waitUntil: 'domcontentloaded' });
    await page.locator('[id^="dish-card-"]').first().waitFor({ timeout: 60000 });
    await installMouseHelper(page);
    await showStepOverlay(page, 6, 'Live Review Verified on Menu', 'Dish card now displays ★ 5.0 live rating');
    await sleep(1500);

    const pizzaNavBtn2 = page.locator('a[href*="category-"]:has-text("Pizzas"), button:has-text("Pizzas")').first();
    if (await pizzaNavBtn2.isVisible()) {
      await clickSmooth(page, pizzaNavBtn2);
      await sleep(1000);
    }

    const updatedDishCard = page.locator('[id^="dish-card-"]:has-text("Finix Truffle Burrata Pizza")').first();
    await updatedDishCard.waitFor({ state: 'visible', timeout: 30000 });
    await updatedDishCard.scrollIntoViewIfNeeded();
    await sleep(2000);

    // Open Dish Detail to show review quotation & star display
    await clickSmooth(page, updatedDishCard);
    await sleep(2500);

    await showStepOverlay(page, 6, 'Live Customer Quote in Detail Modal', '“Best artisan truffle burrata pizza ever!...” displayed live');
    await sleep(3000);

    // Close dish detail modal
    const closeDishModal = page.locator('#modal-close-btn, button:has(.lucide-x)').first();
    if (await closeDishModal.isVisible()) {
      await clickSmooth(page, closeDishModal);
      await sleep(1000);
    }

    // ==========================================
    // SCENE 7: Admin Moderation Panel Shows Review
    // ==========================================
    console.log('📍 Scene 7: Admin Reviews Panel...');
    await page.goto('http://localhost:3000/admin/orders', { waitUntil: 'domcontentloaded' });
    await page.locator('text=Kitchen').first().waitFor({ timeout: 15000 });
    await installMouseHelper(page);
    await showStepOverlay(page, 7, 'Admin Reviews & Moderation', 'Restaurant management views customer feedback in real-time');
    await sleep(1500);

    // Click Feedback button in admin header
    console.log('👉 Opening Admin Feedback modal...');
    const feedbackBtn = page.locator('button:has-text("Feedback")').first();
    await feedbackBtn.waitFor({ state: 'visible', timeout: 25000 });
    await clickSmooth(page, feedbackBtn);
    await sleep(4000); // Show reviews modal with the new review!

    await showStepOverlay(page, 7, 'Complete End-to-End Walkthrough', 'Finix Cafe: Dish + Banner + Mobile QR Order + Live Reviews verified!');
    await sleep(3000);

    console.log('🎉 Recording sequence finished successfully!');
  } catch (err) {
    console.error('❌ Error during walkthrough recording:', err);
    throw err;
  } finally {
    // Obtain video reference before closing page
    const video = page.video();
    if (video) {
      recordedVideoPath = await video.path();
    }
    await context.close();
    await browser.close();
    console.log('📹 Browser closed. Raw video saved at:', recordedVideoPath);

    if (recordedVideoPath && fs.existsSync(recordedVideoPath)) {
      const mp4Path = path.join(recordingsDir, 'finix_cafe_walkthrough.mp4');
      console.log('🎬 Converting webm to MP4 via ffmpeg:', mp4Path);
      try {
        execSync(
          `/opt/homebrew/bin/ffmpeg -y -i "${recordedVideoPath}" -c:v libx264 -pix_fmt yuv420p -preset fast -crf 20 "${mp4Path}"`,
          { stdio: 'inherit' }
        );
        console.log('✅ Final MP4 successfully created at:', mp4Path);
      } catch (e) {
        console.error('⚠️ ffmpeg conversion failed:', e.message);
      }
    }
  }
}

runWalkthrough().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
